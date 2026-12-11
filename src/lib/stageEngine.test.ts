import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_VOICE_PROFILES,
  FAMILY_DIALOGUE_SCRIPT,
  INITIAL_STAGE_STATES,
  STAGE_BOUNDS,
  clampStagePosition,
  computeDepthScale,
  moveCharacterByDelta,
  moveCharacterToTarget,
  resetAllStageStates,
  validateSpeakRequest,
} from './stageEngine';

test('clampStagePosition keeps coordinates strictly within stage bounds', () => {
  assert.deepEqual(clampStagePosition(-20, 10), {
    x: STAGE_BOUNDS.minX,
    y: STAGE_BOUNDS.minY,
  });
  assert.deepEqual(clampStagePosition(130, 120), {
    x: STAGE_BOUNDS.maxX,
    y: STAGE_BOUNDS.maxY,
  });
  assert.deepEqual(clampStagePosition(45, 70), { x: 45, y: 70 });
});

test('moveCharacterByDelta updates coordinates, facing direction, and walk action', () => {
  const start = { ...INITIAL_STAGE_STATES.mother, x: 40, y: 74, facing: 'right' as const };
  const movedLeft = moveCharacterByDelta(start, -10, 4);
  assert.equal(movedLeft.x, 30);
  assert.equal(movedLeft.y, 78);
  assert.equal(movedLeft.facing, 'left');
  assert.equal(movedLeft.action, 'walk');

  const movedRight = moveCharacterByDelta(movedLeft, 15, 0);
  assert.equal(movedRight.x, 45);
  assert.equal(movedRight.facing, 'right');
});

test('moveCharacterToTarget moves and faces clicked stage coordinates', () => {
  const start = { ...INITIAL_STAGE_STATES.boy, x: 78, y: 78, facing: 'left' as const };
  const moved = moveCharacterToTarget(start, 25, 62);
  assert.equal(moved.x, 25);
  assert.equal(moved.y, 62);
  assert.equal(moved.facing, 'left');
  assert.equal(moved.action, 'walk');
});

test('computeDepthScale increases smoothly as character walks forward', () => {
  const backScale = computeDepthScale(STAGE_BOUNDS.minY);
  const frontScale = computeDepthScale(STAGE_BOUNDS.maxY);
  assert.ok(frontScale > backScale);
  assert.equal(backScale, 0.86);
  assert.equal(frontScale, 1.08);
});

test('all 5 characters including Sami have distinct Gemini voice personas and dialogue turns', () => {
  const voiceNames = new Set(Object.values(CHARACTER_VOICE_PROFILES).map((p) => p.voiceName));
  assert.equal(voiceNames.size, 5);
  assert.equal(FAMILY_DIALOGUE_SCRIPT.length, 5);
  const reset = resetAllStageStates();
  assert.equal(Object.keys(reset).length, 5);
});

test('validateSpeakRequest validates characterId and Arabic text length', () => {
  assert.equal(validateSpeakRequest({ characterId: 'sami', text: 'أهلاً أنا سامي!' }).valid, true);
  assert.equal(validateSpeakRequest({ characterId: 'mother', text: 'مرحباً بكم' }).valid, true);
  assert.equal(validateSpeakRequest({ characterId: 'mother', text: '   ' }).valid, false);
  assert.equal(validateSpeakRequest({ characterId: 'unknown', text: 'أهلاً' }).valid, false);
  assert.equal(validateSpeakRequest({ characterId: 'boy', text: 'م'.repeat(265) }).valid, false);
});
