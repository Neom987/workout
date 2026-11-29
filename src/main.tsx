import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { availableExercises, buildPlan, catalog as builtInCatalog, equipment, equipmentName, exerciseMatches, exerciseMuscles, levels, mediaUrl, regions, type Exercise } from './catalog';
import { favorites, finishPlan, history, importedExercises, plans, saveImportedExercises, type Line, type Plan, type Session } from './database';
import { MuscleMap, muscleNames, type Muscle } from './MuscleMap';
import { EquipmentCards, muscleLabel, newLine, PlanEditor, StepperHeader } from './PlanEditor';
import { setEntries, WorkoutSession } from './WorkoutSession';
import { cycles, profiles, saveCycle, exportBackup, type CyclePlan, type Profile } from './database';
import { CyclePlanner, ProfileEditor, dateKey, taskFor, freshLines } from './CyclePlanner';
import { suggest, applySuggestion, undoSuggestion, cycleSuggestions, type Suggestion } from './trainingDecision';
import './style.css';
import './v22.css';
import './calendar.css';
import './interaction.css';
import {typeLabel,mechanicsLabel} from './locale/zh';
import {TrainingCalendar,Icon} from './TrainingCalendar';
import {ExerciseImage} from './ExerciseImage';
import {unifyCatalog,normalizeExercise} from './exerciseMedia';
import {exerciseCatalog,persistUnifiedCatalog} from './database';
import { PoseLab } from './PoseLab';
import { AutoPlanForm } from './AutoPlanForm';
import { starterExercises, movementPattern, patternNames, recommendationPool, scoreExercise } from './autoPlan';
import { regradeLegacyExercise } from './importWorkoutCool';

type Tab = '训练' | '计划' | '动作库' | '我的';
const tabs: Tab[] = ['训练', '计划', '动作库', '我的'];
const targets: Record<string, string> = { custom:'自选训练', all: '混合训练', muscles: '目标肌群训练', ...regions };
const formatDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const videoSize = (builtInCatalog.reduce((total, item) => total + item.video.bytes, 0) / 1024 ** 2).toFixed(1);
const viewQuestions = ['解释这份计划的安排', '总结这次训练进度'];
const restLength = 60;
const updateWorker = registerSW({
  onNeedRefresh() { window.dispatchEvent(new Event('app-update')); },
});

function App() {
  const [tab, setTab] = useState<Tab>('训练');
  const [plan, setPlan] = useState<Plan>();
  const [cyclePlans,setCyclePlans] = useState<CyclePlan[]>([]);
  const [profile,setProfile] = useState<Profile>();
  const [day,setDay] = useState(dateKey());
  const [builderOpen,setBuilderOpen] = useState(false);
  const [autoOpen,setAutoOpen] = useState(false);
  const [bundled,setBundled] = useState<Exercise[]>([]);
  const [catalogStatus,setCatalogStatus] = useState('正在加载动作目录…');
  const [libraryMuscles,setLibraryMuscles] = useState<Muscle[]>([]);
  const [coachOpen,setCoachOpen] = useState(false);
  const [poseOpen,setPoseOpen] = useState(false);
  const activeCycle=cyclePlans.find(p=>p.active);
  const dailyTask=taskFor(activeCycle,day);
  
  const [sessions, setSessions] = useState<Session[]>([]);
  const longSuggestions=activeCycle?cycleSuggestions(activeCycle,sessions):[];
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const writing=useRef(false);
  const [notice, setNotice] = useState('');
  const [step, setStep] = useState(0);
  const [muscles, setMuscles] = useState<Muscle[]>([]);
  const [mobility, setMobility] = useState(false);
  const [gear, setGear] = useState<string[]>(['bodyweight']);
  const [draft, setDraft] = useState<Line[]>([]);
  const [draftKey, setDraftKey] = useState('');
  const [advanced, setAdvanced] = useState(false);
  const [pain, setPain] = useState(false);
  const recommendations=plan&&!pain?suggest(plan,'session'):[];
  const [restEnds, setRestEnds] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [query, setQuery] = useState('');
  const [imported, setImported] = useState<Exercise[]>([]);
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [resultLimit, setResultLimit] = useState(48);
  const [favoriteSlugs, setFavoriteSlugs] = useState<string[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [filterRegion, setFilterRegion] = useState('all');
  const [filterGear, setFilterGear] = useState('all');
  const [filterLevel, setFilterLevel] = useState('all');
  const [filterReviewed, setFilterReviewed] = useState(false);
  const [filterPattern,setFilterPattern]=useState('all');
  const [filterMedia,setFilterMedia]=useState('all');
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [librarySelection,setLibrarySelection]=useState<string[]>([]);
  const [libraryPicking,setLibraryPicking]=useState(false);
  const [historyLimit,setHistoryLimit]=useState(15);
  const [storageError,setStorageError]=useState(false);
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
  const elapsed = Math.max(0, Math.floor((now - (plan?.startedAt ?? now)) / 1000));
  const duration = [Math.floor(elapsed / 60), elapsed % 60].map(value => String(value).padStart(2, '0')).join(':');
  const volume = plan?.lines.reduce((total, line) => total + setEntries(line)
    .reduce((subtotal, entry) => subtotal + (entry.done ? (entry.reps ?? 0) * (entry.weight ?? 0) : 0), 0), 0) ?? 0;
  const totalSets = plan?.lines.reduce((sum, line) => sum + line.sets, 0) ?? 0;
  const doneSets = plan?.lines.reduce((sum, line) => sum + line.completed, 0) ?? 0;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const aiOutput = aiAnswer?.plan === plan ? aiAnswer?.text : undefined;
  const nextLine = plan?.lines.find(line => setEntries(line).some(e=>!e.done&&!e.skipped));
  const catalog = useMemo<Exercise[]>(()=>unifyCatalog(builtInCatalog,starterExercises,imported.map(regradeLegacyExercise),bundled),[bundled,imported]);
  const coverage=useMemo(()=>catalog.filter(e=>e.reference).length,[catalog]);
  const levelCounts=useMemo(()=>Object.fromEntries(Object.keys(levels).map(level=>[level,catalog.filter(e=>e.level===level).length])),[catalog]);
  const exerciseBySlug = useMemo(() => new Map(catalog.map(item => [item.slug, item])), [catalog]);
  const extraGear = useMemo(() => [...new Set(catalog.flatMap(item => item.equipment))].filter(id => !Object.hasOwn(equipment, id)), [catalog]);
  const availableGear = [...Object.keys(equipment), ...extraGear];
  const results = catalog.filter(item =>
    (filterRegion === 'all' || item.region === filterRegion)
    && (filterGear === 'all' || item.equipment.includes(filterGear))
    && (filterLevel==='all'||item.level===filterLevel)
    && (filterPattern==='all'||movementPattern(item)===filterPattern)
    && (filterMedia==='all'||(filterMedia==='missing'?!item.reference:item.reference?.kind===filterMedia))
    && (!filterReviewed || (item.autoEligible!==false && ['beginner','intermediate'].includes(item.level)))
    && (!onlyFavorites || favoriteSlugs.includes(item.slug))
    && exerciseMatches(item, normalizedQuery)
    && (!libraryMuscles.length || exerciseMuscles(item).some(id=>libraryMuscles.some(m=>muscleNames[m]===muscleLabel(id)))),
  );

  const available = availableExercises(catalog, gear, advanced);
  const target = mobility ? 'mobility' : 'muscles';
  const matches = available.filter(item => mobility ? item.region === 'mobility'
    : muscles.some(muscle => exerciseMuscles(item).some(id => muscleNames[muscle] === muscleLabel(id))) && item.region !== 'mobility');
  const unmatched = muscles.filter(muscle => !matches.some(item => exerciseMuscles(item).some(id => muscleNames[muscle] === muscleLabel(id))));
  const selectionKey = JSON.stringify([[...gear].sort(), [...muscles].sort(), mobility, advanced, available.map(e=>e.slug)]);

  useEffect(() => {
    Promise.all([plans.toArray(), history.orderBy('finishedAt').reverse().toArray(), favorites.toCollection().primaryKeys(), importedExercises.toArray(), cycles.toArray(), profiles.get('local'), exerciseCatalog.toArray()])
      .then(([saved, logged, starred, library, cycleList, person, cached]) => { if(cached.length)setBundled(current=>current.length?current:cached); setPlan(saved[0]); setRestEnds(saved[0]?.restEnds??0); setPain(saved[0]?.pain??false); setSessions(logged); setFavoriteSlugs(starred); setImported(library); setCyclePlans(cycleList); setProfile(person); })
      .then(()=>setReady(true))
      .catch(() => {setStorageError(true);setNotice('无法读取本机训练数据。请检查浏览器的存储权限。');});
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
    const controller=new AbortController();
    async function load(){
      try{
        const response=await fetch(new URL('./workout-cool/catalog.json',document.baseURI),{signal:controller.signal});
        if(!response.ok)throw Error('目录未发布');
        const payload=await response.json() as {schemaVersion:number;entries:Exercise[]};
        const entries=payload.entries;
        if(payload.schemaVersion!==1||!Array.isArray(entries)||entries.length<1112||new Set(entries.map(e=>e.slug)).size!==entries.length||entries.some(e=>!e.reference?.url||!e.reference.sourceUrl))throw Error('目录校验失败');
        if(!controller.signal.aborted){setBundled(entries);setCatalogStatus('Workout.cool · '+entries.filter(e=>e.slug.startsWith('workout-cool:')).length+' 个动作已自动加载');}
      }catch{if(!controller.signal.aborted)setCatalogStatus('完整目录暂不可用，保留内置与本机动作。联网刷新后重试。');}
    }
    void load();return()=>controller.abort();
  }, []);
  useEffect(()=>{
    if(ready&&!storageError)void persistUnifiedCatalog(catalog).catch(()=>setNotice('动作库缓存保存失败，仍可使用当前目录。'));
  },[ready,storageError,catalog]);
  useEffect(() => {
    if (!plan?.startedAt && (!restEnds || restEnds <= Date.now())) return;
    const interval = window.setInterval(() => {
      const timestamp = Date.now();
      setNow(timestamp);
      if (!plan?.startedAt && timestamp >= restEnds) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [restEnds, plan?.startedAt]);

  useEffect(() => {
    if (detail && !dialog.current?.open) dialog.current?.showModal();
  }, [detail]);

  function navigate(next: Tab) {
    if(next!=='动作库'){setLibraryPicking(false);setLibrarySelection([]);}
    setAutoOpen(false);
    setPoseOpen(false);
    setBuilderOpen(false);
    setTab(next);
    setNotice('');
    window.scrollTo(0, 0);
  }

  async function write(operation: () => Promise<void>) {
    if(writing.current||!ready||storageError)return;
    writing.current=true;
    setBusy(true);
    setNotice('');
    try {
      await operation();
    } catch {
      setNotice('保存失败。请检查浏览器的存储空间后重试。');
    } finally {
      writing.current=false;
      setBusy(false);
    }
  }

  function goToStep(next: number) {
    if (next === 2 && draftKey !== selectionKey) {
      const included = new Set<string>();
      const recent = sessions[0]?.lines.map(line => line.slug);
      const safe=profile?.restrictions.trim()?[]:recommendationPool(matches,{id:'local',goal:profile?.goal??'保持健康',experience:advanced?'有训练经验':'初学',gear:gear.join(','),restrictions:'',minutes:30,frequency:3},sessions);
      const pool=mobility?matches.filter(e=>e.autoEligible!==false):safe;
      const candidates=buildPlan([...pool].sort((a,b)=>scoreExercise(b,profile??{id:'local',goal:'保持健康',experience:'初学',gear:gear.join(','),restrictions:'',minutes:30,frequency:3},sessions,new Map())-scoreExercise(a,profile??{id:'local',goal:'保持健康',experience:'初学',gear:gear.join(','),restrictions:'',minutes:30,frequency:3},sessions,new Map())),pool.length,recent);
      setDraft(candidates.filter(item => {
        const group = muscleLabel(item.primaryMuscle);
        if (included.has(group)) return false;
        included.add(group);
        return true;
      }).slice(0,6).map(newLine));
      setDraftKey(selectionKey);
    }
    setStep(next);
    setNotice('');
    window.scrollTo(0, 0);
  }

  function toggleMuscle(muscle: Muscle) {
    setMobility(false);
    setMuscles(current => current.includes(muscle)
      ? current.filter(item => item !== muscle) : [...current, muscle]);
  }

  async function generate(source?: Session, scheduled=false) {
    const lines = freshLines(scheduled ? dailyTask?.lines??[] : source ? source.lines : draft);
    if (!ready||storageError||plan || pain || busy || !lines.length) return;
    if(scheduled&&day>dateKey()){setNotice('尚未到计划训练日期。');return;}
    if(lines.some(l=>!exerciseBySlug.has(l.slug))){setNotice('计划引用的动作未加载，请联网恢复动作库后重试。');return;}
    if(scheduled&&sessions.some(s=>s.cycleId===activeCycle?.id&&s.dayKey===day)&&!confirm('该日期已有训练记录，确定再次训练？'))return;
    const next: Plan = { id: crypto.randomUUID(), target: scheduled ? dailyTask?.title??'今日训练' : source?.target ?? target, lines, originalLines: structuredClone(lines), startedAt: Date.now(), ...(scheduled&&activeCycle ? {cycleId:activeCycle.id,cycleVersion:activeCycle.version,dayKey:day}: {}) };
    await write(async () => {
      await plans.put(next);
      setPlan(next);
      setDraftKey('');
      setBuilderOpen(false);
      goToStep(0);
      navigate('训练');
    });
  }

  async function saveCyclePlan(input:CyclePlan, person?:Profile) {
    if(writing.current||!ready||storageError)return false;
    writing.current=true;setBusy(true);
    try { await saveCycle(input,person); if(person)setProfile(person); setCyclePlans(await cycles.toArray()); setNotice('计划已保存。'); return true; }
    catch {setNotice('计划保存失败。');return false;}
    finally{writing.current=false;setBusy(false);}
  }
  async function saveProfile(input:Profile) {
    await write(async()=>{await profiles.put(input);setProfile(input);setNotice('档案已保存。');});
  }
  function downloadFile(name:string,content:string,mime:string) {
    const url=URL.createObjectURL(new Blob([content],{type:mime}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function backup() {
    try { downloadFile('workout-backup.json',JSON.stringify(await exportBackup(),null,2),'application/json'); }
    catch {setNotice('备份失败。');}
  }
  async function importCatalog(file: File) {
    setImporting(true);
    setImportStatus('');
    try {
      const { importWorkoutCool } = await import('./importWorkoutCool');
      const entries = importWorkoutCool(await file.text());
      setImported(await saveImportedExercises(entries.map(normalizeExercise)));
      setDraftKey('');
      setResultLimit(48);
      setImportStatus(`已导入 ${entries.length} 个动作。动作数据保存在当前浏览器。`);
    } catch (error) {
      setImportStatus(error instanceof Error ? error.message : '导入失败，请检查文件和浏览器存储权限。');
    } finally {
      setImporting(false);
    }
  }

  async function toggleFavorite(slug: string) {
    if (busy) return;
    await write(async () => {
      if (favoriteSlugs.includes(slug)) {
        await favorites.delete(slug);
        setFavoriteSlugs(current => current.filter(item => item !== slug));
      } else {
        await favorites.put({ slug });
        setFavoriteSlugs(current => [...current, slug]);
      }
    });
  }

  async function addSelectedExercises(){
    if(!ready||storageError||pain||busy)return;
    const items=librarySelection.map(slug=>exerciseBySlug.get(slug)).filter((e):e is Exercise=>!!e&&!plan?.lines.some(l=>l.slug===e.slug));
    if(!items.length)return;
    if(items.some(e=>e.autoEligible===false||e.level==='advanced'||e.level==='unspecified')&&!confirm('部分动作需要自行评估适用性。确认加入训练？'))return;
    const prepared=freshLines(items.map(newLine));
    const next:Plan=plan?{...plan,lines:[...plan.lines,...prepared]}:{id:crypto.randomUUID(),target:'custom',lines:prepared,originalLines:structuredClone(prepared),startedAt:Date.now()};
    await write(async()=>{await plans.put(next);setPlan(next);navigate('训练');setNotice('已添加 '+items.length+' 个动作。');});
  }
  async function addExercise(item: Exercise) {
    if (!ready||storageError||pain || busy) return;
    if(item.autoEligible===false&&!confirm('此动作尚未通过推荐审核。确认自行评估后加入训练？'))return;
    if (plan?.lines.some(line => line.slug === item.slug)) return;
    const line = newLine(item);
    const prepared=freshLines([line])[0];
    const next:Plan = plan ? { ...plan, lines: [...plan.lines, prepared] } : { id: crypto.randomUUID(), target: 'custom', lines: [prepared], originalLines:structuredClone([prepared]), startedAt: Date.now() };
    await write(async () => {
      await plans.put(next);
      setPlan(next);
      dialog.current?.close();
      navigate('训练');
      setNotice(`已加入${item.title}。`);
    });
  }

  async function updateLine(updated: Line) {
    if (!plan || pain || busy) return;
    const prior=plan.lines.find(line=>line.slug===updated.slug);
    const deadline=updated.completed>(prior?.completed??0)?Date.now()+restLength*1000:restEnds;
    const painful=updated.entries?.some(e=>e.feedback==='pain')??false;
    if(painful){setPain(true);setAiAnswer(undefined);}
    const next = { ...plan, pain:plan.pain||painful, restEnds:deadline, lines: plan.lines.map(line => line.slug === updated.slug ? updated : line) };
    await write(async () => {
      await plans.put(next);
      setPlan(next); setRestEnds(deadline); if(painful)setPain(true);
    });
  }

  async function markPain(value:boolean) {
    if(busy)return;
    if(!plan){setPain(value);return;}
    if(!value && plan.lines.some(l=>l.entries?.some(e=>e.feedback==='pain'))){setNotice('本次已记录疼痛，请保存结束训练，不继续相关动作。');return;}
    await write(async()=>{const next={...plan,pain:value};await plans.put(next);setPlan(next);setPain(value);setAiAnswer(undefined);});
  }
  async function decide(s:Suggestion,accept:boolean) {
    if(!plan||busy||pain)return;
    const next=applySuggestion(plan,s,accept);if(next===plan)return;
    await write(async()=>{await plans.put(next);setPlan(next);});
  }
  async function undo(id:string) {
    if(!plan||busy||pain)return;const next=undoSuggestion(plan,id);if(next===plan)return;
    await write(async()=>{await plans.put(next);setPlan(next);});
  }
  async function setRest(seconds:number) {
    if(!plan||busy)return;
    const stamp=Date.now(),deadline=seconds>0?stamp+seconds*1000:0;
    await write(async()=>{const next={...plan,restEnds:deadline};await plans.put(next);setPlan(next);setNow(stamp);setRestEnds(deadline);});
  }

  async function closePlan(keep: boolean) {
    if (!plan || busy) return;
    if (!keep && !window.confirm('清空本次训练？本次进度将被移除。')) return;
    if(keep&&!pain&&nextLine&&!confirm('仍有未完成训练组，确定提前结束并保存实际记录？'))return;
    await write(async () => {
      if (keep) {
        await finishPlan(plan);
        setSessions(await history.orderBy('finishedAt').reverse().toArray());
      } else {
        await plans.delete(plan.id);
      }
      setPlan(undefined);
      setPoseOpen(false);
      setRestEnds(0);
      setPain(false); if (keep) navigate('我的');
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
      for (let start = 0; start < builtInCatalog.length; start += 4) {
        await Promise.all(builtInCatalog.slice(start, start + 4).map(async item => {
          try {
            const url = mediaUrl(item.slug);
            if (!(await cache.match(url))) await cache.add(url);
            saved++;
          } catch {
            failed.push(item.slug);
          }
        }));
        setOfflineStatus(`已保存 ${saved} / ${builtInCatalog.length} 个视频`);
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
      <header className="top" data-session={Boolean(plan && tab==='训练')}>
        <div className="top-inner">
          <button className="brand" onClick={() => navigate('训练')}><span className="brand-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23"><path d="M3 18 9 6h5l-6 12zm8 0 6-12h4l-6 12z" fill="currentColor"/></svg></span><span>动序<small>训练日志</small></span></button>
          <nav aria-label="主导航" hidden={Boolean(plan && tab==='训练')}>
            {tabs.map((item,i) => <button key={item} aria-current={tab === item ? 'page' : undefined} onClick={() => navigate(item)}><Icon name={['calendar','plan','library','person'][i]}/><span>{item==='训练'?'日历':item}</span></button>)}
          </nav>
          <span className="status"><span className={online ? 'dot' : 'dot off'} />{online ? '已联网' : '离线'}</span>
        </div>
      </header>

      <main className={tab==='训练'&&!plan&&!builderOpen&&!autoOpen?'calendar-page':tab==='动作库'?'library-page':plan&&tab==='训练'?'training-page':'standard-page'}>
        {update && <p className="notice">新版本已就绪 <button onClick={() => void updateWorker(true)}>更新页面</button></p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {tab === '训练' && (
          <>
            {plan && <section className="session-dashboard">
              <div className="session-dashboard-header">
                <h1>训练进行中</h1>
                <strong aria-label="训练计时">{duration}</strong>
                <button className="secondary quit" onClick={() => navigate('我的')} disabled={busy}>暂离</button>
              </div>
              <div className="session-metrics">
                <div><span>完成组数</span><strong>{doneSets} <small>/ {totalSets}</small></strong>
                  <progress aria-label="已完成组数" max={totalSets || 1} value={doneSets} /></div>
                <div><span>训练总重量</span><strong>{volume.toLocaleString('zh-CN', { maximumFractionDigits: 2 })} <small>千克</small></strong></div>
              </div>
            </section>}
            {(plan||builderOpen||autoOpen||pain)&&<label className="pain-toggle"><input type="checkbox" checked={pain} onChange={event => void markPain(event.target.checked)} />我现在有疼痛或不适</label>}
            {pain && <p className="notice">已暂停训练建议和组数记录。如果腰痛伴随会阴麻木、大小便控制变化或双腿无力，请立即到急诊就医。<a href="https://www.nhs.uk/conditions/back-pain/">查看英国国民医疗服务体系腰痛指引</a></p>}
            {!ready ? <p>{storageError?'本机数据读取失败，训练写入已锁定。':'正在读取本机记录…'}</p> : autoOpen ? null : plan ? (
              <section className="session-workout">
                <div className="session-toolbar">
                  <h2>{targets[plan.target] ?? plan.target ?? '自选训练'}</h2>
                  <button className="secondary" onClick={() => {navigate('动作库');setLibraryPicking(true);setLibrarySelection([]);}} disabled={pain}>添加动作</button>
                </div>
                {recommendations.length>0&&<details className="daily-panel adjustment-panel"><summary>训练调整建议 · {recommendations.length} 项待确认</summary>{recommendations.map(s=><div className="suggestion" key={s.slug+':'+s.setIndex}><strong>{exerciseBySlug.get(s.slug)?.title??'动作未加载'} · 第{s.setIndex+1}组</strong><p>目标次数 {s.before} → {s.after}</p><small>{s.reason}</small><div className="action-row"><button className="primary" disabled={busy} onClick={()=>void decide(s,true)}>接受</button><button className="secondary" disabled={busy} onClick={()=>void decide(s,false)}>保留原计划</button></div></div>)}</details>}
                {plan.adjustments?.filter(a=>a.status==='accepted').map(a=><div className="daily-row" key={a.id}><small>第{a.setIndex+1}组：{a.before} → {a.after}</small><button className="secondary" disabled={busy||pain||Boolean(plan.lines.find(l=>l.slug===a.slug)?.entries?.[a.setIndex]?.done)} onClick={()=>void undo(a.id)}>撤销调整</button></div>)}
                <WorkoutSession key={plan.id} plan={plan} history={sessions} exerciseBySlug={exerciseBySlug} locked={pain || busy} onUpdate={line => void updateLine(line)} onDetail={setDetail} />
                {!pain&&<button className="secondary wide pose-entry" disabled={busy} onClick={()=>setPoseOpen(v=>!v)}>{poseOpen?'关闭识别实验':'摄像头辅助 · 实验'}</button>}
                {poseOpen&&!pain&&<PoseLab onClose={()=>setPoseOpen(false)}/>}
                <div className="builder-actions session-dock">
                  <div className="rest-dock"><div className="rest-label"><Icon name="clock" size={18}/><span>{rest?'组间休息':'休息计时'}</span><strong>{String(Math.floor(rest/60)).padStart(2,'0')}:{String(rest%60).padStart(2,'0')}</strong></div><div className="rest-buttons">{rest>0?<><button disabled={busy} onClick={()=>void setRest(Math.max(0,rest-15))}>−15秒</button><button disabled={busy} onClick={()=>void setRest(rest+15)}>+15秒</button><button disabled={busy} onClick={()=>void setRest(0)}>跳过</button></>:<button disabled={busy} onClick={()=>void setRest(restLength)}>开始60秒</button>}</div></div>
                  <button className="primary start-button" onClick={() => void closePlan(true)} disabled={!doneSets || busy}>完成训练</button>
                </div>
              </section>
            ) : !builderOpen ? <TrainingCalendar day={day} onDay={setDay} cycle={activeCycle} sessions={sessions} bySlug={exerciseBySlug} blocked={!ready||busy||pain} onStart={()=>void generate(undefined,true)} onAuto={()=>setAutoOpen(true)} onFree={()=>{setBuilderOpen(true);setStep(0);}} onPlan={()=>navigate('计划')} onLibrary={()=>navigate('动作库')} onDetail={setDetail}/> : (
              <section className="builder"><button className="secondary" onClick={()=>setBuilderOpen(false)}>返回日历</button>
                <StepperHeader step={step} onStep={goToStep} />
                {step === 0 && <div className="builder-body">
                  <h1 className="visually-hidden">选择器械</h1>
                  <EquipmentCards gear={gear} extraGear={extraGear} onToggle={id => setGear(current => current.includes(id)
                    ? current.filter(item => item !== id) : [...current, id])} />
                  <div className="builder-options">
                    <label className="check"><input type="checkbox" checked={advanced}
                      onChange={event => setAdvanced(event.target.checked)} />允许自动推荐的进阶动作</label>
                    {gear.length > 0 && <button className="secondary" onClick={() => setGear([])}>清除选择</button>}
                  </div>
                </div>}
                {step === 1 && <div className="builder-body muscle-selection">
                  <h1 className="visually-hidden">选择肌肉</h1>
                  <p className="builder-note">点击选择您想训练的肌肉。</p>
                  <MuscleMap selected={muscles} onToggle={toggleMuscle} />
                  <div className="selected-muscles" role="status">{muscles.map(muscle => (
                    <button key={muscle} onClick={() => toggleMuscle(muscle)} aria-label={`取消选择${muscleNames[muscle]}`}>{muscleNames[muscle]} <span aria-hidden="true">×</span></button>
                  ))}</div>
                  <details className="muscle-options">
                    <summary>按名称选择肌群</summary>
                    <div className="muscle-chips" aria-label="肌群列表">
                      {(Object.keys(muscleNames) as Muscle[]).map(muscle => (
                        <button key={muscle} type="button" aria-pressed={muscles.includes(muscle)}
                          onClick={() => toggleMuscle(muscle)}>{muscleNames[muscle]}</button>
                      ))}
                    </div>
                  </details>
                  <div className="builder-options">
                    <button type="button" className="secondary" aria-pressed={mobility}
                      onClick={() => { setMuscles([]); setMobility(!mobility); }}>活动度训练</button>
                    {(muscles.length > 0 || mobility) && <button type="button" className="secondary"
                      onClick={() => { setMuscles([]); setMobility(false); }}>清除选择</button>}
                  </div>
                  {unmatched.length > 0 && <p className="match-summary" role="status">当前器械与难度下无匹配：{unmatched.map(muscle => muscleNames[muscle]).join('、')}</p>}
                </div>}
                {step === 2 && <div className="builder-body">
                  <h1 className="visually-hidden">编辑训练动作</h1>
                  <PlanEditor lines={draft} candidates={available} exerciseBySlug={exerciseBySlug} favorites={favoriteSlugs} onChange={setDraft} onDetail={setDetail} />
                  {draft.length === 0 && <p className="match-summary">请选择可用动作，或返回调整器械和肌群。</p>}
                  {unmatched.length > 0 && <p className="match-summary">无匹配动作：{unmatched.map(muscle => muscleNames[muscle]).join('、')}</p>}
                </div>}
                <div className="builder-actions">
                  {step ? <button className="secondary" onClick={() => goToStep(step - 1)}>上一步</button>
                    : <button className="secondary" onClick={() => navigate('动作库')}>自己选动作</button>}
                  {step < 2 ? <button className="primary" onClick={() => goToStep(step + 1)}
                    disabled={step === 0 ? !gear.length : !muscles.length && !mobility}>继续</button>
                    : <button className="primary start-button" onClick={() => void generate()} disabled={pain || busy || !draft.length}>开始训练</button>}
                </div>
              </section>
            )}
          </>
        )}

        
        {(tab==='训练'||tab==='计划')&&autoOpen&&<AutoPlanForm profile={profile} catalog={catalog} history={sessions} locked={!ready||busy||pain} onClose={()=>setAutoOpen(false)} onSave={async(p,person)=>{const ok=await saveCyclePlan(p,person);if(ok){setDay(p.startDate);navigate('训练');}return ok;}}/>}
        {tab === '计划' && !autoOpen && <CyclePlanner onAuto={()=>setAutoOpen(true)} onDetail={setDetail} items={cyclePlans} catalog={catalog} bySlug={exerciseBySlug} favorites={favoriteSlugs} save={saveCyclePlan} locked={!ready||busy} seed={sessions[0]?.lines}/>}
        {tab === '动作库' && (
          <>
            <div className="page-heading"><div><h1>动作库</h1><p className="muted">{results.length} / {catalog.length} 个动作</p><span className="visually-hidden" role="status">{catalogStatus}</span></div><button className="secondary" disabled={pain||busy} onClick={()=>{setLibraryPicking(v=>!v);setLibrarySelection([]);}}>{libraryPicking?'取消多选':'多选'}</button></div>
            {plan&&<button className="resume-bar" onClick={()=>navigate('训练')}><Icon name="left" size={18}/>返回本次训练 <span>{doneSets}/{totalSets} 组</span></button>}
            <div className="library-search"><input type="search" aria-label="搜索动作" placeholder="搜索中文或英文动作名称" value={query} onChange={event => { setQuery(event.target.value); setResultLimit(48); }} /><button className="secondary" onClick={()=>setFiltersOpen(v=>!v)} aria-expanded={filtersOpen}>{filtersOpen?'收起筛选':'筛选'}</button></div>
            <div className="library-quick" aria-label="快速筛选">{[['all','全部'],['upper','上肢'],['lower','下肢'],['core','核心'],['mobility','活动度']].map(([id,label])=><button key={id} aria-pressed={filterRegion===id&&!onlyFavorites} onClick={()=>{setFilterRegion(id);setOnlyFavorites(false);setResultLimit(48)}}>{label}</button>)}<button aria-pressed={onlyFavorites} onClick={()=>{setOnlyFavorites(v=>!v);setFilterRegion('all');setResultLimit(48)}}>收藏</button></div>
            <div className="library-filter" hidden={!filtersOpen}><button className="secondary wide" onClick={()=>{setFilterRegion('all');setFilterGear('all');setFilterLevel('all');setFilterPattern('all');setFilterMedia('all');setFilterReviewed(false);setLibraryMuscles([]);setOnlyFavorites(false);setQuery('');setResultLimit(48)}}>重置筛选</button><details className="daily-panel"><summary>按肌群筛选{libraryMuscles.length?' · '+libraryMuscles.length:''}</summary><MuscleMap selected={libraryMuscles} onToggle={m=>{setLibraryMuscles(current=>current.includes(m)?current.filter(x=>x!==m):[...current,m]);setResultLimit(48);}}/><button className="secondary" onClick={()=>{setLibraryMuscles([]);setResultLimit(48);}}>清除肌群</button></details><div className="filters">
              <select aria-label="筛选部位" value={filterRegion} onChange={event => { setFilterRegion(event.target.value); setResultLimit(48); }}><option value="all">全部部位</option>{Object.entries(regions).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
              <select aria-label="筛选器械" value={filterGear} onChange={event => { setFilterGear(event.target.value); setResultLimit(48); }}><option value="all">全部器械</option>{availableGear.map(id => <option key={id} value={id}>{equipmentName(id)}</option>)}</select>
            </div>
            <div className="action-row"><select aria-label="筛选难度" value={filterLevel} onChange={e=>{setFilterLevel(e.target.value);setResultLimit(48);}}><option value="all">全部难度</option>{Object.entries(levels).map(([id,label])=><option key={id} value={id}>{label}（{levelCounts[id]}）</option>)}</select><label className="check"><input type="checkbox" checked={filterReviewed} onChange={e=>{setFilterReviewed(e.target.checked);setResultLimit(48);}}/>仅自动推荐候选</label></div><div className="action-row"><select aria-label="动作模式" value={filterPattern} onChange={e=>{setFilterPattern(e.target.value);setResultLimit(48)}}><option value="all">全部模式</option>{Object.entries(patternNames).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><select aria-label="参考图类型" value={filterMedia} onChange={e=>{setFilterMedia(e.target.value);setResultLimit(48)}}><option value="all">全部参考图</option><option value="video-thumbnail">视频封面</option><option value="video-frame">视频截帧</option><option value="photo">动作照片</option><option value="diagram">示意图</option><option value="missing">缺少参考图</option></select></div></div>
            <div className="catalog-bar"><span>{results.length} 个动作</span><span>{libraryPicking?'点击动作多选':'点击查看示范'}</span></div>
            {results.length ? <ul className="results">{results.slice(0, resultLimit).map(item => <li key={item.slug}>
              <button aria-pressed={libraryPicking?librarySelection.includes(item.slug):undefined} disabled={libraryPicking&&Boolean(plan?.lines.some(l=>l.slug===item.slug))} onClick={() => libraryPicking?setLibrarySelection(prev=>prev.includes(item.slug)?prev.filter(x=>x!==item.slug):[...prev,item.slug]):setDetail(item)}>
                <ExerciseImage item={item} compact/>
                <span><strong>{item.title}</strong><small>{item.equipment.map(equipmentName).join('、') || '未标注器械'} · {levels[item.level]}{item.levelSource==='estimated'?'（估算）':''}{item.autoEligible===false?' · 手动选择':''}</small></span>
                <span className="region">{libraryPicking?(plan?.lines.some(l=>l.slug===item.slug)?'已添加':librarySelection.includes(item.slug)?'✓':'+'):regions[item.region]}</span>
              </button>
            </li>)}</ul> : <p>没有匹配的动作。</p>}
            {resultLimit < results.length && <button className="secondary result-more" onClick={() => setResultLimit(limit => limit + 48)}>显示更多动作</button>}
            {libraryPicking&&<div className="library-selection-dock"><span>已选 {librarySelection.length} 个</span><button className="primary" disabled={!librarySelection.length||busy||pain} onClick={()=>void addSelectedExercises()}>加入本次训练</button></div>}
            <details className="daily-panel catalog-diagnostics"><summary>动作库数据与离线设置</summary><p className="muted">{catalogStatus}</p><p className="muted">参考图来源 {coverage}/{catalog.length}；难度为规则估算的动作需自行评估。</p><button className="secondary wide" disabled={!online || downloading} onClick={() => void storeVideos()}>{downloading?'正在保存…':`下载离线视频 · ${videoSize} MB`}</button>{offlineStatus&&<p role="status">{offlineStatus}</p>}</details>
          </>
        )}

        {tab === '我的' && coachOpen && (
          <>
            <h1>个人教练</h1>
            <p className="lead">查看这次练什么、还剩多少组。</p>
            <label className="pain-toggle"><input type="checkbox" checked={pain} onChange={event => void markPain(event.target.checked)} />我现在有疼痛或不适</label>
            <section className="sheet">
              <div className="sheet-header"><h2>计划解读</h2></div>
              <div className="form-body">
                {pain ? <p>身体不适时已暂停训练建议。</p> : plan ? <p>{plan.lines.length} 个动作，共 {totalSets} 组。已完成 {doneSets} 组，还剩 {totalSets - doneSets} 组。{nextLine ? `下一个待完成动作是${exerciseBySlug.get(nextLine.slug)?.title}。` : '本次计划已完成。'}</p> : <p>先在训练页生成计划或添加动作。</p>}
              </div>
            </section>
            <section className="sheet coach">
              <div className="sheet-header"><div><h2>浏览器 AI 教练</h2><p>首次运行需联网下载模型，且浏览器须支持图形处理器计算（WebGPU）。训练计划在当前设备处理。</p></div></div>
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

        {tab === '我的' && (
          <>
            <div className="page-heading"><div><h1>我的</h1><p className="muted">训练进度与记录</p></div></div>
            {plan&&<div className="action-row"><button className="primary" onClick={()=>navigate('训练')}>继续训练</button><button className="secondary" onClick={()=>void closePlan(false)}>放弃会话</button></div>}
            
            {activeCycle&&longSuggestions.length>0&&<section className="daily-panel"><h2>长期调整建议</h2>{longSuggestions.map(s=><div className="suggestion" key={s.weekday+':'+s.slug}><strong>{exerciseBySlug.get(s.slug)?.title??'动作未加载'}：{s.before} → {s.after} 次</strong><p>{s.reason}</p><button className="secondary" disabled={busy||Boolean(plan)||pain} onClick={()=>{if(confirm('确认仅修改未来训练计划？'))void saveCyclePlan({...activeCycle,days:activeCycle.days.map(d=>d.weekday!==s.weekday?d:{...d,lines:d.lines.map(l=>l.slug!==s.slug?l:{...l,reps:s.after+' 次',entries:Array.from({length:l.sets},(_,i)=>({...l.entries?.[i],done:false,targetReps:s.after}))})})});}}>接受并保存新版本</button></div>)}</section>}
            <h2>训练概览</h2>
            <div className="record-summary">
              <div><span>训练次数</span><strong>{sessions.length}</strong></div>
              <div><span>累计完成组</span><strong>{sessions.reduce((sum, session) => sum + session.lines.reduce((subtotal, line) => subtotal + line.completed, 0), 0)}</strong></div>
            </div>
            <h2 className="history-heading">历史训练</h2>{sessions.length ? <div className="records">{sessions.slice(0,historyLimit).map(session => <details key={session.id}>
              <summary><strong>{targets[session.target] ?? session.target ?? '自选训练'}</strong><time dateTime={new Date(session.finishedAt).toISOString()}>{formatDate.format(session.finishedAt)}</time></summary>
              <ul>{session.lines.map(line => <li key={line.slug}><div>{exerciseBySlug.get(line.slug)?.title ?? '动作未加载'}
                {setEntries(line).filter(entry => entry.done && (entry.reps != null || entry.weight != null)).map((entry, index) => (
                  <small key={index}>{[entry.reps != null ? `${entry.reps} 次` : '', entry.weight != null ? `${entry.weight} 千克` : ''].filter(Boolean).join(' · ')}</small>
                ))}</div><span>{line.completed}/{line.sets} 组</span></li>)}</ul>
              <button className="secondary" disabled={Boolean(plan) || busy || pain} onClick={() => void generate(session)}>再练一次</button>
            </details>)}</div> : <p className="empty-history">保存第一次训练后，这里会显示完成情况。</p>}{historyLimit<sessions.length&&<button className="secondary wide" onClick={()=>setHistoryLimit(n=>n+15)}>更多历史记录</button>}
            <section className="settings-section"><h2>设置与工具</h2><ProfileEditor key={profile?.id??'empty'} value={profile} save={saveProfile}/><details className="daily-panel"><summary>数据与备份</summary><button className="secondary wide" onClick={()=>void backup()}>导出备份</button><details className="catalog-import">
              <summary>导入其他 CSV（可选）{imported.length > 0 ? `（本机 ${imported.length} 个）` : ''}</summary>
              <p>选择你有权使用的 Workout.cool 格式 CSV。导入在当前浏览器完成。文件内的视频链接可联网打开。</p>
              <label>选择 CSV <input type="file" aria-label="选择 Workout.cool CSV" accept=".csv,text/csv" disabled={!ready || importing}
                onChange={event => {
                  const file = event.target.files?.[0];
                  if (file) void importCatalog(file);
                  event.target.value = '';
                }} /></label>
              {importing && <p role="status">正在导入…</p>}
              {importStatus && <p role="status">{importStatus}</p>}
            </details></details><button className="secondary wide" onClick={()=>{setCoachOpen(v=>!v);window.scrollTo(0,0)}}>{coachOpen?'收起 AI 解读':'AI 解读'}</button></section>
          </>
        )}
      </main>

      <dialog ref={dialog} onClose={() => setDetail(undefined)}>
        {detail && <>
          <div className="dialog-header"><div><p>{regions[detail.region]} · {levels[detail.level]}</p><h2>{detail.title}</h2></div>
            <button className="secondary" aria-label="关闭动作详情" autoFocus onClick={() => dialog.current?.close()}>关闭</button></div>
          {detail.video && <video key={detail.slug} controls playsInline loop muted preload="metadata" src={mediaUrl(detail.slug)} onError={() => setNotice('视频暂时无法播放。离线前请先下载动作视频。')} />}
          <div className="dialog-body">
            <ExerciseImage key={detail.slug} item={detail}/><div className="detail-facts"><span>{patternNames[movementPattern(detail)]}</span><span>{levels[detail.level]}</span><span>{detail.equipment.map(equipmentName).join('、')||'器械待核验'}</span></div>
            {detail.levelReason&&<p className="muted">难度依据：{detail.levelReason}{detail.autoEligible===false?' 本动作仅供手动选择。':''}</p>}
            <p className="muted">主肌群：{exerciseMuscles(detail).map(muscleLabel).join('、')||'待核验'}{detail.secondaryMuscles?.length?'；辅助肌群：'+detail.secondaryMuscles.map(muscleLabel).join('、'):''}</p>
            <div className="detail-toolbar"><p>{detail.equipment.map(equipmentName).join('、') || '未标注器械'}</p>
              <button className="secondary" aria-pressed={favoriteSlugs.includes(detail.slug)} disabled={!ready || busy}
                onClick={() => void toggleFavorite(detail.slug)}>{favoriteSlugs.includes(detail.slug) ? '已收藏' : '收藏动作'}</button></div>
            {detail.videoUrl && <p><a href={detail.videoUrl} target="_blank" rel="noopener noreferrer">联网观看动作示范</a></p>}
            {detail.exerciseTypes?.length?<p className="muted">训练类型：{detail.exerciseTypes.map(typeLabel).join('、')}</p>:null}{detail.mechanics?.length?<p className="muted">动作机制：{detail.mechanics.map(mechanicsLabel).join('、')}</p>:null}{detail.cues.length>0?<><h3>动作要点</h3><ul>{detail.cues.map((cue,index)=><li key={index}>{cue}</li>)}</ul></>:<p className="muted">原始动作库未提供文字动作要点，请参照对应示范资料。</p>}{detail.translationStatus==='untranslated'&&<p className="muted">本机导入动作尚未翻译。</p>}<details className="source-names"><summary>原始动作名称</summary><p>{detail.name}</p>{detail.alternateName&&detail.alternateName!==detail.name&&<p>{detail.alternateName}</p>}</details>
            {notice && <p role="status">{notice}</p>}
            {(tab === '动作库' || plan) && <button className="primary" disabled={!ready || busy || pain || plan?.lines.some(line => line.slug === detail.slug)} onClick={() => void addExercise(detail)}>
              {plan?.lines.some(line => line.slug === detail.slug) ? '已在本次训练' : '加入本次训练'}
            </button>}
          </div>
        </>}
      </dialog>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
