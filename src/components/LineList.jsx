import { useState } from 'react';
import { CATEGORY_META } from '../lib/parser';

export default function LineList({ lines, onDelete, onMove, onEdit }) {
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState('');

  const startEdit = (line) => {
    setEditingId(line.id);
    setDraft(line.raw);
  };

  const commitEdit = (id) => {
    const trimmed = draft.trim();
    if (trimmed) onEdit(id, trimmed);
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  if (lines.length === 0) {
    return (
      <section className="panel list-panel">
        <div className="panel-header">
          <div>
            <h2>已录入内容</h2>
            <p className="panel-subtitle">可编辑、删除、调整顺序</p>
          </div>
        </div>
        <div className="empty-state">
          <div className="empty-icon">✎</div>
          <p>还没有内容</p>
          <span>在上方输入第一行信息，例如「姓名：张三」</span>
        </div>
      </section>
    );
  }

  return (
    <section className="panel list-panel">
      <div className="panel-header">
        <div>
          <h2>已录入内容</h2>
          <p className="panel-subtitle">可编辑、删除、调整顺序</p>
        </div>
      </div>
      <ul className="line-list">
        {lines.map((line, index) => {
          const meta = CATEGORY_META[line.category] || CATEGORY_META.other;
          const isEditing = editingId === line.id;

          return (
            <li className="line-item" key={line.id}>
              <span className="category-dot" style={{ background: meta.color }} title={meta.name} />
              <div className="line-content">
                {isEditing ? (
                  <input
                    className="edit-input"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.nativeEvent.isComposing) commitEdit(line.id);
                      if (event.key === 'Escape') cancelEdit();
                    }}
                    onBlur={() => commitEdit(line.id)}
                    autoFocus
                    aria-label="编辑该行"
                  />
                ) : (
                  <>
                    <div className="line-text">
                      {line.label && <span className="line-label">{line.label}</span>}
                      <span className="line-value">{line.value}</span>
                    </div>
                    <span className="line-category" style={{ color: meta.color }}>
                      {meta.name}
                    </span>
                  </>
                )}
              </div>
              <div className="line-actions">
                <button
                  className="icon-btn"
                  type="button"
                  onClick={() => onMove(index, -1)}
                  disabled={index === 0}
                  title="上移"
                  aria-label="上移"
                >
                  ↑
                </button>
                <button
                  className="icon-btn"
                  type="button"
                  onClick={() => onMove(index, 1)}
                  disabled={index === lines.length - 1}
                  title="下移"
                  aria-label="下移"
                >
                  ↓
                </button>
                <button className="icon-btn" type="button" onClick={() => startEdit(line)} title="编辑" aria-label="编辑">
                  ✎
                </button>
                <button
                  className="icon-btn danger"
                  type="button"
                  onClick={() => onDelete(line.id)}
                  title="删除"
                  aria-label="删除"
                >
                  ×
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
