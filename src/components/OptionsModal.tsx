import React, { useState, useEffect } from 'react';
import { GameSettings, PlayerControls } from '../types';
import { Volume2, VolumeX, RotateCcw, Keyboard, Sliders, Play, X, Eye } from 'lucide-react';
import { playMenuClickSound } from '../utils/audio';

interface OptionsModalProps {
  settings: GameSettings;
  onSave: (settings: GameSettings) => void;
  onClose: () => void;
}

export default function OptionsModal({ settings, onSave, onClose }: OptionsModalProps) {
  const [localSettings, setLocalSettings] = useState<GameSettings>({ ...settings });
  const [bindingKey, setBindingKey] = useState<keyof PlayerControls | null>(null);

  useEffect(() => {
    // Listen for keys when binding
    if (!bindingKey) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      const pressedKey = e.key.toUpperCase();
      
      setLocalSettings(prev => ({
        ...prev,
        controls: {
          ...prev.controls,
          [bindingKey]: pressedKey === ' ' ? 'SPACE' : pressedKey
        }
      }));
      
      playMenuClickSound(localSettings.soundEnabled);
      setBindingKey(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bindingKey, localSettings.soundEnabled]);

  const handleReset = () => {
    playMenuClickSound(localSettings.soundEnabled);
    setLocalSettings({
      controls: {
        up: 'W',
        down: 'S',
        left: 'A',
        right: 'D',
        attack: 'P',
        skill: 'O'
      },
      soundEnabled: true,
      cameraZoom: 12,
      cameraAngle: 45,
      speed: 0.15
    });
  };

  const handleSave = () => {
    playMenuClickSound(localSettings.soundEnabled);
    onSave(localSettings);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
      <div className="relative w-full max-w-2xl bg-slate-900/90 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
          <div className="flex items-center gap-3">
            <Sliders className="w-6 h-6 text-amber-400" />
            <h2 className="text-2xl font-bold text-white tracking-tight">OPTIONS / ปรับแต่งระบบ</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-8 flex-1">
          
          {/* General Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <span>🎛️ General Settings / ตั้งค่าทั่วไป</span>
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Sound Toggle */}
              <button
                onClick={() => {
                  const newVal = !localSettings.soundEnabled;
                  setLocalSettings(p => ({ ...p, soundEnabled: newVal }));
                  playMenuClickSound(newVal);
                }}
                className={`flex items-center justify-between p-4 rounded-xl border transition-all ${
                  localSettings.soundEnabled 
                    ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-300 hover:bg-emerald-950/40' 
                    : 'bg-slate-850 border-slate-700 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <span className="font-medium text-sm">Sound Synthesizer (เอฟเฟกต์เสียงย้อนยุค)</span>
                {localSettings.soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>

              {/* Movement Speed */}
              <div className="p-4 bg-slate-950/30 border border-slate-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-300">Player Speed (ความเร็วผู้เล่น):</span>
                  <span className="text-amber-400 font-mono">{(localSettings.speed * 100).toFixed(0)}%</span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.3"
                  step="0.02"
                  value={localSettings.speed}
                  onChange={(e) => setLocalSettings(p => ({ ...p, speed: parseFloat(e.target.value) }))}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Camera Settings */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Eye className="w-4 h-4" />
              <span>🎥 Camera Adjustment / ปรับกล้อง</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Camera Zoom */}
              <div className="p-4 bg-slate-950/30 border border-slate-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-300">Camera Distance (ระยะกล้อง):</span>
                  <span className="text-amber-400 font-mono">{localSettings.cameraZoom}m</span>
                </div>
                <input
                  type="range"
                  min="6"
                  max="22"
                  step="1"
                  value={localSettings.cameraZoom}
                  onChange={(e) => setLocalSettings(p => ({ ...p, cameraZoom: parseInt(e.target.value) }))}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              {/* Camera Angle */}
              <div className="p-4 bg-slate-950/30 border border-slate-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-300">Camera Pitch (มุมกล้องก้ม-เงย):</span>
                  <span className="text-amber-400 font-mono">{localSettings.cameraAngle}°</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="70"
                  step="5"
                  value={localSettings.cameraAngle}
                  onChange={(e) => setLocalSettings(p => ({ ...p, cameraAngle: parseInt(e.target.value) }))}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Controls Settings */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                <Keyboard className="w-4 h-4" />
                <span>⌨️ Custom Keybindings / เปลี่ยนปุ่มควบคุม</span>
              </h3>
              <span className="text-xs text-slate-500">(คลิกเพื่อปุ่มที่ต้องการเปลี่ยนใหม่)</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {(Object.keys(localSettings.controls) as Array<keyof PlayerControls>).map((controlKey) => {
                const isBinding = bindingKey === controlKey;
                const ThaiLabels: Record<string, string> = {
                  up: 'เดินขึ้น (Up)',
                  down: 'เดินลง (Down)',
                  left: 'เดินซ้าย (Left)',
                  right: 'เดินขวา (Right)',
                  attack: 'โจมตี / ต่อย (P)',
                  skill: 'ระเบิดพลัง / สกิล (O)'
                };

                return (
                  <div key={controlKey} className="flex flex-col gap-1 p-3 bg-slate-950/40 border border-slate-800 rounded-xl">
                    <span className="text-xs text-slate-400 font-medium">{ThaiLabels[controlKey]}</span>
                    <button
                      onClick={() => {
                        playMenuClickSound(localSettings.soundEnabled);
                        setBindingKey(controlKey);
                      }}
                      className={`h-11 rounded-lg text-sm font-mono font-bold border transition-all duration-200 ${
                        isBinding
                          ? 'bg-amber-500 border-amber-400 text-slate-950 animate-pulse'
                          : 'bg-slate-800 border-slate-750 text-slate-200 hover:bg-slate-750 hover:border-slate-600'
                      }`}
                    >
                      {isBinding ? 'PRESS ANY KEY' : localSettings.controls[controlKey]}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-800 bg-slate-950/70 flex gap-3 justify-end">
          <button
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 font-semibold text-sm transition-all flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Defaults</span>
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Save & Apply</span>
          </button>
        </div>

      </div>
    </div>
  );
}
