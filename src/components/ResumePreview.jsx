import { buildResume, FIELD_LABELS, SECTION_ORDER } from '../lib/parser';

function ContactLine({ profile }) {
  const items = [
    profile.phone,
    profile.email,
    profile.age && `${profile.age}岁`,
    profile.gender,
    profile.location,
  ].filter(Boolean);

  if (items.length === 0) return null;
  return <div className="resume-contact">{items.join('  ·  ')}</div>;
}

function Section({ title, items }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="resume-section">
      <h3 className="resume-section-title">{title}</h3>
      <ul className="resume-items">
        {items.map((item) => (
          <li className="resume-item" key={item.id}>
            {item.label && <strong className="resume-item-label">{item.label}</strong>}
            <span className="resume-item-value">{item.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ResumePreview({ lines }) {
  const { profile, sections, extras } = buildResume(lines);
  const hasContent = lines.length > 0;

  return (
    <section className="preview-panel">
      <div className="preview-header">
        <div>
          <h2>简历预览</h2>
          <p className="panel-subtitle">随录入实时更新</p>
        </div>
        <div className="preview-actions">
          <span className="a4-badge">A4</span>
        </div>
      </div>

      <div className="paper-wrapper">
        <article className="resume-paper" id="resume-paper">
          {hasContent ? (
            <>
              <header className="resume-header">
                <h1 className="resume-name">{profile.name || '你的姓名'}</h1>
                {profile.intention && <div className="resume-intention">{profile.intention}</div>}
                <ContactLine profile={profile} />
                {extras.length > 0 && (
                  <div className="resume-extras">
                    {extras.map((extra, index) => (
                      <span key={index}>
                        {extra.label}：{extra.value}
                      </span>
                    ))}
                  </div>
                )}
              </header>

              {SECTION_ORDER.map((key) => {
                const labels = {
                  education: '教育背景',
                  work: '工作经历',
                  project: '项目经历',
                  skill: '专业技能',
                  other: '其他信息',
                };
                return <Section key={key} title={labels[key]} items={sections[key]} />;
              })}

              {/* 未映射但属于基本信息的字段（如毕业院校/学历/专业/工作年限）统一收尾展示 */}
              {(['school', 'education', 'major', 'experience']).some((key) => profile[key]) && (
                <section className="resume-section">
                  <h3 className="resume-section-title">补充信息</h3>
                  <div className="resume-extras">
                    {Object.keys(FIELD_LABELS)
                      .filter((key) => ['school', 'education', 'major', 'experience'].includes(key) && profile[key])
                      .map((key) => (
                        <span key={key}>
                          {FIELD_LABELS[key]}：{profile[key]}
                        </span>
                      ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <div className="paper-empty">
              <div className="paper-empty-mark">简历</div>
              <p>左侧录入信息后，这里会生成结构化简历</p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
