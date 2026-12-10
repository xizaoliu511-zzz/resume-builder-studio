import { describe, expect, it } from 'vitest';
import {
  analyzeResumeHealth,
  analyzeAtsKeywords,
  scoreCompleteness,
  scoreQuantification,
  scoreActionVerbs,
} from '../lib/resumeHealth';
import { createDefaultResume, createSampleResume } from '../data/resumeModel';

describe('简历健康度诊断', () => {
  it('空简历各维度为 0 且给出建议', () => {
    const result = analyzeResumeHealth(createDefaultResume());
    expect(result.total).toBe(0);
    expect(result.level).toBe('需大修');
    expect(result.dimensions).toHaveLength(6);
    expect(result.suggestions.length).toBeGreaterThan(0);
  });

  it('示例简历得分高于空简历', () => {
    const empty = analyzeResumeHealth(createDefaultResume()).total;
    const sample = analyzeResumeHealth(createSampleResume()).total;
    expect(sample).toBeGreaterThan(empty);
  });

  it('补全基础信息提升完整度', () => {
    const resume = createDefaultResume();
    const before = scoreCompleteness(resume).score;
    resume.basic = { name: '张三', phone: '13800000000', email: 'a@b.com', intention: '前端', location: '北京' };
    expect(scoreCompleteness(resume).score).toBeGreaterThan(before);
    expect(scoreCompleteness(resume).score).toBe(100);
  });

  it('量化动词评分：带数字的描述得分更高', () => {
    const resume = createDefaultResume();
    resume.work = [{
      company: 'A', position: '前端', startDate: '2020', endDate: '2021',
      highlights: '主导重构，性能提升 40%，日活从 1 万增长到 3 万。',
    }];
    expect(scoreQuantification(resume).score).toBeGreaterThan(0);
    expect(scoreActionVerbs(resume).score).toBeGreaterThan(0);
  });

  it('评分稳定：相同输入恒定输出', () => {
    const resume = createSampleResume();
    expect(analyzeResumeHealth(resume)).toEqual(analyzeResumeHealth(resume));
  });

  it('ATS 关键词：命中与缺失分类正确', () => {
    const resume = createDefaultResume();
    resume.skill = [{ category: '技能', items: 'React TypeScript 数据分析' }];
    const result = analyzeAtsKeywords(resume, '要求 React、Python、数据分析能力');
    expect(result.keywords).toContain('React');
    expect(result.keywords).toContain('Python');
    expect(result.matched).toContain('React');
    expect(result.missing).toContain('Python');
    expect(result.score).toBeGreaterThan(0);
    expect(result.score).toBeLessThan(100);
  });

  it('ATS 关键词：空 JD 返回提示', () => {
    const result = analyzeAtsKeywords(createDefaultResume(), '');
    expect(result.score).toBe(0);
    expect(result.summary).toContain('岗位描述');
  });
});
