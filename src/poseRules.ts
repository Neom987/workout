// Experimental geometry only: no medical or exercise-safety judgments.
export type Point={x:number;y:number;z?:number;visibility?:number;presence?:number};
export type RuleName='squat'|'pushup'|'lunge'|'curl'|'raise'|'press'|'bridge'|'plank';
export const poseRules:Record<RuleName,{label:string;view:string;high:number;low:number;reverse?:boolean;hold?:boolean}> = {
 squat:{label:'徒手深蹲',view:'侧面',high:155,low:105},
 pushup:{label:'俯卧撑',view:'侧面',high:155,low:105},
 lunge:{label:'弓步蹲',view:'侧面（固定前腿）',high:155,low:105},
 curl:{label:'哑铃弯举',view:'侧面',high:145,low:65},
 raise:{label:'哑铃侧平举',view:'正面',high:70,low:25,reverse:true},
 press:{label:'哑铃肩推',view:'正面',high:155,low:100,reverse:true},
 bridge:{label:'臀桥',view:'侧面',high:150,low:120,reverse:true},
 plank:{label:'平板支撑',view:'侧面',high:155,low:145,hold:true},
};
const valid=(p:Point|undefined)=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>.015&&p.x<.985&&p.y>.015&&p.y<.985&&(p.visibility??0)>=.7&&(p.presence??1)>=.7;
export function angle(a:Point,b:Point,c:Point,aspect=1){
 const x=(a.x-b.x)*aspect,y=a.y-b.y,u=(c.x-b.x)*aspect,v=c.y-b.y;
 const denominator=Math.hypot(x,y)*Math.hypot(u,v);
 if(denominator<1e-6)return NaN;
 return Math.acos(Math.max(-1,Math.min(1,(x*u+y*v)/denominator)))*180/Math.PI;
}
const pairs:Record<RuleName,number[][]>={squat:[[23,25,27],[24,26,28]],pushup:[[11,13,15],[12,14,16]],lunge:[[23,25,27],[24,26,28]],curl:[[11,13,15],[12,14,16]],raise:[[23,11,13],[24,12,14]],press:[[11,13,15],[12,14,16]],bridge:[[11,23,25],[12,24,26]],plank:[[11,23,27],[12,24,28]]};
export function measure(rule:RuleName,points:Point[],aspect:number){
 const sides=pairs[rule].map(ids=>({ids,confidence:Math.min(...ids.map(i=>points[i]?.visibility??0))})).filter(s=>s.ids.every(i=>valid(points[i])));
 if(!sides.length)return null;
 if((rule==='raise'||rule==='press')&&sides.length!==2)return null;
 const values=sides.map(s=>angle(points[s.ids[0]],points[s.ids[1]],points[s.ids[2]],aspect));
 if(values.some(v=>!Number.isFinite(v)))return null;
 if(rule==='raise'||rule==='press')return {value:values.reduce((a,b)=>a+b,0)/values.length,side:'both',difference:Math.abs(values[0]-values[1])};
 const best=sides.reduce((a,b)=>a.confidence>=b.confidence?a:b);
 return {value:angle(points[best.ids[0]],points[best.ids[1]],points[best.ids[2]],aspect),side:String(best.ids[0]),difference:0};
}
export type Counter={count:number;phase:'waiting'|'ready'|'moved';filtered:number|null;last:number;side:string;holdMs:number;timestamp:number;streak:number;candidate:'ready'|'moved'|''};
export const newCounter=():Counter=>({count:0,phase:'waiting',filtered:null,last:0,side:'',holdMs:0,timestamp:0,streak:0,candidate:''});
export function advance(state:Counter,rule:RuleName,m:ReturnType<typeof measure>,now:number):Counter{
 const cfg=poseRules[rule];
 if(!m||now-state.timestamp>500||state.side&&m.side!==state.side){
  return {...state,phase:'waiting',filtered:m?.value??null,side:m?.side??'',timestamp:now,streak:0,candidate:''};
 }
 const value=state.filtered==null?m.value:state.filtered*.55+m.value*.45;
 const base={...state,filtered:value,timestamp:now,side:m.side};
 if(cfg.hold)return {...base,holdMs:state.holdMs+(value>=cfg.high?Math.min(150,Math.max(0,now-state.timestamp)):0)};
 const ready=cfg.reverse?value<=cfg.low:value>=cfg.high;
 const moved=cfg.reverse?value>=cfg.high:value<=cfg.low;
 const candidate=ready?'ready':moved?'moved':'';
 const streak=candidate&&candidate===state.candidate?state.streak+1:candidate?1:0;
 const next:Counter={...base,candidate,streak};
 if(streak<2)return next;
 if(state.phase==='waiting'&&ready)return {...next,phase:'ready'};
 if(state.phase==='ready'&&moved)return {...next,phase:'moved'};
 if(state.phase==='moved'&&ready&&now-state.last>=650)return {...next,phase:'ready',last:now,count:state.count+1};
 return next;
}
