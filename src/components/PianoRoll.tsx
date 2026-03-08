import React, { useRef, useState, useEffect } from 'react';
import { useDAWStore } from '@/state/useDAWStore';
import { getAudioEngine } from '@/audio/audioEngine';
import { X } from 'lucide-react';

import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';

export const PianoRoll: React.FC = () => {
  const {
    editingRegionId, setEditingRegionId, regions, updateRegion, beatsPerBar,
    pianoRollPixelsPerBeat: pixelsPerBeat,
    setPianoRollPixelsPerBeat: setPixelsPerBeat,
    commitHistory
  } = useDAWStore();
  const region = regions.find(r => r.id === editingRegionId);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const keysContentRef = useRef<HTMLDivElement>(null);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = -e.deltaY;
      const zoomFactor = 1.1;
      const newPixelsPerBeat = delta > 0
        ? Math.min(pixelsPerBeat * zoomFactor, 800)
        : Math.max(pixelsPerBeat / zoomFactor, 20);

      if (newPixelsPerBeat !== pixelsPerBeat && scrollContainerRef.current) {
        const rect = scrollContainerRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const scrollLeft = scrollContainerRef.current.scrollLeft;
        const timeAtMouse = (mouseX + scrollLeft) / pixelsPerBeat;

        setPixelsPerBeat(newPixelsPerBeat);

        // Adjust scroll to keep mouse position fixed in time
        const newScrollLeft = timeAtMouse * newPixelsPerBeat - mouseX;
        requestAnimationFrame(() => {
          if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollLeft = newScrollLeft;
          }
        });
      }
    }
  };

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const nativeWheelHandler = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };

    container.addEventListener('wheel', nativeWheelHandler, { passive: false });
    return () => container.removeEventListener('wheel', nativeWheelHandler);
  }, [editingRegionId]); // Re-attach when region changes (component might re-mount)

  // Dragging State
  const [dragState, setDragState] = useState<{
    type: 'move' | 'resize' | 'playhead',
    initialMouseX: number,
    initialMouseY: number,
    initialNotesState: Record<number, { start: number, pitch: number, duration: number }>,
    initialStart?: number
  } | null>(null);

  // Selection State
  const [selectedNoteIndices, setSelectedNoteIndices] = useState<Set<number>>(new Set());
  const [selectionBox, setSelectionBox] = useState<{ startX: number, startY: number, currentX: number, currentY: number } | null>(null);

  // Delete Selection Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNoteIndices.size > 0 && region) {
          commitHistory();
          const newNotes = region.notes.filter((_, i) => !selectedNoteIndices.has(i));
          updateRegion(region.id, { notes: newNotes });
          setSelectedNoteIndices(new Set());
        }
      }

      // Select All (Ctrl/Cmd + A)
      if ((e.metaKey || e.ctrlKey) && e.key === 'a') {
        e.preventDefault();
        if (region) {
          const allIndices = new Set(region.notes.map((_, i) => i));
          setSelectedNoteIndices(allIndices);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNoteIndices, region, updateRegion]);

  if (!editingRegionId || !region) return null;

  const keyHeight = 24; // Height of one semitone key


  // Range of keys to display
  // Let's do C1 (24) to C7 (96) -> 72 keys
  const minPitch = 24;
  const maxPitch = 96;
  const totalKeys = maxPitch - minPitch + 1;
  const keys = Array.from({ length: totalKeys }).map((_, i) => maxPitch - i); // Descending order (high pitch top)

  const isBlackKey = (pitch: number) => {
    const n = pitch % 12;
    return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
  };

  const getNoteName = (pitch: number) => {
    const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const octave = Math.floor(pitch / 12) - 1;
    return `${notes[pitch % 12]}${octave}`;
  };

  const audioEngine = getAudioEngine(useDAWStore.getState);

  const handlePianoKeyClick = (pitch: number) => {
    audioEngine.previewNote(region.trackId, pitch, 0.5, 0.8);
  };

  const handleDuplicateNote = (index: number) => {
    // If duplicating a selected note, duplicate ALL selected notes
    const indicesToDuplicate = selectedNoteIndices.has(index)
      ? Array.from(selectedNoteIndices)
      : [index];

    commitHistory();
    const newNotes = [...region.notes];
    let maxEnd = region.length;

    indicesToDuplicate.forEach(idx => {
      const noteToCopy = region.notes[idx];
      if (!noteToCopy) return;
      const newNote = { ...noteToCopy, start: noteToCopy.start + noteToCopy.duration };
      newNotes.push(newNote);
      maxEnd = Math.max(maxEnd, newNote.start + newNote.duration);
    });

    updateRegion(region.id, { notes: newNotes, length: maxEnd });
  };

  const handleDeleteNote = (index: number) => {
    // If deleting a selected note, delete ALL selected notes
    if (selectedNoteIndices.has(index)) {
      commitHistory();
      const newNotes = region.notes.filter((_, i) => !selectedNoteIndices.has(i));
      updateRegion(region.id, { notes: newNotes });
      setSelectedNoteIndices(new Set());
    } else {
      commitHistory();
      const newNotes = region.notes.filter((_, i) => i !== index);
      updateRegion(region.id, { notes: newNotes });
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (keysContentRef.current) {
      keysContentRef.current.style.transform = `translateY(-${e.currentTarget.scrollTop}px)`;
    }
  };

  const handleNoteMouseDown = (e: React.MouseEvent, noteIndex: number) => {
    e.stopPropagation();

    // Preview Note
    const note = region.notes[noteIndex];
    if (note) {
      audioEngine.previewNote(region.trackId, note.pitch, 0.5, note.velocity);
    }

    // Duplicate with Command (Meta) or Alt
    if (e.metaKey || e.altKey) {
      commitHistory();
      const newNotes = [...region.notes];
      const newSelection = new Set<number>();
      const initialNotesState: Record<number, { start: number, pitch: number, duration: number }> = {};
      let maxEnd = region.length;

      // Determine what to duplicate
      // If clicked note is selected, duplicate entire selection.
      // If clicked note is NOT selected, duplicate only the clicked note.
      const indicesToClone = selectedNoteIndices.has(noteIndex)
        ? Array.from(selectedNoteIndices)
        : [noteIndex];

      indicesToClone.forEach(idx => {
        const note = region.notes[idx];
        if (!note) return;

        const newNote = { ...note };
        const newIndex = newNotes.length; // Appending
        newNotes.push(newNote);
        newSelection.add(newIndex);

        initialNotesState[newIndex] = { ...newNote };
        maxEnd = Math.max(maxEnd, newNote.start + newNote.duration);
      });

      // Update State
      updateRegion(region.id, { notes: newNotes, length: maxEnd });
      setSelectedNoteIndices(newSelection);

      // Initialize Drag for NEW keys
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const isResize = e.clientX > rect.right - 10;

      setDragState({
        type: isResize ? 'resize' : 'move',
        initialMouseX: e.clientX,
        initialMouseY: e.clientY,
        initialNotesState
      });
      return;
    }

    // Update Selection
    const newSelection = new Set(selectedNoteIndices);
    if (e.shiftKey) {
      if (newSelection.has(noteIndex)) {
        newSelection.delete(noteIndex);
      } else {
        newSelection.add(noteIndex);
      }
      setSelectedNoteIndices(newSelection);
    } else {
      if (!newSelection.has(noteIndex)) {
        newSelection.clear();
        newSelection.add(noteIndex);
        setSelectedNoteIndices(newSelection);
      }
      // If already selected, do nothing (allow dragging the group)
    }

    // Prepare Drag State for ALL selected notes
    // We must use the selection state we JUST computed.
    // However currently we set state async. So we use 'newSelection'.
    const initialNotesState: Record<number, { start: number, pitch: number, duration: number }> = {};
    newSelection.forEach(idx => {
      const n = region.notes[idx];
      if (n) initialNotesState[idx] = { ...n };
    });

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const isResize = e.clientX > rect.right - 10; // Right 10px for resize

    commitHistory();
    setDragState({
      type: isResize ? 'resize' : 'move',
      initialMouseX: e.clientX,
      initialMouseY: e.clientY,
      initialNotesState
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    // Box Selection Logic
    if (selectionBox) {
      const rect = scrollContainerRef.current?.getBoundingClientRect();
      if (rect) {
        const x = e.clientX - rect.left + (scrollContainerRef.current?.scrollLeft || 0);
        const y = e.clientY - rect.top + (scrollContainerRef.current?.scrollTop || 0);

        setSelectionBox({
          ...selectionBox,
          currentX: x,
          currentY: y
        });
      }
      return;
    }

    // Drag Logic
    if (!dragState || !region) return;

    const deltaX = e.clientX - dragState.initialMouseX;
    const deltaBeats = deltaX / pixelsPerBeat;

    if (dragState.type === 'playhead') {
      const newBeat = Math.max(0, (dragState.initialStart || 0) + deltaBeats);
      const engine = getAudioEngine(useDAWStore.getState);
      engine.seek(region.start + newBeat);
      return;
    }

    const deltaY = e.clientY - dragState.initialMouseY;
    const deltaPitch = -Math.round(deltaY / keyHeight);

    const newNotes = [...region.notes];
    let maxEnd = region.length;
    let changed = false;

    Object.entries(dragState.initialNotesState).forEach(([idxStr, initialNote]) => {
      const idx = parseInt(idxStr);
      if (idx < 0 || idx >= newNotes.length) return;

      const note = { ...newNotes[idx] };
      changed = true;

      if (dragState.type === 'move') {
        const newStart = Math.max(0, Math.round((initialNote.start + deltaBeats) * 4) / 4);
        const newPitch = Math.min(maxPitch, Math.max(minPitch, initialNote.pitch + deltaPitch));
        note.start = newStart;
        note.pitch = newPitch;
      } else if (dragState.type === 'resize') {
        const newDuration = Math.max(0.25, Math.round((initialNote.duration + deltaBeats) * 4) / 4);
        note.duration = newDuration;
      }

      newNotes[idx] = note;
      maxEnd = Math.max(maxEnd, note.start + note.duration);
    });

    if (changed) {
      updateRegion(region.id, { notes: newNotes, length: maxEnd });
    }
  };

  const handleMouseUp = () => {
    if (selectionBox) {
      // Finalize selection
      const startX = Math.min(selectionBox.startX, selectionBox.currentX);
      const endX = Math.max(selectionBox.startX, selectionBox.currentX);
      const startY = Math.min(selectionBox.startY, selectionBox.currentY);
      const endY = Math.max(selectionBox.startY, selectionBox.currentY);

      const startBeat = startX / pixelsPerBeat;
      const endBeat = endX / pixelsPerBeat;

      const topKeyIndex = Math.floor(startY / keyHeight);
      const bottomKeyIndex = Math.floor(endY / keyHeight);

      const topPitch = maxPitch - topKeyIndex;
      const bottomPitch = maxPitch - bottomKeyIndex;

      const newSelection = new Set<number>();

      region.notes.forEach((note, idx) => {
        const noteStart = note.start;
        const noteEnd = note.start + note.duration;

        // Horizontal overlap
        const hOverlap = noteStart < endBeat && noteEnd > startBeat;

        // Vertical overlap
        const vOverlap = note.pitch <= topPitch && note.pitch >= bottomPitch;

        if (hOverlap && vOverlap) {
          newSelection.add(idx);
        }
      });

      setSelectedNoteIndices(prev => {
        const next = new Set(prev);
        newSelection.forEach(id => next.add(id));
        return next;
      });

      setSelectionBox(null);
    }
    setDragState(null);
  };

  const handleGridMouseDown = (e: React.MouseEvent) => {
    // Only allow Left Click (button 0)
    if (e.button !== 0) return;

    if (dragState) return;

    const rect = scrollContainerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left + (scrollContainerRef.current?.scrollLeft || 0);
    const y = e.clientY - rect.top + (scrollContainerRef.current?.scrollTop || 0);

    // Calculate start position for selection box
    // If Shift is NOT held, clear current selection
    if (!e.shiftKey) {
      setSelectedNoteIndices(new Set());
    }

    // If Alt/Option key is pressed, allow dragging playhead
    if (e.altKey) {
      const relativeX = x / pixelsPerBeat;
      const engine = getAudioEngine(useDAWStore.getState);
      engine.seek(region.start + relativeX);

      setDragState({
        type: 'playhead',
        initialMouseX: e.clientX,
        initialMouseY: e.clientY,
        initialNotesState: {},
        initialStart: relativeX
      });
      return;
    }

    setSelectionBox({
      startX: x,
      startY: y,
      currentX: x,
      currentY: y
    });
  };

  const handleGridDoubleClick = (e: React.MouseEvent) => {
    if (!region) return;

    const rect = scrollContainerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left + (scrollContainerRef.current?.scrollLeft || 0);
    const y = e.clientY - rect.top + (scrollContainerRef.current?.scrollTop || 0);

    const beat = Math.floor((x / pixelsPerBeat) * 4) / 4;
    const pitchIndex = Math.floor(y / keyHeight);
    const pitch = maxPitch - pitchIndex;

    if (pitch < minPitch || pitch > maxPitch) return;

    const newNote = {
      pitch,
      start: beat,
      duration: 1,
      velocity: 0.8
    };

    const newNotes = [...region.notes, newNote];
    const noteEnd = newNote.start + newNote.duration;
    const newLength = Math.max(region.length, noteEnd);

    commitHistory();
    updateRegion(region.id, { notes: newNotes, length: newLength });
    audioEngine.previewNote(region.trackId, pitch, 1, 0.8);
  };

  return (
    <>
      <style>{`
      @keyframes slideUp {
        from { transform: translateY(100%); }
        to { transform: translateY(0); }
      }
      .animate-slide-up {
        animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    `}</style>
      <div className="fixed bottom-0 left-0 right-0 h-[50vh] border-t border-neutral-700 shadow-2xl z-50 flex flex-col animate-slide-up" style={{ background: 'var(--piano-bg)' }}>
        <div className="h-10 border-b border-neutral-700 flex items-center justify-between px-4" style={{ background: 'var(--piano-header-bg)' }}>
          <div className="flex items-center gap-4">
            <span className="font-bold text-sm text-neutral-300">Piano Roll</span>
            <span className="text-xs text-neutral-500 font-mono">{region.id}</span>
          </div>
          <button
            onClick={() => setEditingRegionId(null)}
            className="p-1 hover:bg-neutral-700 rounded text-neutral-400 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Editor Body */}
        <div className="flex-1 flex overflow-hidden">
          {/* Keys (Left Sidebar) */}
          <div className="w-24 border-r border-neutral-800 overflow-hidden flex flex-col relative shadow-[2px_0_10px_rgba(0,0,0,0.2)]" style={{ background: 'var(--piano-keys-bg)' }}>
            <div
              ref={keysContentRef}
              className="absolute top-0 left-0 right-0"
            >
              {keys.map((pitch) => (
                <div
                  key={pitch}
                  className={`
                            items-center justify-end flex pr-2 border-b border-neutral-800 text-[10px] select-none
                            ${isBlackKey(pitch)
                      ? 'key-black'
                      : 'key-white'
                    }
                        `}
                  style={{ height: keyHeight }}
                  onMouseDown={() => handlePianoKeyClick(pitch)}
                >
                  {!isBlackKey(pitch) && <span>{getNoteName(pitch)}</span>}
                </div>
              ))}
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            className="flex-1 overflow-auto relative cursor-crosshair select-none"
            style={{ background: 'var(--piano-grid-bg)' }}
            onScroll={handleScroll}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onMouseDown={handleGridMouseDown}
            onDoubleClick={handleGridDoubleClick}
            onWheel={handleWheel}
          >
            <div className="relative min-w-[2000px]" style={{ height: totalKeys * keyHeight }}>

              {/* Grid Lines (Rows) */}
              {keys.map((pitch, i) => (
                <div
                  key={pitch}
                  className={`absolute left-0 right-0 border-b border-neutral-800/50 pointer-events-none ${isBlackKey(pitch) ? 'bg-black/10' : ''}`}
                  style={{
                    top: i * keyHeight,
                    height: keyHeight
                  }}
                ></div>
              ))}

              {/* Vertical Beat Lines */}
              {Array.from({ length: 100 }).map((_, i) => (
                <div
                  key={i}
                  className={`absolute top-0 bottom-0 border-r pointer-events-none ${i % beatsPerBar === 0 ? 'border-neutral-600' : 'border-neutral-800'}`}
                  style={{ left: i * pixelsPerBeat }}
                ></div>
              ))}

              {/* Notes */}
              {region.notes.map((note, idx) => {
                const top = (maxPitch - note.pitch) * keyHeight;
                const left = note.start * pixelsPerBeat;
                const width = note.duration * pixelsPerBeat;
                const isSelected = selectedNoteIndices.has(idx);

                return (
                  <ContextMenu key={idx}>
                    <ContextMenuTrigger asChild>
                      <div
                        className={`absolute rounded-sm border shadow-sm group cursor-move 
                                        ${isSelected ? 'border-white ring-1 ring-white z-20' : 'border-black/30 z-10'}
                                    `}
                        style={{
                          top: `${top + 1}px`, // +1 for border
                          height: `${keyHeight - 2}px`,
                          left: `${left}px`,
                          width: `${width}px`,
                          backgroundColor: isSelected ? 'var(--accent)' : 'var(--region-color)',
                        }}
                        onMouseDown={(e) => handleNoteMouseDown(e, idx)}
                      >
                        {/* Resize Handle */}
                        {/* Only show resize handle if width is enough, or just always show but transparent invisible area */}
                        <div className="absolute top-0 bottom-0 right-0 w-2 cursor-e-resize hover:bg-white/20"></div>

                        {/* Note Label (optional) */}
                        {width > 30 && <span className="text-[10px] text-black/50 font-bold p-1 select-none pointer-events-none block truncate">
                          {getNoteName(note.pitch)}
                        </span>}
                      </div>
                    </ContextMenuTrigger>
                    <ContextMenuContent
                      onMouseDown={(e) => e.stopPropagation()} // Stop portal bubbling of mouse down to grid
                    >
                      <ContextMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDuplicateNote(idx);
                        }}
                        onMouseDown={(e) => e.stopPropagation()} // Extra safety
                      >
                        Duplicate
                      </ContextMenuItem>
                      <ContextMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteNote(idx);
                        }}
                        onMouseDown={(e) => e.stopPropagation()} // Extra safety
                        className="text-red-500 focus:text-red-500"
                      >
                        Delete
                      </ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenu>
                );
              })}

              {/* Selection Box */}
              {selectionBox && (
                <div
                  className="absolute border border-blue-500 bg-blue-500/20 pointer-events-none z-50"
                  style={{
                    left: Math.min(selectionBox.startX, selectionBox.currentX),
                    top: Math.min(selectionBox.startY, selectionBox.currentY),
                    width: Math.abs(selectionBox.currentX - selectionBox.startX),
                    height: Math.abs(selectionBox.currentY - selectionBox.startY)
                  }}
                />
              )}

              {/* Playhead */}
              <div
                className="absolute top-0 bottom-0 w-[2px] z-50 pointer-events-none"
                style={{
                  left: `${(useDAWStore.getState().playbackTime - region.start) * pixelsPerBeat}px`,
                  backgroundColor: 'var(--playhead-color)',
                  display: (useDAWStore.getState().playbackTime >= region.start && useDAWStore.getState().playbackTime <= region.start + region.length) ? 'block' : 'none'
                }}
              >
                <div
                  className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent -ml-[4px]"
                  style={{ borderTop: `8px solid var(--playhead-color)` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
