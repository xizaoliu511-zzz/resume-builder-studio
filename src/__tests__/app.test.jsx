import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import App from '../App';
import { encodeResume } from '../lib/shareResume';
import { encodePayload } from '../lib/jdInbox';
import {
  createDefaultResume,
  createSampleResume,
  createLiuXiangzengResume,
  migrateLegacy,
} from '../data/resumeModel';

describe('简历生成器 v2', () => {
  beforeEach(() => {
    window.localStorage.clear();
    cleanup();
  });

  it('基础信息录入后预览实时更新', () => {
    render(<App />);
    const nameInput = screen.getByPlaceholderText('请输入姓名');
    fireEvent.change(nameInput, { target: { value: '李四' } });
    expect(within(document.querySelector('.resume-paper')).getByText('李四')).toBeTruthy();
  });

  it('添加教育经历后预览出现对应条目', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /教育经历/ }));
    fireEvent.click(screen.getByText('+ 添加'));
    const schoolInput = document.querySelectorAll('.entry-card input')[0];
    fireEvent.change(schoolInput, { target: { value: '清华大学' } });
    expect(within(document.querySelector('.resume-paper')).getByText('清华大学')).toBeTruthy();
  });

  it('模板中心可切换模板', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /模板中心/ }));
    fireEvent.click(screen.getByText('现代简约'));
    expect(document.querySelector('.resume-paper').classList.contains('template-modern')).toBe(true);
  });

  it('页面边距预设生效', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /页面边距/ }));
    fireEvent.click(screen.getByText('宽松'));
    expect(document.querySelector('.resume-paper').style.paddingTop).toBe('64px');
  });

  it('模板排序与隐藏模块生效', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /模板排序/ }));
    const items = document.querySelectorAll('.order-item');
    expect(items.length).toBe(6);
    const toggle = items[0].querySelector('input[type="checkbox"]');
    fireEvent.click(toggle);
    expect(document.querySelector('.resume-paper').querySelector('.rs-header')).toBeNull();
  });

  it('localStorage 持久化简历数据', () => {
    const { unmount } = render(<App />);
    fireEvent.change(screen.getByPlaceholderText('请输入姓名'), { target: { value: '王五' } });
    const stored = JSON.parse(window.localStorage.getItem('resume-builder-v2'));
    expect(stored.basic.name).toBe('王五');
    unmount();
    render(<App />);
    expect(screen.getByPlaceholderText('请输入姓名').value).toBe('王五');
  });

  it('旧版行数组数据可迁移', () => {
    const migrated = migrateLegacy([
      { label: '姓名', value: '赵六' },
      { label: '年龄', value: '30' },
      { label: '项目经历', value: '某项目' },
    ]);
    expect(migrated.basic.name).toBe('赵六');
    expect(migrated.basic.age).toBe('30');
    expect(migrated.project.length).toBe(1);
  });

  it('示例数据结构完整', () => {
    const sample = createSampleResume();
    expect(sample.basic.name).toBe('张三');
    expect(sample.education.length).toBeGreaterThan(0);
    expect(sample.work.length).toBeGreaterThan(0);
    expect(sample.project.length).toBeGreaterThan(0);
    expect(sample.skill.length).toBeGreaterThan(0);
    expect(sample.honor.length).toBeGreaterThan(0);
  });

  it('默认数据包含全部配置模块', () => {
    const resume = createDefaultResume();
    expect(resume.sectionOrder.length).toBe(6);
    expect(resume.template).toBe('classic');
    expect(resume.margins).toBeTruthy();
    expect(resume.settings).toBeTruthy();
  });

  it('预置示例简历数据结构完整', () => {
    const resume = createLiuXiangzengResume();
    expect(resume.basic.name).toBe('示例用户');
    expect(resume.basic.phone).toBe('13800000000');
    expect(resume.basic.email).toBe('demo@example.com');
    expect(resume.education.length).toBe(1);
    expect(resume.education[0].school).toBe('某某职业技术学院');
    expect(resume.work.length).toBe(1);
    expect(resume.work[0].company).toBe('某某信息科技有限公司');
    expect(resume.project.length).toBe(2);
    expect(resume.skill.length).toBeGreaterThanOrEqual(5);
    expect(resume.honor.length).toBeGreaterThanOrEqual(1);
  });

  it('模板中心提供 8 套模板且均可切换', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /模板中心/ }));
    const cards = document.querySelectorAll('.template-card');
    expect(cards.length).toBe(8);
    fireEvent.click(screen.getByText('左栏分栏'));
    expect(document.querySelector('.resume-paper').classList.contains('template-sidebar')).toBe(true);
    fireEvent.click(screen.getByText('学术典雅'));
    expect(document.querySelector('.resume-paper').classList.contains('template-academic')).toBe(true);
    fireEvent.click(screen.getByText('时间轴线'));
    expect(document.querySelector('.resume-paper').classList.contains('template-timeline')).toBe(true);
    fireEvent.click(screen.getByText('渐变活力'));
    expect(document.querySelector('.resume-paper').classList.contains('template-vivid')).toBe(true);
  });

  it('左栏分栏模板渲染两栏结构', () => {
    window.localStorage.setItem(
      'resume-builder-v2',
      JSON.stringify({ ...createLiuXiangzengResume(), template: 'sidebar' })
    );
    render(<App />);
    const paper = document.querySelector('.resume-paper');
    expect(paper.querySelector('.rs-columns')).toBeTruthy();
    expect(paper.querySelector('.rs-col-left')).toBeTruthy();
    expect(paper.querySelector('.rs-col-right')).toBeTruthy();
    expect(within(paper.querySelector('.rs-col-left')).getAllByText('专业技能').length).toBeGreaterThan(0);
    expect(within(paper.querySelector('.rs-col-right')).getAllByText('某经开区安全生产AI智能监管系统建设').length).toBeGreaterThan(0);
  });

  it('?resume=lxz 注入预置简历并渲染到预览', () => {
    window.history.replaceState({}, '', '/?resume=lxz');
    render(<App />);
    const paper = document.querySelector('.resume-paper');
    expect(within(paper).getByText('示例用户')).toBeTruthy();
    expect(within(paper).getByText('某某信息科技有限公司')).toBeTruthy();
    expect(within(paper).getAllByText('某经开区安全生产AI智能监管系统建设').length).toBeGreaterThan(0);
    expect(within(paper).getAllByText('某某职业技术学院').length).toBeGreaterThan(0);
    window.history.replaceState({}, '', '/');
  });

  it('新建简历后可在多份简历间切换，数据互不干扰', () => {
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText('请输入姓名'), { target: { value: '甲先生' } });
    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));

    fireEvent.click(screen.getByRole('button', { name: '未命名简历' }));
    const nameInput = screen.getByLabelText('简历名称');
    fireEvent.change(nameInput, { target: { value: '甲简历' } });
    fireEvent.blur(nameInput);

    fireEvent.click(screen.getByRole('button', { name: '+ 新建简历' }));
    expect(document.querySelectorAll('.resume-manager-item').length).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: /基础信息/ }));
    fireEvent.change(screen.getByPlaceholderText('请输入姓名'), { target: { value: '乙先生' } });

    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    const items = document.querySelectorAll('.resume-manager-item');
    fireEvent.click(within(items[0]).getByRole('button', { name: '切换编辑' }));
    fireEvent.click(screen.getByRole('button', { name: /基础信息/ }));
    expect(screen.getByPlaceholderText('请输入姓名').value).toBe('甲先生');

    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    fireEvent.click(
      within(document.querySelectorAll('.resume-manager-item')[1]).getByRole('button', { name: '切换编辑' })
    );
    fireEvent.click(screen.getByRole('button', { name: /基础信息/ }));
    expect(screen.getByPlaceholderText('请输入姓名').value).toBe('乙先生');
  });

  it('复制简历生成独立副本', () => {
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText('请输入姓名'), { target: { value: '原始简历' } });
    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    fireEvent.click(screen.getByRole('button', { name: '复制' }));
    expect(document.querySelectorAll('.resume-manager-item').length).toBe(2);
    expect(document.querySelector('.resume-manager-item.active').textContent).toContain('副本');
    fireEvent.click(screen.getByRole('button', { name: /基础信息/ }));
    expect(screen.getByPlaceholderText('请输入姓名').value).toBe('原始简历');
  });

  it('删除非最后一份简历后自动切换到剩余简历', () => {
    const originalConfirm = window.confirm;
    window.confirm = () => true;
    try {
      render(<App />);
      fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
      fireEvent.click(screen.getByRole('button', { name: '+ 新建简历' }));
      expect(document.querySelectorAll('.resume-manager-item').length).toBe(2);
      const items = document.querySelectorAll('.resume-manager-item');
      fireEvent.click(within(items[1]).getByRole('button', { name: '删除' }));
      expect(document.querySelectorAll('.resume-manager-item').length).toBe(1);
      expect(screen.getByRole('button', { name: '删除' }).disabled).toBe(true);
    } finally {
      window.confirm = originalConfirm;
    }
  });

  it('多份简历在刷新后仍然保留', () => {
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    fireEvent.click(screen.getByRole('button', { name: '+ 新建简历' }));
    const saved = JSON.parse(window.localStorage.getItem('resume-builder-library-v1'));
    expect(saved.length).toBe(2);
    unmount();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    expect(document.querySelectorAll('.resume-manager-item').length).toBe(2);
  });

  it('?resume=lxz 作为独立简历追加，不覆盖已有简历', () => {
    const blank = createDefaultResume();
    window.localStorage.setItem(
      'resume-builder-v2',
      JSON.stringify({ ...blank, basic: { ...blank.basic, name: '原简历' } })
    );
    window.history.replaceState({}, '', '/?resume=lxz');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    const items = document.querySelectorAll('.resume-manager-item');
    expect(items.length).toBe(2);
    expect(items[0].textContent).toContain('示例简历');
    expect(items[1].textContent).toContain('原简历的简历');
    window.history.replaceState({}, '', '/');
  });

  it('AI 求职助手展示简历来源：库切换与一键导入入口', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /AI 求职助手/ }));
    expect(screen.getByRole('combobox', { name: '选择简历' })).toBeTruthy();
    expect(screen.getByText(/一键导入简历文件/)).toBeTruthy();
    const fileInput = document.querySelector('.agent-source-drop input[type=file]');
    expect(fileInput).toBeTruthy();
    expect(fileInput.getAttribute('accept')).toContain('.pdf');
  });

  it('在助手里切换简历库简历后，分析对象随之切换', () => {
    const blank = createDefaultResume();
    window.localStorage.setItem('resume-builder-v2', JSON.stringify(blank));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /简历管理/ }));
    fireEvent.click(screen.getByRole('button', { name: '+ 新建简历' }));
    fireEvent.click(screen.getByRole('button', { name: /AI 求职助手/ }));
    const select = screen.getByRole('combobox', { name: '选择简历' });
    const options = [...select.options].map((o) => o.value);
    expect(options.length).toBe(2);
    fireEvent.change(select, { target: { value: options[0] } });
    expect(screen.getByRole('combobox', { name: '选择简历' }).value).toBe(options[0]);
  });

  it('求职工具箱可打开并在九个模块间切换', () => {
    window.localStorage.setItem('resume-builder-v2', JSON.stringify(createSampleResume()));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /求职工具箱/ }));
    expect(screen.getByText('简历健康度')).toBeTruthy();
    const tabs = [...document.querySelectorAll('.career-tab')].map((b) => b.textContent);
    expect(tabs.length).toBe(9);
    expect(tabs.some((t) => t.includes('投递看板'))).toBe(true);
    expect(tabs.some((t) => t.includes('模拟面试'))).toBe(true);
    expect(tabs.some((t) => t.includes('岗位适配'))).toBe(true);
    fireEvent.click(screen.getByRole('tab', { name: /投递看板/ }));
    expect(screen.getByText(/新增投递/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /岗位适配/ }));
    expect(screen.getByText(/岗位技能与专业优势/)).toBeTruthy();
  });

  it('带 #jd= 的扩展跳转直接进入工具箱识别页，无需手动点导航', () => {
    window.localStorage.setItem('resume-builder-v2', JSON.stringify(createSampleResume()));
    const jd = encodePayload('岗位职责：负责 Agent 产品开发。任职要求：熟悉 React，3 年以上经验。');
    window.location.hash = `jd=${jd}`;
    render(<App />);
    // 无需点击任何导航，工具箱识别页应直接可见
    expect(screen.getByText('简历健康度')).toBeTruthy();
    expect(screen.getByText('ATS 关键词检测')).toBeTruthy();
    const jdBox = document.querySelector('.career-module textarea');
    expect(jdBox?.value).toContain('Agent');
    expect(document.querySelector('.ats-result')).toBeTruthy();
    const careerNav = [...document.querySelectorAll('.sidebar-item')].find((b) => b.textContent.includes('求职工具箱'));
    expect(careerNav?.classList.contains('active')).toBe(true);
    window.location.hash = '';
  });

  it('分享链接打开后进入只读视图', () => {
    const encoded = encodeResume(createSampleResume());
    window.location.hash = `share=${encoded}`;
    render(<App />);
    expect(document.querySelector('.share-view')).toBeTruthy();
    expect(screen.getByText(/只读预览/)).toBeTruthy();
    expect(document.querySelector('.sidebar')).toBeNull();
    window.location.hash = '';
  });

  it('长期记忆支持导出/导入迁移', () => {
    window.localStorage.setItem(
      'resume-builder-agent-memory-v1',
      JSON.stringify({ industry: '互联网', avoidedWords: ['负责'], targetRoles: [], style: '', updatedAt: Date.now() })
    );
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /AI 求职助手/ }));
    expect(screen.getByText('行业')).toBeTruthy();
    expect(screen.getByText('互联网')).toBeTruthy();
    const importInput = document.querySelector('.agent-memory-import input[type=file]');
    expect(importInput).toBeTruthy();
    expect(importInput.getAttribute('accept')).toContain('.json');
    const exportBtn = [...document.querySelectorAll('.agent-memory-actions button')].find((b) => b.textContent.includes('导出'));
    expect(exportBtn).toBeTruthy();
  });
});
