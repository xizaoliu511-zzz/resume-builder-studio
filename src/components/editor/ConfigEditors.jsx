import { SECTION_DEFS } from '../../data/resumeModel';
import { TEMPLATES, THEME_COLORS, FONT_OPTIONS, MARGIN_PRESETS } from '../../data/templates';

export function SectionOrderEditor({ sectionOrder, hiddenSections, onOrderChange, onToggleHidden }) {
  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[index], next[target]] = [next[target], next[index]];
    onOrderChange(next);
  };

  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#64748b' }}>
          ⇅
        </span>
        <h3>模板排序</h3>
      </div>
      <p className="section-tip">调整各模块在简历中的显示顺序，也可暂时隐藏某个模块。</p>
      <div className="order-list">
        {sectionOrder.map((key, index) => {
          const meta = SECTION_DEFS[key];
          const hidden = hiddenSections.includes(key);
          return (
            <div className={`order-item ${hidden ? 'is-hidden' : ''}`} key={key}>
              <span className="order-icon" style={{ background: meta.color }}>
                {meta.icon}
              </span>
              <span className="order-name">{meta.name}</span>
              <label className="switch" title="显示/隐藏">
                <input type="checkbox" checked={!hidden} onChange={() => onToggleHidden(key)} />
                <span className="switch-track" />
              </label>
              <div className="entry-actions">
                <button className="icon-btn" type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="上移">
                  ↑
                </button>
                <button
                  className="icon-btn"
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === sectionOrder.length - 1}
                  aria-label="下移"
                >
                  ↓
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function TemplateCenter({ current, onChange }) {
  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#7c3aed' }}>
          🎨
        </span>
        <h3>模板中心</h3>
      </div>
      <p className="section-tip">选择一套模板，预览与导出会立即同步。</p>
      <div className="template-grid">
        {TEMPLATES.map((template) => (
          <button
            type="button"
            key={template.id}
            className={`template-card ${current === template.id ? 'active' : ''}`}
            onClick={() => onChange(template.id)}
          >
            <div className={`template-thumb ${template.previewClass}`}>
              <div className="thumb-header" style={{ background: template.color }} />
              <div className="thumb-lines">
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
            <div className="template-name">{template.name}</div>
            <div className="template-desc">{template.description}</div>
          </button>
        ))}
      </div>
    </section>
  );
}

export function MarginEditor({ margins, onChange }) {
  const setMargin = (key, value) => onChange({ ...margins, [key]: Number(value) });
  const applyPreset = (preset) => onChange({ top: preset.top, right: preset.right, bottom: preset.bottom, left: preset.left });

  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#0891b2' }}>
          ↔
        </span>
        <h3>页面边距</h3>
      </div>
      <p className="section-tip">单位 px（按 96dpi 的 A4 纸张计算）。</p>
      <div className="preset-row">
        {MARGIN_PRESETS.map((preset) => (
          <button className="btn btn-small btn-ghost" type="button" key={preset.name} onClick={() => applyPreset(preset)}>
            {preset.name}
          </button>
        ))}
      </div>
      <div className="margin-grid">
        {[
          ['top', '上边距'],
          ['right', '右边距'],
          ['bottom', '下边距'],
          ['left', '左边距'],
        ].map(([key, label]) => (
          <div className="margin-control" key={key}>
            <div className="margin-label">
              <span>{label}</span>
              <strong>{margins[key]}px</strong>
            </div>
            <input
              type="range"
              min="16"
              max="96"
              value={margins[key]}
              onChange={(event) => setMargin(key, event.target.value)}
              aria-label={label}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export function GlobalSettingsEditor({ settings, onChange }) {
  const set = (key, value) => onChange({ ...settings, [key]: value });

  return (
    <section className="editor-section">
      <div className="section-heading">
        <span className="section-icon" style={{ background: '#0f766e' }}>
          ⚙
        </span>
        <h3>全局系统设置</h3>
      </div>

      <div className="field">
        <label>主题色</label>
        <div className="color-row">
          {THEME_COLORS.map((color) => (
            <button
              type="button"
              key={color.value}
              className={`color-swatch ${settings.themeColor === color.value ? 'active' : ''}`}
              style={{ background: color.value }}
              onClick={() => set('themeColor', color.value)}
              title={color.name}
              aria-label={color.name}
            />
          ))}
          <input type="color" value={settings.themeColor} onChange={(event) => set('themeColor', event.target.value)} aria-label="自定义主题色" />
        </div>
      </div>

      <div className="field">
        <label>字体</label>
        <select value={settings.fontFamily} onChange={(event) => set('fontFamily', event.target.value)}>
          {FONT_OPTIONS.map((font) => (
            <option value={font.value} key={font.value}>
              {font.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>
          正文字号 <strong>{settings.fontSize}px</strong>
        </label>
        <input type="range" min="11" max="16" value={settings.fontSize} onChange={(event) => set('fontSize', Number(event.target.value))} />
      </div>

      <div className="field">
        <label>
          行间距 <strong>{settings.lineHeight}</strong>
        </label>
        <input
          type="range"
          min="1.3"
          max="2.2"
          step="0.05"
          value={settings.lineHeight}
          onChange={(event) => set('lineHeight', Number(event.target.value))}
        />
      </div>

      <div className="toggle-row">
        <label className="switch-label">
          <span>显示分隔线</span>
          <label className="switch">
            <input type="checkbox" checked={settings.showDividers} onChange={() => set('showDividers', !settings.showDividers)} />
            <span className="switch-track" />
          </label>
        </label>
        <label className="switch-label">
          <span>紧凑排版</span>
          <label className="switch">
            <input type="checkbox" checked={settings.compact} onChange={() => set('compact', !settings.compact)} />
            <span className="switch-track" />
          </label>
        </label>
      </div>
    </section>
  );
}
