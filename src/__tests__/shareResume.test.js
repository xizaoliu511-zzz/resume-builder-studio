import { describe, expect, it } from 'vitest';
import {
  encodeResume, decodeResume, buildShareUrl, readShareFromUrl, shareUrlStats,
} from '../lib/shareResume';
import { createSampleResume } from '../data/resumeModel';

describe('简历分享', () => {
  it('编解码往返保留简历结构', () => {
    const resume = createSampleResume();
    const encoded = encodeResume(resume);
    const decoded = decodeResume(encoded);
    expect(decoded.basic.name).toBe(resume.basic.name);
    expect(decoded.work.length).toBe(resume.work.length);
    expect(decoded.template).toBe(resume.template);
  });

  it('分享时剔除头像以控制体积', () => {
    const resume = createSampleResume();
    resume.basic.avatar = 'data:image/png;base64,AAAA';
    const decoded = decodeResume(encodeResume(resume));
    expect(decoded.basic.avatar).toBe('');
  });

  it('构造并解析分享链接', () => {
    const resume = createSampleResume();
    const url = buildShareUrl('https://example.com/app/?x=1', resume);
    expect(url).toContain('#share=');
    const decoded = readShareFromUrl(url);
    expect(decoded.basic.name).toBe(resume.basic.name);
  });

  it('无 share 参数返回 null', () => {
    expect(readShareFromUrl('https://example.com/app/')).toBeNull();
    expect(readShareFromUrl('https://example.com/app/#other=1')).toBeNull();
  });

  it('损坏的编码不抛异常', () => {
    expect(decodeResume('!!!bad!!!')).toBeNull();
  });

  it('链接长度统计', () => {
    const stats = shareUrlStats('https://x.com/', createSampleResume());
    expect(stats.length).toBeGreaterThan(0);
    expect(typeof stats.tooLong).toBe('boolean');
  });
});
