import RepeatableEditor from './RepeatableEditor';
import { createEducation, createWork, createProject, createSkill, createHonor, SECTION_DEFS } from '../../data/resumeModel';

const move = (list, index, direction, onChange) => {
  const target = index + direction;
  if (target < 0 || target >= list.length) return;
  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  onChange(next);
};

export function EducationEditor({ items, onChange }) {
  const meta = SECTION_DEFS.education;
  return (
    <RepeatableEditor
      title={meta.name}
      icon={meta.icon}
      color={meta.color}
      items={items}
      onAdd={() => onChange([...items, createEducation()])}
      onUpdate={(id, key, value) => onChange(items.map((item) => (item.id === id ? { ...item, [key]: value } : item)))}
      onDelete={(id) => onChange(items.filter((item) => item.id !== id))}
      onMove={(index, direction) => move(items, index, direction, onChange)}
      emptyHint="添加学校、学历、专业等信息"
      fields={[
        { key: 'school', label: '学校' },
        { key: 'degree', label: '学历' },
        { key: 'major', label: '专业' },
        { key: 'startDate', label: '开始时间', placeholder: '2016-09' },
        { key: 'endDate', label: '结束时间', placeholder: '2020-06' },
        { key: 'description', label: '描述 / 课程 / 成绩', multiline: true, wide: true },
      ]}
    />
  );
}

export function WorkEditor({ items, onChange }) {
  const meta = SECTION_DEFS.work;
  return (
    <RepeatableEditor
      title={meta.name}
      icon={meta.icon}
      color={meta.color}
      items={items}
      onAdd={() => onChange([...items, createWork()])}
      onUpdate={(id, key, value) => onChange(items.map((item) => (item.id === id ? { ...item, [key]: value } : item)))}
      onDelete={(id) => onChange(items.filter((item) => item.id !== id))}
      onMove={(index, direction) => move(items, index, direction, onChange)}
      emptyHint="添加实习或工作经历"
      fields={[
        { key: 'company', label: '公司 / 单位' },
        { key: 'position', label: '职位' },
        { key: 'startDate', label: '开始时间', placeholder: '2022-03' },
        { key: 'endDate', label: '结束时间', placeholder: '至今' },
        { key: 'description', label: '工作内容', multiline: true, wide: true },
        { key: 'highlights', label: '工作亮点 / 业绩', multiline: true, wide: true },
      ]}
    />
  );
}

export function ProjectEditor({ items, onChange }) {
  const meta = SECTION_DEFS.project;
  return (
    <RepeatableEditor
      title={meta.name}
      icon={meta.icon}
      color={meta.color}
      items={items}
      onAdd={() => onChange([...items, createProject()])}
      onUpdate={(id, key, value) => onChange(items.map((item) => (item.id === id ? { ...item, [key]: value } : item)))}
      onDelete={(id) => onChange(items.filter((item) => item.id !== id))}
      onMove={(index, direction) => move(items, index, direction, onChange)}
      emptyHint="添加项目经历"
      fields={[
        { key: 'name', label: '项目名称' },
        { key: 'role', label: '担任角色' },
        { key: 'startDate', label: '开始时间' },
        { key: 'endDate', label: '结束时间' },
        { key: 'techStack', label: '技术栈 / 工具', wide: true },
        { key: 'description', label: '项目描述', multiline: true, wide: true },
        { key: 'highlights', label: '项目成果 / 亮点', multiline: true, wide: true },
      ]}
    />
  );
}

export function SkillEditor({ items, onChange }) {
  const meta = SECTION_DEFS.skill;
  return (
    <RepeatableEditor
      title={meta.name}
      icon={meta.icon}
      color={meta.color}
      items={items}
      onAdd={() => onChange([...items, createSkill()])}
      onUpdate={(id, key, value) => onChange(items.map((item) => (item.id === id ? { ...item, [key]: value } : item)))}
      onDelete={(id) => onChange(items.filter((item) => item.id !== id))}
      onMove={(index, direction) => move(items, index, direction, onChange)}
      emptyHint="按分类添加专业技能，如「前端核心」"
      fields={[
        { key: 'category', label: '技能分类' },
        { key: 'level', label: '熟练度', placeholder: '精通 / 熟练 / 熟悉' },
        { key: 'items', label: '技能项', placeholder: 'JavaScript、React、Node.js', wide: true },
      ]}
    />
  );
}

export function HonorEditor({ items, onChange }) {
  const meta = SECTION_DEFS.honor;
  return (
    <RepeatableEditor
      title={meta.name}
      icon={meta.icon}
      color={meta.color}
      items={items}
      onAdd={() => onChange([...items, createHonor()])}
      onUpdate={(id, key, value) => onChange(items.map((item) => (item.id === id ? { ...item, [key]: value } : item)))}
      onDelete={(id) => onChange(items.filter((item) => item.id !== id))}
      onMove={(index, direction) => move(items, index, direction, onChange)}
      emptyHint="添加荣誉、证书或自我评价等附加信息"
      fields={[
        { key: 'title', label: '名称 / 标题' },
        { key: 'issuer', label: '颁发机构' },
        { key: 'date', label: '时间' },
        { key: 'description', label: '补充说明', multiline: true, wide: true },
      ]}
    />
  );
}
