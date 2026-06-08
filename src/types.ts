export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'GAMEOVER' | 'VICTORY' | 'UPGRADES';

export type EnemyType = 'SCOUT' | 'CHASER' | 'TANK' | 'SPEEDSTER' | 'BOSS';

export interface Weapon {
  id: string;
  name: string;
  maxAmmo: number;
  ammo: number;
  damage: number;
  fireRate: number; // in ms
  range: number;
  color: string;
  scale: [number, number, number];
  modelType: 'pistol' | 'shotgun' | 'rifle' | 'laser';
  unlocked: boolean;
  cost: number;
  description: string;
}

export interface PlayerStats {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  score: number;
  kills: number;
  credits: number;
  wave: number;
  moveSpeed: number;
  damageMultiplier: number;
  shieldRegenRate: number;
}

export interface Enemy {
  id: string;
  type: EnemyType;
  x: number;
  z: number;
  y: number;
  health: number;
  maxHealth: number;
  speed: number;
  damage: number;
  scoreValue: number;
  creditValue: number;
  color: string;
  height: number;
  radius: number;
  lastAttackTime: number;
  attackCooldown: number; // in ms
  pulseValue?: number; // for animations
  isFlashing?: boolean; // hit flash
  flashDuration?: number;
}

export interface Bullet {
  id: string;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  damage: number;
  range: number;
  distanceTraveled: number;
  color: string;
  owner: 'player' | 'enemy';
  size: number;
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
  life: number; // 0 to 1
  decay: number;
}

export interface UpgradeItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  currentLevel: number;
  maxLevel: number;
  statName: keyof PlayerStats | 'weaponUnlock';
  multiplier: number;
}
