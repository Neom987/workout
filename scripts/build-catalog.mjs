import {readFile,writeFile,stat} from 'node:fs/promises';
import {catalog} from '../src/catalog.ts';
import {starterExercises} from '../src/autoPlan.ts';
import {importWorkoutCool} from '../src/importWorkoutCool.ts';
import {unifyCatalog} from '../src/exerciseMedia.ts';
const rows=importWorkoutCool(await readFile(new URL('../public/workout-cool/catalog.csv',import.meta.url),'utf8'));
const entries=unifyCatalog(catalog,starterExercises,rows);
const kinds={};const missing=[];
for(const e of entries){
 const r=e.reference;
 if(!r?.url||!r.source||!r.sourceUrl){missing.push(e.slug);continue;}
 kinds[r.kind]=(kinds[r.kind]??0)+1;
 for(const p of [r.url,r.second].filter(Boolean)){
  if(p.startsWith('./')){const file=await stat(new URL('../public/'+p.slice(2),import.meta.url));if(!file.isFile()||file.size<100)throw Error('Invalid local image: '+p);}
  else if(!/^https:\/\/(?:img\.youtube\.com|i\.ytimg\.com)\/vi\/[\w-]{11}\/[\w-]+\.jpg$/.test(p))throw Error('Unexpected remote image: '+p);
 }
}
const report={schemaVersion:1,total:entries.length,workoutCool:rows.length,covered:entries.length-missing.length,kinds,missing,remoteContentVerified:false};
await writeFile(new URL('../public/workout-cool/catalog-audit.json',import.meta.url),JSON.stringify(report,null,2));
if(missing.length)throw Error('Catalog has missing references: '+missing.join(','));
await writeFile(new URL('../public/workout-cool/catalog.json',import.meta.url),JSON.stringify({schemaVersion:1,entries}));
console.log('UNIFIED CATALOG '+JSON.stringify(report));
