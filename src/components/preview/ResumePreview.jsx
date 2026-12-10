import { FONT_OPTIONS } from '../../data/templates';
import {
  BasicSection,
  EducationSection,
  WorkSection,
  ProjectSection,
  SkillSection,
  HonorSection,
} from './SectionRenderers';

const SECTION_RENDERERS = {
  basic: BasicSection,
  education: EducationSection,
  work: WorkSection,
  project: ProjectSection,
  skill: SkillSection,
  honor: HonorSection,
};

export default function ResumePreview({ resume }) {
  const { basic, sectionOrder, hiddenSections, template, margins, settings } = resume;
  const visible = sectionOrder.filter((key) => !hiddenSections.includes(key));
  const font = FONT_OPTIONS.find((option) => option.value === settings.fontFamily) || FONT_OPTIONS[0];

  const style = {
    '--theme-color': settings.themeColor,
    '--resume-font': font.css,
    '--resume-font-size': `${settings.fontSize}px`,
    '--resume-line-height': settings.lineHeight,
    padding: `${margins.top}px ${margins.right}px ${margins.bottom}px ${margins.left}px`,
  };

  const renderSection = (key) => {
    const Renderer = SECTION_RENDERERS[key];
    if (!Renderer) return null;
    const props = key === 'basic' ? { basic } : { items: resume[key] || [] };
    return <Renderer key={key} {...props} />;
  };

  const paperClass = `resume-paper template-${template} ${settings.compact ? 'is-compact' : ''} ${settings.showDividers ? '' : 'no-dividers'}`;

  // 左栏分栏模板：左栏放基础信息/技能/教育/荣誉，右栏放工作/项目
  if (template === 'sidebar') {
    const leftKeys = ['basic', 'skill', 'education', 'honor'].filter((key) => visible.includes(key));
    const rightKeys = ['work', 'project'].filter((key) => visible.includes(key));
    return (
      <article className={paperClass} id="resume-paper" style={style}>
        <div className="rs-columns">
          <aside className="rs-col rs-col-left">{leftKeys.map(renderSection)}</aside>
          <div className="rs-col rs-col-right">{rightKeys.map(renderSection)}</div>
        </div>
      </article>
    );
  }

  return (
    <article className={paperClass} id="resume-paper" style={style}>
      {visible.map(renderSection)}
    </article>
  );
}
