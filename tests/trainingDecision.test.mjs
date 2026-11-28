import test from 'node:test';
import assert from 'node:assert/strict';
import {suggest,applySuggestion,undoSuggestion,cycleSuggestions} from '../src/trainingDecision.ts';
const fixture=()=>({id:'session',target:'test',lines:[{slug:'curl',sets:3,reps:'12 次',completed:1,entries:[{id:'1',done:true,reps:9,weight:5,feedback:'hard',targetReps:12},{id:'2',done:false,targetReps:12},{id:'3',done:false,targetReps:12}]}]});
test('suggest only future group and keep actual records unchanged',()=>{
 const plan=fixture(), s=suggest(plan)[0];
 assert.equal(s.setIndex,1);assert.equal(s.after,9);
 const next=applySuggestion(plan,s,true);
 assert.deepEqual(next.lines[0].entries[0],plan.lines[0].entries[0]);
 assert.equal(next.lines[0].entries[1].targetReps,9);
 assert.equal(plan.lines[0].entries[1].targetReps,12);
 assert.equal(next.adjustments[0].status,'accepted');
 assert.deepEqual(undoSuggestion(next,next.adjustments[0].id).lines,plan.lines);
});
test('refusal does not change target and prevents repeat suggestion',()=>{
 const plan=fixture(),s=suggest(plan)[0], next=applySuggestion(plan,s,false);
 assert.deepEqual(next.lines,plan.lines);assert.equal(suggest(next).length,0);
});
test('pain blocks suggestions even after stale confirmation',()=>{
 const p=fixture(),s=suggest(p)[0];p.pain=true;
 assert.deepEqual(suggest(p),[]);assert.equal(applySuggestion(p,s,true),p);
 const other=fixture();other.lines[0].entries[0].feedback='pain';
 assert.equal(suggest(other).length,0);
});
test('no action on missing feedback or completed target',()=>{
 const p=fixture(),s=suggest(p)[0];
 p.lines[0].entries[1].done=true;
 assert.equal(applySuggestion(p,s,true),p);
 const q=fixture();q.lines[0].entries[0].feedback=undefined;
 assert.equal(suggest(q).length,0);
});
test('session recommendations cover remaining groups, not completed ones',()=>{
 assert.deepEqual(suggest(fixture(),'session').map(s=>s.setIndex),[1,2]);
});
test('long-term adjustment requires three same-cycle feedback records',()=>{
 const p=fixture(),cycle={id:'c',days:[{weekday:1,lines:[p.lines[0]]}]};
 const logs=[1,2,3].map(i=>({...fixture(),id:String(i),cycleId:'c',finishedAt:i}));
 assert.equal(cycleSuggestions(cycle,logs.slice(0,2)).length,0);
 assert.equal(cycleSuggestions(cycle,logs)[0].after,11);
 logs[0].pain=true;assert.equal(cycleSuggestions(cycle,logs).length,0);
});
