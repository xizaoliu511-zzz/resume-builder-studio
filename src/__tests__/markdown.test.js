import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '../lib/markdown';

describe('renderMarkdown', () => {
  it('空文本返回空串', () => {
    expect(renderMarkdown('')).toBe('');
    expect(renderMarkdown(null)).toBe('');
  });

  it('渲染标题', () => {
    const html = renderMarkdown('### 一、缺少的技能');
    expect(html).toContain('<h5>一、缺少的技能</h5>');
  });

  it('渲染表格', () => {
    const md = '| 优先级 | 说明 |\n|---|---|\n| 高 | React |\n| 中 | Node |';
    const html = renderMarkdown(md);
    expect(html).toContain('<table>');
    expect(html).toContain('<th>优先级</th>');
    expect(html).toContain('<td>React</td>');
  });

  it('渲染有序与无序列表', () => {
    const html = renderMarkdown('1. 第一项\n2. 第二项\n- 补充项');
    expect(html).toContain('<ol>');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>补充项</li>');
  });

  it('渲染加粗与引用', () => {
    const html = renderMarkdown('**重点**\n> 引用内容');
    expect(html).toContain('<strong>重点</strong>');
    expect(html).toContain('<blockquote>引用内容</blockquote>');
  });

  it('转义 HTML 防止脚本注入', () => {
    const html = renderMarkdown('<script>alert(1)</script>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('转义表格单元格内的 HTML', () => {
    const html = renderMarkdown('| 项 |\n|---|\n| <b>x</b> |');
    expect(html).not.toContain('<b>');
  });
});
