import {ExerciseImage} from './ExerciseImage';
import { useState } from 'react';
import type { Exercise } from './catalog';
import type { Line, Plan, Session, SetEntry } from './database';
import {PoseLab} from './PoseLab';
import {supportedPose} from './poseExercise';

export function setEntries(line: Line): SetEntry[] {
  return Array.from({ length: line.sets }, (_, index) => line.entries?.[index] ?? { done: index < line.completed });
}
function target(line:Line,entry:SetEntry) { return entry.targetReps??Number(line.reps.match(/\d+/)?.[0]??0); }
export function WorkoutSession({plan,history,locked,cameraBlocked,exerciseBySlug,onUpdate,onDetail}:{plan:Plan;history:Session[];locked:boolean;cameraBlocked:boolean;exerciseBySlug:ReadonlyMap<string,Exercise>;onUpdate:(line:Line)=>void;onDetail:(exercise:Exercise)=>void}) {
 const [open,setOpen]=useState<string>();
 const [camera,setCamera]=useState<{slug:string;setIndex:number;entryId?:string}>();
 const active=open??plan.lines.find(l=>setEntries(l).some(e=>!e.done&&!e.skipped))?.slug??plan.lines.at(-1)?.slug;
 function update(line:Line,entries:SetEntry[]) {
   onUpdate({...line,entries:entries.map(e=>({...e,id:e.id??crypto.randomUUID()})),sets:entries.length,completed:entries.filter(e=>e.done).length});
 }
 return <div className="set-list">{plan.lines.map((line,index)=>{
 const item=exerciseBySlug.get(line.slug),entries=setEntries(line),expanded=line.slug===active;
 const pose=supportedPose(item), firstPending=entries.findIndex(e=>!e.done&&!e.skipped);
 const last=history.find(s=>s.lines.some(l=>l.slug===line.slug&&l.completed))?.lines.find(l=>l.slug===line.slug);
 return <section className="set-section" key={line.slug}><div className="daily-row">{item&&<ExerciseImage item={item} compact/>}<button className="text-btn" aria-expanded={expanded} onClick={()=>setOpen(line.slug)}>{index+1}. {item?.title??line.slug}</button><span>{line.completed}/{line.sets}</span>{item&&<button className="secondary" onClick={()=>onDetail(item)}>示范</button>}</div>{expanded&&<>
 <div className="set-grid set-heading"><span>组</span><span>上次</span><span>kg</span><span>次数</span><span>完成</span></div>
 {entries.map((entry,i)=>{const previous=last&&setEntries(last)[i];const formId='set-'+index+'-'+i;
 const canCamera=Boolean(item&&pose&&!cameraBlocked&&i===firstPending);
 const cameraOpen=canCamera&&camera?.slug===line.slug&&camera.setIndex===i&&camera.entryId===entry.id;
 const copyCount=(value:number)=>{
  if(!cameraOpen||locked||entry.done||entry.skipped||!Number.isSafeInteger(value)||value<1)return;
  const form=document.getElementById(formId);
  const reps=form instanceof HTMLFormElement?form.elements.namedItem('reps'):null;
  if(reps instanceof HTMLInputElement&&!reps.disabled){reps.value=String(value);setCamera(undefined);reps.focus();}
 };
 return <div key={entry.id??i}><form id={formId} className="set-grid" data-done={entry.done} onSubmit={e=>{
 e.preventDefault();if(locked)return;setCamera(undefined);const data=new FormData(e.currentTarget);const reps=Number(data.get('reps')),weight=Number(data.get('weight'));
 if(!Number.isInteger(reps)||reps<1||!Number.isFinite(weight)||weight<0)return;
 update(line,entries.map((x,n)=>n===i?{...x,reps,weight,done:true,skipped:false,completedAt:x.completedAt??Date.now()}:x));}}>
 <span>{i+1}</span><small>{previous?.done?((previous.weight??0)+' × '+(previous.reps??'—')):'—'}</small>
 <input aria-label={'第'+(i+1)+'组重量'} name="weight" type="number" inputMode="decimal" min="0" step="any" required defaultValue={entry.weight??entry.targetWeight??previous?.weight??0} key={'w'+(entry.weight??entry.targetWeight??previous?.weight??0)} disabled={locked}/>
 <input aria-label={'第'+(i+1)+'组次数'} name="reps" type="number" inputMode="numeric" min="1" step="1" required defaultValue={entry.reps??(target(line,entry)||previous?.reps||undefined)} key={'r'+(entry.reps??target(line,entry))} disabled={locked}/>
 <button className={entry.done?'secondary':'primary'} disabled={locked||entry.skipped} aria-label={entry.done?'更新本组':'完成本组'}>{entry.done?'✓':'完成'}</button></form>
 {entry.done?<div className="feedback-row"><span>本组反馈</span>{(['easy','normal','hard','pain'] as const).map((value,n)=><button key={value} type="button" aria-pressed={entry.feedback===value} disabled={locked} onClick={()=>update(line,entries.map((x,j)=>j===i?{...x,feedback:value}:x))}>{['轻松','适中','吃力','疼痛'][n]}</button>)}<button disabled={locked} onClick={()=>update(line,entries.map((x,j)=>j===i?{...x,done:false,feedback:undefined,completedAt:undefined}:x))}>撤销</button></div>:<button className="text-btn skip-set" disabled={locked} onClick={()=>update(line,entries.map((x,j)=>j===i?{...x,skipped:!x.skipped}:x))}>{entry.skipped?'恢复本组':'跳过本组'}</button>}
 {canCamera&&<div className="camera-set-entry">
 <button type="button" className="secondary" disabled={locked} aria-expanded={cameraOpen} onClick={()=>setCamera(cameraOpen?undefined:{slug:line.slug,setIndex:i,entryId:entry.id})}>{cameraOpen?'关闭摄像头计数':`第 ${i+1} 组 · 摄像头计数`}</button>
 {cameraOpen&&item&&pose&&<PoseLab rule={pose} title={item.title} setNumber={i+1} onClose={()=>setCamera(undefined)} onUseCount={copyCount}/>}
 </div>}
 </div>;})}
 <div className="action-row"><button className="secondary" disabled={locked} onClick={()=>update(line,[...entries,{done:false,targetReps:target(line,entries[0]??{done:false})||undefined}])}>＋ 添加组</button><button className="secondary" disabled={locked||entries.length<2||entries.at(-1)?.done} onClick={()=>update(line,entries.slice(0,-1))}>− 减少组</button>{plan.lines[index+1]&&<button className="secondary" onClick={()=>setOpen(plan.lines[index+1].slug)}>下一动作</button>}</div></>}</section>;
 })}</div>;
}
