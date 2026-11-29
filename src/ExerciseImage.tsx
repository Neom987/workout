import {useState} from 'react';
import type {Exercise} from './catalog';
export function ExerciseImage({item,compact=false}:{item?:Exercise;compact?:boolean}){
 const ref=item?.reference;const [failed,setFailed]=useState('');const [second,setSecond]=useState(false);
 const url=second&&ref?.second?ref.second:ref?.url;
 return <div className={'exercise-visual'+(compact?' compact':'')} data-missing={!url||failed===url}>
 {url&&failed!==url?<img src={url} alt={(item?.title??'动作')+'参考图'} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(url)}/>:<span className="media-unavailable">参考图暂不可用</span>}
 {!compact&&ref&&<div className="image-credit"><a href={ref.sourceUrl} target="_blank" rel="noopener noreferrer">{ref.source==='Free Exercise DB'?'开放健身动作库（Free Exercise DB）':ref.source}</a>{ref.second&&<button className="secondary" onClick={()=>setSecond(v=>!v)}>{second?'起始姿势':'下一姿势'}</button>}</div>}
 </div>;
}
