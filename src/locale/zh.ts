import first from './zh-exercises-01.json' with {type:'json'};
import second from './zh-exercises-02.json' with {type:'json'};
import third from './zh-exercises-03.json' with {type:'json'};
export const translations:Record<string,string>={...first,...second,...third};
// Match both stable source ID and exact source name; changed names require retranslation.
export function sourceKey(id:string,name:string){
 let hash=2166136261;
 for(const byte of new TextEncoder().encode(id.trim()+'|'+name.trim()))hash=Math.imul(hash^byte,16777619)>>>0;
 return hash.toString(16).padStart(8,'0');
}
export function chineseTitle(id:string,name:string){return translations[sourceKey(id,name)];}
export const hasChinese=(s:string)=>/[\u3400-\u9fff]/.test(s);
export const typeNames:Record<string,string>={CALISTHENIC:'自重健身',STRENGTH:'力量训练',STRETCHING:'拉伸',CARDIO:'有氧训练',PLYOMETRICS:'爆发力训练',CROSSFIT:'综合体能训练',STRONGMAN:'大力士训练',POWERLIFTING:'力量举',WEIGHTLIFTING:'举重',MOBILITY:'活动度训练',WARMUP:'热身',WARM_UP:'热身',BALANCE:'平衡训练',UNKNOWN:'未标注类型'};
export const mechanicsNames:Record<string,string>={COMPOUND:'复合动作',ISOLATION:'孤立动作',NA:'未标注',BARBELL:'杠铃类（原始分类）',PLYOMETRICS:'爆发力类（原始分类）'};
export const typeLabel=(id:string)=>typeNames[id]??'其他训练类型';
export const mechanicsLabel=(id:string)=>mechanicsNames[id]??'未标注动作机制';
