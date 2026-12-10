import { describe, expect, it } from 'vitest';
import {
  buildCoverLetterPrompt,
  buildSelfIntroPrompt,
  buildInterviewPrompt,
  buildTranslatePrompt,
  parseJsonLoose,
  resumeTextStats,
} from '../lib/careerWriters';
import { createSampleResume } from '../data/resumeModel';

describe('求职文案生成器', () => {
  it('求职信 prompt 含简历要点与岗位描述', () => {
    const resume = createSampleResume();
    const prompt = buildCoverLetterPrompt(resume, '招聘 React 前端', '正式');
    expect(prompt.system).toContain('求职顾问');
    expect(prompt.user).toContain('React');
    expect(prompt.user).toContain('求职意向');
    expect(prompt.user).toContain('正式');
  });

  it('求职信 prompt 显式要求紧扣 JD 的岗位名称/职责/要求/技能', () => {
    const prompt = buildCoverLetterPrompt(
      createSampleResume(),
      '岗位名称：前端工程师\n岗位职责：负责页面开发\n任职要求：熟悉 React',
      '真诚',
    );
    expect(prompt.user).toContain('岗位名称：前端工程师');
    expect(prompt.user).toContain('岗位职责');
    expect(prompt.user).toContain('任职要求');
    expect(prompt.user).toContain('必须紧扣');
    expect(prompt.user).toContain('引用岗位名称');
  });

  it('求职信无 JD 时给出通用兜底，不虚构岗位', () => {
    const prompt = buildCoverLetterPrompt(createSampleResume(), '', '正式');
    expect(prompt.user).toContain('通用版本');
    expect(prompt.user).toContain('不要虚构岗位信息');
  });

  it('自我介绍 prompt 含时长并紧扣 JD', () => {
    const prompt = buildSelfIntroPrompt(createSampleResume(), '岗位名称：运营岗\n岗位职责：内容运营', 90);
    expect(prompt.user).toContain('90 秒');
    expect(prompt.user).toContain('运营岗');
    expect(prompt.user).toContain('必须紧扣');
    expect(prompt.user).toContain('点名应聘岗位名称');
  });

  it('自我介绍无 JD 时给出通用兜底', () => {
    const prompt = buildSelfIntroPrompt(createSampleResume(), '', 60);
    expect(prompt.user).toContain('通用版本');
    expect(prompt.user).toContain('不要虚构岗位信息');
  });

  it('面试 prompt 要求 JSON 并含题数', () => {
    const prompt = buildInterviewPrompt(createSampleResume(), 'Java 后端', 6);
    expect(prompt.system).toContain('JSON');
    expect(prompt.user).toContain('6 道');
    expect(prompt.user).toContain('followup');
  });

  it('翻译 prompt 保持 JSON 结构', () => {
    const prompt = buildTranslatePrompt(createSampleResume(), 'en');
    expect(prompt.user).toContain('英文');
    expect(prompt.user).toContain('键名完全不变');
  });

  it('JSON 宽松解析支持代码块与前后文字', () => {
    expect(parseJsonLoose('```json\n[{"a":1}]\n```')).toEqual([{ a: 1 }]);
    expect(parseJsonLoose('结果如下：{"ok":true} 以上')).toEqual({ ok: true });
    expect(parseJsonLoose('不是 JSON')).toBeNull();
  });

  it('简历文本统计', () => {
    expect(resumeTextStats(createSampleResume()).chars).toBeGreaterThan(0);
    expect(resumeTextStats({}).empty).toBe(true);
  });
});
