// 文件导入解析：把 PDF / Word / 纯文本 提取为可送入 AI 的纯文本。
// 纯浏览器端解析，不上传文件、不经后端，密钥安全铁律天然满足。
import { pdfWorkerSrc } from './pdfWorkerUrl';

// 单文件 / 单份简历的硬上限，避免超大文件卡死主线程。
export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PDF_PAGES = 30;

const TEXT_EXT = ['txt', 'md', 'markdown', 'text'];

// 依据文件名判定解析类型：pdf / docx / text / unsupported。
export function getFileKind(name) {
  const ext = String(name || '').toLowerCase().split('.').pop();
  if (ext === 'pdf') return 'pdf';
  if (ext === 'docx') return 'docx';
  if (TEXT_EXT.includes(ext)) return 'text';
  return 'unsupported';
}

export function isFileTooLarge(file) {
  return !!file && file.size > MAX_FILE_BYTES;
}

// 配置 pdfjs worker：vite 与 esbuild(单文件) 两种来源都支持。
let pdfjsConfigured = false;
async function loadPdfjs() {
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjsConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;
    pdfjsConfigured = true;
  }
  return pdfjs;
}

// PDF：逐页取文本项，按纵坐标还原换行，避免所有文字挤成一行。
async function parsePdf(file, onProgress) {
  const pdfjs = await loadPdfjs();
  const data = await file.arrayBuffer();
  const task = pdfjs.getDocument({ data });
  const doc = await task.promise;
  try {
    const pages = Math.min(doc.numPages, MAX_PDF_PAGES);
    const chunks = [];
    for (let i = 1; i <= pages; i += 1) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const items = content.items || [];
      const lines = [];
      let line = '';
      let lastY = null;
      for (const item of items) {
        if (typeof item.str !== 'string' || item.str.length === 0) continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) {
          if (line.trim()) lines.push(line.trim());
          line = '';
        }
        line += item.str;
        lastY = y;
      }
      if (line.trim()) lines.push(line.trim());
      chunks.push(lines.join('\n'));
      if (onProgress) onProgress(i, pages);
    }
    let text = chunks.join('\n');
    if (doc.numPages > MAX_PDF_PAGES) {
      text += `\n（仅读取前 ${MAX_PDF_PAGES} 页，共 ${doc.numPages} 页）`;
    }
    return text;
  } finally {
    // pdfjs 6.x 的 destroy 在 loadingTask 上；旧版在 doc 上，做兼容。
    if (typeof task.destroy === 'function') await task.destroy();
    else if (typeof doc.destroy === 'function') await doc.destroy();
  }
}

// Word(.docx)：mammoth 的 extractRawText 只取正文文字，忽略样式。
async function parseDocx(file) {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return String(result.value || '').trim();
}

// 纯文本
async function parseText(file) {
  return String(await file.text()).trim();
}

// 统一入口：返回 { text, kind, truncated }。
export async function extractTextFromFile(file, onProgress) {
  if (!file) throw new Error('未选择文件');
  if (isFileTooLarge(file)) throw new Error('文件超过 10MB，请先压缩或截取内容');
  const kind = getFileKind(file.name);
  if (kind === 'unsupported') {
    throw new Error('暂不支持该格式，请选择 PDF、Word(.docx) 或 TXT/Markdown 文件');
  }
  let text = '';
  if (kind === 'pdf') text = await parsePdf(file, onProgress);
  else if (kind === 'docx') text = await parseDocx(file);
  else text = await parseText(file);
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) throw new Error('未从文件中读取到文字，扫描版 PDF 需先做文字识别');
  return { text: clean, kind, truncated: clean.length > 20000 };
}
