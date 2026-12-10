// 标签词典：把用户输入的「标签：内容」映射到简历字段
// field 为 null 表示该行是段落型内容（经历/项目等），归入对应分区

const BASIC_FIELDS = {
  姓名: 'name',
  名字: 'name',
  年龄: 'age',
  性别: 'gender',
  电话: 'phone',
  手机: 'phone',
  电话手机: 'phone',
  邮箱: 'email',
  邮件: 'email',
  email: 'email',
  地址: 'location',
  住址: 'location',
  现居: 'location',
  求职意向: 'intention',
  意向岗位: 'intention',
  岗位意向: 'intention',
  毕业院校: 'school',
  学校: 'school',
  学历: 'education',
  专业: 'major',
  工作年限: 'experience',
  经验: 'experience',
};

const SECTION_KEYWORDS = {
  education: ['教育', '学历', '学校', '毕业', '专业', '学位', '课程'],
  work: ['工作', '任职', '公司', '职位', '岗位', '经历'],
  project: ['项目', '项目经历', '项目经验'],
  skill: ['技能', '证书', '语言', '英语', '计算机', '特长', '能力', '熟练'],
  other: ['自我评价', '简介', '评价', '爱好', '兴趣', '荣誉', '奖项', '其他'],
};

// 这些标签本身就是分区名，内容直接作为分区条目
const SECTION_LABELS = {
  教育背景: 'education',
  教育经历: 'education',
  教育: 'education',
  工作经历: 'work',
  工作经验: 'work',
  工作: 'work',
  项目经历: 'project',
  项目经验: 'project',
  项目: 'project',
  专业技能: 'skill',
  技能: 'skill',
  自我评价: 'other',
  个人简介: 'other',
  其他: 'other',
};

export const CATEGORY_META = {
  basic: { name: '基本信息', color: '#2563eb' },
  education: { name: '教育背景', color: '#0891b2' },
  work: { name: '工作经历', color: '#7c3aed' },
  project: { name: '项目经历', color: '#db2777' },
  skill: { name: '专业技能', color: '#059669' },
  other: { name: '其他信息', color: '#d97706' },
};

export const SECTION_ORDER = ['education', 'work', 'project', 'skill', 'other'];

function detectCategory(label) {
  const lower = label.toLowerCase();
  if (SECTION_LABELS[label]) return SECTION_LABELS[label];
  for (const [section, keywords] of Object.entries(SECTION_KEYWORDS)) {
    if (keywords.some((keyword) => lower.includes(keyword.toLowerCase()))) {
      return section;
    }
  }
  return 'basic';
}

// 把一行原始文本解析成结构化条目
export function parseLine(raw, id) {
  const text = String(raw || '').trim();
  if (!text) return null;

  // 支持中文冒号、英文冒号、全角冒号、短横线分隔
  const match = text.match(/^([^：:-]{1,24})[：-]\s*(.+)$/);
  let label = '';
  let value = text;

  if (match) {
    label = match[1].trim();
    value = match[2].trim();
  }

  const category = label ? detectCategory(label) : 'other';
  const normalizedLabel = label.toLowerCase();
  const field = label && !SECTION_LABELS[label] ? BASIC_FIELDS[label] || BASIC_FIELDS[normalizedLabel] || null : null;

  return {
    id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    raw: text,
    label,
    value,
    category,
    field,
  };
}

// 按分类聚合，供预览组件使用
export function buildResume(lines) {
  const profile = {};
  const sections = {
    education: [],
    work: [],
    project: [],
    skill: [],
    other: [],
  };
  const extras = [];

  lines.forEach((line) => {
    if (line.category === 'basic') {
      if (line.field) {
        profile[line.field] = line.value;
      } else if (line.label) {
        // 未识别标签但归到基本信息，作为附加信息展示
        extras.push({ label: line.label, value: line.value });
      }
      return;
    }
    sections[line.category].push(line);
  });

  return { profile, sections, extras };
}

export const FIELD_LABELS = {
  name: '姓名',
  age: '年龄',
  gender: '性别',
  phone: '电话',
  email: '邮箱',
  location: '地址',
  intention: '求职意向',
  school: '学校',
  education: '学历',
  major: '专业',
  experience: '工作年限',
};
