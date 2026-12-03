import {useState} from 'react';
import type {CyclePlan,Session,Line} from './database';
import type {Exercise} from './catalog';
import {dateKey,taskFor} from './CyclePlanner';
import {cycleWeek,weekPhases} from './planSchedule';
import {ExerciseImage} from './ExerciseImage';
export function Icon({name,size=22}:{name:string;size?:number}){
 const paths:Record<string,string>={calendar:'M4 6h16v15H4z M8 3v6 M16 3v6 M4 11h16',plan:'M5 4h14v17H5z M8 9h8 M8 13h8 M8 17h5',library:'M3 8h4v8H3z M17 8h4v8h-4z M7 12h10 M1 10v4 M23 10v4',person:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M4 21v-2a8 8 0 0 1 16 0v2',plus:'M12 5v14 M5 12h14',left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',close:'m6 6 12 12 M18 6 6 18',play:'m8 5 12 7-12 7z',check:'m5 12 4 4 10-10',clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 6v6l4 2'};
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]??paths.plan}/></svg>
}
const fromKey=(key:string)=>new Date(key+'T12:00:00');
export const sessionDate=(s:Session)=>dateKey(new Date(s.startedAt??s.finishedAt));
export function calendarDays(key:string){
 const d=fromKey(key),first=new Date(d.getFullYear(),d.getMonth(),1,12),offset=(first.getDay()+6)%7;
 const count=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
 return Array.from({length:Math.ceil((offset+count)/7)*7},(_,i)=>{const day=new Date(first);day.setDate(1-offset+i);return {key:dateKey(day),number:day.getDate(),inMonth:day.getMonth()===d.getMonth()};});
}
export function TrainingCalendar({day,onDay,cycle,sessions,bySlug,blocked,onStart,onAuto,onFree,onPlan,onLibrary,onDetail}:{day:string;onDay:(s:string)=>void;cycle?:CyclePlan;sessions:Session[];bySlug:ReadonlyMap<string,Exercise>;blocked:boolean;onStart:()=>void;onAuto:()=>void;onFree:()=>void;onPlan:()=>void;onLibrary:()=>void;onDetail:(e:Exercise)=>void}){
 const [tools,setTools]=useState(false);const today=dateKey();
 const selected=fromKey(day),days=calendarDays(day),task=taskFor(cycle,day,sessions);
 const phase=cycle?.progression==='adaptive-v1'&&task?cycleWeek(cycle,day):undefined;
 const completed=sessions.filter(s=>sessionDate(s)===day);
 const monthSessions=sessions.filter(s=>sessionDate(s).startsWith(day.slice(0,7)));
 const monthDays=new Set(monthSessions.map(sessionDate));
 const totalSets=monthSessions.reduce((n,s)=>n+s.lines.reduce((x,l)=>x+l.completed,0),0);
 const planned=days.filter(d=>d.inMonth&&taskFor(cycle,d.key)).length;
 const fulfilled=days.filter(d=>d.inMonth&&taskFor(cycle,d.key)&&sessions.some(s=>s.cycleId===cycle?.id&&s.dayKey===d.key&&s.lines.some(l=>l.completed))).length;
 const changeMonth=(delta:number)=>onDay(dateKey(new Date(selected.getFullYear(),selected.getMonth()+delta,1,12)));
 const row=(l:Line,i:number)=>{const e=bySlug.get(l.slug);return <button key={l.slug} className="agenda-line" onClick={()=>e&&onDetail(e)} disabled={!e}><ExerciseImage item={e} compact/><span className="agenda-name"><strong>{e?.title??'动作未加载'}</strong><small>{l.sets} 组 / {l.reps}</small></span><span className="agenda-index">{String(i+1).padStart(2,'0')}</span></button>};
 return <div className="calendar-home">
 <div className="calendar-main">
 <section className="month-sheet" aria-label="训练日历">
 <div className="month-heading"><div><span className="calendar-year">{selected.getFullYear()} 年</span><h1>{selected.getMonth()+1}<span>月</span></h1></div><div className="month-controls"><button aria-label="上个月" onClick={()=>changeMonth(-1)}><Icon name="left"/></button><button onClick={()=>onDay(today)}>今天</button><button aria-label="下个月" onClick={()=>changeMonth(1)}><Icon name="right"/></button></div></div>
 <div className="month-weekdays">{['一','二','三','四','五','六','日'].map(w=><span key={w}>{w}</span>)}</div>
 <div className="month-grid">{days.map(d=>{const logs=sessions.filter(s=>sessionDate(s)===d.key),scheduled=taskFor(cycle,d.key),state=logs.length?'done':scheduled?(d.key<today?'missed':'planned'):'rest';return <button key={d.key} className="day-cell" data-outside={!d.inMonth} data-state={state} data-today={d.key===today} aria-pressed={d.key===day} aria-label={d.key+' '+({done:'有训练记录',planned:'计划训练',missed:'未记录计划',rest:'无训练安排'}[state])} onClick={()=>onDay(d.key)}><span>{d.number}</span><i aria-hidden="true">{logs.length?<Icon name="check" size={11}/>:scheduled?<b/>:null}</i></button>})}</div>
 <div className="month-legend"><span><i className="legend-done"/>已记录</span><span><i className="legend-plan"/>计划</span><span><i className="legend-missed"/>未记录</span></div>
 </section>
 <section className="month-stats" aria-label="本月训练统计"><div><small>训练天数</small><strong>{monthDays.size}<em>天</em></strong></div><div><small>完成组数</small><strong>{totalSets}<em>组</em></strong></div><div><small>计划记录</small><strong>{fulfilled}<em>/{planned}</em></strong><progress value={fulfilled} max={planned||1}/></div></section>
 </div>
 <section className="agenda"><div className="agenda-heading"><div><span>{new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long'}).format(selected)}</span><h2>{task?.title??(completed.length?'训练记录':cycle?'休息日':'开始你的计划')}</h2></div>{day===today&&<span className="today-label">今天</span>}</div>
 {completed.length>0&&<div className="day-history">{completed.map(s=><div key={s.id}><Icon name="check"/><span>{s.target==='custom'?'自选训练':s.target}<small>{s.lines.reduce((n,l)=>n+l.completed,0)} 组已记录</small></span><time>{new Date(s.finishedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}</time></div>)}</div>}
 {task?<><div className="agenda-summary">{phase!==undefined&&<span>第 {phase+1} 周 · {weekPhases[phase]??weekPhases[3]}</span>}<span>{task.lines.length} 个动作</span><span>{task.lines.reduce((n,l)=>n+l.sets,0)} 组</span></div><div className="agenda-lines">{task.lines.map(row)}</div><button className="primary wide agenda-start" disabled={blocked||day>today} onClick={onStart}><Icon name="play"/>{day>today?'尚未到训练日':completed.length?'再次训练':'开始训练'}</button></>:<div className="agenda-empty"><p>{cycle?'今天没有安排训练，可以休息或自行添加训练。':'选择目标、器械和训练频率，生成适合你的周期计划。'}</p>{!cycle&&<button className="primary wide" disabled={blocked} onClick={onAuto}>自动生成训练计划</button>}<button className="secondary wide" onClick={cycle?onFree:onPlan} disabled={blocked}>{cycle?'自由训练':'手动创建计划'}</button></div>}
 {cycle&&<button className="text-btn agenda-plan-link" onClick={onPlan}>查看周期计划 <Icon name="right" size={16}/></button>}
 </section>
 <div className="calendar-fab">{tools&&<div className="quick-tools" role="group" aria-label="训练快捷操作"><button onClick={()=>{setTools(false);onFree()}} disabled={blocked}><Icon name="play"/>自由训练</button><button onClick={()=>{setTools(false);onAuto()}} disabled={blocked}><Icon name="plan"/>生成计划</button><button onClick={()=>{setTools(false);onLibrary()}}><Icon name="library"/>浏览动作</button></div>}<button className="fab" aria-label={tools?'关闭快捷工具':'展开快捷工具'} aria-expanded={tools} onClick={()=>setTools(v=>!v)}><Icon name={tools?'close':'plus'} size={28}/></button></div>
 </div>
}
