// 云端大模型客户端：免密钥调用，密钥不进前端。
// endpoint / publishableKey 来自云服务 publicConfig，属于可公开的客户端配置。
import { createWorkBuddyCloud } from '@tencent-ai/workbuddy-cloud-sdk';

const CLOUD_CONFIG = {
  endpoint: 'https://resume-writer-studio.app.workbuddy.host',
  publishableKey: 'wbpk_3Cy4GqJt05O2aIRYgfNYOb_6BTfckrdUtWBmOYm0ouSEELpXcsok4OQ',
};

export const cloud = createWorkBuddyCloud(CLOUD_CONFIG);

// 默认模型：取自云服务 inspect 的 available 列表（平台基线）。
// 运行时会先用 models.list() 校验，取第一个未禁用的模型兜底。
export const DEFAULT_MODEL = 'auto';

// 一次性文本生成：收集流式 content，返回完整文本。
// 所有调用都必须以 system 消息开头（SDK 强制）。
export async function generateText({ system, user, model = DEFAULT_MODEL, responseFormat, signal }) {
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];

  const createOptions = {
    model,
    messages,
    stream: true,
    stream_options: { include_usage: true },
  };
  if (responseFormat) createOptions.response_format = responseFormat;
  if (signal) createOptions.signal = signal;

  let answer = '';
  let usage = null;
  for await (const chunk of cloud.llm.chat.completions.create(createOptions)) {
    const delta = chunk.choices?.[0]?.delta;
    if (delta?.content) answer += delta.content;
    if (chunk.usage) usage = chunk.usage;
  }
  return { text: answer, usage };
}

// 把流式 tool_calls 分片按 index 累积成完整调用列表（纯函数，便于单测）。
// SDK 明确说明：首个分片带 id/function.name，后续同 index 分片追加 function.arguments。
export function accumulateToolCalls(fragments) {
  const byIndex = new Map();
  for (const frag of fragments || []) {
    const idx = frag.index ?? 0;
    const cur = byIndex.get(idx) || { id: '', type: 'function', function: { name: '', arguments: '' } };
    if (frag.id) cur.id = frag.id;
    if (frag.type) cur.type = frag.type;
    if (frag.function?.name) cur.function.name += frag.function.name;
    if (frag.function?.arguments) cur.function.arguments += frag.function.arguments;
    byIndex.set(idx, cur);
  }
  return [...byIndex.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

// 工具调用对话：传入完整多轮 messages 与 tools 定义，返回 content + 完整 tool_calls + usage。
// 所有 messages 首条必须是 system（SDK 强制），由调用方保证。
export async function chatWithTools({ messages, tools, toolChoice = 'auto', model = DEFAULT_MODEL, signal }) {
  const createOptions = {
    model,
    messages,
    stream: true,
    stream_options: { include_usage: true },
    tools,
    tool_choice: toolChoice,
  };
  if (signal) createOptions.signal = signal;

  let content = '';
  const fragments = [];
  let usage = null;
  for await (const chunk of cloud.llm.chat.completions.create(createOptions)) {
    const delta = chunk.choices?.[0]?.delta;
    if (delta?.content) content += delta.content;
    if (Array.isArray(delta?.tool_calls)) fragments.push(...delta.tool_calls);
    if (chunk.usage) usage = chunk.usage;
  }
  return { content, toolCalls: accumulateToolCalls(fragments), usage };
}

// 取可用模型：优先运行时列表，失败时回退到已确认可用的默认模型。
export async function resolveModel() {
  try {
    const models = await cloud.llm.models.list();
    const usable = models.find((item) => item.disabled !== true);
    if (usable?.id) return usable.id;
  } catch {
    // 列表接口不可用时回退默认模型
  }
  return DEFAULT_MODEL;
}

// 错误分类：把 SDK 错误翻译成用户可读的中文提示。
export function describeLLMError(error) {
  const code = error?.error?.code || error?.code || '';
  if (code === 'capability_disabled') return 'AI 功能当前未开启，请联系应用管理员。';
  if (code === 'login_required') return 'AI 功能需要登录，请先登录。';
  if (code === 'model_not_granted') return '当前模型不可用，请稍后重试。';
  if (code === 'quota_rate_limited') return '调用过于频繁，请稍后再试。';
  if (String(code).startsWith('quota_')) return 'AI 额度已用完，请联系应用管理员。';
  if (String(code).startsWith('gateway_') || String(code).startsWith('model_')) return 'AI 服务暂时不可用，请稍后重试。';
  if (String(code).startsWith('auth_')) return '访问未授权，请检查网络环境后重试。';
  if (String(code).startsWith('request_')) return '请求参数有误，请简化输入后重试。';
  return error?.message || 'AI 调用失败，请稍后重试。';
}
