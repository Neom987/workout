import {useEffect,useRef,useState} from 'react';
import {poseRules,measure,advance,newCounter,type RuleName,type Point} from './poseRules';
type Detector={detectForVideo:(video:HTMLVideoElement,stamp:number)=>{landmarks:Point[][]};close:()=>void};
const SDK='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
export function PoseLab({rule,title,setNumber,onClose,onUseCount}:{rule:RuleName;title:string;setNumber:number;onClose:()=>void;onUseCount:(count:number)=>void}){
 const [status,setStatus]=useState('点击后才会请求摄像头权限'),[running,setRunning]=useState(false),[count,setCount]=useState(0),[seconds,setSeconds]=useState(0),[visible,setVisible]=useState(false),[voice,setVoice]=useState(false);
 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const starting=useRef(false);
 const cleanup=useRef<()=>void>(()=>{}),generation=useRef(0),counter=useRef(newCounter()),lastSpoken=useRef(0);
 const voiceRef=useRef(false);voiceRef.current=voice;
 function stop(){generation.current++;starting.current=false;cleanup.current();cleanup.current=()=>{};setRunning(false);setVisible(false);setStatus('已停止，可手动记录');}
 useEffect(()=>{const pause=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',pause);return()=>{generation.current++;cleanup.current();document.removeEventListener('visibilitychange',pause);};},[]);
 async function start(){
  if(starting.current)return;
  starting.current=true;
  const id=++generation.current;let stream:MediaStream|undefined,detector:Detector|undefined,frame=0;
  const release=()=>{cancelAnimationFrame(frame);stream?.getTracks().forEach(t=>t.stop());if(detector){detector.close();detector=undefined;}if(video.current&&video.current.srcObject===stream)video.current.srcObject=null;};
  cleanup.current=release;setRunning(true);setStatus('加载识别模型…');counter.current=newCounter();setCount(0);setSeconds(0);lastSpoken.current=0;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('摄像头需要 HTTPS 或 localhost');
   const sdkUrl=SDK+'/vision_bundle.mjs';
   const sdk=await import(/* @vite-ignore */ sdkUrl);
   const files=await sdk.FilesetResolver.forVisionTasks(SDK+'/wasm');
   if(id!==generation.current)return;
   detector=await sdk.PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.7,minPosePresenceConfidence:.7,minTrackingConfidence:.7}) as Detector;
   if(id!==generation.current){release();return;}
   setStatus('等待摄像头授权…');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
   if(id!==generation.current){release();return;}
   const v=video.current!,c=canvas.current!;stream.getTracks().forEach(track=>track.addEventListener('ended',()=>{if(id===generation.current){stop();setStatus('摄像头已断开，请手动记录');}}));v.srcObject=stream;await v.play();
   if(id!==generation.current){release();return;}
   let last=-100,lastVideo=-1,wasVisible=false;
   const loop=(stamp:number)=>{
    if(id!==generation.current)return;
    if(stamp-last>=67&&v.readyState>=2&&v.currentTime!==lastVideo){
     last=stamp;lastVideo=v.currentTime;
     try{
      const points=detector!.detectForVideo(v,stamp).landmarks[0]??[];
      const m=measure(rule,points,v.videoWidth/v.videoHeight);
      const next=advance(counter.current,rule,m,stamp);counter.current=next;
      setCount(next.count);setSeconds(Math.floor(next.holdMs/1000));
      if(Boolean(m)!==wasVisible){wasVisible=Boolean(m);setVisible(wasVisible);}
      c.width=v.videoWidth;c.height=v.videoHeight;const ctx=c.getContext('2d');
      if(ctx&&m){ctx.strokeStyle='#80b7ff';ctx.lineWidth=3;for(const [i,j] of edges){const p=points[i],q=points[j];if(!p||!q||(p.visibility??0)<.7||(q.visibility??0)<.7)continue;ctx.beginPath();ctx.moveTo(p.x*c.width,p.y*c.height);ctx.lineTo(q.x*c.width,q.y*c.height);ctx.stroke();}}
      if(voiceRef.current&&next.count>lastSpoken.current){lastSpoken.current=next.count;if('speechSynthesis'in window&&!speechSynthesis.speaking){const u=new SpeechSynthesisUtterance(String(next.count));u.lang='zh-CN';speechSynthesis.speak(u);}}
     }catch{stop();setStatus('识别中断，请改用手动记录');return;}
    }
    frame=requestAnimationFrame(loop);
   };
   setStatus('识别运行中');frame=requestAnimationFrame(loop);
  }catch(e){if(id!==generation.current)return;release();starting.current=false;cleanup.current=()=>{};setRunning(false);setVisible(false);setStatus(e instanceof Error&&e.name==='NotAllowedError'?'摄像头权限未授权，请手动记录':'识别无法启动，请检查网络、浏览器与权限，或手动记录');}
 }
 return <section className="daily-panel pose-lab"><div className="daily-row"><h2>摄像头计数 · 实验</h2><button type="button" className="secondary" onClick={()=>{stop();onClose();}}>返回手动</button></div>
 <p><strong>{title} · 第 {setNumber} 组</strong></p>
 <p className="muted">首次使用需联网加载姿态模型。画面在设备内处理，不录制或上传。此功能尚未通过真人验证，只辅助计数，不评估动作安全或纠正姿势。</p>
 <p>建议视角：{poseRules[rule].view}。确保相关关节入镜。</p>
 <div className="pose-frame"><video ref={video} autoPlay playsInline muted/><canvas ref={canvas}/><div className="pose-overlay"><strong>{poseRules[rule].hold?seconds+' 秒':count+' 次'}</strong><span>{running?(visible?'关键点可见':'等待可靠关键点'):'未在识别'}</span></div></div>
 <p role="status">{status}</p>
 {!poseRules[rule].hold&&<label className="check"><input type="checkbox" checked={voice} onChange={e=>setVoice(e.target.checked)}/>播报计数</label>}
 <div className="action-row"><button type="button" className="primary" disabled={running} onClick={()=>void start()}>开启摄像头</button><button type="button" className="secondary" disabled={!running} onClick={stop}>停止</button>
 {!poseRules[rule].hold&&<button type="button" className="secondary" disabled={running||count<1} onClick={()=>onUseCount(count)}>确认填入 {count} 次</button>}</div>
 <p className="muted">{poseRules[rule].hold?'这里只显示计时，不填入次数。':'填入前请核对次数。填入只修改当前输入框，不会保存或完成本组。'}</p>
 </section>;
}
