import test from 'node:test';
import assert from 'node:assert/strict';
import {explain} from '../src/coach.ts';

test('worker handles progress, can be stopped without blocking the UI, and can start again',async()=>{
 const fixtures=[];
 const original=globalThis.Worker;
 class FixtureWorker extends EventTarget{
  constructor(url,options){super();assert.match(String(url),/coach-worker\.ts$/);assert.equal(options.type,'module');fixtures.push(this);}
  postMessage(message){this.request=message;}
  terminate(){this.terminated=true;}
  send(data){this.dispatchEvent(new MessageEvent('message',{data}));}
 }
 globalThis.Worker=FixtureWorker;
 const context={title:'测试',mode:'scheduled',exercises:[],totals:{completed:0,sets:0,remaining:0,skipped:0}};
 const question='还剩多少组？';
 try{
  const a=new AbortController(), progress=[];
  const pending=explain(context,question,e=>progress.push(e.progress),a.signal);
  fixtures[0].send({kind:'progress',value:.4});
  fixtures[0].send({kind:'ready'});
  assert.deepEqual(progress,[.4,1]);
  a.abort();
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal(fixtures[0].terminated,true);
  const b=new AbortController();
  const next=explain(context,question,()=>{},b.signal);
  assert.equal(fixtures[1].request.question,question);
  fixtures[1].send({kind:'answer',text:'没有待完成的组。'});
  assert.equal(await next,'没有待完成的组。');
  assert.equal(fixtures[1].terminated,undefined);
 }finally{globalThis.Worker=original;}
});
