import type { CycleDay, CyclePlan, Line, Session } from './database';

const oneDay = 86_400_000;
const dayStamp = (key: string) => /^\d{4}-\d{2}-\d{2}$/.test(key) ? Date.parse(key + 'T00:00:00Z') : NaN;
export const dayKeyAt = (start: string, offset: number) => new Date(dayStamp(start) + offset * oneDay).toISOString().slice(0, 10);
export const weekPhases = ['熟悉动作', '建立节奏', '按反馈微调', '减量恢复'] as const;
export function cycleWeek(cycle: Pick<CyclePlan,'startDate'|'weeks'>, key: string) {
  const days = (dayStamp(key) - dayStamp(cycle.startDate)) / oneDay;
  return Number.isFinite(days) && days >= 0 && days < cycle.weeks * 7 ? Math.floor(days / 7) : undefined;
}
function clearedForProgression(cycle: CyclePlan, day: CycleDay, line: Line, key: string, sessions: Session[]) {
  const cycleHistory = sessions.filter(s => s.cycleId === cycle.id && s.dayKey && s.dayKey < key && cycleWeek(cycle, s.dayKey) !== undefined);
  if (cycleHistory.some(s => s.pain || s.lines.some(l => l.entries?.some(e => e.feedback === 'pain')))) return false;
  const prior = cycleHistory.filter(s => s.cycleVersion === cycle.version && new Date(dayStamp(s.dayKey!)).getUTCDay() === day.weekday);
  return [0, 1].every(week => {
    const dates = prior.filter(s => s.dayKey && cycleWeek(cycle, s.dayKey) === week);
    return dates.length > 0 && dates.every(s => {
      const log = s.lines.find(l => l.slug === line.slug);
      const entries = log?.entries ?? [];
      const performed = entries.filter(e => e.done && !e.skipped);
      return entries.length >= 2 && performed.length === entries.length && performed.every(e =>
        e.feedback !== 'hard' && e.feedback !== 'pain' && e.reps != null && e.targetReps != null && e.reps >= e.targetReps)
        && performed.some(e => e.feedback === 'easy');
    });
  });
}
export function taskFor(cycle: CyclePlan | undefined, key: string, sessions: Session[] = []) {
  if (!cycle?.active) return undefined;
  const week = cycleWeek(cycle, key);
  if (week === undefined) return undefined;
  const day = cycle.days.find(d => d.weekday === new Date(dayStamp(key)).getUTCDay() && d.lines.length);
  if (!day || cycle.progression !== 'adaptive-v1') return day;
  return {...day, lines:day.lines.map(line => {
    if (week === 0 || week >= 3) {
      const sets = Math.max(1, week >= 3 ? Math.floor(line.sets * 0.65) : line.sets - Number(line.sets >= 3));
      return {...line, sets, entries:line.entries?.slice(0, sets)};
    }
    const eligible = /^(提高力量|增肌) · /.test(cycle.name) && line.sets >= 2 &&
      line.entries?.every(e => e.targetReps != null && e.targetReps < 15 && e.targetWeight === undefined) &&
      !line.reps.includes('按动作要求');
    if (week !== 2 || !eligible || !clearedForProgression(cycle, day, line, key, sessions)) return line;
    const targetReps = (line.entries?.[0]?.targetReps ?? 0) + 1;
    return {...line, reps:targetReps+' 次', entries:line.entries?.map(e => ({...e,targetReps})),
      recommendationReason:'前两周同一训练日的记录均达标且有轻松反馈；每组只加 1 次，不自动加重量。'};
  })};
}
export function firstTrainingDate(cycle: CyclePlan) {
  if (!Number.isFinite(dayStamp(cycle.startDate))) return undefined;
  return Array.from({length:7},(_,i)=>dayKeyAt(cycle.startDate,i)).find(key=>taskFor(cycle,key));
}
