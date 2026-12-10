// 岗位适配分析：基于 JD 与当前简历，给出「需补充的技能」「可强化的专业优势」「修改建议」。
// prompt 构造为纯函数，调用走 cloudClient.generateText；输出 JSON 由 parseJsonLoose 解析。

import { generateText, describeLLMError } from './cloudClient';
import { resumeBrief, parseJsonLoose } from './careerWriters';

// 构造 prompt（纯函数）。
export function buildJdGapPrompt(resume, jdText) {
  const profile = resumeBrief(resume);
  const jd = String(jdText || '').trim();
  if (!jd) return null;
  return {
    system: '你是资深招聘顾问兼简历教练。只输出合法 JSON，不要解释、不要 Markdown 代码块。',
    user: `请对照以下【岗位描述】与【简历】，输出这份简历投递该岗位时的适配分析。
只输出 JSON，格式：
{"skillsToAdd":[{"name":"需补充的技能名","reason":"为什么岗位需要、简历里缺什么","priority":"高|中|低"}],"strengths":[{"name":"可强化的专业优势","reason":"简历里哪段经历/技能匹配岗位，怎么强调"}],"suggestions":["针对这份 JD 的简历修改建议"]}
要求：
- skillsToAdd 只列岗位明确要求但简历里没有或明显不足的技能，最多 6 项，按 priority 从高到低；
- strengths 只列简历里真实存在、且岗位看重的技能/经历/资质，最多 6 项，不得编造；
- suggestions 给出 2-4 条可操作的修改动作（如把某经历改写为含 JD 关键词的表述）；
- 引用 JD 中的岗位名称、职责和要求原词；不要虚构简历中不存在的事实。

【岗位描述】
${jd}

【简历】
${profile}`,
  };
}

// 归一化 LLM 输出，确保结构稳定。
export function normalizeJdGap(data) {
  const safeList = (value, fields) => (Array.isArray(value) ? value : [])
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const row = {};
      for (const key of fields) row[key] = String(item[key] || '').trim();
      return row;
    })
    .filter((item) => item.name);
  return {
    skillsToAdd: safeList(data?.skillsToAdd, ['name', 'reason', 'priority']),
    strengths: safeList(data?.strengths, ['name', 'reason']),
    suggestions: (Array.isArray(data?.suggestions) ? data.suggestions : [])
      .map((s) => String(s || '').trim())
      .filter(Boolean),
  };
}

// 异步分析：返回 { ok, data, error }。
export async function analyzeJdGap(resume, jdText) {
  if (!String(jdText || '').trim()) {
    return { ok: false, data: null, error: '请先粘贴岗位描述（JD）' };
  }
  const prompt = buildJdGapPrompt(resume, jdText);
  if (!prompt) return { ok: false, data: null, error: '岗位描述为空' };
  try {
    const { text } = await generateText(prompt);
    const parsed = parseJsonLoose(text);
    if (!parsed) return { ok: false, data: null, error: '分析结果格式异常，请重试' };
    const data = normalizeJdGap(parsed);
    if (!data.skillsToAdd.length && !data.strengths.length && !data.suggestions.length) {
      return { ok: false, data: null, error: '分析未返回有效内容，请补充 JD 后重试' };
    }
    return { ok: true, data, error: '' };
  } catch (err) {
    return { ok: false, data: null, error: describeLLMError(err) };
  }
}
