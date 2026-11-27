import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { availableExercises, buildPlan, catalog, equipment, exerciseBySlug, levels, mediaUrl, regions, type Exercise } from './catalog';
import { finishPlan, history, plans, type Plan, type Session } from './database';
import { MuscleMap, muscleNames, type Muscle } from './MuscleMap';
import './style.css';

type Tab = '训练' | '动作库' | '教练' | '记录';
const tabs: Tab[] = ['训练', '动作库', '教练', '记录'];
const targets: Record<string, string> = { all: '混合训练', muscles: '目标肌群训练', ...regions };
const driveGear = Object.entries(equipment).filter(([key]) => key !== 'bodyweight');
const formatDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const videoSize = (catalog.reduce((total, item) => total + item.video.bytes, 0) / 1024 ** 2).toFixed(1);
const viewQuestions = ['解释这份计划的安排', '总结这次训练进度'];
const restLength = 60;
const steps = ['器械', '肌肉', '训练'];
const updateWorker = registerSW({
  onNeedRefresh() { window.dispatchEvent(new Event('app-update')); },
});

function App() {
  const [tab, setTab] = useState<Tab>('训练');
  const [plan, setPlan] = useState<Plan>();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState(0);
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [mobility, setMobility] = useState(false);
  const [gear, setGear] = useState<string[]>([]);
  const [count, setCount] = useState(4);
  const [advanced, setAdvanced] = useState(false);
  const [pain, setPain] = useState(false);
  const [restEnds, setRestEnds] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [query, setQuery] = useState('');
  const [filterRegion, setFilterRegion] = useState('all');
  const [filterGear, setFilterGear] = useState('all');
  const [detail, setDetail] = useState<Exercise>();
  const [online, setOnline] = useState(navigator.onLine);
  const [offlineStatus, setOfflineStatus] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [update, setUpdate] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState('');
  const [aiAnswer, setAiAnswer] = useState<{ plan: Plan; text: string }>();
  const [aiQuestion, setAiQuestion] = useState(viewQuestions[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const rest = Math.max(0, Math.ceil((restEnds - now) / 1000));
  const totalSets = plan?.lines.reduce((sum, line) => sum + line.sets, 0) ?? 0;
  const doneSets = plan?.lines.reduce((sum, line) => sum + line.completed, 0) ?? 0;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const aiOutput = aiAnswer?.plan === plan ? aiAnswer?.text : undefined;
  const nextLine = plan?.lines.find(line => line.completed < line.sets);
  const results = catalog.filter(item =>
    (filterRegion === 'all' || item.region === filterRegion)
    && (filterGear === 'all' || item.equipment.includes(filterGear))
    && `${item.title} ${item.name}`.toLocaleLowerCase().includes(normalizedQuery),
  );

  const available = availableExercises(gear, advanced);
  const target = mobility ? 'mobility' : muscles.length ? 'muscles' : 'all';
  const matches = available.filter(item => mobility ? item.region === 'mobility'
    : muscles.length ? muscles.some(muscle => muscle === item.primaryMuscle) : item.region !== 'mobility');
  const preview = !plan && step === 2
    ? buildPlan(matches, count, sessions[0]?.lines.map(line => line.slug)) : [];
  const unmatched = muscles.filter(muscle => !matches.some(item => item.primaryMuscle === muscle));
  const unrepresented = muscles.filter(muscle => !unmatched.includes(muscle)
    && !preview.some(line => exerciseBySlug.get(line.slug)?.primaryMuscle === muscle));

  useEffect(() => {
    Promise.all([plans.toArray(), history.orderBy('finishedAt').reverse().toArray()])
      .then(([saved, logged]) => { setPlan(saved[0]); setSessions(logged); })
      .catch(() => setNotice('无法读取本机训练数据。请检查浏览器的存储权限。'))
      .finally(() => setReady(true));
    const syncConnection = () => setOnline(navigator.onLine);
    const onUpdate = () => setUpdate(true);
    window.addEventListener('online', syncConnection);
    window.addEventListener('offline', syncConnection);
    window.addEventListener('app-update', onUpdate);
    return () => {
      window.removeEventListener('online', syncConnection);
      window.removeEventListener('offline', syncConnection);
      window.removeEventListener('app-update', onUpdate);
    };
  }, []);

  useEffect(() => {
    if (!restEnds || restEnds <= Date.now()) return;
    const interval = window.setInterval(() => {
      const timestamp = Date.now();
      setNow(timestamp);
      if (timestamp >= restEnds) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [restEnds]);

  useEffect(() => {
    if (detail && !dialog.current?.open) dialog.current?.showModal();
  }, [detail]);

  function navigate(next: Tab) {
    setTab(next);
    setNotice('');
    window.scrollTo(0, 0);
  }

  async function write(operation: () => Promise<void>) {
    setBusy(true);
    setNotice('');
    try {
      await operation();
    } catch {
      setNotice('保存失败。请检查浏览器的存储空间后重试。');
    } finally {
      setBusy(false);
    }
  }

  function goToStep(next: number) {
    setStep(next);
    setNotice('');
    window.scrollTo(0, 0);
  }

  function toggleMuscle(muscle: Muscle) {
    setMobility(false);
    setMuscles(current => current.includes(muscle)
      ? current.filter(item => item !== muscle) : [...current, muscle]);
  }

  async function generate() {
    if (pain || busy || !preview.length) return;
    const next = { id: crypto.randomUUID(), target, lines: preview };
    await write(async () => {
      await plans.put(next);
      setPlan(next);
      goToStep(0);
    });
  }

  async function addExercise(item: Exercise) {
    if (pain || busy) return;
    if (plan?.lines.some(line => line.slug === item.slug)) return;
    const line = { slug: item.slug, sets: item.region === 'mobility' ? 1 : 2, reps: item.region === 'mobility' ? '按动作示范练习' : '8–12 次', completed: 0 };
    const next = plan ? { ...plan, lines: [...plan.lines, line] } : { id: crypto.randomUUID(), target: 'custom', lines: [line] };
    await write(async () => {
      await plans.put(next);
      setPlan(next);
      dialog.current?.close();
      navigate('训练');
      setNotice(`已加入${item.title}。`);
    });
  }

  async function markSet(slug: string, completed: number) {
    if (!plan || pain || busy) return;
    const next = { ...plan, lines: plan.lines.map(line => line.slug === slug ? { ...line, completed } : line) };
    await write(async () => {
      await plans.put(next);
      setPlan(next);
    });
  }

  async function closePlan(keep: boolean) {
    if (!plan || busy) return;
    if (!keep && !window.confirm('清空本次训练？本次进度将被移除。')) return;
    await write(async () => {
      if (keep) {
        await finishPlan(plan);
        setSessions(await history.orderBy('finishedAt').reverse().toArray());
      } else {
        await plans.delete(plan.id);
      }
      setPlan(undefined);
      setRestEnds(0);
      if (keep) navigate('记录');
    });
  }

  async function storeVideos() {
    if (!online || downloading) return;
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
      setOfflineStatus('离线服务尚未就绪。请使用 HTTPS 或 localhost，重新打开页面后再试。');
      return;
    }
    setDownloading(true);
    setOfflineStatus('正在检查已保存的视频…');
    try {
      const scope = (await navigator.serviceWorker.ready).scope;
      const cache = await caches.open(`exercise-videos-v1:${scope}`);
      let saved = 0;
      const failed: string[] = [];
      for (let start = 0; start < catalog.length; start += 4) {
        await Promise.all(catalog.slice(start, start + 4).map(async item => {
          try {
            const url = mediaUrl(item.slug);
            if (!(await cache.match(url))) await cache.add(url);
            saved++;
          } catch {
            failed.push(item.slug);
          }
        }));
        setOfflineStatus(`已保存 ${saved} / ${catalog.length} 个视频`);
      }
      setOfflineStatus(failed.length ? `已保存 ${saved} 个，${failed.length} 个未完成。联网后可再次下载。` : `全部 ${saved} 个动作视频已保存到当前浏览器。`);
    } catch {
      setOfflineStatus('离线保存失败。请检查浏览器存储空间后重试。');
    } finally {
      setDownloading(false);
    }
  }

  async function askAI() {
    if (!plan || pain || aiBusy) return;
    if (!('gpu' in navigator)) {
      setAiStatus('当前浏览器未提供 WebGPU。下面的本地计划解读仍可用。');
      return;
    }
    setAiBusy(true);
    setAiAnswer(undefined);
    setAiStatus('正在启动模型…');
    try {
      const { explain } = await import('./coach');
      const summary = plan.lines.map(line => `${exerciseBySlug.get(line.slug)?.title} ${line.completed}/${line.sets} 组，每组 ${line.reps}`).join('；');
      const answer = await explain(summary, aiQuestion, progress => {
        setAiStatus(progress.progress < 1 ? `正在加载模型 ${Math.floor(progress.progress * 100)}%` : '正在解读计划…');
      });
      setAiAnswer({ plan, text: answer });
      setAiStatus('');
    } catch {
      setAiStatus('模型暂时无法运行。请检查网络、浏览器的 WebGPU 支持和可用内存。');
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <>
      <header className="top">
        <div className="top-inner">
          <button className="brand" onClick={() => navigate('训练')}><span className="brand-icon" aria-hidden="true">☷</span>练习册</button>
          <nav aria-label="主导航">
            {tabs.map(item => <button key={item} aria-current={tab === item ? 'page' : undefined} onClick={() => navigate(item)}>{item}</button>)}
          </nav>
          <span className="status"><span className={online ? 'dot' : 'dot off'} />{online ? '已联网' : '离线'}</span>
        </div>
      </header>

      <main>
        {update && <p className="notice">新版本已就绪 <button onClick={() => void updateWorker(true)}>更新页面</button></p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {tab === '训练' && (
          <>
            {plan && <section className="spread">
              <div className="intro">
                <p className="date">{new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())}</p>
                <h1>我的训练</h1>
                <p>按组记录进度。</p>
              </div>
              <div className="index">
                <span>本次完成</span>
                <strong>{doneSets}<small> / {totalSets} 组</small></strong>
                <progress aria-label="已完成组数" max={totalSets || 1} value={doneSets} />
              </div>
            </section>}
            <label className="pain-toggle"><input type="checkbox" checked={pain} onChange={event => { setPain(event.target.checked); setAiAnswer(undefined); }} />我现在有疼痛或不适</label>
            {pain && <p className="notice">已暂停训练建议和组数记录。如果腰痛伴随会阴麻木、大小便控制变化或双腿无力，请立即到急诊就医。<a href="https://www.nhs.uk/conditions/back-pain/">查看 NHS 腰痛指引</a></p>}
            {!ready ? <p>正在读取本机记录…</p> : plan ? (
              <section className="sheet">
                <div className="sheet-header"><div><h2>{targets[plan.target] ?? '自选训练'}</h2><p>{plan.lines.length} 个动作</p></div>
                  <button className="secondary" onClick={() => navigate('动作库')} disabled={pain}>加动作</button>
                </div>
                {plan.lines.map((line, index) => {
                  const item = exerciseBySlug.get(line.slug);
                  if (!item) return null;
                  return <article className="training-row" key={line.slug}>
                    <span className="number">{String(index + 1).padStart(2, '0')}</span>
                    <div className="row-info"><button className="text-btn" onClick={() => setDetail(item)}>{item.title}</button><span>{line.reps}</span></div>
                    <div className="set-buttons" aria-label={`${item.title}组数`}>
                      {Array.from({ length: line.sets }, (_, i) => <button key={i} disabled={pain || busy} aria-pressed={line.completed > i}
                        aria-label={`${item.title}第 ${i + 1} 组`} onClick={() => void markSet(line.slug, line.completed === i + 1 ? i : i + 1)}>{line.completed > i ? '✓' : i + 1}</button>)}
                    </div>
                  </article>;
                })}
                <div className="sheet-footer">
                  <button className="secondary" onClick={() => void closePlan(false)} disabled={busy}>清空</button>
                  <button className="secondary" onClick={() => { const stamp = Date.now(); setNow(stamp); setRestEnds(stamp + restLength * 1000); }}>{rest ? `休息 ${rest} 秒` : '休息计时 60 秒'}</button>
                  <button className="primary" onClick={() => void closePlan(true)} disabled={!doneSets || busy}>保存训练</button>
                </div>
              </section>
            ) : (
              <section className="builder">
                <ol className="builder-steps" aria-label="安排训练的步骤">
                  {steps.map((label, index) => (
                    <li key={label} data-done={index < step}>
                      <button type="button" aria-current={index === step ? 'step' : undefined}
                        onClick={() => goToStep(index)} disabled={index >= step}>
                        <span>{index < step ? '✓' : String(index + 1).padStart(2, '0')}</span>{label}
                      </button>
                    </li>
                  ))}
                </ol>
                {step === 0 && <div className="builder-body">
                  <h1>选择器械</h1>
                  <p className="builder-note">自重动作已包含。选出你手边有的器械。</p>
                  <fieldset><legend>手边的器械</legend>
                    <div className="gear-grid">
                      {driveGear.map(([id, label]) => <label className="chip" key={id}>
                        <input type="checkbox" checked={gear.includes(id)}
                          onChange={event => setGear(event.target.checked ? [...gear, id] : gear.filter(entry => entry !== id))} />
                        <span>{label}</span>
                      </label>)}
                    </div>
                  </fieldset>
                  <label className="check"><input type="checkbox" checked={advanced}
                    onChange={event => setAdvanced(event.target.checked)} />包含进阶和高级动作</label>
                </div>}
                {step === 1 && <div className="builder-body">
                  <h1>选择肌肉</h1>
                  <p className="builder-note">点击肌肉图选择部位，可以多选。</p>
                  <div className="muscle-layout">
                    <MuscleMap selected={muscles} onToggle={toggleMuscle} />
                    <div className="muscle-options">
                      <h2>肌群 <span>{muscles.length ? `已选 ${muscles.length}` : '可多选'}</span></h2>
                      <div className="muscle-chips" aria-label="肌群列表">
                        {(Object.keys(muscleNames) as Muscle[]).map(muscle => (
                          <button key={muscle} type="button" aria-pressed={muscles.includes(muscle)}
                            onClick={() => toggleMuscle(muscle)}>{muscleNames[muscle]}</button>
                        ))}
                      </div>
                      <div className="muscle-tools">
                        <button type="button" className="secondary" aria-pressed={mobility}
                          onClick={() => { setMuscles([]); setMobility(!mobility); }}>活动度训练</button>
                        {(muscles.length > 0 || mobility) && <button type="button" className="secondary"
                          onClick={() => { setMuscles([]); setMobility(false); }}>清除选择</button>}
                      </div>
                      <p className="match-summary" role="status">{matches.length} 个匹配动作{!muscles.length && !mobility ? ' · 混合训练' : ''}</p>
                      {unmatched.length > 0 && <p className="match-summary">当前器械与难度下无匹配：{unmatched.map(muscle => muscleNames[muscle]).join('、')}</p>}
                    </div>
                  </div>
                </div>}
                {step === 2 && <div className="builder-body">
                  <h1>预览训练</h1>
                  <p className="builder-note">{mobility ? '活动度训练' : muscles.length ? muscles.map(muscle => muscleNames[muscle]).join('、') : '混合训练'}</p>
                  <label className="count-control">动作数量
                    <select value={count} onChange={event => setCount(Number(event.target.value))}>
                      {[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} 个</option>)}
                    </select>
                  </label>
                  {preview.length ? <ul className="plan-preview">{preview.map(line => (
                    <li key={line.slug}><strong>{exerciseBySlug.get(line.slug)?.title}</strong><span>{line.sets} 组 · {line.reps}</span></li>
                  ))}</ul> : <p className="match-summary">没有符合条件的动作。返回调整器械或肌群。</p>}
                  {preview.length > 0 && preview.length < count && <p className="match-summary">按当前条件，本次可安排 {preview.length} 个动作。</p>}
                  {unmatched.length > 0 && <p className="match-summary">无匹配动作：{unmatched.map(muscle => muscleNames[muscle]).join('、')}</p>}
                  {unrepresented.length > 0 && <p className="match-summary">本次预览未覆盖：{unrepresented.map(muscle => muscleNames[muscle]).join('、')}</p>}
                </div>}
                <div className="builder-actions">
                  {step ? <button className="secondary" onClick={() => goToStep(step - 1)}>上一步</button>
                    : <button className="secondary" onClick={() => navigate('动作库')}>自己选动作</button>}
                  {step < 2 ? <button className="primary" onClick={() => goToStep(step + 1)}>
                    {step === 0 ? '选择肌肉' : '预览训练'}</button>
                    : <button className="primary" onClick={() => void generate()} disabled={pain || busy || !preview.length}>开始训练</button>}
                </div>
              </section>
            )}
          </>
        )}

        {tab === '动作库' && (
          <>
            <h1>动作库</h1>
            <p className="lead">搜索动作，查看视频和动作要点。</p>
            <div className="filters">
              <input type="search" aria-label="搜索动作" placeholder="搜索动作名称" value={query} onChange={event => setQuery(event.target.value)} />
              <select aria-label="筛选部位" value={filterRegion} onChange={event => setFilterRegion(event.target.value)}><option value="all">全部部位</option>{Object.entries(regions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
              <select aria-label="筛选器械" value={filterGear} onChange={event => setFilterGear(event.target.value)}><option value="all">全部器械</option>{Object.entries(equipment).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
            </div>
            <div className="catalog-bar"><span>{results.length} 个动作</span><button className="secondary" disabled={!online || downloading} onClick={() => void storeVideos()}>{downloading ? '正在保存…' : `下载离线视频 · ${videoSize} MB`}</button></div>
            {offlineStatus && <p className="notice" role="status">{offlineStatus}</p>}
            {results.length ? <ul className="results">{results.map(item => <li key={item.slug}>
              <button onClick={() => setDetail(item)}>
                <span className="play-icon" aria-hidden="true">▶</span>
                <span><strong>{item.title}</strong><small>{item.equipment.map(tool => equipment[tool] ?? tool).join('、')} · {levels[item.level]}</small></span>
                <span className="region">{regions[item.region]}</span>
              </button>
            </li>)}</ul> : <p>没有匹配的动作。</p>}
          </>
        )}

        {tab === '教练' && (
          <>
            <h1>个人教练</h1>
            <p className="lead">查看这次练什么、还剩多少组。</p>
            <label className="pain-toggle"><input type="checkbox" checked={pain} onChange={event => { setPain(event.target.checked); setAiAnswer(undefined); }} />我现在有疼痛或不适</label>
            <section className="sheet">
              <div className="sheet-header"><h2>计划解读</h2></div>
              <div className="form-body">
                {pain ? <p>身体不适时已暂停训练建议。</p> : plan ? <p>{plan.lines.length} 个动作，共 {totalSets} 组。已完成 {doneSets} 组，还剩 {totalSets - doneSets} 组。{nextLine ? `下一个待完成动作是${exerciseBySlug.get(nextLine.slug)?.title}。` : '本次计划已完成。'}</p> : <p>先在训练页生成计划或添加动作。</p>}
              </div>
            </section>
            <section className="sheet coach">
              <div className="sheet-header"><div><h2>浏览器 AI 教练</h2><p>首次运行需联网下载模型并支持 WebGPU。训练计划在当前设备处理。</p></div></div>
              <div className="form-body">
                <label>选择问题<select value={aiQuestion} onChange={event => { setAiQuestion(event.target.value); setAiAnswer(undefined); setAiStatus(''); }} disabled={aiBusy}>
                  {viewQuestions.map(question => <option key={question}>{question}</option>)}
                </select></label>
                {!pain && aiStatus && <p role="status">{aiStatus}</p>}
                {aiOutput && !pain && <p className="ai-output" role="status">{aiOutput}</p>}
              </div>
              <div className="sheet-footer"><button className="primary" disabled={!plan || pain || aiBusy} onClick={() => void askAI()}>{aiBusy ? '正在处理…' : '让 AI 解读'}</button></div>
            </section>
          </>
        )}

        {tab === '记录' && (
          <>
            <h1>训练记录</h1>
            <p className="lead">完成的训练保存在这台设备。</p>
            <div className="record-summary">
              <div><span>训练次数</span><strong>{sessions.length}</strong></div>
              <div><span>累计完成组</span><strong>{sessions.reduce((sum, session) => sum + session.lines.reduce((subtotal, line) => subtotal + line.completed, 0), 0)}</strong></div>
            </div>
            {sessions.length ? <div className="records">{sessions.map(session => <details key={session.id}>
              <summary><strong>{targets[session.target] ?? '自选训练'}</strong><time dateTime={new Date(session.finishedAt).toISOString()}>{formatDate.format(session.finishedAt)}</time></summary>
              <ul>{session.lines.map(line => <li key={line.slug}>{exerciseBySlug.get(line.slug)?.title ?? line.slug}<span>{line.completed}/{line.sets} 组</span></li>)}</ul>
            </details>)}</div> : <p>保存第一次训练后，这里会显示完成情况。</p>}
          </>
        )}
      </main>

      <dialog ref={dialog} onClose={() => setDetail(undefined)}>
        {detail && <>
          <div className="dialog-header"><div><p>{regions[detail.region]} · {levels[detail.level]}</p><h2>{detail.title}</h2></div>
            <button className="secondary" aria-label="关闭动作详情" autoFocus onClick={() => dialog.current?.close()}>关闭</button></div>
          <video key={detail.slug} controls playsInline loop muted preload="metadata" src={mediaUrl(detail.slug)} onError={() => setNotice('视频暂时无法播放。离线前请先下载动作视频。')} />
          <div className="dialog-body">
            <p>{detail.equipment.map(tool => equipment[tool] ?? tool).join('、')}</p>
            <h3>动作要点（英文原版）</h3><ul>{detail.cues.map(cue => <li key={cue}>{cue}</li>)}</ul>
            {notice && <p role="status">{notice}</p>}
            <button className="primary" disabled={!ready || busy || pain || plan?.lines.some(line => line.slug === detail.slug)} onClick={() => void addExercise(detail)}>
              {plan?.lines.some(line => line.slug === detail.slug) ? '已在本次训练' : '加入本次训练'}
            </button>
          </div>
        </>}
      </dialog>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
