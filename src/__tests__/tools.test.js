import { describe, it, expect } from 'vitest';
import {
  analyzeJD,
  matchScore,
  rewriteBullet,
  structureText,
  resumeToText,
  executeTool,
  TOOL_DEFINITIONS,
} from '../agent/tools';

describe('analyze_jd', () => {
  it('提取技能关键词与任职要求', () => {
    const r = analyzeJD({ text: '招聘前端工程师：要求 React、TypeScript、Node.js，本科及以上学历，3年以上工作经验，英语 CET-6。' });
    expect(r.keywords).toContain('React');
    expect(r.keywords).toContain('TypeScript');
    expect(r.keywords).toContain('Node');
    expect(r.keywords).toContain('英语');
    expect(r.requirements.some((x) => x.includes('本科'))).toBe(true);
    expect(r.summary).toContain('技能关键词');
  });

  it('空文本返回空结果', () => {
    const r = analyzeJD({ text: '' });
    expect(r.keywords).toEqual([]);
    expect(r.requirements).toEqual([]);
    expect(r.summary).toContain('为空');
  });

  it('缺字段与超长文本不崩溃', () => {
    expect(analyzeJD({}).keywords).toEqual([]);
    const r = analyzeJD({ text: 'React '.repeat(20000) });
    expect(Array.isArray(r.keywords)).toBe(true);
  });

  it('识别岗位级别', () => {
    expect(analyzeJD({ text: '资深架构师，精通 Java' }).seniority).toBe('高级/资深');
    expect(analyzeJD({ text: '应届毕业生，实习岗' }).seniority).toBe('初级/应届');
  });
});

describe('resumeToText / match_score', () => {
  const resume = {
    basic: { intention: '前端工程师' },
    skill: [{ category: '前端', items: 'React、TypeScript、JavaScript' }],
    project: [{ techStack: 'Vite', description: '负责后台系统开发' }],
    work: [],
    education: [],
    honor: [],
  };

  it('展平简历文本', () => {
    const text = resumeToText(resume);
    expect(text).toContain('react');
    expect(text).toContain('typescript');
  });

  it('计算匹配度并列出缺失技能', () => {
    const r = matchScore({ resume, jdText: '要求 React、TypeScript、Python、Docker' });
    expect(r.total).toBe(4);
    expect(r.matched).toContain('React');
    expect(r.matched).toContain('TypeScript');
    expect(r.missing).toContain('Python');
    expect(r.missing).toContain('Docker');
    expect(r.score).toBe(50);
  });

  it('JD 无可匹配技能时得 0 分', () => {
    const r = matchScore({ resume, jdText: '欢迎加入我们' });
    expect(r.score).toBe(0);
    expect(r.total).toBe(0);
  });

  it('简历为空不崩溃', () => {
    const r = matchScore({ resume: null, jdText: 'React' });
    expect(r.score).toBe(0);
    expect(r.missing).toContain('React');
  });
});

describe('rewrite_bullet', () => {
  it('按风格改写', () => {
    const r = rewriteBullet({ text: '负责用户系统开发', style: 'achievement' });
    expect(r.rewritten).toContain('主导');
    expect(r.style).toBe('achievement');
  });

  it('空描述返回空', () => {
    expect(rewriteBullet({ text: '' }).rewritten).toBe('');
  });

  it('未知风格回退到 professional', () => {
    expect(rewriteBullet({ text: '做了很多功能', style: 'bad' }).style).toBe('professional');
  });
});

describe('structure_text', () => {
  it('规整 JSON 简历', () => {
    const json = JSON.stringify({ basic: { name: '张三', phone: '13800000000' }, education: [{ school: '武汉大学' }] });
    const r = structureText({ text: '```json\n' + json + '\n```' });
    expect(r.resume).not.toBeNull();
    expect(r.resume.basic.name).toBe('张三');
    expect(r.resume.education.length).toBe(1);
  });

  it('无有效结构返回 null', () => {
    expect(structureText({ text: '随便一段文字' }).resume).toBeNull();
  });
});

describe('analyze_jd 原文兜底', () => {
  const opsJd = 'WorkBuddy，优化雕花材料、拼花文案、视频剪辑等等效纹理/交付品、凹模问题排查、数据反馈、提高复购、支付宝，编写 SOP/教案/操作指南、给客户做培训、生成交付品等等效果很赞在脚本侧搭建后端服务，集成有 agent 场景，在拼多多/跨境等等场景优先，会后交付文档、操作手册/PPT，有直接上手完成';

  it('词典零命中时从原文切出候选词，不再返回空关键词', () => {
    const r = analyzeJD({ text: opsJd });
    expect(r.keywords.length).toBeGreaterThan(0);
    expect(r.keywords).toContain('拼花文案');
    expect(r.keywords).toContain('视频剪辑');
    expect(r.keywords).toContain('SOP');
    expect(r.keywords.some((k) => k.includes('复购'))).toBe(true);
    expect(r.keywords.length).toBeLessThanOrEqual(12);
  });

  it('兜底不把通用词当技能', () => {
    const r = analyzeJD({ text: '负责数据分析，优先有经验，精通各种场景' });
    expect(r.keywords).toContain('数据分析');
    expect(r.keywords).not.toContain('经验');
    expect(r.keywords).not.toContain('优先');
  });

  it('同一 JD 恒定输出', () => {
    expect(analyzeJD({ text: opsJd }).keywords).toEqual(analyzeJD({ text: opsJd }).keywords);
  });
});

describe('executeTool 分发与工具定义', () => {
  it('四个工具定义齐全', () => {
    expect(TOOL_DEFINITIONS.map((t) => t.function.name)).toEqual(
      expect.arrayContaining(['analyze_jd', 'match_score', 'rewrite_bullet', 'structure_text'])
    );
  });

  it('正确分发', () => {
    const r = executeTool('analyze_jd', { text: 'React 工程师' });
    expect(r.ok).toBe(true);
    expect(r.data.keywords).toContain('React');
  });

  it('未知工具返回错误', () => {
    const r = executeTool('no_such_tool', {});
    expect(r.ok).toBe(false);
    expect(r.error).toContain('未知工具');
  });
});
