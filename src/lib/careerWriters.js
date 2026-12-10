// 求职信 / 自我介绍 / 模拟面试 / 中英翻译：prompt 构造为纯函数，调用封装为异步函数。
// 生成动作统一走 cloudClient.generateText，免密钥；所有调用以 system 消息开头。

import { generateText, describeLLMError } from './cloudClient';
import { resumeToText } from '../agent/tools';

export const resumeBrief = (resume) => {
  const basic = resume?.basic || {};
  const lines = [
    `姓名：${basic.name || '未填写'}`,
    `求职意向：${basic.intention || '未填写'}`,
    `学历：${(resume?.education || []).map((i) => `${i.school || ''} ${i.degree || ''} ${i.major || ''}`).filter((s) => s.trim()).join('；') || '未填写'}`,
    `技能：${(resume?.skill || []).map((i) => `${i.category || ''}:${i.items || ''}`).filter((s) => s.trim()).join('；') || '未填写'}`,
    `工作经历：${(resume?.work || []).map((i) => `${i.company || ''} ${i.position || ''} ${i.highlights || i.description || ''}`).filter((s) => s.trim()).join('；') || '未填写'}`,
    `项目经历：${(resume?.project || []).map((i) => `${i.name || ''} ${i.role || ''} ${i.highlights || i.description || ''}`).filter((s) => s.trim()).join('；') || '未填写'}`,
    `荣誉：${(resume?.honor || []).map((i) => i.title || '').filter(Boolean).join('；') || '未填写'}`,
  ];
  return lines.join('\n');
};

// 构造求职信 prompt（纯函数）。JD 中的岗位名称/职责/要求/技能必须显式引用。
export function buildCoverLetterPrompt(resume, jdText, tone = '正式') {
  const profile = resumeBrief(resume);
  const jd = String(jdText || '').trim();
  const hasJd = Boolean(jd);
  return {
    system: '你是资深求职顾问。只输出求职信正文，不要解释、不要 Markdown 标题、不要客服话术。语言自然真诚，避免空洞套话。',
    user: `请根据以下简历与岗位描述写一封求职信。\n语气：${tone}\n字数：300-450 字。\n开头点明应聘岗位名称；中间用 2-3 个具体经历或技能证明与该岗位匹配；结尾表达意愿并致谢。${hasJd
    ? '\n必须紧扣【岗位描述】：逐条对照其中的岗位职责与任职要求，引用岗位名称、关键技能与工作内容的原词；只写简历里真实存在的经历，不编造。'
    : '\n未提供岗位描述，请基于简历求职意向写通用版本，不要虚构岗位信息。'}\n\n【简历】\n${profile}\n\n【岗位描述】\n${jd || '（未提供）'}`,
  };
}

// 构造自我介绍 prompt（纯函数）。围绕 JD 的岗位名称与核心要求组织。
export function buildSelfIntroPrompt(resume, jdText, seconds = 60) {
  const profile = resumeBrief(resume);
  const jd = String(jdText || '').trim();
  const hasJd = Boolean(jd);
  return {
    system: '你是面试辅导专家。只输出可直接口述的自我介绍稿，不要解释、不要 Markdown 标记。句子简短，口语化。',
    user: `请写一段约 ${seconds} 秒的面试自我介绍。\n结构：一句话背景 → 两项最相关经历/技能 → 与岗位的匹配点 → 结尾。${hasJd
    ? '\n必须紧扣【岗位描述】：点名应聘岗位名称，围绕岗位职责与任职要求中最高频的技能/工作内容展开，引用 JD 原词；只讲简历里真实存在的经历，不编造。'
    : '\n未提供岗位描述，请写通用版本，不要虚构岗位信息。'}\n\n【简历】\n${profile}\n\n【岗位描述】\n${jd || '（未提供）'}`,
  };
}

// 构造模拟面试 prompt（纯函数）。
export function buildInterviewPrompt(resume, jdText, count = 5) {
  const profile = resumeBrief(resume);
  const jd = String(jdText || '').trim() || '基于简历内容提问';
  return {
    system: '你是资深面试官。只输出合法 JSON 数组，不要任何解释文字或 Markdown 代码块。',
    user: `基于以下简历和岗位，出 ${count} 道面试问题。\n每道题包含：question（问题）、followup（追问）、point（回答要点，20 字内）、category（类别：项目/技能/行为/动机）。\n只输出 JSON 数组，格式：[{"question":"...","followup":"...","point":"...","category":"..."}]。\n问题要具体，紧扣简历里的公司/项目/技能，不要泛泛而问。\n\n【简历】\n${profile}\n\n【岗位】\n${jd}`,
  };
}

// 构造中英互译 prompt（纯函数）。
export function buildTranslatePrompt(resume, target = 'en') {
  const source = JSON.stringify(resume, null, 2);
  const targetName = target === 'en' ? '英文' : '中文';
  return {
    system: '你是专业简历翻译。只输出合法 JSON，不要解释、不要 Markdown 代码块。',
    user: `把下面简历 JSON 中的所有自然语言文本翻译成${targetName}，保持 JSON 结构与键名完全不变，日期/数字/邮箱/电话/网址/技术名词原样保留。只输出 JSON。\n\n${source}`,
  };
}

// JSON 提取：兼容模型输出带 ```json 包裹或前后说明文字的情况。
export function parseJsonLoose(text) {
  const str = String(text || '').trim();
  const fenced = str.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : str;
  const start = candidate.search(/[[{]/);
  const end = Math.max(candidate.lastIndexOf(']'), candidate.lastIndexOf('}'));
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

// 异步生成：返回 { ok, text, data, error }，错误统一转成中文提示。
async function runGenerate(prompt) {
  try {
    const { text } = await generateText(prompt);
    return { ok: true, text, data: parseJsonLoose(text) };
  } catch (err) {
    return { ok: false, text: '', data: null, error: describeLLMError(err) };
  }
}

export const generateCoverLetter = (resume, jdText, tone) => runGenerate(buildCoverLetterPrompt(resume, jdText, tone));
export const generateSelfIntro = (resume, jdText, seconds) => runGenerate(buildSelfIntroPrompt(resume, jdText, seconds));
export const generateInterviewQuestions = (resume, jdText, count) => runGenerate(buildInterviewPrompt(resume, jdText, count));
export const generateTranslation = (resume, target) => runGenerate(buildTranslatePrompt(resume, target));

// 简历文本摘要（供 UI 展示字数与是否为空）。
export function resumeTextStats(resume) {
  const text = resumeToText(resume);
  return { chars: text.length, empty: text.length === 0 };
}
