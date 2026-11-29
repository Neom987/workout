import {readFile,writeFile,stat} from 'node:fs/promises';
import {catalog} from '../src/catalog.ts';
import {starterExercises} from '../src/autoPlan.ts';
import {importWorkoutCool} from '../src/importWorkoutCool.ts';
import {unifyCatalog} from '../src/exerciseMedia.ts';
import {translations,sourceKey,hasChinese} from '../src/locale/zh.ts';
const rows=importWorkoutCool(await readFile(new URL('../public/workout-cool/catalog.csv',import.meta.url),'utf8'));
const entries=unifyCatalog(catalog,starterExercises,rows);
const kinds={};const missing=[];
const keys=rows.map(e=>sourceKey(e.slug.slice('workout-cool:'.length),e.name));
if(new Set(keys).size!==keys.length)throw Error('Source translation key collision');
const untranslated=entries.filter(e=>!hasChinese(e.title)||e.translationStatus==='untranslated'||(e.slug.startsWith('workout-cool:')&&e.translationStatus!=='translated'));
if(untranslated.length)throw Error('Untranslated source records: '+JSON.stringify(untranslated.map(e=>[e.slug,e.name])));
if(Object.keys(translations).length!==1044)throw Error('Incomplete source translation dictionary');
if(entries.some(e=>e.cues.some(c=>!hasChinese(c))))throw Error('Non-Chinese action cue in published catalog');
console.log('CHINESE LOCALIZATION '+JSON.stringify({total:entries.length,translated:entries.length,sourceTranslations:rows.length,withChineseCues:entries.filter(e=>e.cues.length).length,cues:entries.reduce((n,e)=>n+e.cues.length,0),withoutSourceCues:entries.filter(e=>!e.cues.length).length}));
for(const e of entries){
 const r=e.reference;
 if(!r?.url||!r.source||!r.sourceUrl){missing.push(e.slug);continue;}
 kinds[r.kind]=(kinds[r.kind]??0)+1;
 for(const p of [r.url,r.second].filter(Boolean)){
  if(p.startsWith('./')){const file=await stat(new URL('../public/'+p.slice(2),import.meta.url));if(!file.isFile()||file.size<100)throw Error('Invalid local image: '+p);}
  else if(!/^https:\/\/(?:img\.youtube\.com|i\.ytimg\.com)\/vi\/[\w-]{11}\/[\w-]+\.jpg$/.test(p))throw Error('Unexpected remote image: '+p);
 }
}
const report={schemaVersion:1,total:entries.length,workoutCool:rows.length,covered:entries.length-missing.length,kinds,missing,remoteContentVerified:false,chineseNames:entries.length,untranslated:[]};
await writeFile(new URL('../public/workout-cool/catalog-audit.json',import.meta.url),JSON.stringify(report,null,2));
if(missing.length)throw Error('Catalog has missing references: '+missing.join(','));
await writeFile(new URL('../public/workout-cool/catalog.json',import.meta.url),JSON.stringify({schemaVersion:1,entries}));
console.log('UNIFIED CATALOG '+JSON.stringify(report));
