// 简历健康度诊断：纯函数，不依赖网络与 React。
// 所有评分基于确定性规则，相同简历恒定输出，便于单测与复用。

const STRONG_VERBS = [
  '主导', '搭建', '设计', '开发', '交付', '推动', '优化', '实现', '落地', '统筹',
  '策划', '运营', '增长', '复盘', '牵头', '构建', '上线', '重构', '拓展', '负责',
];
const WEAK_VERBS = ['参与', '协助', '帮助', '配合', '支持'];

// 汇总简历里所有自由文本字段（用于量化/动词/篇幅分析）。
export function collectResumeText(resume) {
  if (!resume || typeof resume !== 'object') return '';
  const parts = [];
  const push = (v) => { if (typeof v === 'string' && v.trim()) parts.push(v.trim()); };
  for (const item of resume.education || []) {
    push(item?.school); push(item?.degree); push(item?.major); push(item?.description);
  }
  for (const item of resume.work || []) {
    push(item?.company); push(item?.position); push(item?.description); push(item?.highlights);
  }
  for (const item of resume.project || []) {
    push(item?.name); push(item?.role); push(item?.techStack); push(item?.description); push(item?.highlights);
  }
  for (const item of resume.skill || []) { push(item?.category); push(item?.items); }
  for (const item of resume.honor || []) { push(item?.title); push(item?.issuer); push(item?.description); }
  return parts.join(' ');
}

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

// 维度 1：基础信息完整度（姓名/电话/邮箱/求职意向/所在地）。
export function scoreCompleteness(resume) {
  const basic = resume?.basic || {};
  const fields = ['name', 'phone', 'email', 'intention', 'location'];
  const filled = fields.filter((key) => String(basic[key] || '').trim()).length;
  const score = clamp((filled / fields.length) * 100);
  const missing = fields.filter((key) => !String(basic[key] || '').trim());
  return {
    score,
    advice: missing.length ? `补全基础信息：${missing.join('、')}` : '基础信息完整',
  };
}

// 维度 2：量化成果（描述中出现数字/百分比的比例）。
export function scoreQuantification(resume) {
  const text = collectResumeText(resume);
  if (!text) return { score: 0, advice: '还没有可分析的经历描述' };
  const sentences = text.split(/[。；;\n！!？?]/).map((s) => s.trim()).filter((s) => s.length >= 6);
  if (!sentences.length) return { score: 0, advice: '经历描述过少，建议补充具体成果' };
  const quantified = sentences.filter((s) => /\d/.test(s)).length;
  const ratio = quantified / sentences.length;
  const score = clamp(ratio * 140); // 约 70% 句子带数字即满分
  return {
    score,
    advice: score >= 80 ? '量化表达充分' : `仅 ${quantified}/${sentences.length} 条描述含数字，建议补充「提升 x%」「产出 x 份」等数据`,
  };
}

// 维度 3：动词强度（强动词占比，惩罚通篇「参与/协助」）。
export function scoreActionVerbs(resume) {
  const text = collectResumeText(resume);
  if (!text) return { score: 0, advice: '还没有可分析的经历描述' };
  let strong = 0;
  let weak = 0;
  for (const v of STRONG_VERBS) strong += (text.match(new RegExp(v, 'g')) || []).length;
  for (const v of WEAK_VERBS) weak += (text.match(new RegExp(v, 'g')) || []).length;
  const total = strong + weak;
  if (!total) return { score: 40, advice: '未检测到行动动词，建议用「主导/搭建/交付」开头描述经历' };
  const ratio = strong / total;
  const score = clamp(ratio * 100);
  return {
    score,
    advice: score >= 75 ? '动词有力，成果导向清晰' : `「参与/协助」类词偏多（${weak}/${total}），建议换成「主导/搭建/交付」`,
  };
}

// 维度 4：内容篇幅（经历条目数量与描述长度的合理区间）。
export function scoreBreadth(resume) {
  const work = (resume?.work || []).filter((i) => String(i?.description || i?.highlights || '').trim()).length;
  const project = (resume?.project || []).filter((i) => String(i?.description || i?.highlights || '').trim()).length;
  const skill = (resume?.skill || []).filter((i) => String(i?.items || '').trim()).length;
  const entries = work + project + skill;
  const score = clamp((entries / 5) * 100);
  const advice = entries >= 5
    ? `经历条目充足（${entries} 条）`
    : `经历偏少（${entries} 条），建议补充至 5 条以上有描述的经历`;
  return { score, advice };
}

// 维度 5：时间线完整度（教育/工作的起止时间是否填写）。
export function scoreTimeline(resume) {
  const items = [...(resume?.education || []), ...(resume?.work || []), ...(resume?.project || [])];
  if (!items.length) return { score: 0, advice: '还没有教育或工作经历' };
  const complete = items.filter((i) => String(i?.startDate || '').trim() && String(i?.endDate || '').trim()).length;
  const score = clamp((complete / items.length) * 100);
  return {
    score,
    advice: complete === items.length ? '时间线完整' : `${items.length - complete} 条经历缺少起止时间`,
  };
}

// 维度 6：ATS 友好度（避免表格/图片依赖，联系方式与技能关键词清晰）。
export function scoreAtsFriendly(resume) {
  const basic = resume?.basic || {};
  const text = collectResumeText(resume);
  let score = 0;
  const notes = [];
  if (String(basic.phone || '').trim()) score += 25; else notes.push('缺手机号');
  if (String(basic.email || '').trim()) score += 25; else notes.push('缺邮箱');
  if (/\b\d{4}[-年]\d{1,2}\b|\d{4}\.\d{1,2}/.test(text)) score += 25; else notes.push('时间格式不规范');
  if ((resume?.skill || []).some((i) => String(i?.items || '').trim())) score += 25; else notes.push('技能项为空');
  return { score, advice: notes.length ? `ATS 优化：${notes.join('、')}` : 'ATS 友好度良好' };
}

const DIMENSIONS = [
  { key: 'completeness', label: '基础信息', weight: 0.18, fn: scoreCompleteness },
  { key: 'quantification', label: '量化成果', weight: 0.22, fn: scoreQuantification },
  { key: 'actionVerbs', label: '动词强度', weight: 0.18, fn: scoreActionVerbs },
  { key: 'breadth', label: '内容丰富度', weight: 0.16, fn: scoreBreadth },
  { key: 'timeline', label: '时间线', weight: 0.13, fn: scoreTimeline },
  { key: 'ats', label: 'ATS 友好度', weight: 0.13, fn: scoreAtsFriendly },
];

/**
 * 综合健康度评分。
 * @returns {{ total: number, level: string, dimensions: Array, suggestions: string[] }}
 */
export function analyzeResumeHealth(resume) {
  const dimensions = DIMENSIONS.map(({ key, label, weight, fn }) => {
    const { score, advice } = fn(resume);
    return { key, label, score, weight, advice };
  });
  const total = clamp(dimensions.reduce((sum, d) => sum + d.score * d.weight, 0));
  const level = total >= 85 ? '优秀' : total >= 70 ? '良好' : total >= 50 ? '待优化' : '需大修';
  const suggestions = dimensions
    .filter((d) => d.score < 80)
    .sort((a, b) => a.score - b.score)
    .map((d) => d.advice);
  return { total, level, dimensions, suggestions };
}

// 关键词密度检测（ATS 专用）：统计 JD 关键词在简历文本中出现的次数。
export function analyzeAtsKeywords(resume, jdText) {
  const raw = String(jdText || '');
  if (!raw.trim()) return { keywords: [], matched: [], missing: [], score: 0, summary: '请先粘贴岗位描述' };
  const parts = raw
    .split(/[\s，,、。；;：:\n\r\t/|｜（）()【】[\]{}「」《》"'·\-—]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 12);
  const stop = new Set(['我们', '岗位', '职位', '要求', '优先', '熟悉', '掌握', '负责', '参与', '具备', '相关', '工作', '经验', '能力', '以及', '并且', '公司', '团队', '员工', '待遇', '福利']);
  // 保留原文大小写用于展示；按小写去重，避免 React / react 重复计数。
  const keywords = [];
  const seen = new Set();
  for (const part of parts) {
    if (!/[\u4e00-\u9fa5A-Za-z0-9]/.test(part)) continue;
    const lower = part.toLowerCase();
    if (stop.has(lower) || seen.has(lower)) continue;
    seen.add(lower);
    keywords.push(part);
    if (keywords.length >= 15) break;
  }
  const resumeText = (collectResumeText(resume) + ' ' + String(resume?.basic?.intention || '')).toLowerCase();
  const matched = [];
  const missing = [];
  for (const kw of keywords) {
    if (resumeText.includes(kw.toLowerCase())) matched.push(kw); else missing.push(kw);
  }
  const score = keywords.length ? clamp((matched.length / keywords.length) * 100) : 0;
  return {
    keywords,
    matched,
    missing,
    score,
    summary: keywords.length
      ? `命中 ${matched.length}/${keywords.length} 个岗位关键词${missing.length ? `，缺少：${missing.slice(0, 8).join('、')}` : '，覆盖完整'}`
      : '未能从岗位描述中提取关键词',
  };
}
