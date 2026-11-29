import Papa from 'papaparse';
const { parse } = Papa;
import type { Exercise } from './catalog';
import {chineseTitle,hasChinese} from './locale/zh.ts';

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
export const LEVEL_RULE_VERSION='2026-11-29.2';
type Grade=Pick<Exercise,'level'|'levelSource'|'levelReason'|'autoEligible'|'levelRuleVersion'>;
const normalize=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const highRisk=/\b(muscle ups?|handstands?|planche|front lever|back lever|human flag|pistol squats?|sissy squats?|nordic|one arm pull ups?|single arm pull ups?|one arm push ups?|single arm push ups?|one arm chin ups?|snatch|clean and jerk|power clean|hang clean|jerk|depth jump|box jump|weighted pull ups?|weighted chin ups?|weighted dips?|behind the head|behind the neck|good mornings?|dragon flags?|iron cross|kipping|burpees?|clapping push ups?|rope climb|skin the cat|windmill|turkish get ups?)\b/;
const moderate=/\b(squats?|deadlifts?|lunges?|split squats?|pull ups?|chin ups?|push ups?|dips?|press(?:es)?|rows?|planks?|rollouts?|hip thrusts?|leg raises?|step ups?|single leg|one leg|single arm|one arm|unilateral|stability ball|swiss ball|trx|rings?|bent over|overhead|jump|rotat(?:ion|ing)|balance)\b/;
const simple=/\b(curls?|raises?|extensions?|pushdowns?|pressdowns?|fly(?:es|s)?|shrugs?|abductions?|adductions?|kickbacks?|calf raises?|leg curls?|leg extensions?)\b/;
// A narrow allowlist of recognizable, low-complexity variants. Not a clinical clearance.
const beginnerAllow=/^(?:wall push ups?|(?:bodyweight|body weight|air) squats?|glute bridges?|bird dogs?|dead bugs?|sit to stand|(?:standing )?dumbbell (?:bicep )?curls?|(?:standing )?dumbbell lateral raises?|seated cable rows?|(?:seated )?leg extensions?|(?:seated )?leg curls?|(?:standing )?bodyweight calf raises?)$/;
// Exact variants sampled from the actual 1044-row source, with independent equipment and muscle consistency checks.
const curatedVariants:Record<string,{gear:string[];muscles:string[]}> = Object.fromEntries([
 ['bodyweight squats',['bodyweight'],['quads']],
 ['bodyweight bridges',['bodyweight'],['hamstrings','glutes']],
 ['bodyweight glute kickbacks',['bodyweight'],['hamstrings','glutes']],
 ['straight leg bodyweight glute kickbacks',['bodyweight'],['hamstrings','glutes']],
 ['lying side leg raises',['bodyweight'],['glutes','abductors']],
 ['press ups from the knees',['bodyweight'],['chest']],
 ['seated hammer curl with dumbbells',['dumbbell'],['biceps']],
 ['standing hammer curls',['dumbbell'],['biceps']],
 ['seated hammer curls',['dumbbell','bench'],['biceps']],
 ['dumbbell shrug',['dumbbell'],['traps']],
 ['dumbbell shrugs',['dumbbell'],['traps']],
 ['dumbbell calf raises',['dumbbell'],['calves']],
 ['standing dumbbell lat raises',['dumbbell'],['shoulders']],
 ['standing front raise dumbbell',['dumbbell'],['shoulders']],
 ['leverage chest press',['machine'],['chest']],
 ['seated leg curl',['machine'],['hamstrings']],
 ['lying hamstring curls',['machine'],['hamstrings']],
 ['leg extension',['machine'],['quads']],
 ['leg press machine normal stance',['machine'],['quads']],
 ['horizontal leg press',['machine'],['quads']],
 ['high machine row',['machine'],['back']],
 ['seated row machine neutral grip',['machine'],['back']],
 ['lateral raise machine',['machine'],['shoulders']],
 ['adductor machine',['machine'],['adductors']],
 ['abductor machine',['machine'],['abductors']],
 ['standing calf raise machine',['machine'],['calves']],
 ['banded clamshell',['bands'],['abductors']],
 ['lying hip abduction with band',['bands'],['abductors']],
 ['seated band hip abduction',['bands'],['abductors']],
 ['banded hip abductions',['bands'],['abductors']],
 ['slingshot glute bridges',['bands'],['glutes']],
 ['seated band rows',['bands'],['back']],
 ['dynaband rows',['bands'],['back']],
 ['elastic leg curl',['bands'],['hamstrings']],
 ['banded lat raises',['bands'],['shoulders']],
 ['cable hip abduction',['cable'],['abductors']],
 ['seated cable rows',['cable'],['back']],
 ['seated cable rope row',['cable'],['back']],
 ['chest supported cable row',['cable'],['back']],
 ['cable lateral raises',['cable'],['shoulders']],
 ['pronated grip lat pulldown',['cable'],['back']],
 ['wide grip lat pulldown',['machine'],['back']],
 ['flat dumbbell chest press',['dumbbell','bench'],['chest']],
].map(([name,gear,muscles])=>[name,{gear,muscles}])) as Record<string,{gear:string[];muscles:string[]}>;
const riskTypes=new Set(['PLYOMETRICS','STRONGMAN','WEIGHTLIFTING']);
const grade=(level:string,levelSource:Grade['levelSource'],levelReason:string,autoEligible=false):Grade=>({level,levelSource,levelReason,autoEligible,levelRuleVersion:LEVEL_RULE_VERSION});
function normalizeLevel(value:string){const v=normalize(value);return ({beginner:'beginner',novice:'beginner',easy:'beginner',intermediate:'intermediate',medium:'intermediate',advanced:'advanced',expert:'advanced',hard:'advanced'} as Record<string,string>)[v]??'';}
export function classifyDifficulty(input:{name:string;englishName?:string;equipment:string[];primaryMuscle:string;types?:string[];mechanics?:string[];sourceLevel?:string}):Grade {
 const n=normalize((input.englishName||input.name).replace(/\((?:male|female)\)/gi,''));
 const types=input.types??[],mechanics=input.mechanics??[];
 const source=normalizeLevel(input.sourceLevel??'');
 const explicit=supportedLevels.has(source);
 const variant=curatedVariants[n];
 const match=variant&&variant.gear.length===input.equipment.length&&variant.gear.every(g=>input.equipment.includes(g))&&variant.muscles.includes(input.primaryMuscle);
 const namedRisk=highRisk.test(n)||/\b(neck bridge|neck harness|head harness|clean (?:and )?press|ring dips?|wrist push ups?)\b/.test(n)||input.equipment.some(g=>['car','chain','sled','battleRopes'].includes(g));
 const incomplete=!input.equipment.length||input.equipment.includes('other')||input.primaryMuscle==='unspecified'||!input.englishName;
 if(namedRisk)return grade('advanced','estimated','动作名称或器械提示较高技术/负荷要求；需要人工确认。');
 if(incomplete)return grade('unspecified','unresolved','缺少可靠名称、明确器械或主肌群，暂不分级；不参与自动推荐。');
 if(variant&&!match)return grade('unspecified','unresolved','名称与来源器械/肌群不一致，需要核验。');
 if(explicit)return grade(source,'source','CSV 提供难度等级；自动推荐仍需审核。',source==='beginner'&&Boolean(match||beginnerAllow.test(n)));
 if(match||beginnerAllow.test(n))return grade('beginner','estimated','常见低复杂度动作变式；实际难度仍取决于负荷和个人能力。',true);
 if(types.some(t=>riskTypes.has(t)))return grade('advanced','estimated','训练类别提示爆发力、举重技术或较高负荷要求；需要人工确认。');
 if(types.includes('STRETCHING')&&!types.some(t=>t!=='STRETCHING')&&!moderate.test(n)&&!input.equipment.some(g=>['barbell','kettlebell','dumbbell'].includes(g)))return grade('beginner','estimated','低技术复杂度的拉伸类动作；未人工核验，不自动推荐。');
 if(moderate.test(n)||types.some(t=>t==='CROSSFIT'||t==='POWERLIFTING')||mechanics.includes('COMPOUND')||input.equipment.some(g=>['barbell','kettlebell','smith','trx','ball','bosu','pullupBar','rack'].includes(g)))return grade('intermediate','estimated','多关节、稳定性、协调性或自由负重要求；未人工核验。');
 if(simple.test(n)&&mechanics.includes('ISOLATION'))return grade('beginner','estimated','单关节孤立动作，技术复杂度相对较低；未人工核验，不自动推荐。');
 return grade('intermediate','estimated','没有充分证据判为入门；保守归入进阶候选，需人工复核。');
}
export function regradeLegacyExercise(item:Exercise):Exercise {
 if(!item.slug.startsWith('workout-cool:')||item.levelRuleVersion===LEVEL_RULE_VERSION)return item;
 return {...item,...classifyDifficulty({name:item.name,englishName:item.name!==item.alternateName?item.name:undefined,equipment:item.equipment,primaryMuscle:item.primaryMuscle,types:item.exerciseTypes,mechanics:item.mechanics,sourceLevel:item.levelSource==='source'?item.level:undefined})};
}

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

function referenceImage(raw:string|undefined,video:string|undefined,id:string):Pick<Exercise,'imageUrl'|'imageSource'> {
 if(id==='cmbw9zxxy05ez9kv1iaw0ta4h')return {imageUrl:'./reference-images/Stomach_Vacuum-0.jpg',imageSource:'Free Exercise DB'};
 try{const u=new URL(raw??'');if(u.protocol==='https:'&&['img.youtube.com','i.ytimg.com'].includes(u.hostname)&&/^\/vi\/[\w-]{11}\/[\w-]+\.jpg$/.test(u.pathname))return {imageUrl:u.href,imageSource:'Workout.cool 视频封面'};}catch{}
 try{const u=new URL(videoLink(video)??'');const key=u.hostname==='youtu.be'?u.pathname.slice(1):['youtube.com','www.youtube.com'].includes(u.hostname)?u.searchParams.get('v'):null;if(key&&/^[\w-]{11}$/.test(key))return {imageUrl:'https://i.ytimg.com/vi/'+key+'/hqdefault.jpg',imageSource:'YouTube 视频封面'};}catch{}
 return {};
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
    if(wide)for(const [column,key] of [['primary_muscles','PRIMARY_MUSCLE'],['secondary_muscles','SECONDARY_MUSCLE'],['equipment','EQUIPMENT'],['type','TYPE'],['mechanics_type','MECHANICS_TYPE'],['difficulty','DIFFICULTY'],['level','LEVEL']])for(const v of (row[column]??'').split(/[;|]/))add(key,v.trim().toUpperCase());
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
    const original=firstText('name_en','name');
    const sourceZh=firstText('name_zh_cn','name_zh');
    const translated=chineseTitle(id,original);
    const title=translated||(hasChinese(sourceZh)?sourceZh:original);
    const translationStatus=translated?'translated':hasChinese(sourceZh)?'source-zh':'untranslated';
    const types=[...attributes.get('TYPE')??[]];
    const mechanics=[...attributes.get('MECHANICS_TYPE')??[]];
    const secondaryMuscles=[...new Set(Array.from(attributes.get('SECONDARY_MUSCLE')??[],key=>muscleIds.get(key)??key))];
    const difficulty=firstText('difficulty','level')||[...attributes.get('DIFFICULTY')??[],...attributes.get('LEVEL')??[]][0]||'';
    const classification=classifyDifficulty({name:firstText('name'),englishName:firstText('name_en'),equipment,primaryMuscle,types,mechanics,sourceLevel:difficulty});
    return {
      slug: `workout-cool:${id}`, title, translationStatus, name: firstText('name_en', 'name'), alternateName: firstText('name'),
      region, primaryMuscle, primaryMuscles: muscles, equipment,
      ...classification, secondaryMuscles, exerciseTypes:types, mechanics,
      cues: cleanInstructions(firstText('description_zh_cn', 'description_zh', 'description_en', 'description',
        'introduction_zh_cn', 'introduction_zh', 'introduction_en', 'introduction')),
      videoUrl: videoLink(fields.full_video_url?.trim()),
      ...referenceImage(fields.full_video_image_url?.trim(),fields.full_video_url?.trim(),id),
    };
  });
}
