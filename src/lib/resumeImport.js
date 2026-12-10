// 一键导入简历：文件 → 纯文本 → AI 结构化 → 简历内容字段。
// 编排层可注入依赖，单测不联网、不依赖真实 File。
import { describeLLMError, generateText, resolveModel } from './cloudClient';
import { extractJson, normalizeAIResume, RESUME_SYSTEM_PROMPT } from './aiResume';
import { extractTextFromFile, getFileKind } from './fileParser';

const KIND_LABEL = { pdf: 'PDF', docx: 'Word', text: '文本' };

// 一次文件导入的完整流程，返回 { content, label, charCount, truncated }。
// 依赖通过 deps 注入，便于单测替换。
export async function importResumeFromFile(file, onProgress, deps = {}) {
  const readText = deps.extractTextFromFile || extractTextFromFile;
  const resolve = deps.resolveModel || resolveModel;
  const generate = deps.generateText || generateText;
  const detectKind = deps.getFileKind || getFileKind;

  if (!file) throw new Error('请先选择一个文件');
  const kind = detectKind(file.name);
  if (kind === 'unsupported') {
    throw new Error('暂不支持该格式，请选择 PDF、Word(.docx) 或 TXT/Markdown 文件');
  }
  const label = KIND_LABEL[kind] || '文件';

  const { text, truncated } = await readText(file, onProgress || (() => {}));
  if (!text || !text.trim()) {
    throw new Error('文件里没有读取到文字，请换一份包含文字的简历');
  }

  let raw;
  try {
    const model = await resolve();
    const out = await generate({
      system: RESUME_SYSTEM_PROMPT,
      user: text,
      model,
      responseFormat: { type: 'json_object' },
    });
    raw = out?.text;
  } catch (err) {
    throw new Error(describeLLMError(err));
  }

  const content = normalizeAIResume(extractJson(raw));
  if (!content) {
    throw new Error('AI 返回内容无法识别，请换一份简历文件再试');
  }
  return { content, label, charCount: text.length, truncated };
}
