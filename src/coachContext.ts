import type {Line} from './database';

export type CoachContext = {
  title: string;
  mode: 'scheduled' | 'training';
  exercises: { title: string; completed: number; skipped: number; remaining: number; sets: number; nextTarget: string | null; selectionReason?:string }[];
  totals: { completed: number; skipped: number; remaining: number; sets: number };
};
export const coachQuestions = ['为什么这样安排？', '还剩多少组？', '下一组是什么？'] as const;
export type CoachQuestion = typeof coachQuestions[number];

export function makeCoachContext(title: string, mode: CoachContext['mode'], lines: Line[], titleFor: (slug: string) => string): CoachContext {
  const exercises = lines.map(line => {
    const entries = Array.from({length:line.sets}, (_,i) => mode === 'training'
      ? line.entries?.[i] ?? { done: i < line.completed }
      : { done: false, targetReps: line.entries?.[i]?.targetReps });
    const completed = entries.filter(e => e.done).length;
    const skipped = entries.filter(e => !e.done && 'skipped' in e && e.skipped).length;
    const next = entries.find(e => !e.done && !('skipped' in e && e.skipped));
    const remaining = line.sets - completed - skipped;
    return { title: titleFor(line.slug), completed, skipped, remaining, sets: line.sets,
      nextTarget: next ? next.targetReps != null ? `${next.targetReps} 次` : line.reps || null : null,
      ...(line.recommendationReason ? {selectionReason:line.recommendationReason} : {}) };
  });
  const totals = exercises.reduce((a,e) => ({
    completed:a.completed+e.completed, skipped:a.skipped+e.skipped, remaining:a.remaining+e.remaining, sets:a.sets+e.sets
  }), {completed:0,skipped:0,remaining:0,sets:0});
  return { title, mode, exercises, totals };
}

export function explainLocally(context: CoachContext, question: CoachQuestion): string {
  if (!context.exercises.length) return '这一天没有安排动作。可返回日历选一个训练日，或先生成计划。';
  const {completed, skipped, remaining, sets} = context.totals;
  if (question === '下一组是什么？') {
    const next = context.exercises.find(e => e.remaining);
    return next ? `下一组：${next.title}${next.nextTarget ? '，目标 '+next.nextTarget : ''}。目标来自你当前的计划。` : '没有待完成的组。';
  }
  if (question === '还剩多少组？') return context.mode === 'scheduled'
    ? `当前查看的是未开始的安排，共 ${sets} 组。`
    : `计划 ${sets} 组，完成 ${completed} 组，跳过 ${skipped} 组，还剩 ${remaining} 组。`;
  const reasons=[...new Set(context.exercises.flatMap(e=>e.selectionReason?[e.selectionReason]:[]))];
  return `${context.title}共 ${context.exercises.length} 个动作、${sets} 组：${context.exercises.map(e => `${e.title} ${e.sets} 组`).join('、')}。${reasons.length ? '生成时采用的依据：'+reasons.join('；')+'。' : '这份安排没有记录选动作的依据。'}`;
}
