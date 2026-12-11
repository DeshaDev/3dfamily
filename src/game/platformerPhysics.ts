import type { CharacterId } from '../lib/characterEngine';

export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';

export interface PlatformRect {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  style: 'wood' | 'grass' | 'cloud';
}

export interface SpringPad {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  launchVy: number;
  compression: number; // 0..1 visual spring bounce
}

export interface CollectibleStar {
  id: string;
  x: number;
  y: number;
  letterAr: string;
  wordAr: string;
  collected: boolean;
  bobOffset: number;
}

export interface WorldActor {
  id: CharacterId;
  x: number;
  y: number; // feet Y position
  vx: number;
  vy: number;
  width: number;
  height: number;
  facing: 1 | -1; // 1 = right, -1 = left
  onGround: boolean;
  crouching: boolean;
  jumpsRemaining: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  gaitPhase: number; // distance-synced walk cycle radians
  scaleX: number;
  scaleY: number;
  waveTimer: number;
  blinkTimer: number;
  isBlinking: boolean;
  speechText: string | null;
  speechTimer: number;
  isSpeaking: boolean;
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'dust' | 'star' | 'ring';
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  dashJustPressed: boolean;
  interactJustPressed: boolean;
}

export interface StepEvents {
  jumped: boolean;
  doubleJumped: boolean;
  landed: boolean;
  dashed: boolean;
  springBounced: boolean;
  collectedStar: CollectibleStar | null;
  interactedNpcId: CharacterId | null;
  allStarsCollected: boolean;
}

export interface GameWorldState {
  phase: GamePhase;
  worldWidth: number;
  worldHeight: number;
  groundY: number;
  cameraX: number;
  time: number;
  activePlayerId: CharacterId;
  actors: Record<CharacterId, WorldActor>;
  platforms: PlatformRect[];
  springs: SpringPad[];
  stars: CollectibleStar[];
  particles: PooledParticle[];
  particleCursor: number;
  starsCollected: number;
  nearbyNpcId: CharacterId | null;
  playTimeSeconds: number;
  hitstopTimer: number;
}

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 560;
export const GROUND_Y = 468;

const PHYSICS = {
  maxRunSpeed: 330,
  dashSpeed: 590,
  dashDuration: 0.16,
  dashCooldown: 0.55,
  groundAccel: 2400,
  groundDecel: 2600,
  airAccel: 1700,
  airDecel: 700,
  gravity: 1680,
  maxFallSpeed: 880,
  jumpVelocity: -630,
  doubleJumpVelocity: -575,
  coyoteDuration: 0.11,
  jumpBufferDuration: 0.12,
  npcInteractRange: 135,
  particlePoolSize: 96,
} as const;

const ALL_CHARACTER_IDS: readonly CharacterId[] = ['sami', 'boy', 'girl', 'father', 'mother'];

const ACTOR_DIMENSIONS: Record<CharacterId, { width: number; height: number; spawnX: number }> = {
  sami: { width: 46, height: 98, spawnX: 270 },
  boy: { width: 44, height: 86, spawnX: 430 },
  girl: { width: 42, height: 82, spawnX: 840 },
  mother: { width: 48, height: 120, spawnX: 1460 },
  father: { width: 52, height: 128, spawnX: 2040 },
};

function createPlatforms(): PlatformRect[] {
  return [
    { id: 'p1', x: 470, y: 372, width: 165, height: 22, style: 'wood' },
    { id: 'p2', x: 700, y: 300, width: 185, height: 22, style: 'grass' },
    { id: 'p3', x: 980, y: 356, width: 170, height: 22, style: 'wood' },
    { id: 'p4', x: 1190, y: 262, width: 190, height: 22, style: 'cloud' },
    { id: 'p5', x: 1580, y: 355, width: 175, height: 22, style: 'wood' },
    { id: 'p6', x: 1810, y: 278, width: 180, height: 22, style: 'grass' },
    { id: 'p7', x: 2150, y: 344, width: 195, height: 22, style: 'wood' },
    { id: 'p8', x: 2300, y: 242, width: 170, height: 22, style: 'cloud' },
  ];
}

function createSprings(): SpringPad[] {
  return [
    { id: 's1', x: 645, y: GROUND_Y - 18, width: 56, height: 18, launchVy: -850, compression: 0 },
    { id: 's2', x: 1125, y: GROUND_Y - 18, width: 56, height: 18, launchVy: -870, compression: 0 },
    { id: 's3', x: 1760, y: GROUND_Y - 18, width: 56, height: 18, launchVy: -850, compression: 0 },
    { id: 's4', x: 2245, y: GROUND_Y - 18, width: 56, height: 18, launchVy: -880, compression: 0 },
  ];
}

function createStars(): CollectibleStar[] {
  return [
    { id: 'st1', x: 552, y: 326, letterAr: 'أ', wordAr: 'أرنب', collected: false, bobOffset: 0.0 },
    { id: 'st2', x: 792, y: 252, letterAr: 'ب', wordAr: 'بيت', collected: false, bobOffset: 0.7 },
    { id: 'st3', x: 1065, y: 310, letterAr: 'ت', wordAr: 'تفاحة', collected: false, bobOffset: 1.4 },
    { id: 'st4', x: 1285, y: 212, letterAr: 'ج', wordAr: 'جمل', collected: false, bobOffset: 2.1 },
    { id: 'st5', x: 1410, y: 416, letterAr: 'ح', wordAr: 'حديقة', collected: false, bobOffset: 2.8 },
    { id: 'st6', x: 1665, y: 308, letterAr: 'د', wordAr: 'دار', collected: false, bobOffset: 3.5 },
    { id: 'st7', x: 1900, y: 230, letterAr: 'س', wordAr: 'سمكة', collected: false, bobOffset: 4.2 },
    { id: 'st8', x: 2010, y: 416, letterAr: 'ش', wordAr: 'شمس', collected: false, bobOffset: 4.9 },
    { id: 'st9', x: 2248, y: 298, letterAr: 'ع', wordAr: 'عائلة', collected: false, bobOffset: 5.6 },
    { id: 'st10', x: 2385, y: 192, letterAr: 'ق', wordAr: 'قمر', collected: false, bobOffset: 6.1 },
  ];
}

function createParticlePool(): PooledParticle[] {
  const pool: PooledParticle[] = [];
  for (let i = 0; i < PHYSICS.particlePoolSize; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      color: '#FFFFFF',
      life: 0,
      maxLife: 0.5,
      kind: 'dust',
    });
  }
  return pool;
}

function createActor(id: CharacterId, index: number): WorldActor {
  const dims = ACTOR_DIMENSIONS[id];
  return {
    id,
    x: dims.spawnX,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    width: dims.width,
    height: dims.height,
    facing: id === 'sami' || id === 'boy' || id === 'girl' ? 1 : -1,
    onGround: true,
    crouching: false,
    jumpsRemaining: 2,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    gaitPhase: 0,
    scaleX: 1,
    scaleY: 1,
    waveTimer: 0,
    blinkTimer: 1.8 + index * 0.9,
    isBlinking: false,
    speechText: null,
    speechTimer: 0,
    isSpeaking: false,
  };
}

export function createInitialGameWorld(
  activePlayerId: CharacterId = 'sami',
  phase: GamePhase = 'title',
): GameWorldState {
  return {
    phase,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
    groundY: GROUND_Y,
    cameraX: 0,
    time: 0,
    activePlayerId,
    actors: {
      sami: createActor('sami', 0),
      boy: createActor('boy', 1),
      girl: createActor('girl', 2),
      mother: createActor('mother', 3),
      father: createActor('father', 4),
    },
    platforms: createPlatforms(),
    springs: createSprings(),
    stars: createStars(),
    particles: createParticlePool(),
    particleCursor: 0,
    starsCollected: 0,
    nearbyNpcId: null,
    playTimeSeconds: 0,
    hitstopTimer: 0,
  };
}

export function spawnPooledParticles(
  world: GameWorldState,
  x: number,
  y: number,
  count: number,
  color: string,
  kind: PooledParticle['kind'] = 'dust',
  speedScale = 1,
): void {
  const len = world.particles.length;
  for (let i = 0; i < count; i++) {
    const p = world.particles[world.particleCursor % len];
    world.particleCursor = (world.particleCursor + 1) % len;
    const angle = (Math.PI * 2 * i) / Math.max(1, count) + ((i * 0.618) % 0.5);
    const speed = (45 + (i % 4) * 28) * speedScale;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = kind === 'dust' ? -Math.abs(Math.sin(angle) * speed * 0.6) - 18 : Math.sin(angle) * speed - 45;
    p.size = kind === 'ring' ? 14 : kind === 'star' ? 6 + (i % 3) * 2 : 4 + (i % 3) * 2;
    p.color = color;
    p.maxLife = kind === 'ring' ? 0.3 : kind === 'star' ? 0.65 : 0.42;
    p.life = p.maxLife;
    p.kind = kind;
  }
}

export function switchActivePlayer(world: GameWorldState, nextId: CharacterId): void {
  if (world.activePlayerId === nextId) return;
  const previous = world.actors[world.activePlayerId];
  previous.vx = 0;
  previous.crouching = false;
  previous.dashTimer = 0;

  world.activePlayerId = nextId;
  const next = world.actors[nextId];
  next.waveTimer = 0.6;
  next.scaleX = 0.9;
  next.scaleY = 1.12;
  spawnPooledParticles(world, next.x, next.y - 24, 8, '#0F766E', 'star', 1.1);
}

export function triggerActorSpeech(
  world: GameWorldState,
  characterId: CharacterId,
  text: string,
  durationSeconds = 4.5,
): void {
  const actor = world.actors[characterId];
  actor.speechText = text;
  actor.speechTimer = durationSeconds;
  actor.isSpeaking = true;
  actor.waveTimer = Math.max(actor.waveTimer, 1.0);
}

export function clearActorSpeech(world: GameWorldState, characterId?: CharacterId): void {
  const ids: readonly CharacterId[] = characterId ? [characterId] : ALL_CHARACTER_IDS;
  for (const id of ids) {
    world.actors[id].isSpeaking = false;
    if (world.actors[id].speechTimer > 1.2) {
      world.actors[id].speechTimer = 1.2;
    }
  }
}

export function stepGameWorld(
  world: GameWorldState,
  rawDt: number,
  input: InputSnapshot,
  viewportWidth: number,
): StepEvents {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  world.time += dt;

  const events: StepEvents = {
    jumped: false,
    doubleJumped: false,
    landed: false,
    dashed: false,
    springBounced: false,
    collectedStar: null,
    interactedNpcId: null,
    allStarsCollected: false,
  };

  // Update pooled particles even during hitstop / title screen
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind !== 'ring') {
      p.vy += 260 * dt;
    } else {
      p.size += 55 * dt;
    }
  }

  // Update blink & speech timers for all actors
  for (const id of ALL_CHARACTER_IDS) {
    const actor = world.actors[id];
    actor.blinkTimer -= dt;
    if (actor.blinkTimer <= 0) {
      if (actor.isBlinking) {
        actor.isBlinking = false;
        actor.blinkTimer = 2.4 + ((world.time * 1.7 + actor.x) % 2.4);
      } else {
        actor.isBlinking = true;
        actor.blinkTimer = 0.13;
      }
    }

    if (actor.waveTimer > 0) {
      actor.waveTimer = Math.max(0, actor.waveTimer - dt);
    }

    if (actor.speechTimer > 0 && !actor.isSpeaking) {
      actor.speechTimer -= dt;
      if (actor.speechTimer <= 0) {
        actor.speechText = null;
      }
    }

    // Damped squash-and-stretch recovery
    const recover = 1 - Math.exp(-14 * dt);
    actor.scaleX += (1 - actor.scaleX) * recover;
    actor.scaleY += (1 - actor.scaleY) * recover;
  }

  // Spring compression recovery
  for (const spring of world.springs) {
    if (spring.compression > 0) {
      spring.compression = Math.max(0, spring.compression - dt * 5.2);
    }
  }

  if (world.phase === 'title') {
    // Gentle scenic camera pan on title screen
    const maxCam = Math.max(0, world.worldWidth - viewportWidth);
    world.cameraX = ((Math.sin(world.time * 0.18) + 1) * 0.5) * Math.min(maxCam, 900);
    return events;
  }

  if (world.phase !== 'playing') {
    return events;
  }

  if (world.hitstopTimer > 0) {
    world.hitstopTimer = Math.max(0, world.hitstopTimer - dt);
    return events;
  }

  world.playTimeSeconds += dt;

  const player = world.actors[world.activePlayerId];
  const wasOnGround = player.onGround;
  const prevY = player.y;

  // Cooldowns & buffers
  if (player.dashCooldown > 0) {
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  }
  if (input.jumpJustPressed) {
    player.jumpBufferTimer = PHYSICS.jumpBufferDuration;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.onGround) {
    player.coyoteTimer = PHYSICS.coyoteDuration;
    player.jumpsRemaining = 2;
  } else if (player.coyoteTimer > 0) {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  // Crouch intent
  player.crouching = input.down && player.onGround && player.dashTimer <= 0;

  // Dash initiation
  if (input.dashJustPressed && player.dashCooldown <= 0 && !player.crouching) {
    const dir = input.right ? 1 : input.left ? -1 : player.facing;
    player.facing = dir;
    player.dashTimer = PHYSICS.dashDuration;
    player.dashCooldown = PHYSICS.dashCooldown;
    player.vx = dir * PHYSICS.dashSpeed;
    player.vy = Math.min(player.vy, 0);
    player.scaleX = 1.24;
    player.scaleY = 0.84;
    events.dashed = true;
    spawnPooledParticles(world, player.x - dir * 16, player.y - 28, 6, '#94D2C5', 'dust', 1.2);
  }

  // Horizontal movement
  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
  } else {
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const maxSpeed = player.crouching ? PHYSICS.maxRunSpeed * 0.42 : PHYSICS.maxRunSpeed;

    if (moveDir !== 0) {
      player.facing = moveDir as 1 | -1;
      const accel = player.onGround ? PHYSICS.groundAccel : PHYSICS.airAccel;
      player.vx += moveDir * accel * dt;
      if (Math.abs(player.vx) > maxSpeed) {
        player.vx = Math.sign(player.vx) * maxSpeed;
      }
    } else {
      const decel = player.onGround ? PHYSICS.groundDecel : PHYSICS.airDecel;
      if (Math.abs(player.vx) <= decel * dt) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * decel * dt;
      }
    }
  }

  // Jump execution (ground/coyote jump OR double jump)
  if (player.jumpBufferTimer > 0) {
    if (player.coyoteTimer > 0) {
      player.vy = PHYSICS.jumpVelocity;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.jumpsRemaining = 1;
      player.scaleX = 0.85;
      player.scaleY = 1.18;
      events.jumped = true;
      spawnPooledParticles(world, player.x, player.y, 5, '#E2DDD2', 'dust', 0.9);
    } else if (player.jumpsRemaining > 0) {
      player.vy = PHYSICS.doubleJumpVelocity;
      player.jumpsRemaining -= 1;
      player.jumpBufferTimer = 0;
      player.scaleX = 0.84;
      player.scaleY = 1.2;
      events.doubleJumped = true;
      spawnPooledParticles(world, player.x, player.y - 6, 1, '#FFFFFF', 'ring', 0.2);
      spawnPooledParticles(world, player.x, player.y - 4, 5, '#F5D06B', 'star', 0.9);
    }
  }

  // Variable jump height cut when button released early
  if (input.jumpJustReleased && player.vy < -180) {
    player.vy *= 0.48;
  }

  // Gravity & integration
  if (player.dashTimer <= 0) {
    player.vy = Math.min(PHYSICS.maxFallSpeed, player.vy + PHYSICS.gravity * dt);
  }

  const prevX = player.x;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // World horizontal bounds
  const halfW = player.width * 0.5;
  if (player.x < halfW + 18) {
    player.x = halfW + 18;
    player.vx = 0;
  } else if (player.x > world.worldWidth - halfW - 18) {
    player.x = world.worldWidth - halfW - 18;
    player.vx = 0;
  }

  // One-way platform landing collision (skip if holding down while falling fast)
  player.onGround = false;
  if (player.vy >= 0) {
    for (const plat of world.platforms) {
      const withinX = player.x + halfW * 0.65 > plat.x && player.x - halfW * 0.65 < plat.x + plat.width;
      const crossedTop = prevY <= plat.y + 8 && player.y >= plat.y;
      if (withinX && crossedTop) {
        player.y = plat.y;
        player.vy = 0;
        player.onGround = true;
        break;
      }
    }
  }

  // Ground collision
  if (player.y >= world.groundY) {
    player.y = world.groundY;
    player.vy = 0;
    player.onGround = true;
  }

  // Spring pad collision
  if (player.vy >= 0) {
    for (const spring of world.springs) {
      const withinSpringX =
        player.x + halfW * 0.6 > spring.x && player.x - halfW * 0.6 < spring.x + spring.width;
      const hitTop = player.y >= spring.y - 4 && player.y <= spring.y + spring.height + 10;
      if (withinSpringX && hitTop) {
        player.y = spring.y;
        player.vy = spring.launchVy;
        player.onGround = false;
        player.jumpsRemaining = 1;
        player.scaleX = 0.78;
        player.scaleY = 1.26;
        spring.compression = 1;
        events.springBounced = true;
        spawnPooledParticles(world, spring.x + spring.width * 0.5, spring.y, 8, '#F29F7E', 'star', 1.2);
        break;
      }
    }
  }

  // Landing squash & dust
  if (!wasOnGround && player.onGround) {
    player.scaleX = 1.22;
    player.scaleY = 0.78;
    events.landed = true;
    spawnPooledParticles(world, player.x, player.y, 6, '#DCD5C7', 'dust', 0.85);
  }

  // Distance-synced walk gait (zero skating!)
  const distMoved = Math.abs(player.x - prevX);
  if (player.onGround && distMoved > 0.1) {
    player.gaitPhase += distMoved * 0.085;
  } else if (player.onGround) {
    // Settle smoothly toward neutral stance
    player.gaitPhase *= Math.max(0, 1 - dt * 12);
  }

  // Collect Arabic letter stars
  const playerCenterY = player.y - player.height * 0.5;
  for (const star of world.stars) {
    if (star.collected) continue;
    const dx = player.x - star.x;
    const dy = playerCenterY - star.y;
    if (dx * dx + dy * dy <= 44 * 44) {
      star.collected = true;
      world.starsCollected += 1;
      events.collectedStar = star;
      world.hitstopTimer = 0.035;
      player.scaleX = 1.12;
      player.scaleY = 1.12;
      spawnPooledParticles(world, star.x, star.y, 14, '#F4C44E', 'star', 1.35);
      if (world.starsCollected >= world.stars.length) {
        events.allStarsCollected = true;
        world.phase = 'victory';
      }
      break;
    }
  }

  // Find closest NPC family member & make NPCs gently face the player when close
  let closestNpc: CharacterId | null = null;
  let closestDist: number = PHYSICS.npcInteractRange;
  for (const id of ALL_CHARACTER_IDS) {
    if (id === world.activePlayerId) continue;
    const npc = world.actors[id];
    const dist = Math.hypot(npc.x - player.x, npc.y - player.y);
    if (dist < 220) {
      npc.facing = player.x >= npc.x ? 1 : -1;
    }
    if (dist < closestDist) {
      closestDist = dist;
      closestNpc = id;
    }
  }
  world.nearbyNpcId = closestNpc;

  if (input.interactJustPressed && closestNpc) {
    events.interactedNpcId = closestNpc;
    world.actors[closestNpc].waveTimer = 1.2;
  }

  // Smooth camera tracking with slight look-ahead
  const lookAhead = player.facing * 70;
  const targetCameraX = Math.max(
    0,
    Math.min(world.worldWidth - viewportWidth, player.x + lookAhead - viewportWidth * 0.5),
  );
  const camAlpha = 1 - Math.exp(-7.5 * dt);
  world.cameraX += (targetCameraX - world.cameraX) * camAlpha;

  return events;
}
