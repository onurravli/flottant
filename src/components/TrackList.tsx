import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, Music, Drum, Settings2, X, Copy, Trash2, GripVertical } from 'lucide-react';
import { useDAWStore } from '@/state/useDAWStore';
import { Track } from '@/types/daw';
import { getAudioEngine } from '@/audio/audioEngine';

const TrackSettingsModal: React.FC<{
  track: Track;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}> = ({ track, onClose, anchorRef }) => {
  const { updateTrack } = useDAWStore();
  const modalRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    // Calculate position based on anchor button
    if (anchorRef.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setPosition({
        top: rect.top,
        left: rect.right + 8, // 8px gap
      });
    }
  }, [anchorRef]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node) &&
        anchorRef.current && !anchorRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose, anchorRef]);

  const handleInstrumentChange = (instrument: 'synth' | 'drums') => {
    updateTrack(track.id, { instrument });
  };

  return createPortal(
    <div
      ref={modalRef}
      style={{ top: position.top, left: position.left }}
      className="fixed z-[9999] bg-neutral-900 border border-neutral-700 rounded-lg shadow-2xl p-3 w-48"
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-neutral-300 uppercase tracking-wide">Track Settings</span>
        <button onClick={onClose} className="text-neutral-500 hover:text-white transition-colors">
          <X size={14} />
        </button>
      </div>

      <div className="space-y-2">
        <span className="text-xs text-neutral-500">Instrument Type</span>

        <label className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${track.instrument === 'synth'
          ? 'bg-emerald-500/20 border border-emerald-500/50'
          : 'bg-neutral-800 border border-transparent hover:border-neutral-600'
          }`}>
          <input
            type="radio"
            name={`instrument-${track.id}`}
            value="synth"
            checked={track.instrument === 'synth'}
            onChange={() => handleInstrumentChange('synth')}
            className="sr-only"
          />
          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${track.instrument === 'synth' ? 'border-emerald-500' : 'border-neutral-500'
            }`}>
            {track.instrument === 'synth' && <div className="w-2 h-2 rounded-full bg-emerald-500" />}
          </div>
          <Music size={14} className={track.instrument === 'synth' ? 'text-emerald-400' : 'text-neutral-400'} />
          <span className={`text-sm ${track.instrument === 'synth' ? 'text-emerald-300' : 'text-neutral-400'}`}>
            Synth
          </span>
        </label>

        <label className={`flex items-center gap-2 p-2 rounded cursor-pointer transition-colors ${track.instrument === 'drums'
          ? 'bg-blue-500/20 border border-blue-500/50'
          : 'bg-neutral-800 border border-transparent hover:border-neutral-600'
          }`}>
          <input
            type="radio"
            name={`instrument-${track.id}`}
            value="drums"
            checked={track.instrument === 'drums'}
            onChange={() => handleInstrumentChange('drums')}
            className="sr-only"
          />
          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${track.instrument === 'drums' ? 'border-blue-500' : 'border-neutral-500'
            }`}>
            {track.instrument === 'drums' && <div className="w-2 h-2 rounded-full bg-blue-500" />}
          </div>
          <Drum size={14} className={track.instrument === 'drums' ? 'text-blue-400' : 'text-neutral-400'} />
          <span className={`text-sm ${track.instrument === 'drums' ? 'text-blue-300' : 'text-neutral-400'}`}>
            Drums
          </span>
        </label>
      </div>
    </div>,
    document.body
  );
};

// Context Menu Component
const TrackContextMenu: React.FC<{
  track: Track;
  position: { x: number; y: number };
  onClose: () => void;
}> = ({ track, position, onClose }) => {
  const { duplicateTrack, removeTrack } = useDAWStore();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const handleDuplicate = () => {
    duplicateTrack(track.id);
    // Sync audio engine so the new track's instrument is created
    getAudioEngine(useDAWStore.getState).syncTracks(useDAWStore.getState().tracks);
    onClose();
  };

  const handleDelete = () => {
    removeTrack(track.id);
    onClose();
  };

  return createPortal(
    <div
      ref={menuRef}
      style={{ top: position.y, left: position.x }}
      className="fixed z-[9999] bg-neutral-900 border border-neutral-700 rounded-lg shadow-2xl py-1 min-w-[160px]"
    >
      <button
        onClick={handleDuplicate}
        className="w-full px-3 py-2 text-left text-sm text-neutral-300 hover:bg-neutral-700 hover:text-white flex items-center gap-2 transition-colors"
      >
        <Copy size={14} />
        Duplicate Track
      </button>
      <div className="h-px bg-neutral-700 my-1" />
      <button
        onClick={handleDelete}
        className="w-full px-3 py-2 text-left text-sm text-red-400 hover:bg-red-500/20 hover:text-red-300 flex items-center gap-2 transition-colors"
      >
        <Trash2 size={14} />
        Delete Track
      </button>
    </div>,
    document.body
  );
};

const TrackRow: React.FC<{
  track: Track;
  index: number;
  onDragStart: (e: React.DragEvent, index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  isDragging: boolean;
  isDragOver: boolean;
}> = ({
  track, index, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver
}) => {
    const { updateTrack, commitHistory, trackHeight } = useDAWStore();
    const [showSettings, setShowSettings] = useState(false);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
    const settingsButtonRef = useRef<HTMLButtonElement>(null);

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const vol = parseFloat(e.target.value);
      updateTrack(track.id, { volume: vol });
      getAudioEngine(useDAWStore.getState).syncTracks(useDAWStore.getState().tracks);
    };

    const handlePanChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const pan = parseFloat(e.target.value);
      updateTrack(track.id, { pan });
      getAudioEngine(useDAWStore.getState).syncTracks(useDAWStore.getState().tracks);
    };

    const handleContextMenu = (e: React.MouseEvent) => {
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY });
    };

    return (
      <div
        className={`bg-neutral-800 border-b border-neutral-900 flex text-neutral-300 relative group transition-all ${isDragging ? 'opacity-40 grayscale scale-95' : 'opacity-100'
          } ${isDragOver ? 'border-t-2 border-t-emerald-500' : ''
          }`}
        style={{ height: trackHeight }}
        onContextMenu={handleContextMenu}
        onDragOver={(e) => onDragOver(e, index)}
        onDrop={(e) => onDrop(e, index)}
      >
        {/* Drag handle */}
        <div
          draggable
          onDragStart={(e) => onDragStart(e, index)}
          onDragEnd={onDragEnd}
          className="w-6 flex items-center justify-center cursor-grab active:cursor-grabbing text-neutral-600 hover:text-neutral-400 transition-colors"
        >
          <GripVertical size={16} />
        </div>

        {/* Track info */}
        <div className="w-12 flex flex-col items-center justify-center bg-neutral-800 border-r border-neutral-900">
          {track.instrument === 'drums' ? <Drum size={20} /> : <Music size={20} />}
          <div className="text-[10px] mt-2 rotate-90 text-neutral-500 font-mono tracking-widest hidden">CH1</div>
        </div>

        {/* Controls */}
        <div className="flex-1 p-2 flex flex-col justify-between bg-neutral-800/50">
          <div className="flex items-center justify-between mb-1">
            <input
              className="bg-transparent border-none text-sm font-semibold text-white focus:outline-none w-full"
              value={track.name}
              onChange={(e) => updateTrack(track.id, { name: e.target.value })}
            />
            <button
              ref={settingsButtonRef}
              onClick={() => setShowSettings(!showSettings)}
              className={`p-1 rounded transition-colors ${showSettings ? 'text-white bg-neutral-600' : 'text-neutral-500 hover:text-white'}`}
            >
              <Settings2 size={14} />
            </button>
          </div>

          {trackHeight >= 60 && (
            <div className="flex items-center gap-2 mb-2">
              <button
                className={`p-1 rounded text-xs font-bold w-6 h-6 flex items-center justify-center ${track.muted ? 'bg-blue-500 text-white' : 'bg-neutral-700 text-neutral-400'}`}
                onClick={() => {
                  commitHistory();
                  updateTrack(track.id, { muted: !track.muted });
                  getAudioEngine(useDAWStore.getState).syncTracks(useDAWStore.getState().tracks);
                }}
              >
                M
              </button>
              <button
                className={`p-1 rounded text-xs font-bold w-6 h-6 flex items-center justify-center ${track.solo ? 'bg-yellow-500 text-black' : 'bg-neutral-700 text-neutral-400'}`}
                onClick={() => {
                  commitHistory();
                  updateTrack(track.id, { solo: !track.solo });
                  getAudioEngine(useDAWStore.getState).syncTracks(useDAWStore.getState().tracks);
                }}
              >
                S
              </button>
            </div>
          )}

          {trackHeight >= 90 && (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Volume2 size={12} className="text-neutral-500" />
                <input
                  type="range"
                  min={0} max={1} step={0.01}
                  value={track.volume}
                  onMouseDown={commitHistory}
                  onChange={handleVolumeChange}
                  className="w-full h-1 bg-neutral-600 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-neutral-500 w-3">L/R</span>
                <input
                  type="range"
                  min={-1} max={1} step={0.01}
                  value={track.pan}
                  onMouseDown={commitHistory}
                  onChange={handlePanChange}
                  className="w-full h-1 bg-neutral-600 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-neutral-400 [&::-webkit-slider-thumb]:rounded-full"
                />
              </div>
            </div>
          )}
        </div>

        {/* Settings Modal */}
        {showSettings && (
          <TrackSettingsModal
            track={track}
            onClose={() => setShowSettings(false)}
            anchorRef={settingsButtonRef}
          />
        )}

        {/* Context Menu */}
        {contextMenu && (
          <TrackContextMenu
            track={track}
            position={contextMenu}
            onClose={() => setContextMenu(null)}
          />
        )}
      </div>
    );
  };

const TRACK_COLORS = [
  '#10b981', // green
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
];

export const TrackList = React.forwardRef<HTMLDivElement>((props, ref) => {
  const { tracks, addTrack, editingRegionId, reorderTracks, trackHeight } = useDAWStore();
  const isPianoRollOpen = editingRegionId !== null;
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggingIndex(index);
    setDragOverIndex(null);
    e.dataTransfer.effectAllowed = 'move';
    // Set a transparent drag image or just keep default
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggingIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggingIndex !== null && draggingIndex !== index) {
      reorderTracks(draggingIndex, index);
    }
    setDraggingIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggingIndex(null);
    setDragOverIndex(null);
  };

  const handleAddTrack = () => {
    const colorIndex = tracks.length % TRACK_COLORS.length;

    addTrack({
      name: `Synth ${tracks.filter(t => t.instrument === 'synth').length + 1}`,
      instrument: 'synth',
      volume: 0.8,
      pan: 0,
      muted: false,
      solo: false,
      color: TRACK_COLORS[colorIndex],
    });
  };

  return (
    <div className="w-64 flex-shrink-0 bg-neutral-900 border-r border-neutral-800 z-10 flex flex-col">
      <div className="h-8 bg-neutral-900 border-b border-neutral-800 flex items-center px-2 text-xs text-neutral-500 font-bold uppercase tracking-wider">
        Tracks
      </div>
      <div
        ref={ref}
        className="flex-1 overflow-y-auto custom-scrollbar"
        style={{ paddingBottom: isPianoRollOpen ? '50vh' : 0 }}
        onDragLeave={() => setDragOverIndex(null)}
      >
        {tracks.map((track, index) => (
          <TrackRow
            key={track.id}
            track={track}
            index={index}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onDragEnd={handleDragEnd}
            isDragging={draggingIndex === index}
            isDragOver={dragOverIndex === index}
          />
        ))}

        <div
          style={{ height: trackHeight }}
          className="bg-neutral-800/30 flex items-center justify-center text-neutral-600 border-b border-neutral-800 border-dashed"
        >
          <button
            className="text-sm hover:text-white transition-colors"
            onClick={handleAddTrack}
          >
            {trackHeight >= 60 ? '+ Add Track' : '+'}
          </button>
        </div>
      </div>
    </div>
  );
});

TrackList.displayName = 'TrackList';
