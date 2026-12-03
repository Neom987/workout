import test from 'node:test';
import assert from 'node:assert/strict';
import {supportedPose} from '../src/poseExercise.ts';
test('matches supported movements only with matching equipment and region',()=>{
 assert.equal(supportedPose({name:'Bodyweight Squat',equipment:['bodyweight'],region:'lower'}),'squat');
 assert.equal(supportedPose({name:'Push-up',equipment:['bodyweight'],region:'upper'}),'pushup');
 assert.equal(supportedPose({name:'Dumbbell lateral raise',equipment:['dumbbell'],region:'upper'}),'raise');
 assert.equal(supportedPose({name:'Forearm Plank',equipment:['bodyweight'],region:'core'}),'plank');
});
test('does not match similar named variants, different equipment, mislabeled regions or arbitrary patterns',()=>{
 for(const item of [
  {name:'Barbell Back Squat',equipment:['barbell'],region:'lower'},
  {name:'Wall Push Up',equipment:['bodyweight'],region:'upper'},
  {name:'Push Up',equipment:['bench','bodyweight'],region:'upper'},
  {name:'Push Up',equipment:['bodyweight'],region:'core'},
  {name:'Bodyweight Squat to Calf Raise',equipment:['bodyweight'],region:'lower'},
  {name:'Seated Cable Row',equipment:['cable'],region:'upper'},
 ])assert.equal(supportedPose(item),undefined,item.name);
});
