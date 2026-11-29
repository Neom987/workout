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
  return ['upperBack', 'lats', 'lowerBack'].includes(id) ? muscleNames.back : muscleNames[id as Muscle] ?? ({ full: '全身', neck: '颈部', hipFlexors: '髋屈肌', itBand: '大腿外侧', plantar: '足底', palmar: '手掌', unspecified: '未标注肌群' } as Record<string, string>)[id] ?? id;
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
  const [picker, setPicker] = useState<{ replace?: string }>();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(48);
  const [starred, setStarred] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const selected = new Set(lines.map(line => line.slug));
  const choices = candidates.filter(item => !selected.has(item.slug));
  const visible = choices.filter(item => (!starred || favorites.includes(item.slug))
    && exerciseMatches(item, query.trim().toLocaleLowerCase()));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  function openPicker(replace?: string) {
    setQuery('');
    setLimit(48);
    setStarred(false);
    setPicker({ replace });
    dialog.current?.showModal();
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
            if (!item) return <li key={line.slug}><p>动作尚未加载：{line.slug}</p><button className="secondary" onClick={()=>onChange(lines.filter(e=>e.slug!==line.slug))}>移除缺失动作</button></li>;
            const alternatives = choices.filter(choice => choice.autoEligible!==false && choice.level!=='unspecified' && choice.level!=='advanced' && choice.level===item.level && muscleLabel(choice.primaryMuscle) === muscleLabel(item.primaryMuscle));
            return <SortableExercise key={line.slug} slug={line.slug} title={item.title} move={offset => {
              const next = index + offset;
              if (next >= 0 && next < lines.length) onChange(arrayMove(lines, index, next));
            }}>
              <button className="exercise-preview-video" type="button" onClick={() => onDetail(item)} aria-label={`查看${item.title}示范`}><ExerciseImage item={item} compact/></button>
              <div className="exercise-preview-name">
                <button className="text-btn" onClick={() => onDetail(item)}>{item.title}</button>
                <small>{muscleLabel(item.primaryMuscle)} · {item.equipment.map(equipmentName).join('、')} · {levels[item.level]}{item.levelSource==='estimated'?'（估算）':''}</small>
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
        <label className="check"><input type="checkbox" checked={starred} onChange={event => { setStarred(event.target.checked); setLimit(48); }} />只看收藏</label>
        {visible.length > 0 ? <ul className="results">{visible.slice(0, limit).map(item => (
          <li key={item.slug}><button onClick={() => choose(item, picker?.replace)}>
            <ExerciseImage item={item} compact/><strong>{item.title}</strong><span className="region">{muscleLabel(item.primaryMuscle)} · {levels[item.level]}{item.levelSource==='estimated'?'（估算）':''}</span>
          </button></li>
        ))}</ul> : <p>没有匹配动作。</p>}
        {limit < visible.length && <button className="secondary result-more" onClick={() => setLimit(current => current + 48)}>显示更多动作</button>}
      </div>
    </dialog>
  </>;
}

export function newLine(item: Exercise): Line {
  return {
    slug: item.slug, sets: item.region === 'mobility' ? 1 : 2,
    reps: item.region === 'mobility' ? '按动作示范练习' : '8–12 次', completed: 0,
  };
}
