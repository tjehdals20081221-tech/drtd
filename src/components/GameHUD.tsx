import React, { useEffect, useRef } from 'react';
import { PlayerStats, Weapon, GameState, Enemy } from '../types';
import { Shield, Heart, Trophy, Target, Volume2, VolumeX, Eye, HelpCircle } from 'lucide-react';

interface GameHUDProps {
  playerStats: PlayerStats;
  activeWeapon: Weapon;
  gameState: GameState;
  enemies: Enemy[];
  isMuted: boolean;
  onToggleMute: () => void;
  onToggleShop: () => void;
  onRestart: () => void;
  onPause: () => void;
  onUnlockPointer: () => void;
  isReloading: boolean;
  reloadProgress: number; // 0 to 1
  waveCooldown: number; // seconds left before next wave, 0 if mid-wave
  bossActive: boolean;
  isPointerLocked: boolean;
  onLockPointer: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  playerStats,
  activeWeapon,
  gameState,
  enemies,
  isMuted,
  onToggleMute,
  onToggleShop,
  onRestart,
  onPause,
  onUnlockPointer,
  isReloading,
  reloadProgress,
  waveCooldown,
  bossActive,
  isPointerLocked,
  onLockPointer,
}) => {
  const radarCanvasRef = useRef<HTMLCanvasElement>(null);

  // Render Mini Radar
  useEffect(() => {
    const canvas = radarCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width / 2 - 4;

    // Clear background
    ctx.clearRect(0, 0, width, height);

    // Draw circular boundary
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 15, 20, 0.7)';
    ctx.fill();
    ctx.strokeStyle = '#06b6d4'; // cyan
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Draw grid rings
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.2)';
    ctx.lineWidth = 1;
    [0.33, 0.66].forEach((rPct) => {
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius * rPct, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Draw sweep indicator
    const time = Date.now() / 1000;
    const sweepAngle = (time * 2) % (Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, sweepAngle, sweepAngle + 0.3);
    ctx.lineTo(centerX, centerY);
    const grad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.15)');
    grad.addColorStop(1, 'rgba(6, 182, 212, 0.02)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Crosshairs
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.25)';
    ctx.beginPath();
    ctx.moveTo(centerX - radius, centerY);
    ctx.lineTo(centerX + radius, centerY);
    ctx.moveTo(centerX, centerY - radius);
    ctx.lineTo(centerX, centerY + radius);
    ctx.stroke();

    // Draw enemies on Radar
    // Our map is roughly -100 to +100 units. Let's scale it so map units are scaled relative to radar.
    // Let's assume view radius is 80 meters in 3D scene mapping to radar edge.
    const radarScale = radius / 75; 

    enemies.forEach((enemy) => {
      // Calculate coordinates relative to player.
      // In first person, we assume player is at origin (0, 0)
      // Since Three.js uses X (left/right) and Z (forward/backward), we map X -> X, Z -> Y relative.
      // Wait, we don't have player's visual rotation here, so let's draw north-up and standard.
      // (The radar indicates absolute Cartesian direction, with North as negative Z in standard 3D).
      const relX = enemy.x;
      const relZ = enemy.z;

      // Plot point relative to player
      const ptX = centerX + relX * radarScale;
      const ptZ = centerY + relZ * radarScale;

      // Only draw if inside the radar circle
      const dist = Math.hypot(ptX - centerX, ptZ - centerY);
      if (dist < radius) {
        ctx.beginPath();
        // Custom color based on type
        if (enemy.type === 'BOSS') {
          ctx.arc(ptX, ptZ, 5, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444'; // critical red
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (enemy.type === 'TANK') {
          ctx.arc(ptX, ptZ, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#a855f7'; // purple
        } else if (enemy.type === 'SPEEDSTER') {
          ctx.arc(ptX, ptZ, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = '#f59e0b'; // amber
        } else {
          ctx.arc(ptX, ptZ, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444'; // red
        }
        ctx.fill();
      }
    });

    // Draw Player represented at Center
    ctx.beginPath();
    ctx.arc(centerX, centerY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 4;
    ctx.shadowColor = '#ffffff';
    ctx.fill();
    ctx.shadowBlur = 0; // reset
  }, [enemies]);

  if (gameState !== 'PLAYING') return null;

  const healthPct = Math.max(0, (playerStats.health / playerStats.maxHealth) * 100);
  const shieldPct = Math.max(0, (playerStats.shield / playerStats.maxShield) * 100);

  return (
    <div id="game-hud-layout" className="absolute inset-0 pointer-events-none select-none font-sans text-white flex flex-col justify-between p-6 z-10">
      
      {/* HUD HEADER */}
      <div className="flex justify-between items-start w-full">
        
        {/* Playable Stats HUD (Left) */}
        <div className="flex flex-col gap-3.5 pointer-events-auto bg-black/80 border border-cyber-cyan/30 backdrop-blur-md p-4.5 rounded-lg min-w-[280px] shadow-lg shadow-black/80 sci-fi-corners">
          <div className="sci-fi-corners-inner" />
          
          <div className="flex justify-between items-center border-b border-cyber-cyan/20 pb-1.5 mb-1">
            <span className="text-[10px] font-mono tracking-widest text-cyber-cyan opacity-80 uppercase">TACTICAL TELEMETRY v9.2</span>
            <span className="h-1.5 w-1.5 bg-cyber-cyan rounded-full animate-ping" />
          </div>

          {/* Health Bar */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center text-xs font-mono">
              <div className="flex items-center gap-1.5 text-cyber-red font-bold tracking-wider uppercase">
                <Heart className="w-3.5 h-3.5 fill-cyber-red/20 animate-pulse text-cyber-red" /> 
                <span className="glow-red">CORE VITALITY</span>
              </div>
              <span className="font-bold text-cyber-red glow-red">{Math.ceil(playerStats.health)} / {playerStats.maxHealth}</span>
            </div>
            <div className="w-full bg-black border border-cyber-red/30 rounded-sm h-3 p-0.5 overflow-hidden shadow-[0_0_8px_rgba(239,68,68,0.1)]">
              <div
                className="bg-gradient-to-r from-red-700 via-cyber-red to-red-400 h-full rounded-sm transition-all duration-150 shadow-[0_0_10px_rgba(239,68,68,0.6)]"
                style={{ width: `${healthPct}%` }}
              />
            </div>
          </div>

          {/* Shield Bar */}
          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center text-xs font-mono">
              <div className="flex items-center gap-1.5 text-cyber-cyan font-bold tracking-wider uppercase">
                <Shield className="w-3.5 h-3.5 fill-cyber-cyan/20 text-cyber-cyan" /> 
                <span className="glow-cyan">FORCE SHIELD</span>
              </div>
              <span className="font-bold text-cyber-cyan glow-cyan">{Math.ceil(playerStats.shield)} / {playerStats.maxShield}</span>
            </div>
            <div className="w-full bg-black border border-cyber-cyan/30 rounded-sm h-3 p-0.5 overflow-hidden shadow-[0_0_8px_rgba(6,182,212,0.1)]">
              <div
                className="bg-gradient-to-r from-cyan-700 via-cyber-cyan to-cyan-400 h-full rounded-sm transition-all duration-200 shadow-[0_0_10px_rgba(6,182,212,0.6)]"
                style={{ width: `${shieldPct}%` }}
              />
            </div>
          </div>

          {/* Secondary stats */}
          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-cyber-cyan/20 font-mono text-xs text-neutral-400">
            <div className="flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-cyber-orange" />
              <span>SCORE: <strong className="text-white font-bold">{playerStats.score}</strong></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-cyber-green" />
              <span>CREDITS: <strong className="text-cyber-green font-bold glow-cyber-green">{playerStats.credits}</strong></span>
            </div>
          </div>
        </div>

        {/* Center: Wave Progression & Notices */}
        <div className="flex flex-col items-center gap-2 text-center translate-y-3">
          {waveCooldown > 0 ? (
            <div className="bg-black/85 border border-cyber-orange/40 backdrop-blur-md px-6 py-3 rounded-lg flex flex-col items-center shadow-2xl shadow-black/80 sci-fi-corners-orange animate-bounce">
              <div className="sci-fi-corners-orange-inner" />
              <span className="text-[10px] text-cyber-orange font-mono tracking-widest font-black uppercase glow-orange">
                RECONSTITUTION WINDOW ACTIVE
              </span>
              <span className="text-xl font-mono font-bold text-white mt-1">
                WAVE {playerStats.wave + 1} ENGAGES IN <span className="text-2xl text-cyber-orange font-black glow-orange">{Math.ceil(waveCooldown)}s</span>
              </span>
              <span className="text-[10px] text-neutral-400 font-mono leading-none mt-1.5">
                Press <b className="text-cyber-cyan font-bold">[ESC] / [E]</b> to access upgrades dock!
              </span>
            </div>
          ) : (
            <div className="bg-black/85 border border-cyber-cyan/30 backdrop-blur-md px-6 py-3 rounded-lg shadow-2xl shadow-black/80 flex flex-col items-center sci-fi-corners">
              <div className="sci-fi-corners-inner" />
              <span className="text-[10px] text-cyber-cyan font-mono tracking-widest font-black glow-cyan">
                GRID HOSTILITY DETECTED
              </span>
              <span className="text-3xl font-display tracking-widest font-black text-transparent bg-clip-text bg-gradient-to-r from-cyber-orange to-cyber-red glow-orange my-1">
                WAVE {playerStats.wave}
              </span>
              <div className="flex items-center gap-2 mt-1 text-xs font-mono text-neutral-400">
                <span>MALWARE SIGNATURES:</span>
                <span className={`font-bold pb-0.5 border-b ${enemies.length > 0 ? 'text-cyber-red border-cyber-red/30 glow-red' : 'text-cyber-green border-cyber-green/30'}`}>
                  {enemies.length} ENEMY CYBERS
                </span>
              </div>
            </div>
          )}

          {bossActive && (
            <div className="bg-black/90 text-cyber-red border-2 border-cyber-red font-mono font-black animate-pulse mt-2 px-4 py-1.5 rounded uppercase tracking-widest text-xs shadow-glow-red glow-red sci-fi-corners-red">
              <div className="sci-fi-corners-red-inner" />
              ⚠️ BOSS INTEGRITY THREAT DETECTED ⚠️
            </div>
          )}

          {healthPct < 30 && (
            <div className="text-cyber-red bg-black/95 text-xs py-1.5 mt-2 font-mono font-bold animate-pulse uppercase tracking-widest border border-cyber-red p-4 rounded shadow-glow-red glow-red">
               CRITICAL HULL DAMAGE IMMINENT
            </div>
          )}
        </div>

        {/* Right HUD: Radar & Settings (Right) */}
        <div className="flex flex-col items-end gap-3.5 select-none pointer-events-auto">
          {/* Radar Canvas Panel */}
          <div className="bg-black/80 border border-cyber-cyan/30 p-2.5 rounded-lg shadow-lg shadow-black/80 backdrop-blur-md relative flex flex-col items-center sci-fi-corners">
            <div className="sci-fi-corners-inner" />
            <canvas
              ref={radarCanvasRef}
              width={130}
              height={130}
              className="rounded-full shadow-[inset_0_0_15px_rgba(6,182,212,0.3)]"
            />
            <span className="text-[10px] text-cyber-cyan font-mono tracking-widest font-black mt-2 glow-cyan">
              SENSOR GRID 360
            </span>
          </div>

          {/* Quick Toolbar */}
          <div className="flex gap-2.5 bg-black/85 border border-cyber-cyan/30 p-2 rounded-lg backdrop-blur-md sci-fi-corners">
            <div className="sci-fi-corners-inner" />
            <button
              onClick={onToggleMute}
              title={isMuted ? 'Unmute SFX' : 'Mute SFX'}
              className="p-1.5 rounded bg-black/50 border border-neutral-800 hover:border-cyber-cyan/40 text-neutral-400 hover:text-cyber-cyan transition cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-cyber-red" /> : <Volume2 className="w-4 h-4 text-cyber-cyan" />}
            </button>
            <button
              onClick={onToggleShop}
              title="Shop & Upgrades"
              className="px-4 py-1.5 rounded bg-cyber-cyan border border-cyber-cyan text-black font-mono font-black text-xs tracking-wider transition hover:bg-black hover:text-cyber-cyan cursor-pointer uppercase"
            >
              UPGRADES HANGAR [E]
            </button>
          </div>
        </div>

      </div>

      {/* MID CONTROLS AID (IF NOT POINTER LOCKED) */}
      {!isPointerLocked && gameState === 'PLAYING' && (
        <div className="self-center flex flex-col items-center bg-black/90 border border-cyber-cyan/30 backdrop-blur-md p-6 rounded-lg max-w-sm pointer-events-auto shadow-2xl shadow-black/90 text-center sci-fi-corners">
          <div className="sci-fi-corners-inner" />
          <HelpCircle className="w-8 h-8 text-cyber-cyan mb-2.5 animate-bounce" />
          <h4 className="text-sm font-black text-white tracking-widest uppercase font-mono glow-cyan">AIM LOCK SUSPENDED</h4>
          <p className="text-xs text-neutral-300 mt-1.5 max-w-[280px]">
            The targeting neural link is disconnected. Click anywhere on the matrix to capture cursor and engage fire controls.
          </p>
          <button
            onClick={onLockPointer}
            className="mt-4 px-5 py-2.5 bg-cyber-cyan hover:bg-black border border-cyber-cyan text-black hover:text-cyber-cyan font-black font-mono text-xs rounded transition-all active:scale-95 cursor-pointer uppercase tracking-widest"
          >
            CAPTURE CURSOR
          </button>
          <details className="mt-3.5 text-neutral-400 text-[10px] cursor-pointer w-full">
            <summary className="hover:text-cyber-cyan font-mono font-bold uppercase tracking-wide">Show System Map Binds</summary>
            <div className="text-left mt-2 space-y-1.5 bg-black/60 p-3 rounded border border-cyber-cyan/20 font-mono text-[10px]">
              <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-cyber-cyan">• Walk / Strafe:</span> <b className="text-neutral-200">WASD KEYS</b></div>
              <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-cyber-cyan">• Look / Aim:</span> <b className="text-neutral-200">MOUSE MOTION</b></div>
              <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-cyber-cyan">• Discharge Laser:</span> <b className="text-neutral-200">LEFT CLICK</b></div>
              <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-cyber-cyan">• Power Reload:</span> <b className="text-neutral-200">R KEY</b></div>
              <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-cyber-cyan">• Cycler Matrix:</span> <b className="text-neutral-200">1, 2, 3, 4</b></div>
              <div className="flex justify-between"><span className="text-cyber-cyan">• Upgrade Dock:</span> <b className="text-neutral-200">E / ESC</b></div>
            </div>
          </details>
        </div>
      )}

      {/* HUD FOOTER: Weapon & Ammo clip HUD (Right) + Pointer state (Left) */}
      <div className="flex justify-between items-end w-full">
        
        {/* Left Side Hint */}
        <div className="bg-black/80 border border-cyber-cyan/30 px-4 py-2 rounded-lg backdrop-blur-sm flex items-center gap-2 text-xs text-neutral-300 font-mono sci-fi-corners">
          <div className="sci-fi-corners-inner" />
          <Eye className={`w-4 h-4 ${isPointerLocked ? 'text-cyber-cyan animate-pulse' : 'text-cyber-orange'}`} />
          {isPointerLocked ? (
            <span>NEURAL RETICULE: <b className="text-cyber-cyan glow-cyan uppercase font-bold">FP-LINK ACTIVE</b> [ESC to release]</span>
          ) : (
            <span>NEURAL RETICULE: <b className="text-cyber-orange glow-orange uppercase font-bold">DRAG MODE FALLBACK</b></span>
          )}
        </div>

        {/* Right Side Ammo Clip HUD */}
        <div className="flex items-center gap-4 bg-black/85 border border-cyber-cyan/30 backdrop-blur-md px-5 py-3.5 rounded-lg min-w-[240px] shadow-2xl shadow-black/90 pointer-events-auto sci-fi-corners">
          <div className="sci-fi-corners-inner" />
          <div className="flex-1 flex flex-col justify-center">
            <div className="flex items-center gap-1.5 mb-1">
              <span
                className="w-2.5 h-2.5 rounded-sm animate-pulse"
                style={{ backgroundColor: activeWeapon.color }}
              />
              <span className="text-xs font-extrabold uppercase tracking-widest text-neutral-400 font-mono">
                {activeWeapon.name}
              </span>
            </div>
            
            {isReloading ? (
              <div className="flex flex-col gap-1 mt-1.5">
                <span className="text-[10px] text-cyber-orange font-mono font-bold animate-pulse uppercase tracking-wider glow-orange">
                  CYBER-CLIP CHARGING...
                </span>
                <div className="w-full bg-black border border-cyber-orange/30 rounded h-2 p-0.5 overflow-hidden">
                  <div
                    className="bg-cyber-orange h-full rounded transition-all duration-75 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                    style={{ width: `${reloadProgress * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-baseline gap-1 mt-1 font-mono">
                <span className="text-4xl font-black text-white tracking-tighter">
                  {activeWeapon.ammo}
                </span>
                <span className="text-base text-neutral-500 font-light">/</span>
                <span className="text-base text-neutral-400 font-bold">
                  {activeWeapon.maxAmmo}
                </span>
              </div>
            )}
          </div>

          <div className="bg-black border border-cyber-cyan/20 p-2.5 rounded-lg flex flex-col items-center justify-center min-w-[64px] aspect-square text-center font-mono relative shadow-inner">
            {isReloading ? (
              <span className="text-[10px] text-neutral-500 font-bold tracking-wider uppercase">LOAD</span>
            ) : activeWeapon.ammo === 0 ? (
              <span className="text-[10px] text-cyber-red font-black uppercase animate-pulse leading-none glow-red">
                RELOAD [R]
              </span>
            ) : (
              <>
                <span className="text-[8px] text-cyber-cyan font-bold uppercase tracking-widest opacity-80 leading-none mb-1">CLIP</span>
                <span className="text-sm text-white font-black leading-none">
                  {Math.round((activeWeapon.ammo / activeWeapon.maxAmmo) * 100)}%
                </span>
              </>
            )}
          </div>
        </div>
      </div>

    </div>
  );
};
