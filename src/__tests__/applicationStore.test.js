import { describe, expect, it } from 'vitest';
import {
  createApplication, normalizeApplication, updateApplication, removeApplication,
  groupByStatus, summarizeApplications, loadApplications, saveApplications, APPLICATION_KEY,
  STATUS_OPTIONS,
} from '../lib/applicationStore';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
  };
}

describe('投递追踪存储', () => {
  it('创建投递记录并规范化', () => {
    const app = createApplication({ company: '字节', position: '前端', jdText: 'React', status: '面试', matchScore: 88 });
    expect(app.id).toBeTruthy();
    expect(app.status).toBe('面试');
    expect(app.matchScore).toBe(88);
  });

  it('空公司名被过滤', () => {
    expect(normalizeApplication({ company: '  ' })).toBeNull();
  });

  it('非法状态回退为待投，分数越界被夹紧', () => {
    const app = normalizeApplication({ company: 'A', status: '未知', matchScore: 150 });
    expect(app.status).toBe('待投');
    expect(app.matchScore).toBe(100);
  });

  it('更新与删除', () => {
    const a = createApplication({ company: 'A' });
    const b = createApplication({ company: 'B' });
    const updated = updateApplication([a, b], a.id, { status: '已投' });
    expect(updated.find((i) => i.id === a.id).status).toBe('已投');
    expect(removeApplication(updated, a.id)).toHaveLength(1);
  });

  it('按状态分组与汇总', () => {
    const list = [
      createApplication({ company: 'A', status: '待投', matchScore: 60 }),
      createApplication({ company: 'B', status: '面试', matchScore: 80 }),
      createApplication({ company: 'C', status: '面试' }),
    ];
    const groups = groupByStatus(list);
    expect(groups['面试']).toHaveLength(2);
    expect(groups['待投']).toHaveLength(1);
    const summary = summarizeApplications(list);
    expect(summary.total).toBe(3);
    expect(summary.avgScore).toBe(70);
    expect(STATUS_OPTIONS).toContain('offer');
  });

  it('按简历 id 分组持久化，互不串数据', () => {
    const storage = makeStorage();
    saveApplications(storage, 'r1', [createApplication({ company: 'A' })]);
    saveApplications(storage, 'r2', [createApplication({ company: 'B' }), createApplication({ company: 'C' })]);
    expect(loadApplications(storage, 'r1')).toHaveLength(1);
    expect(loadApplications(storage, 'r2')).toHaveLength(2);
    expect(loadApplications(storage, 'r3')).toHaveLength(0);
  });

  it('损坏数据不抛异常', () => {
    const storage = makeStorage();
    storage.setItem(APPLICATION_KEY, '{bad json');
    expect(loadApplications(storage, 'r1')).toEqual([]);
  });
});
