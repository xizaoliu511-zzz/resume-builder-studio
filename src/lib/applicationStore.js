// 投递追踪：确定性纯函数 + localStorage 持久化（不依赖 React）。
// 与简历库隔离，按简历 id 分组存储，避免切换简历串数据。

export const APPLICATION_KEY = 'resume-builder-applications-v1';

export const STATUS_OPTIONS = ['待投', '已投', '面试', 'offer', '拒绝'];

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export function normalizeApplication(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const company = String(raw.company || '').trim();
  if (!company) return null;
  return {
    id: String(raw.id || uid()),
    company,
    position: String(raw.position || '').trim(),
    jdText: String(raw.jdText || '').slice(0, 50000),
    matchScore: Number.isFinite(raw.matchScore) ? Math.max(0, Math.min(100, raw.matchScore)) : null,
    status: STATUS_OPTIONS.includes(raw.status) ? raw.status : '待投',
    deadline: String(raw.deadline || ''),
    note: String(raw.note || '').slice(0, 5000),
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

export function createApplication(input = {}) {
  const now = Date.now();
  return normalizeApplication({ ...input, id: uid(), createdAt: now, updatedAt: now });
}

export function updateApplication(list, id, patch) {
  return list.map((item) =>
    item.id === id ? { ...item, ...patch, id: item.id, updatedAt: Date.now() } : item
  );
}

export function removeApplication(list, id) {
  return list.filter((item) => item.id !== id);
}

// 按状态分组统计。
export function groupByStatus(list) {
  const groups = Object.fromEntries(STATUS_OPTIONS.map((s) => [s, []]));
  for (const item of list || []) {
    if (groups[item.status]) groups[item.status].push(item);
  }
  return groups;
}

// 汇总统计：总数、各状态数量、平均匹配分。
export function summarizeApplications(list) {
  const items = list || [];
  const scored = items.filter((i) => Number.isFinite(i.matchScore));
  const avg = scored.length
    ? Math.round(scored.reduce((sum, i) => sum + i.matchScore, 0) / scored.length)
    : null;
  return {
    total: items.length,
    byStatus: Object.fromEntries(
      STATUS_OPTIONS.map((s) => [s, items.filter((i) => i.status === s).length])
    ),
    avgScore: avg,
  };
}

// 存储层：读取所有简历的投递记录（按 resumeId 分组的扁平数组）。
export function loadApplications(storage, resumeId) {
  try {
    const raw = storage?.getItem(APPLICATION_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const items = Array.isArray(parsed?.[resumeId]) ? parsed[resumeId] : [];
    return items.map(normalizeApplication).filter(Boolean);
  } catch {
    return [];
  }
}

export function saveApplications(storage, resumeId, list) {
  try {
    const raw = storage?.getItem(APPLICATION_KEY);
    let parsed = {};
    if (raw) {
      try {
        const value = JSON.parse(raw);
        if (value && typeof value === 'object' && !Array.isArray(value)) parsed = value;
      } catch {
        parsed = {};
      }
    }
    parsed[resumeId] = list;
    storage?.setItem(APPLICATION_KEY, JSON.stringify(parsed));
  } catch {
    // 存储不可用时静默降级
  }
}
