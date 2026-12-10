import { useEffect, useRef, useState } from 'react';
import { runAgent } from '../../agent/dispatch';
import { runOptimizeLoop } from '../../agent/loop';
import { describeLLMError } from '../../lib/cloudClient';
import {
  loadMemory,
  saveMemory,
  clearMemory,
  extractPreferences,
  mergeMemory,
  exportMemory,
  importMemory,
} from '../../lib/agentMemory';
import { renderMarkdown } from '../../lib/markdown';
import { importResumeFromFile } from '../../lib/resumeImport';
import { mergeAIResume } from '../../lib/aiResume';

const GOAL_PRESETS = [
  { label: '分析 JD 缺哪些技能', text: '分析下面这份岗位描述的技能要求，并告诉我当前简历缺哪些技能', needJd: true, mode: 'analyze' },
  { label: '评估简历匹配度', text: '计算当前简历与这份岗位描述的匹配度，指出需要补强的关键词', needJd: true, mode: 'analyze' },
  { label: '优化到目标分', text: '对标这份 JD 自主优化简历，直到匹配度达标', needJd: true, mode: 'optimize' },
  { label: '优化项目描述', text: '把简历里的项目描述改写得更专业、更突出成果', needJd: false, mode: 'analyze' },
];

const TOOL_LABELS = {
  analyze_jd: '岗位分析',
  match_score: '匹配度评分',
  rewrite_bullet: '描述改写',
  structure_text: '结构化整理',
};

const STOP_LABELS = {
  target: '已达标',
  max_steps: '轮次上限',
  timeout: '已超时',
  cancelled: '已取消',
  no_jd: '缺少 JD',
  answer: '已完成',
};

function MemoryCard({ memory, onClear, onExport, onImport }) {
  const rows = [];
  if (memory.industry) rows.push(['行业', memory.industry]);
  if (memory.targetRoles.length) rows.push(['常投岗位', memory.targetRoles.join('、')]);
  if (memory.style) rows.push(['措辞风格', memory.style]);
  if (memory.avoidedWords.length) rows.push(['禁用词', memory.avoidedWords.join('、')]);
  return (
    <div className="agent-memory">
      <div className="agent-memory-head">
        <strong>长期记忆</strong>
        <div className="agent-memory-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={onExport} disabled={!rows.length}>
            导出
          </button>
          <label className="btn btn-ghost btn-small agent-memory-import" title="从文件恢复记忆，可用于本地与线上之间迁移">
            导入
            <input type="file" accept="application/json,.json" onChange={onImport} hidden />
          </label>
          <button type="button" className="btn btn-ghost btn-small" onClick={onClear} disabled={!rows.length}>
            清空
          </button>
        </div>
      </div>
      {rows.length ? (
        <div className="agent-memory-rows">
          {rows.map(([label, value]) => (
            <div className="agent-memory-row" key={label}>
              <span className="agent-memory-label">{label}</span>
              <span>{value}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="agent-memory-empty">暂无偏好。在目标里说一句"别用'负责'这个词"或"我是互联网行业的"，下次任务会自动记住。本地与线上数据不互通，可用「导出/导入」迁移。</p>
      )}
    </div>
  );
}

export default function AgentPanel({ resume, onApply, library = [], activeId, onSwitchResume }) {
  const [mode, setMode] = useState('analyze');
  const [goal, setGoal] = useState('');
  const [jdText, setJdText] = useState('');
  const [targetScore, setTargetScore] = useState(80);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [traces, setTraces] = useState([]);
  const [memory, setMemory] = useState(() => loadMemory());
  const [importing, setImporting] = useState(false);
  const [importInfo, setImportInfo] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);
  const controllerRef = useRef(null);

  // 卸载时取消在途任务，避免后台继续写回。
  useEffect(() => () => controllerRef.current?.abort(), []);

  const choosePreset = (preset) => {
    setMode(preset.mode);
    setGoal(preset.text);
    setError('');
  };

  const handleClearMemory = () => {
    const empty = clearMemory();
    memoryRef.current = empty;
    setMemory(empty);
  };

  // 偏好随输入即时落盘，不再依赖任务跑完。
  // 防抖 400ms，避免每次按键都写 localStorage；ref 持有最新 memory 避免 stale closure。
  // 依赖只含输入，清空/导入记忆时不会因 memory 变化被重新写回。
  const memoryRef = useRef(memory);
  useEffect(() => {
    const timer = setTimeout(() => {
      const delta = extractPreferences(`${goal}\n${jdText}`);
      if (delta.industry || delta.style || delta.targetRoles.length || delta.avoidedWords.length) {
        const merged = mergeMemory(memoryRef.current, delta);
        if (JSON.stringify(merged) !== JSON.stringify(memoryRef.current)) {
          const saved = saveMemory(merged);
          memoryRef.current = saved;
          setMemory(saved);
        }
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [goal, jdText]);

  const handleExportMemory = () => {
    const text = exportMemory(memory);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `简历助手记忆-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportMemory = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const restored = importMemory(String(reader.result || ''));
      if (restored.industry || restored.style || restored.targetRoles.length || restored.avoidedWords.length) {
        const saved = saveMemory(restored);
        memoryRef.current = saved;
        setMemory(saved);
        setError('');
      } else {
        setError('记忆文件格式不正确，请导入本系统导出的记忆文件');
      }
    };
    reader.onerror = () => setError('读取记忆文件失败');
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleSwitchResume = (e) => {
    const id = e.target.value;
    if (!id || id === activeId) return;
    onSwitchResume?.(id);
    setResult(null);
    setTraces([]);
    setError('');
    setImportInfo('');
  };

  const handleImportFile = async (file) => {
    if (!file || importing) return;
    setImporting(true);
    setError('');
    setImportInfo('');
    try {
      const { content, label, charCount, truncated } = await importResumeFromFile(file, (page, total) => {
        setImportInfo(`正在解析 ${label}（第 ${page}/${total} 页）…`);
      });
      // 导入结果写回当前简历；分析对象与编辑对象始终是同一份，优化写回不会串到其他简历。
      onApply?.(mergeAIResume(resume, content));
      const count = ['education', 'work', 'project', 'skill', 'honor'].reduce(
        (n, k) => n + content[k].length, 0
      );
      setImportInfo(`已从 ${label} 导入 ${count} 条内容（读取 ${charCount} 字${truncated ? '，已截取前 20000 字' : ''}）`);
      setResult(null);
      setTraces([]);
    } catch (err) {
      setError(err?.message || '导入失败，请重试');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleImportFile(e.dataTransfer?.files?.[0]);
  };

  const handleStop = () => {
    controllerRef.current?.abort();
  };

  const handleRun = async () => {
    const target = goal.trim();
    if (!target) {
      setError('请先输入目标，或点选一个快捷目标。');
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError('');
    setResult(null);
    setTraces([]);

    const fullGoal = jdText.trim() ? `${target}\n\n岗位描述：\n${jdText.trim()}` : target;

    try {
      if (mode === 'optimize') {
        const out = await runOptimizeLoop({
          goal: fullGoal,
          resume,
          jdText,
          memory,
          targetScore: Number(targetScore) || 80,
          maxSteps: 6,
          signal: controller.signal,
          onStep: (step) => setTraces((prev) => [...prev, step]),
          onApply: (next) => onApply?.(next),
        });
        setResult(out);
        if (out.stopped === 'max_steps' || out.stopped === 'timeout') {
          setError(`${STOP_LABELS[out.stopped]}：当前匹配度 ${out.score} 分，目标 ${out.targetScore} 分。请手动补充真实经历后再试。`);
        }
      } else {
        const out = await runAgent({
          goal: fullGoal,
          resume,
          signal: controller.signal,
          onStep: (step) => { if (step.phase === 'tool') setTraces((prev) => [...prev, step]); },
        });
        setResult(out);
        if (out.stopped === 'max_steps') {
          setError('已达到步数上限，任务未完成。可把目标描述得更具体后重试。');
        }
      }

      // 偏好已在输入时实时落盘，这里不再重复写入。
    } catch (err) {
      setError(describeLLMError(err));
    } finally {
      controllerRef.current = null;
      setBusy(false);
    }
  };

  const answerHtml = result ? renderMarkdown(result.answer) : '';

  return (
    <section className="editor-section">
      <div className="section-heading">
        <div>
          <h2>AI 求职助手</h2>
          <p>一句话下目标：自主优化会改写简历并写回预览，长期记忆让偏好跨轮生效</p>
        </div>
      </div>

      <div className="agent-panel">
        <div className="agent-source">
          <div className="agent-source-head">简历来源</div>
          <div className="agent-source-row">
            {library.length > 0 && (
              <select
                className="agent-source-select"
                aria-label="选择简历"
                value={activeId || ''}
                onChange={handleSwitchResume}
                disabled={busy || importing}
              >
                {library.map((entry) => (
                  <option key={entry.id} value={entry.id}>{entry.name}</option>
                ))}
              </select>
            )}
            <div
              className={`agent-source-drop${dragging ? ' dragging' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click(); }}
            >
              {importing ? '正在导入…' : '⇪ 一键导入简历文件'}
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,.markdown"
                className="ai-file-input"
                onChange={(e) => handleImportFile(e.target.files?.[0])}
                disabled={busy || importing}
              />
            </div>
          </div>
          <div className="agent-source-hint">
            支持 PDF / Word / TXT / Markdown，导入后即作为当前编辑简历，可直接分析与优化
          </div>
          {importInfo && <div className="agent-source-info">{importInfo}</div>}
        </div>

        <div className="agent-mode-switch">
          <button
            type="button"
            className={`agent-mode-btn ${mode === 'analyze' ? 'active' : ''}`}
            onClick={() => { setMode('analyze'); setError(''); }}
            disabled={busy}
          >
            分析建议
          </button>
          <button
            type="button"
            className={`agent-mode-btn ${mode === 'optimize' ? 'active' : ''}`}
            onClick={() => { setMode('optimize'); setError(''); }}
            disabled={busy}
          >
            自主优化
          </button>
        </div>

        <div className="agent-presets">
          {GOAL_PRESETS.map((p) => (
            <button
              type="button"
              key={p.label}
              className={`agent-preset ${goal === p.text ? 'active' : ''}`}
              onClick={() => choosePreset(p)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="field-label" htmlFor="agent-goal">你的目标</label>
        <textarea
          id="agent-goal"
          className="ai-textarea"
          rows={2}
          placeholder="例如：对标这份 JD 优化简历，别用'负责'这个词…"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />

        <label className="field-label" htmlFor="agent-jd">岗位描述（可选，分析/优化时建议填写）</label>
        <textarea
          id="agent-jd"
          className="ai-textarea"
          rows={4}
          placeholder="把招聘岗位要求粘贴到这里…"
          value={jdText}
          onChange={(e) => setJdText(e.target.value)}
        />

        {mode === 'optimize' && (
          <label className="field-label agent-target">
            目标匹配分（0~100）
            <input
              type="number"
              min="0"
              max="100"
              value={targetScore}
              onChange={(e) => setTargetScore(e.target.value)}
            />
          </label>
        )}

        <div className="ai-actions">
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => { setGoal(''); setJdText(''); setResult(null); setTraces([]); setError(''); }}
            disabled={busy}
          >
            清空
          </button>
          {busy ? (
            <button type="button" className="btn btn-ghost btn-small" onClick={handleStop}>停止</button>
          ) : null}
          <button type="button" className="btn btn-primary btn-small" onClick={handleRun} disabled={busy}>
            {busy ? '执行中…' : mode === 'optimize' ? '开始优化' : '开始执行'}
          </button>
        </div>

        {error && <div className="ai-error" role="alert">{error}</div>}

        {traces.length > 0 && (
          <div className="agent-traces">
            <div className="agent-traces-head">执行过程（{traces.length} 步）</div>
            {traces.map((trace, idx) => (
              <div className="agent-trace" key={idx}>
                <span className="agent-trace-idx">{trace.phase === 'score' ? '分' : idx + 1}</span>
                <div className="agent-trace-body">
                  {trace.phase === 'score' ? (
                    <>
                      <div className="agent-trace-tool">第 {trace.step} 轮打分：{trace.score} 分</div>
                      <div className="agent-trace-result">{trace.summary}</div>
                    </>
                  ) : trace.phase === 'rewrite' ? (
                    <>
                      <div className="agent-trace-tool">第 {trace.step} 轮改写</div>
                      <div className="agent-trace-result">{trace.summary}</div>
                    </>
                  ) : (
                    <>
                      <div className="agent-trace-tool">
                        🔧 {TOOL_LABELS[trace.tool] || trace.tool}
                        <span className="agent-trace-args">{JSON.stringify(trace.args)}</span>
                      </div>
                      <div className="agent-trace-result">{trace.result?.ok ? trace.result.data?.summary || '执行成功' : trace.result?.error}</div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {result && (
          <div className="ai-preview">
            <div className="ai-preview-head">
              <strong>助手结论</strong>
              <span>
                {STOP_LABELS[result.stopped] || '已完成'} · {result.steps} 步
                {typeof result.score === 'number' ? ` · ${result.score} 分` : ''}
              </span>
            </div>
            <div className="agent-answer rich-text" dangerouslySetInnerHTML={{ __html: answerHtml }} />
            <p className="ai-hint">
              {mode === 'optimize'
                ? '改写结果已写回简历，请到"项目经历""专业技能"核对真实性与措辞。'
                : '助手只做分析与建议，不会自动改动你的简历；需要应用时可切换到"自主优化"。'}
            </p>
          </div>
        )}

        <MemoryCard
          memory={memory}
          onClear={handleClearMemory}
          onExport={handleExportMemory}
          onImport={handleImportMemory}
        />
      </div>
    </section>
  );
}
