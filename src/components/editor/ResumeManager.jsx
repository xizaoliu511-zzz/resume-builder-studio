import { useState } from 'react';

const COUNT_KEYS = ['education', 'work', 'project', 'skill', 'honor'];

function countEntries(data) {
  return COUNT_KEYS.reduce((sum, key) => sum + (data?.[key]?.length || 0), 0);
}

function formatTime(timestamp) {
  if (!timestamp) return '—';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ResumeManager({
  library,
  activeId,
  onCreate,
  onSwitch,
  onRename,
  onDuplicate,
  onDelete,
}) {
  const [draftName, setDraftName] = useState(null);
  const [draftId, setDraftId] = useState(null);

  const commitRename = (id) => {
    if (draftName !== null && draftId === id) onRename(id, draftName);
    setDraftName(null);
    setDraftId(null);
  };

  const handleDelete = (entry) => {
    if (library.length <= 1) {
      alert('至少需要保留一份简历');
      return;
    }
    if (window.confirm(`确定删除「${entry.name}」吗？此操作不可撤销。`)) onDelete(entry.id);
  };

  return (
    <div className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#7c3aed' }}>
          📚
        </span>
        <h3>简历管理</h3>
        <button className="btn btn-small btn-primary" type="button" onClick={onCreate}>
          + 新建简历
        </button>
      </div>
      <p className="section-tip">
        共 {library.length} 份简历，每份独立保存。切换会自动保存当前编辑内容，预置链接也会生成独立副本。
      </p>

      <div className="resume-manager-list">
        {library.map((entry) => {
          const isActive = entry.id === activeId;
          const isDrafting = draftId === entry.id && draftName !== null;
          return (
            <div className={`resume-manager-item ${isActive ? 'active' : ''}`} key={entry.id}>
              <div className="rm-header">
                {isDrafting ? (
                  <input
                    className="rm-name-input"
                    value={draftName}
                    autoFocus
                    aria-label="简历名称"
                    onChange={(event) => setDraftName(event.target.value)}
                    onBlur={() => commitRename(entry.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') commitRename(entry.id);
                      if (event.key === 'Escape') {
                        setDraftName(null);
                        setDraftId(null);
                      }
                    }}
                  />
                ) : (
                  <button
                    className="rm-name"
                    type="button"
                    title="点击重命名"
                    onClick={() => {
                      setDraftId(entry.id);
                      setDraftName(entry.name);
                    }}
                  >
                    {entry.name}
                  </button>
                )}
                {isActive && <span className="rm-badge">当前编辑</span>}
              </div>
              <div className="rm-meta">
                {entry.data?.basic?.name?.trim() || '未填写姓名'} · {countEntries(entry.data)} 条经历 · 更新于{' '}
                {formatTime(entry.updatedAt)}
              </div>
              <div className="rm-actions">
                <button
                  className="btn btn-small btn-ghost"
                  type="button"
                  disabled={isActive}
                  onClick={() => onSwitch(entry.id)}
                >
                  {isActive ? '编辑中' : '切换编辑'}
                </button>
                <button className="btn btn-small btn-ghost" type="button" onClick={() => onDuplicate(entry.id)}>
                  复制
                </button>
                <button
                  className="btn btn-small btn-ghost rm-delete"
                  type="button"
                  disabled={library.length <= 1}
                  onClick={() => handleDelete(entry)}
                >
                  删除
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
