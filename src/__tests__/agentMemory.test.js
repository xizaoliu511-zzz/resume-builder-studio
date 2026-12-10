import { describe, it, expect } from 'vitest';
import {
  createEmptyMemory,
  normalizeMemory,
  extractPreferences,
  mergeMemory,
  memoryToPrompt,
  loadMemory,
  saveMemory,
  clearMemory,
  exportMemory,
  importMemory,
} from '../lib/agentMemory';

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

describe('normalizeMemory', () => {
  it('坏数据降级为空记忆', () => {
    expect(normalizeMemory(null)).toEqual(createEmptyMemory());
    expect(normalizeMemory('x')).toEqual(createEmptyMemory());
  });

  it('数组去重并过滤空值', () => {
    const m = normalizeMemory({ targetRoles: ['前端', '前端', '', '  '], avoidedWords: ['负责', '负责'] });
    expect(m.targetRoles).toEqual(['前端']);
    expect(m.avoidedWords).toEqual(['负责']);
  });

  it('非数字时间戳归零', () => {
    expect(normalizeMemory({ updatedAt: 'bad' }).updatedAt).toBe(0);
  });
});

describe('extractPreferences', () => {
  it("抽取「别用'负责'这个词」", () => {
    const d = extractPreferences("以后写简历别用'负责'这个词");
    expect(d.avoidedWords).toContain('负责');
  });

  it('抽取多个禁用词', () => {
    const d = extractPreferences('不要用"负责"、也不要用"参与"这种词');
    expect(d.avoidedWords).toEqual(expect.arrayContaining(['负责', '参与']));
  });

  it('抽取行业', () => {
    expect(extractPreferences('我是做互联网行业的').industry).toBe('互联网');
    expect(extractPreferences('我从事教育行业').industry).toBe('教育');
  });

  it('抽取常投岗位', () => {
    expect(extractPreferences('目标是前端工程师').targetRoles).toContain('前端工程师');
  });

  it('抽取措辞风格', () => {
    expect(extractPreferences('请用简洁的风格').style).toBe('简洁');
  });

  it('无偏好文本返回空增量', () => {
    expect(extractPreferences('今天天气不错')).toEqual(createEmptyMemory());
    expect(extractPreferences('')).toEqual(createEmptyMemory());
  });
});

describe('mergeMemory', () => {
  it('标量新值覆盖、数组去重累加', () => {
    const base = { industry: '互联网', targetRoles: ['前端'], avoidedWords: ['负责'] };
    const delta = { industry: '教育', targetRoles: ['前端', '后端'], avoidedWords: ['参与'] };
    const merged = mergeMemory(base, delta);
    expect(merged.industry).toBe('教育');
    expect(merged.targetRoles).toEqual(['前端', '后端']);
    expect(merged.avoidedWords).toEqual(['负责', '参与']);
  });

  it('空增量保留原值', () => {
    const base = { industry: '互联网', avoidedWords: ['负责'] };
    const merged = mergeMemory(base, createEmptyMemory());
    expect(merged.industry).toBe('互联网');
    expect(merged.avoidedWords).toEqual(['负责']);
  });
});

describe('memoryToPrompt', () => {
  it('空记忆返回空串，不污染提示', () => {
    expect(memoryToPrompt(createEmptyMemory())).toBe('');
  });

  it('包含全部偏好并强调禁用词', () => {
    const p = memoryToPrompt({
      industry: '互联网',
      targetRoles: ['前端', '全栈'],
      style: '简洁',
      avoidedWords: ['负责', '参与'],
    });
    expect(p).toContain('互联网');
    expect(p).toContain('前端、全栈');
    expect(p).toContain('简洁');
    expect(p).toContain('负责、参与');
    expect(p).toContain('避开');
  });
});

describe('记忆持久化', () => {
  it('保存后可读回', () => {
    const s = fakeStorage();
    saveMemory({ industry: '互联网', avoidedWords: ['负责'] }, s);
    const loaded = loadMemory(s);
    expect(loaded.industry).toBe('互联网');
    expect(loaded.avoidedWords).toEqual(['负责']);
    expect(loaded.updatedAt).toBeGreaterThan(0);
  });

  it('损坏的本地数据降级为空记忆', () => {
    const s = fakeStorage();
    s.setItem('resume-builder-agent-memory-v1', '{not json');
    expect(loadMemory(s)).toEqual(createEmptyMemory());
  });

  it('清空后为空', () => {
    const s = fakeStorage();
    saveMemory({ industry: '互联网' }, s);
    expect(clearMemory(s)).toEqual(createEmptyMemory());
    expect(loadMemory(s)).toEqual(createEmptyMemory());
  });
});

describe('记忆跨环境迁移（导出/导入）', () => {
  it('导出后再导入完整还原', () => {
    const mem = { industry: '互联网', targetRoles: ['实施工程师'], avoidedWords: ['负责'], style: '简洁' };
    const text = exportMemory(mem);
    const restored = importMemory(text);
    expect(restored.industry).toBe('互联网');
    expect(restored.targetRoles).toEqual(['实施工程师']);
    expect(restored.avoidedWords).toEqual(['负责']);
    expect(restored.style).toBe('简洁');
  });

  it('坏文件降级为空记忆，不抛错', () => {
    expect(importMemory('{not json')).toEqual(createEmptyMemory());
    expect(importMemory('')).toEqual(createEmptyMemory());
  });

  it('导入后可写回 localStorage 并在新环境读回', () => {
    const src = fakeStorage();
    const dst = fakeStorage();
    saveMemory({ industry: '互联网', avoidedWords: ['负责'] }, src);
    const text = exportMemory(loadMemory(src));
    const restored = importMemory(text);
    saveMemory(restored, dst);
    expect(loadMemory(dst).industry).toBe('互联网');
    expect(loadMemory(dst).avoidedWords).toEqual(['负责']);
  });
});
