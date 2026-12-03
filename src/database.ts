import Dexie, { type Table } from 'dexie';
import type { Exercise } from './catalog';

export type SetEntry = { id?: string; reps?: number; weight?: number; done: boolean; targetReps?: number; targetWeight?: number; rir?: number; feedback?: 'easy' | 'normal' | 'hard' | 'pain'; completedAt?: number; skipped?: boolean };
export type Line = { slug: string; sets: number; reps: string; completed: number; entries?: SetEntry[]; recommendationReason?:string; alternatives?:string[] };
export type Plan = { id: string; target: string; lines: Line[]; startedAt?: number; restEnds?: number; originalLines?: Line[]; cycleId?: string; cycleVersion?: number; dayKey?: string; adjustments?: AdjustmentLog[]; pain?: boolean };
export type AdjustmentLog = { id: string; slug: string; setIndex: number; before: number; after: number; reason: string; at: number; status: 'accepted' | 'rejected' | 'undone' };
export type CycleDay = { weekday: number; title: string; lines: Line[] };
export type CyclePlan = { id: string; name: string; version: number; startDate: string; weeks: number; days: CycleDay[]; updatedAt: number; active: boolean; recommendationNotes?:string[]; progression?:'adaptive-v1' };
export type Profile = { id: 'local'; goal: string; experience: string; gear: string; restrictions: string; minutes: number; frequency: number };
export type Session = Plan & { finishedAt: number };

const db = new Dexie('training-notebook');
db.version(1).stores({ plan: 'id', history: 'id, finishedAt' });
db.version(2).stores({ favorites: 'slug' });
db.version(3).stores({ importedExercises: 'slug' });
db.version(4).stores({ cycles: 'id, active', cycleVersions: 'key, cycleId', profiles: 'id' });
db.version(5).stores({ exerciseCatalog:'slug' });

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

export const cycles = db.table('cycles') as Table<CyclePlan, string>;
export const cycleVersions = db.table('cycleVersions') as Table<CyclePlan & { key: string; cycleId: string }, string>;
export const profiles = db.table('profiles') as Table<Profile, string>;
export async function saveCycle(input: CyclePlan, profile?: Profile) {
  return db.transaction('rw', cycles, cycleVersions, profiles, async () => {
    const old = await cycles.get(input.id);
    const next = { ...input, version: (old?.version ?? 0) + 1, updatedAt: Date.now() };
    if (next.active) {
      const others = await cycles.toArray();
      for (const other of others) if (other.id !== next.id && other.active) await cycles.put({ ...other, active: false });
    }
    await cycles.put(next);
    if (profile) await profiles.put(profile);
    await cycleVersions.put({ ...structuredClone(next), key: next.id + ':' + next.version, cycleId: next.id });
    return next;
  });
}
export async function exportBackup() {
  return db.transaction('r', db.tables, async () => {
    const tables = Object.fromEntries(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()])));
    return { format: 'workout-notebook-v4', exportedAt: Date.now(), tables };
  });
}

export const exerciseCatalog = db.table('exerciseCatalog') as Table<Exercise,string>;
// Catalog is a materialized local view; user history and custom imports are not deleted.
export async function persistUnifiedCatalog(entries:Exercise[]){
 if(new Set(entries.map(e=>e.slug)).size!==entries.length)throw Error('Duplicate catalog ID');
 await db.transaction('rw',exerciseCatalog,async()=>{
   await exerciseCatalog.bulkPut(entries);
 });
}
