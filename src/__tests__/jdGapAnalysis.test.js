import { describe, expect, it } from 'vitest';
import { buildJdGapPrompt, normalizeJdGap, analyzeJdGap } from '../lib/jdGapAnalysis';
import { createSampleResume } from '../data/resumeModel';

describe('岗位适配分析', () => {
  const jd = [
    '岗位名称：软件实施工程师',
    '岗位职责：负责现场实施与数据库部署',
    '任职要求：熟悉 SQL Server、MySQL，计算机相关专业优先',
  ].join('\n');

  it('prompt 含 JD 与简历，并要求输出三类结果', () => {
    const prompt = buildJdGapPrompt(createSampleResume(), jd);
    expect(prompt.system).toContain('JSON');
    expect(prompt.user).toContain('软件实施工程师');
    expect(prompt.user).toContain('SQL Server');
    expect(prompt.user).toContain('skillsToAdd');
    expect(prompt.user).toContain('strengths');
    expect(prompt.user).toContain('suggestions');
  });

  it('无 JD 时返回 null', () => {
    expect(buildJdGapPrompt(createSampleResume(), '   ')).toBeNull();
  });

  it('normalizeJdGap 过滤非法项并保留有效字段', () => {
    const data = normalizeJdGap({
      skillsToAdd: [
        { name: 'MySQL', reason: '岗位要求', priority: '高' },
        { name: '', reason: '空名' },
        null,
      ],
      strengths: [{ name: '实施经验', reason: '简历有' }],
      suggestions: ['把数据库经历前置', '', 123],
    });
    expect(data.skillsToAdd).toHaveLength(1);
    expect(data.skillsToAdd[0].name).toBe('MySQL');
    expect(data.strengths).toHaveLength(1);
    expect(data.suggestions).toEqual(['把数据库经历前置', '123']);
  });

  it('analyzeJdGap 无 JD 时返回失败提示，不发网络请求', async () => {
    const res = await analyzeJdGap(createSampleResume(), '');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('岗位描述');
  });
});
