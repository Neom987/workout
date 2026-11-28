import { useState } from 'react';
import type { Exercise } from './catalog';
import type { Line, Plan, SetEntry } from './database';

export function setEntries(line: Line) {
  return Array.from({ length: line.sets }, (_, index) => line.entries?.[index] ?? { done: index < line.completed });
}

export function WorkoutSession({ plan, locked, exerciseBySlug, onUpdate, onDetail }: {
  plan: Plan;
  locked: boolean;
  exerciseBySlug: ReadonlyMap<string, Exercise>;
  onUpdate: (line: Line) => void;
  onDetail: (exercise: Exercise) => void;
}) {
  const [open, setOpen] = useState<string>();
  const active = open ?? plan.lines.find(line => line.completed < line.sets)?.slug ?? plan.lines.at(-1)?.slug;

  function update(line: Line, entries: SetEntry[]) {
    onUpdate({ ...line, entries, sets: entries.length, completed: entries.filter(entry => entry.done).length });
  }

  return <ol className="session-timeline">
    {plan.lines.map((line, index) => {
      const item = exerciseBySlug.get(line.slug);
      if (!item) return null;
      const entries = setEntries(line);
      const expanded = line.slug === active;
      return <li key={line.slug} data-open={expanded} data-done={line.completed === line.sets}>
        <div className="session-exercise">
          <span className="session-marker" aria-hidden="true">{line.completed === line.sets ? '✓' : index + 1}</span>
          <button className="text-btn" aria-expanded={expanded} onClick={() => setOpen(line.slug)}>{item.title}</button>
          <button className="secondary" onClick={() => onDetail(item)}>示范</button>
        </div>
        {expanded && <div className="session-exercise-body">
          <p>{line.reps} · 已完成 {line.completed}/{line.sets} 组</p>
          {entries.map((entry, number) => <form className="session-set" key={number}
            onSubmit={event => {
              event.preventDefault();
              if (locked) return;
              const data = new FormData(event.currentTarget);
              const reps = data.get('reps')?.toString();
              const weight = data.get('weight')?.toString();
              const next = { reps: reps ? Number(reps) : undefined, weight: weight ? Number(weight) : undefined, done: true };
              update(line, entries.map((set, i) => i === number ? next : set));
            }}>
            <strong>第 {number + 1} 组</strong>
            <label>次数<input name="reps" type="number" min="1" step="1" defaultValue={entry.reps} disabled={locked} placeholder="—" /></label>
            <label>重量 (kg)<input name="weight" type="number" min="0" step="any" defaultValue={entry.weight} disabled={locked} placeholder="—" /></label>
            <button className={entry.done ? 'secondary' : 'primary'} disabled={locked}>{entry.done ? '更新记录' : '完成本组'}</button>
            {entry.done && <button type="button" className="secondary" disabled={locked}
              onClick={() => update(line, entries.map((set, i) => i === number ? { ...set, done: false } : set))}>撤销完成</button>}
          </form>)}
          <div className="session-controls">
            <button className="secondary" disabled={locked} onClick={() => update(line, [...entries, { done: false }])}>添加一组</button>
            {plan.lines[index + 1] && <button className="primary" onClick={() => setOpen(plan.lines[index + 1].slug)}>下一个动作</button>}
          </div>
        </div>}
      </li>;
    })}
  </ol>;
}
