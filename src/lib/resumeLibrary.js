// 多份简历存储层：当前编辑副本 + 简历库 + 当前简历 ID
import { useCallback, useEffect, useState } from 'react';
import { createDefaultResume, createLiuXiangzengResume, migrateLegacy } from '../data/resumeModel';

export const STORAGE_KEY = 'resume-builder-v2';
export const LIBRARY_KEY = 'resume-builder-library-v1';
export const ACTIVE_KEY = 'resume-builder-active-v1';
const PRESET_KEY = 'resume-builder-preset';

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function normalizeResume(data) {
  if (!data || typeof data !== 'object') return createDefaultResume();
  if (Array.isArray(data)) return migrateLegacy(data);
  return { ...createDefaultResume(), ...data };
}

export function deriveName(resume) {
  const name = resume?.basic?.name?.trim();
  return name ? `${name}的简历` : '未命名简历';
}

export function makeEntry(name, data) {
  return {
    id: uid(),
    name: name || '未命名简历',
    updatedAt: Date.now(),
    data: normalizeResume(data),
  };
}

// 首次加载：把已有 v2 数据收编为第一份简历；预置链接则新增一份独立简历
export function initializeWorkspace() {
  const storedResume = readJson(STORAGE_KEY, null);
  let library = readJson(LIBRARY_KEY, null);
  if (!Array.isArray(library)) library = [];
  library = library
    .filter((entry) => entry && typeof entry === 'object' && entry.id)
    .map((entry) => ({
      ...entry,
      name: typeof entry.name === 'string' && entry.name.trim() ? entry.name : '未命名简历',
      data: normalizeResume(entry.data),
    }));

  let activeId = readJson(ACTIVE_KEY, null);

  // 先把旧版单份数据收编进库，再处理预置链接，避免已有简历被忽略
  if (library.length === 0 && storedResume) {
    library = [makeEntry(deriveName(storedResume), storedResume)];
    activeId = library[0].id;
  }

  try {
    const preset = new URLSearchParams(window.location.search).get('resume');
    if (preset === 'lxz' && window.localStorage.getItem(PRESET_KEY) !== 'lxz') {
      window.localStorage.setItem(PRESET_KEY, 'lxz');
      const entry = makeEntry('示例简历', createLiuXiangzengResume());
      library = [entry, ...library];
      activeId = entry.id;
    }
  } catch {
    // localStorage 不可用时忽略预置逻辑
  }

  if (library.length === 0) {
    library = [makeEntry(deriveName(null), createDefaultResume())];
  }
  if (!library.some((entry) => entry.id === activeId)) activeId = library[0].id;

  return { resume: library.find((entry) => entry.id === activeId).data, library, activeId };
}

function persistWorkspace(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.resume));
    window.localStorage.setItem(LIBRARY_KEY, JSON.stringify(state.library));
    window.localStorage.setItem(ACTIVE_KEY, JSON.stringify(state.activeId));
  } catch {
    // 存储不可用时静默降级为内存态
  }
}

export function useResumeLibrary() {
  const [state, setState] = useState(initializeWorkspace);
  const { resume, library, activeId } = state;
  const [savedAt, setSavedAt] = useState('');

  useEffect(() => {
    persistWorkspace(state);
  }, [state]);

  const touch = () =>
    setSavedAt(
      new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );

  const update = useCallback((patch) => {
    setState((prev) => {
      const nextResume = { ...prev.resume, ...patch };
      return {
        ...prev,
        resume: nextResume,
        library: prev.library.map((entry) =>
          entry.id === prev.activeId ? { ...entry, data: nextResume, updatedAt: Date.now() } : entry
        ),
      };
    });
    touch();
  }, []);

  const createResume = useCallback(() => {
    setState((prev) => {
      const entry = makeEntry('未命名简历', createDefaultResume());
      return { resume: entry.data, library: [...prev.library, entry], activeId: entry.id };
    });
    setSavedAt('');
  }, []);

  const switchResume = useCallback((id) => {
    setState((prev) => {
      const entry = prev.library.find((item) => item.id === id);
      if (!entry) return prev;
      return { ...prev, activeId: id, resume: entry.data };
    });
    setSavedAt('');
  }, []);

  const renameResume = useCallback((id, name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      library: prev.library.map((entry) =>
        entry.id === id ? { ...entry, name: trimmed, updatedAt: Date.now() } : entry
      ),
    }));
  }, []);

  const duplicateResume = useCallback((id) => {
    setState((prev) => {
      const source = prev.library.find((entry) => entry.id === id);
      if (!source) return prev;
      const entry = makeEntry(`${source.name} 副本`, JSON.parse(JSON.stringify(source.data)));
      return { ...prev, library: [...prev.library, entry], activeId: entry.id, resume: entry.data };
    });
    setSavedAt('');
  }, []);

  const deleteResume = useCallback((id) => {
    setState((prev) => {
      if (prev.library.length <= 1) return prev;
      const library = prev.library.filter((entry) => entry.id !== id);
      if (prev.activeId !== id) return { ...prev, library };
      const next = library[0];
      return { library, activeId: next.id, resume: next.data };
    });
    setSavedAt('');
  }, []);

  return {
    resume,
    library,
    activeId,
    savedAt,
    update,
    createResume,
    switchResume,
    renameResume,
    duplicateResume,
    deleteResume,
  };
}
