// 阶段三：Agent 长期记忆。
// 保存用户跨任务复用的偏好（行业、措辞风格、常投岗位、不希望出现的词），
// 下次任务注入 system 提示。抽取逻辑是确定性纯函数，便于单测与可解释性。
// 密钥不进前端：本模块只碰 localStorage，不接触任何 AI 凭证。

const STORAGE_KEY = 'resume-builder-agent-memory-v1';

const str = (v) => (v == null ? '' : String(v).trim());
const uniq = (arr) => [...new Set((arr || []).map(str).filter(Boolean))];

export function createEmptyMemory() {
  return { industry: '', style: '', targetRoles: [], avoidedWords: [], updatedAt: 0 };
}

// 规整外部数据为合法记忆结构，坏数据一律降级为默认值。
export function normalizeMemory(raw) {
  if (!raw || typeof raw !== 'object') return createEmptyMemory();
  const roles = Array.isArray(raw.targetRoles) ? raw.targetRoles : [];
  const words = Array.isArray(raw.avoidedWords) ? raw.avoidedWords : [];
  return {
    industry: str(raw.industry).slice(0, 60),
    style: str(raw.style).slice(0, 60),
    targetRoles: uniq(roles).slice(0, 20).map((v) => v.slice(0, 40)),
    avoidedWords: uniq(words).slice(0, 20).map((v) => v.slice(0, 40)),
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  };
}

// 成对引号（中英文直/弯引号）内的内容，用于「别用"负责"」这类明确指令。
function quotedTerms(text) {
  const out = [];
  const re = /["'`"'「『]([^"'`"'」』]{1,30})["'`"'」』]/g;
  let m;
  while ((m = re.exec(text))) out.push(m[1].trim());
  return out.filter(Boolean);
}

// 确定性偏好抽取：只识别明确的中文指令句式，不做语义推断。
// 返回与现有记忆结构相同的"增量"，由 mergeMemory 去重合并。
export function extractPreferences(text) {
  const delta = createEmptyMemory();
  if (typeof text !== 'string' || !text.trim()) return delta;
  const t = text.trim();
  let m;

  // 1) 不希望出现的词：别用X / 不要用X / 不用X / 避免X / 不要写X
  const avoidRe = /(?:别用|不要用|不用|避免|不要写|不要出现|禁用)([\s\S]{1,40}?)(?:[，。；,;.!！\n]|$)/g;
  const avoidCandidates = [];
  while ((m = avoidRe.exec(t))) {
    const raw = m[1].trim();
    const quoted = quotedTerms(raw);
    if (quoted.length) avoidCandidates.push(...quoted);
    else {
      const cleaned = raw
        .replace(/^(这些?|这个|那个|以下|下列|使用)/, '')
        .replace(/(这个词|这类词|等词|等词语|词汇|词语)$/g, '')
        .trim();
      if (cleaned && cleaned.length <= 12) avoidCandidates.push(cleaned);
    }
  }
  delta.avoidedWords = uniq(avoidCandidates).filter((w) => !w.includes('岗位') && !w.includes('行业'));

  // 2) 行业：我是做XX行业 / 从事XX行业 / 在XX行业
  const industryRe = /(?:我是(?:做)?|从事|在|属于)([\u4e00-\u9fa5A-Za-z0-9]{2,16}?)(?:行业|领域)/;
  m = industryRe.exec(t);
  if (m) delta.industry = m[1].trim();

  // 3) 常投岗位：目标是XX / 想投XX / 常投XX / 面试XX岗位
  const roleRe = /(?:目标是|想投|常投|投递|面试|应聘)([\u4e00-\u9fa5A-Za-z0-9+/]{2,20}?)(?:岗位|职位)?(?:[，。；,;.!！\n]|$)/g;
  const roles = [];
  while ((m = roleRe.exec(t))) {
    const role = m[1].trim();
    if (role && role.length <= 20) roles.push(role);
  }
  delta.targetRoles = uniq(roles);

  // 4) 措辞风格：用XX风格 / 风格XX / 措辞XX / 语气XX
  const styleRe = /(?:请用|请|采用|偏好|喜欢|倾向|用)?([\u4e00-\u9fa5]{2,10}?)(?:的)?(?:风格|措辞|语气|口吻)/;
  m = styleRe.exec(t);
  if (m) delta.style = m[1].trim();

  return delta;
}

// 合并偏好：新值覆盖标量，数组去重累加；updatedAt 取较大值。
export function mergeMemory(existing, delta) {
  const base = normalizeMemory(existing);
  const add = normalizeMemory(delta);
  return normalizeMemory({
    industry: add.industry || base.industry,
    style: add.style || base.style,
    targetRoles: uniq([...base.targetRoles, ...add.targetRoles]),
    avoidedWords: uniq([...base.avoidedWords, ...add.avoidedWords]),
    updatedAt: Math.max(base.updatedAt, add.updatedAt || Date.now()),
  });
}

// 记忆转 system 提示片段：无偏好时返回空串，避免污染提示。
export function memoryToPrompt(memory) {
  const mem = normalizeMemory(memory);
  const lines = [];
  if (mem.industry) lines.push(`用户所在行业：${mem.industry}。`);
  if (mem.targetRoles.length) lines.push(`用户常投岗位：${mem.targetRoles.join('、')}。`);
  if (mem.style) lines.push(`用户偏好的措辞风格：${mem.style}。`);
  if (mem.avoidedWords.length) lines.push(`用户不希望简历中出现这些词：${mem.avoidedWords.join('、')}。改写时必须避开。`);
  return lines.length ? `\n\n以下是用户的长期偏好，请始终遵守：\n${lines.join('\n')}` : '';
}

// 从 localStorage 读取记忆（损坏数据降级为空记忆）。
export function loadMemory(storage) {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return createEmptyMemory();
  try {
    const raw = store.getItem(STORAGE_KEY);
    return raw ? normalizeMemory(JSON.parse(raw)) : createEmptyMemory();
  } catch {
    return createEmptyMemory();
  }
}

// 保存记忆，返回保存后的结构；存储不可用时静默降级（内存态仍可用）。
export function saveMemory(memory, storage) {
  const next = normalizeMemory({ ...memory, updatedAt: Date.now() });
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // 存储不可用时静默降级
  }
  return next;
}

export function clearMemory(storage) {
  const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
  try {
    store?.removeItem(STORAGE_KEY);
  } catch {
    // 静默降级
  }
  return createEmptyMemory();
}

// 序列化记忆为可下载的 JSON 文本（跨环境迁移：本地 ↔ 线上）。
export function exportMemory(memory) {
  return JSON.stringify(normalizeMemory(memory), null, 2);
}

// 从 JSON 文本恢复记忆；坏数据降级为空记忆，不抛错。
export function importMemory(text) {
  try {
    return normalizeMemory(JSON.parse(text));
  } catch {
    return createEmptyMemory();
  }
}
