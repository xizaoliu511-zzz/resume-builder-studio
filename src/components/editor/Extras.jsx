import { useState } from 'react';

const EXAMPLES = [
  '姓名：张三',
  '年龄：28',
  '电话：13800138000',
  '教育背景：本科｜北京理工大学｜计算机科学与技术',
  '工作经历：字节跳动｜前端工程师｜2022-至今',
  '项目经历：简历系统｜React + Vite｜实现逐行录入',
  '技能：JavaScript、React、Node.js',
];

export function QuickInput({ onApply }) {
  const [text, setText] = useState('');
  const [lines, setLines] = useState([]);

  const add = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setLines((prev) => [...prev, trimmed]);
    setText('');
  };

  const commit = () => {
    if (lines.length === 0) return;
    onApply(lines);
    setLines([]);
  };

  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#2563eb' }}>
          ⏎
        </span>
        <h3>快速录入</h3>
      </div>
      <p className="section-tip">沿用原来的逐行输入方式，点「汇总到简历」自动分配到各模块。</p>
      <div className="quick-input-row">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              add();
            }
          }}
          placeholder="例如：姓名：张三"
          aria-label="快速录入一行"
        />
        <button className="btn btn-small btn-ghost" type="button" onClick={add} disabled={!text.trim()}>
          添加
        </button>
      </div>
      <div className="example-chips">
        {EXAMPLES.map((example) => (
          <button className="example-chip" type="button" key={example} onClick={() => setText(example)}>
            {example.split('：')[0]}
          </button>
        ))}
      </div>
      {lines.length > 0 && (
        <>
          <ul className="quick-list">
            {lines.map((line, index) => (
              <li key={index}>
                <span className="ql-tag">{line.split('：')[0]}</span>
                <span className="ql-text">{line}</span>
                <button className="icon-btn danger" type="button" onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))} aria-label="删除">
                  ×
                </button>
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="btn btn-small btn-primary" type="button" onClick={commit}>
              汇总到简历（{lines.length} 行）
            </button>
            <button className="btn btn-small btn-ghost" type="button" onClick={() => setLines([])}>
              清空
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function DataTools({ resume, onChange, onLoadSample }) {
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(resume, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `简历数据-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== 'object') throw new Error('invalid');
        onChange(parsed);
        alert('导入成功');
      } catch {
        alert('文件格式不正确，请导入本系统导出的 JSON 文件');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const countEntries = () =>
    ['education', 'work', 'project', 'skill', 'honor'].reduce((sum, key) => sum + (resume[key]?.length || 0), 0);

  return (
    <div className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#059669' }}>
          💾
        </span>
        <h3>数据与统计</h3>
      </div>
      <div className="data-tools">
        <button className="btn btn-small btn-ghost" type="button" onClick={exportJson}>
          导出 JSON
        </button>
        <label className="btn btn-small btn-ghost" style={{ textAlign: 'center' }}>
          导入 JSON
          <input type="file" accept="application/json" onChange={importJson} hidden />
        </label>
        <button className="btn btn-small btn-ghost" type="button" onClick={onLoadSample}>
          填充示例数据
        </button>
      </div>
      <div style={{ marginTop: 14 }}>
        <div className="stat-row">
          <span>经历条目总数</span>
          <strong>{countEntries()} 条</strong>
        </div>
        <div className="stat-row">
          <span>当前模板</span>
          <strong>{resume.template}</strong>
        </div>
        <div className="stat-row">
          <span>显示模块</span>
          <strong>{resume.sectionOrder.length - resume.hiddenSections.length} / {resume.sectionOrder.length}</strong>
        </div>
      </div>
    </div>
  );
}
