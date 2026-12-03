import { useState } from 'react';
import type { Exercise } from './catalog';
import type { CyclePlan, Profile, Session } from './database';
import { dateKey,weekdays } from './CyclePlanner';
import { focusNames, generateStarterPlan, goals, movementPattern, patternNames, type TrainingFocus } from './autoPlan';
import { dayKeyAt, taskFor, weekPhases } from './planSchedule';

const gearOptions = [['bodyweight','徒手'],['dumbbell','哑铃'],['bench','训练凳'],['bands','弹力带'],['barbell','杠铃'],['cable','绳索器械'],['machine','固定器械'],['pullupBar','单杠']] as const;
const dayOrder = [1,2,3,4,5,6,0];

export function AutoPlanForm({profile,catalog,history,onSave,onClose,locked}:{profile?:Profile;catalog:Exercise[];history:Session[];onSave:(p:CyclePlan,profile:Profile)=>Promise<boolean>;onClose:()=>void;locked:boolean}) {
 const [form,setForm]=useState<Profile>(()=>profile?{...profile,gear:profile.gear==='徒手'?'bodyweight':profile.gear,frequency:Math.min(5,Math.max(1,profile.frequency)),minutes:Math.min(90,Math.max(15,profile.minutes))}:{id:'local',goal:'保持健康',experience:'初学',gear:'bodyweight',restrictions:'',frequency:3,minutes:30});
 const [preview,setPreview]=useState<CyclePlan>(),[error,setError]=useState('');
 const [start,setStart]=useState(dateKey()),[focus,setFocus]=useState<TrainingFocus>('balanced');
 const [fixed,setFixed]=useState<number[]>([]),[week,setWeek]=useState(0);
 const [healthChecked,setHealthChecked]=useState(false);
 const gear=form.gear.split(/[;,，、]/).map(s=>s.trim()).filter(Boolean);
 const bySlug=new Map(catalog.map(e=>[e.slug,e]));

 function swap(weekday:number,slug:string,replacement:string) {
  const item=bySlug.get(replacement), from=bySlug.get(slug);
  if(!item||!from||movementPattern(item)!==movementPattern(from))return;
  setPreview(current=>current&&({...current,days:current.days.map(d=>d.weekday!==weekday||d.lines.some(l=>l.slug===replacement)?d:{...d,lines:d.lines.map(l=>{
   if(l.slug!==slug||!l.alternatives?.includes(replacement))return l;
   return {...l,slug:replacement,recommendationReason:patternNames[movementPattern(item)]+'；你选的同类替换，暂保留保守次数',alternatives:[slug,...l.alternatives.filter(a=>a!==replacement)]};
  })})}));
 }
 return <section className="daily-panel onboarding">
  <div className="daily-row"><h1>{preview?'预览训练计划':'自动生成训练计划'}</h1><button className="secondary" onClick={onClose}>关闭</button></div>
  {preview?<><h2>{preview.name}</h2>
   <p>{focusNames[focus]} · 每次最多约 {form.minutes} 分钟 · {fixed.length?'按你选的日期':'均匀安排训练日'}</p>
   <div className="week-strip onboarding-weeks" role="group" aria-label="查看计划周次">
    {weekPhases.map((phase,i)=><button type="button" key={phase} aria-pressed={week===i} onClick={()=>setWeek(i)}>第 {i+1} 周<small>{phase}</small></button>)}
   </div>
   <p className="muted">{['用保守组数熟悉动作。','按基础组数建立节奏。','这里只展示基础安排。力量或增肌计划中，只有前两周有达标且轻松的记录时，个别动作才会每组加 1 次。','保留主要动作，减少组数。'][week]}</p>
   {Array.from({length:7},(_,i)=>dayKeyAt(start,week*7+i)).map(key=>{
    const weekday=new Date(key+'T00:00:00Z').getUTCDay();
    const day=taskFor(preview,key);
    return <div key={key} className="onboard-day"><strong>{key.slice(5)} · {weekdays[weekday]} · {day?.title??'休息日'}</strong>
    {day?.lines.map(l=>{
     const choices=l.alternatives?.filter(a=>bySlug.has(a)&&!day.lines.some(other=>other.slug===a)&&movementPattern(bySlug.get(a)!)===movementPattern(bySlug.get(l.slug)!));
     return <div className="daily-row" key={l.slug}><span>{bySlug.get(l.slug)?.title??l.slug}</span><small>{l.sets} 组 × {l.reps}</small>{l.recommendationReason&&<p className="plan-reason">{l.recommendationReason}</p>}
      {choices?.length ? <details className="plan-swap"><summary>替换动作</summary><label>替换 {bySlug.get(l.slug)?.title??l.slug}<select value="" onChange={e=>swap(weekday,l.slug,e.target.value)}><option value="">保留当前动作</option>{choices.map(a=><option value={a} key={a}>{bySlug.get(a)?.title}</option>)}</select></label></details> : null}
     </div>;
    })}</div>;
   })}
   {preview.recommendationNotes?.map(n=><p className="muted" key={n}>{n}</p>)}
   <div className="action-row"><button className="secondary" onClick={()=>setPreview(undefined)}>返回修改</button><button className="primary" disabled={locked} onClick={async()=>{if(await onSave(preview,form))onClose();}}>确认并启用计划</button></div>
  </>:<form onSubmit={e=>{
    e.preventDefault();setError('');
    try{
     if(!healthChecked)throw Error('请先确认当前没有需要暂停训练的疼痛或不适。');
     setPreview(generateStarterPlan(form,catalog,start,crypto.randomUUID(),history,{weekdays:fixed,focus}));
     setWeek(0);
    }catch(e){setError(e instanceof Error?e.message:'无法生成计划');}
   }}>
   <div className="cycle-fields"><label>训练目标<select value={form.goal} onChange={e=>setForm({...form,goal:e.target.value})}>{goals.map(g=><option key={g}>{g}</option>)}</select></label>
   <label>训练侧重<select value={focus} onChange={e=>setFocus(e.target.value as TrainingFocus)}>{Object.entries(focusNames).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label></div>
   <label>训练经验<select value={form.experience} onChange={e=>setForm({...form,experience:e.target.value})}><option>初学</option><option>有训练经验</option></select></label>
   <fieldset><legend>可用器械（可多选）</legend><div className="gear-pills">{gearOptions.map(([id,label])=><button key={id} type="button" aria-pressed={id==='bodyweight'||gear.includes(id)} disabled={id==='bodyweight'} onClick={()=>setForm({...form,gear:(gear.includes(id)?gear.filter(g=>g!==id):[...gear,id]).join(',')})}>{label}</button>)}</div></fieldset>
   <div className="cycle-fields"><label>每周训练天数<select value={form.frequency} onChange={e=>{setForm({...form,frequency:Number(e.target.value)});setFixed([]);}}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} 天</option>)}</select></label><label>每次时长<select value={form.minutes} onChange={e=>setForm({...form,minutes:Number(e.target.value)})}>{[15,20,30,40,45,60,90].map(n=><option key={n} value={n}>{n} 分钟</option>)}</select></label></div>
   <fieldset><legend>固定训练日（可选）</legend><div className="gear-pills">{dayOrder.map(n=><button key={n} type="button" aria-pressed={fixed.includes(n)} disabled={!fixed.includes(n)&&fixed.length>=form.frequency} onClick={()=>setFixed(ds=>ds.includes(n)?ds.filter(d=>d!==n):[...ds,n])}>{weekdays[n]}</button>)}</div>
   <p className="muted">{fixed.length?'已选择 '+fixed.length+' / '+form.frequency+' 天。':'不选则从开始日期起均匀分配。'}</p>
   {fixed.length>0&&<button className="text-btn" type="button" onClick={()=>setFixed([])}>恢复均匀安排</button>}</fieldset>
   <label>开始日期<input type="date" required value={start} onChange={e=>setStart(e.target.value)}/></label>
   <label>身体限制（没有可留空）<input placeholder="例如需要避免的动作、尚未恢复的伤病" value={form.restrictions} onChange={e=>setForm({...form,restrictions:e.target.value})}/></label>
   <label className="check"><input type="checkbox" checked={healthChecked} onChange={e=>setHealthChecked(e.target.checked)}/>当前没有需要暂停训练的疼痛或不适</label>
   <p className="muted">有身体限制时不自动推荐动作，避免忽略限制；可改用手动计划。</p>
   <button className="primary wide" disabled={locked||!healthChecked}>生成 4 周计划</button>
  </form>}
  {error&&<p role="alert" className="notice">{error}</p>}
 </section>;
}
