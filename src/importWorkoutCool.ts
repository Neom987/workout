import Papa from 'papaparse';
const { parse } = Papa;
import type { Exercise } from './catalog';

const muscleIds: ReadonlyMap<string, string> = new Map(Object.entries({
  BICEPS: 'biceps', SHOULDERS: 'shoulders', CHEST: 'chest', BACK: 'back', GLUTES: 'glutes', TRICEPS: 'triceps',
  HAMSTRINGS: 'hamstrings', QUADRICEPS: 'quads', FOREARMS: 'forearm', CALVES: 'calves', TRAPS: 'traps',
  ABDOMINALS: 'abs', NECK: 'neck', LATS: 'lats', ADDUCTORS: 'adductors', ABDUCTORS: 'abductors',
  OBLIQUES: 'obliques', GROIN: 'adductors', FULL_BODY: 'full', ROTATOR_CUFF: 'shoulders',
  HIP_FLEXOR: 'hipFlexors', ACHILLES_TENDON: 'calves', FINGERS: 'forearm',
}));
const equipmentIds: ReadonlyMap<string, string> = new Map(Object.entries({
  DUMBBELL: 'dumbbell', KETTLEBELLS: 'kettlebell', BARBELL: 'barbell', SMITH_MACHINE: 'smith', BODY_ONLY: 'bodyweight',
  OTHER: 'other', BANDS: 'bands', EZ_BAR: 'ezBar', MACHINE: 'machine', DESK: 'desk', PULLUP_BAR: 'pullupBar',
  NONE: 'bodyweight', CABLE: 'cable', MEDICINE_BALL: 'medicineBall', SWISS_BALL: 'ball', FOAM_ROLL: 'roller',
  WEIGHT_PLATE: 'plate', TRX: 'trx', BOX: 'box', ROPES: 'battleRopes', SPIN_BIKE: 'bike', STEP: 'step',
  BOSU: 'bosu', TYRE: 'tyre', SANDBAG: 'sandbag', POLE: 'pole', BENCH: 'bench', WALL: 'wall', BAR: 'bar',
  RACK: 'rack', CAR: 'car', SLED: 'sled', CHAIN: 'chain', SKIERG: 'skierg', ROPE: 'rope',
}));
const lower = new Set(['glutes', 'hamstrings', 'quads', 'calves', 'adductors', 'abductors', 'hipFlexors']);
const core = new Set(['abs', 'obliques']);
const knownMuscles = new Set(muscleIds.values());
const supportedLevels = new Set(['beginner', 'intermediate', 'advanced']);

function cleanInstructions(markup: string) {
  if (!markup) return [];
  // Template content stays inert and is never attached to the document.
  const template = document.createElement('template');
  template.innerHTML = markup.replace(/<\/(?:p|li|div)>|<br\s*\/?>/gi, '$&\n');
  template.content.querySelectorAll('script,style').forEach(node => node.remove());
  return (template.content.textContent ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

function videoLink(value: string | undefined) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return;
    const embeddedVideo = ['www.youtube.com', 'www.youtube-nocookie.com', 'youtube.com'].includes(url.hostname)
      ? /^\/embed\/([A-Za-z0-9_-]{11})$/.exec(url.pathname)?.[1] : undefined;
    return embeddedVideo ? `https://www.youtube.com/watch?v=${embeddedVideo}` : url.href;
  } catch {
    return;
  }
}

export function importWorkoutCool(csv: string): Exercise[] {
  const { data, errors, meta } = parse<Record<string, string>>(csv, {
    header: true, skipEmptyLines: 'greedy', delimiter: ',', transformHeader: header => header.trim().toLowerCase(),
  });
  const headers = meta.fields ?? [];
  const long = ['attribute_name','attribute_value'].every(h=>headers.includes(h));
  const wide = ['primary_muscles','equipment','type'].every(h=>headers.includes(h));
  if (!headers.includes('id') || !headers.includes('name') || (!long && !wide)) {
    throw new Error('请选择 Workout.cool 的原始属性行 CSV 或动作汇总 CSV。');
  }
  if (errors.length) throw new Error(`CSV 格式有误（第 ${(errors[0].row ?? 0) + 2} 行附近）。请检查引号和列数。`);
  if (!data.length) throw new Error('CSV 没有动作数据。');

  const byId = new Map<string, { fields: Record<string, string>; attributes: Map<string, Set<string>> }>();
  data.forEach((row, index) => {
    const id = row.id?.trim();
    if (!id || ![row.name, row.name_en, row.name_zh_cn, row.name_zh].some(name => name?.trim())) {
      throw new Error(`CSV 第 ${index + 2} 行缺少动作编号或名称。`);
    }
    let entry = byId.get(id);
    if (!entry) {
      entry = { fields: row, attributes: new Map() };
      byId.set(id, entry);
    }
    const add=(key:string,value:string)=>{if(!key||!value)return;const values=entry!.attributes.get(key)??new Set<string>();values.add(value);entry!.attributes.set(key,values);};
    if(long)add((row.attribute_name??'').trim().toUpperCase(),(row.attribute_value??'').trim().toUpperCase());
    if(wide)for(const [column,key] of [['primary_muscles','PRIMARY_MUSCLE'],['secondary_muscles','SECONDARY_MUSCLE'],['equipment','EQUIPMENT'],['type','TYPE'],['mechanics_type','MECHANICS_TYPE']])for(const v of (row[column]??'').split(/[;|]/))add(key,v.trim().toUpperCase());
  });
  return Array.from(byId, ([id, { fields, attributes }]) => {
    const muscles = [...new Set(Array.from(attributes.get('PRIMARY_MUSCLE') ?? [], key => muscleIds.get(key) ?? key))];
    const equipment = [...new Set(Array.from(attributes.get('EQUIPMENT') ?? [], key => equipmentIds.get(key) ?? key))]
      .filter(key => key !== 'NA');
    if (equipment.length > 1) {
      const bodyweight = equipment.indexOf('bodyweight');
      if (bodyweight >= 0) equipment.splice(bodyweight, 1);
    }
    const primaryMuscle = muscles[0] ?? 'unspecified';
    const region = attributes.get('TYPE')?.has('STRETCHING') ? 'mobility'
      : primaryMuscle === 'full' ? 'full'
      : lower.has(primaryMuscle) ? 'lower'
      : core.has(primaryMuscle) ? 'core'
      : knownMuscles.has(primaryMuscle) ? 'upper' : 'unspecified';
    const firstText = (...keys: string[]) => keys.map(key => fields[key]?.trim()).find(Boolean) ?? '';
    const title = firstText('name_zh_cn', 'name_zh', 'name_en', 'name');
    const level = firstText('difficulty', 'level').toLowerCase();
    return {
      slug: `workout-cool:${id}`, title, name: firstText('name_en', 'name'), alternateName: firstText('name'),
      region, primaryMuscle, primaryMuscles: muscles, equipment,
      level: supportedLevels.has(level) ? level : 'unspecified',
      cues: cleanInstructions(firstText('description_zh_cn', 'description_zh', 'description_en', 'description',
        'introduction_zh_cn', 'introduction_zh', 'introduction_en', 'introduction')),
      videoUrl: videoLink(fields.full_video_url?.trim()),
    };
  });
}
