import {ExerciseImage} from './ExerciseImage';
import {useState} from 'react';
import type {Exercise} from './catalog';
import type {Line,Plan,Session,SetEntry} from './database';
export function setEntries(line:Line):SetEntry[]{
 return Array.from({length:line.sets},(_,index)=>line.entries?.[index]??{done:index<line.completed});
}
function target(line:Line,entry:SetEntry){return entry.targetReps??Number(line.reps.match(/\d+/)?.[0]??0);}
function SetRow({entry,index,previous,line,locked,onSave,onSkip,onUndo,onFeedback}:{entry:SetEntry;index:number;previous?:SetEntry;line:Line;locked:boolean;onSave:(reps:number,weight:number)=>void;onSkip:()=>void;onUndo:()=>void;onFeedback:()=>void}){
 const [weight,setWeight]=useState(String(entry.weight??entry.targetWeight??previous?.weight??0));
 const [reps,setReps]=useState(String(entry.reps??(target(line,entry)||previous?.reps||8)));
 const [menu,setMenu]=useState(false);
 const valid=weight.trim()!==''&&reps.trim()!==''&&Number.isFinite(Number(weight))&&Number(weight)>=0&&Number.isInteger(Number(reps))&&Number(reps)>0;
 return <div className="work-set" data-done={entry.done} data-skipped={Boolean(entry.skipped)}>
 <form className="work-set-grid" onSubmit={e=>{e.preventDefault();if(!locked&&valid&&!entry.skipped){onSave(Number(reps),Number(weight));setMenu(false);}}}>
 <button type="button" className="set-number" aria-label={'第'+(index+1)+'组操作'} aria-expanded={menu} onClick={()=>setMenu(v=>!v)}>{index+1}<span>⌄</span></button>
 <small>{previous?.done?((previous.weight??0)+' × '+(previous.reps??'—')):'—'}</small>
 <input aria-label={'第'+(index+1)+'组重量'} type="number" inputMode="decimal" min="0" step="any" required value={weight} onChange={e=>setWeight(e.target.value)} disabled={locked||entry.skipped}/>
 <input aria-label={'第'+(index+1)+'组次数'} type="number" inputMode="numeric" min="1" step="1" required value={reps} onChange={e=>setReps(e.target.value)} disabled={locked||entry.skipped}/>
 <button className="set-complete" type="submit" disabled={locked||entry.skipped||!valid} aria-label={entry.done?'更新本组':'完成本组'}>{entry.skipped?'–':entry.done?'✓':'✓'}</button>
 </form>
 {menu&&<div className="set-context">{entry.done?<><button className="secondary" disabled={locked} onClick={()=>{onFeedback();setMenu(false)}}>修改反馈</button><button className="secondary" disabled={locked} onClick={()=>{onUndo();setMenu(false)}}>撤销完成</button></>:<button className="secondary" disabled={locked} onClick={()=>{onSkip();setMenu(false)}}>{entry.skipped?'恢复本组':'跳过本组'}</button>}<button className="secondary" onClick={()=>setMenu(false)}>关闭</button></div>}
 </div>
}
export function WorkoutSession({plan,history,locked,exerciseBySlug,onUpdate,onDetail}:{plan:Plan;history:Session[];locked:boolean;exerciseBySlug:ReadonlyMap<string,Exercise>;onUpdate:(line:Line)=>void;onDetail:(exercise:Exercise)=>void}){
 const [open,setOpen]=useState<string>();
 const [feedback,setFeedback]=useState<string>();
 const [tools,setTools]=useState(false);
 const active=plan.lines.find(l=>l.slug===open)??plan.lines.find(l=>setEntries(l).some(e=>!e.done&&!e.skipped))??plan.lines.at(-1);
 if(!active)return <p>还没有训练动作，请添加动作。</p>;
 const index=plan.lines.indexOf(active),item=exerciseBySlug.get(active.slug),entries=setEntries(active);
 const last=history.find(s=>s.lines.some(l=>l.slug===active.slug&&l.completed))?.lines.find(l=>l.slug===active.slug);
 const latest=entries.map((e,i)=>({e,i})).filter(x=>x.e.done).sort((a,b)=>(b.e.completedAt??0)-(a.e.completedAt??0))[0];
 const feedbackIndex=feedback?entries.findIndex(e=>e.id===feedback):latest?.i??-1;
 const feedbackEntry=entries[feedbackIndex];
 const change=(values:SetEntry[])=>onUpdate({...active,entries:values.map(e=>({...e,id:e.id??crypto.randomUUID()})),sets:values.length,completed:values.filter(e=>e.done).length});
 const select=(slug:string)=>{setOpen(slug);setFeedback(undefined);setTools(false);};
 return <div className="work-focus">
 <div className="work-exercise-strip" aria-label="训练动作列表">{plan.lines.map((l,i)=><button key={l.slug} aria-current={l.slug===active.slug?'step':undefined} onClick={()=>select(l.slug)}><span className="work-strip-number">{String(i+1).padStart(2,'0')}</span><span>{exerciseBySlug.get(l.slug)?.title??l.slug}</span><small>{l.completed}/{l.sets}</small></button>)}</div>
 <section className="work-card">
 <div className="work-card-heading"><button className="work-thumbnail" onClick={()=>item&&onDetail(item)} disabled={!item} aria-label="查看当前动作示范"><ExerciseImage item={item} compact/></button><div><small>动作 {index+1} / {plan.lines.length}</small><h2>{item?.title??active.slug}</h2><p>{active.sets} 组 · {active.reps}</p></div><button className="secondary" onClick={()=>setTools(v=>!v)} aria-expanded={tools} aria-label="展开组管理">···</button></div>
 {tools&&<div className="work-tools"><button className="secondary" disabled={locked||entries.length>=20} onClick={()=>change([...entries,{done:false,targetReps:target(active,entries[0]??{done:false})||undefined}])}>＋ 添加组</button><button className="secondary" disabled={locked||entries.length<2||entries.at(-1)?.done} onClick={()=>change(entries.slice(0,-1))}>− 删除末组</button></div>}
 <div className="work-set-grid work-set-head"><span>组</span><span>上次</span><span>重量 kg</span><span>次数</span><span>完成</span></div>
 {entries.map((entry,i)=><SetRow key={active.slug+':'+(entry.id??i)+':'+(entry.targetReps??'')+':'+(entry.targetWeight??'')} entry={entry} index={i} previous={last&&setEntries(last)[i]} line={active} locked={locked} onSave={(reps,weight)=>{const id=entry.id??crypto.randomUUID();setOpen(active.slug);setFeedback(id);change(entries.map((e,n)=>n===i?{...e,id,reps,weight,done:true,skipped:false,completedAt:e.completedAt??Date.now()}:e));}} onFeedback={()=>setFeedback(entry.id)} onSkip={()=>change(entries.map((e,n)=>n===i?{...e,skipped:!e.skipped}:e))} onUndo={()=>{setFeedback(undefined);change(entries.map((e,n)=>n===i?{...e,done:false,feedback:undefined,completedAt:undefined}:e));}}/>)}
 {feedbackEntry?.done&&<div className="work-feedback"><span>第 {feedbackIndex+1} 组 · 训练感受</span><div>{(['easy','normal','hard','pain'] as const).map((value,i)=><button key={value} type="button" data-pain={value==='pain'} aria-pressed={feedbackEntry.feedback===value} disabled={locked} onClick={()=>change(entries.map((e,n)=>n===feedbackIndex?{...e,feedback:value}:e))}>{['轻松','适中','吃力','疼痛'][i]}</button>)}</div></div>}
 <div className="work-move"><button className="secondary" disabled={index===0} onClick={()=>select(plan.lines[index-1].slug)}>‹ 上一动作</button><button className="primary" disabled={index===plan.lines.length-1} onClick={()=>select(plan.lines[index+1].slug)}>下一动作 ›</button></div>
 </section></div>
}
