import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {starterExercises,generateStarterPlan,movementPattern,recommendationPool} from '../src/autoPlan.ts';
import {normalizeExercise,unifyCatalog} from '../src/exerciseMedia.ts';
const file=new URL('../public/workout-cool/catalog.json',import.meta.url);
const profile={id:'local',goal:'增肌',experience:'初学',gear:'bodyweight,dumbbell',restrictions:'',frequency:3,minutes:45};
test('every published record has a reference source and motion classification',{skip:!existsSync(file)},()=>{
 const {schemaVersion,entries}=JSON.parse(readFileSync(file,'utf8'));
 assert.equal(schemaVersion,1);
 assert.ok(entries.length>=1112);
 assert.equal(new Set(entries.map(e=>e.slug)).size,entries.length);
 const missing=entries.filter(e=>!e.reference?.url||!e.reference.source||!e.reference.sourceUrl||!e.movementPattern);
 assert.deepEqual(missing.map(e=>e.slug),[]);
 for(const e of entries){
   if(e.reference.url.startsWith('./'))assert.ok(existsSync(new URL('../public/'+e.reference.url.slice(2),import.meta.url)),e.slug);
   if(e.reference.second)assert.ok(existsSync(new URL('../public/'+e.reference.second.slice(2),import.meta.url)),e.slug);
 }
 const types=entries.reduce((m,e)=>(m[e.reference.kind]=(m[e.reference.kind]??0)+1,m),{});
 console.log('CATALOG REFERENCE COVERAGE',JSON.stringify({total:entries.length,covered:entries.length,types}));
});
test('one normalized record per original slug, retain custom Chinese titles',()=>{
 const original=starterExercises[0];const local={...original,title:'用户名称'};
 const merged=unifyCatalog([local],[original]);
 assert.equal(merged.length,1);assert.equal(merged[0].title,'用户名称');
 assert.equal(merged[0].reference.kind,'photo');
 assert.equal(merged[0].movementPattern,'squat');
});
test('algorithm uses movement patterns and refuses unreviewed difficulty, unsuitable equipment and pain history',()=>{
 const known=starterExercises.map(normalizeExercise);
 const unsafe={...known[0],slug:'unsafe',autoEligible:false};
 const advanced={...known[0],slug:'advanced',level:'advanced'};
 const unavailable={...known[0],slug:'unavailable',equipment:['machine']};
 const painful={id:'s',target:'test',finishedAt:Date.now(),lines:[{slug:'starter-squat',sets:1,reps:'10 次',completed:1,entries:[{done:true,feedback:'pain'}]}]};
 const pool=recommendationPool([...known,unsafe,advanced,unavailable],profile,[painful]);
 assert.ok(pool.every(e=>!['unsafe','advanced','unavailable'].includes(e.slug)&&movementPattern(e)!=='squat'));
 const plan=generateStarterPlan(profile,[...known,unsafe,advanced,unavailable],'2026-11-29','p',[painful]);
 const lines=plan.days.flatMap(d=>d.lines);
 assert.ok(lines.every(l=>pool.some(e=>e.slug===l.slug)&&l.recommendationReason));
 assert.equal(plan.days.filter(d=>d.lines.length).length,3);
});
test('45-minute plan balances available push, pull and lower-body movements, with bounded duration and safe alternatives',()=>{
 const catalog=starterExercises.map(normalizeExercise);
 const plan=generateStarterPlan(profile,catalog,'2026-11-29','p');
 for(const day of plan.days.filter(d=>d.lines.length)){
  assert.equal(new Set(day.lines.map(l=>l.slug)).size,day.lines.length);
  const patterns=new Set(day.lines.map(l=>movementPattern(catalog.find(e=>e.slug===l.slug))));
  assert.ok(patterns.has('horizontalPush')&&patterns.has('horizontalPull'));
  assert.ok(patterns.has('squat')||patterns.has('hinge'));
  assert.ok(day.lines.reduce((n,l)=>n+l.sets*2.5+1,5)<=profile.minutes);
  assert.ok(day.lines.every(l=>l.recommendationReason&&l.alternatives.every(a=>catalog.some(e=>e.slug===a&&movementPattern(e)===movementPattern(catalog.find(x=>x.slug===l.slug))))));
 }
});
