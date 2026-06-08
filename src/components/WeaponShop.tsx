import React from 'react';
import { PlayerStats, Weapon, UpgradeItem } from '../types';
import { playPurchaseSound } from '../sound';
import { Shield, Heart, Zap, Crosshair, Award, Check } from 'lucide-react';

interface WeaponShopProps {
  playerStats: PlayerStats;
  weapons: Weapon[];
  upgrades: UpgradeItem[];
  onBuyUpgrade: (upgradeId: string) => void;
  onBuyWeapon: (weaponId: string) => void;
  onClose: () => void;
}

export const WeaponShop: React.FC<WeaponShopProps> = ({
  playerStats,
  weapons,
  upgrades,
  onBuyUpgrade,
  onBuyWeapon,
  onClose,
}) => {
  const getUpgradeIcon = (id: string) => {
    switch (id) {
      case 'up_health':
        return <Heart className="w-5 h-5 text-rose-400" />;
      case 'up_shield':
        return <Shield className="w-5 h-5 text-cyan-400" />;
      case 'up_speed':
        return <Zap className="w-5 h-5 text-amber-400" />;
      case 'up_damage':
        return <Crosshair className="w-5 h-5 text-red-500" />;
      case 'up_regen':
        return <Shield className="w-5 h-5 text-emerald-400" />;
      default:
        return <Award className="w-5 h-5 text-indigo-400" />;
    }
  };

  return (
    <div id="weapon-shop-modal" className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center z-50 p-4 font-sans text-neutral-200">
      <div className="bg-black/95 border border-cyber-cyan/50 rounded-lg max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl shadow-cyber-cyan/30 sci-fi-corners">
        <div className="sci-fi-corners-inner" />
        
        {/* Header */}
        <div className="p-5.5 border-b border-cyber-cyan/30 flex flex-col sm:flex-row gap-4 justify-between items-center bg-black/80 relative">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-6 bg-cyber-cyan animate-pulse rounded-sm" />
            <div>
              <h2 className="text-xl md:text-2xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyber-cyan via-blue-400 to-indigo-500 font-display glow-cyan">
                CHASSIS AUGMENTATION MATRIX
              </h2>
              <p className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider mt-0.5">GRID ENHANCEMENT SUITE v4.5 // LICENSE MANAGEMENT SYSTEM</p>
            </div>
          </div>
          <div className="flex items-center gap-4.5">
            <div className="bg-cyber-cyan/10 border border-cyber-cyan/40 px-4.5 py-2.5 rounded text-cyber-green font-mono font-black text-sm tracking-widest flex items-center gap-2">
              <span className="text-[10px] text-neutral-400 font-bold uppercase">CREDITS LOADED:</span>
              <span className="text-lg text-cyber-green glow-cyan">{playerStats.credits} CR</span>
            </div>
            <button
              id="close-shop-btn"
              onClick={onClose}
              className="bg-black hover:bg-cyber-cyan border border-cyber-cyan hover:text-black px-5 py-2.5 rounded font-mono font-black text-xs tracking-widest cursor-pointer uppercase transition duration-150"
            >
              ENGAGE [ESC]
            </button>
          </div>
        </div>

        {/* Content Tabs / Scrollable areas */}
        <div className="p-6 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 bg-black/40 animated-grid">
          
          {/* Section: Tactical Weapon licenses */}
          <div className="bg-black/80 p-4.5 border border-cyber-cyan/20 rounded-md relative sci-fi-corners">
            <div className="sci-fi-corners-inner" />
            <h3 className="text-xs font-black text-cyber-cyan tracking-widest uppercase mb-4.5 font-display glow-cyan border-b border-cyber-cyan/20 pb-2 flex justify-between items-center">
              <span>WEAPONS MATRIX LICENSES</span>
              <span className="text-[9px] font-mono text-neutral-500 font-normal">[OFFS-LINKED]</span>
            </h3>
            <div className="space-y-4">
              {weapons.map((wpn) => {
                const canAfford = playerStats.credits >= wpn.cost;

                return (
                  <div
                    key={wpn.id}
                    className={`p-4 rounded border transition-all duration-200 flex flex-col justify-between relative ${
                      wpn.unlocked
                        ? 'bg-cyber-green/5 border-cyber-green/30 sci-fi-corners-inner'
                        : canAfford
                        ? 'bg-black border-cyber-cyan/40 hover:border-cyber-cyan shadow-md shadow-cyber-cyan/10'
                        : 'bg-black/40 border-neutral-800 opacity-60'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm inline-block animate-pulse"
                            style={{ backgroundColor: wpn.color }}
                          />
                          <h4 className="font-extrabold text-sm tracking-wide text-neutral-100 font-mono uppercase">
                            {wpn.name}
                          </h4>
                          {wpn.unlocked && (
                            <span className="text-[8px] bg-cyber-green/20 text-cyber-green border border-cyber-green/40 px-1.5 py-0.5 rounded font-black tracking-widest leading-none">
                              LICENSED
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-400 mt-1.5 font-sans leading-relaxed">{wpn.description}</p>
                      </div>
                      
                      {!wpn.unlocked && (
                        <div className="text-[11px] font-mono font-black text-cyber-orange bg-cyber-orange/10 border border-cyber-orange/30 px-2 py-0.5 rounded shrink-0">
                          {wpn.cost} CR
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-1 text-[9px] text-neutral-400 py-2 border-t border-b border-neutral-800/80 my-2.5 font-mono">
                      <div>AMMO: <span className="text-neutral-200 font-bold">{wpn.maxAmmo}</span></div>
                      <div>DAMAGE: <span className="text-cyber-red font-bold">{wpn.damage}</span></div>
                      <div>RATE: <span className="text-cyber-cyan font-bold">{(60000 / wpn.fireRate).toFixed(0)}rpm</span></div>
                      <div>RANGE: <span className="text-cyber-orange font-bold">{wpn.range}m</span></div>
                    </div>

                    {wpn.unlocked ? (
                      <div className="flex items-center justify-center gap-1.5 bg-cyber-green/10 border border-cyber-green/30 text-cyber-green text-xs py-1.5 rounded font-mono font-black uppercase tracking-wider">
                        <Check className="w-3.5 h-3.5 text-cyber-green" /> TRANSMISSION ACTIVE
                      </div>
                    ) : (
                      <button
                        id={`buy-weapon-${wpn.id}`}
                        disabled={!canAfford}
                        onClick={() => {
                          playPurchaseSound();
                          onBuyWeapon(wpn.id);
                        }}
                        className={`w-full py-2 rounded text-xs font-black tracking-widest font-mono transition-all duration-150 cursor-pointer uppercase ${
                          canAfford
                            ? 'bg-cyber-cyan hover:bg-black border border-cyber-cyan text-black hover:text-cyber-cyan active:scale-[0.98]'
                            : 'bg-black border border-neutral-800 text-neutral-600 cursor-not-allowed'
                        }`}
                      >
                        {canAfford ? 'PURCHASE CORE LICENSE' : 'INSUFFICIENT CREDITS'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section: Passive Stats augmentations */}
          <div className="bg-black/80 p-4.5 border border-cyber-cyan/20 rounded-md relative sci-fi-corners">
            <div className="sci-fi-corners-inner" />
            <h3 className="text-xs font-black text-cyber-cyan tracking-widest uppercase mb-4.5 font-display glow-cyan border-b border-cyber-cyan/20 pb-2 flex justify-between items-center">
              <span>CHASSIS HARDWARE UPGRADES</span>
              <span className="text-[9px] font-mono text-neutral-500 font-normal">[BIOS-PATCHED]</span>
            </h3>
            <div className="space-y-4">
              {upgrades.map((upg) => {
                const canAfford = playerStats.credits >= upg.cost;
                const isMaxed = upg.currentLevel >= upg.maxLevel;

                return (
                  <div
                    key={upg.id}
                    className={`p-4 rounded border transition-all duration-200 flex flex-col justify-between relative ${
                      isMaxed
                        ? 'bg-indigo-950/10 border-indigo-500/30'
                        : canAfford
                        ? 'bg-black border-cyber-cyan/40 hover:border-cyber-cyan shadow-md shadow-cyber-cyan/10'
                        : 'bg-black/40 border-neutral-800 opacity-60'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-4 mb-2">
                      <div className="flex gap-2.5 items-start">
                        <div className="p-1.5 bg-black border border-cyber-cyan/20 rounded mt-0.5">
                          {getUpgradeIcon(upg.id)}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm tracking-wide text-neutral-100 font-mono uppercase">
                            {upg.name}
                          </h4>
                          <p className="text-[11px] text-neutral-400 mt-1.5 font-sans leading-relaxed">{upg.description}</p>
                        </div>
                      </div>

                      {!isMaxed && (
                        <div className="text-[11px] font-mono font-black text-cyber-orange bg-cyber-orange/10 border border-cyber-orange/30 px-2 py-0.5 rounded shrink-0">
                          {upg.cost} CR
                        </div>
                      )}
                    </div>

                    {/* Progress Dots */}
                    <div className="flex items-center gap-1.5 py-2">
                      <span className="text-[9px] text-neutral-400 font-mono tracking-wider shrink-0 mr-1.5 uppercase font-bold">
                        DOCK INSTALLED LEVEL [{upg.currentLevel}/{upg.maxLevel}]:
                      </span>
                      <div className="flex gap-1 flex-1 h-1.5">
                        {Array.from({ length: upg.maxLevel }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`flex-1 rounded-sm border ${
                              idx < upg.currentLevel
                                ? 'bg-cyber-cyan border-cyber-cyan'
                                : 'bg-black border-neutral-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {isMaxed ? (
                      <div className="flex items-center justify-center gap-1.5 bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-xs py-1.5 rounded font-mono font-black uppercase tracking-wider">
                        CHASSIS HARDWARE MAXED
                      </div>
                    ) : (
                      <button
                        id={`buy-upgrade-${upg.id}`}
                        disabled={!canAfford}
                        onClick={() => {
                          playPurchaseSound();
                          onBuyUpgrade(upg.id);
                        }}
                        className={`w-full py-2 rounded text-xs font-black tracking-widest font-mono transition-all duration-150 cursor-pointer uppercase ${
                          canAfford
                            ? 'bg-cyber-cyan hover:bg-black border border-cyber-cyan text-black hover:text-cyber-cyan active:scale-[0.98]'
                            : 'bg-black border border-neutral-800 text-neutral-600 cursor-not-allowed'
                        }`}
                      >
                        {canAfford ? 'INSTALL RETRO-FIT CHIP' : 'INSUFFICIENT BIO-CAPS'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer info/stats overview */}
        <div className="px-6 py-4.5 border-t border-cyber-cyan/30 bg-black/90 grid grid-cols-2 md:grid-cols-4 gap-4.5 text-[10px] font-mono text-neutral-400 tracking-wider">
          <div className="flex items-center gap-1.5 justify-center sm:justify-start">⚡ MAX VITAL SHIELD: <span className="text-cyber-red font-black glow-red">{playerStats.maxHealth} HP</span></div>
          <div className="flex items-center gap-1.5 justify-center sm:justify-start">🛡️ FORCE BARRIER CAP: <span className="text-cyber-cyan font-black glow-cyan">{playerStats.maxShield} SP</span></div>
          <div className="flex items-center gap-1.5 justify-center sm:justify-start">⚙️ HYDRAULIC PROPULSION: <span className="text-cyber-orange font-black glow-orange">{(playerStats.moveSpeed * 100).toFixed(0)}%</span></div>
          <div className="flex items-center gap-1.5 justify-center sm:justify-start">🔥 CORE AMPLIFIER MULTI: <span className="text-cyber-green font-black select-none">x{playerStats.damageMultiplier.toFixed(2)}</span></div>
        </div>

      </div>
    </div>
  );
};
