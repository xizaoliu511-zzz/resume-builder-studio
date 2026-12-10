export default function RepeatableEditor({
  title,
  icon,
  color,
  items,
  fields,
  onAdd,
  onUpdate,
  onDelete,
  onMove,
  emptyHint,
}) {
  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: color }}>
          {icon}
        </span>
        <h3>{title}</h3>
        <button className="btn btn-small btn-primary" type="button" onClick={onAdd}>
          + 添加
        </button>
      </div>

      {items.length === 0 ? (
        <div className="section-empty">
          <span>{emptyHint || '暂无内容，点击「添加」开始录入'}</span>
        </div>
      ) : (
        <div className="entry-list">
          {items.map((item, index) => (
            <div className="entry-card" key={item.id}>
              <div className="entry-toolbar">
                <span className="entry-index">#{index + 1}</span>
                <div className="entry-actions">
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
                    disabled={index === items.length - 1}
                    title="下移"
                    aria-label="下移"
                  >
                    ↓
                  </button>
                  <button
                    className="icon-btn danger"
                    type="button"
                    onClick={() => onDelete(item.id)}
                    title="删除"
                    aria-label="删除"
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className={`field-grid ${fields.length >= 5 ? 'field-grid-3' : ''}`}>
                {fields.map((field) => (
                  <div className={`field ${field.wide ? 'field-wide' : ''}`} key={field.key}>
                    <label>{field.label}</label>
                    {field.multiline ? (
                      <textarea
                        value={item[field.key] || ''}
                        onChange={(event) => onUpdate(item.id, field.key, event.target.value)}
                        placeholder={field.placeholder || ''}
                        rows={field.rows || 3}
                      />
                    ) : (
                      <input
                        type={field.type || 'text'}
                        value={item[field.key] || ''}
                        onChange={(event) => onUpdate(item.id, field.key, event.target.value)}
                        placeholder={field.placeholder || ''}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
