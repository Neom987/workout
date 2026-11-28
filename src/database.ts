import Dexie, { type Table } from 'dexie';
import type { Exercise } from './catalog';

export type SetEntry = { reps?: number; weight?: number; done: boolean };
export type Line = { slug: string; sets: number; reps: string; completed: number; entries?: SetEntry[] };
export type Plan = { id: string; target: string; lines: Line[]; startedAt?: number };
export type Session = Plan & { finishedAt: number };

const db = new Dexie('training-notebook');
db.version(1).stores({ plan: 'id', history: 'id, finishedAt' });
db.version(2).stores({ favorites: 'slug' });
db.version(3).stores({ importedExercises: 'slug' });

export const importedExercises = db.table('importedExercises') as Table<Exercise, string>;

export function saveImportedExercises(exercises: Exercise[]) {
  return db.transaction('rw', importedExercises, async () => {
    await importedExercises.bulkPut(exercises);
    return importedExercises.toArray();
  });
}

export const favorites = db.table('favorites') as Table<{ slug: string }, string>;

export const plans = db.table('plan') as Table<Plan, string>;
export const history = db.table('history') as Table<Session, string>;

export function finishPlan(plan: Plan) {
  return db.transaction('rw', [plans, history], async () => {
    if (!(await history.get(plan.id))) await history.add({ ...plan, finishedAt: Date.now() });
    await plans.delete(plan.id);
  });
}
