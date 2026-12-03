import {useEffect,useRef,useState} from 'react';
import {coachQuestions, explainLocally, type CoachContext, type CoachQuestion} from './coachContext';

export function WorkoutCoach({context,blocked,adjustments=0}:{context:CoachContext;blocked:boolean;adjustments?:number}) {
  const [question,setQuestion] = useState<CoachQuestion>(coachQuestions[0]);
  const [status,setStatus] = useState('');
  const [answer,setAnswer] = useState<{key:string;text:string}>();
  const [pending,setPending] = useState(false);
  const [modelStarted,setModelStarted] = useState(false);
  const request = useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{if(blocked)request.current?.abort();},[blocked]);
  const outputKey = JSON.stringify([context,question,blocked]);
  const hasData = context.exercises.length > 0;
  const gpu = typeof navigator !== 'undefined' && 'gpu' in navigator && !!navigator.gpu;
  const canStartModel = hasData && !blocked && gpu && (modelStarted || navigator.onLine);
  async function askModel() {
    if (request.current || !canStartModel) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true); setStatus('正在启动本机模型…'); setAnswer(undefined);
    try {
      const {explain} = await import('./coach');
      const text = await explain(context, question, p => setStatus(p.progress < 1
        ? `正在加载模型 ${Math.max(0,Math.min(99,Math.floor(p.progress*100)))}%` : '模型已就绪，正在生成解读…'),controller.signal);
      setModelStarted(true); setAnswer({key:outputKey,text}); setStatus('');
    } catch (e) {
      setModelStarted(false);
      setStatus(controller.signal.aborted?'已停止 AI 解读。':e instanceof Error&&/超时|响应较慢/.test(e.message)?e.message:'本机模型这次未能运行。可检查网络和设备的 WebGPU 支持，或直接查看上方规则解读。');
    } finally {
      request.current = null; setPending(false);
    }
  }
  return <details className="daily-panel workout-coach">
    <summary>训练教练</summary>
    {blocked ? <p>当前有疼痛或身体限制，已暂停教练建议。</p> : <>
      {hasData && <label>查看<select value={question} onChange={e => {setQuestion(e.target.value as CoachQuestion);setStatus('');}} disabled={pending}>
        {coachQuestions.map(q => <option key={q}>{q}</option>)}
      </select></label>}
      <p className="coach-source"><strong>本机规则解读</strong>（不使用 AI 模型）</p>
      <p aria-live="polite">{explainLocally(context,question)}</p>
      {adjustments > 0 && <p><a href="#training-adjustments">查看 {adjustments} 条可确认的次数调整建议</a>。未确认前不会改变计划。</p>}
      {hasData && <div className="coach-model">
        <p><strong>本机 AI 解读</strong></p>
        <p className="muted">{!gpu ? '当前浏览器没有 WebGPU，不能运行本机模型。规则解读仍可用。'
          : '首次需联网下载模型。模型在设备上解释当前安排；不上传训练记录，也不更改计划。'}</p>
        {gpu && <button type="button" className="secondary" disabled={!canStartModel||pending} onClick={() => void askModel()}>{pending ? '正在处理…' : '运行本机 AI 解读'}</button>}
        {pending&&<button type="button" className="text-btn" onClick={()=>request.current?.abort()}>停止解读</button>}
        {gpu && !navigator.onLine && !modelStarted && <p className="muted">首次使用请先联网。</p>}
        {status && <p role="status">{status}</p>}
        {answer?.key === outputKey && <p role="status"><strong>模型生成：</strong>{answer.text}</p>}
      </div>}
    </>}
  </details>;
}
