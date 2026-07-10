import React, { useState } from 'react';
import { GameSettings } from '../types';
import { Play, Settings, Keyboard, CircleAlert, Gamepad2 } from 'lucide-react';
import OptionsModal from './OptionsModal';
import { playMenuClickSound } from '../utils/audio';

interface MainMenuProps {
  settings: GameSettings;
  onSaveSettings: (settings: GameSettings) => void;
  onStartGame: () => void;
}

export default function MainMenu({ settings, onSaveSettings, onStartGame }: MainMenuProps) {
  const [showOptions, setShowOptions] = useState(false);

  const handlePlayClick = () => {
    playMenuClickSound(settings.soundEnabled);
    onStartGame();
  };

  const handleOptionsClick = () => {
    playMenuClickSound(settings.soundEnabled);
    setShowOptions(true);
  };

  return (
    <div className="relative w-full h-screen bg-[#050b14] text-white flex flex-col justify-between overflow-hidden select-none">
      
      {/* Visual background gradient grid */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-slate-950 to-slate-950" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30" />

      {/* Floating Retro Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full filter blur-[120px] animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-600/10 rounded-full filter blur-[120px] animate-pulse" style={{ animationDelay: '2s' }} />

      {/* Content wrapper */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-4xl mx-auto px-4 w-full">
        
        {/* Animated Game Logo */}
        <div className="w-full flex flex-col items-center mb-10 text-center">
          <div className="relative group max-w-lg mb-2">
            <div className="absolute -inset-1 bg-gradient-to-r from-amber-500 to-amber-600 rounded-2xl blur opacity-30 group-hover:opacity-45 transition duration-1000 group-hover:duration-200" />
            <img 
              src="https://res.cloudinary.com/dsucg33fv/image/upload/v1782709347/logo_i8827v.png" 
              alt="Retro Game Arena Logo" 
              className="relative w-full max-w-md h-auto transform drop-shadow-[0_10px_15px_rgba(245,158,11,0.2)] animate-float"
              referrerPolicy="no-referrer"
            />
          </div>
          
          <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full text-xs font-mono font-semibold tracking-wider text-amber-400 mt-4 uppercase">
            <Gamepad2 className="w-3.5 h-3.5 animate-bounce" />
            <span>ThreeJS Fiber 3D Billboard Engine</span>
          </div>
        </div>

        {/* Buttons Menu */}
        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md mb-12">
          <button
            onClick={handlePlayClick}
            className="flex-1 group relative h-14 bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold text-lg rounded-xl shadow-[0_4px_20px_rgba(245,158,11,0.3)] hover:shadow-[0_6px_30px_rgba(245,158,11,0.5)] transition-all duration-300 flex items-center justify-center gap-2 overflow-hidden transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <div className="absolute inset-0 w-1/2 h-full bg-white/20 transform skew-x-[-30deg] -translate-x-full group-hover:animate-shine" />
            <Play className="w-5 h-5 fill-slate-950 stroke-none" />
            <span>PLAY / เข้าสู่เกม</span>
          </button>

          <button
            onClick={handleOptionsClick}
            className="flex-1 h-14 bg-slate-900 border border-slate-700 hover:bg-slate-850 hover:border-slate-500 text-slate-200 font-bold text-lg rounded-xl shadow-lg transition-all duration-300 flex items-center justify-center gap-2 transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Settings className="w-5 h-5 text-slate-400 group-hover:rotate-45 transition-transform" />
            <span>OPTIONS / ปรับแต่ง</span>
          </button>
        </div>

        {/* Instructions / Info Panel */}
        <div className="w-full max-w-xl bg-slate-950/60 border border-slate-800 rounded-2xl p-5 backdrop-blur-md">
          <h3 className="text-sm font-semibold tracking-wider text-slate-400 uppercase flex items-center gap-2 mb-3.5 border-b border-slate-900 pb-2">
            <Keyboard className="w-4 h-4 text-amber-400" />
            <span>CONTROLS & SHORTCUTS / วิธีการเล่น</span>
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-slate-300">
                <span>เดินหน้า / ถอยหลัง / ซ้าย / ขวา</span>
                <span className="bg-slate-800 text-amber-400 px-2 py-0.5 rounded font-mono border border-slate-700 font-bold text-[10px]">
                  W, A, S, D / Arrow Keys
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>มุมกล้อง & การเคลื่อนไหว</span>
                <span className="text-slate-400 italic">กล้องจะคอยติดตามผู้เล่น</span>
              </div>
            </div>

            <div className="space-y-2.5 border-t md:border-t-0 md:border-l border-slate-900 md:pl-4">
              <div className="flex items-center justify-between text-slate-300">
                <span>ต่อย / โจมตีปล่อย Hit Box</span>
                <span className="bg-slate-800 text-amber-400 px-2 py-0.5 rounded font-mono border border-slate-700 font-bold">
                  {settings.controls.attack} Key
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>ระเบิดพลังวงแหวนสกิล</span>
                <span className="bg-slate-800 text-amber-400 px-2 py-0.5 rounded font-mono border border-slate-700 font-bold">
                  {settings.controls.skill} Key
                </span>
              </div>
            </div>
          </div>
          
          <div className="mt-4 pt-3 border-t border-slate-900 flex items-start gap-2 text-slate-500 text-[10px] leading-relaxed">
            <CircleAlert className="w-3.5 h-3.5 text-amber-500/60 shrink-0 mt-0.5" />
            <p>
              ตัวละครจะหันหน้าตามกล้อง (2D Facing Camera) ในระบบมุมมอง 8 ทิศทาง สามารถเลือกตั้งค่าปุ่มกดเพิ่มเติมได้ในเมนูออปชั่น
            </p>
          </div>
        </div>

      </div>

      {/* Footer credits */}
      <div className="relative z-10 py-5 border-t border-slate-950 bg-slate-950/20 text-center text-slate-600 text-xs font-mono">
        <span>© 2026 RETRO ARENA 3D • POWERED BY THREEJS FIBER</span>
      </div>

      {/* Options Modal */}
      {showOptions && (
        <OptionsModal
          settings={settings}
          onSave={onSaveSettings}
          onClose={() => setShowOptions(false)}
        />
      )}
    </div>
  );
}
