import type {RuleName} from './poseRules';

type Candidate = {name:string; equipment:string[]; region:string};
const tests: {rule:RuleName; names:string[]; equipment:string; region:string}[] = [
  {rule:'squat',names:['Bodyweight Squat','Air Squat','徒手深蹲'],equipment:'bodyweight',region:'lower'},
  {rule:'pushup',names:['Push Up','Pushup','Standard Push Up','俯卧撑','标准俯卧撑'],equipment:'bodyweight',region:'upper'},
  {rule:'curl',names:['Dumbbell Curl','Standing Dumbbell Curl','哑铃弯举','站姿哑铃弯举'],equipment:'dumbbell',region:'upper'},
  {rule:'raise',names:['Dumbbell Lateral Raise','Standing Dumbbell Lateral Raise','哑铃侧平举'],equipment:'dumbbell',region:'upper'},
  {rule:'bridge',names:['Glute Bridge','Bodyweight Glute Bridge','臀桥','徒手臀桥'],equipment:'bodyweight',region:'lower'},
  {rule:'plank',names:['Forearm Plank','前臂平板支撑'],equipment:'bodyweight',region:'core'},
];
const normalized = (name:string) => name.normalize('NFKC').trim().toLowerCase().replace(/[-‐‑–—_]+/g,' ').replace(/\s+/g,' ');

/** Match only names and equipment the fixed-angle camera rules were written for. */
export function supportedPose(item:Candidate|undefined):RuleName|undefined {
  if (!item || item.equipment.length !== 1) return undefined;
  const name = normalized(item.name);
  return tests.find(x => x.region===item.region && x.equipment===item.equipment[0] && x.names.some(n => normalized(n)===name))?.rule;
}
