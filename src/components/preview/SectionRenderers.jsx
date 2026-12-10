import { SECTION_DEFS } from '../../data/resumeModel';

const dateRange = (start, end) => [start, end].filter(Boolean).join(' — ');

export function BasicSection({ basic }) {
  const contacts = [basic.phone, basic.email, basic.location, basic.website].filter(Boolean);
  const hasContent = basic.name || contacts.length > 0 || basic.intention;

  if (!hasContent) return null;

  return (
    <header className="rs-header">
      <div className="rs-header-top">
        {basic.avatar && <img className="rs-avatar" src={basic.avatar} alt="头像" />}
        <div className="rs-header-main">
          <h1 className="rs-name">{basic.name || '你的姓名'}</h1>
          {basic.intention && <div className="rs-intention">{basic.intention}</div>}
        </div>
      </div>
      <div className="rs-contact">
        {contacts.map((item, index) => (
          <span key={index}>{item}</span>
        ))}
      </div>
      {(basic.gender || basic.age || basic.birthday) && (
        <div className="rs-meta">{[basic.gender, basic.age && `${basic.age}岁`, basic.birthday].filter(Boolean).join(' · ')}</div>
      )}
    </header>
  );
}

export function EducationSection({ items }) {
  if (!items.length) return null;
  return (
    <section className="rs-section">
      <h2>{SECTION_DEFS.education.name}</h2>
      <div className="rs-entries">
        {items.map((item) => (
          <div className="rs-entry" key={item.id}>
            <div className="rs-entry-line">
              <strong>{item.school || '学校名称'}</strong>
              <span className="rs-date">{dateRange(item.startDate, item.endDate)}</span>
            </div>
            <div className="rs-subline">{[item.degree, item.major].filter(Boolean).join(' · ')}</div>
            {item.description && <p className="rs-desc">{item.description}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function WorkSection({ items }) {
  if (!items.length) return null;
  return (
    <section className="rs-section">
      <h2>{SECTION_DEFS.work.name}</h2>
      <div className="rs-entries">
        {items.map((item) => (
          <div className="rs-entry" key={item.id}>
            <div className="rs-entry-line">
              <strong>{item.company || '公司名称'}</strong>
              <span className="rs-date">{dateRange(item.startDate, item.endDate)}</span>
            </div>
            <div className="rs-subline">{item.position}</div>
            {item.description && <p className="rs-desc">{item.description}</p>}
            {item.highlights && <p className="rs-highlight">{item.highlights}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function ProjectSection({ items }) {
  if (!items.length) return null;
  return (
    <section className="rs-section">
      <h2>{SECTION_DEFS.project.name}</h2>
      <div className="rs-entries">
        {items.map((item) => (
          <div className="rs-entry" key={item.id}>
            <div className="rs-entry-line">
              <strong>{item.name || '项目名称'}</strong>
              <span className="rs-date">{dateRange(item.startDate, item.endDate)}</span>
            </div>
            <div className="rs-subline">{[item.role, item.techStack].filter(Boolean).join(' · ')}</div>
            {item.description && <p className="rs-desc">{item.description}</p>}
            {item.highlights && <p className="rs-highlight">{item.highlights}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function SkillSection({ items }) {
  if (!items.length) return null;
  return (
    <section className="rs-section">
      <h2>{SECTION_DEFS.skill.name}</h2>
      <div className="rs-skills">
        {items.map((item) => (
          <div className="rs-skill-row" key={item.id}>
            <strong>{item.category}</strong>
            <span>{item.items}</span>
            {item.level && <em>{item.level}</em>}
          </div>
        ))}
      </div>
    </section>
  );
}

export function HonorSection({ items }) {
  if (!items.length) return null;
  return (
    <section className="rs-section">
      <h2>{SECTION_DEFS.honor.name}</h2>
      <div className="rs-entries">
        {items.map((item) => (
          <div className="rs-entry" key={item.id}>
            <div className="rs-entry-line">
              <strong>{item.title}</strong>
              <span className="rs-date">{[item.issuer, item.date].filter(Boolean).join(' · ')}</span>
            </div>
            {item.description && <p className="rs-desc">{item.description}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

