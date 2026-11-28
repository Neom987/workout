import { useState } from 'react';
import type { CyclePlan, CycleDay, Line, Profile } from './database';
import type { Exercise } from './catalog';
import { PlanEditor } from './PlanEditor';
export const weekdays = ['周日','周一','周二','周三','周四','周五','周六'];
export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
export function taskFor(cycle: CyclePlan | undefined, key: string) {
  if (!cycle?.active || key < cycle.startDate) return undefined;
  const start = Date.parse(cycle.startDate + 'T00:00:00Z');
  const stamp = Date.parse(key + 'T00:00:00Z');
  if (!Number.isFinite(stamp) || stamp >= start + cycle.weeks * 7 * 86400000) return undefined;
  return cycle.days.find(day => day.weekday === new Date(key+'T12:00:00').getDay() && day.lines.length);
}
export function freshLines(lines: Line[]): Line[] {
  return lines.map(line => ({...line, completed:0, entries:Array.from({length:line.sets},(_,i)=>({id:crypto.randomUUID(),done:false,targetReps:line.entries?.[i]?.targetReps,targetWeight:line.entries?.[i]?.targetWeight}))}));
}
export function CyclePlanner({items,catalog,bySlug,favorites,save,locked,seed,onDetail}:{items:CyclePlan[];catalog:Exercise[];bySlug:ReadonlyMap<string,Exercise>;favorites:string[];save:(plan:CyclePlan)=>Promise<boolean>;locked:boolean;seed?:Line[];onDetail:(item:Exercise)=>void}) {
  const [draft,setDraft]=useState<CyclePlan>();
  const [day,setDay]=useState(1);
  const selected=draft?.days.find(d=>d.weekday===day);
  const updateDay=(input:CycleDay)=>setDraft(current=>current&&({...current,days:current.days.map(d=>d.weekday===input.weekday?input:d)}));
  const create=()=>{setDay(1);setDraft({id:crypto.randomUUID(),name:'我的训练计划',version:0,startDate:dateKey(),weeks:8,active:true,updatedAt:Date.now(),days:weekdays.map((title,weekday)=>({weekday,title,lines:weekday===1&&seed?freshLines(seed):[]}))});};
  if(!draft)return <section className="daily-panel"><h1>训练计划</h1><p className="muted">按星期安排训练，未安排的日期为休息日。</p>{items.map(p=><div className="daily-row" key={p.id}><div><strong>{p.name}</strong><small>{p.weeks} 周 · {p.days.filter(d=>d.lines.length).length} 天/周 · {p.active?'使用中':'未启用'} · V{p.version}</small></div><button className="secondary" onClick={()=>{setDay(1);setDraft(structuredClone(p));}}>编辑</button><button className="secondary" disabled={locked||p.active} onClick={()=>void save({...p,active:true})}>启用</button></div>)}<button className="primary wide" disabled={locked} onClick={create}>新建计划{seed?.length?'（可使用最近训练）':''}</button></section>;
  return <section className="daily-panel"><h1>编辑计划</h1><label>名称<input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><div className="cycle-fields"><label>开始日期<input type="date" value={draft.startDate} onChange={e=>setDraft({...draft,startDate:e.target.value})}/></label><label>周期（周）<input type="number" min="1" max="52" value={draft.weeks} onChange={e=>setDraft({...draft,weeks:Number(e.target.value)})}/></label></div><div className="week-strip">{[1,2,3,4,5,6,0].map(n=><button key={n} aria-pressed={day===n} onClick={()=>setDay(n)}>{weekdays[n]}<small>{draft.days.find(d=>d.weekday===n)?.lines.length?'训练':'休息'}</small></button>)}</div>{selected&&<><label>训练日名称<input value={selected.title} onChange={e=>updateDay({...selected,title:e.target.value})}/></label><PlanEditor lines={selected.lines} candidates={catalog} favorites={favorites} exerciseBySlug={bySlug} onChange={lines=>updateDay({...selected,lines})} onDetail={onDetail}/>{selected.lines.map(line=><div className="daily-row target-editor" key={line.slug}><strong>{bySlug.get(line.slug)?.title??line.slug}</strong><label>组<input type="number" min="1" max="20" value={line.sets} onChange={e=>{const sets=Math.max(1,Math.min(20,Math.floor(Number(e.target.value)||1)));updateDay({...selected,lines:selected.lines.map(l=>l.slug===line.slug?{...l,sets,entries:Array.from({length:sets},(_,i)=>l.entries?.[i]??{done:false})}:l)});}}/></label><label>次数<input type="number" min="1" max="100" value={line.entries?.[0]?.targetReps??12} onChange={e=>{const targetReps=Math.max(1,Math.min(100,Math.floor(Number(e.target.value)||1)));updateDay({...selected,lines:selected.lines.map(l=>l.slug===line.slug?{...l,reps:targetReps+' 次',entries:Array.from({length:l.sets},(_,i)=>({...l.entries?.[i],done:false,targetReps}))}:l)});}}/></label><label>kg<input type="number" min="0" step="0.5" value={line.entries?.[0]?.targetWeight??0} onChange={e=>{const targetWeight=Math.max(0,Number(e.target.value)||0);updateDay({...selected,lines:selected.lines.map(l=>l.slug===line.slug?{...l,entries:Array.from({length:l.sets},(_,i)=>({...l.entries?.[i],done:false,targetWeight}))}:l)});}}/></label></div>)}</>}<div className="action-row"><button className="secondary" onClick={()=>{if(confirm('放弃未保存的更改？'))setDraft(undefined);}}>取消</button><button className="primary" disabled={locked||!draft.name.trim()||!draft.startDate||!Number.isInteger(draft.weeks)||draft.weeks<1||draft.weeks>52||!draft.days.some(d=>d.lines.length)} onClick={async()=>{if(await save(draft))setDraft(undefined);}}>保存计划</button></div></section>;
}
export function ProfileEditor({value,save}:{value?:Profile;save:(p:Profile)=>Promise<void>}) {
 const [draft,setDraft]=useState<Profile>(value??{id:'local',goal:'保持健康',experience:'初学',gear:'徒手',restrictions:'',minutes:30,frequency:3});
 return <details className="daily-panel"><summary>个人档案</summary><form onSubmit={e=>{e.preventDefault();void save(draft);}}>{(['goal','experience','gear','restrictions'] as const).map((key,i)=><label key={key}>{['目标','经验','器械','身体限制（疼痛时停止相关动作）'][i]}<input value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<label>每次分钟<input type="number" min="5" max="180" value={draft.minutes} onChange={e=>setDraft({...draft,minutes:Number(e.target.value)})}/></label><label>每周次数<input type="number" min="1" max="7" value={draft.frequency} onChange={e=>setDraft({...draft,frequency:Number(e.target.value)})}/></label><button className="primary">保存档案</button></form></details>;
}
