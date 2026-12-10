import { createEducation, createWork, createProject, createSkill, createHonor } from '../data/resumeModel';

const RULES = [
  { key: 'name', test: /姓名|名字/ },
  { key: 'age', test: /年龄|年纪/ },
  { key: 'gender', test: /性别/ },
  { key: 'phone', test: /电话|手机/ },
  { key: 'email', test: /邮箱|邮件|email/i },
  { key: 'location', test: /地址|住址|所在地/ },
  { key: 'intention', test: /意向|求职/ },
  { key: 'education', test: /教育|学校|学历/ },
  { key: 'work', test: /工作|任职|公司|职位/ },
  { key: 'project', test: /项目/ },
  { key: 'skill', test: /技能|证书|语言/ },
];

export function applyQuickLines(lines, resume) {
  const next = JSON.parse(JSON.stringify(resume));
  lines.forEach((line) => {
    const match = line.match(/^([^：:-]{1,24})[：-]\s*(.+)$/);
    const label = match ? match[1].trim() : '';
    const value = match ? match[2].trim() : line.trim();
    const rule = RULES.find((r) => r.test.test(label));
    const key = rule ? rule.key : 'honor';

    if (['name', 'age', 'gender', 'phone', 'email', 'location', 'intention'].includes(key)) {
      next.basic[key] = value;
    } else if (key === 'education') {
      next.education.push({ ...createEducation(), school: value });
    } else if (key === 'work') {
      next.work.push({ ...createWork(), description: value });
    } else if (key === 'project') {
      next.project.push({ ...createProject(), name: value });
    } else if (key === 'skill') {
      next.skill.push({ ...createSkill(), items: value });
    } else {
      next.honor.push({ ...createHonor(), title: label ? `${label}：${value}` : value });
    }
  });
  return next;
}
