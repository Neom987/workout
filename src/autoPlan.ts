import type { Exercise } from './catalog';
import type { CyclePlan, Line, Profile, Session } from './database';
export const starterExercises:Exercise[]=[
 {slug:'starter-squat',name:'Bodyweight Squat',title:'徒手深蹲',region:'lower',primaryMuscle:'quads',equipment:['bodyweight'],level:'beginner',cues:['双脚自然站立，屈髋屈膝下蹲，保持舒适幅度。','缓慢站起，不强求深度。']},
 {slug:'starter-sit-to-stand',name:'Sit to Stand',title:'坐站练习',region:'lower',primaryMuscle:'quads',equipment:['bodyweight'],level:'beginner',cues:['使用稳固且不会滑动的椅子。','控制坐下和站起的速度。']},
 {slug:'starter-glute-bridge',name:'Glute Bridge',title:'臀桥',region:'lower',primaryMuscle:'glutes',equipment:['bodyweight'],level:'beginner',cues:['仰卧屈膝，脚掌着地。','抬起髋部至舒适位置，再缓慢放下。']},
 {slug:'starter-wall-pushup',name:'Wall Push Up',title:'靠墙俯卧撑',region:'upper',primaryMuscle:'chest',equipment:['bodyweight'],level:'beginner',cues:['面对稳固墙面，双手撑墙。','屈肘靠近墙面，再缓慢推离。']},
 {slug:'starter-pushup',name:'Push Up',title:'俯卧撑',region:'upper',primaryMuscle:'chest',equipment:['bodyweight'],level:'intermediate',cues:['双手撑地，身体保持稳定。','在可控且无痛的幅度内屈肘和推起。']},
 {slug:'starter-bird-dog',name:'Bird Dog',title:'鸟狗式',region:'core',primaryMuscle:'abs',equipment:['bodyweight'],level:'beginner',cues:['四点支撑，缓慢伸出对侧手脚。','保持躯干稳定，左右交替。']},
 {slug:'starter-dead-bug',name:'Dead Bug',title:'死虫式',region:'core',primaryMuscle:'abs',equipment:['bodyweight'],level:'beginner',cues:['仰卧，手臂和屈膝双腿抬起。','缓慢伸展对侧手脚，保持舒适幅度。']},
 {slug:'starter-dumbbell-row',name:'Dumbbell Row',title:'哑铃划船',region:'upper',primaryMuscle:'upperBack',equipment:['dumbbell'],level:'beginner',cues:['使用可控制的轻重量。','将哑铃向躯干方向拉起，再缓慢放下。']},
 {slug:'starter-band-row',name:'Resistance Band Row',title:'弹力带划船',region:'upper',primaryMuscle:'upperBack',equipment:['bands'],level:'beginner',cues:['检查弹力带和固定点牢固。','向身体方向拉动，缓慢还原。']},
 {slug:'starter-dumbbell-curl',name:'Dumbbell Curl',title:'哑铃弯举',region:'upper',primaryMuscle:'biceps',equipment:['dumbbell'],level:'beginner',cues:['上臂保持自然稳定。','屈肘举起哑铃，缓慢放下。']},
 {slug:'starter-band-pull-apart',name:'Band Pull Apart',title:'弹力带水平拉伸',region:'upper',primaryMuscle:'upperBack',equipment:['bands'],level:'beginner',cues:['双手持轻阻力弹力带。','在舒适范围内向两侧拉开，控制还原。']},
];
export const goals=['保持健康','增肌','提高力量','体能基础'] as const;
export type Pattern='squat'|'hinge'|'horizontalPush'|'verticalPush'|'horizontalPull'|'verticalPull'|'core'|'isolation'|'mobility'|'other';
export const patternNames:Record<Pattern,string>={squat:'蹲与腿推',hinge:'髋伸展与后链',horizontalPush:'水平推',verticalPush:'垂直推',horizontalPull:'水平拉',verticalPull:'垂直拉',core:'核心稳定',isolation:'辅助孤立',mobility:'活动度',other:'其他'};
const normalized=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ');
export function movementPattern(e:Exercise):Pattern{
 if(e.movementPattern&&e.movementPattern!=='other'&&Object.hasOwn(patternNames,e.movementPattern))return e.movementPattern;
 const n=normalized(e.name+' '+e.slug);
 if(e.region==='mobility')return 'mobility';
 if(/\b(bird dog|dead bug|plank|pallof|anti rotation|anti extension)\b/.test(n))return 'core';
 if(/\b(squat|squats|sit to stand|leg press|lunge|lunges|step up|step ups)\b/.test(n))return 'squat';
 if(/\b(hip thrust|hip thrusts|bridge|bridges|deadlift|deadlifts|leg curl|leg curls|hamstring curl|hamstring curls|good morning|glute kickback|glute kickbacks)\b/.test(n))return 'hinge';
 if(/\b(pull up|pull ups|chin up|chin ups|pulldown|pull down)\b/.test(n))return 'verticalPull';
 if(/\b(row|rows|rowing)\b/.test(n))return 'horizontalPull';
 if(/\b(overhead press|shoulder press|military press)\b/.test(n))return 'verticalPush';
 if(/\b(push up|push ups|pushups|press up|press ups|bench press|chest press)\b/.test(n))return 'horizontalPush';
 if(/\b(curl|curls|raise|raises|shrug|shrugs|adduction|abduction|extension|extensions|kickback|kickbacks|pull apart|pull aparts|clamshell)\b/.test(n))return 'isolation';
 return 'other';
}
function historyEvidence(e:Exercise,history:Session[]){
 const logs=history.slice(0,8).flatMap(s=>s.lines.filter(l=>l.slug===e.slug));
 const done=logs.flatMap(l=>l.entries??[]).filter(v=>v.done);
 return {done:done.length,hard:done.filter(v=>v.feedback==='hard').length,easy:done.filter(v=>v.feedback==='easy').length,skipped:logs.flatMap(l=>l.entries??[]).filter(v=>v.skipped).length};
}
export function recommendationPool(catalog:Exercise[],profile:Profile,history:Session[]=[]){
 const gear=new Set(['bodyweight',...profile.gear.split(/[;,，、]/).map(s=>s.trim()).filter(Boolean)]);
 const experienced=profile.experience==='有训练经验';
 const recent=[...history].sort((a,b)=>b.finishedAt-a.finishedAt).slice(0,8);
 const map=new Map(catalog.map(e=>[e.slug,e]));
 const excluded=new Set(recent.flatMap(s=>s.lines.filter(l=>l.entries?.some(v=>v.feedback==='pain')).map(l=>l.slug)));
 const patterns=new Set([...excluded].map(slug=>map.get(slug)).filter((e):e is Exercise=>!!e).map(movementPattern));
 return catalog.filter(e=>e.autoEligible!==false&&e.level!=='advanced'&&e.level!=='unspecified'&&(experienced||e.level==='beginner')&&e.equipment.length>0&&e.equipment.every(g=>gear.has(g))&&!excluded.has(e.slug)&&!patterns.has(movementPattern(e))&&!['other','mobility'].includes(movementPattern(e)));
}
export function scoreExercise(e:Exercise,profile:Profile,history:Session[],used:Map<string,number>){
 const h=historyEvidence(e,history);
 const preferred=profile.gear!=='bodyweight'&&e.equipment.some(g=>g!=='bodyweight');
 return (e.slug.startsWith('starter-')?7:0)+(preferred?16:0)+(e.level==='beginner'?8:0)+(e.video?5:0)+(h.done?8:0)+Math.min(3,h.easy)*2-Math.min(4,h.hard)*8-Math.min(4,h.skipped)*5-(used.get(e.slug)??0)*6;
}
export type TrainingFocus='balanced'|'upper'|'lower';
export type PlanPreferences={weekdays?:number[];focus?:TrainingFocus};
export const focusNames:Record<TrainingFocus,string>={balanced:'全身均衡',upper:'上肢优先',lower:'下肢优先'};
export function generateStarterPlan(profile:Profile,catalog:Exercise[],startDate:string,id:string,history:Session[]=[],preferences:PlanPreferences={}):CyclePlan{
 if(profile.restrictions.trim())throw Error('已填写身体限制：自动规则无法确认动作适合性，请先选择经专业人员确认的动作，或使用手动计划。');
 const n=profile.frequency,minutes=profile.minutes;
 if(!Number.isInteger(n)||n<1||n>5||!Number.isFinite(minutes)||minutes<15||minutes>90)throw Error('请选择每周 1–5 天、每次 15–90 分钟。');
 const start=new Date(startDate+'T00:00:00Z');
 if(!Number.isFinite(start.getTime())||!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||start.toISOString().slice(0,10)!==startDate)throw Error('请选择有效日期。');
 const fixed=preferences.weekdays;
 if(fixed?.length&&(fixed.length!==n||new Set(fixed).size!==n||fixed.some(d=>!Number.isInteger(d)||d<0||d>6)))throw Error('请选足 '+n+' 个不同的训练日，或使用均匀安排。');
 const focus=preferences.focus??'balanced';
 const anchor=start.getUTCDay();
 const sorted=[...history].sort((a,b)=>b.finishedAt-a.finishedAt);
 const pool=recommendationPool(catalog,profile,sorted);
 const used=new Map<string,number>(),notes=new Set<string>();
 const sets=minutes>=40&&profile.experience==='有训练经验'?3:2;
 // Five minutes for preparation, conservative work/rest time and transitions.
 const limit=Math.min(7,Math.max(1,Math.floor((minutes-5)/(sets*2+1))));
 const reps=profile.goal==='提高力量'?8:profile.goal==='增肌'?10:profile.goal==='体能基础'?14:12;
 const days=Array.from({length:7},(_,weekday)=>({weekday,title:'休息日',lines:[] as Line[]}));
 const full:Pattern[][]=[['squat','horizontalPush','horizontalPull','hinge','core','verticalPull','isolation'],['hinge','horizontalPull','horizontalPush','squat','core','verticalPush','isolation'],['squat','horizontalPull','horizontalPush','hinge','core','verticalPull','isolation']];
 const lower:Pattern[]=['squat','hinge','core','isolation'];
 const upper:Pattern[]=['horizontalPush','horizontalPull','verticalPush','verticalPull','core','isolation'];
 const schedule=fixed?.length?[...fixed].sort((a,b)=>(a-anchor+7)%7-(b-anchor+7)%7):Array.from({length:n},(_,i)=>(anchor+Math.floor(i*7/n))%7);
 if(n<=3&&schedule.some((d,i)=>schedule[(i+1)%schedule.length]===(d+1)%7))notes.add('所选日期有连续训练；在有替代动作时，尽量不重复前一天的动作。若能错开日期，恢复安排会更宽松。');
 const weekPatterns=new Set<Pattern>();
 const daySelected=new Map<number,Set<string>>();
 schedule.forEach((weekday,i)=>{
  const recovery=n===5&&i===4;
  const upperDay=(i%2===0)===(focus==='upper');
  const band=focus==='upper'?['horizontalPull','core']:focus==='lower'?['hinge','core']:['core','horizontalPull'];
  const focusOrder:Pattern[]=focus==='upper'?['horizontalPush','horizontalPull',i%2===0?'squat':'hinge',i%2===0?'hinge':'squat','core','verticalPush','verticalPull']:
    focus==='lower'?[i%2===0?'squat':'hinge',i%2===0?'hinge':'squat',i%2===0?'horizontalPush':'horizontalPull',i%2===0?'horizontalPull':'horizontalPush','core','isolation']:full[i%3];
  const slots:Pattern[]=n<=3?focusOrder:recovery?band as Pattern[]:upperDay?upper:lower;
  const previous=daySelected.get((weekday+6)%7);
  const adjacent=n<=3&&previous!==undefined;
  const selected=new Set<string>(),muscles=new Set<string>();const lines:Line[]=[];
  for(const slot of slots){
   if(lines.length>=limit||(recovery&&lines.length>=2))break;
   let candidates=pool.filter(e=>movementPattern(e)===slot&&!selected.has(e.slug)&&(slot!=='isolation'||n<=3||e.region===(upperDay?'upper':'lower')));
   if(!candidates.length&&slot==='verticalPull')candidates=pool.filter(e=>movementPattern(e)==='horizontalPull'&&!selected.has(e.slug));
   if(!candidates.length&&slot==='verticalPush')candidates=pool.filter(e=>movementPattern(e)==='horizontalPush'&&!selected.has(e.slug));
   if(!candidates.length)continue;
   if(previous&&candidates.some(e=>!previous.has(e.slug)))candidates=candidates.filter(e=>!previous.has(e.slug));
   const rank=(e:Exercise)=>scoreExercise(e,profile,sorted,used)-(muscles.has(e.primaryMuscle)?6:0);
   candidates.sort((a,b)=>rank(b)-rank(a)||a.slug.localeCompare(b.slug));
   const e=candidates[0],pattern=movementPattern(e);
   selected.add(e.slug);muscles.add(e.primaryMuscle);used.set(e.slug,(used.get(e.slug)??0)+1);weekPatterns.add(pattern);
   const h=historyEvidence(e,sorted);
   const targetReps=pattern==='core'?6:Math.max(6,reps-(h.hard>=2?2:0)-(recovery?2:0));
   const count=recovery||adjacent&&lines.length>=2?1:sets;
   lines.push({slug:e.slug,sets:count,reps:targetReps+' 次'+(pattern==='core'?'（按动作要求）':''),completed:0,entries:Array.from({length:count},()=>({done:false,targetReps})),recommendationReason:patternNames[pattern]+'；符合器械和经验'+(h.hard>=2?'；历史吃力，降低目标次数':h.done?'；参考训练记录':'；保守起始负荷'),alternatives:candidates.slice(1,4).map(a=>a.slug)});
  }
  if(!lines.length)throw Error('至少一个训练日缺少符合约束的动作。试试减少训练天数、调整侧重，或选择你实际能使用的器械。');
  daySelected.set(weekday,selected);
  const actual=lines.map(l=>pool.find(e=>e.slug===l.slug)!);
  const hasUpper=actual.some(e=>e.region==='upper'),hasLower=actual.some(e=>e.region==='lower');
  const title=recovery?'轻量练习':hasUpper&&hasLower?(n<=3?'全身训练 '+String.fromCharCode(65+i):'混合训练'):hasUpper?'上肢训练':hasLower?(actual.some(e=>e.region==='core')?'下肢与核心':'下肢训练'):'核心练习';
  days[weekday]={weekday,title,lines};
 });
 if(!weekPatterns.has('horizontalPull')&&!weekPatterns.has('verticalPull'))notes.add(pool.some(e=>['horizontalPull','verticalPull'].includes(movementPattern(e)))?'所选时长或侧重没有排入拉类动作；可增加单次时长或改为全身均衡。':'当前器械、动作资格或历史反馈下没有合格的拉类动作，计划未补足这一项。');
 if(!weekPatterns.has('squat')&&!weekPatterns.has('hinge'))notes.add('本周没有找到可安排的下肢动作，请核对器械和训练侧重。');
 if(!weekPatterns.has('horizontalPush')&&!weekPatterns.has('verticalPush'))notes.add('本周未安排推类动作，请核对器械、训练侧重和时长。');
 return {id,name:profile.goal+' · '+n+' 天计划',version:0,startDate,weeks:4,active:true,updatedAt:0,progression:'adaptive-v1',days,recommendationNotes:[...notes]};
}
