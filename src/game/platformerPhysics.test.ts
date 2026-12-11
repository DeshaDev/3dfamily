import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GROUND_Y,
  createInitialGameWorld,
  stepGameWorld,
  switchActivePlayer,
  type InputSnapshot,
} from './platformerPhysics';

const NEUTRAL_INPUT: InputSnapshot = {
  left: false,
  right: false,
  down: false,
  jumpHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
  dashJustPressed: false,
  interactJustPressed: false,
};

test('holding right moves active character Sami smoothly and advances distance-synced gait', () => {
  const world = createInitialGameWorld('sami', 'playing');
  const startX = world.actors.sami.x;

  for (let i = 0; i < 20; i++) {
    stepGameWorld(world, 0.016, { ...NEUTRAL_INPUT, right: true }, 960);
  }

  assert.ok(world.actors.sami.x > startX + 60);
  assert.equal(world.actors.sami.facing, 1);
  assert.ok(world.actors.sami.gaitPhase > 1);
});

test('jump, double jump, and landing work with squash-and-stretch', () => {
  const world = createInitialGameWorld('girl', 'playing');

  // Initial jump
  const jumpEv = stepGameWorld(
    world,
    0.016,
    { ...NEUTRAL_INPUT, jumpHeld: true, jumpJustPressed: true },
    960,
  );
  assert.equal(jumpEv.jumped, true);
  assert.equal(world.actors.girl.onGround, false);
  assert.ok(world.actors.girl.vy < -500);

  // Mid-air step then double jump
  for (let i = 0; i < 6; i++) {
    stepGameWorld(world, 0.016, { ...NEUTRAL_INPUT, jumpHeld: true }, 960);
  }
  const doubleEv = stepGameWorld(
    world,
    0.016,
    { ...NEUTRAL_INPUT, jumpHeld: true, jumpJustPressed: true },
    960,
  );
  assert.equal(doubleEv.doubleJumped, true);
  assert.equal(world.actors.girl.jumpsRemaining, 0);

  // Let gravity land back on ground
  let landed = false;
  for (let i = 0; i < 120; i++) {
    const ev = stepGameWorld(world, 0.016, NEUTRAL_INPUT, 960);
    if (ev.landed) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(world.actors.girl.y, GROUND_Y);
  assert.equal(world.actors.girl.onGround, true);
});

test('spring pad launches character upward into the air', () => {
  const world = createInitialGameWorld('father', 'playing');
  const spring = world.springs[0];
  world.actors.father.x = spring.x + spring.width * 0.5;
  world.actors.father.y = spring.y;
  world.actors.father.vy = 80;

  const ev = stepGameWorld(world, 0.016, NEUTRAL_INPUT, 960);
  assert.equal(ev.springBounced, true);
  assert.ok(world.actors.father.vy <= -800);
});

test('collecting all Arabic letter stars triggers victory phase', () => {
  const world = createInitialGameWorld('mother', 'playing');

  for (let i = 0; i < world.stars.length; i++) {
    const star = world.stars[i];
    world.actors.mother.x = star.x;
    world.actors.mother.y = star.y + world.actors.mother.height * 0.5;
    world.hitstopTimer = 0;
    const ev = stepGameWorld(world, 0.016, NEUTRAL_INPUT, 960);
    assert.equal(ev.collectedStar?.id, star.id);
    if (i === world.stars.length - 1) {
      assert.equal(ev.allStarsCollected, true);
    }
  }

  assert.equal(world.starsCollected, world.stars.length);
  assert.equal(world.phase, 'victory');
});

test('switching active character transfers control and nearby NPC interaction fires cleanly', () => {
  const world = createInitialGameWorld('boy', 'playing');
  switchActivePlayer(world, 'mother');
  assert.equal(world.activePlayerId, 'mother');

  // Stand next to father NPC
  world.actors.mother.x = world.actors.father.x - 60;
  world.actors.mother.y = GROUND_Y;
  const ev = stepGameWorld(
    world,
    0.016,
    { ...NEUTRAL_INPUT, interactJustPressed: true },
    960,
  );
  assert.equal(world.nearbyNpcId, 'father');
  assert.equal(ev.interactedNpcId, 'father');
});
