export interface PlayerControls {
  up: string;
  down: string;
  left: string;
  right: string;
  attack: string; // P
  skill: string;  // O
}

export type AnimationState = 'idle' | 'walk' | 'attack' | 'dance';

export interface GameSettings {
  controls: PlayerControls;
  soundEnabled: boolean;
  cameraZoom: number;
  cameraAngle: number; // Pitch in degrees
  speed: number;
}

export interface Enemy {
  id: string;
  x: number;
  z: number;
  y: number; // height offset
  hp: number; // 2 HP for regular enemies
  maxHp: number;
  type: 'slime' | 'dummy' | 'normal' | 'boss';
  name: string;
  isHit: boolean;
  hitTimer: number;
  flashWhiteTimer: number; // For rapid white flashing on final blow
  flashRedTimer: number;   // For red flash when attacking player
  facing: 'left' | 'right';
  state: 'idle' | 'walk' | 'attack';
  velX: number;
  velZ: number;
  knockbackTimer: number;
  knockbackX: number;
  knockbackZ: number;
  deathAnimationTimer: number; // For clean exit/disappearing effect
  animFrame: number;
  animTimer: number;
}

export interface PotionItem {
  id: string;
  x: number;
  z: number;
  active: boolean;
  pulseTimer: number;
}

export interface Fireball {
  id: string;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  x: number;
  y: number;
  z: number;
  progress: number; // 0 to 1
  speed: number;
  warningScale: number; // indicator circle size
}

export interface DamageText {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
  color: string;
  timer: number;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}
