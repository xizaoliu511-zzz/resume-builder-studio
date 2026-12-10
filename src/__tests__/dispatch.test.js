import { describe, it, expect } from 'vitest';
import { accumulateToolCalls } from '../lib/cloudClient';
import { buildGoalMessage } from '../agent/dispatch';

describe('accumulateToolCalls 流式分片累积', () => {
  it('按 index 累积参数分片', () => {
    const fragments = [
      { index: 0, id: 'call_1', type: 'function', function: { name: 'analyze_jd', arguments: '{"text"' } },
      { index: 0, function: { arguments: ':"React 工程师"}' } },
    ];
    const result = accumulateToolCalls(fragments);
    expect(result.length).toBe(1);
    expect(result[0].id).toBe('call_1');
    expect(result[0].function.name).toBe('analyze_jd');
    expect(JSON.parse(result[0].function.arguments)).toEqual({ text: 'React 工程师' });
  });

  it('多个工具调用按 index 排序', () => {
    const fragments = [
      { index: 1, id: 'b', function: { name: 'match_score', arguments: '{}' } },
      { index: 0, id: 'a', function: { name: 'analyze_jd', arguments: '{}' } },
    ];
    const result = accumulateToolCalls(fragments);
    expect(result.map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('空分片返回空数组', () => {
    expect(accumulateToolCalls([])).toEqual([]);
    expect(accumulateToolCalls(undefined)).toEqual([]);
  });
});

describe('buildGoalMessage', () => {
  it('包含目标与简历摘要', () => {
    const msg = buildGoalMessage('分析这份 JD 缺哪些技能', {
      basic: { intention: '前端工程师' },
      skill: [{ category: '前端', items: 'React' }],
      project: [{ name: '后台系统' }],
    });
    expect(msg).toContain('分析这份 JD 缺哪些技能');
    expect(msg).toContain('前端工程师');
    expect(msg).toContain('React');
    expect(msg).toContain('后台系统');
  });

  it('空简历不崩溃', () => {
    const msg = buildGoalMessage('帮我优化', null);
    expect(msg).toContain('帮我优化');
    expect(msg).toContain('未填写');
  });
});
