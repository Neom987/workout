import raw from './exercises.json' with {type:'json'};
import zhCues from './locale/zh-cues.json' with {type:'json'};
import type {ReferenceMedia} from './exerciseMedia';
import type {Pattern} from './autoPlan';

const translated = '哑铃卧推|杠铃上斜卧推|健身球哑铃卧推|双杠臂屈伸|杠铃肩上推举|哑铃侧平举|绳索俯身反向飞鸟|窄握杠铃卧推|曲杆仰卧臂屈伸|负重双杠臂屈伸|站姿杠铃弯举|上斜哑铃弯举|哑铃锤式牧师凳弯举|坐姿杠铃腕弯举|反握曲杆弯举|捏杠铃片行走|杠铃耸肩|哑铃耸肩|杠铃直立划船|坐姿绳索划船|器械 T 杠划船|俯身杠铃划船|高位下拉|宽握引体向上|直臂下拉|超人式|仰卧起坐|仰卧举腿|负重卷腹|高跪姿绳索上提|高跪姿绳索下劈|分腿站姿绳索上提|杠铃臀推|山羊挺身|杠铃早安式|杠铃深蹲|腿举|哈克深蹲|健身球靠墙深蹲|直腿硬拉|坐姿腿弯举|健身球腿弯举|北欧腿弯举|站姿器械提踵|坐姿提踵|45 度腿举机提踵|器械髋内收|交替侧弓步上举|深蹲位髋部活动|绳索髋外展|抱腿行走|跪姿髋外展画圈|跪姿髋后侧活动|泡沫轴滚压大腿外侧|按摩球滚压足底|按摩球滚压手掌|按摩棒放松颈部'.split('|');

export const catalog = raw.map((item, index) => ({ ...item, title: translated[index] ?? item.name, originalCues:item.cues, cues:(zhCues as Record<string,string[]>)[item.slug]??item.cues }));
export type Exercise = Omit<(typeof catalog)[number], 'video' | 'originalCues'> & {
  video?: (typeof catalog)[number]['video'];
  videoUrl?: string;
  reference?: ReferenceMedia | null;
  movementPattern?: Pattern;
  imageUrl?: string;
  imageSource?: string;
  primaryMuscles?: string[];
  alternateName?: string;
  translationStatus?: 'translated' | 'source-zh' | 'untranslated';
  originalCues?: string[];
  secondaryMuscles?: string[];
  exerciseTypes?: string[];
  mechanics?: string[];
  levelSource?: 'source' | 'estimated' | 'unresolved';
  levelReason?: string;
  autoEligible?: boolean;
  levelRuleVersion?: string;
};

export function exerciseMuscles(item: Exercise) {
  return item.primaryMuscles ?? [item.primaryMuscle];
}

export function exerciseMatches(item: Exercise, query: string) {
  const text=[item.title,item.name,item.alternateName,...item.equipment.map(equipmentName)].filter(Boolean).join(' ').toLocaleLowerCase();
  const normalized=(s:string)=>s.replace(/[\s\-_/]+/g,'');
  return text.includes(query)||normalized(text).includes(normalized(query));
}
export const regions: Record<string, string> = { upper: '上肢', lower: '下肢', core: '核心', mobility: '活动度', full: '全身', unspecified: '未标注部位' };
export const equipment: Record<string, string> = {
  dumbbell: '哑铃', bench: '训练凳', bodyweight: '徒手', barbell: '杠铃', ball: '健身球',
  dipBars: '双杠', cable: '绳索器械', ezBar: '曲杆', plate: '杠铃片', machine: '固定器械',
  pullupBar: '单杠', roller: '泡沫轴', lacrosse: '按摩球', tigerTail: '按摩棒',
};
export const additionalEquipment: Record<string, string> = {
  kettlebell: '壶铃', bands: '弹力带', smith: '史密斯机', medicineBall: '药球', desk: '桌子', trx: '悬挂训练带',
  box: '跳箱', battleRopes: '战绳', bike: '动感单车', step: '踏板', bosu: '半球平衡训练器', tyre: '轮胎',
  sandbag: '沙袋', pole: '训练杆', wall: '墙壁', bar: '横杆', rack: '深蹲架', car: '汽车',
  sled: '训练雪橇', chain: '链条', skierg: '滑雪机', rope: '绳', other: '其他器械',
};
export const equipmentName = (id: string) => equipment[id] ?? additionalEquipment[id] ?? '未标注器械';
export const levels: Record<string, string> = { beginner: '入门', intermediate: '进阶', advanced: '高级', unspecified: '未标注难度' };
// Resolve public assets against the document so GitHub project subpaths also work.
export const mediaUrl = (slug: string) => new URL(`./media/${slug}.mp4`, document.baseURI).href;

export function availableExercises(catalog: readonly Exercise[], gear: string[], advanced: boolean) {
  const available = new Set(gear);
  return catalog.filter(item =>
    item.autoEligible !== false && (item.level === 'beginner' || (advanced && item.level === 'intermediate'))
    && item.equipment.length > 0
    && item.equipment.every(tool => available.has(tool)),
  );
}

export function buildPlan(candidates: Exercise[], count: number, previous: string[] = []) {
  const selected: Exercise[] = [];
  const ranked = [...candidates].sort((a, b) => Number(previous.includes(a.slug)) - Number(previous.includes(b.slug)));
  const usedMuscles = new Set<string>();
  for (const item of ranked) {
    if (!usedMuscles.has(item.primaryMuscle)) {
      usedMuscles.add(item.primaryMuscle);
      selected.push(item);
    }
  }
  return [...selected, ...ranked.filter(item => !selected.includes(item))].slice(0, count);
}
