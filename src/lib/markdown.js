// 轻量 Markdown 渲染：只支持助手结论实际用到的语法（标题、表格、列表、加粗、引用、分隔线）。
// 先转义 HTML 再套标签，杜绝 LLM 输出里的脚本注入。纯函数，便于单测。

const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

// 行内格式：加粗与行内代码。
function inline(s) {
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

const isTableDivider = (line) => /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(line) && line.includes('-');
const splitCells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

// 把 Markdown 文本转成安全 HTML 字符串。
export function renderMarkdown(text) {
  if (typeof text !== 'string' || !text.trim()) return '';
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let listType = null; // 'ul' | 'ol'
  let inTable = false;
  let tableHeader = [];

  const closeList = () => {
    if (listType) { out.push(`</${listType}>`); listType = null; }
  };
  const closeTable = () => {
    if (inTable) { out.push('</tbody></table>'); inTable = false; tableHeader = []; }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) { closeList(); closeTable(); continue; }

    // 表格：表头行 + 分隔行 + 数据行
    const next = lines[i + 1] || '';
    if (trimmed.includes('|') && isTableDivider(next)) {
      closeList(); closeTable();
      tableHeader = splitCells(trimmed);
      out.push('<table><thead><tr>');
      for (const cell of tableHeader) out.push(`<th>${inline(cell)}</th>`);
      out.push('</tr></thead><tbody>');
      inTable = true;
      i += 1; // 跳过分隔行
      continue;
    }
    if (inTable && trimmed.includes('|')) {
      const cells = splitCells(trimmed);
      out.push('<tr>');
      for (const cell of cells) out.push(`<td>${inline(cell)}</td>`);
      out.push('</tr>');
      continue;
    }
    if (inTable) closeTable();

    // 标题：# / ## / ### / ####
    const heading = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (heading) {
      closeList();
      const level = Math.min(heading[1].length + 2, 6);
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    // 分隔线
    if (/^(---+|\*\*\*+|___+)$/.test(trimmed)) { closeList(); out.push('<hr>'); continue; }

    // 引用
    const quote = /^>\s?(.*)$/.exec(trimmed);
    if (quote) { closeList(); out.push(`<blockquote>${inline(quote[1])}</blockquote>`); continue; }

    // 有序列表
    const ol = /^\d+[.、)]\s+(.+)$/.exec(trimmed);
    if (ol) {
      closeTable();
      if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
      out.push(`<li>${inline(ol[1])}</li>`);
      continue;
    }

    // 无序列表
    const ul = /^[-*•]\s+(.+)$/.exec(trimmed);
    if (ul) {
      closeTable();
      if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
      out.push(`<li>${inline(ul[1])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${inline(trimmed)}</p>`);
  }
  closeList();
  closeTable();
  return out.join('');
}
