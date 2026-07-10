import React, { useRef, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture, Html } from '@react-three/drei';
import * as THREE from 'three';
import { GameSettings, AnimationState, Enemy, PotionItem, Fireball, DamageText } from '../types';
import { 
  playPunchSound, 
  playExplosionSound, 
  playVictorySound, 
  playMenuClickSound,
  playHealSound,
  playHurtSound,
  playBossSpawnSound,
  playFireballLaunchSound
} from '../utils/audio';
import { 
  ArrowLeft, 
  RefreshCw, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  ShieldAlert, 
  Zap, 
  Compass, 
  Heart, 
  Skull,
  User,
  ShieldCheck,
  Star
} from 'lucide-react';

interface GameCanvasProps {
  settings: GameSettings;
  onBackToMenu: () => void;
  onToggleSound: () => void;
}

// 1. ARENA FLOOR COMPONENT WITH TILING
function Floor() {
  const texture = useTexture('https://res.cloudinary.com/dsucg33fv/image/upload/v1782439980/ground_d1kjrx.png');
  
  useEffect(() => {
    if (texture) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(16, 16); // Small tiling for size 50
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;
    }
  }, [texture]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[50, 50]} />
      <meshStandardMaterial map={texture} roughness={0.85} metalness={0.05} />
    </mesh>
  );
}

// 2. RETRO ASSET LOADER
function CanvasLoader() {
  return (
    <Html center>
      <div className="flex flex-col items-center justify-center bg-slate-950/95 border border-slate-800 p-6 rounded-2xl backdrop-blur-md shadow-2xl min-w-[280px]">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h3 className="text-amber-400 font-bold font-mono tracking-wider text-sm mb-1 uppercase animate-pulse">Setting Up Arena</h3>
        <p className="text-slate-400 text-xs text-center font-medium">Spawning pixel models and loading textures...</p>
      </div>
    </Html>
  );
}

// 3. GRID SYSTEM FOR DEPTH
function GridHelper() {
  return (
    <gridHelper 
      args={[50, 25, '#78350f', '#1e293b']} 
      position={[0, 0.01, 0]} 
    />
  );
}

// 4. ARENA NEON WALL BARRIERS
function ArenaBoundaries() {
  return (
    <group>
      {[-25, 25].map((pos, i) => (
        <group key={i}>
          {/* East/West walls */}
          <mesh position={[pos, 1, 0]}>
            <boxGeometry args={[0.2, 2, 50]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
          {/* North/South walls */}
          <mesh position={[0, 1, pos]}>
            <boxGeometry args={[50, 2, 0.2]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export default function GameCanvas({ settings, onBackToMenu, onToggleSound }: GameCanvasProps) {
  // Game Play States
  const [playerHp, setPlayerHp] = useState(5); // 5 Hits Max
  const [enemiesDefeated, setEnemiesDefeated] = useState(0);
  const [score, setScore] = useState(0);
  const [bossHp, setBossHp] = useState(10); // Boss HP = 10 hits
  const [bossMaxHp] = useState(10);
  const [bossSpawned, setBossSpawned] = useState(false);
  const [portalActive, setPortalActive] = useState(false);
  const [gameState, setGameState] = useState<'playing' | 'gameover' | 'ending'>('playing');

  // Interactive Lists
  const [enemies, setEnemies] = useState<Enemy[]>([]);
  const [potions, setPotions] = useState<PotionItem[]>([]);
  const [fireballs, setFireballs] = useState<Fireball[]>([]);
  const [damageTexts, setDamageTexts] = useState<DamageText[]>([]);

  // Refs for real-time frame rates and coordinates (ThreeJS Loop)
  const playerPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0, 0));
  const playerFacingRef = useRef<'left' | 'right'>('right');
  const playerAnimRef = useRef<AnimationState>('idle');
  const invincibilityTimerRef = useRef(0);

  // Dynamic Skill Rings
  const ringRef = useRef<{ active: boolean; scale: number; opacity: number; color: string }[]>([]);
  const punchHitBoxRef = useRef<{ active: boolean; x: number; z: number; timer: number } | null>(null);

  // Keyboard controls status
  const keysPressed = useRef<{ [key: string]: boolean }>({});

  // Reset the game instance
  const handleRestart = () => {
    playMenuClickSound(settings.soundEnabled);
    setPlayerHp(5);
    setEnemiesDefeated(0);
    setScore(0);
    setBossHp(10);
    setBossSpawned(false);
    setPortalActive(false);
    setGameState('playing');
    setEnemies([]);
    setPotions([]);
    setFireballs([]);
    setDamageTexts([]);
    playerPosRef.current.set(0, 0, 0);
    playerFacingRef.current = 'right';
    playerAnimRef.current = 'idle';
    invincibilityTimerRef.current = 0;
    ringRef.current = [];
    punchHitBoxRef.current = null;
  };

  // Keyboard Down / Up Event Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;
      const key = e.key.toUpperCase();
      keysPressed.current[key] = true;
      keysPressed.current[e.key] = true;

      // Check key bindings
      const attackKey = settings.controls.attack.toUpperCase();
      const skillKey = settings.controls.skill.toUpperCase();

      if (key === attackKey || e.key === settings.controls.attack) {
        triggerPunch();
      } else if (key === skillKey || e.key === settings.controls.skill) {
        triggerSkill();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      keysPressed.current[key] = false;
      keysPressed.current[e.key] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [settings.controls, gameState, enemies, bossSpawned]);

  // Periodic Item & Enemy Spawn Loops
  useEffect(() => {
    if (gameState !== 'playing') return;

    // A. Spawn Potions every 6-9 seconds if there are less than 3 active potions on screen
    const potionInterval = setInterval(() => {
      setPotions(curr => {
        if (curr.filter(p => p.active).length >= 3) return curr;
        
        // Spawn randomly
        const pX = (Math.random() - 0.5) * 40;
        const pZ = (Math.random() - 0.5) * 40;
        return [...curr, {
          id: Math.random().toString(),
          x: pX,
          z: pZ,
          active: true,
          pulseTimer: 0
        }];
      });
    }, 7000);

    // B. Spawn Normal Enemies every 1.5 - 3 seconds
    let spawnDelay = 2000;
    const enemySpawner = () => {
      if (gameState !== 'playing') return;

      // If boss is active, slow down normal enemy spawn rate a bit to prevent overwhelming the player
      const maxNormalEnemies = bossSpawned ? 4 : 10;

      setEnemies(curr => {
        const activeNormal = curr.filter(e => e.hp > 0 && e.type !== 'boss');
        if (activeNormal.length >= maxNormalEnemies) return curr;

        // Spawn on the outer perimeter (radius ~ 23)
        const angle = Math.random() * Math.PI * 2;
        const dist = 23;
        const sX = Math.cos(angle) * dist;
        const sZ = Math.sin(angle) * dist;

        const newEnemy: Enemy = {
          id: Math.random().toString(),
          x: sX,
          z: sZ,
          y: 0.8,
          hp: 2, // 2 Hit Points as requested
          maxHp: 2,
          type: 'normal',
          name: `Void Lurker #${Math.floor(Math.random() * 90) + 10}`,
          isHit: false,
          hitTimer: 0,
          flashWhiteTimer: 0,
          flashRedTimer: 0,
          facing: 'right',
          state: 'walk',
          velX: 0,
          velZ: 0,
          knockbackTimer: 0,
          knockbackX: 0,
          knockbackZ: 0,
          deathAnimationTimer: 0,
          animFrame: 0,
          animTimer: 0
        };

        return [...curr, newEnemy];
      });

      // Calculate next random interval (1-3 seconds)
      spawnDelay = 1000 + Math.random() * 2000;
      timeoutId = setTimeout(enemySpawner, spawnDelay);
    };

    let timeoutId = setTimeout(enemySpawner, spawnDelay);

    return () => {
      clearInterval(potionInterval);
      clearTimeout(timeoutId);
    };
  }, [gameState, bossSpawned]);

  // Handle Spawning of Boss when 10+ enemies are defeated
  useEffect(() => {
    if (enemiesDefeated >= 10 && !bossSpawned && gameState === 'playing') {
      setBossSpawned(true);
      playBossSpawnSound(settings.soundEnabled);

      // Add Boss to enemies list
      setEnemies(curr => {
        // Ensure no other boss is there
        if (curr.some(e => e.type === 'boss')) return curr;

        const bossEnemy: Enemy = {
          id: 'boss-fight',
          x: 0,
          z: -16,
          y: 2.2, // Elevated/flying
          hp: 10, // 10 HP points
          maxHp: 10,
          type: 'boss',
          name: '💀 CHRONO OVERLORD 💀',
          isHit: false,
          hitTimer: 0,
          flashWhiteTimer: 0,
          flashRedTimer: 0,
          facing: 'left',
          state: 'idle',
          velX: 0,
          velZ: 0,
          knockbackTimer: 0,
          knockbackX: 0,
          knockbackZ: 0,
          deathAnimationTimer: 0,
          animFrame: 0,
          animTimer: 0
        };

        return [...curr, bossEnemy];
      });

      // Spawn floating warning text
      setDamageTexts(curr => [...curr, {
        id: Math.random().toString(),
        text: '⚠️ WARNING: BOSS HAS ARRIVED! ⚠️',
        x: playerPosRef.current.x,
        y: 2.8,
        z: playerPosRef.current.z - 3,
        color: '#f97316',
        timer: 3.5
      }]);
    }
  }, [enemiesDefeated, bossSpawned, gameState]);

  // Player Trigger Attack (Punch - Key P)
  const triggerPunch = () => {
    if (playerAnimRef.current === 'attack') return; 
    
    playerAnimRef.current = 'attack';
    playPunchSound(settings.soundEnabled);

    // Hitbox offsets in front of facing direction
    const facingMultiplier = playerFacingRef.current === 'right' ? 1.5 : -1.5;
    const hitX = playerPosRef.current.x + facingMultiplier;
    const hitZ = playerPosRef.current.z;

    punchHitBoxRef.current = {
      active: true,
      x: hitX,
      z: hitZ,
      timer: 0.18
    };

    // Check collision with all active enemies
    setEnemies(prev => prev.map(enemy => {
      if (enemy.hp <= 0) return enemy;

      const dist = Math.sqrt(Math.pow(enemy.x - hitX, 2) + Math.pow(enemy.z - hitZ, 2));
      // Collision tolerance
      const reach = enemy.type === 'boss' ? 3.0 : 2.0;

      if (dist < reach) {
        const nextHp = enemy.hp - 1;
        const isDead = nextHp <= 0;

        // Knockback vector
        const angle = Math.atan2(enemy.z - playerPosRef.current.z, enemy.x - playerPosRef.current.x);
        
        // "ครั้งแรกให้กระเด็นไปข้างหลังทิศทางที่เดินมา ครั้งสองให้กระเด็นออกจากฉากไป หรือ กระพริบสีขาวรัวๆ แล้วหายไป"
        // 1st Hit (nextHp == 1): standard knockback
        // 2nd Hit (nextHp == 0): massive knockback + death animation
        const kbForce = isDead ? 7.5 : 3.0;
        const knockX = Math.cos(angle) * kbForce;
        const knockZ = Math.sin(angle) * kbForce;

        // Spawn Floating Text
        const damageTextId = Math.random().toString();
        setDamageTexts(curr => [...curr, {
          id: damageTextId,
          text: enemy.type === 'boss' ? '💥 HIT!' : (isDead ? '☠️ KO!' : '💢 KNOCKBACK!'),
          x: enemy.x,
          y: enemy.type === 'boss' ? 3.0 : 1.8,
          z: enemy.z,
          color: isDead ? '#f59e0b' : '#ffffff',
          timer: 1.0
        }]);

        // Score update
        if (isDead) {
          if (enemy.type === 'boss') {
            setScore(s => s + 500);
            setPortalActive(true);
            setEnemiesDefeated(count => count + 1);
          } else {
            setScore(s => s + 50);
            setEnemiesDefeated(count => count + 1);
          }
        }

        if (enemy.type === 'boss') {
          setBossHp(nextHp);
        }

        return {
          ...enemy,
          hp: nextHp,
          isHit: true,
          hitTimer: 0.25,
          knockbackTimer: 0.3,
          knockbackX: knockX,
          knockbackZ: knockZ,
          flashWhiteTimer: isDead ? 0.8 : 0, // Rapid white flashing on death
          deathAnimationTimer: isDead ? 0.8 : 0
        };
      }
      return enemy;
    }));
  };

  // Player Trigger Skill (Explosion Energy Ring - Key O)
  const triggerSkill = () => {
    playExplosionSound(settings.soundEnabled);

    // Spawn 2 expanding rings
    ringRef.current.push(
      { active: true, scale: 0.2, opacity: 1.0, color: '#f59e0b' },
      { active: true, scale: 0.1, opacity: 0.8, color: '#ef4444' }
    );

    const playerX = playerPosRef.current.x;
    const playerZ = playerPosRef.current.z;

    // Damage all enemies in 5.2 meter radius
    setEnemies(prev => prev.map(enemy => {
      if (enemy.hp <= 0) return enemy;

      const dist = Math.sqrt(Math.pow(enemy.x - playerX, 2) + Math.pow(enemy.z - playerZ, 2));
      if (dist < 5.2) {
        const nextHp = enemy.hp - 1;
        const isDead = nextHp <= 0;

        const angle = Math.atan2(enemy.z - playerZ, enemy.x - playerX);
        const kbForce = isDead ? 8.0 : 4.0;
        const knockX = Math.cos(angle) * kbForce;
        const knockZ = Math.sin(angle) * kbForce;

        // Spawn Damage text
        const damageTextId = Math.random().toString();
        setDamageTexts(curr => [...curr, {
          id: damageTextId,
          text: '⚡ BURST ⚡',
          x: enemy.x,
          y: enemy.type === 'boss' ? 3.0 : 1.8,
          z: enemy.z,
          color: '#f97316',
          timer: 1.2
        }]);

        if (isDead) {
          if (enemy.type === 'boss') {
            setScore(s => s + 500);
            setPortalActive(true);
            setEnemiesDefeated(count => count + 1);
          } else {
            setScore(s => s + 50);
            setEnemiesDefeated(count => count + 1);
          }
        }

        if (enemy.type === 'boss') {
          setBossHp(nextHp);
        }

        return {
          ...enemy,
          hp: nextHp,
          isHit: true,
          hitTimer: 0.25,
          knockbackTimer: 0.3,
          knockbackX: knockX,
          knockbackZ: knockZ,
          flashWhiteTimer: isDead ? 0.8 : 0,
          deathAnimationTimer: isDead ? 0.8 : 0
        };
      }
      return enemy;
    }));
  };

  // Manual Dance toggle
  const triggerDance = () => {
    if (playerAnimRef.current === 'dance') {
      playerAnimRef.current = 'idle';
    } else {
      playerAnimRef.current = 'dance';
    }
    playMenuClickSound(settings.soundEnabled);
  };

  // Floating text / Invincibility ticks
  useEffect(() => {
    const interval = setInterval(() => {
      if (gameState !== 'playing') return;

      // A. Rising Floating Damage Text
      setDamageTexts(curr => curr.map(txt => ({
        ...txt,
        timer: txt.timer - 0.05,
        y: txt.y + 0.04
      })).filter(txt => txt.timer > 0));

      // B. Tick down invincibility
      if (invincibilityTimerRef.current > 0) {
        invincibilityTimerRef.current -= 0.05;
      }
    }, 50);

    return () => clearInterval(interval);
  }, [gameState]);

  return (
    <div className="relative w-full h-screen bg-[#020617] overflow-hidden select-none">
      
      {/* 3D RENDER CANVAS */}
      <Canvas 
        shadows
        gl={{ antialias: true, alpha: false }}
        className="w-full h-full"
      >
        <color attach="background" args={['#030712']} />
        
        {/* Lights */}
        <ambientLight intensity={1.2} />
        <directionalLight 
          position={[10, 20, 10]} 
          intensity={1.6} 
          castShadow 
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight position={[-15, 10, -15]} intensity={0.8} color="#f59e0b" />
        <pointLight position={[15, 10, 15]} intensity={0.8} color="#ef4444" />
        
        {/* Arena visual atmosphere fog */}
        <fog attach="fog" args={['#030712', 18, 42]} />

        <Suspense fallback={<CanvasLoader />}>
          <Floor />
          <GridHelper />
          <ArenaBoundaries />
          
          {/* Main player character logic inside loop */}
          <Player3D 
            settings={settings}
            playerPosRef={playerPosRef}
            playerFacingRef={playerFacingRef}
            playerAnimRef={playerAnimRef}
            keysPressed={keysPressed}
            ringRef={ringRef}
            punchHitBoxRef={punchHitBoxRef}
            playerHp={playerHp}
            setPlayerHp={setPlayerHp}
            invincibilityTimerRef={invincibilityTimerRef}
            enemies={enemies}
            setEnemies={setEnemies}
            potions={potions}
            setPotions={setPotions}
            fireballs={fireballs}
            setFireballs={setFireballs}
            bossSpawned={bossSpawned}
            portalActive={portalActive}
            setGameState={setGameState}
            gameState={gameState}
            score={score}
            setScore={setScore}
          />

          {/* Spawned normal enemies, boss, fireballs & potions inside ThreeJS */}
          <GameWorldRenderer 
            enemies={enemies}
            potions={potions}
            fireballs={fireballs}
            portalActive={portalActive}
            bossHp={bossHp}
          />

          {/* Floating Damage/Crit labels */}
          {damageTexts.map((txt) => (
            <FloatingLabel key={txt.id} text={txt} />
          ))}

          {/* Smooth Camera movement targeting the player */}
          <CameraController 
            playerPosRef={playerPosRef} 
            settings={settings} 
          />
        </Suspense>
      </Canvas>

      {/* OVERLAY USER INTERFACE (HUD & SCREENS) */}
      <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 md:p-6">
        
        {/* Top bar HUD */}
        <div className="w-full flex justify-between items-start pointer-events-auto">
          
          {/* Left stats: Menu & Hearts indicator */}
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                playMenuClickSound(settings.soundEnabled);
                onBackToMenu();
              }}
              className="px-4 py-2 bg-slate-900/90 hover:bg-slate-800 text-slate-300 font-bold text-sm rounded-xl border border-slate-700/60 shadow-lg flex items-center gap-2 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Menu / กลับเมนู</span>
            </button>

            {/* Health Bar (5 HP / Hearts) */}
            <div className="bg-slate-950/80 border border-slate-800/80 backdrop-blur-md px-4 py-3 rounded-2xl flex flex-col gap-1.5 shadow-2xl">
              <span className="text-[10px] text-slate-400 font-mono font-bold tracking-wider uppercase flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                <span>Player Lives ({playerHp}/5)</span>
              </span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((heartNum) => {
                  const isActive = heartNum <= playerHp;
                  return (
                    <div 
                      key={heartNum}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all duration-300 ${
                        isActive 
                          ? 'bg-red-500/10 border-red-500 text-red-500 scale-100' 
                          : 'bg-slate-950 border-slate-800 text-slate-600 scale-90'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isActive ? 'fill-red-500' : ''}`} />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right stats: Defeated targets count, Score, Audio */}
          <div className="flex items-start gap-2.5">
            <div className="bg-slate-950/80 border border-slate-800 backdrop-blur-md px-4 py-3 rounded-2xl flex flex-col items-end shadow-2xl">
              <span className="text-[10px] text-slate-400 font-mono font-bold uppercase">SCORE</span>
              <span className="text-xl font-black text-amber-400 font-mono tracking-tight leading-none">{score} PTS</span>
              <span className="text-[8px] font-mono text-slate-500 mt-1 uppercase">
                Defeated: {enemiesDefeated} Lurkers
              </span>
            </div>

            <button
              onClick={onToggleSound}
              className={`p-3 rounded-xl border transition-all shadow-lg backdrop-blur-md flex items-center justify-center ${
                settings.soundEnabled
                  ? 'bg-slate-900/90 border-emerald-500/40 text-emerald-400 hover:bg-slate-800'
                  : 'bg-slate-900/90 border-slate-700 text-slate-500 hover:bg-slate-800'
              }`}
            >
              {settings.soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* BOSS HEALTH BAR OVERLAY (At bottom of screen or middle top when active) */}
        {bossSpawned && bossHp > 0 && (
          <div className="self-center w-full max-w-xl bg-slate-950/90 border border-red-500/30 p-4 rounded-2xl shadow-2xl backdrop-blur-md flex flex-col gap-2 pointer-events-auto transform animate-pulse mb-4">
            <div className="flex justify-between items-center">
              <span className="text-xs font-black text-red-500 tracking-wider font-mono flex items-center gap-1.5 uppercase">
                <Skull className="w-4 h-4 animate-bounce" />
                <span>CHRONO OVERLORD (บอสใหญ่)</span>
              </span>
              <span className="text-xs font-mono font-bold text-red-400">{bossHp} / {bossMaxHp} HP</span>
            </div>
            <div className="w-full h-3.5 bg-slate-900 border border-slate-800 rounded-full overflow-hidden flex shadow-inner">
              <div 
                className="h-full bg-gradient-to-r from-red-600 to-amber-500 transition-all duration-300" 
                style={{ width: `${(bossHp / bossMaxHp) * 100}%` }} 
              />
            </div>
            <span className="text-[9px] font-mono font-bold text-slate-400 text-center uppercase">
              หลบลูกไฟกลมสีแดงที่ยิงขึ้นฟ้าแล้วสุ่มตกลงมาใส่คุณ!
            </span>
          </div>
        )}

        {/* GAME OVER POPUP */}
        {gameState === 'gameover' && (
          <div className="self-center bg-slate-950/95 border border-red-500/30 p-8 rounded-3xl max-w-sm text-center pointer-events-auto shadow-2xl backdrop-blur-md animate-fade-in my-auto">
            <div className="inline-flex bg-red-500/10 p-4 rounded-2xl mb-4 border border-red-500/20">
              <Skull className="w-10 h-10 text-red-500 animate-pulse" />
            </div>
            <h2 className="text-3xl font-black text-red-500 font-mono uppercase tracking-widest mb-1.5">Game Over</h2>
            <p className="text-slate-300 text-xs font-semibold mb-6 uppercase leading-relaxed">
              พลังชีวิตของคุณหมดลงแล้ว! ปราบศัตรูได้ทั้งหมด {enemiesDefeated} ตัว
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleRestart}
                className="w-full py-3 bg-red-600 hover:bg-red-500 text-white font-black text-sm rounded-xl shadow-lg shadow-red-600/20 transition-all uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Try Again / เล่นใหม่อีกครั้ง</span>
              </button>
              <button
                onClick={onBackToMenu}
                className="w-full py-3 bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold text-sm rounded-xl transition-all uppercase tracking-wider"
              >
                Back to Menu / กลับหน้าหลัก
              </button>
            </div>
          </div>
        )}

        {/* ENDING CREDITS & CONGRATS SCREEN */}
        {gameState === 'ending' && (
          <div className="self-center bg-slate-950/95 border border-amber-500/40 p-8 rounded-3xl max-w-lg text-center pointer-events-auto shadow-2xl backdrop-blur-lg animate-fade-in my-auto max-h-[85vh] overflow-y-auto">
            <div className="inline-flex bg-amber-500/10 p-4 rounded-full mb-4 border border-amber-500/20 animate-bounce">
              <Star className="w-10 h-10 text-amber-400 fill-amber-400" />
            </div>
            
            <h2 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-amber-600 font-mono uppercase tracking-widest mb-1">
              GAME COMPLETED!
            </h2>
            <div className="text-xs text-amber-500 font-mono uppercase tracking-widest font-black mb-5">
              ยินดีด้วย คุณผ่านภารกิจประตูวาร์ปสำเร็จ
            </div>

            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-5 mb-6 text-left space-y-3 font-mono">
              <div className="flex justify-between items-center text-xs pb-2 border-b border-slate-800/60">
                <span className="text-slate-400">Total Score:</span>
                <span className="text-amber-400 font-black">{score} PTS</span>
              </div>
              <div className="flex justify-between items-center text-xs pb-2 border-b border-slate-800/60">
                <span className="text-slate-400">Enemies Defeated:</span>
                <span className="text-emerald-400 font-bold">{enemiesDefeated} Enemies</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Survival Rank:</span>
                <span className="text-indigo-400 font-black uppercase">GRAND CHAMPION 🏆</span>
              </div>
            </div>

            <p className="text-slate-400 text-xs leading-relaxed mb-6">
              คุณได้บุกเข้าทำลายกองทัพจักรกลเวทมนตร์และปราบบอส Chrono Overlord พร้อมเดินทางเข้าสู่ประตูมิติ Warp Portal ได้สำเร็จ เรื่องราวบทใหม่กำลังรอคุณอยู่...
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleRestart}
                className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-sm rounded-xl shadow-lg shadow-amber-500/20 transition-all uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4 stroke-[3px]" />
                <span>Play Again / เล่นใหม่อีกครั้ง</span>
              </button>
              <button
                onClick={onBackToMenu}
                className="w-full py-3 bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold text-sm rounded-xl transition-all uppercase tracking-wider"
              >
                Back to Main Menu
              </button>
            </div>
          </div>
        )}

        {/* bottom bar controls / bindings indicator */}
        <div className="w-full flex flex-col md:flex-row justify-between items-end gap-4">
          
          {/* Left Keyboard guides */}
          <div className="hidden md:flex gap-3 bg-slate-950/85 border border-slate-800/80 backdrop-blur-md p-4 rounded-2xl shadow-xl">
            <div className="flex flex-col gap-1 text-[11px] font-mono text-slate-400 font-bold border-r border-slate-800 pr-3 mr-3 shrink-0">
              <div className="flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                <span className="uppercase text-slate-300 text-[10px]">Controls Map</span>
              </div>
              <span className="text-slate-500">8-Way Spritesheet Movement</span>
            </div>
            
            <div className="flex gap-2 text-xs">
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-[10px] text-slate-500 uppercase">Move</span>
                <span className="bg-slate-900 text-amber-400 px-2 py-1 rounded font-bold border border-slate-750">W A S D</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-[10px] text-slate-500 uppercase">Attack (Punch)</span>
                <span className="bg-slate-900 text-amber-400 px-2.5 py-1 rounded font-bold border border-slate-750 font-mono">
                  {settings.controls.attack}
                </span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-[10px] text-slate-500 uppercase">Special Skill</span>
                <span className="bg-slate-900 text-amber-400 px-2.5 py-1 rounded font-bold border border-slate-750 font-mono">
                  {settings.controls.skill}
                </span>
              </div>
            </div>
          </div>

          {/* Right Action buttons (Mobile friendly, extremely responsive to click!) */}
          {gameState === 'playing' && (
            <div className="w-full md:w-auto flex justify-center md:justify-end gap-3 pointer-events-auto bg-slate-950/60 backdrop-blur-md md:bg-transparent p-3 md:p-0 rounded-2xl border border-slate-800/40 md:border-0 shadow-2xl md:shadow-none">
              <button
                onClick={triggerDance}
                className="flex-1 md:flex-none h-14 px-5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl shadow-lg border border-indigo-500/40 transition-all transform active:scale-95 flex items-center justify-center gap-2"
              >
                <Compass className="w-4 h-4 animate-spin" />
                <span>Dance / เต้น</span>
              </button>

              <button
                onClick={triggerPunch}
                className="flex-1 md:flex-none h-14 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm rounded-xl shadow-lg shadow-amber-500/10 transition-all transform active:scale-95 flex items-center justify-center gap-2 uppercase tracking-wide"
              >
                <Zap className="w-4 h-4 fill-slate-950" />
                <span>Punch ({settings.controls.attack})</span>
              </button>

              <button
                onClick={triggerSkill}
                className="flex-1 md:flex-none h-14 px-6 bg-red-600 hover:bg-red-500 text-white font-black text-sm rounded-xl shadow-lg shadow-red-600/10 transition-all transform active:scale-95 flex items-center justify-center gap-2 uppercase tracking-wide"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Skill ({settings.controls.skill})</span>
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}

// 5. CAMERA CONTROLLER - MOVES SLOWLY TO FOLLOW PLAYER COORDINATES
function CameraController({ playerPosRef, settings }: { playerPosRef: React.RefObject<THREE.Vector3>; settings: GameSettings }) {
  const { camera } = useThree();

  useFrame(() => {
    if (!playerPosRef.current) return;

    const angleRad = (settings.cameraAngle * Math.PI) / 180;
    const offsetZ = settings.cameraZoom * Math.cos(angleRad);
    const offsetY = settings.cameraZoom * Math.sin(angleRad);

    const targetX = playerPosRef.current.x;
    const targetY = playerPosRef.current.y + offsetY;
    const targetZ = playerPosRef.current.z + offsetZ;

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, 0.08);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, 0.08);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.08);

    camera.lookAt(new THREE.Vector3(playerPosRef.current.x, playerPosRef.current.y + 0.4, playerPosRef.current.z));
  });

  return null;
}

// 6. MAIN PLAYER LOGIC & INTERACTION PHYSICS
interface Player3DProps {
  settings: GameSettings;
  playerPosRef: React.MutableRefObject<THREE.Vector3>;
  playerFacingRef: React.MutableRefObject<'left' | 'right'>;
  playerAnimRef: React.MutableRefObject<AnimationState>;
  keysPressed: React.MutableRefObject<{ [key: string]: boolean }>;
  ringRef: React.MutableRefObject<{ active: boolean; scale: number; opacity: number; color: string }[]>;
  punchHitBoxRef: React.MutableRefObject<{ active: boolean; x: number; z: number; timer: number } | null>;
  playerHp: number;
  setPlayerHp: React.Dispatch<React.SetStateAction<number>>;
  invincibilityTimerRef: React.MutableRefObject<number>;
  enemies: Enemy[];
  setEnemies: React.Dispatch<React.SetStateAction<Enemy[]>>;
  potions: PotionItem[];
  setPotions: React.Dispatch<React.SetStateAction<PotionItem[]>>;
  fireballs: Fireball[];
  setFireballs: React.Dispatch<React.SetStateAction<Fireball[]>>;
  bossSpawned: boolean;
  portalActive: boolean;
  setGameState: React.Dispatch<React.SetStateAction<'playing' | 'gameover' | 'ending'>>;
  gameState: 'playing' | 'gameover' | 'ending';
  score: number;
  setScore: React.Dispatch<React.SetStateAction<number>>;
}

function Player3D({
  settings,
  playerPosRef,
  playerFacingRef,
  playerAnimRef,
  keysPressed,
  ringRef,
  punchHitBoxRef,
  playerHp,
  setPlayerHp,
  invincibilityTimerRef,
  enemies,
  setEnemies,
  potions,
  setPotions,
  fireballs,
  setFireballs,
  bossSpawned,
  portalActive,
  setGameState,
  gameState,
  score,
  setScore
}: Player3DProps) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const ringMeshesRef = useRef<THREE.Group>(null);
  const hitBoxMeshRef = useRef<THREE.Mesh>(null);

  // Load player spritesheet texture
  const texture = useTexture('https://raw.githubusercontent.com/banyapon/banyapon.github.io/refs/heads/main/studio/images/player.png');

  // Animation ticks
  const frameIndexRef = useRef(0);
  const timeSinceLastFrameRef = useRef(0);

  // Boss internal pattern timer
  const bossPatternTimerRef = useRef(0);
  const bossNextActionTimeRef = useRef(2.0); // Next action in 2.0s
  const bossPatternStateRef = useRef<'idle' | 'pulse_warning' | 'dash' | 'shoot'>('idle');
  const bossPulseTimerRef = useRef(0);

  useEffect(() => {
    if (texture) {
      texture.wrapS = THREE.ClampToEdgeWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.repeat.set(0.25, 0.25);
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;
    }
  }, [texture]);

  useFrame((state, delta) => {
    if (!spriteRef.current || gameState !== 'playing') return;

    // 1. MOVEMENT INPUTS (8-DIRECTIONAL WASD & ARROWS)
    let moveX = 0;
    let moveZ = 0;

    const upKeys = [settings.controls.up.toUpperCase(), 'ARROWUP'];
    const downKeys = [settings.controls.down.toUpperCase(), 'ARROWDOWN'];
    const leftKeys = [settings.controls.left.toUpperCase(), 'ARROWLEFT'];
    const rightKeys = [settings.controls.right.toUpperCase(), 'ARROWRIGHT'];

    const upPressed = upKeys.some(k => keysPressed.current[k]);
    const downPressed = downKeys.some(k => keysPressed.current[k]);
    const leftPressed = leftKeys.some(k => keysPressed.current[k]);
    const rightPressed = rightKeys.some(k => keysPressed.current[k]);

    if (upPressed) moveZ -= 1;
    if (downPressed) moveZ += 1;
    if (leftPressed) moveX -= 1;
    if (rightPressed) moveX += 1;

    if (moveX !== 0 || moveZ !== 0) {
      const length = Math.sqrt(moveX * moveX + moveZ * moveZ);
      moveX /= length;
      moveZ /= length;

      const spd = settings.speed;
      playerPosRef.current.x += moveX * spd;
      playerPosRef.current.z += moveZ * spd;

      // Restrict player to 50x50 ground boundary (radius 24)
      playerPosRef.current.x = Math.max(-24, Math.min(24, playerPosRef.current.x));
      playerPosRef.current.z = Math.max(-24, Math.min(24, playerPosRef.current.z));

      if (moveX > 0) playerFacingRef.current = 'right';
      if (moveX < 0) playerFacingRef.current = 'left';

      if (playerAnimRef.current !== 'attack' && playerAnimRef.current !== 'dance') {
        playerAnimRef.current = 'walk';
      }
    } else {
      if (playerAnimRef.current === 'walk') {
        playerAnimRef.current = 'idle';
      }
    }

    // Apply translation to mesh
    spriteRef.current.position.copy(playerPosRef.current);
    spriteRef.current.position.y = 1.1; // Elevate pivot off ground

    // Flashing effects if player is invincible
    if (invincibilityTimerRef.current > 0) {
      // Flashes/blinks sprite opacity
      spriteRef.current.material.opacity = Math.sin(state.clock.getElapsedTime() * 30) > 0 ? 0.3 : 0.9;
    } else {
      spriteRef.current.material.opacity = 1.0;
    }

    // 2. ENEMY LOGIC & INTERACTION PHYSICS
    if (enemies.length > 0) {
      const updatedEnemies = enemies.map(enemy => {
        if (enemy.hp <= 0) {
          // Progress death fade/removal
          const nextDeathTimer = enemy.deathAnimationTimer - delta;
          
          // Make enemy fly away/out of scene if killed
          const knockX = enemy.knockbackX * delta * 5.0;
          const knockZ = enemy.knockbackZ * delta * 5.0;

          return {
            ...enemy,
            x: Math.max(-35, Math.min(35, enemy.x + knockX)),
            z: Math.max(-35, Math.min(35, enemy.z + knockZ)),
            y: enemy.y + delta * 4.0, // Ascends upward
            deathAnimationTimer: nextDeathTimer
          };
        }

        // Handle active knockback physics
        let currentX = enemy.x;
        let currentZ = enemy.z;
        let currentY = enemy.y;

        let nextKbTimer = enemy.knockbackTimer;
        if (enemy.knockbackTimer > 0) {
          nextKbTimer -= delta;
          // Apply slide movement
          currentX += enemy.knockbackX * delta * 4.0;
          currentZ += enemy.knockbackZ * delta * 4.0;
          // Friction
          enemy.knockbackX *= 0.85;
          enemy.knockbackZ *= 0.85;
        }

        // Behavior states
        let nextState = enemy.state;
        let nextFacing = enemy.facing;
        let nextFlashRed = enemy.flashRedTimer;

        // Pathfind towards player
        const distToPlayer = Math.sqrt(Math.pow(playerPosRef.current.x - currentX, 2) + Math.pow(playerPosRef.current.z - currentZ, 2));

        if (enemy.type === 'normal') {
          // Regular enemy movement
          if (nextKbTimer <= 0) {
            const dirX = playerPosRef.current.x - currentX;
            const dirZ = playerPosRef.current.z - currentZ;
            const length = Math.sqrt(dirX * dirX + dirZ * dirZ);

            if (length > 0.01) {
              const dx = dirX / length;
              const dz = dirZ / length;

              // Enemy walking speed
              const enemySpeed = 1.8 * delta;
              currentX += dx * enemySpeed;
              currentZ += dz * enemySpeed;

              nextFacing = dx >= 0 ? 'right' : 'left';
              nextState = 'walk';
            }
          }

          // Trigger charge-attack flashing red when close to the player
          if (distToPlayer < 1.4) {
            nextState = 'attack';
            nextFlashRed = 0.5; // Flash red state activated

            // Attack damage hit trigger
            if (invincibilityTimerRef.current <= 0) {
              setPlayerHp(h => {
                const finalHp = Math.max(0, h - 1);
                if (finalHp <= 0) {
                  setGameState('gameover');
                }
                return finalHp;
              });
              invincibilityTimerRef.current = 1.2; // 1.2 seconds of invincibility frame
              playHurtSound(settings.soundEnabled);
            }
          }
        } else if (enemy.type === 'boss') {
          // BOSS PATTERN STATE MACHINE Ticks
          bossPatternTimerRef.current += delta;
          
          // Hover up/down gently
          currentY = 2.2 + Math.sin(state.clock.getElapsedTime() * 4.0) * 0.25;

          // Face the player
          nextFacing = (playerPosRef.current.x >= currentX) ? 'right' : 'left';

          if (bossPatternTimerRef.current >= bossNextActionTimeRef.current) {
            bossPatternTimerRef.current = 0;
            
            // Cycle Boss states randomly
            const rand = Math.random();
            if (rand < 0.25) {
              // Stationary Fly
              bossPatternStateRef.current = 'idle';
              nextState = 'idle';
              bossNextActionTimeRef.current = 1.5;
            } else if (rand < 0.55) {
              // Dash close-far
              bossPatternStateRef.current = 'dash';
              nextState = 'walk';
              
              // Dash coordinates (either near player or away)
              const dashNear = Math.random() > 0.4;
              let targetDashX = 0;
              let targetDashZ = 0;

              if (dashNear) {
                targetDashX = playerPosRef.current.x + (Math.random() - 0.5) * 8.0;
                targetDashZ = playerPosRef.current.z + (Math.random() - 0.5) * 8.0;
              } else {
                targetDashX = (Math.random() - 0.5) * 40;
                targetDashZ = (Math.random() - 0.5) * 40;
              }

              enemy.knockbackX = (targetDashX - currentX);
              enemy.knockbackZ = (targetDashZ - currentZ);
              enemy.knockbackTimer = 0.5; // Dash time
              bossNextActionTimeRef.current = 1.0;
            } else {
              // Shoot Fireballs! Step 1: Warning scale pulsation
              bossPatternStateRef.current = 'pulse_warning';
              nextState = 'idle';
              bossNextActionTimeRef.current = 1.5; // Pulse for 1.5s
              bossPulseTimerRef.current = 0;
            }
          }

          // State details execution
          if (bossPatternStateRef.current === 'pulse_warning') {
            // Pulse visual scale warning flag
            bossPulseTimerRef.current += delta;
            nextFlashRed = 0.4; // Flash red while prepping fireballs

            // When warning phase concludes, throw fireballs
            if (bossPatternTimerRef.current >= 1.4) {
              bossPatternStateRef.current = 'shoot';
              playFireballLaunchSound(settings.soundEnabled);

              // Spawn 3 circular target fireballs targeted near player
              const pX = playerPosRef.current.x;
              const pZ = playerPosRef.current.z;

              const targets = [
                { x: pX, z: pZ },
                { x: pX + (Math.random() - 0.5) * 6, z: pZ + (Math.random() - 0.5) * 6 },
                { x: pX + (Math.random() - 0.5) * 6, z: pZ + (Math.random() - 0.5) * 6 }
              ];

              const newFireballs: Fireball[] = targets.map((t, idx) => ({
                id: Math.random().toString() + idx,
                startX: currentX,
                startZ: currentZ,
                targetX: Math.max(-24, Math.min(24, t.x)),
                targetZ: Math.max(-24, Math.min(24, t.z)),
                x: currentX,
                y: currentY,
                z: currentZ,
                progress: 0,
                speed: 0.6 + Math.random() * 0.25, // Fall speed
                warningScale: 0.1
              }));

              setFireballs(f => [...f, ...newFireballs]);
              bossPatternStateRef.current = 'idle'; // Reset boss state
              bossNextActionTimeRef.current = 1.8;
            }
          }
        }

        // Decrement red flash timer
        if (nextFlashRed > 0) {
          nextFlashRed -= delta;
        }

        // Spritesheet animation index tick
        let nextAnimTimer = enemy.animTimer + delta;
        let nextAnimFrame = enemy.animFrame;
        if (nextAnimTimer >= 0.15) {
          nextAnimTimer = 0;
          nextAnimFrame = (nextAnimFrame + 1) % 4;
        }

        return {
          ...enemy,
          x: Math.max(-24, Math.min(24, currentX)),
          z: Math.max(-24, Math.min(24, currentZ)),
          y: currentY,
          state: nextState,
          facing: nextFacing,
          flashRedTimer: nextFlashRed,
          knockbackTimer: nextKbTimer,
          animFrame: nextAnimFrame,
          animTimer: nextAnimTimer
        };
      }).filter(e => e.deathAnimationTimer > -0.1); // Keep dead entities for brief duration so they finish fade

      // Deep compare lists to avoid recursive re-renders
      if (JSON.stringify(enemies) !== JSON.stringify(updatedEnemies)) {
        setEnemies(updatedEnemies);
      }
    }

    // 3. COLLISION WITH POTIONS (RESTORES PLAYER HP BY 1)
    if (potions.length > 0) {
      let hpGained = false;
      const updatedPotions = potions.map(pot => {
        if (!pot.active) return pot;

        const dist = Math.sqrt(Math.pow(pot.x - playerPosRef.current.x, 2) + Math.pow(pot.z - playerPosRef.current.z, 2));
        if (dist < 1.3) {
          if (playerHp < 5) {
            hpGained = true;
            return { ...pot, active: false };
          }
        }
        return pot;
      });

      if (hpGained) {
        setPlayerHp(h => Math.min(5, h + 1));
        setScore(s => s + 20);
        playHealSound(settings.soundEnabled);
      }

      if (JSON.stringify(potions) !== JSON.stringify(updatedPotions)) {
        setPotions(updatedPotions);
      }
    }

    // 4. FIREBALL FALLING & COLLISION ARCS
    if (fireballs.length > 0) {
      let damagedPlayer = false;
      const updatedFireballs = fireballs.map(fb => {
        const nextProgress = fb.progress + delta * fb.speed;
        
        // Linear interpolation
        const currentX = THREE.MathUtils.lerp(fb.startX, fb.targetX, nextProgress);
        const currentZ = THREE.MathUtils.lerp(fb.startZ, fb.targetZ, nextProgress);
        
        // Parabolic arch formula
        const currentY = 2.2 + Math.sin(nextProgress * Math.PI) * 6.5; 

        // Target marker circle expanding
        const warningScale = THREE.MathUtils.lerp(0.1, 2.0, nextProgress);

        if (nextProgress >= 1.0) {
          // Explosion trigger!
          playExplosionSound(settings.soundEnabled);

          const distToPlayer = Math.sqrt(Math.pow(fb.targetX - playerPosRef.current.x, 2) + Math.pow(fb.targetZ - playerPosRef.current.z, 2));
          if (distToPlayer < 2.0 && invincibilityTimerRef.current <= 0) {
            damagedPlayer = true;
          }
          return null; // Remove fireball
        }

        return {
          ...fb,
          x: currentX,
          y: currentY,
          z: currentZ,
          progress: nextProgress,
          warningScale
        };
      }).filter((fb): fb is Fireball => fb !== null);

      if (damagedPlayer) {
        setPlayerHp(h => {
          const finalHp = Math.max(0, h - 1);
          if (finalHp <= 0) {
            setGameState('gameover');
          }
          return finalHp;
        });
        invincibilityTimerRef.current = 1.2;
        playHurtSound(settings.soundEnabled);
      }

      if (JSON.stringify(fireballs) !== JSON.stringify(updatedFireballs)) {
        setFireballs(updatedFireballs);
      }
    }

    // 5. ENTRANCE INTO WARP PORTAL (VICTORY CONDITION)
    if (portalActive) {
      const distToPortal = Math.sqrt(Math.pow(playerPosRef.current.x - 0, 2) + Math.pow(playerPosRef.current.z - (-5), 2));
      if (distToPortal < 1.6) {
        setGameState('ending');
        playVictorySound(settings.soundEnabled);
      }
    }

    // 6. SPRITESHEET ANIMATION FRAMES FOR THE PLAYER
    let rowIndex = 3; 
    let animSpeed = 6; 

    if (playerAnimRef.current === 'idle') {
      rowIndex = 3;
      animSpeed = 6;
    } else if (playerAnimRef.current === 'walk') {
      rowIndex = 2;
      animSpeed = 8;
    } else if (playerAnimRef.current === 'attack') {
      rowIndex = 1;
      animSpeed = 22; // Speed up attack spritesheet duration
    } else if (playerAnimRef.current === 'dance') {
      rowIndex = 0;
      animSpeed = 6;
    }

    timeSinceLastFrameRef.current += delta;
    if (timeSinceLastFrameRef.current >= 1 / animSpeed) {
      timeSinceLastFrameRef.current = 0;
      frameIndexRef.current = (frameIndexRef.current + 1) % 4;

      if (playerAnimRef.current === 'attack' && frameIndexRef.current === 3) {
        playerAnimRef.current = 'idle';
      }
    }

    // Horizontal flips based on direction
    const colIndex = frameIndexRef.current;
    if (playerFacingRef.current === 'right') {
      texture.repeat.x = 0.25;
      texture.offset.x = colIndex * 0.25;
    } else {
      texture.repeat.x = -0.25;
      texture.offset.x = (colIndex + 1) * 0.25;
    }
    texture.offset.y = rowIndex * 0.25;

    // 7. PUNCH HITBOX GRAPHIC TIMERS
    if (punchHitBoxRef.current && punchHitBoxRef.current.active) {
      punchHitBoxRef.current.timer -= delta;
      if (hitBoxMeshRef.current) {
        hitBoxMeshRef.current.visible = true;
        const facingMult = playerFacingRef.current === 'right' ? 1.5 : -1.5;
        hitBoxMeshRef.current.position.set(playerPosRef.current.x + facingMult, 0.8, playerPosRef.current.z);
        
        const hitScale = THREE.MathUtils.lerp(1.6, 0.2, (0.18 - punchHitBoxRef.current.timer) / 0.18);
        hitBoxMeshRef.current.scale.set(hitScale, 0.8, hitScale);
      }

      if (punchHitBoxRef.current.timer <= 0) {
        punchHitBoxRef.current.active = false;
        if (hitBoxMeshRef.current) hitBoxMeshRef.current.visible = false;
      }
    } else {
      if (hitBoxMeshRef.current) hitBoxMeshRef.current.visible = false;
    }

    // 8. DYNAMIC ENERGY RING SKILLS
    if (ringRef.current.length > 0 && ringMeshesRef.current) {
      ringRef.current.forEach((ring, idx) => {
        if (!ring.active) return;
        
        ring.scale += delta * 12.0;
        ring.opacity -= delta * 1.8;

        if (ring.opacity <= 0) {
          ring.active = false;
        }

        const child = ringMeshesRef.current?.children[idx] as THREE.Mesh;
        if (child) {
          child.position.copy(playerPosRef.current);
          child.position.y = 0.05;
          child.scale.set(ring.scale, ring.scale, 1);
          
          const mat = child.material as THREE.MeshBasicMaterial;
          if (mat) {
            mat.opacity = Math.max(0, ring.opacity);
          }
        }
      });

      ringRef.current = ringRef.current.filter(r => r.active);
    }
  });

  return (
    <group>
      {/* 2D Billboard Player Sprite */}
      <sprite ref={spriteRef} scale={[2.5, 2.5, 1]}>
        <spriteMaterial map={texture} transparent={true} depthWrite={false} />
      </sprite>

      {/* Visual Punch Hitbox Circle Area */}
      <mesh ref={hitBoxMeshRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.2, 1.2, 32]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>

      {/* Expanding Ring Group */}
      <group ref={ringMeshesRef}>
        {[0, 1].map((i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.95, 1.1, 64]} />
            <meshBasicMaterial transparent color="#f59e0b" opacity={0} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// 7. WORLD RENDERER COMPONENT - LOADS AND RENDERS TEXTURES OF ALL ENTITIES
interface GameWorldRendererProps {
  enemies: Enemy[];
  potions: PotionItem[];
  fireballs: Fireball[];
  portalActive: boolean;
  bossHp: number;
}

function GameWorldRenderer({ enemies, potions, fireballs, portalActive, bossHp }: GameWorldRendererProps) {
  // Load spritesheet textures
  const enemyTexture = useTexture('https://raw.githubusercontent.com/banyapon/banyapon.github.io/refs/heads/main/studio/images/enemy.png');
  const bossTexture = useTexture('https://res.cloudinary.com/dsucg33fv/image/upload/v1782709455/boss_e8jti1.png');
  const potionTexture = useTexture('https://raw.githubusercontent.com/banyapon/banyapon.github.io/refs/heads/main/studio/images/potion.png');

  // Configure texture filters
  useEffect(() => {
    if (enemyTexture) {
      enemyTexture.minFilter = THREE.NearestFilter;
      enemyTexture.magFilter = THREE.NearestFilter;
    }
    if (bossTexture) {
      bossTexture.minFilter = THREE.NearestFilter;
      bossTexture.magFilter = THREE.NearestFilter;
    }
    if (potionTexture) {
      potionTexture.minFilter = THREE.NearestFilter;
      potionTexture.magFilter = THREE.NearestFilter;
    }
  }, [enemyTexture, bossTexture, potionTexture]);

  return (
    <group>
      {/* 1. Portal Gate at (0, 0, -5) */}
      {portalActive && (
        <WarpPortal position={[0, 0, -5]} />
      )}

      {/* 2. Potion Items */}
      {potions.map((pot) => {
        if (!pot.active) return null;
        return (
          <group key={pot.id} position={[pot.x, 0, pot.z]}>
            <BillboardItem texture={potionTexture} scale={[1.4, 1.4, 1]} isItem />
            {/* Spinning green light ring under potion */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
              <ringGeometry args={[0.3, 0.5, 32]} />
              <meshBasicMaterial color="#10b981" transparent opacity={0.4} />
            </mesh>
          </group>
        );
      })}

      {/* 3. Falling Fireball projectiles */}
      {fireballs.map((fb) => (
        <group key={fb.id}>
          {/* Target marker circular decal on the ground */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[fb.targetX, 0.03, fb.targetZ]}>
            <ringGeometry args={[0.1, fb.warningScale, 32]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.6} side={THREE.DoubleSide} />
          </mesh>
          {/* Falling glowing red sphere fireball */}
          <mesh position={[fb.x, fb.y, fb.z]}>
            <sphereGeometry args={[0.45, 16, 16]} />
            <meshBasicMaterial color="#f97316" />
          </mesh>
          <mesh position={[fb.x, fb.y, fb.z]}>
            <sphereGeometry args={[0.55, 8, 8]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.3} />
          </mesh>
        </group>
      ))}

      {/* 4. Enemies Billboards */}
      {enemies.map((enemy) => {
        if (enemy.hp <= 0 && enemy.deathAnimationTimer <= 0) return null;

        // Spritesheet Frame calculation
        // Regular Enemy has 2 rows: Row 1 stand (offset y = 0.5), Row 2 walk (offset y = 0.0)
        // Row count is 2 (y layout: 0.5 and 0.0). Col count is 4.
        const rowCount = 2;
        const colCount = 4;
        
        let tRepeatX = 1 / colCount;
        let tRepeatY = 1 / rowCount;

        // Custom instance textures
        const textInstance = enemy.type === 'boss' ? bossTexture.clone() : enemyTexture.clone();

        // Calculate columns and rows index
        const colIndex = enemy.animFrame;
        const rowIndex = enemy.state === 'walk' ? 1 : 0; // Walk is row 2 (index 1), Idle is row 1 (index 0)

        // Horizontal flip based on direction
        if (enemy.facing === 'right') {
          textInstance.repeat.set(tRepeatX, tRepeatY);
          textInstance.offset.set(colIndex * tRepeatX, rowIndex * tRepeatY);
        } else {
          // Flip
          textInstance.repeat.set(-tRepeatX, tRepeatY);
          textInstance.offset.set((colIndex + 1) * tRepeatX, rowIndex * tRepeatY);
        }

        const isHit = enemy.isHit;
        const flashWhite = enemy.hp <= 0 && enemy.flashWhiteTimer > 0;
        const flashRed = enemy.flashRedTimer > 0;

        return (
          <group key={enemy.id} position={[enemy.x, enemy.y, enemy.z]}>
            <BillboardItem 
              texture={textInstance} 
              scale={enemy.type === 'boss' ? [4.2, 4.2, 1] : [2.2, 2.2, 1]} 
              isHit={isHit}
              flashWhite={flashWhite}
              flashRed={flashRed}
              deathOpacity={enemy.hp <= 0 ? (enemy.deathAnimationTimer / 0.8) : 1.0}
            />

            {/* Health Bar float for normal enemies (Boss has big bottom screen bar) */}
            {enemy.hp > 0 && enemy.type !== 'boss' && (
              <Html position={[0, 1.25, 0]} center pointerEvents="none">
                <div className="flex flex-col items-center min-w-[70px]">
                  <div className="w-12 h-1 bg-slate-950 border border-slate-800 rounded-full overflow-hidden flex shadow-lg">
                    <div 
                      className={`h-full transition-all duration-100 ${enemy.hp === 2 ? 'bg-emerald-500' : 'bg-red-500'}`} 
                      style={{ width: `${(enemy.hp / enemy.maxHp) * 100}%` }} 
                    />
                  </div>
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

// 8. WARP PORTAL GRAPHICS COMPONENT
function WarpPortal({ position }: { position: [number, number, number] }) {
  const portalRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (portalRef.current) {
      // Gentle spin and hover
      portalRef.current.rotation.y = state.clock.getElapsedTime() * 2.0;
      portalRef.current.position.y = 1.2 + Math.sin(state.clock.getElapsedTime() * 3.0) * 0.15;
    }
  });

  return (
    <group ref={portalRef} position={position}>
      {/* Outer spinning ring */}
      <mesh>
        <torusGeometry args={[1.2, 0.12, 16, 64]} />
        <meshBasicMaterial color="#a855f7" />
      </mesh>
      {/* Core glowing purple disk portal */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.1, 1.1, 0.05, 32]} />
        <meshBasicMaterial color="#2e1065" transparent opacity={0.8} />
      </mesh>
      {/* Glow aura */}
      <mesh scale={[1.3, 1.3, 1.3]}>
        <ringGeometry args={[0.9, 1.2, 32]} />
        <meshBasicMaterial color="#c084fc" transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* Visual floating neon title */}
      <Html position={[0, 1.8, 0]} center pointerEvents="none">
        <div className="bg-purple-950/90 border border-purple-500/50 text-[10px] font-black text-purple-300 px-2 py-0.5 rounded-md uppercase font-mono tracking-widest whitespace-nowrap animate-bounce flex items-center gap-1.5 shadow-lg">
          <Sparkles className="w-3.5 h-3.5" />
          <span>WARP PORTAL / ทางออก</span>
        </div>
      </Html>
    </group>
  );
}

// 9. HELPER FOR GENERAL BILLBOARD SPRITES
interface BillboardItemProps {
  texture: THREE.Texture;
  scale: [number, number, number];
  isHit?: boolean;
  flashWhite?: boolean;
  flashRed?: boolean;
  isItem?: boolean;
  deathOpacity?: number;
}

function BillboardItem({ texture, scale, isHit, flashWhite, flashRed, isItem, deathOpacity = 1.0 }: BillboardItemProps) {
  const ref = useRef<THREE.Sprite>(null);

  useFrame((state) => {
    if (ref.current) {
      // Gently float if item
      if (isItem) {
        ref.current.position.y = 0.55 + Math.sin(state.clock.getElapsedTime() * 5.0) * 0.12;
      }
    }
  });

  // Calculate colors for flash states
  let spriteColor = new THREE.Color(1, 1, 1);
  if (flashWhite) {
    // Rapid strobe flashing white
    const strobe = Math.sin(performance.now() * 0.05) > 0;
    spriteColor = strobe ? new THREE.Color(20, 20, 20) : new THREE.Color(0.2, 0.2, 0.2);
  } else if (flashRed) {
    // Attack charge state flashing red
    spriteColor = new THREE.Color(12, 1, 1);
  } else if (isHit) {
    // White hit indicator
    spriteColor = new THREE.Color(3, 3, 3);
  }

  return (
    <sprite 
      ref={ref} 
      position={[0, isItem ? 0.5 : 0.8, 0]} 
      scale={scale}
    >
      <spriteMaterial 
        map={texture} 
        transparent 
        depthWrite={false} 
        color={spriteColor}
        opacity={deathOpacity}
      />
    </sprite>
  );
}

// 10. FLOATING DAMAGE/STATUS TEXTS
function FloatingLabel({ text }: { text: DamageText }) {
  const ref = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (ref.current) {
      ref.current.quaternion.copy(state.camera.quaternion);
    }
  });

  return (
    <group ref={ref} position={[text.x, text.y, text.z]}>
      <Html center pointerEvents="none">
        <div 
          className="font-mono font-black select-none text-sm animate-rise whitespace-nowrap"
          style={{ 
            color: text.color,
            textShadow: '0 3px 6px rgba(0,0,0,0.9)',
            transform: `scale(${1.05 + text.timer * 0.35})`,
            opacity: text.timer
          }}
        >
          {text.text}
        </div>
      </Html>
    </group>
  );
}
