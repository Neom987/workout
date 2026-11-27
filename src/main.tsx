import { StrictMode, useEffect, useRef, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { buildPlan, catalog, equipment, exerciseBySlug, levels, mediaUrl, regions, type Exercise } from './catalog';
import { finishPlan, history, plans, type Plan, type Session } from './database';
import './style.css';

type Tab = '训练' | '动作库' | '教练' | '记录';
const tabs: Tab[] = ['训练', '动作库', '教练', '记录'];
const targets: Record<string, string> = { all: '混合训练', ...regions };
const driveGear = Object.entries(equipment).filter(([key]) => key !== 'bodyweight');
const formatDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const videoSize = (catalog.reduce((total, item) => total + item.video.bytes, 0) / 1024 ** 2).toFixed(1);
const viewQuestions = ['解释这份计划的安排', '总结这次训练进度'];
const restLength = 60;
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
  const [target, setTarget] = useState('all');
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

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (pain || busy) return;
    const lines = buildPlan(target, gear, count, advanced, sessions[0]?.lines.map(line => line.slug));
    if (!lines.length) {
      setNotice('当前部位和器械组合没有匹配动作。可以修改筛选条件或在动作库里自选。');
      return;
    }
    const next = { id: crypto.randomUUID(), target, lines };
    await write(async () => {
      await plans.put(next);
      setPlan(next);
      if (lines.length < count) setNotice(`当前条件匹配到 ${lines.length} 个动作。`);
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
            <section className="spread">
              <div className="intro">
                <p className="date">{new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())}</p>
                <h1>我的训练</h1>
                <p>{plan ? '按组完成，做一组就勾一组。' : '选好部位和手边的器械，排一份训练。'}</p>
              </div>
              <div className="index">
                <span>本次完成</span>
                <strong>{doneSets}<small> / {totalSets} 组</small></strong>
                <progress aria-label="已完成组数" max={totalSets || 1} value={doneSets} />
              </div>
            </section>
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
              <form className="sheet" onSubmit={generate}>
                <div className="sheet-header"><div><h2>安排本次训练</h2><p>默认包含自重动作。</p></div></div>
                <div className="form-body">
                  <div className="two">
                    <label>训练部位<select value={target} onChange={event => setTarget(event.target.value)}>{Object.entries(targets).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
                    <label>动作数量<select value={count} onChange={event => setCount(Number(event.target.value))}>{[2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n} 个</option>)}</select></label>
                  </div>
                  <fieldset><legend>手边的器械</legend>
                    <div className="chips">
                      {driveGear.map(([id, label]) => <label className="chip" key={id}><input type="checkbox" checked={gear.includes(id)} onChange={event => setGear(event.target.checked ? [...gear, id] : gear.filter(entry => entry !== id))} /><span>{label}</span></label>)}
                    </div>
                  </fieldset>
                  <label className="check"><input type="checkbox" checked={advanced} onChange={event => setAdvanced(event.target.checked)} />包含进阶和高级动作</label>
                </div>
                <div className="sheet-footer">
                  <button className="secondary" type="button" onClick={() => navigate('动作库')}>自己选动作</button>
                  <button className="primary" disabled={pain || busy}>生成训练</button>
                </div>
              </form>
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
