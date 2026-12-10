import { describe, expect, it } from 'vitest';
import {
  encodePayload, decodePayload, buildInboxUrl, readJdFromUrl, clearJdFromUrl,
} from '../lib/jdInbox';

describe('jdInbox', () => {
  it('中文与特殊字符往返编解码', () => {
    const text = '岗位职责：负责 AI Agent 产品开发 & 迭代，要求 3-5 年经验。\n福利：五险一金 / 年终奖';
    expect(decodePayload(encodePayload(text))).toBe(text);
  });

  it('空值返回空串', () => {
    expect(encodePayload('')).toBe('');
    expect(decodePayload('')).toBe('');
  });

  it('构造带 jd/company/position 的链接并正确解析', () => {
    const url = buildInboxUrl('https://example.com/?sharecode=ABC', {
      jd: '岗位描述内容', company: '腾讯科技', position: '产品经理',
    });
    expect(url.startsWith('https://example.com/?sharecode=ABC#')).toBe(true);
    const parsed = readJdFromUrl(url);
    expect(parsed.jd).toBe('岗位描述内容');
    expect(parsed.company).toBe('腾讯科技');
    expect(parsed.position).toBe('产品经理');
  });

  it('空 jd 不构造 hash，分享 hash 不被误读', () => {
    expect(buildInboxUrl('https://example.com/', { jd: '' })).toBe('https://example.com/');
    expect(readJdFromUrl('https://example.com/#share=abc')).toBeNull();
  });

  it('损坏的编码安全返回 null', () => {
    expect(readJdFromUrl('https://example.com/#jd=%%%')).toBeNull();
  });

  it('清理 hash 时只移除 jd 参数，保留其它参数', () => {
    window.history.replaceState(null, '', '/?sharecode=ABC#jd=abc&company=def&keep=1');
    clearJdFromUrl();
    expect(window.location.hash).toBe('#keep=1');
    window.history.replaceState(null, '', '/');
  });
});
