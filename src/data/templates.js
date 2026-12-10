export const TEMPLATES = [
  {
    id: 'classic',
    name: '经典商务',
    description: '传统单栏排版，稳重专业，适合大多数岗位',
    color: '#1e3a8a',
    previewClass: 'tpl-classic',
  },
  {
    id: 'modern',
    name: '现代简约',
    description: '彩色头部区块，视觉层次清晰，适合互联网岗位',
    color: '#4f46e5',
    previewClass: 'tpl-modern',
  },
  {
    id: 'minimal',
    name: '极简留白',
    description: '黑白配色，大量留白，适合设计与创意岗位',
    color: '#334155',
    previewClass: 'tpl-minimal',
  },
  {
    id: 'professional',
    name: '专业紧凑',
    description: '高密度信息排版，一页容纳更多内容',
    color: '#0f766e',
    previewClass: 'tpl-professional',
  },
  {
    id: 'sidebar',
    name: '左栏分栏',
    description: '左侧信息栏 + 右侧主内容，头像自然居左栏顶部',
    color: '#1d4ed8',
    previewClass: 'tpl-sidebar',
  },
  {
    id: 'academic',
    name: '学术典雅',
    description: '衬线字体、居中标题，适合学术与研究报告岗位',
    color: '#7f1d1d',
    previewClass: 'tpl-academic',
  },
  {
    id: 'timeline',
    name: '时间轴线',
    description: '竖向时间轴串联经历，条目清晰有层次',
    color: '#7c3aed',
    previewClass: 'tpl-timeline',
  },
  {
    id: 'vivid',
    name: '渐变活力',
    description: '渐变头部与圆角卡片，适合创意与运营岗位',
    color: '#db2777',
    previewClass: 'tpl-vivid',
  },
];

export const getTemplate = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];

export const FONT_OPTIONS = [
  { value: 'sans', label: '无衬线（推荐）', css: "-apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif" },
  { value: 'serif', label: '衬线体', css: "Georgia, 'Songti SC', 'SimSun', serif" },
  { value: 'mono', label: '等宽字体', css: "'SFMono-Regular', Consolas, 'Courier New', monospace" },
];

export const THEME_COLORS = [
  { name: '藏青', value: '#1e3a8a' },
  { name: '靛蓝', value: '#4f46e5' },
  { name: '墨绿', value: '#0f766e' },
  { name: '深红', value: '#9f1239' },
  { name: '炭黑', value: '#334155' },
  { name: '琥珀', value: '#b45309' },
];

export const MARGIN_PRESETS = [
  { name: '紧凑', top: 32, right: 36, bottom: 32, left: 36 },
  { name: '标准', top: 48, right: 52, bottom: 48, left: 52 },
  { name: '宽松', top: 64, right: 68, bottom: 64, left: 68 },
];
