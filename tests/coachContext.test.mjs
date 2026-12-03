import test from 'node:test';
import assert from 'node:assert/strict';
import {explainLocally,makeCoachContext} from '../src/coachContext.ts';
const lines=[{slug:'first',sets:3,reps:'12 次',completed:1,entries:[
  {done:true,targetReps:12},{done:false,skipped:true,targetReps:12},{done:false,targetReps:8}
]},{slug:'second',sets:1,reps:'6 次',completed:0}];
const titleFor = slug => slug==='first'?'坐站':'划船';
test('session records distinguish completed, skipped and remaining, with concrete next target',()=>{
  const context=makeCoachContext('日常训练','training',lines,titleFor);
  assert.deepEqual(context.totals,{completed:1,skipped:1,remaining:2,sets:4});
  assert.match(explainLocally(context,'下一组是什么？'),/坐站，目标 8 次/);
  assert.match(explainLocally(context,'还剩多少组？'),/完成 1 组，跳过 1 组，还剩 2 组/);
});
test('calendar preview does not pass existing log entries as completed sets',()=>{
  const context=makeCoachContext('日常训练','scheduled',lines,titleFor);
  assert.deepEqual(context.totals,{completed:0,skipped:0,remaining:4,sets:4});
  assert.match(explainLocally(context,'下一组是什么？'),/坐站，目标 12 次/);
  assert.match(explainLocally(context,'还剩多少组？'),/未开始的安排/);
});
test('no old weights or personal information sent to model, no invented target on rest days',()=>{
  const context=makeCoachContext('休息日','scheduled',[],titleFor);
  assert.match(explainLocally(context,'下一组是什么？'),/没有安排动作/);
  const copy=structuredClone(lines);
  copy[0].entries[0].weight=100;
  const data=makeCoachContext('日常训练','training',copy,titleFor);
  assert.equal(JSON.stringify(data).includes('weight'),false);
  assert.deepEqual(copy[0].entries[0],{done:true,targetReps:12,weight:100});
});
test('explains only the selection reasons the plan actually records',()=>{
  const recorded=[{...lines[0],recommendationReason:'符合可用器械'}];
  assert.match(explainLocally(makeCoachContext('今日','scheduled',recorded,titleFor),'为什么这样安排？'),/生成时采用的依据：符合可用器械/);
  assert.match(explainLocally(makeCoachContext('今日','scheduled',lines,titleFor),'为什么这样安排？'),/没有记录选动作的依据/);
});
