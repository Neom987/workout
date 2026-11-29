import type { Plan, Line, SetEntry, Session, CyclePlan } from './database';
export const RULE_VERSION='2.2.2';
export type Suggestion={slug:string;setIndex:number;before:number;after:number;reason:string;scope:'set'|'session'|'cycle'};
const entries=(line:Line):SetEntry[]=>Array.from({length:line.sets},(_,i)=>line.entries?.[i]??{done:i<line.completed});
const target=(line:Line,e:SetEntry)=>e.targetReps??Number(line.reps.match(/\d+/)?.[0]??0);
export function suggest(plan:Plan,scope:'set'|'session'='set'):Suggestion[] {
 if(plan.pain||plan.lines.some(l=>entries(l).some(e=>e.feedback==='pain')))return [];
 const result:Suggestion[]=[];
 for(const line of plan.lines){
 const sets=entries(line);
 for(let i=sets.length-1;i>=0;i--){
 const done=sets[i];if(!done.done)continue;
 const expected=target(line,done);
 if(!(expected>1)||done.reps==null)break;
 if(done.feedback!=='hard'&&!(done.feedback==='normal'&&done.reps<expected))break;
 for(let j=i+1;j<sets.length;j++){
 const next=sets[j];if(next.done||next.skipped)continue;
 const before=target(line,next),after=Math.max(1,Math.min(before-1,done.reps));
 if(before>after&&!plan.adjustments?.some(a=>a.slug===line.slug&&a.setIndex===j&&a.status!=='undone')){
 result.push({slug:line.slug,setIndex:j,before,after,reason:'上一组实际表现或反馈显示吃力，建议降低目标次数并充分休息。',scope});
 }
 if(scope==='set')break;
 }
 break;
 }
 }
 return result;
}
export function applySuggestion(plan:Plan,s:Suggestion,accept:boolean):Plan {
 if(plan.pain||plan.lines.some(l=>entries(l).some(e=>e.feedback==='pain')))return plan;
 if(!suggest(plan,'session').some(x=>x.slug===s.slug&&x.setIndex===s.setIndex&&x.before===s.before&&x.after===s.after))return plan;
 const line=plan.lines.find(l=>l.slug===s.slug);if(!line)return plan;
 const e=entries(line)[s.setIndex];if(!e||e.done||e.skipped||target(line,e)!==s.before||!Number.isInteger(s.after)||s.after<1||s.after>=s.before)return plan;
 const log={id:crypto.randomUUID(),slug:s.slug,setIndex:s.setIndex,before:s.before,after:s.after,reason:RULE_VERSION+' · '+s.reason,at:Date.now(),status:accept?'accepted' as const:'rejected' as const};
 return {...plan,adjustments:[...(plan.adjustments??[]),log],lines:accept?plan.lines.map(l=>l.slug===s.slug?{...l,entries:entries(l).map((x,i)=>i===s.setIndex?{...x,targetReps:s.after}:x)}:l):plan.lines};
}
export function undoSuggestion(plan:Plan,id:string):Plan {
 const log=plan.adjustments?.find(a=>a.id===id&&a.status==='accepted');if(!log)return plan;
 const line=plan.lines.find(l=>l.slug===log.slug);if(!line)return plan;
 const e=entries(line)[log.setIndex];if(!e||e.done||e.skipped||target(line,e)!==log.after)return plan;
 if(plan.adjustments?.some(a=>a.status==='accepted'&&a.slug===log.slug&&a.setIndex===log.setIndex&&a.at>log.at))return plan;
 return {...plan,adjustments:plan.adjustments?.map(a=>a.id===id?{...a,status:'undone'}:a),lines:plan.lines.map(l=>l.slug===log.slug?{...l,entries:entries(l).map((x,i)=>i===log.setIndex?{...x,targetReps:log.before}:x)}:l)};
}
export function cycleSuggestions(cycle:CyclePlan,history:Session[]) {
 const output:{weekday:number;slug:string;before:number;after:number;reason:string}[]=[];
 for(const day of cycle.days)for(const line of day.lines){
 const logs=history.filter(s=>s.cycleId===cycle.id&&s.cycleVersion===cycle.version&&s.lines.some(l=>l.slug===line.slug&&entries(l).some(e=>e.done))).sort((a,b)=>b.finishedAt-a.finishedAt).slice(0,3);
 if(logs.length<3||logs.some(s=>s.pain||s.lines.some(l=>entries(l).some(e=>e.feedback==='pain'))))continue;
 const hard=logs.every(s=>s.lines.filter(l=>l.slug===line.slug).some(l=>entries(l).some(e=>e.done&&e.feedback==='hard')));
 const before=target(line,entries(line)[0]??{done:false});if(hard&&before>1)output.push({weekday:day.weekday,slug:line.slug,before,after:before-1,reason:'最近三次同动作均反馈吃力，建议降低后续目标次数。'});
 }
 return output;
}
