import { describe, expect, it } from 'vitest';
import {
  appendHistory, listHistory, saveVersion, listVersions, removeVersion,
  diffResumes, buildComparisonTable, SNAPSHOT_KEY,
} from '../lib/resumeSnapshots';
import { createSampleResume } from '../data/resumeModel';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

describe('简历快照', () => {
  it('自动历史：内容变化才记录', () => {
    const storage = makeStorage();
    const resume = createSampleResume();
    expect(appendHistory(storage, 'r1', resume)).toBeTruthy();
    expect(appendHistory(storage, 'r1', resume)).toBeNull();
    const changed = { ...resume, template: 'modern' };
    expect(appendHistory(storage, 'r1', changed)).toBeTruthy();
    expect(listHistory(storage, 'r1')).toHaveLength(2);
  });

  it('历史按时间倒序，且是深拷贝', () => {
    const storage = makeStorage();
    const resume = createSampleResume();
    appendHistory(storage, 'r1', resume);
    resume.basic.name = '被改了';
    appendHistory(storage, 'r1', resume);
    const history = listHistory(storage, 'r1');
    expect(history[0].data.basic.name).toBe('被改了');
    expect(history[1].data.basic.name).not.toBe('被改了');
  });

  it('手动版本保存、列表、删除', () => {
    const storage = makeStorage();
    const resume = createSampleResume();
    const v1 = saveVersion(storage, 'r1', { resume, label: '运营岗版', jdText: '运营', matchScore: 80 });
    const v2 = saveVersion(storage, 'r1', { resume, label: '产品岗版', jdText: '产品', matchScore: 60 });
    expect(listVersions(storage, 'r1')).toHaveLength(2);
    expect(v1.label).toBe('运营岗版');
    removeVersion(storage, 'r1', v1.id);
    const rest = listVersions(storage, 'r1');
    expect(rest).toHaveLength(1);
    expect(rest[0].id).toBe(v2.id);
  });

  it('版本按简历隔离', () => {
    const storage = makeStorage();
    saveVersion(storage, 'r1', { resume: createSampleResume(), label: 'A' });
    expect(listVersions(storage, 'r2')).toHaveLength(0);
  });

  it('差异摘要识别模板与经历数量变化', () => {
    const before = createSampleResume();
    const after = { ...before, template: 'modern', work: [] };
    const changes = diffResumes(before, after);
    expect(changes.some((c) => c.section === '模板')).toBe(true);
    expect(changes.some((c) => c.section === '工作经历')).toBe(true);
  });

  it('对比表提取关键字段', () => {
    const storage = makeStorage();
    const resume = createSampleResume();
    saveVersion(storage, 'r1', { resume, label: 'V1', jdText: 'JD', matchScore: 75 });
    const table = buildComparisonTable(listVersions(storage, 'r1'));
    expect(table[0].label).toBe('V1');
    expect(table[0].matchScore).toBe(75);
    expect(table[0].skillCount).toBeGreaterThanOrEqual(0);
  });

  it('损坏存储不抛异常', () => {
    const storage = makeStorage();
    storage.setItem(SNAPSHOT_KEY, 'bad');
    expect(listHistory(storage, 'r1')).toEqual([]);
  });
});
