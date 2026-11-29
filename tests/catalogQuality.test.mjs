import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {importWorkoutCool,classifyDifficulty,regradeLegacyExercise} from '../src/importWorkoutCool.ts';
import {suggest,applySuggestion,cycleSuggestions} from '../src/trainingDecision.ts';
const input=(englishName,equipment,types=['STRENGTH'],mechanics=['COMPOUND'])=>({name:englishName,englishName,equipment,primaryMuscle:'quads',types,mechanics});
test('conservative level rules distinguish movement complexity',()=>{
 const squat=classifyDifficulty(input('Bodyweight Squat',['bodyweight']));
 assert.equal(squat.level,'beginner');assert.equal(squat.autoEligible,true);
 const barbell=classifyDifficulty(input('Barbell Front Squat',['barbell']));
 assert.equal(barbell.level,'intermediate');assert.equal(barbell.autoEligible,false);
 for(const n of ['Pistol Squat','Ring Handstand','Muscle Up','Single-Arm Push-Up','Barbell Snatch','Weighted Pull-Up']){
  const g=classifyDifficulty(input(n,['bodyweight']));assert.equal(g.level,'advanced',n);assert.equal(g.autoEligible,false,n);
 }
 const incomplete=classifyDifficulty(input('Squat',[]));assert.equal(incomplete.level,'unspecified');assert.equal(incomplete.autoEligible,false);
});
test('explicit grades have provenance but cannot bypass high-risk rule',()=>{
 assert.equal(classifyDifficulty({...input('Machine Leg Press',['machine']),sourceLevel:'beginner'}).levelSource,'source');
 assert.equal(classifyDifficulty({...input('Ring Handstand',['bodyweight']),sourceLevel:'beginner'}).autoEligible,false);
});
test('legacy imported unknowns are regraded and not automatically recommended',()=>{
 const item={slug:'workout-cool:test',name:'Ring Handstand',alternateName:'Equilibre',equipment:['bodyweight'],primaryMuscle:'shoulders',level:'unspecified'};
 const e=regradeLegacyExercise(item);assert.equal(e.level,'advanced');assert.equal(e.autoEligible,false);
});
test('entire synced catalog has evidence, safe recommendation gating and bounded missing fields',{skip:!existsSync(new URL('../public/workout-cool/catalog.csv',import.meta.url))},()=>{
 const rows=importWorkoutCool(readFileSync(new URL('../public/workout-cool/catalog.csv',import.meta.url),'utf8'));
 const counts={beginner:0,intermediate:0,advanced:0,unspecified:0};let auto=0;
 for(const row of rows){
  assert.ok(Object.hasOwn(counts,row.level),row.slug);counts[row.level]++;
  assert.ok(row.levelReason&&row.levelSource&&row.levelRuleVersion,row.slug);
  if(row.autoEligible){auto++;assert.equal(row.level,'beginner');assert.ok(row.equipment.length);assert.notEqual(row.primaryMuscle,'unspecified');}
  if(row.level==='advanced'||row.level==='unspecified')assert.equal(row.autoEligible,false);
 }
 assert.ok(rows.length>=1044);assert.ok(counts.unspecified/rows.length<.15);assert.ok(counts.advanced>0);assert.ok(auto>0);
 console.log('CATALOG QUALITY',JSON.stringify({total:rows.length,counts,autoEligible:auto,estimated:rows.filter(r=>r.levelSource==='estimated').length,source:rows.filter(r=>r.levelSource==='source').length}));
});
test('single feedback cannot repeatedly reduce same future set; stale decision is rejected',()=>{
 const p={id:'p',target:'test',lines:[{slug:'x',sets:2,reps:'12 次',completed:1,entries:[{done:true,reps:8,feedback:'hard'},{done:false,targetReps:12}]}]};
 const s=suggest(p)[0], next=applySuggestion(p,s,true);assert.equal(next.lines[0].entries[1].targetReps,8);assert.equal(suggest(next).length,0);assert.equal(applySuggestion(next,s,true),next);
 const q=structuredClone(p);q.lines[0].entries[0].feedback='easy';assert.equal(applySuggestion(q,s,true),q);
});
test('cycle suggestions ignore evidence from superseded plan versions',()=>{
 const line={slug:'x',sets:1,reps:'12 次',completed:1,entries:[{done:true,reps:8,feedback:'hard'}]};
 const cycle={id:'c',version:2,days:[{weekday:0,lines:[line]}]};
 const history=[1,2,3].map(i=>({cycleId:'c',cycleVersion:1,finishedAt:i,lines:[line]}));
 assert.equal(cycleSuggestions(cycle,history).length,0);
});
