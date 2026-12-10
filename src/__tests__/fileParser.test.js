import { describe, expect, it } from 'vitest';
import {
  extractTextFromFile,
  getFileKind,
  isFileTooLarge,
  MAX_FILE_BYTES,
} from '../lib/fileParser';

const fakeFile = (name, size, text = '') => ({
  name,
  size,
  text: async () => text,
  arrayBuffer: async () => new ArrayBuffer(size),
});

describe('文件导入解析', () => {
  it('按扩展名识别文件类型', () => {
    expect(getFileKind('resume.pdf')).toBe('pdf');
    expect(getFileKind('RESUME.PDF')).toBe('pdf');
    expect(getFileKind('简历.docx')).toBe('docx');
    expect(getFileKind('bio.txt')).toBe('text');
    expect(getFileKind('note.md')).toBe('text');
    expect(getFileKind('photo.png')).toBe('unsupported');
    expect(getFileKind('')).toBe('unsupported');
  });

  it('超过 10MB 判定为过大', () => {
    expect(isFileTooLarge(fakeFile('a.txt', MAX_FILE_BYTES - 1))).toBe(false);
    expect(isFileTooLarge(fakeFile('a.txt', MAX_FILE_BYTES + 1))).toBe(true);
  });

  it('纯文本文件提取并规整换行', () => {
    const file = fakeFile('cv.txt', 60, '姓名：张三\r\n电话：1380000\r\n\r\n\r\n邮箱：a@b.com');
    return extractTextFromFile(file).then((res) => {
      expect(res.kind).toBe('text');
      expect(res.text).toBe('姓名：张三\n电话：1380000\n\n邮箱：a@b.com');
    });
  });

  it('不支持的格式给出明确错误', async () => {
    await expect(extractTextFromFile(fakeFile('x.png', 10))).rejects.toThrow('暂不支持');
  });

  it('超大文件给出明确错误', async () => {
    await expect(extractTextFromFile(fakeFile('big.pdf', MAX_FILE_BYTES + 1))).rejects.toThrow('超过 10MB');
  });

  it('空文本文件给出明确错误', async () => {
    await expect(extractTextFromFile(fakeFile('empty.txt', 0, '   '))).rejects.toThrow('未从文件中读取到文字');
  });
});
