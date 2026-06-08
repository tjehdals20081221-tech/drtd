import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameState, Enemy, Bullet, Particle, PlayerStats, Weapon, UpgradeItem, EnemyType } from './types';
import { GameHUD } from './components/GameHUD';
import { WeaponShop } from './components/WeaponShop';
import { 
  playShootSound, 
  playExplosionSound, 
  playHurtSound, 
  playReloadSound, 
  playLevelUpSound,
  setMutedState,
  getMutedState
} from './sound';
import { Flame, Play, RefreshCw, Volume2, VolumeX, Shield, Heart, Zap, Crosshair } from 'lucide-react';

// ARENA BOUNDARY CONSTANT
const ARENA_SIZE = 75; // -75 to 75
const ENEMY_SPAWN_RADIUS = 60;

export default function App() {
  // Canvas & Three.js Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pointerLockedRef = useRef<boolean>(false);

  // Keyboard States Ref
  const keysPressedRef = useRef<{ [key: string]: boolean }>({});

  // Player position & motion variables held in refs for 60fps loop performance
  const playerPosRef = useRef({ x: 0, y: 0, z: 0 });
  const playerVelYRef = useRef<number>(0);
  const cameraRotationRef = useRef({ yaw: 0, pitch: 0 });
  const lastShotTimeRef = useRef<number>(0);

  // Entities held in refs for real-time physics and drawing updates (bypassing react latency)
  const enemiesRef = useRef<Enemy[]>([]);
  const enemyMeshesRef = useRef<Map<string, THREE.Group>>(new Map());
  const bulletsRef = useRef<Bullet[]>([]);
  const bulletMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const particlesRef = useRef<Particle[]>([]);
  const particleMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());

  // Muzzle muzzle-flare light ref
  const muzzleFlashLightRef = useRef<THREE.PointLight | null>(null);
  const muzzleFlashMeshRef = useRef<THREE.Mesh | null>(null);
  const muzzleFlashTimerRef = useRef<number>(0);

  // Gun bobbing and recoil variables
  const gunRef = useRef<THREE.Group | null>(null);
  const gunRecoilRef = useRef<number>(0);
  const walkBobTimerRef = useRef<number>(0);

  // React States for HUD rendering and Menu Navigation
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [bossActive, setBossActive] = useState<boolean>(false);
  const [waveCooldown, setWaveCooldown] = useState<number>(0);

  // Player Stats State
  const [playerStats, setPlayerStats] = useState<PlayerStats>({
    health: 100,
    maxHealth: 100,
    shield: 50,
    maxShield: 50,
    score: 0,
    kills: 0,
    credits: 0,
    wave: 0,
    moveSpeed: 0.15,
    damageMultiplier: 1.0,
    shieldRegenRate: 2.0, // shield regeneration points per second
  });

  // Weapon Repository State
  const [weapons, setWeapons] = useState<Weapon[]>([
    {
      id: 'pistol',
      name: 'NEON PEA-SHOOTER',
      maxAmmo: 12,
      ammo: 12,
      damage: 16,
      fireRate: 320,
      range: 45,
      color: '#06b6d4', // cyan
      scale: [0.15, 0.15, 0.45],
      modelType: 'pistol',
      unlocked: true,
      cost: 0,
      description: 'Standard emergency sidearm. Infinite battery, medium tactical impact.',
    },
    {
      id: 'rifle',
      name: 'PLASMA REPEATER',
      maxAmmo: 30,
      ammo: 30,
      damage: 22,
      fireRate: 140,
      range: 65,
      color: '#f59e0b', // amber / orange
      scale: [0.18, 0.18, 0.7],
      modelType: 'rifle',
      unlocked: false,
      cost: 25,
      description: 'Automatic high-speed emitter. Shreds enemy shielding in seconds.',
    },
    {
      id: 'shotgun',
      name: 'VORTEX SHOTGUN',
      maxAmmo: 6,
      ammo: 6,
      damage: 15, // Damage per pellet (5 pellets spawned)
      fireRate: 850,
      range: 20,
      color: '#ef4444', // red
      scale: [0.22, 0.22, 0.55],
      modelType: 'shotgun',
      unlocked: false,
      cost: 45,
      description: 'Short-range kinetic spreader. Decimates close targets with shrapnel waves.',
    },
    {
      id: 'laser',
      name: 'QUANTUM BEAMER',
      maxAmmo: 100,
      ammo: 100,
      damage: 8, // Rapid ticking damage
      fireRate: 45,
      range: 80,
      color: '#a855f7', // purple
      scale: [0.12, 0.12, 0.8],
      modelType: 'laser',
      unlocked: false,
      cost: 75,
      description: 'Unstable continuous wave disintegrator. Heavy output, locks targets.',
    },
  ]);

  const [activeWeaponIndex, setActiveWeaponIndex] = useState<number>(0);
  const activeWeapon = weapons[activeWeaponIndex];

  // Upgrades matrix state
  const [upgrades, setUpgrades] = useState<UpgradeItem[]>([
    {
      id: 'up_health',
      name: 'INTEGRITY BARRIER',
      description: 'Reinforces maximum hardware durability (+25 HP)',
      cost: 15,
      currentLevel: 0,
      maxLevel: 5,
      statName: 'maxHealth',
      multiplier: 25,
    },
    {
      id: 'up_shield',
      name: 'CAPACITOR MATRIX',
      description: 'Expands maximum energy shield load (+20 SP)',
      cost: 15,
      currentLevel: 0,
      maxLevel: 5,
      statName: 'maxShield',
      multiplier: 20,
    },
    {
      id: 'up_speed',
      name: 'SERVO KINETICS',
      description: 'Boosts walking hydraulic movement speeds (+12%)',
      cost: 12,
      currentLevel: 0,
      maxLevel: 4,
      statName: 'moveSpeed',
      multiplier: 0.12,
    },
    {
      id: 'up_damage',
      name: 'AMPLIFIED CORES',
      description: 'Modulates firing output with extra damage booster (+15%)',
      cost: 20,
      currentLevel: 0,
      maxLevel: 5,
      statName: 'damageMultiplier',
      multiplier: 0.15,
    },
    {
      id: 'up_regen',
      name: 'REGEN FLUIDS',
      description: 'Accelerates emergency shield self-charging rates (+30%)',
      cost: 10,
      currentLevel: 0,
      maxLevel: 4,
      statName: 'shieldRegenRate',
      multiplier: 0.3,
    },
  ]);

  // Reloading state
  const [isReloading, setIsReloading] = useState<boolean>(false);
  const [reloadProgress, setReloadProgress] = useState<number>(0);
  const reloadTimerRef = useRef<number | null>(null);

  // Trigger sound configuration
  const toggleMute = () => {
    const newState = !isMuted;
    setIsMuted(newState);
    setMutedState(newState);
  };

  // Pointer Lock handling functions
  const lockPointer = () => {
    if (gameState !== 'PLAYING') return;
    try {
      if (document.body.requestPointerLock) {
        document.body.requestPointerLock();
      }
    } catch (e) {
      console.warn('Pointer lock request denied', e);
    }
  };

  const unlockPointer = () => {
    try {
      if (document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch (e) {
      console.warn('Pointer exit failed', e);
    }
  };

  // Synchronize Pointer Lock from browser DOM
  useEffect(() => {
    const handLockChange = () => {
      const locked = document.pointerLockElement === document.body;
      pointerLockedRef.current = locked;
      setIsPointerLocked(locked);
    };

    document.addEventListener('pointerlockchange', handLockChange);
    return () => {
      document.removeEventListener('pointerlockchange', handLockChange);
    };
  }, []);

  // Initialize Scene, Camera, and Light System
  useEffect(() => {
    if (!containerRef.current) return;

    // SCENE
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020408);
    scene.fog = new THREE.FogExp2(0x020408, 0.015);
    sceneRef.current = scene;

    // CAMERA
    const camera = new THREE.PerspectiveCamera(
      70,
      containerRef.current.clientWidth / containerRef.current.clientHeight,
      0.1,
      1000
    );
    // Standard visual clearance (1.6 meters high)
    camera.position.set(0, 1.6, 0);
    scene.add(camera);
    cameraRef.current = camera;

    // RENDERER
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // ATMOSPHERIC EMBELLISHMENT: Grid floor
    const gridHelper = new THREE.GridHelper(300, 150, 0x0891b2, 0x022c22);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Floor solid platform
    const floorGeo = new THREE.PlaneGeometry(300, 300);
    const floorMat = new THREE.MeshBasicMaterial({ color: 0x020617 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    scene.add(floorMesh);

    // LIGHTS
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.12);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x06b6d4, 0.4);
    dirLight.position.set(20, 40, 20);
    scene.add(dirLight);

    // Dynamic point light for muzzle flares
    const muzzleLight = new THREE.PointLight(0xffaa00, 0, 15);
    camera.add(muzzleLight); // attached to camera so it moves with view
    muzzleLight.position.set(0.3, -0.2, -0.5);
    muzzleFlashLightRef.current = muzzleLight;

    // Spawn Arena Walls (Substantial boundaries)
    createArenaBoundaries(scene);

    // Build the procedural 3D Gun model attached to the camera
    recreateWeaponModel(activeWeapon, scene, camera);

    // Handle viewport resize
    const handleResize = () => {
      const width = containerRef.current?.clientWidth || window.innerWidth;
      const height = containerRef.current?.clientHeight || window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    // Keyboard & Mouse Events
    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = true;

      // Handle Reload key Press
      if (e.key.toLowerCase() === 'r') {
        triggerReload();
      }

      // Handle Weapon Switch numbers
      if (['1', '2', '3', '4'].includes(e.key)) {
        const index = parseInt(e.key) - 1;
        switchWeapon(index);
      }

      // Handle Quick Shop opener
      if (e.key.toLowerCase() === 'e') {
        setGameState((prev) => {
          if (prev === 'PLAYING') {
            unlockPointer();
            return 'UPGRADES';
          }
          if (prev === 'UPGRADES') {
            return 'PLAYING';
          }
          return prev;
        });
      }

      // Handle Escape Pause
      if (e.key === 'Escape') {
        setGameState((prev) => {
          if (prev === 'PLAYING') {
            return 'PAUSED';
          }
          if (prev === 'PAUSED') {
            // Wait, clicking resume will fire pointerlock
            return 'PLAYING';
          }
          if (prev === 'UPGRADES') {
            return 'PLAYING';
          }
          return prev;
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = false;
    };

    // Camera pointer lock look-around movement
    const handleMouseMove = (e: MouseEvent) => {
      if (pointerLockedRef.current) {
        // FPS look around
        const sensitivity = 0.0022;
        cameraRotationRef.current.yaw -= e.movementX * sensitivity;
        cameraRotationRef.current.pitch -= e.movementY * sensitivity;

        // Clamp head look lookUpDown limit
        cameraRotationRef.current.pitch = Math.max(
          -Math.PI / 2.3,
          Math.min(Math.PI / 2.3, cameraRotationRef.current.pitch)
        );
      } else {
        // Drag to look around fallback (if mouse is down and not running PointerLock)
        if (e.buttons === 1 && currentGameStateRef.current === 'PLAYING') {
          // Standard drag mouse
          const dragSensitivity = 0.005;
          cameraRotationRef.current.yaw -= e.movementX * dragSensitivity;
          cameraRotationRef.current.pitch -= e.movementY * dragSensitivity;
          cameraRotationRef.current.pitch = Math.max(
            -Math.PI / 2.3,
            Math.min(Math.PI / 2.3, cameraRotationRef.current.pitch)
          );
        }
      }
    };

    // Shooting Trigger (Mouse down)
    const handleMouseDown = (e: MouseEvent) => {
      if (currentGameStateRef.current !== 'PLAYING') return;

      // Auto-lock mouse on canvas click if playing and unlocked
      if (!pointerLockedRef.current && e.button === 0) {
        lockPointer();
      }

      if (e.button === 0) {
        keysPressedRef.current['shoot_click'] = true;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        keysPressedRef.current['shoot_click'] = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    // CLEANUP
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);

      // Clean scene and dom
      if (rendererRef.current && containerRef.current) {
        try {
          containerRef.current.removeChild(rendererRef.current.domElement);
        } catch (_) {}
      }
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  // Sync state reference to use safely inside the game loop to avoid React closure latency
  const currentGameStateRef = useRef<GameState>(gameState);
  useEffect(() => {
    currentGameStateRef.current = gameState;
  }, [gameState]);

  // Keep stats in ref for real-time reads inside loop speeds
  const statsRef = useRef<PlayerStats>(playerStats);
  useEffect(() => {
    statsRef.current = playerStats;
  }, [playerStats]);

  // Keep active weapon in ref for immediate loop lookups
  const activeWeaponRef = useRef<Weapon>(activeWeapon);
  useEffect(() => {
    activeWeaponRef.current = activeWeapon;
    // When active weapon swaps, rebuild the floating model on screen
    if (cameraRef.current && sceneRef.current) {
      recreateWeaponModel(activeWeapon, sceneRef.current, cameraRef.current);
    }
  }, [activeWeaponIndex, activeWeapon]);

  // Helper: Create the four neon border walls
  function createArenaBoundaries(scene: THREE.Scene) {
    const wallHeight = 8;
    const wallThick = 2;
    const wallGeoX = new THREE.BoxGeometry(ARENA_SIZE * 2, wallHeight, wallThick);
    const wallGeoZ = new THREE.BoxGeometry(wallThick, wallHeight, ARENA_SIZE * 2);

    // Material with subtle metal grid overlay color
    const wallMat = new THREE.MeshBasicMaterial({ color: 0x070c18 });

    // Fences
    const fenceMaterials = {
      north: new THREE.Mesh(wallGeoX, wallMat),
      south: new THREE.Mesh(wallGeoX, wallMat),
      east: new THREE.Mesh(wallGeoZ, wallMat),
      west: new THREE.Mesh(wallGeoZ, wallMat),
    };

    fenceMaterials.north.position.set(0, wallHeight / 2, -ARENA_SIZE);
    fenceMaterials.south.position.set(0, wallHeight / 2, ARENA_SIZE);
    fenceMaterials.east.position.set(ARENA_SIZE, wallHeight / 2, 0);
    fenceMaterials.west.position.set(-ARENA_SIZE, wallHeight / 2, 0);

    Object.values(fenceMaterials).forEach((fence) => {
      scene.add(fence);

      // Add a neon line across top edge
      const edgeGeo = fence.geometry === wallGeoX 
        ? new THREE.BoxGeometry(ARENA_SIZE * 2, 0.2, 0.2) 
        : new THREE.BoxGeometry(0.2, 0.2, ARENA_SIZE * 2);
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.set(0, wallHeight / 2 + 0.1, 0);
      fence.add(edge);
    });

    // Add glowing arena pillars
    for (let x = -ARENA_SIZE + 10; x <= ARENA_SIZE - 10; x += 30) {
      for (let z = -ARENA_SIZE + 10; z <= ARENA_SIZE - 10; z += 30) {
        // Create small glowing towers reflecting grid aesthetic
        if (Math.abs(x) > 10 || Math.abs(z) > 10) {
          const pillarGeo = new THREE.CylinderGeometry(0.5, 0.5, 6, 4);
          const pillarMat = new THREE.MeshBasicMaterial({ color: 0x032b35 });
          const pillar = new THREE.Mesh(pillarGeo, pillarMat);
          pillar.position.set(x, 3, z);
          scene.add(pillar);

          // Neon rings
          const ringGeo = new THREE.TorusGeometry(0.7, 0.08, 4, 16);
          const ringMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 1.5;
          pillar.add(ring);

          const ring2 = ring.clone();
          ring2.position.y = -1.5;
          pillar.add(ring2);
        }
      }
    }
  }

  // Helper: Procedurally model a beautiful neon-blaster attached to the camera viewport
  function recreateWeaponModel(wpn: Weapon, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    if (gunRef.current) {
      camera.remove(gunRef.current);
      gunRef.current = null;
    }

    const gunGroup = new THREE.Group();

    // Core Frame
    const frameGeo = new THREE.BoxGeometry(0.12, 0.12, 0.4);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    gunGroup.add(frame);

    // Sleek Extended Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.45, 8);
    const barrelMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.2);
    gunGroup.add(barrel);

    // Custom Charging Glow rails based on blaster class
    const glowGeo = new THREE.BoxGeometry(0.015, 0.015, 0.35);
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(wpn.color) });
    
    // Left glow ribbon
    const glowL = new THREE.Mesh(glowGeo, glowMat);
    glowL.position.set(-0.065, 0.01, -0.1);
    gunGroup.add(glowL);

    // Right glow ribbon
    const glowR = new THREE.Mesh(glowGeo, glowMat);
    glowR.position.set(0.065, 0.01, -0.1);
    gunGroup.add(glowR);

    // Scope attachment
    const scopeGeo = new THREE.BoxGeometry(0.04, 0.04, 0.15);
    const scopeMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const scope = new THREE.Mesh(scopeGeo, scopeMat);
    scope.position.set(0, 0.08, -0.05);
    gunGroup.add(scope);

    // Red lens for scope
    const lensGeo = new THREE.SphereGeometry(0.016, 8, 8);
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xff0033 });
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, 0.08, -0.13);
    gunGroup.add(lens);

    // Gun Handle
    const gripGeo = new THREE.BoxGeometry(0.08, 0.18, 0.08);
    const gripMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.set(0, -0.13, 0.05);
    grip.rotation.x = -Math.PI / 8;
    gunGroup.add(grip);

    // Muzzle Flare geometry placeholder (initially invisible)
    const flareGeo = new THREE.CylinderGeometry(0, 0.12, 0.25, 8);
    const flareMat = new THREE.MeshBasicMaterial({ 
      color: 0xffaa00,
      transparent: true,
      opacity: 0,
    });
    const flare = new THREE.Mesh(flareGeo, flareMat);
    flare.rotation.x = Math.PI / 2;
    // Positioned right at the end of the long gun barrel
    flare.position.set(0, 0.03, -0.45);
    gunGroup.add(flare);
    muzzleFlashMeshRef.current = flare;

    // Reposition floating coordinates on the screen layout (Bottom-Right side offset)
    gunGroup.position.set(0.35, -0.32, -0.55);
    
    camera.add(gunGroup);
    gunRef.current = gunGroup;
  }

  // Trigger continuous reload logic
  const triggerReload = () => {
    if (gameState !== 'PLAYING' || isReloading || activeWeapon.ammo === activeWeapon.maxAmmo) return;

    setIsReloading(true);
    setReloadProgress(0);
    playReloadSound();

    let duration = 1200; // time in ms
    if (activeWeapon.modelType === 'shotgun') duration = 1600;
    if (activeWeapon.modelType === 'laser') duration = 2000;

    const start = Date.now();

    if (reloadTimerRef.current) clearInterval(reloadTimerRef.current);

    reloadTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - start;
      const progress = Math.min(1.0, elapsed / duration);

      setReloadProgress(progress);

      if (progress >= 1.0) {
        clearInterval(reloadTimerRef.current!);
        reloadTimerRef.current = null;
        
        // Refill clip ammo state
        setWeapons((prev) => {
          const updated = [...prev];
          updated[activeWeaponIndex].ammo = updated[activeWeaponIndex].maxAmmo;
          return updated;
        });
        
        setIsReloading(false);
      }
    }, 30);
  };

  // Switch weapon selection indexing
  const switchWeapon = (index: number) => {
    if (gameState !== 'PLAYING') return;
    if (index === activeWeaponIndex || index < 0 || index >= weapons.length) return;

    if (!weapons[index].unlocked) return; // blocked

    // Abort reload
    if (isReloading) {
      if (reloadTimerRef.current) clearInterval(reloadTimerRef.current);
      reloadTimerRef.current = null;
      setIsReloading(false);
    }

    setActiveWeaponIndex(index);
    playReloadSound();
  };

  // Helper to spawn dynamic colorful explosion fragments
  const spawnExplosionParticles = (x: number, y: number, z: number, color: string, count = 12) => {
    const scene = sceneRef.current;
    if (!scene) return;

    for (let i = 0; i < count; i++) {
      const id = Math.random().toString();
      
      // Expand velocities out in all angles
      const speed = 0.5 + Math.random() * 2.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      
      const vx = speed * Math.sin(phi) * Math.cos(theta);
      const vy = speed * Math.sin(phi) * Math.sin(theta);
      const vz = speed * Math.cos(phi);

      const size = 0.08 + Math.random() * 0.18;
      const partGeo = new THREE.BoxGeometry(size, size, size);
      const partMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color) });
      const partMesh = new THREE.Mesh(partGeo, partMat);
      partMesh.position.set(x, y, z);
      
      scene.add(partMesh);
      particleMeshesRef.current.set(id, partMesh);

      particlesRef.current.push({
        id,
        x,
        y,
        z,
        vx,
        vy,
        vz,
        color,
        size,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.045, // decays off
      });
    }
  };

  // Trigger weapon gunshot firing physics
  const fireActiveWeapon = () => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!scene || !camera) return;

    // Ammo Check
    if (activeWeapon.ammo <= 0) {
      triggerReload();
      return;
    }

    const now = Date.now();
    if (now - lastShotTimeRef.current < activeWeapon.fireRate) return;
    lastShotTimeRef.current = now;

    // Deduct ammo in array
    setWeapons((prev) => {
      const updated = [...prev];
      updated[activeWeaponIndex].ammo = Math.max(0, updated[activeWeaponIndex].ammo - 1);
      return updated;
    });

    // Sound effect
    playShootSound(activeWeapon.modelType);

    // Muzzle Flash trigger
    if (muzzleFlashLightRef.current) {
      muzzleFlashLightRef.current.intensity = 8.0;
    }
    if (muzzleFlashMeshRef.current) {
      muzzleFlashMeshRef.current.material.opacity = 1.0;
    }
    muzzleFlashTimerRef.current = 4; // visible for 4 frames

    // Recoil shock kick
    gunRecoilRef.current = activeWeapon.modelType === 'shotgun' ? 0.18 : 0.07;

    // Build the Forward shot vector
    const bulletDirection = new THREE.Vector3();
    camera.getWorldDirection(bulletDirection);

    // Spread logic for scatter weapons like Shotgun
    const pelletCount = activeWeapon.modelType === 'shotgun' ? 6 : 1;

    for (let k = 0; k < pelletCount; k++) {
      const dir = bulletDirection.clone();

      if (activeWeapon.modelType === 'shotgun' && k > 0) {
        // Add random scatter offset on shotgun secondary pellets
        dir.x += (Math.random() * 2 - 1) * 0.12;
        dir.y += (Math.random() * 2 - 1) * 0.12;
        dir.z += (Math.random() * 2 - 1) * 0.12;
        dir.normalize();
      }

      // Origin point (nozzle of gun slightly offset)
      const startX = camera.position.x + dir.x * 0.8;
      const startY = camera.position.y + dir.y * 0.8 - 0.05;
      const startZ = camera.position.z + dir.z * 0.8;

      // Spawn Three.js visual trace bullet geometry
      const id = Math.random().toString();
      const radius = activeWeapon.modelType === 'laser' ? 0.08 : 0.11;
      const bulletGeo = new THREE.SphereGeometry(radius, 4, 4);
      const bulletMat = new THREE.MeshBasicMaterial({ 
        color: new THREE.Color(activeWeapon.color),
      });
      const bulletMesh = new THREE.Mesh(bulletGeo, bulletMat);
      bulletMesh.position.set(startX, startY, startZ);
      scene.add(bulletMesh);
      
      bulletMeshesRef.current.set(id, bulletMesh);

      // Save physics bullet specs
      bulletsRef.current.push({
        id,
        x: startX,
        y: startY,
        z: startZ,
        dx: dir.x,
        dy: dir.y,
        dz: dir.z,
        speed: activeWeapon.modelType === 'laser' ? 2.5 : 1.3,
        damage: activeWeapon.damage * statsRef.current.damageMultiplier,
        range: activeWeapon.range,
        distanceTraveled: 0,
        color: activeWeapon.color,
        owner: 'player',
        size: radius,
      });
    }
  };

  // Enemy Spawn wave scheduler
  const startNextWave = () => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Reset combat arena states
    const nextWave = playerStats.wave + 1;
    
    setPlayerStats((prev) => ({
      ...prev,
      wave: nextWave,
    }));

    playLevelUpSound();

    // Standard math for enemy quantities based on wave complexity
    const countToSpawn = 5 + nextWave * 4;
    const includeBoss = nextWave % 5 === 0; // Boss appears every 5 levels
    setBossActive(includeBoss);

    for (let i = 0; i < countToSpawn; i++) {
      spawnEnemyInstance(nextWave, includeBoss && i === 0);
    }
  };

  // Spawns a structured enemy group with custom behaviors
  const spawnEnemyInstance = (waveIndex: number, forceBoss = false) => {
    const scene = sceneRef.current;
    if (!scene) return;

    const id = Math.random().toString();

    // Spawn coordinate calculations (around player in a circular perimeter)
    const angle = Math.random() * Math.PI * 2;
    const radius = 25 + Math.random() * 35; // outer circle
    const spawnX = playerPosRef.current.x + Math.cos(angle) * radius;
    const spawnZ = playerPosRef.current.z + Math.sin(angle) * radius;

    // Boundary check clamping
    const clampedSpawnX = Math.max(-ARENA_SIZE + 10, Math.min(ARENA_SIZE - 10, spawnX));
    const clampedSpawnZ = Math.max(-ARENA_SIZE + 10, Math.min(ARENA_SIZE - 10, spawnZ));

    // Determine type probabilities
    let type: EnemyType = 'CHASER';
    let speed = 0.08 + Math.random() * 0.04;
    let health = 25 + waveIndex * 8;
    let damage = 5 + waveIndex * 2;
    let color = '#ef4444'; // Red
    let height = 1.3;
    let bodyRadius = 0.65;
    let scoreVal = 100;
    let creditVal = 3;

    if (forceBoss) {
      type = 'BOSS';
      speed = 0.04;
      health = 180 + waveIndex * 100;
      damage = 18 + waveIndex * 4;
      color = '#eab308'; // glowing yellow/gold
      height = 4.5;
      bodyRadius = 2.2;
      scoreVal = 1500;
      creditVal = 25;
    } else {
      const roll = Math.random();
      if (roll < 0.25 && waveIndex >= 2) {
        // QUICK SPEEDSTER
        type = 'SPEEDSTER';
        speed = 0.16 + Math.random() * 0.05;
        health = 20 + waveIndex * 3;
        color = '#10b981'; // Green neon
        scoreVal = 150;
        creditVal = 4;
      } else if (roll > 0.8 && waveIndex >= 3) {
        // PURPLE BULKY TANK
        type = 'TANK';
        speed = 0.045;
        health = 60 + waveIndex * 22;
        damage = 15 + waveIndex * 3;
        color = '#a855f7'; // Purple neon
        height = 2.2;
        bodyRadius = 1.1;
        scoreVal = 300;
        creditVal = 8;
      } else if (roll > 0.65 && waveIndex >= 2) {
        // COMPACT SCOUT
        type = 'SCOUT';
        speed = 0.1;
        health = 15 + waveIndex * 5;
        color = '#06b6d4'; // Cyan neon
        height = 0.8;
        bodyRadius = 0.45;
        scoreVal = 80;
        creditVal = 2;
      }
    }

    // Build unique procedural ThreeJS material geometry
    const group = new THREE.Group();
    group.position.set(clampedSpawnX, height / 2, clampedSpawnZ);

    let mainMesh: THREE.Mesh;

    if (type === 'BOSS') {
      // massive golden energy core with orbiting shields
      const coreGeo = new THREE.SphereGeometry(bodyRadius, 12, 12);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xeab308, wireframe: true });
      mainMesh = new THREE.Mesh(coreGeo, coreMat);
      group.add(mainMesh);

      // orbiting ring
      const orbitGeo = new THREE.TorusGeometry(bodyRadius + 1.0, 0.12, 8, 24);
      const orbitMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
      const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
      orbitRing.rotation.x = Math.PI / 2.5;
      orbitRing.name = 'ring';
      group.add(orbitRing);
    } else if (type === 'TANK') {
      // big heavy grid cubes
      const tankGeo = new THREE.BoxGeometry(bodyRadius * 2, height, bodyRadius * 2);
      const tankMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, wireframe: true });
      mainMesh = new THREE.Mesh(tankGeo, tankMat);
      group.add(mainMesh);
    } else if (type === 'SPEEDSTER') {
      // fast neon cones
      const speedGeo = new THREE.ConeGeometry(bodyRadius, height, 5);
      const speedMat = new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: false });
      mainMesh = new THREE.Mesh(speedGeo, speedMat);
      mainMesh.rotation.x = Math.PI; // point down
      group.add(mainMesh);
    } else if (type === 'SCOUT') {
      // light floating spinning diamond octahedrons
      const scoutGeo = new THREE.OctahedronGeometry(bodyRadius, 0);
      const scoutMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true });
      mainMesh = new THREE.Mesh(scoutGeo, scoutMat);
      group.add(mainMesh);
    } else {
      // standard pyramid chasers
      const chGeo = new THREE.ConeGeometry(bodyRadius, height, 4);
      const chMat = new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true });
      mainMesh = new THREE.Mesh(chGeo, chMat);
      group.add(mainMesh);
    }

    // Small health line above head
    const hpLineGeo = new THREE.BoxGeometry(bodyRadius * 1.5, 0.1, 0.1);
    const hpLineMat = new THREE.MeshBasicMaterial({ color: 0xff3300 });
    const hpLine = new THREE.Mesh(hpLineGeo, hpLineMat);
    hpLine.position.set(0, height / 2 + 0.4, 0);
    hpLine.name = 'hp_bar';
    group.add(hpLine);

    scene.add(group);
    enemyMeshesRef.current.set(id, group);

    enemiesRef.current.push({
      id,
      type,
      x: clampedSpawnX,
      z: clampedSpawnZ,
      y: height / 2,
      health,
      maxHealth: health,
      speed,
      damage,
      scoreValue: scoreVal,
      creditValue: creditVal,
      color,
      height,
      radius: bodyRadius,
      lastAttackTime: 0,
      attackCooldown: type === 'BOSS' ? 1400 : 1000,
    });
  };

  // Core Game loop (triggers WebGL renderings & physics updates)
  useEffect(() => {
    let lastTime = performance.now();
    let frameId: number;

    const gameLoop = (now: number) => {
      frameId = requestAnimationFrame(gameLoop);

      const delta = Math.min(100, now - lastTime) / 1000; // in seconds
      lastTime = now;

      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const renderer = rendererRef.current;

      if (!scene || !camera || !renderer) return;

      // Handle loop states
      if (currentGameStateRef.current === 'PLAYING') {
        
        // 1. UPDATE CONTROLLERS Yaw & Pitch directly on camera rotation
        camera.rotation.order = 'YXZ';
        camera.rotation.y = cameraRotationRef.current.yaw;
        camera.rotation.x = cameraRotationRef.current.pitch;

        // 2. PLAYER MOVEMENT & PHYSICS
        updatePlayerPhysics(delta, camera);

        // 3. GUN BOBBING & RECOIL RECOVERY ANIM
        updateGunAnimations();

        // 4. WEAPON AUTO-SHOOT CHECK (Pistol requires click, Rifle/Laser allows holding mouse click)
        const isShootingHeld = keysPressedRef.current['shoot_click'];
        if (isShootingHeld) {
          if (activeWeaponRef.current.id !== 'pistol') {
            fireActiveWeapon();
          } else {
            // Pistol requires quick button clicks, trigger once and unkey
            fireActiveWeapon();
            keysPressedRef.current['shoot_click'] = false;
          }
        }

        // 5. PROGRESS ACTIVE FIELD PROJECTILES
        updateBullets(delta, scene);

        // 6. PROGRESS ENEMY MOTIONS & ACTIONS
        updateEnemies(delta, scene, camera);

        // 7. RENDER PARTICLES DYNAMICS
        updateParticles(scene);

        // 8. ACCELERATE SHIELD REGENERATION
        regenerateShields(delta);

      }

      // Draw Viewport Frame
      renderer.render(scene, camera);
    };

    frameId = requestAnimationFrame(gameLoop);
    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [activeWeaponIndex]); // rebind when active index swaps

  // Step: Player Physics motion & bounds checks
  const updatePlayerPhysics = (delta: number, camera: THREE.PerspectiveCamera) => {
    const keys = keysPressedRef.current;
    
    // Direction calculations
    const moveZ = (keys['w'] || keys['â'] || keys['arrowup'] ? -1 : 0) + (keys['s'] || keys['arrowdown'] ? 1 : 0);
    const moveX = (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0);

    // Speed calculation
    const currentSpeed = statsRef.current.moveSpeed;

    // Movement unit vector projection
    const moveVec = new THREE.Vector3();
    if (moveZ !== 0 || moveX !== 0) {
      // walk bob sway
      walkBobTimerRef.current += delta * 14;

      // Projection relative to facing camera angles
      const front = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), camera.rotation.y);
      const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), camera.rotation.y);
      
      moveVec.addScaledVector(front, -moveZ);
      moveVec.addScaledVector(right, moveX);
      moveVec.normalize();
      moveVec.multiplyScalar(currentSpeed);
    } else {
      // stand still, stabilize bob
      walkBobTimerRef.current = 0;
    }

    // Apply movement
    playerPosRef.current.x += moveVec.x;
    playerPosRef.current.z += moveVec.z;

    // Arena Clamps
    playerPosRef.current.x = Math.max(-ARENA_SIZE + 2, Math.min(ARENA_SIZE - 2, playerPosRef.current.x));
    playerPosRef.current.z = Math.max(-ARENA_SIZE + 2, Math.min(ARENA_SIZE - 2, playerPosRef.current.z));

    // JUMPING GRAVITY ENGINE
    const gravity = 1.1; // gravity drag rate
    const jumpPower = 0.5; // push velocity

    if (keys[' '] && playerPosRef.current.y === 0) {
      playerVelYRef.current = jumpPower;
    }

    // Update jump gravity
    if (playerPosRef.current.y > 0 || playerVelYRef.current > 0) {
      playerVelYRef.current -= gravity * delta;
      playerPosRef.current.y += playerVelYRef.current;

      if (playerPosRef.current.y <= 0) {
        playerPosRef.current.y = 0;
        playerVelYRef.current = 0;
      }
    }

    // Ground eye-level layout (1.6 meters)
    camera.position.x = playerPosRef.current.x;
    camera.position.y = 1.6 + playerPosRef.current.y;
    camera.position.z = playerPosRef.current.z;
  };

  // Step: Bob walking sway & recoil recovery loops
  const updateGunAnimations = () => {
    const gun = gunRef.current;
    if (!gun) return;

    // Recovery from shooting kick recoil
    if (gunRecoilRef.current > 0) {
      gunRecoilRef.current -= 0.015;
      if (gunRecoilRef.current < 0) gunRecoilRef.current = 0;
    }

    // Handle Muzzle Flare timer
    if (muzzleFlashTimerRef.current > 0) {
      muzzleFlashTimerRef.current--;
      if (muzzleFlashTimerRef.current === 0) {
        if (muzzleFlashLightRef.current) muzzleFlashLightRef.current.intensity = 0;
        if (muzzleFlashMeshRef.current) muzzleFlashMeshRef.current.material.opacity = 0;
      }
    }

    // Render recoil offset and bobbing matrix
    const bobTimer = walkBobTimerRef.current;
    const bobX = Math.sin(bobTimer * 0.5) * 0.012;
    const bobY = Math.abs(Math.sin(bobTimer)) * 0.012 - (isReloading ? 0.08 : 0);

    // Apply floating coordinates
    gun.position.x = 0.35 + bobX;
    gun.position.y = -0.32 + bobY;
    
    // Weapon shock kick goes backward on z axis
    gun.position.z = -0.55 + gunRecoilRef.current;
    gun.rotation.x = gunRecoilRef.current * 0.5;
  };

  // Step: Accelerate active bullet vectors
  const updateBullets = (delta: number, scene: THREE.Scene) => {
    const bulletList = bulletsRef.current;
    const bulletLength = bulletList.length;

    for (let i = bulletLength - 1; i >= 0; i--) {
      const b = bulletList[i];
      b.x += b.dx * b.speed;
      b.y += b.dy * b.speed;
      b.z += b.dz * b.speed;
      b.distanceTraveled += b.speed;

      // Update Three mesh physical positions
      const mesh = bulletMeshesRef.current.get(b.id);
      if (mesh) {
        mesh.position.set(b.x, b.y, b.z);
      }

      // Check range limits or boundary limits
      let shouldDelete = b.distanceTraveled >= b.range || 
                         Math.abs(b.x) > ARENA_SIZE || 
                         Math.abs(b.z) > ARENA_SIZE ||
                         b.y <= 0 || b.y > 15;

      if (shouldDelete) {
        // delete visual mesh
        if (mesh) {
          scene.remove(mesh);
          bulletMeshesRef.current.delete(b.id);
        }
        bulletList.splice(i, 1);
        continue;
      }

      // Collision checks with opposite factions
      if (b.owner === 'player') {
        const adversaries = enemiesRef.current;
        const eCount = adversaries.length;

        for (let j = eCount - 1; j >= 0; j--) {
          const enemy = adversaries[j];

          // Compute distance metrics (Simple sphere body bounding box collision check)
          const dx = b.x - enemy.x;
          const dy = b.y - enemy.y;
          const dz = b.z - enemy.z;
          const dist = Math.hypot(dx, dz); // Flat radial distance

          // check if bullet falls inside vertical body cylinder height region
          const overlapsHeight = b.y >= enemy.y - enemy.height / 2 && b.y <= enemy.y + enemy.height / 2;

          if (dist <= enemy.radius && overlapsHeight) {
            // Collision triggered! Deduct life
            enemy.health -= b.damage;
            enemy.isFlashing = true;
            enemy.flashDuration = 4; // Flash white for 4 frames

            // Spawn hit sparks
            spawnExplosionParticles(b.x, b.y, b.z, b.color, 4);

            // Play instant soft hit click
            playShootSound('laser');

            // Update mesh scale based on health to visually shrink them or pulse them
            const eGroup = enemyMeshesRef.current.get(enemy.id);
            if (eGroup) {
              const hpBar = eGroup.getObjectByName('hp_bar') as THREE.Mesh;
              if (hpBar) {
                const hpPct = Math.max(0, enemy.health / enemy.maxHealth);
                hpBar.scale.x = hpPct;
                // color-code hp bar (green to red)
                if (hpPct < 0.3) {
                  (hpBar.material as THREE.MeshBasicMaterial).color.setHex(0xff3300);
                } else if (hpPct < 0.6) {
                  (hpBar.material as THREE.MeshBasicMaterial).color.setHex(0xeab308);
                } else {
                  (hpBar.material as THREE.MeshBasicMaterial).color.setHex(0x10b981);
                }
              }
            }

            // check if vanquished
            if (enemy.health <= 0) {
              // enemy dead!
              scene.remove(eGroup!);
              enemyMeshesRef.current.delete(enemy.id);
              adversaries.splice(j, 1);

              // play big boom noise
              playExplosionSound(enemy.type === 'BOSS');

              // huge particle show!
              spawnExplosionParticles(enemy.x, enemy.y, enemy.z, enemy.color, enemy.type === 'BOSS' ? 35 : 12);

              // award points to user state
              setPlayerStats((prev) => {
                const updatedCredits = prev.credits + enemy.creditValue;
                const updatedScore = prev.score + enemy.scoreValue;
                const updatedKills = prev.kills + 1;
                return {
                  ...prev,
                  credits: updatedCredits,
                  score: updatedScore,
                  kills: updatedKills,
                };
              });

              // check if boss was killed
              if (enemy.type === 'BOSS') {
                setBossActive(false);
              }

              // Check if wave is completely cleared!
              if (adversaries.length === 0) {
                setWaveCooldown(5.0); // 5 sec reprieve before next cyber wave
              }
            }

            // delete bullet
            if (mesh) {
              scene.remove(mesh);
              bulletMeshesRef.current.delete(b.id);
            }
            bulletList.splice(i, 1);
            break;
          }
        }
      } else {
        // Enforce enemy bullet checks colliding with players bounding spheres
        const distToPlayer = Math.hypot(b.x - playerPosRef.current.x, b.z - playerPosRef.current.z);
        const overlapHeight = b.y >= playerPosRef.current.y && b.y <= playerPosRef.current.y + 1.8;

        if (distToPlayer <= 0.9 && overlapHeight) {
          // Hit player!
          damagePlayer(b.damage);

          // delete bullet
          if (mesh) {
            scene.remove(mesh);
            bulletMeshesRef.current.delete(b.id);
          }
          bulletList.splice(i, 1);
        }
      }
    }
  };

  // Step: Move adversaries to player coordinate positions
  const updateEnemies = (delta: number, scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
    const activeEnemies = enemiesRef.current;
    const now = Date.now();

    activeEnemies.forEach((enemy) => {
      // Gather vector direction towards the player on the floor grid
      const dx = playerPosRef.current.x - enemy.x;
      const dz = playerPosRef.current.z - enemy.z;
      const distance = Math.hypot(dx, dz);

      // Rotates meshes to point towards player
      const mesh = enemyMeshesRef.current.get(enemy.id);
      if (mesh) {
        mesh.rotation.y = Math.atan2(dx, dz);

        // Custom pulsing mesh scale animation for visual flavor
        if (!enemy.pulseValue) enemy.pulseValue = 0;
        enemy.pulseValue += delta * 6;
        const scaleMod = 1.0 + Math.sin(enemy.pulseValue) * 0.08;
        
        // Exclude scaling the outer HP bar
        mesh.children.forEach((child) => {
          if (child.name !== 'hp_bar') {
            child.scale.setScalar(scaleMod);
            // Spin boss extra orbital rings
            if (child.name === 'ring') {
              child.rotation.z += delta * 1.5;
            }
          }
        });

        // Hit flashing duration controller decoration
        if (enemy.isFlashing) {
          enemy.flashDuration = (enemy.flashDuration || 4) - 1;
          if (enemy.flashDuration <= 0) {
            enemy.isFlashing = false;
            // Restore default mesh material color representation
            mesh.children.forEach((child) => {
              if (child instanceof THREE.Mesh && child.name !== 'hp_bar') {
                (child.material as THREE.MeshBasicMaterial).color.setHex(parseInt(enemy.color.replace('#', '0x')));
              }
            });
          } else {
            // Flash pure bright white
            mesh.children.forEach((child) => {
              if (child instanceof THREE.Mesh && child.name !== 'hp_bar') {
                (child.material as THREE.MeshBasicMaterial).color.setHex(0xffffff);
              }
            });
          }
        }
      }

      // Move toward player if not perfectly on center
      if (distance > 1.2) {
        const vx = (dx / distance) * enemy.speed;
        const vz = (dz / distance) * enemy.speed;

        enemy.x += vx;
        enemy.z += vz;

        if (mesh) {
          mesh.position.set(enemy.x, enemy.y, enemy.z);
        }
      }

      // Attack player when within direct impact thresholds
      const attackRange = enemy.type === 'BOSS' ? 12 : 2.0;

      if (distance <= attackRange) {
        // Boss attacks by shooting heat-guided lasers back towards player coordinates
        if (enemy.type === 'BOSS') {
          if (now - enemy.lastAttackTime >= enemy.attackCooldown) {
            enemy.lastAttackTime = now;
            
            // Fire projectile returning to player's center
            const bulletVector = new THREE.Vector3(
              playerPosRef.current.x - enemy.x,
              1.0 - enemy.y, // center height helper
              playerPosRef.current.z - enemy.z
            ).normalize();

            const bulletId = Math.random().toString();
            const bGeo = new THREE.SphereGeometry(0.2, 4, 4);
            const bMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
            const bMesh = new THREE.Mesh(bGeo, bMat);
            bMesh.position.set(enemy.x, enemy.y, enemy.z);
            scene.add(bMesh);

            bulletMeshesRef.current.set(bulletId, bMesh);

            bulletsRef.current.push({
              id: bulletId,
              x: enemy.x,
              y: enemy.y,
              z: enemy.z,
              dx: bulletVector.x,
              dy: bulletVector.y,
              dz: bulletVector.z,
              speed: 0.65,
              damage: enemy.damage,
              range: 80,
              distanceTraveled: 0,
              color: '#eab308',
              owner: 'enemy',
              size: 0.2,
            });

            playShootSound('rifle'); // trigger synth fire effect
          }
        } else {
          // Melee chasers clash physically
          if (now - enemy.lastAttackTime >= enemy.attackCooldown) {
            enemy.lastAttackTime = now;
            damagePlayer(enemy.damage);
          }
        }
      }
    });
  };

  // Step: Decay visual particle arrays
  const updateParticles = (scene: THREE.Scene) => {
    const list = particlesRef.current;
    const len = list.length;

    for (let i = len - 1; i >= 0; i--) {
      const p = list[i];
      p.x += p.vx;
      p.y += p.vy;
      p.z += p.vz;
      p.life -= p.decay;

      const mesh = particleMeshesRef.current.get(p.id);
      if (mesh) {
        mesh.position.set(p.x, p.y, p.z);
        mesh.scale.setScalar(p.life);
      }

      if (p.life <= 0) {
        // flush out
        if (mesh) {
          scene.remove(mesh);
          particleMeshesRef.current.delete(p.id);
        }
        list.splice(i, 1);
      }
    }
  };

  // Passive Auto-shield recovery processor
  const regenerateShields = (delta: number) => {
    if (playerStats.shield < playerStats.maxShield) {
      setPlayerStats((prev) => {
        const nextShield = Math.min(prev.maxShield, prev.shield + prev.shieldRegenRate * delta);
        return {
          ...prev,
          shield: nextShield,
        };
      });
    }
  };

  // Cooldown timer trigger for Wave countdown clock
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    if (waveCooldown > 0) {
      const tid = setInterval(() => {
        setWaveCooldown((prev) => {
          const next = prev - 1;
          if (next <= 0) {
            clearInterval(tid);
            startNextWave();
            return 0;
          }
          return next;
        });
      }, 1000);
      return () => clearInterval(tid);
    }
  }, [waveCooldown, gameState]);

  // Step: Subtract player vitals on damage
  const damagePlayer = (amt: number) => {
    // Shields absorb impact first!
    playHurtSound();

    setPlayerStats((prev) => {
      let remainingDamage = amt;
      let nextShield = prev.shield;
      let nextHealth = prev.health;

      if (nextShield > 0) {
        const absorbed = Math.min(nextShield, remainingDamage);
        nextShield -= absorbed;
        remainingDamage -= absorbed;
      }

      if (remainingDamage > 0) {
        nextHealth = Math.max(0, nextHealth - remainingDamage);
      }

      // Check if dead
      if (nextHealth <= 0) {
        // Trigger Game Over!
        unlockPointer();
        setTimeout(() => {
          setGameState('GAMEOVER');
        }, 100);
      }

      return {
        ...prev,
        health: nextHealth,
        shield: nextShield,
      };
    });
  };

  // Upgrade Purchase orchestrator
  const handleBuyUpgrade = (upgradeId: string) => {
    const upg = upgrades.find((u) => u.id === upgradeId);
    if (!upg) return;

    if (playerStats.credits < upg.cost || upg.currentLevel >= upg.maxLevel) return;

    const nextLevel = upg.currentLevel + 1;
    const addedStatAmount = upg.multiplier;

    // Deduct credits and elevate stat
    setPlayerStats((prev) => {
      const nextStats = { ...prev };
      nextStats.credits -= upg.cost;

      if (upg.statName === 'maxHealth') {
        const prevRatio = nextStats.health / nextStats.maxHealth;
        nextStats.maxHealth += addedStatAmount;
        nextStats.health = nextStats.maxHealth * prevRatio + AddedMaxRefill(addedStatAmount);
      } else if (upg.statName === 'maxShield') {
        const prevRatio = nextStats.shield / nextStats.maxShield;
        nextStats.maxShield += addedStatAmount;
        nextStats.shield = nextStats.maxShield * prevRatio + AddedMaxRefill(addedStatAmount);
      } else if (upg.statName === 'moveSpeed') {
        nextStats.moveSpeed += addedStatAmount;
      } else if (upg.statName === 'damageMultiplier') {
        nextStats.damageMultiplier += addedStatAmount;
      } else if (upg.statName === 'shieldRegenRate') {
        nextStats.shieldRegenRate += addedStatAmount;
      }

      return nextStats;
    });

    // Escalating upgrade cost factors
    setUpgrades((prev) =>
      prev.map((item) =>
        item.id === upgradeId
          ? { ...item, currentLevel: nextLevel, cost: Math.round(item.cost * 1.5) }
          : item
      )
    );
  };

  // helper to reward instant partial refill on upgrade purchases
  const AddedMaxRefill = (amt: number) => amt * 0.5;

  // Weapon Upgrade Purchase orchestrator
  const handleBuyWeapon = (weaponId: string) => {
    const wpn = weapons.find((w) => w.id === weaponId);
    if (!wpn) return;

    if (playerStats.credits < wpn.cost || wpn.unlocked) return;

    // Deduct credits
    setPlayerStats((prev) => ({
      ...prev,
      credits: prev.credits - wpn.cost,
    }));

    // Unlock weapon
    setWeapons((prev) =>
      prev.map((item) => (item.id === weaponId ? { ...item, unlocked: true } : item))
    );
  };

  // Complete reset to restart play loops
  const resetGameEngine = () => {
    const scene = sceneRef.current;
    if (scene) {
      // Clear visual meshes safely
      enemyMeshesRef.current.forEach((g) => {
        scene.remove(g);
      });
      enemyMeshesRef.current.clear();

      bulletMeshesRef.current.forEach((b) => {
        scene.remove(b);
      });
      bulletMeshesRef.current.clear();

      particleMeshesRef.current.forEach((p) => {
        scene.remove(p);
      });
      particleMeshesRef.current.clear();
    }

    // Reset loop containers
    enemiesRef.current = [];
    bulletsRef.current = [];
    particlesRef.current = [];
    playerPosRef.current = { x: 0, y: 0, z: 0 };
    playerVelYRef.current = 0;
    cameraRotationRef.current = { yaw: 0, pitch: 0 };

    if (cameraRef.current) {
      cameraRef.current.position.set(0, 1.6, 0);
    }

    // Restore weapon catalog
    setWeapons([
      {
        id: 'pistol',
        name: 'NEON PEA-SHOOTER',
        maxAmmo: 12,
        ammo: 12,
        damage: 16,
        fireRate: 320,
        range: 45,
        color: '#06b6d4',
        scale: [0.15, 0.15, 0.45],
        modelType: 'pistol',
        unlocked: true,
        cost: 0,
        description: 'Standard emergency sidearm. Infinite battery, medium tactical impact.',
      },
      {
        id: 'rifle',
        name: 'PLASMA REPEATER',
        maxAmmo: 30,
        ammo: 30,
        damage: 22,
        fireRate: 140,
        range: 65,
        color: '#f59e0b',
        scale: [0.18, 0.18, 0.7],
        modelType: 'rifle',
        unlocked: false,
        cost: 25,
        description: 'Automatic high-speed emitter. Shreds enemy shielding in seconds.',
      },
      {
        id: 'shotgun',
        name: 'VORTEX SHOTGUN',
        maxAmmo: 6,
        ammo: 6,
        damage: 15,
        fireRate: 850,
        range: 20,
        color: '#ef4444',
        scale: [0.22, 0.22, 0.55],
        modelType: 'shotgun',
        unlocked: false,
        cost: 45,
        description: 'Short-range kinetic spreader. Decimates close targets with shrapnel waves.',
      },
      {
        id: 'laser',
        name: 'QUANTUM BEAMER',
        maxAmmo: 100,
        ammo: 100,
        damage: 8,
        fireRate: 45,
        range: 80,
        color: '#a855f7',
        scale: [0.12, 0.12, 0.8],
        modelType: 'laser',
        unlocked: false,
        cost: 75,
        description: 'Unstable continuous wave disintegrator. Heavy output, locks targets.',
      },
    ]);

    setUpgrades([
      {
        id: 'up_health',
        name: 'INTEGRITY BARRIER',
        description: 'Reinforces maximum hardware durability (+25 HP)',
        cost: 15,
        currentLevel: 0,
        maxLevel: 5,
        statName: 'maxHealth',
        multiplier: 25,
      },
      {
        id: 'up_shield',
        name: 'CAPACITOR MATRIX',
        description: 'Expands maximum energy shield load (+20 SP)',
        cost: 15,
        currentLevel: 0,
        maxLevel: 5,
        statName: 'maxShield',
        multiplier: 20,
      },
      {
        id: 'up_speed',
        name: 'SERVO KINETICS',
        description: 'Boosts walking hydraulic movement speeds (+12%)',
        cost: 12,
        currentLevel: 0,
        maxLevel: 4,
        statName: 'moveSpeed',
        multiplier: 0.12,
      },
      {
        id: 'up_damage',
        name: 'AMPLIFIED CORES',
        description: 'Modulates firing output with extra damage booster (+15%)',
        cost: 20,
        currentLevel: 0,
        maxLevel: 5,
        statName: 'damageMultiplier',
        multiplier: 0.15,
      },
      {
        id: 'up_regen',
        name: 'REGEN FLUIDS',
        description: 'Accelerates emergency shield self-charging rates (+30%)',
        cost: 10,
        currentLevel: 0,
        maxLevel: 4,
        statName: 'shieldRegenRate',
        multiplier: 0.3,
      },
    ]);

    setActiveWeaponIndex(0);
    setIsReloading(false);
    setBossActive(false);

    setPlayerStats({
      health: 100,
      maxHealth: 100,
      shield: 50,
      maxShield: 50,
      score: 0,
      kills: 0,
      credits: 0,
      wave: 0,
      moveSpeed: 0.15,
      damageMultiplier: 1.0,
      shieldRegenRate: 1.5,
    });

    setGameState('PLAYING');
    setWaveCooldown(1.5); // countdown to first wave
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black flex flex-col justify-between select-none">
      
      {/* 3D WebGL Canvas Layer */}
      <div ref={containerRef} className="absolute inset-0 z-0 bg-black cursor-crosshair outline-none" />

      {/* Floating Retro HUD layer when playing */}
      <GameHUD
        playerStats={playerStats}
        activeWeapon={activeWeapon}
        gameState={gameState}
        enemies={enemiesRef.current}
        isMuted={isMuted}
        onToggleMute={toggleMute}
        onToggleShop={() => {
          unlockPointer();
          setGameState('UPGRADES');
        }}
        onRestart={resetGameEngine}
        onPause={() => setGameState('PAUSED')}
        onUnlockPointer={unlockPointer}
        isReloading={isReloading}
        reloadProgress={reloadProgress}
        waveCooldown={waveCooldown}
        bossActive={bossActive}
        isPointerLocked={isPointerLocked}
        onLockPointer={lockPointer}
      />

      {/* MODAL: Active Upgrade Shop */}
      {gameState === 'UPGRADES' && (
        <WeaponShop
          playerStats={playerStats}
          weapons={weapons}
          upgrades={upgrades}
          onBuyUpgrade={handleBuyUpgrade}
          onBuyWeapon={handleBuyWeapon}
          onClose={() => {
            setGameState('PLAYING');
            setTimeout(lockPointer, 50);
          }}
        />
      )}

      {/* SCREEN OVERLAY: Welcome Menu */}
      {gameState === 'MENU' && (
        <div id="game-menu-overlay" className="absolute inset-0 bg-black/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-neutral-200 z-30 animated-grid">
          <div className="text-center max-w-xl flex flex-col items-center p-8 bg-black/85 border border-cyber-cyan/40 rounded shadow-2xl shadow-cyber-cyan/20 sci-fi-corners relative">
            <div className="sci-fi-corners-inner" />
            
            {/* Visual Neon Target and header logo */}
            <div className="relative mb-5 flex items-center justify-center w-20 h-20 border border-cyber-cyan/30 rounded bg-cyber-cyan/5 shadow-lg shadow-cyber-cyan/10">
              <Crosshair className="w-10 h-10 text-cyber-cyan animate-spin" style={{ animationDuration: '10s' }} />
              <div className="absolute w-2 h-2 bg-cyber-red rounded-full animate-ping" />
            </div>

            <h1 className="text-4xl md:text-5xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyber-cyan via-blue-400 to-indigo-500 font-display glow-cyan select-none uppercase">
              CYBER ARENA 3D
            </h1>
            <p className="text-cyber-orange uppercase font-mono text-xs tracking-[0.25em] mt-3 font-bold select-none glow-orange">
              HOLOGRAPHIC ENERGETIC MATRIX v1.02
            </p>

            <p className="text-xs text-neutral-400 leading-relaxed mt-5 max-w-md select-none font-sans font-medium">
              Steer through a secure procedural sandbox cage. Neutralize infinite waves of rogue self-replicating algorithms, gather data credits, and buy lethal license expansions at the upgrades hangar.
            </p>

            {/* Quick Play button triggers initial canvas binds & wave spawners */}
            <button
              id="start-game-btn"
              onClick={resetGameEngine}
              className="mt-8 flex items-center gap-3 px-10 py-4 bg-cyber-cyan hover:bg-black border border-cyber-cyan text-black hover:text-cyber-cyan font-mono font-black tracking-widest uppercase rounded cursor-pointer transition-all duration-200 shadow-lg hover:shadow-cyan-500/20 text-xs tracking-wider"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> ENGAGE CYBER MATRIX [SPACE]
            </button>

            {/* Key list */}
            <div className="mt-8.5 grid grid-cols-2 gap-4 text-left border-t border-cyber-cyan/15 pt-6 font-mono text-[10px] text-neutral-400 max-w-sm w-full uppercase tracking-wider">
              <div className="flex gap-2 items-center">
                <span className="bg-black border border-cyber-cyan/30 px-1.5 py-0.5 rounded text-white font-bold text-[9px]">WASD</span>
                <span>Hydraulic Walk</span>
              </div>
              <div className="flex gap-2 items-center">
                <span className="bg-black border border-cyber-cyan/30 px-1.5 py-0.5 rounded text-white font-bold text-[9px]">MOUSE</span>
                <span>Look & Laser Fire</span>
              </div>
              <div className="flex gap-2 items-center">
                <span className="bg-black border border-cyber-cyan/30 px-1.5 py-0.5 rounded text-white font-bold text-[9px]">R KEY</span>
                <span>Power Reload</span>
              </div>
              <div className="flex gap-2 items-center">
                <span className="bg-black border border-cyber-cyan/30 px-1.5 py-0.5 rounded text-white font-bold text-[9px]">E KEY</span>
                <span>Matrix Upgrades</span>
              </div>
            </div>

            <div className="mt-8 text-[9px] text-neutral-500 font-mono tracking-widest select-none uppercase">
              DEVICES MOUNTED REPRESENTS HIGH CONTRAST WEB-GL
            </div>

          </div>
        </div>
      )}

      {/* SCREEN OVERLAY: Paused State */}
      {gameState === 'PAUSED' && (
        <div id="game-paused-overlay" className="absolute inset-0 bg-black/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-neutral-200 z-30 animated-grid">
          <div className="text-center max-w-sm bg-black border border-cyber-cyan/40 p-8 rounded shadow-2xl shadow-cyber-cyan/25 flex flex-col items-center sci-fi-corners relative">
            <div className="sci-fi-corners-inner" />
            <h2 className="text-2xl font-black font-display tracking-widest text-cyber-cyan uppercase select-none glow-cyan">
              SYSTEM SUSPENDED
            </h2>
            <p className="text-[10px] text-neutral-400 font-mono mt-1 select-none tracking-widest">TACTICAL MATRIX DIAGNOSTICS</p>

            <div className="my-6 w-full space-y-2.5 max-w-[220px] select-none text-left font-mono text-xs">
              <div className="flex justify-between border-b border-cyber-cyan/15 pb-1.5">
                <span className="text-neutral-500 uppercase">ACTIVE TIME WAVE:</span>
                <span className="text-white font-bold">SECTOR {playerStats.wave}</span>
              </div>
              <div className="flex justify-between border-b border-cyber-cyan/15 pb-1.5">
                <span className="text-neutral-500 uppercase">CREDITS HOARDED:</span>
                <span className="text-cyber-green font-bold">{playerStats.credits} CR</span>
              </div>
              <div className="flex justify-between pb-1.5">
                <span className="text-neutral-500 uppercase">DELETED MALWARE:</span>
                <span className="text-white font-bold">{playerStats.kills} UNITS</span>
              </div>
            </div>

            <div className="flex flex-col gap-3 w-full">
              <button
                id="resume-btn"
                onClick={() => {
                  setGameState('PLAYING');
                  setTimeout(lockPointer, 50);
                }}
                className="w-full py-3 bg-cyber-cyan hover:bg-black border border-cyber-cyan text-black hover:text-cyber-cyan font-bold tracking-widest font-mono text-[10px] rounded cursor-pointer transition uppercase"
              >
                RESUME TRANSMISSION [ESC]
              </button>
              
              <button
                id="abort-btn"
                onClick={resetGameEngine}
                className="w-full py-3 bg-black hover:bg-cyber-red border border-neutral-800 hover:border-cyber-red text-neutral-400 hover:text-white font-bold tracking-widest font-mono text-[10px] rounded cursor-pointer transition uppercase"
              >
                ABORT & REBOOT CANNES
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN OVERLAY: Game Over Board */}
      {gameState === 'GAMEOVER' && (
        <div id="game-over-overlay" className="absolute inset-0 bg-black/95 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-neutral-200 z-30 animate-fade-in animated-grid">
          <div className="text-center max-w-md bg-black border border-cyber-red/50 p-8 rounded shadow-2xl shadow-cyber-red/20 relative flex flex-col items-center sci-fi-corners-red">
            <div className="sci-fi-corners-red-inner" />
            
            {/* Visual Red Skull Icon */}
            <div className="w-16 h-16 bg-cyber-red/5 border border-cyber-red/30 rounded flex items-center justify-center text-cyber-red mb-4.5 animate-pulse">
              <Flame className="w-8 h-8 fill-cyber-red/10 animate-bounce" />
            </div>

            <h2 className="text-3xl font-black font-display tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyber-red via-red-500 to-cyber-orange uppercase select-none glow-red">
              CHASSIS TERMINATED
            </h2>
            <p className="text-[10px] text-neutral-400 font-mono mt-1.5 uppercase tracking-widest font-semibold select-none">
              SEVERE HOSTRON INTENSITY ENCOUNTERED
            </p>

            <div className="my-6 w-full space-y-3 bg-black/50 p-4 rounded border border-cyber-red/15 text-left font-mono text-xs select-none">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-neutral-500 uppercase">WAVES DISRUPTED:</span>
                <span className="text-white font-black text-sm">{playerStats.wave}</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-neutral-500 uppercase">SECURED CREDITS:</span>
                <span className="text-cyber-green font-black text-sm">{playerStats.credits} CR</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-neutral-500 uppercase">TOTAL SYSTEM METRICS:</span>
                <span className="text-cyber-cyan font-black text-sm">{playerStats.score} PTS</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-neutral-500 uppercase">ALGORITHMS CLEANSED:</span>
                <span className="text-white font-black text-sm">{playerStats.kills} ENEMY PROCEDURS</span>
              </div>
            </div>

            <button
              id="retry-btn"
              onClick={resetGameEngine}
              className="w-full py-4 bg-cyber-red hover:bg-black border border-cyber-red text-white hover:text-cyber-red font-bold tracking-widest font-mono text-xs rounded cursor-pointer transition shadow-lg shadow-cyber-red/10 uppercase"
            >
              <RefreshCw className="w-3.5 h-3.5 inline-block mr-2 animate-spin" style={{ animationDuration: '6s' }} /> FLASH DUMP COMBAT UNIT
            </button>
          </div>
        </div>
      )}

      {/* Global Immersive CRT/Cockpit Filter overlays (Scanlines + Vignette) */}
      <div className="scanlines" />
      <div className="vignette" />

    </div>
  );
}
