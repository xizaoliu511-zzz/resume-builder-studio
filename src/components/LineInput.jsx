import { useState } from 'react';

const EXAMPLES = [
  '姓名：张三',
  '年龄：28',
  '电话：13800138000',
  '邮箱：zhangsan@example.com',
  '教育背景：本科｜XX大学｜计算机科学与技术｜2018-2022',
  '工作经历：XX科技｜前端工程师｜2022-至今｜负责核心业务开发',
  '项目经历：智能简历系统｜React + Vite｜实现逐行录入与实时预览',
  '技能：JavaScript、React、Node.js、CSS',
];

export default function LineInput({ onAdd, count }) {
  const [text, setText] = useState('');

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setText('');
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const applyExample = (example) => {
    setText(example);
  };

  return (
    <section className="panel input-panel">
      <div className="panel-header">
        <div>
          <h2>逐行录入</h2>
          <p className="panel-subtitle">每行一条信息，回车即可添加</p>
        </div>
        <span className="count-badge">已录入 {count} 行</span>
      </div>

      <div className="input-row">
        <input
          className="text-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="例如：姓名：张三"
          aria-label="输入一行简历信息"
        />
        <button className="btn btn-primary" type="button" onClick={submit} disabled={!text.trim()}>
          添加
        </button>
      </div>

      <div className="examples">
        <span className="examples-title">快捷示例：</span>
        <div className="example-list">
          {EXAMPLES.map((example) => (
            <button
              className="example-chip"
              type="button"
              key={example}
              onClick={() => applyExample(example)}
              title="点击填入输入框"
            >
              {example.split('：')[0]}
            </button>
          ))}
        </div>
      </div>
      <p className="hint">支持「标签：内容」格式，系统会自动归类；一行一段经历，最后汇总成完整简历。</p>
    </section>
  );
}
