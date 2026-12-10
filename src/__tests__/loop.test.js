import { describe, it, expect, vi } from 'vitest';
import {
  normalizePatch,
  applyResumePatch,
  buildRewritePrompt,
  decideStop,
  runOptimizeLoop,
} from '../agent/loop';

const baseResume = () => ({
  basic: { name: '张三', intention: '' },
  skill: [],
  project: [{ name: '后台系统', description: '负责开发工作' }],
  education: [],
  work: [],
  honor: [],
});

const jd = '招聘前端工程师，要求 JavaScript、TypeScript、React、Node、Vite，3 年经验。';

describe('normalizePatch', () => {
  it('坏数据返回空补丁', () => {
    expect(normalizePatch(null)).toEqual({ intention: '', skillAdditions: [], projectRewrites: [] });
  });

  it('过滤非法项目下标与空技能', () => {
    const p = normalizePatch({
      intention: '前端工程师',
      skillAdditions: [{ category: '前端', items: 'React' }, { category: '空', items: '' }],
      projectRewrites: [{ index: -1, description: 'x' }, { index: 0, description: '改写' }],
    });
    expect(p.skillAdditions.length).toBe(1);
    expect(p.projectRewrites).toEqual([{ index: 0, description: '改写' }]);
  });
});

describe('applyResumePatch', () => {
  it('追加技能并按类别合并，不修改入参', () => {
    const base = baseResume();
    const next = applyResumePatch(base, {
      skillAdditions: [
        { category: '前端', items: 'React' },
        { category: '前端', items: 'TypeScript' },
      ],
    });
    expect(base.skill).toEqual([]);
    expect(next.skill.length).toBe(1);
    expect(next.skill[0].items).toBe('React、TypeScript');
    expect(next.basic.name).toBe('张三');
  });

  it('改写指定下标项目，越界下标忽略', () => {
    const next = applyResumePatch(baseResume(), {
      projectRewrites: [{ index: 0, description: '主导 React 项目' }, { index: 9, description: '不存在' }],
    });
    expect(next.project[0].description).toBe('主导 React 项目');
    expect(next.project.length).toBe(1);
  });

  it('更新求职意向', () => {
    expect(applyResumePatch(baseResume(), { intention: '前端工程师' }).basic.intention).toBe('前端工程师');
  });
});

describe('buildRewritePrompt', () => {
  it('包含缺口、分数与记忆偏好', () => {
    const prompt = buildRewritePrompt({
      goal: '优化到80分',
      jdText: jd,
      jd: { keywords: ['React', 'Node'] },
      scoreResult: { score: 20, matched: ['Node'], total: 5, missing: ['React'] },
      memoryPrompt: '\n用户不希望出现：负责',
    });
    expect(prompt).toContain('优化到80分');
    expect(prompt).toContain('React');
    expect(prompt).toContain('20 分');
    expect(prompt).toContain('用户不希望出现：负责');
  });
});

describe('decideStop', () => {
  it('达标返回 target', () => {
    expect(decideStop({ score: 80, targetScore: 80 })).toBe('target');
  });
  it('取消优先于达标', () => {
    expect(decideStop({ score: 90, targetScore: 80, aborted: true, timedOut: false })).toBe('cancelled');
  });
  it('超时优先于取消', () => {
    expect(decideStop({ score: 10, targetScore: 80, aborted: true, timedOut: true })).toBe('timeout');
  });
  it('未达标返回 null', () => {
    expect(decideStop({ score: 10, targetScore: 80 })).toBeNull();
  });
});

describe('runOptimizeLoop', () => {
  it('无 JD 直接停止，不调 LLM', async () => {
    const fake = vi.fn();
    const out = await runOptimizeLoop({ goal: '优化', resume: baseResume(), jdText: '', generate: fake });
    expect(out.stopped).toBe('no_jd');
    expect(fake).not.toHaveBeenCalled();
  });

  it('LLM 补齐缺失技能后达标并写回简历', async () => {
    const fake = vi.fn(async () => ({
      text: JSON.stringify({
        intention: '前端工程师',
        skillAdditions: [{ category: '前端', items: 'JavaScript、TypeScript、React、Node、Vite' }],
        projectRewrites: [],
      }),
    }));
    const applied = [];
    const out = await runOptimizeLoop({
      goal: '对标这份 JD 优化简历',
      resume: baseResume(),
      jdText: jd,
      targetScore: 80,
      maxSteps: 4,
      generate: fake,
      onApply: (r) => applied.push(r),
    });
    expect(out.stopped).toBe('target');
    expect(out.score).toBeGreaterThanOrEqual(80);
    expect(out.finalResume.skill[0].items).toContain('React');
    expect(applied.length).toBeGreaterThan(0);
    expect(out.traces.some((t) => t.phase === 'score')).toBe(true);
    expect(out.traces.some((t) => t.phase === 'rewrite')).toBe(true);
  });

  it('LLM 始终不给有效改写时在 maxSteps 停止，不编造内容', async () => {
    const fake = vi.fn(async () => ({ text: '无法改写' }));
    const out = await runOptimizeLoop({
      goal: '优化',
      resume: baseResume(),
      jdText: jd,
      targetScore: 100,
      maxSteps: 3,
      generate: fake,
    });
    expect(out.stopped).toBe('max_steps');
    expect(out.steps).toBe(3);
    expect(out.answer).toContain('最大轮次');
    expect(out.finalResume.skill).toEqual([]);
  });

  it('中途取消立即停止', async () => {
    const controller = new AbortController();
    let calls = 0;
    const fake = vi.fn(async () => {
      calls += 1;
      controller.abort();
      return { text: JSON.stringify({ skillAdditions: [{ category: '前端', items: 'React' }] }) };
    });
    const out = await runOptimizeLoop({
      goal: '优化',
      resume: baseResume(),
      jdText: jd,
      targetScore: 100,
      maxSteps: 6,
      signal: controller.signal,
      generate: fake,
    });
    expect(out.stopped).toBe('cancelled');
    expect(calls).toBe(1);
  });

  it('运营类 JD 不再误判 no_jd，循环真正执行并写回', async () => {
    const opsJd = 'WorkBuddy，优化雕花材料、拼花文案、视频剪辑等等效纹理/交付品、凹模问题排查、数据反馈、提高复购、支付宝，编写 SOP/教案/操作指南、给客户做培训，在拼多多/跨境等等场景优先，会后交付文档、操作手册/PPT';
    const applied = [];
    const fake = vi.fn(async () => ({
      text: JSON.stringify({ skillAdditions: [{ category: '运营', items: '拼多多、SOP、视频剪辑' }] }),
    }));
    const out = await runOptimizeLoop({
      goal: '对标这份 JD 优化简历',
      resume: baseResume(),
      jdText: opsJd,
      maxSteps: 2,
      generate: fake,
      onApply: (r) => applied.push(r),
    });
    expect(out.stopped).not.toBe('no_jd');
    expect(out.steps).toBeGreaterThan(0);
    expect(out.traces.some((t) => t.phase === 'score')).toBe(true);
    expect(fake).toHaveBeenCalled();
    expect(out.finalResume.skill.some((s) => s.items.includes('拼多多'))).toBe(true);
    expect(applied.length).toBeGreaterThan(0);
  });

  it('长期偏好注入改写提示', async () => {
    const fake = vi.fn(async () => ({ text: '{}' }));
    await runOptimizeLoop({
      goal: '优化',
      resume: baseResume(),
      jdText: jd,
      maxSteps: 1,
      memory: { avoidedWords: ['负责'], industry: '互联网' },
      generate: fake,
    });
    const userPrompt = fake.mock.calls[0][0].user;
    expect(userPrompt).toContain('负责');
    expect(userPrompt).toContain('互联网');
  });
});
