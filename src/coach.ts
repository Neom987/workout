import type {CoachContext, CoachQuestion} from './coachContext';

export type CoachRequest={context:CoachContext;question:CoachQuestion};
export type CoachReply={kind:'progress';value:number}|{kind:'ready'}|{kind:'answer';text:string}|{kind:'error'};
let worker:Worker|undefined;
let busy=false;

export async function explain(context:CoachContext,question:CoachQuestion,onProgress:(p:{progress:number})=>void,signal:AbortSignal):Promise<string> {
 if(busy)throw Error('本机模型正在处理，请稍后重试。');
 if(signal.aborted)throw new DOMException('已取消','AbortError');
 busy=true;
 try {
  const current=worker??=new Worker(new URL('./coach-worker.ts',import.meta.url),{type:'module'});
  return await new Promise<string>((resolve,reject)=>{
   let settled=false;
   let timer:ReturnType<typeof setTimeout>;
   function dispose(){
    clearTimeout(timer);
    current.removeEventListener('message',received);current.removeEventListener('error',failed);
    signal.removeEventListener('abort',cancel);
   }
   function end(error?:Error,answer=''){
    if(settled)return;
    settled=true;dispose();
    if(error){current.terminate();worker=undefined;reject(error);}
    else resolve(answer);
   }
   const failed=()=>end(Error('本机模型暂时无法运行。'));
   const cancel=()=>end(new DOMException('已取消','AbortError'));
   function received(e:MessageEvent<CoachReply>){
    const p=e.data;
    if(p.kind==='progress')onProgress({progress:Math.min(.99,p.value)});
    else if(p.kind==='ready'){
     clearTimeout(timer);timer=setTimeout(()=>end(Error('本机模型响应较慢，已停止。可先使用规则解读。')),45000);
     onProgress({progress:1});
    }else if(p.kind==='answer')end(undefined,p.text);
    else failed();
   }
   current.addEventListener('message',received);current.addEventListener('error',failed);
   signal.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(()=>end(Error('模型下载或初始化超时。可先使用规则解读。')),180000);
   if(signal.aborted)cancel();
   else try{current.postMessage({context,question} satisfies CoachRequest);}catch{failed();}
  });
 }finally{busy=false;}
}
