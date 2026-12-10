// 简历快照：编辑历史（自动）+ 同岗多版本（手动）共用一套确定性存储。
// 按简历 id 分组，写入 localStorage；快照是完整简历深拷贝。

export const SNAPSHOT_KEY = 'resume-builder-snapshots-v1';
const HISTORY_LIMIT = 30;
const VERSION_LIMIT = 20;

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
const clone = (data) => JSON.parse(JSON.stringify(data));

function readAll(storage) {
  try {
    const raw = storage?.getItem(SNAPSHOT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(storage, all) {
  try {
    storage?.setItem(SNAPSHOT_KEY, JSON.stringify(all));
  } catch {
    // 存储不可用时静默降级
  }
}

function normalizeSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || !raw.data) return null;
  return {
    id: String(raw.id || uid()),
    data: raw.data,
    label: String(raw.label || ''),
    jdText: String(raw.jdText || '').slice(0, 50000),
    matchScore: Number.isFinite(raw.matchScore) ? Math.max(0, Math.min(100, raw.matchScore)) : null,
    createdAt: Number(raw.createdAt) || Date.now(),
  };
}

// 追加一条编辑历史；内容无变化时不重复记录。
export function appendHistory(storage, resumeId, resume) {
  if (!resumeId || !resume) return null;
  const all = readAll(storage);
  const bucket = all[resumeId] || { history: [], versions: [] };
  const history = Array.isArray(bucket.history) ? bucket.history.map(normalizeSnapshot).filter(Boolean) : [];
  const last = history[history.length - 1];
  if (last && JSON.stringify(last.data) === JSON.stringify(resume)) return null;
  const snapshot = normalizeSnapshot({ id: uid(), data: clone(resume), label: '自动快照', createdAt: Date.now() });
  bucket.history = [...history, snapshot].slice(-HISTORY_LIMIT);
  all[resumeId] = bucket;
  writeAll(storage, all);
  return snapshot;
}

export function listHistory(storage, resumeId) {
  const bucket = readAll(storage)[resumeId];
  return Array.isArray(bucket?.history)
    ? bucket.history.map(normalizeSnapshot).filter(Boolean).slice().reverse()
    : [];
}

// 保存一个对比版本（带标签、JD、匹配分）。
export function saveVersion(storage, resumeId, { resume, label, jdText, matchScore }) {
  if (!resumeId || !resume) return null;
  const all = readAll(storage);
  const bucket = all[resumeId] || { history: [], versions: [] };
  const versions = Array.isArray(bucket.versions) ? bucket.versions.map(normalizeSnapshot).filter(Boolean) : [];
  const snapshot = normalizeSnapshot({
    id: uid(), data: clone(resume), label: label || `版本 ${versions.length + 1}`,
    jdText, matchScore, createdAt: Date.now(),
  });
  bucket.versions = [...versions, snapshot].slice(-VERSION_LIMIT);
  all[resumeId] = bucket;
  writeAll(storage, all);
  return snapshot;
}

export function listVersions(storage, resumeId) {
  const bucket = readAll(storage)[resumeId];
  return Array.isArray(bucket?.versions)
    ? bucket.versions.map(normalizeSnapshot).filter(Boolean).slice().reverse()
    : [];
}

export function removeVersion(storage, resumeId, versionId) {
  const all = readAll(storage);
  const bucket = all[resumeId];
  if (!bucket) return;
  bucket.versions = (bucket.versions || []).filter((v) => v?.id !== versionId);
  writeAll(storage, all);
}

// 差异摘要：对比两份简历各字段的增删，返回人类可读的变更条目。
export function diffResumes(before, after) {
  const changes = [];
  const sections = ['education', 'work', 'project', 'skill', 'honor'];
  const basicFields = ['name', 'phone', 'email', 'intention', 'location', 'website'];

  for (const key of basicFields) {
    const a = String(before?.basic?.[key] || '');
    const b = String(after?.basic?.[key] || '');
    if (a !== b) changes.push({ section: '基础信息', text: `${key}：${a || '空'} → ${b || '空'}` });
  }
  for (const section of sections) {
    const a = (before?.[section] || []).length;
    const b = (after?.[section] || []).length;
    if (a !== b) changes.push({ section: sectionName(section), text: `${a} 条 → ${b} 条` });
  }
  if (before?.template !== after?.template) {
    changes.push({ section: '模板', text: `${before?.template || '-'} → ${after?.template || '-'}` });
  }
  return changes;
}

function sectionName(key) {
  return {
    education: '教育经历', work: '工作经历', project: '项目经历',
    skill: '专业技能', honor: '荣誉附加',
  }[key] || key;
}

// 版本对比表：把每个版本的匹配分与关键字段摘出来。
export function buildComparisonTable(versions) {
  return (versions || []).map((v) => ({
    id: v.id,
    label: v.label,
    matchScore: v.matchScore,
    createdAt: v.createdAt,
    intention: String(v.data?.basic?.intention || ''),
    skillCount: (v.data?.skill || []).length,
    workCount: (v.data?.work || []).length,
    projectCount: (v.data?.project || []).length,
  }));
}
