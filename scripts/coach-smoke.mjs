import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

const port=4175;
const url=`http://127.0.0.1:${port}/`;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'});
let browser;
try {
  for(let i=0;i<60;i++){
    try {if((await fetch(url)).ok) break;} catch {}
    if(i===59) throw Error('preview unavailable');
    await new Promise(r=>setTimeout(r,250));
  }
  const executablePath=process.env.CHROMIUM_PATH;
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block',permissions:['camera']});
  await context.addInitScript(()=>{try{Object.defineProperty(Navigator.prototype,'gpu',{value:undefined,configurable:true});}catch{}});
  // Browser plumbing fixture, not evidence of accuracy with real people or real cameras.
  await context.route('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs',r=>r.fulfill({
    status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},
    body:`export const FilesetResolver={forVisionTasks:async()=>({})};
    export const PoseLandmarker={createFromOptions:async()=>{let i=0;return {close(){},detectForVideo(){
      i++;const bent=i>12&&i<=24;const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:.2}));
      p[23]={x:.25,y:.25,visibility:.99};p[25]={x:.25,y:.5,visibility:.99};p[27]={x:bent?.52:.25,y:bent?.50:.75,visibility:.99};
      return {landmarks:[p]};
    }}}};`,
  }));
  const page=await context.newPage();const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await page.getByRole('region',{name:'训练日历'}).waitFor();
  await page.evaluate(async()=>{
    await new Promise((resolve,reject)=>{
      const open=indexedDB.open('training-notebook');
      open.onerror=()=>reject(open.error);
      open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('plan','readwrite');
        tx.objectStore('plan').put({id:'fixture-workout',target:'all',startedAt:Date.now(),lines:[
          {slug:'starter-squat',sets:2,reps:'8 次',completed:0,entries:[{id:'s1',done:false,targetReps:8},{id:'s2',done:false,targetReps:8}]},
          {slug:'starter-dumbbell-row',sets:1,reps:'8 次',completed:0,entries:[{id:'r1',done:false,targetReps:8}]},
        ]});
        tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);
      };
    });
  });
  await page.reload();
  await page.getByRole('heading',{name:'训练进行中'}).waitFor();
  await page.locator('.workout-coach summary').click();
  await page.getByText('本机规则解读',{exact:true}).waitFor();
  await page.getByLabel('查看').selectOption('下一组是什么？');
  await page.getByText('下一组：徒手深蹲，目标 8 次。目标来自你当前的计划。',{exact:true}).waitFor();
  await page.getByText(/当前浏览器没有 WebGPU/).waitFor();
  await page.getByRole('button',{name:'第 1 组 · 摄像头计数'}).click();
  await page.getByRole('heading',{name:'摄像头计数 · 实验'}).waitFor();
  await page.getByText('徒手深蹲 · 第 1 组',{exact:true}).waitFor();
  await page.getByRole('button',{name:'开启摄像头'}).click();
  await page.getByText('识别运行中',{exact:true}).waitFor();
  await page.getByText('1 次',{exact:true}).waitFor({timeout:12000});
  await page.getByRole('button',{name:'停止',exact:true}).click();
  await page.getByRole('button',{name:'确认填入 1 次',exact:true}).click();
  assert.equal(await page.getByLabel('第1组次数',{exact:true}).inputValue(),'1');
  assert.equal(await page.getByRole('button',{name:'更新本组'}).count(),0);
  assert.equal(await page.evaluate(async()=>{
    return await new Promise((resolve,reject)=>{
      const req=indexedDB.open('training-notebook');req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{const db=req.result,get=db.transaction('plan').objectStore('plan').get('fixture-workout');get.onsuccess=()=>{resolve(get.result.lines[0].entries[0].reps ?? null);db.close();};};
    });
  }),null,'the camera must never persist a group without user completion');
  await page.getByRole('button',{name:'2. 哑铃划船'}).click();
  assert.equal(await page.getByRole('button',{name:/摄像头计数/}).count(),0,'unsupported move must not get camera controls');
  await page.getByLabel('我现在有疼痛或不适').check();
  await page.getByText('当前有疼痛或身体限制，已暂停教练建议。',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'运行本机 AI 解读'}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('Coach smoke: 390px local fallback, scoped camera controls, explicit count transfer without saving, and pain guard. Synthetic landmarks only; real camera accuracy and real LLM inference not tested.');
  await context.close();
}finally{await browser?.close();server.kill();}
