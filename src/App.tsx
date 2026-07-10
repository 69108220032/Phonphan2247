import React, { useState } from 'react';
import MainMenu from './components/MainMenu';
import GameCanvas from './components/GameCanvas';
import { GameSettings } from './types';
import { playMenuClickSound } from './utils/audio';

export default function App() {
  const [gameState, setGameState] = useState<'menu' | 'game'>('menu');
  
  // Default Settings configuration
  const [settings, setSettings] = useState<GameSettings>({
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
    speed: 0.16
  });

  const handleSaveSettings = (newSettings: GameSettings) => {
    setSettings(newSettings);
  };

  const handleStartGame = () => {
    setGameState('game');
  };

  const handleBackToMenu = () => {
    setGameState('menu');
  };

  const handleToggleSound = () => {
    const newVal = !settings.soundEnabled;
    setSettings(prev => ({
      ...prev,
      soundEnabled: newVal
    }));
    playMenuClickSound(newVal);
  };

  return (
    <div className="w-full h-screen bg-[#020617] text-white">
      {gameState === 'menu' ? (
        <MainMenu
          settings={settings}
          onSaveSettings={handleSaveSettings}
          onStartGame={handleStartGame}
        />
      ) : (
        <GameCanvas
          settings={settings}
          onBackToMenu={handleBackToMenu}
          onToggleSound={handleToggleSound}
        />
      )}
    </div>
  );
}
