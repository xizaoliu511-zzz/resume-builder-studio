// 阶段二：LLM 可调用的工具集。
// 铁律：工具本身是确定性纯函数（相同输入恒定输出），LLM 只决定「调哪个、传什么参数」。
// 不依赖网络与 React；生成类工具（rewrite_bullet）的生成动作交由调度层用 LLM 完成，
// 本文件只保留确定性的规整/兜底逻辑，便于单元测试。

import { extractJson, normalizeAIResume } from '../lib/aiResume';

// 技能词典：类名 -> 若干同义词/正则片段。用于从 JD 中确定性提取关键词。
const SKILL_DICT = {
  JavaScript: ['javascript', 'js', 'es6', 'ecmascript'],
  TypeScript: ['typescript', 'ts'],
  React: ['react', 'reactjs', 'react.js'],
  Vue: ['vue', 'vuejs', 'vue.js', 'vue3', 'vue2'],
  Angular: ['angular'],
  Node: ['node.js', 'nodejs', 'node'],
  Python: ['python'],
  Java: ['java'],
  Go: ['golang', 'go语言'],
  'C++': ['c++', 'cpp'],
  PHP: ['php'],
  Rust: ['rust'],
  SQL: ['sql', 'mysql', 'postgres', 'postgresql', 'oracle'],
  Redis: ['redis'],
  MongoDB: ['mongodb', 'mongo'],
  Docker: ['docker'],
  Kubernetes: ['k8s', 'kubernetes'],
  Git: ['git', 'github', 'gitlab'],
  Vite: ['vite'],
  Webpack: ['webpack'],
  Nginx: ['nginx'],
  Linux: ['linux', 'unix'],
  AWS: ['aws', 'amazon web services'],
  '数据分析': ['数据分析', 'data analysis', 'sql分析'],
  '机器学习': ['机器学习', 'machine learning', 'ml'],
  '深度学习': ['深度学习', 'deep learning', 'pytorch', 'tensorflow'],
  '项目管理': ['项目管理', 'pmp', '敏捷', 'scrum', 'agile'],
  '产品设计': ['产品设计', 'ui设计', 'ux', 'figma', 'sketch'],
  '英语': ['英语', 'english', 'cet-6', 'cet-4', '托福', '雅思'],
};

// 任职要求/学历/经验 的确定性抽取规则。
const REQUIREMENT_PATTERNS = [
  { label: '学历', re: /(本科|硕士|研究生|博士|大专|专科)/g },
  { label: '经验', re: /(\d+\s*[-~到至]?\s*\d*\s*年(?:以上)?(?:工作|相关|开发|从业)?经验|应届(?:生)?|经验不限)/g },
  { label: '沟通协作', re: /(沟通(?:能力|协调)?|团队协作|跨部门|抗压能力)/g },
];

const MAX_TEXT = 50000;
const clampText = (v) => (typeof v === 'string' ? v.slice(0, MAX_TEXT) : '');
const uniq = (arr) => [...new Set(arr)];

// 兜底提取时要排除的通用词，避免把"经验/优先/负责"这类噪声当成技能。
const FILLER_TERMS = new Set([
  '工作', '经验', '优先', '熟悉', '掌握', '了解', '负责', '参与', '协助', '能力', '要求', '岗位',
  '职位', '描述', '以上', '以下', '相关', '团队', '沟通', '学历', '本科', '专科', '硕士', '博士',
  '一年', '两年', '三年', '五年', '应届', '不限', '熟练', '精通', '良好', '优秀', '完成', '进行',
  '公司', '业务', '产品', '项目', '场景', '客户', '用户', '交付', '数据', '分析', '等等', '以及',
  '并且', '或者', '能够', '具有', '具备', '承担', '推动', '支持', '配合', '根据', '通过', '使用',
  '效果', '效果很赞', '有直接上手', '直接上手', '上手', '会后', '集成有', '生成', '做',
  '欢迎加入我们', '欢迎加入', '欢迎', '加入我们', '加入', '我们', '效纹理',
]);

// 词典未命中时的确定性兜底：从 JD 原文按标点切出候选词，去掉动词前缀与通用词。
// 只做确定性切分与过滤，不做语义推断，保证相同输入恒定输出。
function extractFallbackKeywords(text) {
  const parts = String(text || '')
    .split(/[\s，,、。；;：:\n\r\t/|｜（）()【】[ \]{}「」《》"'·\-—]+|等等/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out = [];
  for (const part of parts) {
    const term = part
      .replace(/^(负责|参与|协助|熟悉|掌握|了解|精通|熟练|具有|具备|能够|完成|进行|编写|优化|搭建|集成|交付|提供|使用|根据|通过|承担|推动|支持|配合|给客户|会后|在|生成)+/g, '')
      .trim();
    if (term.length < 2 || term.length > 18) continue;
    if (!/[\u4e00-\u9fa5A-Za-z0-9]/.test(term)) continue;
    if (/^\d+$/.test(term)) continue;
    if (FILLER_TERMS.has(term)) continue;
    out.push(term);
  }
  return uniq(out).slice(0, 12);
}

/**
 * 工具 1：analyze_jd — 从岗位描述中确定性提取技能关键词与任职要求。
 * @param {{ text: string }} args
 * @returns {{ keywords: string[], requirements: string[], seniority: string, summary: string }}
 */
export function analyzeJD(args) {
  const text = clampText(args?.text);
  if (!text.trim()) {
    return { keywords: [], requirements: [], seniority: '', summary: '岗位描述为空，未提取到关键词。' };
  }
  const lower = text.toLowerCase();
  const keywords = [];
  for (const [name, aliases] of Object.entries(SKILL_DICT)) {
    if (aliases.some((a) => lower.includes(a.toLowerCase()))) keywords.push(name);
  }
  // 词典零命中时，用原文切词兜底，避免运营/实施等非技术岗 JD 被误判为"没有 JD"。
  if (keywords.length === 0) keywords.push(...extractFallbackKeywords(text));
  const requirements = [];
  const hitLabels = new Set();
  for (const { label, re } of REQUIREMENT_PATTERNS) {
    const matches = [...text.matchAll(re)].map((m) => m[0].trim());
    if (matches.length) {
      requirements.push(...uniq(matches));
      hitLabels.add(label);
    }
  }
  let seniority = '';
  if (/高级|资深|senior|专家|架构师/i.test(text)) seniority = '高级/资深';
  else if (/中级|3\s*[-~]\s*5\s*年|3年以上/i.test(text)) seniority = '中级';
  else if (/初级|应届|实习|junior|入门/i.test(text)) seniority = '初级/应届';
  const summary = `从岗位描述中提取到 ${keywords.length} 项技能关键词、${requirements.length} 条任职要求${seniority ? `，岗位级别偏 ${seniority}` : ''}。`;
  return { keywords, requirements: uniq(requirements), seniority, summary };
}

// 把简历对象展平成可匹配的文本（确定性）。
export function resumeToText(resume) {
  if (!resume || typeof resume !== 'object') return '';
  const parts = [];
  const basic = resume.basic || {};
  if (basic.intention) parts.push(basic.intention);
  for (const item of resume.skill || []) {
    if (item?.items) parts.push(item.items);
    if (item?.category) parts.push(item.category);
  }
  for (const item of resume.project || []) {
    if (item?.techStack) parts.push(item.techStack);
    if (item?.description) parts.push(item.description);
    if (Array.isArray(item?.highlights)) parts.push(item.highlights.join(' '));
    else if (item?.highlights) parts.push(item.highlights);
  }
  for (const item of resume.work || []) {
    if (item?.description) parts.push(item.description);
    if (Array.isArray(item?.highlights)) parts.push(item.highlights.join(' '));
  }
  for (const key of ['education', 'honor']) {
    for (const item of resume[key] || []) {
      for (const v of Object.values(item || {})) if (typeof v === 'string') parts.push(v);
    }
  }
  return parts.filter(Boolean).join(' ').toLowerCase();
}

/**
 * 工具 2：match_score — 确定性计算简历与 JD 的关键词匹配度（0~100）。
 * @param {{ resume: object, jdText: string }} args
 * @returns {{ score: number, matched: string[], missing: string[], total: number, summary: string }}
 */
export function matchScore(args) {
  const jdText = clampText(args?.jdText);
  const jd = analyzeJD({ text: jdText });
  const resumeText = resumeToText(args?.resume);
  const matched = [];
  const missing = [];
  for (const kw of jd.keywords) {
    const aliases = SKILL_DICT[kw] || [kw];
    if (aliases.some((a) => resumeText.includes(a.toLowerCase()))) matched.push(kw);
    else missing.push(kw);
  }
  const total = jd.keywords.length;
  const score = total === 0 ? 0 : Math.round((matched.length / total) * 100);
  const summary = total === 0
    ? '岗位描述未识别出可匹配技能，无法计算匹配度。'
    : `匹配度 ${score} 分：命中 ${matched.length}/${total} 项${missing.length ? `，缺少 ${missing.join('、')}` : '，技能全覆盖'}。`;
  return { score, matched, missing, total, summary };
}

// 改写风格规则：每种风格一组确定性替换/增强规则。
const REWRITE_STYLES = {
  concise: [
    [/(负责|参与|协助)/g, ''],
    [/\s+/g, ' '],
  ],
  achievement: [
    [/(负责|参与|协助)([^\d]{2,20})/g, '主导$2'],
    [/(做了|完成了)/g, '交付'],
  ],
  professional: [
    [/(做了|搞了|弄了)/g, '实施'],
    [/(很多|很多个|大量)/g, '多项'],
    [/\s+/g, ' '],
  ],
};

/**
 * 工具 3：rewrite_bullet — 按指定风格对一条项目描述做确定性改写（纯函数版）。
 * 生成式改写由调度层调用 LLM 完成；此函数作为无网络可用时的稳定实现与兜底。
 * @param {{ text: string, style: 'concise'|'achievement'|'professional' }} args
 * @returns {{ original: string, rewritten: string, style: string, summary: string }}
 */
export function rewriteBullet(args) {
  const original = clampText(args?.text).trim();
  const style = ['concise', 'achievement', 'professional'].includes(args?.style) ? args.style : 'professional';
  if (!original) return { original: '', rewritten: '', style, summary: '描述为空，无需改写。' };
  let rewritten = original;
  for (const [re, replacement] of REWRITE_STYLES[style]) rewritten = rewritten.replace(re, replacement);
  rewritten = rewritten.replace(/\s+/g, ' ').trim();
  rewritten = rewritten.replace(/^[\s,，。;；]+/, '');
  if (!rewritten) rewritten = original;
  const styleName = { concise: '精简', achievement: '成果导向', professional: '专业' }[style];
  return { original, rewritten, style, summary: `已按${styleName}风格改写。` };
}

/**
 * 工具 4：structure_text — 把文本中的简历 JSON 规整为标准简历字段（复用阶段一 aiResume）。
 * @param {{ text: string }} args
 * @returns {{ resume: object|null, summary: string }}
 */
export function structureText(args) {
  const parsed = extractJson(args?.text);
  const normalized = normalizeAIResume(parsed);
  return {
    resume: normalized,
    summary: normalized ? '已将文本中的简历信息规整为标准字段。' : '未从文本中识别出有效的简历结构。',
  };
}

// 工具定义（给 LLM 的 JSON Schema，function calling 用）。
export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'analyze_jd',
      description: '从岗位描述（JD）中提取技能关键词、任职要求和岗位级别。当用户要求分析 JD、找岗位关键词、看缺什么技能时调用。',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string', description: '岗位描述的原文' } },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'match_score',
      description: '计算当前简历与岗位描述的关键词匹配度（0~100），返回命中与缺失的技能。当用户问匹配度、还差哪些技能、能否胜任时调用。',
      parameters: {
        type: 'object',
        properties: {
          jdText: { type: 'string', description: '岗位描述原文' },
          resume: { type: 'object', description: '当前简历对象，含 basic/skill/project/work 等字段' },
        },
        required: ['jdText', 'resume'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'rewrite_bullet',
      description: '按指定风格改写一条项目/工作描述，使其更精简、更专业或更突出成果。',
      parameters: {
        type: 'object',
        properties: {
          text: { type: 'string', description: '要改写的描述原文' },
          style: { type: 'string', enum: ['concise', 'achievement', 'professional'], description: '改写风格' },
        },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'structure_text',
      description: '把包含简历 JSON 的文本规整为标准简历字段。当用户提供结构化 JSON 文本时调用。',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string', description: '含简历 JSON 的文本' } },
        required: ['text'],
      },
    },
  },
];

// 工具名 -> 执行函数（确定性）。调度层按此映射执行。
export const TOOL_HANDLERS = {
  analyze_jd: analyzeJD,
  match_score: matchScore,
  rewrite_bullet: rewriteBullet,
  structure_text: structureText,
};

/**
 * 按名称执行工具（确定性分发）。未知工具返回明确错误，不抛异常中断循环。
 * @param {string} name
 * @param {object} args
 * @returns {{ ok: boolean, data?: object, error?: string }}
 */
export function executeTool(name, args) {
  const handler = TOOL_HANDLERS[name];
  if (!handler) return { ok: false, error: `未知工具：${name}` };
  try {
    return { ok: true, data: handler(args || {}) };
  } catch (err) {
    return { ok: false, error: err?.message || '工具执行失败' };
  }
}
