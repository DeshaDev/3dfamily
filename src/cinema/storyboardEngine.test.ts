import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CINEMA_DURATION_SEC,
  DEFAULT_CINEMA_SHOTS,
  evaluateCinemaFrame,
  evaluateLightningAtTime,
  evaluateLipSync,
  formatTimecode,
  getShotAtTime,
  type CinemaSceneConfig,
} from './storyboardEngine';

const BASE_CONFIG: CinemaSceneConfig = {
  durationSec: DEFAULT_CINEMA_DURATION_SEC,
  rainIntensity: 'storm',
  letterbox: true,
  rescuer: 'father',
};

test('storyboard covers 20 seconds across 4 contiguous animated shots with speech windows', () => {
  assert.equal(DEFAULT_CINEMA_SHOTS.length, 4);
  assert.equal(DEFAULT_CINEMA_SHOTS[0].startSec, 0);
  assert.equal(DEFAULT_CINEMA_SHOTS[3].endSec, 20);

  for (let i = 1; i < DEFAULT_CINEMA_SHOTS.length; i++) {
    assert.equal(DEFAULT_CINEMA_SHOTS[i].startSec, DEFAULT_CINEMA_SHOTS[i - 1].endSec);
  }

  assert.equal(getShotAtTime(1.8).id, 'shot-1-establishing');
  assert.equal(getShotAtTime(6.8).id, 'shot-2-lightning-closeup');
  assert.equal(getShotAtTime(12.2).id, 'shot-3-downpour-tracking');
  assert.equal(getShotAtTime(17.5).id, 'shot-4-umbrella-rescue');
});

test('lightning flash peaks sharply at 6.75s and triggers startled reaction + book overhead shield', () => {
  const quiet = evaluateLightningAtTime(2.0);
  assert.equal(quiet.flash, 0);
  assert.equal(quiet.activeBolt, null);

  const strike = evaluateLightningAtTime(6.75);
  assert.ok(strike.flash > 0.85);
  assert.ok(strike.boltVisibility > 0.8);

  const shot2Peak = evaluateCinemaFrame(6.75, BASE_CONFIG);
  assert.equal(shot2Peak.layla.emotion, 'startled');
  assert.ok(shot2Peak.layla.bookOverhead > 0.8, 'Layla should hold her book overhead during downpour');
  assert.ok(shot2Peak.layla.lookY < -0.5, 'Layla should look up at the lightning sky');
  assert.ok(shot2Peak.layla.mouthOpen > 0.5, 'Layla should gasp/speak at lightning peak');
});

test('Shot 3 animates brisk running stride and Shot 4 animates parent-child eye contact and interaction', () => {
  const shot3Run = evaluateCinemaFrame(12.2, BASE_CONFIG);
  assert.equal(shot3Run.layla.strideAmp, 1.0);
  assert.equal(shot3Run.layla.bookOverhead, 1.0);
  assert.equal(shot3Run.rescuer.visible, false);

  const shot4Rescue = evaluateCinemaFrame(17.8, BASE_CONFIG);
  assert.equal(shot4Rescue.rescuer.visible, true);
  assert.equal(shot4Rescue.layla.emotion, 'happy');
  assert.ok(shot4Rescue.layla.bookOverhead < 0.05, 'Layla lowers her book once sheltered under the umbrella');
  assert.ok(shot4Rescue.rescuer.umbrellaOpen > 0.95);
  assert.ok(shot4Rescue.rescuer.lookX < -0.5 && shot4Rescue.rescuer.lookY > 0.2, 'Rescuer looks down affectionately at Layla');
  assert.ok(shot4Rescue.lighting.warmth > 0.55, 'Shot 4 transitions to warm golden lighting');
});

test('lip-sync generates active mouth movement during speech and closes when silent', () => {
  const silent = evaluateLipSync(3.0, false);
  assert.equal(silent.open, 0);

  let maxOpen = 0;
  for (let t = 6.0; t < 7.0; t += 0.05) {
    maxOpen = Math.max(maxOpen, evaluateLipSync(t, true).open);
  }
  assert.ok(maxOpen > 0.65, 'Speaking lip-sync should open mouth smoothly across syllables');
});

test('custom subtitles, mother rescuer, and timecode formatting work cleanly', () => {
  const motherFrame = evaluateCinemaFrame(17.0, {
    ...BASE_CONFIG,
    rescuer: 'mother',
  });
  assert.equal(motherFrame.subtitle.speaker, 'mother');
  assert.match(motherFrame.subtitle.text, /ماما/);

  const customFrame = evaluateCinemaFrame(7.0, {
    ...BASE_CONFIG,
    customSubtitles: { 'shot-2-lightning-closeup': 'نص مخصص من المخرج!' },
  });
  assert.equal(customFrame.subtitle.text, 'نص مخصص من المخرج!');
  assert.equal(formatTimecode(20), '00:20');
  assert.equal(formatTimecode(65), '01:05');
});
