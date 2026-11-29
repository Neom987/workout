import {useState} from 'react';
import type {Exercise} from './catalog';
const starterPhotos:Record<string,string>={'starter-squat':'Bodyweight_Squat','starter-glute-bridge':'Butt_Lift_Bridge','starter-pushup':'Pushups','starter-dead-bug':'Dead_Bug','starter-dumbbell-row':'Bent_Over_Two-Dumbbell_Row','starter-dumbbell-curl':'Dumbbell_Bicep_Curl','starter-band-pull-apart':'Band_Pull_Apart'};
const starterDrawings=new Set(['starter-bird-dog','starter-wall-pushup','starter-sit-to-stand']);
export function exerciseImage(item:Exercise|undefined):{url:string;source:string;second?:string}|undefined{
 if(!item)return;
 if(item.imageUrl)return {url:item.imageUrl,source:item.imageSource??'导入的参考图',...(item.slug==='workout-cool:cmbw9zxxy05ez9kv1iaw0ta4h'?{second:'./reference-images/Stomach_Vacuum-1.jpg'}:{})};
 if(item.video)return {url:'./reference-images/'+item.slug+'.jpg',source:'内置示范视频截帧'};
 if(starterPhotos[item.slug]){const stem='./reference-images/'+starterPhotos[item.slug];return {url:stem+'-0.jpg',second:stem+'-1.jpg',source:'Free Exercise DB'};}
 if(item.slug==='starter-band-row')return {url:'https://img.youtube.com/vi/ZVLID9nTwL0/hqdefault.jpg',source:'Workout.cool 坐姿弹力带划船视频封面'};
 if(starterDrawings.has(item.slug))return {url:'./reference-images/'+item.slug+'.svg',source:'自制动作姿势示意图（非真人照片）'};
}
export function ExerciseImage({item,compact=false}:{item?:Exercise;compact?:boolean}){
 const ref=exerciseImage(item);const [failed,setFailed]=useState('');const [second,setSecond]=useState(false);
 const url=second&&ref?.second?ref.second:ref?.url;
 return <div className={'exercise-visual'+(compact?' compact':'')} data-missing={!url||failed===url}>
 {url&&failed!==url?<img src={url} alt={(item?.title??'动作')+'参考图'} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(url)}/>:<span className="media-unavailable">参考图暂不可用</span>}
 {!compact&&ref&&<div className="image-credit"><span>{ref.source}</span>{ref.second&&<button className="secondary" onClick={()=>setSecond(v=>!v)}>{second?'起始姿势':'下一姿势'}</button>}</div>}
 </div>;
}
