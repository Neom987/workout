import type {Exercise} from './catalog';
import {movementPattern} from './autoPlan.ts';
import {chineseTitle,hasChinese} from './locale/zh.ts';
import zhCues from './locale/zh-cues.json' with {type:'json'};
export type ReferenceMedia={url:string;source:string;sourceUrl:string;kind:'video-thumbnail'|'video-frame'|'photo'|'diagram';second?:string};
const photos:Record<string,string>={'starter-squat':'Bodyweight_Squat','starter-glute-bridge':'Butt_Lift_Bridge','starter-pushup':'Pushups','starter-dead-bug':'Dead_Bug','starter-dumbbell-row':'Bent_Over_Two-Dumbbell_Row','starter-dumbbell-curl':'Dumbbell_Bicep_Curl','starter-band-pull-apart':'Band_Pull_Apart','workout-cool:cmbw9zxxy05ez9kv1iaw0ta4h':'Stomach_Vacuum'};
const drawings=new Set(['starter-bird-dog','starter-wall-pushup','starter-sit-to-stand']);
export function normalizeExercise(e:Exercise):Exercise{
 let reference:ReferenceMedia|null=null;
 if(photos[e.slug]){const id=photos[e.slug],stem='./reference-images/'+id;reference={url:stem+'-0.jpg',second:stem+'-1.jpg',source:'Free Exercise DB',sourceUrl:'https://github.com/yuhonas/free-exercise-db/tree/main/exercises/'+id,kind:'photo'};}
 else if(e.video)reference={url:'./reference-images/'+e.slug+'.jpg',source:'内置示范视频截帧',sourceUrl:'./media/'+e.slug+'.mp4',kind:'video-frame'};
 else if(drawings.has(e.slug))reference={url:'./reference-images/'+e.slug+'.svg',source:'原创姿势示意图（非真人照片）',sourceUrl:'./reference-images/sources.txt',kind:'diagram'};
 else if(e.slug==='starter-band-row')reference={url:'https://img.youtube.com/vi/ZVLID9nTwL0/hqdefault.jpg',source:'Workout.cool 坐姿弹力带划船视频封面',sourceUrl:'https://www.youtube.com/watch?v=ZVLID9nTwL0',kind:'video-thumbnail'};
 else if(e.imageUrl)reference={url:e.imageUrl,source:e.imageSource??'导入的参考图',sourceUrl:e.videoUrl??e.imageUrl,kind:'video-thumbnail'};
 const translated=e.slug.startsWith('workout-cool:')?chineseTitle(e.slug.slice('workout-cool:'.length),e.name):undefined;
 const localCues=(zhCues as Record<string,string[]>)[e.slug];
 return {...e,title:translated??e.title,translationStatus:translated?'translated':hasChinese(e.title)?'source-zh':'untranslated',...(localCues?{cues:localCues}:{}),reference,movementPattern:movementPattern(e)};
}
export function unifyCatalog(...sources:Exercise[][]):Exercise[]{
 const entries=new Map<string,Exercise>();
 for(const source of sources)for(const item of source){
  const previous=entries.get(item.slug);
  const merged=previous?{...previous,...item,title:/[\u3400-\u9fff]/.test(previous.title)?previous.title:item.title,cues:previous.cues.length?previous.cues:item.cues}:item;
  entries.set(item.slug,normalizeExercise(merged));
 }
 return [...entries.values()];
}
