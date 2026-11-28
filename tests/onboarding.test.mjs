import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {generateStarterPlan,starterExercises} from '../src/autoPlan.ts';
import {importWorkoutCool} from '../src/importWorkoutCool.ts';
const profile={id:'local',goal:'保持健康',experience:'初学',gear:'bodyweight',restrictions:'',frequency:3,minutes:30};
test('first-time bodyweight plan includes today, three days and real exercises',()=>{
 const p=generateStarterPlan(profile,starterExercises,'2026-11-28','p');
 assert.equal(p.days.filter(d=>d.lines.length).length,3);
 assert.ok(p.days[6].lines.length>=3);
 assert.ok(p.days.flatMap(d=>d.lines).every(l=>starterExercises.some(e=>e.slug===l.slug&&e.equipment.every(g=>g==='bodyweight'))));
 assert.equal(p.weeks,4);
});
test('gear and goals determine targets',()=>{
 const p=generateStarterPlan({...profile,gear:'bodyweight,dumbbell',goal:'增肌',frequency:4},starterExercises,'2026-11-28','p');
 assert.equal(p.days.filter(d=>d.lines.length).length,4);
 assert.ok(p.days.flatMap(d=>d.lines).some(l=>l.slug==='starter-dumbbell-row'));
 assert.ok(p.days.flatMap(d=>d.lines).some(l=>l.entries[0].targetReps===10));
});
test('body restrictions and invalid schedules block automatic recommendations',()=>{
 assert.throws(()=>generateStarterPlan({...profile,restrictions:'腰痛'},starterExercises,'2026-11-28','p'));
 assert.throws(()=>generateStarterPlan({...profile,frequency:0},starterExercises,'2026-11-28','p'));
});
test('real exported wide CSV format preserves classifications and normalizes links',()=>{
 const csv='id,name,name_en,name_zh,primary_muscles,secondary_muscles,equipment,type,mechanics_type,full_video_url\nabc,Abduction de hanche,Lying Hip Abduction,,ABDUCTORS,GLUTES,BANDS,STRENGTH,ISOLATION,https://www.youtube.com/embed/wJsoLt2wWu8';
 const [e]=importWorkoutCool(csv);
 assert.equal(e.slug,'workout-cool:abc');assert.equal(e.primaryMuscle,'abductors');assert.deepEqual(e.equipment,['bands']);assert.equal(e.videoUrl,'https://www.youtube.com/watch?v=wJsoLt2wWu8');
});
test('legacy attribute-row format is still accepted and deduplicated',()=>{
 const csv='id,name,attribute_name,attribute_value\na,Squat,PRIMARY_MUSCLE,QUADRICEPS\na,Squat,EQUIPMENT,BODY_ONLY';
 const [e]=importWorkoutCool(csv);assert.equal(e.primaryMuscle,'quads');assert.deepEqual(e.equipment,['bodyweight']);
});
test('published catalog contains at least the previously verified 1044 distinct exercises',{skip:!existsSync(new URL('../public/workout-cool/catalog.csv',import.meta.url))},()=>{
 const e=importWorkoutCool(readFileSync(new URL('../public/workout-cool/catalog.csv',import.meta.url),'utf8'));
 assert.ok(e.length>=1044);assert.equal(new Set(e.map(x=>x.slug)).size,e.length);
});
