// 简历数据模型：所有模块的默认结构与元信息

export const SECTION_DEFS = {
  basic: { key: 'basic', name: '基础信息', icon: '👤', color: '#2563eb' },
  education: { key: 'education', name: '教育经历', icon: '🎓', color: '#0891b2' },
  work: { key: 'work', name: '实习/工作经历', icon: '💼', color: '#7c3aed' },
  project: { key: 'project', name: '项目经历', icon: '🔧', color: '#db2777' },
  skill: { key: 'skill', name: '专业技能', icon: '⚡', color: '#059669' },
  honor: { key: 'honor', name: '荣誉证书&附加信息', icon: '🏆', color: '#d97706' },
};

export const SECTION_KEYS = Object.keys(SECTION_DEFS);

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const createBasic = () => ({
  name: '',
  gender: '',
  age: '',
  phone: '',
  email: '',
  location: '',
  intention: '',
  birthday: '',
  website: '',
  avatar: '',
});

export const createEducation = () => ({
  id: uid(),
  school: '',
  degree: '',
  major: '',
  startDate: '',
  endDate: '',
  description: '',
});

export const createWork = () => ({
  id: uid(),
  company: '',
  position: '',
  startDate: '',
  endDate: '',
  description: '',
  highlights: '',
});

export const createProject = () => ({
  id: uid(),
  name: '',
  role: '',
  startDate: '',
  endDate: '',
  techStack: '',
  description: '',
  highlights: '',
});

export const createSkill = () => ({
  id: uid(),
  category: '',
  items: '',
  level: '熟练',
});

export const createHonor = () => ({
  id: uid(),
  title: '',
  issuer: '',
  date: '',
  description: '',
});

export const createDefaultResume = () => ({
  basic: createBasic(),
  education: [],
  work: [],
  project: [],
  skill: [],
  honor: [],
  sectionOrder: [...SECTION_KEYS],
  hiddenSections: [],
  template: 'classic',
  margins: { top: 48, right: 52, bottom: 48, left: 52 },
  settings: {
    themeColor: '#1e3a8a',
    fontFamily: 'sans',
    fontSize: 13,
    lineHeight: 1.75,
    showDividers: true,
    compact: false,
  },
});

export const createSampleResume = () => ({
  basic: {
    name: '张三',
    gender: '男',
    age: '28',
    phone: '138-0013-8000',
    email: 'zhangsan@example.com',
    location: '北京',
    intention: '高级前端工程师',
    birthday: '1998-06',
    website: 'github.com/zhangsan',
    avatar: '',
  },
  education: [
    {
      id: uid(),
      school: '北京理工大学',
      degree: '本科',
      major: '计算机科学与技术',
      startDate: '2016-09',
      endDate: '2020-06',
      description: '主修课程：数据结构、操作系统、计算机网络、软件工程。GPA 3.8/4.0。',
    },
  ],
  work: [
    {
      id: uid(),
      company: '字节跳动',
      position: '高级前端工程师',
      startDate: '2022-03',
      endDate: '至今',
      description: '负责商业化平台前端架构设计与核心功能开发，带领 5 人小组交付多个百万级 DAU 项目。',
      highlights: '主导性能优化专项，首屏加载时间从 3.2s 降至 1.1s；搭建组件库覆盖 8 条业务线。',
    },
    {
      id: uid(),
      company: '美团',
      position: '前端工程师',
      startDate: '2020-07',
      endDate: '2022-02',
      description: '参与外卖商家后台系统开发，负责订单管理与数据看板模块。',
      highlights: '推动 TypeScript 迁移，类型覆盖率从 0 提升至 92%。',
    },
  ],
  project: [
    {
      id: uid(),
      name: '智能简历生成系统',
      role: '项目负责人',
      startDate: '2024-01',
      endDate: '2024-06',
      techStack: 'React、TypeScript、Node.js、Vite',
      description: '从零设计并开发简历生成平台，支持逐行录入、智能归类、多模板导出。',
      highlights: '累计用户 2 万+，获公司内部创新项目一等奖。',
    },
  ],
  skill: [
    { id: uid(), category: '前端核心', items: 'JavaScript/TypeScript、React、Vue、Next.js', level: '精通' },
    { id: uid(), category: '工程化', items: 'Vite、Webpack、Rollup、Monorepo、CI/CD', level: '熟练' },
    { id: uid(), category: '后端与数据库', items: 'Node.js、Express、PostgreSQL、Redis', level: '熟悉' },
  ],
  honor: [
    { id: uid(), title: '公司年度优秀员工', issuer: '字节跳动', date: '2023-12', description: '' },
    { id: uid(), title: '全国大学生程序设计竞赛 银奖', issuer: 'ACM-ICPC', date: '2019-10', description: '' },
  ],
  sectionOrder: [...SECTION_KEYS],
  hiddenSections: [],
  template: 'classic',
  margins: { top: 48, right: 52, bottom: 48, left: 52 },
  settings: {
    themeColor: '#1e3a8a',
    fontFamily: 'sans',
    fontSize: 13,
    lineHeight: 1.75,
    showDividers: true,
    compact: false,
  },
});

// 示例简历：可通过 ?resume=lxz 注入，以下均为虚构演示数据
export function createLiuXiangzengResume() {
  return {
    basic: {
      name: '示例用户',
      gender: '男',
      age: '22',
      phone: '13800000000',
      email: 'demo@example.com',
      location: '',
      intention: '技术支持实习生 · 1年实习经验',
      birthday: '',
      website: '',
      avatar: '',
    },
    education: [
      {
        id: uid(),
        school: '某某职业技术学院',
        degree: '专科',
        major: '工业互联网',
        startDate: '2023.09',
        endDate: '2026.06',
        description:
          '主修工业互联网数据采集、PLC、机械视觉、C语言、人工智能基础、工业网络安全、Python、MySQL等课程。具备工业互联网、AI视觉及基础编程相关知识，曾参加信息素养大赛并获得省二等奖。',
      },
    ],
    work: [
      {
        id: uid(),
        company: '某某信息科技有限公司',
        position: '技术支持实习生',
        startDate: '2025.11',
        endDate: '2026.08',
        description:
          '负责产品技术支持及日常服务工作，协助售前阶段客户进行产品试用及技术问题处理。参与项目交付实施，负责现场技术问题排查、系统调试及相关技术支持工作。负责客户技术对接与培训，协助推进项目落地及交付验收。参与某经开区安全生产AI智能监管系统建设、某非机动车违法识别优化等项目。',
        highlights: '',
      },
    ],
    project: [
      {
        id: uid(),
        name: '某经开区安全生产AI智能监管系统建设',
        role: '技术支持实习生',
        startDate: '2025.11',
        endDate: '2026.08',
        techStack: '',
        description:
          '项目职责：① 负责项目现场勘测及政企技术对接，协助根据现场环境制定实施方案；② 负责网络部署、设备安装、系统调试及视频监控通道接入；③ 负责项目交付验收及客户技术培训，协助处理项目实施过程中的现场问题。',
        highlights:
          '项目成果：① 完成园区180余家企业批量部署交付；② 单企业最大接入100路监控，项目累计接入1700余路监控；③ 保障项目稳定落地，交付质量及实施效率获得监管部门和企业认可。',
      },
      {
        id: uid(),
        name: '某非机动车违法识别优化项目',
        role: '技术支持实习生',
        startDate: '2026.05',
        endDate: '2026.06',
        techStack: '',
        description:
          '项目职责：① 负责系统BUG专项整改，排查并解决告警数据重复推送等运行问题；② 协助优化服务器算力调度机制，提高算力资源利用效率；③ 参与AI算法精准度优化，协助降低系统误报及漏检问题；④ 负责流媒体相关故障排查及现场技术支持。',
        highlights:
          '项目成果：① 解决项目现场多项系统运行问题，降低AI识别误报率及漏检率；② 优化服务器算力利用率，提升系统整体运行稳定性和处理效率。',
      },
    ],
    skill: [
      { id: uid(), category: '工业互联网', items: '数据采集、PLC、工业网络基础', level: '熟练' },
      { id: uid(), category: 'AI / 视觉', items: '机械视觉、视频AI、AI识别系统基础', level: '熟练' },
      { id: uid(), category: '编程基础', items: 'C语言、Python、MySQL', level: '熟悉' },
      {
        id: uid(),
        category: '项目实施',
        items: '网络部署、设备安装、系统调试、通道接入、故障排查、项目验收、客户培训',
        level: '熟练',
      },
      { id: uid(), category: '综合能力', items: '客户沟通、技术支持、现场问题处理、项目协调', level: '熟练' },
    ],
    honor: [
      {
        id: uid(),
        title: '个人优势',
        issuer: '',
        date: '',
        description:
          '① 工业互联网专业背景，系统学习数据采集、PLC、机械视觉、C语言、人工智能基础、工业网络安全等课程，并获得信息素养大赛省二等奖。② 具备技术支持及项目实施经验，熟悉现场勘测、网络部署、设备安装、系统调试、通道接入、交付验收及客户培训，具备较完整的项目落地能力。③ 具备大规模项目交付经验，参与某经开区项目完成园区180余家企业批量部署、累计接入监控1700余路，积累了政企沟通、多方协调及批量交付经验。',
      },
      { id: uid(), title: '信息素养大赛 省二等奖', issuer: '', date: '', description: '' },
    ],
    sectionOrder: [...SECTION_KEYS],
    hiddenSections: [],
    template: 'classic',
    margins: { top: 48, right: 52, bottom: 48, left: 52 },
    settings: {
      themeColor: '#1e3a8a',
      fontFamily: 'sans',
      fontSize: 13,
      lineHeight: 1.75,
      showDividers: true,
      compact: false,
    },
  };
}

// 迁移旧版「行数组」数据，避免升级后丢失录入内容
export function migrateLegacy(legacyLines) {
  const resume = createDefaultResume();
  if (!Array.isArray(legacyLines)) return resume;

  legacyLines.forEach((line) => {
    const label = line.label || '';
    const value = line.value || '';
    if (label === '姓名') resume.basic.name = value;
    else if (label === '年龄') resume.basic.age = value;
    else if (label === '性别') resume.basic.gender = value;
    else if (label === '电话' || label === '手机') resume.basic.phone = value;
    else if (label === '邮箱' || label === '邮件') resume.basic.email = value;
    else if (label === '地址' || label === '住址') resume.basic.location = value;
    else if (label.includes('意向')) resume.basic.intention = value;
    else if (label.includes('教育')) resume.education.push({ ...createEducation(), school: value });
    else if (label.includes('工作') || label.includes('任职')) resume.work.push({ ...createWork(), description: value });
    else if (label.includes('项目')) resume.project.push({ ...createProject(), name: value });
    else if (label.includes('技能')) resume.skill.push({ ...createSkill(), items: value });
    else resume.honor.push({ ...createHonor(), title: label ? `${label}：${value}` : value });
  });
  return resume;
}
