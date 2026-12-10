import { describe, expect, it, vi } from 'vitest';
import { importResumeFromFile } from '../lib/resumeImport';

const AI_JSON = JSON.stringify({
  basic: { name: '张三', phone: '13800000000' },
  education: [{ school: '某某大学' }],
  work: [], project: [], skill: [{ category: '前端', items: 'React' }], honor: [],
});

const base = (overrides = {}) => ({
  extractTextFromFile: vi.fn(async () => ({ text: '张三 13800000000 某某大学', truncated: false })),
  resolveModel: vi.fn(async () => 'fake-model'),
  generateText: vi.fn(async () => ({ text: AI_JSON })),
  getFileKind: vi.fn(() => 'pdf'),
  ...overrides,
});

describe('importResumeFromFile', () => {
  it('成功导入文件返回结构化简历与元信息', async () => {
    const deps = base();
    const onProgress = vi.fn();
    const out = await importResumeFromFile({ name: 'r.pdf' }, onProgress, deps);
    expect(out.content.basic.name).toBe('张三');
    expect(out.content.education).toHaveLength(1);
    expect(out.label).toBe('PDF');
    expect(out.charCount).toBeGreaterThan(0);
    expect(deps.extractTextFromFile).toHaveBeenCalledWith({ name: 'r.pdf' }, onProgress);
    expect(deps.generateText).toHaveBeenCalledTimes(1);
  });

  it('不支持的格式直接报错且不调用 AI', async () => {
    const deps = base({ getFileKind: vi.fn(() => 'unsupported') });
    await expect(importResumeFromFile({ name: 'x.exe' }, null, deps)).rejects.toThrow('暂不支持该格式');
    expect(deps.generateText).not.toHaveBeenCalled();
  });

  it('空文件报错且不调用 AI', async () => {
    const deps = base({ extractTextFromFile: vi.fn(async () => ({ text: '   ', truncated: false })) });
    await expect(importResumeFromFile({ name: 'r.txt' }, null, deps)).rejects.toThrow('没有读取到文字');
    expect(deps.generateText).not.toHaveBeenCalled();
  });

  it('AI 输出不可识别时报错', async () => {
    const deps = base({ generateText: vi.fn(async () => ({ text: 'not json' })) });
    await expect(importResumeFromFile({ name: 'r.pdf' }, null, deps)).rejects.toThrow('无法识别');
  });

  it('透传 AI 错误描述', async () => {
    const deps = base({ generateText: vi.fn(async () => { throw new Error('network down'); }) });
    await expect(importResumeFromFile({ name: 'r.pdf' }, null, deps)).rejects.toThrow();
  });

  it('无文件时报错', async () => {
    await expect(importResumeFromFile(null, null, base())).rejects.toThrow('请先选择');
  });
});
