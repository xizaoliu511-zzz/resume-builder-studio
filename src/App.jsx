import { useMemo, useState } from 'react';
import BasicInfoEditor from './components/editor/BasicInfoEditor';
import {
  EducationEditor,
  WorkEditor,
  ProjectEditor,
  SkillEditor,
  HonorEditor,
} from './components/editor/ContentEditors';
import {
  SectionOrderEditor,
  TemplateCenter,
  MarginEditor,
  GlobalSettingsEditor,
} from './components/editor/ConfigEditors';
import { QuickInput, DataTools } from './components/editor/Extras';
import ResumeManager from './components/editor/ResumeManager';
import AIChat from './components/editor/AIChat';
import AgentPanel from './components/editor/AgentPanel';
import CareerSuite from './components/editor/CareerSuite';
import { readShareFromUrl } from './lib/shareResume';
import { readJdFromUrl } from './lib/jdInbox';
import { applyQuickLines } from './lib/quickInput';
import { useResumeLibrary } from './lib/resumeLibrary';
import ResumePreview from './components/preview/ResumePreview';
import { createDefaultResume, createSampleResume } from './data/resumeModel';
import './styles.css';

const TAB_GROUPS = [
  {
    name: '内容编辑',
    items: [
      { key: 'basic', label: '基础信息', icon: '👤' },
      { key: 'education', label: '教育经历', icon: '🎓' },
      { key: 'work', label: '工作/实习', icon: '💼' },
      { key: 'project', label: '项目经历', icon: '🔧' },
      { key: 'skill', label: '专业技能', icon: '⚡' },
      { key: 'honor', label: '荣誉附加', icon: '🏆' },
    ],
  },
  {
    name: '版式设置',
    items: [
      { key: 'order', label: '模板排序', icon: '⇅' },
      { key: 'template', label: '模板中心', icon: '🎨' },
      { key: 'margin', label: '页面边距', icon: '↔' },
      { key: 'settings', label: '系统设置', icon: '⚙' },
    ],
  },
  {
    name: '实用工具',
    items: [
      { key: 'ai', label: 'AI 智能录入', icon: '✦' },
      { key: 'agent', label: 'AI 求职助手', icon: '🤖' },
      { key: 'quick', label: '快速录入', icon: '⏎' },
      { key: 'data', label: '数据工具', icon: '💾' },
      { key: 'library', label: '简历管理', icon: '📚' },
      { key: 'career', label: '求职工具箱', icon: '🧰' },
    ],
  },
];

export default function App() {
  // 分享只读模式：URL 带 #share= 时只展示简历预览，不加载编辑器。
  const sharedResume = useMemo(() => readShareFromUrl(window.location.href), []);
  const {
    resume,
    library,
    activeId,
    savedAt,
    update,
    createResume,
    switchResume,
    renameResume,
    duplicateResume,
    deleteResume,
  } = useResumeLibrary();
  // 扩展跳转带 #jd= 时直接落到求职工具箱的识别页（简历诊断/ATS 检测），免手动点导航。
  const [activeTab, setActiveTab] = useState(() => (
    readJdFromUrl(window.location.href) ? 'career' : 'basic'
  ));

  const setList = (key) => (value) => update({ [key]: value });
  const activeResume = library.find((entry) => entry.id === activeId);

  if (sharedResume) {
    return (
      <div className="share-view">
        <div className="share-view-bar no-print">
          <span>📄 {sharedResume.basic?.name || '未命名'}的简历 · 只读预览</span>
          <button type="button" className="btn btn-primary btn-small" onClick={() => window.print()}>打印 / 导出 PDF</button>
        </div>
        <div className="paper-wrapper">
          <ResumePreview resume={sharedResume} />
        </div>
      </div>
    );
  }

  const resetAll = () => {
    if (window.confirm('确定清空所有内容并恢复默认设置吗？此操作不可撤销。')) {
      update(createDefaultResume());
    }
  };

  const loadSample = () => {
    if (window.confirm('填充示例数据会覆盖当前内容，确定继续吗？')) {
      update(createSampleResume());
    }
  };

  const renderEditor = () => {
    switch (activeTab) {
      case 'ai':
        return <AIChat resume={resume} onApply={(next) => update(next)} />;
      case 'agent':
        return (
          <AgentPanel
            resume={resume}
            onApply={(next) => update(next)}
            library={library}
            activeId={activeId}
            onSwitchResume={switchResume}
          />
        );
      case 'basic':
        return <BasicInfoEditor value={resume.basic} onChange={(key, value) => update({ basic: { ...resume.basic, [key]: value } })} />;
      case 'education':
        return <EducationEditor items={resume.education} onChange={setList('education')} />;
      case 'work':
        return <WorkEditor items={resume.work} onChange={setList('work')} />;
      case 'project':
        return <ProjectEditor items={resume.project} onChange={setList('project')} />;
      case 'skill':
        return <SkillEditor items={resume.skill} onChange={setList('skill')} />;
      case 'honor':
        return <HonorEditor items={resume.honor} onChange={setList('honor')} />;
      case 'order':
        return (
          <SectionOrderEditor
            sectionOrder={resume.sectionOrder}
            hiddenSections={resume.hiddenSections}
            onOrderChange={(sectionOrder) => update({ sectionOrder })}
            onToggleHidden={(key) =>
              update({
                hiddenSections: resume.hiddenSections.includes(key)
                  ? resume.hiddenSections.filter((item) => item !== key)
                  : [...resume.hiddenSections, key],
              })
            }
          />
        );
      case 'template':
        return <TemplateCenter current={resume.template} onChange={(template) => update({ template })} />;
      case 'margin':
        return <MarginEditor margins={resume.margins} onChange={(margins) => update({ margins })} />;
      case 'settings':
        return <GlobalSettingsEditor settings={resume.settings} onChange={(settings) => update({ settings })} />;
      case 'quick':
        return <QuickInput onApply={(lines) => update(applyQuickLines(lines, resume))} />;
      case 'data':
        return <DataTools resume={resume} onChange={update} onLoadSample={loadSample} />;
      case 'library':
        return (
          <ResumeManager
            library={library}
            activeId={activeId}
            onCreate={createResume}
            onSwitch={switchResume}
            onRename={renameResume}
            onDuplicate={duplicateResume}
            onDelete={deleteResume}
          />
        );
      case 'career':
        return <CareerSuite key={activeId} resume={resume} activeId={activeId} onApply={(next) => update(next)} />;
      default:
        return null;
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar no-print">
        <div className="brand">
          <span className="brand-mark">R</span>
          <div>
            <h1>简历生成器</h1>
            <p>结构化编辑 · 多模板 · 一键导出</p>
          </div>
        </div>
        <div className="topbar-actions">
          <span className="active-resume-chip" title="当前编辑的简历">
            📄 {activeResume?.name || '未命名简历'}
          </span>
          {savedAt && <span className="save-status">已保存 {savedAt}</span>}
          <button className="btn btn-ghost btn-small" type="button" onClick={resetAll}>
            清空
          </button>
          <button className="btn btn-primary btn-small" type="button" onClick={() => window.print()}>
            导出 / 打印
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar no-print" aria-label="功能导航">
          <div className="sidebar-inner">
            {TAB_GROUPS.map((group) => (
              <div className="sidebar-group" key={group.name}>
                <div className="sidebar-group-title">{group.name}</div>
                {group.items.map((tab) => (
                  <button
                    type="button"
                    key={tab.key}
                    className={`sidebar-item ${activeTab === tab.key ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    <span className="sidebar-item-icon">{tab.icon}</span>
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>
        <div className="editor-column no-print">
          <div className="editor-body">{renderEditor()}</div>
        </div>
        <div className="preview-column">
          <div className="preview-header no-print">
            <div>
              <h2>简历预览</h2>
              <p>A4 实时预览 · 随编辑自动更新</p>
            </div>
          </div>
          <div className="paper-wrapper">
            <ResumePreview resume={resume} />
          </div>
        </div>
      </main>
    </div>
  );
}
