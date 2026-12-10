// 求职工具箱：把健康度、文案生成、投递追踪、模拟面试、版本对比、翻译、历史、分享
// 八个模块整合在一个面板内，用子标签切换，避免左侧导航过长。

import { useEffect, useMemo, useState } from 'react';
import { analyzeResumeHealth, analyzeAtsKeywords } from '../../lib/resumeHealth';
import {
  generateCoverLetter, generateSelfIntro, generateInterviewQuestions, generateTranslation,
} from '../../lib/careerWriters';
import {
  createApplication, updateApplication, removeApplication, groupByStatus,
  summarizeApplications, STATUS_OPTIONS, loadApplications, saveApplications,
} from '../../lib/applicationStore';
import {
  appendHistory, listHistory, saveVersion, listVersions, removeVersion,
  diffResumes, buildComparisonTable,
} from '../../lib/resumeSnapshots';
import { buildQrSvg, shareUrlStats } from '../../lib/shareResume';
import { analyzeJdGap } from '../../lib/jdGapAnalysis';
import { matchScore } from '../../agent/tools';
import { normalizeAIResume } from '../../lib/aiResume';
import { readJdFromUrl, clearJdFromUrl } from '../../lib/jdInbox';

const MODULES = [
  { key: 'health', label: '简历诊断', icon: '📊' },
  { key: 'gap', label: '岗位适配', icon: '🎯' },
  { key: 'writing', label: '文案生成', icon: '✍️' },
  { key: 'tracker', label: '投递看板', icon: '📌' },
  { key: 'interview', label: '模拟面试', icon: '🎤' },
  { key: 'versions', label: '版本对比', icon: '🗂️' },
  { key: 'translate', label: '中英切换', icon: '🌐' },
  { key: 'history', label: '版本历史', icon: '⏱️' },
  { key: 'share', label: '分享简历', icon: '🔗' },
];

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

function ModuleTabs({ value, onChange }) {
  return (
    <div className="career-tabs" role="tablist" aria-label="求职工具模块">
      {MODULES.map((m) => (
        <button
          type="button"
          role="tab"
          aria-selected={value === m.key}
          key={m.key}
          className={`career-tab ${value === m.key ? 'active' : ''}`}
          onClick={() => onChange(m.key)}
        >
          <span className="career-tab-icon">{m.icon}</span>
          {m.label}
        </button>
      ))}
    </div>
  );
}

function HealthModule({ resume, initialJd }) {
  const [jd, setJd] = useState(initialJd || '');
  const health = useMemo(() => analyzeResumeHealth(resume), [resume]);
  const ats = useMemo(() => analyzeAtsKeywords(resume, jd), [resume, jd]);
  const scoreColor = health.total >= 85 ? 'good' : health.total >= 60 ? 'warn' : 'bad';
  return (
    <div className="career-module">
      <div className="health-hero">
        <div className={`health-score ${scoreColor}`}>
          <strong>{health.total}</strong>
          <span>{health.level}</span>
        </div>
        <div className="health-summary">
          <h4>简历健康度</h4>
          <p>基于完整度、量化成果、动词强度、内容丰富度、时间线与 ATS 友好度综合评分。</p>
        </div>
      </div>
      <div className="health-dimensions">
        {health.dimensions.map((d) => (
          <div className="health-dim" key={d.key}>
            <div className="health-dim-head">
              <span>{d.label}</span>
              <strong>{d.score}</strong>
            </div>
            <div className="health-bar"><i style={{ width: `${d.score}%` }} /></div>
            <p>{d.advice}</p>
          </div>
        ))}
      </div>
      <div className="career-subsection">
        <h4>ATS 关键词检测</h4>
        <p className="section-tip">粘贴岗位描述，检查简历覆盖了多少关键词。</p>
        <textarea
          className="career-textarea"
          rows={4}
          placeholder="粘贴岗位描述（JD）…"
          value={jd}
          onChange={(e) => setJd(e.target.value)}
        />
        {jd.trim() && (
          <div className="ats-result">
            <div className="ats-score">关键词命中 <strong>{ats.score}</strong> 分</div>
            <p>{ats.summary}</p>
            {ats.matched.length > 0 && (
              <p className="ats-matched">已命中：{ats.matched.join('、')}</p>
            )}
            {ats.missing.length > 0 && (
              <p className="ats-missing">待补充：{ats.missing.join('、')}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function GapModule({ resume, initialJd }) {
  const [jd, setJd] = useState(initialJd || '');
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);

  const analyze = async () => {
    setBusy(true); setError(''); setData(null);
    try {
      const res = await analyzeJdGap(resume, jd);
      if (res.ok) setData(res.data); else setError(res.error);
    } finally {
      setBusy(false);
    }
  };

  const fullText = data
    ? [
      '【需补充的技能】',
      ...data.skillsToAdd.map((s) => `${s.name}（${s.priority || '中'}）：${s.reason}`),
      '',
      '【可强化的专业优势】',
      ...data.strengths.map((s) => `${s.name}：${s.reason}`),
      '',
      '【简历修改建议】',
      ...data.suggestions.map((s, i) => `${i + 1}. ${s}`),
    ].join('\n')
    : '';

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>岗位技能与专业优势</h4>
        <p className="section-tip">对照这份 JD 与当前简历，列出需要补充的技能、可强化的专业优势，方便你针对性修改简历。</p>
        <textarea
          className="career-textarea"
          rows={5}
          placeholder="粘贴岗位描述（JD），从 BOSS 扩展跳转会自动填入…"
          value={jd}
          onChange={(e) => setJd(e.target.value)}
        />
        <button type="button" className="btn btn-primary" onClick={analyze} disabled={busy}>
          {busy ? '分析中…' : '分析岗位适配'}
        </button>
        {error && <p className="career-error">{error}</p>}
        {data && (
          <div className="generated-box">
            <div className="generated-toolbar">
              <span>分析结果</span>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => copyText(fullText)}>复制</button>
            </div>
            <div className="gap-block">
              <h5>需补充的技能</h5>
              {data.skillsToAdd.length === 0 ? <p className="section-empty">暂无明显缺口</p> : (
                <ul className="gap-list">
                  {data.skillsToAdd.map((s, i) => (
                    <li key={`${s.name}-${i}`}>
                      <span className={`gap-priority ${s.priority === '高' ? 'high' : s.priority === '低' ? 'low' : ''}`}>{s.priority || '中'}</span>
                      <strong>{s.name}</strong>
                      <span>{s.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="gap-block">
              <h5>可强化的专业优势</h5>
              {data.strengths.length === 0 ? <p className="section-empty">暂无可强化项</p> : (
                <ul className="gap-list">
                  {data.strengths.map((s, i) => (
                    <li key={`${s.name}-${i}`}>
                      <strong>{s.name}</strong>
                      <span>{s.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="gap-block">
              <h5>修改建议</h5>
              {data.suggestions.length === 0 ? <p className="section-empty">暂无建议</p> : (
                <ol className="gap-suggestions">
                  {data.suggestions.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              )}
            </div>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setExpanded(!expanded)}>
              {expanded ? '收起原始结果' : '查看原始结果'}
            </button>
            {expanded && <pre className="generated-text">{JSON.stringify(data, null, 2)}</pre>}
          </div>
        )}
      </div>
    </div>
  );
}

function WritingModule({ resume, initialJd }) {
  const [jd, setJd] = useState(initialJd || '');
  const [tone, setTone] = useState('正式');
  const [kind, setKind] = useState('letter');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    setBusy(true); setError(''); setResult('');
    try {
      const res = kind === 'letter'
        ? await generateCoverLetter(resume, jd, tone)
        : await generateSelfIntro(resume, jd, 60);
      if (res.ok) setResult(res.text); else setError(res.error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>求职文案</h4>
        <div className="segmented">
          <button type="button" className={kind === 'letter' ? 'active' : ''} onClick={() => { setKind('letter'); setResult(''); }}>求职信</button>
          <button type="button" className={kind === 'intro' ? 'active' : ''} onClick={() => { setKind('intro'); setResult(''); }}>自我介绍</button>
        </div>
        {kind === 'letter' && (
          <div className="career-inline-field">
            <label>语气</label>
            <select value={tone} onChange={(e) => setTone(e.target.value)}>
              <option>正式</option><option>真诚</option><option>简洁</option><option>有活力</option>
            </select>
          </div>
        )}
        <textarea
          className="career-textarea"
          rows={5}
          placeholder="粘贴岗位描述（JD），留空则生成通用版本…"
          value={jd}
          onChange={(e) => setJd(e.target.value)}
        />
        <button type="button" className="btn btn-primary" onClick={generate} disabled={busy}>
          {busy ? '生成中…' : kind === 'letter' ? '生成求职信' : '生成自我介绍'}
        </button>
        {error && <p className="career-error">{error}</p>}
        {result && (
          <div className="generated-box">
            <div className="generated-toolbar">
              <span>生成结果</span>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => copyText(result)}>复制</button>
            </div>
            <pre className="generated-text">{result}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

function TrackerModule({ resume, activeId, initialJd, initialCompany, initialPosition }) {
  const [list, setList] = useState(() => loadApplications(window.localStorage, activeId));
  const [form, setForm] = useState(() => ({
    company: initialCompany || '', position: initialPosition || '',
    jdText: initialJd || '', deadline: '', note: '',
  }));
  const [showForm, setShowForm] = useState(false);
  const [scoreFor, setScoreFor] = useState(null);

  const persist = (next) => {
    setList(next);
    saveApplications(window.localStorage, activeId, next);
  };

  const add = () => {
    const app = createApplication(form);
    if (!app) return;
    const score = matchScore({ resume, jdText: form.jdText });
    persist([...list, { ...app, matchScore: score.total ? score.score : null }]);
    setForm({ company: '', position: '', jdText: '', deadline: '', note: '' });
    setShowForm(false);
  };

  const groups = useMemo(() => groupByStatus(list), [list]);
  const summary = useMemo(() => summarizeApplications(list), [list]);

  return (
    <div className="career-module">
      <div className="tracker-summary">
        <span>共 <strong>{summary.total}</strong> 条投递</span>
        <span>平均匹配 <strong>{summary.avgScore ?? '—'}</strong> 分</span>
        {STATUS_OPTIONS.map((s) => <span key={s}>{s} <strong>{summary.byStatus[s]}</strong></span>)}
      </div>
      <button type="button" className="btn btn-primary btn-small" onClick={() => setShowForm((v) => !v)}>
        {showForm ? '收起' : '+ 新增投递'}
      </button>
      {showForm && (
        <div className="tracker-form">
          <div className="field-grid">
            <input placeholder="公司" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
            <input placeholder="岗位" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} />
            <input placeholder="截止日期" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            <input placeholder="备注" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <textarea className="career-textarea" rows={3} placeholder="岗位描述（用于计算匹配分）…" value={form.jdText} onChange={(e) => setForm({ ...form, jdText: e.target.value })} />
          <button type="button" className="btn btn-ghost btn-small" onClick={add}>保存投递</button>
        </div>
      )}
      {STATUS_OPTIONS.map((status) => (
        <div className="tracker-group" key={status}>
          <h4>{status} <span>{groups[status].length}</span></h4>
          {groups[status].length === 0 ? <p className="section-empty">暂无记录</p> : (
            groups[status].map((item) => (
              <div className="tracker-card" key={item.id}>
                <div className="tracker-card-head">
                  <strong>{item.company}</strong>
                  <span>{item.position}</span>
                  {item.matchScore != null && <em className="match-badge">匹配 {item.matchScore}</em>}
                </div>
                <div className="tracker-card-controls">
                  <select
                    value={item.status}
                    onChange={(e) => persist(updateApplication(list, item.id, { status: e.target.value }))}
                  >
                    {STATUS_OPTIONS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => setScoreFor(scoreFor === item.id ? null : item.id)}>
                    {scoreFor === item.id ? '收起 JD' : '查看 JD'}
                  </button>
                  <button type="button" className="btn btn-ghost btn-small danger" onClick={() => persist(removeApplication(list, item.id))}>删除</button>
                </div>
                {item.deadline && <p className="tracker-meta">截止：{item.deadline}</p>}
                {item.note && <p className="tracker-meta">备注：{item.note}</p>}
                {scoreFor === item.id && item.jdText && (
                  <pre className="tracker-jd">{item.jdText.slice(0, 2000)}</pre>
                )}
              </div>
            ))
          )}
        </div>
      ))}
    </div>
  );
}

function InterviewModule({ resume, initialJd }) {
  const [jd, setJd] = useState(initialJd || '');
  const [questions, setQuestions] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    setBusy(true); setError(''); setQuestions([]);
    try {
      const res = await generateInterviewQuestions(resume, jd, 5);
      if (!res.ok) { setError(res.error); return; }
      const parsed = Array.isArray(res.data) ? res.data : [];
      if (!parsed.length) { setError('未能生成题目，请补充简历内容后重试'); return; }
      setQuestions(parsed.filter((q) => q && q.question));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>模拟面试</h4>
        <p className="section-tip">基于简历与岗位生成 5 道题，含追问与回答要点。</p>
        <textarea className="career-textarea" rows={4} placeholder="粘贴岗位描述（JD）…" value={jd} onChange={(e) => setJd(e.target.value)} />
        <button type="button" className="btn btn-primary" onClick={generate} disabled={busy}>
          {busy ? '出题中…' : '生成面试题'}
        </button>
        {error && <p className="career-error">{error}</p>}
        <div className="interview-list">
          {questions.map((q, idx) => (
            <div className="interview-card" key={`${q.question}-${idx}`}>
              <button type="button" className="interview-q" onClick={() => setExpanded(expanded === idx ? null : idx)}>
                <span className="interview-index">{idx + 1}</span>
                <span>{q.question}</span>
                <span className="interview-cat">{q.category || '综合'}</span>
              </button>
              {expanded === idx && (
                <div className="interview-detail">
                  <p><strong>追问：</strong>{q.followup || '—'}</p>
                  <p><strong>回答要点：</strong>{q.point || '—'}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VersionsModule({ resume, activeId, onApply, initialJd }) {
  const [label, setLabel] = useState('');
  const [jd, setJd] = useState(initialJd || '');
  const [versions, setVersions] = useState(() => listVersions(window.localStorage, activeId));
  const [compare, setCompare] = useState([]);

  const save = () => {
    const score = jd.trim() ? matchScore({ resume, jdText: jd }) : null;
    const snapshot = saveVersion(window.localStorage, activeId, {
      resume, label: label.trim() || `版本 ${versions.length + 1}`, jdText: jd,
      matchScore: score?.total ? score.score : null,
    });
    if (snapshot) setVersions(listVersions(window.localStorage, activeId));
    setLabel('');
  };

  const toggleCompare = (id) => setCompare((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(-3));
  const table = buildComparisonTable(versions.filter((v) => compare.includes(v.id)));

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>保存当前版本</h4>
        <div className="field-grid">
          <input placeholder="版本名（如：运营岗版）" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input placeholder="岗位描述（可选，用于打分）" value={jd} onChange={(e) => setJd(e.target.value)} />
        </div>
        <button type="button" className="btn btn-primary btn-small" onClick={save}>保存版本快照</button>
      </div>
      <div className="career-subsection">
        <h4>已保存版本</h4>
        {versions.length === 0 ? <p className="section-empty">还没有保存版本</p> : versions.map((v) => (
          <div className="version-card" key={v.id}>
            <div className="version-head">
              <strong>{v.label}</strong>
              {v.matchScore != null && <em className="match-badge">匹配 {v.matchScore}</em>}
              <label className="version-check">
                <input type="checkbox" checked={compare.includes(v.id)} onChange={() => toggleCompare(v.id)} /> 对比
              </label>
            </div>
            <p className="tracker-meta">{new Date(v.createdAt).toLocaleString('zh-CN')}</p>
            <div className="version-actions">
              <button type="button" className="btn btn-ghost btn-small" onClick={() => onApply(v.data)}>应用到当前简历</button>
              <button type="button" className="btn btn-ghost btn-small danger" onClick={() => { removeVersion(window.localStorage, activeId, v.id); setVersions(listVersions(window.localStorage, activeId)); }}>删除</button>
            </div>
          </div>
        ))}
      </div>
      {table.length > 0 && (
        <div className="career-subsection">
          <h4>版本对比</h4>
          <table className="compare-table">
            <thead><tr><th>版本</th><th>匹配分</th><th>意向</th><th>技能</th><th>工作</th><th>项目</th></tr></thead>
            <tbody>
              {table.map((t) => (
                <tr key={t.id}>
                  <td>{t.label}</td><td>{t.matchScore ?? '—'}</td><td>{t.intention || '—'}</td>
                  <td>{t.skillCount}</td><td>{t.workCount}</td><td>{t.projectCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TranslateModule({ resume, onApply }) {
  const [target, setTarget] = useState('en');
  const [translated, setTranslated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const translate = async () => {
    setBusy(true); setError(''); setTranslated(null);
    try {
      const res = await generateTranslation(resume, target);
      if (!res.ok) { setError(res.error); return; }
      const normalized = normalizeAIResume(res.data);
      if (!normalized) { setError('翻译结果格式异常，请重试'); return; }
      setTranslated(normalized);
    } finally {
      setBusy(false);
    }
  };

  const summary = translated
    ? `${translated.basic?.name || '未命名'} · ${(translated.work || []).length} 段工作 · ${(translated.project || []).length} 段项目`
    : '';

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>中英文简历切换</h4>
        <p className="section-tip">用 AI 翻译全部文本字段，保留结构与日期数字。翻译后可应用到当前简历。</p>
        <div className="segmented">
          <button type="button" className={target === 'en' ? 'active' : ''} onClick={() => setTarget('en')}>转成英文</button>
          <button type="button" className={target === 'zh' ? 'active' : ''} onClick={() => setTarget('zh')}>转成中文</button>
        </div>
        <button type="button" className="btn btn-primary" onClick={translate} disabled={busy}>
          {busy ? '翻译中…' : '开始翻译'}
        </button>
        {error && <p className="career-error">{error}</p>}
        {translated && (
          <div className="generated-box">
            <div className="generated-toolbar"><span>译文预览：{summary}</span></div>
            <div className="version-actions">
              <button type="button" className="btn btn-primary btn-small" onClick={() => { onApply(translated); setTranslated(null); }}>应用到当前简历</button>
              <button type="button" className="btn btn-ghost btn-small" onClick={() => setTranslated(null)}>放弃</button>
            </div>
            <pre className="generated-text">{JSON.stringify(translated, null, 2)}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryModule({ resume, activeId, onApply }) {
  const [history, setHistory] = useState(() => listHistory(window.localStorage, activeId));
  const [preview, setPreview] = useState(null);

  const refresh = () => setHistory(listHistory(window.localStorage, activeId));

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>编辑历史</h4>
        <p className="section-tip">每次内容变化自动留一份快照，最多保留 30 条。切换简历后自动隔离。</p>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => { appendHistory(window.localStorage, activeId, resume); refresh(); }}>立即保存当前快照</button>
        {history.length === 0 ? <p className="section-empty">暂无历史记录</p> : history.map((h) => {
          const changes = diffResumes(h.data, resume);
          return (
            <div className="history-card" key={h.id}>
              <div className="history-head">
                <strong>{new Date(h.createdAt).toLocaleString('zh-CN')}</strong>
                <button type="button" className="btn btn-ghost btn-small" onClick={() => setPreview(preview === h.id ? null : h.id)}>
                  {preview === h.id ? '收起' : '查看差异'}
                </button>
              </div>
              {preview === h.id && (
                <div className="history-detail">
                  {changes.length === 0 ? <p className="section-empty">与当前版本无差异</p> : (
                    <ul>{changes.map((c, i) => <li key={i}>{c.section}：{c.text}</li>)}</ul>
                  )}
                  <button type="button" className="btn btn-primary btn-small" onClick={() => onApply(h.data)}>回滚到此版本</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ShareModule({ resume }) {
  const [base, setBase] = useState(() => window.location.href.split('#')[0]);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const stats = useMemo(() => shareUrlStats(base, resume), [base, resume]);
  const shareUrl = stats.url;

  useEffect(() => {
    let alive = true;
    buildQrSvg(shareUrl).then((svg) => { if (alive) setQr(svg); }).catch(() => { if (alive) setQr(''); });
    return () => { alive = false; };
  }, [shareUrl]);

  return (
    <div className="career-module">
      <div className="career-subsection">
        <h4>分享只读简历</h4>
        <p className="section-tip">生成一个只读链接：别人打开后看到简历预览，不能编辑。数据随链接传递，不上传服务器（头像不包含在内）。</p>
        <div className="career-inline-field">
          <label>站点地址</label>
          <input value={base} onChange={(e) => setBase(e.target.value)} placeholder="https://…" />
        </div>
        {stats.tooLong && <p className="career-error">链接过长（{stats.length} 字符），建议精简经历描述后再分享。</p>}
        <div className="share-box">
          <div className="share-qr" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="share-side">
            <textarea className="career-textarea" readOnly rows={4} value={shareUrl} />
            <button type="button" className="btn btn-primary btn-small" onClick={async () => setCopied(await copyText(shareUrl))}>
              {copied ? '已复制' : '复制分享链接'}
            </button>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => window.open(shareUrl, '_blank', 'noopener,noreferrer')}>预览只读页</button>
          </div>
        </div>
        <p className="section-tip">链接长度 {stats.length} 字符</p>
      </div>
    </div>
  );
}

export default function CareerSuite({ resume, activeId, onApply }) {
  const [module, setModule] = useState('health');
  const [incoming] = useState(() => readJdFromUrl(window.location.href));
  useEffect(() => { if (incoming) clearJdFromUrl(); }, [incoming]);
  const render = () => {
    switch (module) {
      case 'gap': return <GapModule resume={resume} initialJd={incoming?.jd} />;
      case 'writing': return <WritingModule resume={resume} initialJd={incoming?.jd} />;
      case 'tracker': return <TrackerModule resume={resume} activeId={activeId} initialJd={incoming?.jd} initialCompany={incoming?.company} initialPosition={incoming?.position} />;
      case 'interview': return <InterviewModule resume={resume} initialJd={incoming?.jd} />;
      case 'versions': return <VersionsModule resume={resume} activeId={activeId} onApply={onApply} initialJd={incoming?.jd} />;
      case 'translate': return <TranslateModule resume={resume} onApply={onApply} />;
      case 'history': return <HistoryModule resume={resume} activeId={activeId} onApply={onApply} />;
      case 'share': return <ShareModule resume={resume} />;
      default: return <HealthModule resume={resume} initialJd={incoming?.jd} />;
    }
  };
  return (
    <div className="career-suite">
      <div className="section-heading">
        <span className="section-icon">🧰</span>
        <h3>求职工具箱</h3>
      </div>
      <p className="section-tip">围绕这份简历的诊断、投递、面试与分享，一站式完成。</p>
      <ModuleTabs value={module} onChange={setModule} />
      {render()}
    </div>
  );
}
