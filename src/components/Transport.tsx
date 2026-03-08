import React from 'react';
import { Square, Timer, Settings, SkipBack, SkipForward, Rewind, FastForward, Drum, Download, Upload, Maximize, Minimize, Undo2, Redo2, Piano, Pause, Play, Circle, Repeat, Sparkles } from 'lucide-react';
import { useDAWStore } from '@/state/useDAWStore';
import { getAudioEngine } from '@/audio/audioEngine';

export const Transport: React.FC = () => {
  const {
    isPlaying, setIsPlaying,
    isRecording, setIsRecording,
    isCountdownEnabled, setIsCountdownEnabled,
    loop, toggleLoop,
    tempo, setTempo,
    beatsPerBar, setBeatsPerBar,
    beatUnit, setBeatUnit,
    playbackTime,
    isMetronomeEnabled, toggleMetronome,
    theme, setTheme,
    undo, redo, canUndo, canRedo,
    tracks
  } = useDAWStore();
  const [showSettings, setShowSettings] = React.useState(false);
  const settingsRef = React.useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  React.useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  // Apply theme to document
  React.useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }, [theme]);

  // Auto-sync audio engine when tracks change
  React.useEffect(() => {
    const engine = getAudioEngine(useDAWStore.getState);
    engine.syncTracks(tracks);
  }, [tracks]);

  // Close settings popup on outside click
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setShowSettings(false);
      }
    };
    if (showSettings) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSettings]);

  const handlePlayPause = () => {
    const state = useDAWStore.getState();
    const engine = getAudioEngine(useDAWStore.getState);

    if (state.isRecording) {
      engine.stopRecording();
      return;
    }

    if (state.isPlaying) {
      engine.stop();
      state.setIsPlaying(false);
    } else {
      engine.play();
      state.setIsPlaying(true);
    }
  };

  const handleRecord = () => {
    const state = useDAWStore.getState();
    const engine = getAudioEngine(useDAWStore.getState);

    if (state.isRecording) {
      engine.stopRecording();
    } else {
      engine.startRecording();
    }
  };

  const handleStop = () => {
    const state = useDAWStore.getState();
    const engine = getAudioEngine(useDAWStore.getState);

    if (state.isRecording) {
      engine.stopRecording();
    } else {
      engine.stop();
      setIsPlaying(false);
      engine.seek(0);
    }
  };

  const handleJumpToStart = () => {
    const engine = getAudioEngine(useDAWStore.getState);
    engine.seek(0);
  };

  const handleJumpToEnd = () => {
    const state = useDAWStore.getState();
    const engine = getAudioEngine(useDAWStore.getState);
    const regions = state.regions;
    if (regions.length === 0) {
      engine.seek(32);
    } else {
      const end = Math.max(...regions.map(r => r.start + r.length));
      engine.seek(end);
    }
  };

  const handleRewind = () => {
    const engine = getAudioEngine(useDAWStore.getState);
    const state = useDAWStore.getState();
    const newTime = Math.max(0, state.playbackTime - state.beatsPerBar);
    engine.seek(newTime);
  };

  const handleForward = () => {
    const engine = getAudioEngine(useDAWStore.getState);
    const state = useDAWStore.getState();
    const newTime = state.playbackTime + state.beatsPerBar;
    engine.seek(newTime);
  };

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const state = useDAWStore.getState();

      if (event.code === 'Space') {
        event.preventDefault(); // Prevent page scroll
        handlePlayPause();
      } else if (event.code === 'Enter') {
        event.preventDefault();
        handleJumpToStart();
      } else if (event.code === 'Comma') { // Rewind (Logic style)
        event.preventDefault();
        handleRewind();
      } else if (event.code === 'Period') { // Forward (Logic style)
        event.preventDefault();
        handleForward();
      } else if ((event.metaKey || event.ctrlKey) && event.code === 'KeyZ') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((event.metaKey || event.ctrlKey) && event.code === 'KeyY') {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [beatsPerBar, undo, redo]); // Depend on beatsPerBar for rewind/forward logic

  React.useEffect(() => {
    let animationFrameId: number;

    const animate = () => {
      if (useDAWStore.getState().isPlaying) {
        const engine = getAudioEngine(useDAWStore.getState);
        useDAWStore.getState().setPlaybackTime(engine.getCurrentBeat());
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    if (isPlaying) {
      animationFrameId = requestAnimationFrame(animate);
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [isPlaying]);

  const handleMetronomeToggle = () => {
    const engine = getAudioEngine(useDAWStore.getState);

    if (isMetronomeEnabled) {
      engine.stopMetronome();
    } else {
      engine.startMetronome();
    }
    toggleMetronome();
  };

  const handleCountdownToggle = () => {
    setIsCountdownEnabled(!isCountdownEnabled);
  };

  const handleExport = () => {
    const state = useDAWStore.getState();
    const data = {
      tracks: state.tracks,
      regions: state.regions,
      tempo: state.tempo,
      beatsPerBar: state.beatsPerBar,
      beatUnit: state.beatUnit,
      theme: state.theme,
      pixelsPerBeat: state.pixelsPerBeat,
      pianoRollPixelsPerBeat: state.pianoRollPixelsPerBeat,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flottant-project-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content);
        useDAWStore.getState().importProject(data);

        // Sync audio engine to reflect new tracks
        const newState = useDAWStore.getState();
        const engine = getAudioEngine(useDAWStore.getState);
        engine.syncTracks(newState.tracks);

      } catch (err) {
        console.error('Failed to import project:', err);
        alert('Failed to import project. Please check the file format.');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  // Format time using beatsPerBar (Bars:Beats)
  const bar = Math.floor(playbackTime / beatsPerBar) + 1;
  const beat = Math.floor(playbackTime % beatsPerBar) + 1;

  return (
    <div className="h-24 bg-neutral-900 border-b border-neutral-800 flex items-center px-4 gap-4">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImport}
        accept=".json"
        className="hidden"
      />
      <div className="flex-1 flex items-center justify-end gap-1">
        <div className="flex items-center gap-1 bg-neutral-800/50 rounded-lg p-1">
          <button
            className={`p-1.5 rounded transition-colors ${canUndo ? 'text-neutral-200 hover:bg-neutral-700' : 'text-neutral-600 cursor-not-allowed'}`}
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Cmd+Z)"
          >
            <Undo2 size={18} />
          </button>
          <button
            className={`p-1.5 rounded transition-colors ${canRedo ? 'text-neutral-200 hover:bg-neutral-700' : 'text-neutral-600 cursor-not-allowed'}`}
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Cmd+Shift+Z)"
          >
            <Redo2 size={18} />
          </button>
        </div>
        <div className="w-px h-6 bg-neutral-800 mx-2"></div>
        <div className="flex items-center gap-1 bg-neutral-800/50 rounded-lg p-1">
          <button
            className="p-1.5 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200"
            onClick={handleJumpToStart}
            title="Jump to Start (Enter)"
          >
            <SkipBack size={18} fill="currentColor" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200"
            onClick={handleRewind}
            title="Rewind (,)"
          >
            <Rewind size={18} fill="currentColor" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200"
            onClick={handleForward}
            title="Forward (.)"
          >
            <FastForward size={18} fill="currentColor" />
          </button>
          <button
            className="p-1.5 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200"
            onClick={handleJumpToEnd}
            title="Jump to End"
          >
            <SkipForward size={18} fill="currentColor" />
          </button>
          <button
            className="p-2 rounded hover:bg-neutral-700 text-neutral-200"
            onClick={handleStop}
            title="Stop"
          >
            <Square size={18} fill="currentColor" />
          </button>
          <button
            className="p-2 rounded hover:bg-neutral-700 text-green-500"
            onClick={handlePlayPause}
            title="Play/Pause (Space)"
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
          </button>
          <button
            className={`p-2 rounded hover:bg-neutral-700 ${isRecording ? 'text-red-500 animate-pulse' : 'text-red-600'}`}
            onClick={handleRecord}
            title="Record (R)"
          >
            <Circle size={18} fill="currentColor" />
          </button>
          <button
            className={`p-2 rounded hover:bg-neutral-700 ${loop ? 'text-amber-500' : 'text-neutral-400'}`}
            onClick={toggleLoop}
            title="Toggle Loop"
          >
            <Repeat size={18} fill='currentColor' />
          </button>
        </div>
      </div>
      <div className="w-px h-6 bg-neutral-800 mx-2"></div>
      <div className="flex items-center gap-1 bg-neutral-800/50 p-1 rounded-lg text-neutral-300 font-mono text-sm flex-shrink-0">
        <div className="flex items-center gap-6 px-4 py-1 rounded hover:bg-neutral-700/30 transition-colors cursor-default">
          <div className="flex flex-col items-center leading-none">
            <span className="text-xl text-white font-bold Transport_bar_text">{bar}</span>
            <span className="text-[10px] text-neutral-500 Transport_bar_label">BAR</span>
          </div>
          <div className="flex flex-col items-center leading-none">
            <span className="text-xl text-white font-bold Transport_bar_text">{beat}</span>
            <span className="text-[10px] text-neutral-500 Transport_bar_label">BEAT</span>
          </div>
        </div>
        <div className="w-px h-6 bg-neutral-700/50" />
        <div className="flex items-center gap-1 leading-none px-4 py-1 rounded hover:bg-neutral-700/30 transition-colors">
          <div className="flex flex-col items-center">
            <input
              type="number"
              min="1"
              max="16"
              value={beatsPerBar}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val) && val >= 1 && val <= 16) {
                  setBeatsPerBar(val);
                }
              }}
              className="w-8 bg-transparent text-xl text-white font-bold text-center focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none Transport_bar_text cursor-pointer"
            />
          </div>
          <span className="text-xl text-neutral-500 font-bold Transport_bar_text">/</span>
          <div className="flex flex-col items-center">
            <select
              value={beatUnit}
              onChange={(e) => setBeatUnit(parseInt(e.target.value, 10))}
              className="bg-transparent text-xl text-white font-bold text-center focus:outline-none cursor-pointer appearance-none Transport_bar_text"
            >
              <option value={2} className="bg-neutral-800">2</option>
              <option value={4} className="bg-neutral-800">4</option>
              <option value={8} className="bg-neutral-800">8</option>
              <option value={16} className="bg-neutral-800">16</option>
            </select>
          </div>
          <span className="text-[10px] text-neutral-500 ml-1 Transport_bar_label">TIME</span>
        </div>

        <div className="w-px h-6 bg-neutral-700/50" />

        {/* Tempo */}
        <div className="flex flex-col items-center leading-none px-4 py-1 rounded hover:bg-neutral-700/30 transition-colors">
          <input
            type="number"
            min="20"
            max="999"
            value={tempo}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val)) {
                const engine = getAudioEngine(useDAWStore.getState);
                engine.refreshTimeAnchors();
                setTempo(val);
              }
            }}
            className="w-12 bg-transparent text-xl text-white font-bold text-center focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none Transport_bar_text cursor-pointer"
          />
          <span className="text-[10px] text-neutral-500 Transport_bar_label">TEMPO</span>
        </div>
      </div>
      <div className="w-px h-6 bg-neutral-800 mx-2"></div>


      <div className="flex-1 flex items-center justify-start gap-1">
        <div className="flex items-center gap-1 bg-neutral-800/50 rounded-lg p-1">
          <button
            className={`p-2 rounded hover:bg-neutral-700 ${isMetronomeEnabled ? 'text-cyan-500' : 'text-neutral-400'}`}
            onClick={handleMetronomeToggle}
            title="Toggle Metronome"
          >
            <Drum size={18} />
          </button>
          <button
            className={`p-2 rounded hover:bg-neutral-700 ${isCountdownEnabled ? 'text-orange-500' : 'text-neutral-400'}`}
            onClick={handleCountdownToggle}
            title="Toggle Record Countdown"
          >
            <Timer size={18} />
          </button>
        </div>
        <div className="w-px h-6 bg-neutral-800 mx-2"></div>
        <div className="relative flex items-center gap-1 bg-neutral-800/50 rounded-lg p-1" ref={settingsRef}>
          <button
            className={`p-2 rounded text-neutral-400 hover:bg-neutral-700`}
            onClick={handleExport}
            title="Export Project"
          >
            <Download size={18} />
          </button>
          <button
            className={`p-2 rounded text-neutral-400 hover:bg-neutral-700`}
            onClick={() => fileInputRef.current?.click()}
            title="Import Project"
          >
            <Upload size={18} />
          </button>
          <button
            className={`p-2 rounded hover:bg-neutral-700 ${showSettings ? 'text-violet-500' : 'text-neutral-400'}`}
            onClick={() => setShowSettings(!showSettings)}
            title="Settings"
          >
            <Settings size={18} />
          </button>
          <button
            className="p-2 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 transition-colors"
            onClick={toggleFullScreen}
            title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
          >
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
          <button
            className="p-2 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 transition-colors"
            title="Toggle Piano Roll"
          >
            <Piano size={18} />
          </button>
          <button
            className="p-2 rounded hover:bg-neutral-700 text-neutral-400 hover:text-neutral-200 transition-colors"
            title="Toggle Piano Roll"
          >
            <Sparkles size={18} />
          </button>
          {showSettings && (
            <div className="absolute top-full left-0 mt-2 w-48 bg-neutral-800 border border-neutral-700 rounded-lg shadow-xl z-[51] py-2">
              <div className="px-3 py-2 text-xs text-neutral-500 uppercase tracking-wider">Theme</div>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-700 flex items-center justify-between ${theme === 'dark' ? 'text-green-400' : 'text-neutral-300'}`}
                onClick={() => { setTheme('dark'); setShowSettings(false); }}
              >
                <span>Dark</span>
                {theme === 'dark' && <span>✓</span>}
              </button>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-700 flex items-center justify-between ${theme === 'midnight' ? 'text-violet-400' : 'text-neutral-300'}`}
                onClick={() => { setTheme('midnight'); setShowSettings(false); }}
              >
                <span>Midnight</span>
                {theme === 'midnight' && <span>✓</span>}
              </button>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-700 flex items-center justify-between ${theme === 'sunshine' ? 'text-amber-400' : 'text-neutral-300'}`}
                onClick={() => { setTheme('sunshine'); setShowSettings(false); }}
              >
                <span>Sunshine</span>
                {theme === 'sunshine' && <span>✓</span>}
              </button>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-700 flex items-center justify-between ${theme === 'random-access-memories' ? 'text-amber-400' : 'text-neutral-300'}`}
                onClick={() => { setTheme('random-access-memories'); setShowSettings(false); }}
              >
                <span>RAM</span>
                {theme === 'random-access-memories' && <span>✓</span>}
              </button>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-700 flex items-center justify-between ${theme === 'currents' ? 'text-pink-400' : 'text-neutral-300'}`}
                onClick={() => { setTheme('currents'); setShowSettings(false); }}
              >
                <span>Currents</span>
                {theme === 'currents' && <span>✓</span>}
              </button>
              <button
                className={`w-full px-3 py-2 text-left text-sm hover:bg-neutral-700 flex items-center justify-between ${theme === 'demon-days' ? 'text-red-500' : 'text-neutral-300'}`}
                onClick={() => { setTheme('demon-days'); setShowSettings(false); }}
              >
                <span>Demon Days</span>
                {theme === 'demon-days' && <span>✓</span>}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
