import {ExerciseImage} from './ExerciseImage';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { equipment, equipmentName, exerciseMatches, levels, type Exercise } from './catalog';
import { muscleNames, type Muscle } from './MuscleMap';
import type { Line } from './database';

function stepTitle(index: number) {
  return ['器械', '肌肉', '练习'][index];
}

export function StepperHeader({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const descriptions = ['选择手边的器械', '选择目标肌群', '自定义你的训练'];
  return <ol className="builder-steps" aria-label="安排训练的步骤">
    {descriptions.map((description, index) => (
      <li key={description} data-done={index < step}>
        <button type="button" aria-current={index === step ? 'step' : undefined} onClick={() => onStep(index)} disabled={index >= step}>
          <span className="step-circle" aria-hidden="true">{index < step ? '✓' : index + 1}</span>
          <strong>{stepTitle(index)}</strong>
          <span className="step-detail">{description}</span>
        </button>
      </li>
    ))}
  </ol>;
}

const equipmentArt: Record<string, string> = {
  bodyweight: 'bodyweight', dumbbell: 'dumbbell', barbell: 'barbell', plate: 'plate', pullupBar: 'pull-up-bar', bench: 'bench',
};
const gearOrder = [...Object.keys(equipmentArt), ...Object.keys(equipment).filter(key => !equipmentArt[key])];

export function EquipmentCards({ gear, extraGear, onToggle }: { gear: string[]; extraGear: string[]; onToggle: (item: string) => void }) {
  return <div className="equipment-grid">
    {[...gearOrder, ...extraGear].map(id => <label className="equipment-card" key={id}>
      <input type="checkbox" checked={gear.includes(id)} onChange={() => onToggle(id)} />
      <span className="equipment-card-body">
        {equipmentArt[id] && <img alt="" width="80" height="64" src={`./workout-cool/${equipmentArt[id]}.png`} />}
        {equipmentName(id)}
      </span>
    </label>)}
  </div>;
}

export function muscleLabel(id: string) {
  return ['upperBack', 'lats', 'lowerBack'].includes(id) ? ({upperBack:'上背部',lats:'背阔肌',lowerBack:'下背部'} as Record<string,string>)[id] : muscleNames[id as Muscle] ?? ({ full: '全身', neck: '颈部', hipFlexors: '髋屈肌', itBand: '大腿外侧', plantar: '足底', palmar: '手掌', unspecified: '未标注肌群' } as Record<string, string>)[id] ?? '未标注肌群';
}

function SortableExercise({ slug, children, title, move }: {
  slug: string; title: string; children: ReactNode; move: (offset: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: slug });
  const style: CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px,${transform.y}px,0)` : undefined,
    transition, position: isDragging ? 'relative' : undefined, zIndex: isDragging ? 1 : undefined,
  };
  return <li ref={setNodeRef} style={style} data-dragging={isDragging}>
    <button className="drag-handle" type="button" {...attributes} {...listeners}
      aria-label={`调整${title}顺序`} aria-keyshortcuts="ArrowUp ArrowDown"
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        move(event.key === 'ArrowUp' ? -1 : 1);
      }}>⠿</button>
    {children}
  </li>;
}

export function PlanEditor({ lines, candidates, favorites, exerciseBySlug, onChange, onDetail }: {
  lines: Line[];
  candidates: Exercise[];
  exerciseBySlug: ReadonlyMap<string, Exercise>;
  favorites: string[];
  onChange: (lines: Line[]) => void;
  onDetail: (item: Exercise) => void;
}) {
  const [dose,setDose]=useState<string>();
  const [picker, setPicker] = useState<{ replace?: string }>();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(48);
  const [starred, setStarred] = useState(false);
  const [pending,setPending]=useState<string[]>([]);
  const [group,setGroup]=useState('all');
  const [grade,setGrade]=useState('all');
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = new Set(lines.map(line => line.slug));
  const choices = candidates.filter(item => !selected.has(item.slug));
  const visible = choices.filter(item => (!starred || favorites.includes(item.slug))
    && (group==='all'||item.region===group) && (grade==='all'||item.level===grade)
    && exerciseMatches(item, query.trim().toLocaleLowerCase()));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  function openPicker(replace?: string) {
    setQuery('');
    setLimit(48);
    setStarred(false);setPending([]);setGroup('all');setGrade('all');
    setPicker({ replace });
    dialog.current?.showModal();
  }

  function addBatch(){
    const chosen=pending.map(slug=>exerciseBySlug.get(slug)).filter((e):e is Exercise=>!!e&&!selected.has(e.slug));
    if(!chosen.length)return;
    if(chosen.some(item=>item.autoEligible===false||item.level==='advanced'||item.level==='unspecified')&&!confirm('部分动作需要自行评估适用性。确认加入？'))return;
    onChange([...lines,...chosen.map(newLine)]);dialog.current?.close();
  }
  function choose(item: Exercise, replace?: string) {
    if((item.autoEligible===false||item.level==='advanced'||item.level==='unspecified')&&!confirm('此动作需要自行评估适用性。确认加入？'))return;
    const line = newLine(item);
    onChange(replace ? lines.map(entry => entry.slug === replace ? line : entry) : [...lines, line]);
    dialog.current?.close();
  }

  return <>
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
      if (!over || active.id === over.id) return;
      onChange(arrayMove(lines, lines.findIndex(line => line.slug === active.id), lines.findIndex(line => line.slug === over.id)));
    }}>
      <SortableContext items={lines.map(line => line.slug)} strategy={verticalListSortingStrategy}>
        <ul className="plan-preview">
          {lines.map((line, index) => {
            const item = exerciseBySlug.get(line.slug);
            if (!item) return <li key={line.slug}><p>动作尚未加载</p><button className="secondary" onClick={()=>onChange(lines.filter(e=>e.slug!==line.slug))}>移除缺失动作</button></li>;
            const alternatives = choices.filter(choice => choice.autoEligible!==false && choice.level!=='unspecified' && choice.level!=='advanced' && choice.level===item.level && muscleLabel(choice.primaryMuscle) === muscleLabel(item.primaryMuscle));
            return <SortableExercise key={line.slug} slug={line.slug} title={item.title} move={offset => {
              const next = index + offset;
              if (next >= 0 && next < lines.length) onChange(arrayMove(lines, index, next));
            }}>
              <button className="exercise-preview-video" type="button" onClick={() => onDetail(item)} aria-label={`查看${item.title}示范`}><ExerciseImage item={item} compact/></button>
              <div className="exercise-preview-name">
                <button className="text-btn" onClick={() => onDetail(item)}>{item.title}</button>
                <small>{muscleLabel(item.primaryMuscle)} · {item.equipment.map(equipmentName).join('、')} · {levels[item.level]}{item.levelSource==='estimated'?'（估算）':''}</small>
                <button className="line-dose" aria-expanded={dose===line.slug} onClick={()=>setDose(dose===line.slug?undefined:line.slug)}>{line.sets} 组 · {line.reps} · 编辑 ⌄</button>
              </div>
              <details className="exercise-actions">
                <summary aria-label={`${item.title}操作`}>⋮</summary>
                <div>
                  <button disabled={!alternatives.length} onClick={() => {
                    choose(alternatives[Math.floor(Math.random() * alternatives.length)], line.slug);
                  }}>随机换一个</button>
                  <button disabled={!choices.length} onClick={() => openPicker(line.slug)}>选择替代动作</button>
                  <button onClick={() => onChange(lines.filter(entry => entry.slug !== line.slug))}>移除</button>
                </div>
              </details>
              {dose===line.slug&&<div className="inline-dose">{(['sets','reps','weight'] as const).map((field,i)=><label key={field}>{['组数','每组次数','目标重量（千克）'][i]}<input key={line.slug+field} type="number" inputMode={field==='weight'?'decimal':'numeric'} min={field==='weight'?0:1} max={field==='sets'?20:field==='reps'?100:1000} step={field==='weight'?'any':1} defaultValue={field==='sets'?line.sets:field==='reps'?line.entries?.[0]?.targetReps??Number(line.reps.match(/\d+/)?.[0]??8):line.entries?.[0]?.targetWeight??0} onBlur={e=>{const val=Number(e.target.value);if(e.target.value.trim()===''||!Number.isFinite(val)||val<(field==='weight'?0:1)||val>(field==='sets'?20:field==='reps'?100:1000)||(field!=='weight'&&!Number.isInteger(val))){e.target.value=String(field==='sets'?line.sets:field==='reps'?line.entries?.[0]?.targetReps??Number(line.reps.match(/\d+/)?.[0]??8):line.entries?.[0]?.targetWeight??0);return;}const sets=field==='sets'?val:line.sets;const targetReps=field==='reps'?val:line.entries?.[0]?.targetReps??Number(line.reps.match(/\d+/)?.[0]??8);const targetWeight=field==='weight'?val:line.entries?.[0]?.targetWeight;onChange(lines.map(l=>l.slug===line.slug?{...l,sets,reps:field==='reps'?targetReps+' 次':l.reps,completed:0,entries:Array.from({length:sets},(_,j)=>({...l.entries?.[j],done:false,targetReps,targetWeight}))}:l));}}/></label>)}</div>}
            </SortableExercise>;
          })}
        </ul>
      </SortableContext>
    </DndContext>
    <button type="button" className="add-exercise" onClick={() => openPicker()} disabled={!choices.length}><span aria-hidden="true">+</span> 添加动作</button>
    <dialog ref={dialog} onClose={() => setPicker(undefined)}>
      <div className="dialog-header"><h2>{picker?.replace ? '选择替代动作' : '添加动作'}</h2>
        <button className="secondary" onClick={() => dialog.current?.close()}>关闭</button></div>
      <div className="dialog-body exercise-picker">
        <input type="search" autoFocus aria-label="搜索可用动作" placeholder="搜索可用动作" value={query} onChange={event => { setQuery(event.target.value); setLimit(48); }} />
        <div className="picker-filters"><select aria-label="选择动作部位" value={group} onChange={e=>{setGroup(e.target.value);setLimit(48)}}>{[['all','全部部位'],['upper','上肢'],['lower','下肢'],['core','核心'],['full','全身'],['mobility','活动度']].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select><select aria-label="选择动作难度" value={grade} onChange={e=>{setGrade(e.target.value);setLimit(48)}}><option value="all">全部难度</option>{Object.entries(levels).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select><label className="check"><input type="checkbox" checked={starred} onChange={event => { setStarred(event.target.checked); setLimit(48); }} />只看收藏</label></div>
        {visible.length > 0 ? <ul className="results">{visible.slice(0, limit).map(item => (
          <li key={item.slug}><button aria-pressed={picker?.replace?undefined:pending.includes(item.slug)} onClick={() => picker?.replace?choose(item,picker.replace):setPending(prev=>prev.includes(item.slug)?prev.filter(x=>x!==item.slug):[...prev,item.slug])}>
            <ExerciseImage item={item} compact/><strong>{item.title}</strong><span className="region">{muscleLabel(item.primaryMuscle)} · {levels[item.level]}{item.levelSource==='estimated'?'（估算）':''}</span>
            {!picker?.replace&&<span className="picker-check" aria-hidden="true">{pending.includes(item.slug)?'✓':'+'}</span>}
          </button></li>
        ))}</ul> : <p>没有匹配动作。</p>}
        {limit < visible.length && <button className="secondary result-more" onClick={() => setLimit(current => current + 48)}>显示更多动作</button>}
      </div>
      {!picker?.replace&&<div className="picker-footer"><span>已选 {pending.length} 个动作</span><button className="primary" disabled={!pending.length} onClick={addBatch}>添加所选动作</button></div>}
    </dialog>
  </>;
}

export function newLine(item: Exercise): Line {
  return {
    slug: item.slug, sets: item.region === 'mobility' ? 1 : 2,
    reps: item.region === 'mobility' ? '按动作示范练习' : '8–12 次', completed: 0,
  };
}
