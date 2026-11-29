import { useState } from 'react';
import type { Exercise } from './catalog';
import type { CyclePlan, Profile, Session } from './database';
import { dateKey,weekdays } from './CyclePlanner';
import { generateStarterPlan,goals } from './autoPlan';
const gearOptions=[['bodyweight','徒手'],['dumbbell','哑铃'],['bench','训练凳'],['bands','弹力带'],['barbell','杠铃'],['cable','绳索器械'],['machine','固定器械'],['pullupBar','单杠']] as const;
export function AutoPlanForm({profile,catalog,history,onSave,onClose,locked}:{profile?:Profile;catalog:Exercise[];history:Session[];onSave:(p:CyclePlan,profile:Profile)=>Promise<boolean>;onClose:()=>void;locked:boolean}){
 const [form,setForm]=useState<Profile>(()=>profile?{...profile,gear:['徒手','自重'].includes(profile.gear)?'bodyweight':profile.gear,frequency:Math.min(5,Math.max(1,profile.frequency)),minutes:Math.min(90,Math.max(15,profile.minutes))}:{id:'local',goal:'保持健康',experience:'初学',gear:'bodyweight',restrictions:'',frequency:3,minutes:30});
 const [preview,setPreview]=useState<CyclePlan>(),[error,setError]=useState('');
 const [start,setStart]=useState(dateKey());
 const [healthChecked,setHealthChecked]=useState(false);
 const gear=form.gear.split(',');const bySlug=new Map(catalog.map(e=>[e.slug,e]));
 return <section className="daily-panel onboarding"><div className="daily-row"><h1>{preview?'预览训练计划':'自动生成训练计划'}</h1><button className="secondary" onClick={onClose}>关闭</button></div>{preview?<><h2>{preview.name}</h2><p>4 周 · 每周 {form.frequency} 次 · 每次约 {form.minutes} 分钟。初次训练使用舒适的负荷，不追求力竭。</p>{[...preview.days].sort((a,b)=>(a.weekday-new Date(start+'T12:00:00').getDay()+7)%7-(b.weekday-new Date(start+'T12:00:00').getDay()+7)%7).map(day=><div key={day.weekday} className="onboard-day"><strong>{weekdays[day.weekday]} · {day.title}</strong>{day.lines.map(l=><div className="daily-row" key={l.slug}><span>{bySlug.get(l.slug)?.title??'动作未加载'}</span><small>{l.sets} 组 × {l.reps}</small>{l.recommendationReason&&<p className="plan-reason">{l.recommendationReason}</p>}</div>)}</div>)}{preview.recommendationNotes?.map(n=><p className="muted" key={n}>{n}</p>)}<div className="action-row"><button className="secondary" onClick={()=>setPreview(undefined)}>返回修改</button><button className="primary" disabled={locked} onClick={async()=>{if(await onSave(preview,form))onClose();}}>确认并启用计划</button></div></>:<form onSubmit={e=>{e.preventDefault();setError('');try{if(!healthChecked)throw Error('请先确认当前没有需要暂停训练的疼痛或不适。');setPreview(generateStarterPlan(form,catalog,start,crypto.randomUUID(),history));}catch(e){setError(e instanceof Error?e.message:'无法生成计划');}}}>
 <label>训练目标<select value={form.goal} onChange={e=>setForm({...form,goal:e.target.value})}>{goals.map(g=><option key={g}>{g}</option>)}</select></label>
 <label>训练经验<select value={form.experience} onChange={e=>setForm({...form,experience:e.target.value})}><option>初学</option><option>有训练经验</option></select></label>
 <fieldset><legend>可用器械（可多选）</legend><div className="gear-pills">{gearOptions.map(([id,label])=><button key={id} type="button" aria-pressed={id==='bodyweight'||gear.includes(id)} disabled={id==='bodyweight'} onClick={()=>setForm({...form,gear:(gear.includes(id)?gear.filter(g=>g!==id):[...gear,id]).join(',')})}>{label}</button>)}</div></fieldset>
 <div className="cycle-fields"><label>每周训练天数<select value={form.frequency} onChange={e=>setForm({...form,frequency:Number(e.target.value)})}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} 天</option>)}</select></label><label>每次时长<select value={form.minutes} onChange={e=>setForm({...form,minutes:Number(e.target.value)})}>{[15,20,30,40,45,60,90].map(n=><option key={n} value={n}>{n} 分钟</option>)}</select></label></div>
 <label>开始日期<input type="date" required value={start} onChange={e=>setStart(e.target.value)}/></label>
 <label>身体限制（没有可留空）<input placeholder="例如需要避免的动作、尚未恢复的伤病" value={form.restrictions} onChange={e=>setForm({...form,restrictions:e.target.value})}/></label>
 <label className="check"><input type="checkbox" checked={healthChecked} onChange={e=>setHealthChecked(e.target.checked)}/>当前没有需要暂停训练的疼痛或不适</label>
 <p className="muted">有身体限制时不自动推荐动作，避免忽略限制；可改用手动计划。</p>
 <button className="primary wide" disabled={locked||!healthChecked}>生成 4 周计划</button></form>}{error&&<p role="alert" className="notice">{error}</p>}</section>;
}
