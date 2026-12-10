import { useRef, useState } from 'react';
import { describeLLMError, generateText, resolveModel } from '../../lib/cloudClient';
import { extractJson, mergeAIResume, normalizeAIResume, RESUME_SYSTEM_PROMPT } from '../../lib/aiResume';
import { extractTextFromFile, getFileKind } from '../../lib/fileParser';

const EXAMPLE = `姓名：李明　电话：138-0000-1234　邮箱：liming@example.com　求职意向：前端工程师
教育经历：2020.09-2024.06 武汉大学 计算机科学与技术 本科
工作经历：2024.07-至今 某某科技 前端工程师，负责后台系统开发，首屏性能优化 3.2s 降至 1.1s
专业技能：JavaScript、React、TypeScript、Vite`;

export default function AIChat({ resume, onApply }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [fileInfo, setFileInfo] = useState('');
  const [parsing, setParsing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const textRef = useRef(null);

  const readFile = async (file) => {
    if (!file) return;
    setError('');
    setParsing(true);
    setPreview(null);
    try {
      const kind = getFileKind(file.name);
      if (kind === 'unsupported') {
        throw new Error('暂不支持该格式，请选择 PDF、Word(.docx) 或 TXT/Markdown 文件');
      }
      const label = { pdf: 'PDF', docx: 'Word', text: '文本' }[kind] || '文件';
      const { text: extracted, truncated } = await extractTextFromFile(file, (page, total) => {
        setFileInfo(`正在解析 ${label} · ${file.name}（第 ${page}/${total} 页）`);
      });
      setText(extracted);
      setFileInfo(`已从 ${label}「${file.name}」读取 ${extracted.length} 字${truncated ? '（内容较长，已截取前 20000 字）' : ''}`);
      if (textRef.current) textRef.current.focus();
    } catch (err) {
      setError(err?.message || '文件读取失败，请重试');
      setFileInfo('');
    } finally {
      setParsing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    readFile(e.dataTransfer?.files?.[0]);
  };

  const handleGenerate = async () => {
    const input = text.trim();
    if (!input) {
      setError('请先导入文件或粘贴一段简历文字。');
      return;
    }
    setBusy(true);
    setError('');
    setPreview(null);
    try {
      const model = await resolveModel();
      const { text: raw } = await generateText({
        system: RESUME_SYSTEM_PROMPT,
        user: input,
        model,
        responseFormat: { type: 'json_object' },
      });
      const parsed = extractJson(raw);
      const normalized = normalizeAIResume(parsed);
      if (!normalized) {
        setError('AI 返回内容无法识别，请换个写法再试。');
        return;
      }
      setPreview(normalized);
    } catch (err) {
      setError(describeLLMError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleApply = () => {
    if (!preview) return;
    onApply(mergeAIResume(resume, preview));
    setPreview(null);
    setText('');
    setFileInfo('');
  };

  const count = preview
    ? ['education', 'work', 'project', 'skill', 'honor'].reduce((n, k) => n + preview[k].length, 0)
    : 0;

  return (
    <section className="editor-section">
      <div className="section-heading">
        <div>
          <h2>AI 智能录入</h2>
          <p>导入 PDF / Word 文件，或直接粘贴文字，AI 自动整理成简历字段</p>
        </div>
      </div>

      <div className="ai-chat">
        <label className="field-label" htmlFor="ai-input">简历原文 / 岗位描述</label>

        <div
          className={`ai-dropzone${dragging ? ' dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click(); }}
        >
          <div className="ai-dropzone-icon">⇪</div>
          <div className="ai-dropzone-title">{parsing ? '正在读取文件…' : '点击选择文件，或把文件拖到这里'}</div>
          <div className="ai-dropzone-sub">支持 PDF、Word(.docx)、TXT、Markdown，单个文件不超过 10MB</div>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,.markdown"
            className="ai-file-input"
            onChange={(e) => readFile(e.target.files?.[0])}
          />
        </div>
        {fileInfo && <div className="ai-file-info">{fileInfo}</div>}

        <textarea
          id="ai-input"
          ref={textRef}
          className="ai-textarea"
          rows={7}
          placeholder="把简历原文、自我介绍或招聘岗位要求粘贴到这里；也可通过上方导入文件自动填入…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="ai-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => { setText(EXAMPLE); setFileInfo(''); }}>
            填入示例
          </button>
          <button type="button" className="btn btn-primary btn-small" onClick={handleGenerate} disabled={busy || parsing}>
            {busy ? 'AI 整理中…' : 'AI 整理成简历'}
          </button>
        </div>

        {error && <div className="ai-error" role="alert">{error}</div>}

        {preview && (
          <div className="ai-preview">
            <div className="ai-preview-head">
              <strong>识别结果</strong>
              <span>{count} 条记录 · {preview.basic.name || '未识别姓名'}</span>
            </div>
            <ul className="ai-preview-list">
              {preview.basic.name && <li>姓名：{preview.basic.name}</li>}
              {preview.basic.phone && <li>电话：{preview.basic.phone}</li>}
              {preview.basic.email && <li>邮箱：{preview.basic.email}</li>}
              {preview.basic.intention && <li>意向：{preview.basic.intention}</li>}
              {preview.education.length > 0 && <li>教育经历 {preview.education.length} 条</li>}
              {preview.work.length > 0 && <li>工作经历 {preview.work.length} 条</li>}
              {preview.project.length > 0 && <li>项目经历 {preview.project.length} 条</li>}
              {preview.skill.length > 0 && <li>专业技能 {preview.skill.length} 条</li>}
              {preview.honor.length > 0 && <li>荣誉/附加 {preview.honor.length} 条</li>}
            </ul>
            <div className="ai-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setPreview(null)}>
                放弃
              </button>
              <button type="button" className="btn btn-primary btn-small" onClick={handleApply}>
                应用到简历
              </button>
            </div>
            <p className="ai-hint">应用会替换内容字段，模板、边距、头像等版式设置保持不变。</p>
          </div>
        )}
      </div>
    </section>
  );
}
