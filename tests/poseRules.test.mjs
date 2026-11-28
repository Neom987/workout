import test from 'node:test';
import assert from 'node:assert/strict';
import {angle,measure,advance,newCounter} from '../src/poseRules.ts';
const m=(value,side='23')=>({value,side,difference:0});
const drive=(state,rule,value,start,frames=12,side='23')=>{for(let i=0;i<frames;i++)state=advance(state,rule,m(value,side),start+i*80);return state};
test('geometry returns right angle and rejects degenerate vectors',()=>{
 const a={x:0,y:1},b={x:0,y:0},c={x:1,y:0};
 assert.equal(angle(a,b,c,1.5),90);assert.ok(Number.isNaN(angle(a,b,b)));
});
test('low visibility and clipped joints do not produce measurements',()=>{
 const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:.2}));
 assert.equal(measure('squat',p,1),null);
 p[23]={x:.2,y:.2,visibility:.99};p[25]={x:.2,y:.5,visibility:.99};p[27]={x:.2,y:.8,visibility:.99};
 assert.equal(measure('squat',p,1).value,180);
 p[27].y=1;assert.equal(measure('squat',p,1),null);
});
test('standing to lowered to standing produces one count only',()=>{
 let s=drive(newCounter(),'squat',175,1000);
 s=drive(s,'squat',80,1960);
 assert.equal(s.count,0);
 s=drive(s,'squat',175,2920);
 assert.equal(s.count,1);
 s=drive(s,'squat',175,3880);
 assert.equal(s.count,1);
});
test('tracking loss invalidates partial repetition',()=>{
 let s=drive(newCounter(),'squat',175,1000);
 s=drive(s,'squat',80,1960);
 s=advance(s,'squat',null,2920);
 s=drive(s,'squat',175,3000);
 assert.equal(s.count,0);
});
test('side switch invalidates partial repetition',()=>{
 let s=drive(newCounter(),'squat',175,1000);
 s=drive(s,'squat',80,1960);
 s=drive(s,'squat',175,2920,12,'24');
 assert.equal(s.count,0);
});
test('reversed rules count low-high-low cycle',()=>{
 let s=drive(newCounter(),'raise',10,1000);
 s=drive(s,'raise',95,1960);
 s=drive(s,'raise',10,2920);
 assert.equal(s.count,1);
});
