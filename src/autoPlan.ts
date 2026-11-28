import type { Exercise } from './catalog';
import type { CyclePlan, Line, Profile } from './database';
type Pattern = 'legs'|'hips'|'push'|'pull'|'core'|'arms'|'shoulders';
const templates:Record<Pattern,string[]> = {
 legs:['leg-press','barbell-back-squat','starter-squat','starter-sit-to-stand'],
 hips:['seated-leg-curl','barbell-hip-thrust','starter-glute-bridge'],
 push:['dumbbell-bench-press','incline-bench-press','starter-wall-pushup','starter-pushup'],
 pull:['seated-cable-row','machine-t-bar-row','lat-pull-down','starter-dumbbell-row','starter-band-row'],
 core:['starter-bird-dog','starter-dead-bug'],
 arms:['standing-barbell-curl','starter-dumbbell-curl'],
 shoulders:['dumbbell-lateral-raise','starter-band-pull-apart'],
};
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
export function generateStarterPlan(profile:Profile,catalog:Exercise[],startDate:string,id:string):CyclePlan{
 if(profile.restrictions.trim())throw Error('已填写身体限制：自动规则无法确认动作适合性，请先选择经专业人员确认的动作，或使用手动计划。');
 const n=profile.frequency,minutes=profile.minutes;
 if(!Number.isInteger(n)||n<1||n>5||!Number.isFinite(minutes)||minutes<15||minutes>90)throw Error('请选择每周 1–5 天、每次 15–90 分钟。');
 const start=new Date(startDate+'T12:00:00');if(!Number.isFinite(start.getTime()))throw Error('请选择有效日期。');
 const gear=new Set(['bodyweight',...profile.gear.split(/[;,，、]/).map(s=>s.trim())]);
 const candidates=new Map(catalog.map(e=>[e.slug,e]));
 const isBeginner=profile.experience!=='有训练经验';
 const usable=(e:Exercise)=>e.equipment.length>0&&e.equipment.every(g=>gear.has(g))&&(e.level==='beginner'||(!isBeginner&&e.level==='intermediate'));
 const max=Math.min(6,Math.max(3,Math.floor((minutes-5)/6)));
 const sets=minutes>=40&&!isBeginner?3:2;
 const reps=profile.goal==='提高力量'?8:profile.goal==='增肌'?10:12;
 const days=Array.from({length:7},(_,weekday)=>({weekday,title:'休息日',lines:[] as Line[]}));
 const schedule=Array.from({length:n},(_,i)=>(start.getDay()+Math.floor(i*7/n))%7);
 schedule.forEach((weekday,i)=>{
   const sequence:Pattern[]=n<=3?['legs','push','hips','pull','core','shoulders']:i%2===0?['legs','hips','core','pull']:['push','pull','shoulders','arms','core'];
   const selected=new Set<string>();const lines:Line[]=[];
   for(const pattern of sequence){
     const e=templates[pattern].map(s=>candidates.get(s)).find((e):e is Exercise=>!!e&&usable(e)&&!selected.has(e.slug));
     if(!e)continue;selected.add(e.slug);
     const targetReps=e.slug==='starter-bird-dog'||e.slug==='starter-dead-bug'?6:reps;
     lines.push({slug:e.slug,sets,reps:targetReps+' 次'+(targetReps===6?'（每侧）':''),completed:0,entries:Array.from({length:sets},()=>({done:false,targetReps}))});
     if(lines.length>=max)break;
   }
   if(!lines.length)throw Error('没有匹配的动作，请调整器械或手动编辑。');
   days[weekday]={weekday,title:n<=3?'全身训练':i%2===0?'下肢与核心':'上肢与核心',lines};
 });
 return {id,name:profile.goal+' · '+n+' 天计划',version:0,startDate,weeks:4,active:true,updatedAt:0,days};
}
