import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DAWState, Track, Region, Theme, MidiNote } from '@/types/daw';

const INITIAL_TRACKS: Track[] = [
  {
    id: 'track-1',
    name: 'Synth Lead',
    instrument: 'synth',
    volume: 0.8,
    pan: 0,
    muted: false,
    solo: false,
    color: '#10b981', // green-500
  },
  {
    id: 'track-2',
    name: 'Drums',
    instrument: 'drums',
    volume: 0.8,
    pan: 0,
    muted: false,
    solo: false,
    color: '#3b82f6', // blue-500
  },
];

const INITIAL_REGIONS: Region[] = [
  {
    id: 'region-1',
    trackId: 'track-1',
    start: 0,
    length: 4,
    notes: [
      { pitch: 60, start: 0, duration: 1, velocity: 0.8 },
      { pitch: 64, start: 1, duration: 1, velocity: 0.8 },
      { pitch: 67, start: 2, duration: 1, velocity: 0.8 },
      { pitch: 72, start: 3, duration: 1, velocity: 0.8 },
    ],
  },
   {
    id: 'region-2',
    trackId: 'track-2',
    start: 0,
    length: 4,
    notes: [
        { pitch: 36, start: 0, duration: 0.25, velocity: 1 }, // Kick
        { pitch: 38, start: 1, duration: 0.25, velocity: 0.9 }, // Snare
        { pitch: 36, start: 2, duration: 0.25, velocity: 1 }, // Kick
        { pitch: 38, start: 3, duration: 0.25, velocity: 0.9 }, // Snare
    ]
  }
];

const MAX_HISTORY = 10;

const getUndoableState = (state: DAWState) => ({
  tracks: state.tracks,
  regions: state.regions,
  tempo: state.tempo,
  beatsPerBar: state.beatsPerBar,
  beatUnit: state.beatUnit,
});

export const useDAWStore = create<DAWState>()(
  persist(
    (set, get) => ({
  tracks: INITIAL_TRACKS,
  regions: INITIAL_REGIONS,
  selectedRegionId: null,
  isPlaying: false,
  tempo: 120,
  beatsPerBar: 4,
  beatUnit: 4,
  playbackTime: 0,
  loop: false,
  editingRegionId: null,
  pixelsPerBeat: 40,
  pianoRollPixelsPerBeat: 80,
  trackHeight: 128,
  
  clipboard: null,
  
  undoStack: [],
  redoStack: [],
  canUndo: false,
  canRedo: false,

  commitHistory: () => {
    const currentState = getUndoableState(get());
    set((state) => ({
      undoStack: [currentState, ...state.undoStack].slice(0, MAX_HISTORY),
      redoStack: [],
      canUndo: true,
      canRedo: false,
    }));
  },

  undo: () => {
    const { undoStack, redoStack } = get();
    if (undoStack.length === 0) return;

    const currentState = getUndoableState(get());
    const [previousState, ...remainingUndoStack] = undoStack;

    set({
      ...previousState,
      undoStack: remainingUndoStack,
      redoStack: [currentState, ...redoStack].slice(0, MAX_HISTORY),
      canUndo: remainingUndoStack.length > 0,
      canRedo: true,
    });
  },

  redo: () => {
    const { undoStack, redoStack } = get();
    if (redoStack.length === 0) return;

    const currentState = getUndoableState(get());
    const [nextState, ...remainingRedoStack] = redoStack;

    set({
      ...nextState,
      undoStack: [currentState, ...undoStack].slice(0, MAX_HISTORY),
      redoStack: remainingRedoStack,
      canUndo: true,
      canRedo: remainingRedoStack.length > 0,
    });
  },

  addTrack: (track) => {
    get().commitHistory();
    set((state) => ({
      tracks: [...state.tracks, { ...track, id: crypto.randomUUID() }],
    }));
  },
    
  removeTrack: (id) => {
    get().commitHistory();
    set((state) => ({
      tracks: state.tracks.filter((t) => t.id !== id),
      regions: state.regions.filter((r) => r.trackId !== id),
    }));
  },
    
  updateTrack: (id, updates) => {
    // Note: commitHistory should be called by the component on drag start or end for faders/knobs
    set((state) => ({
      tracks: state.tracks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));
  },

  addRegion: (region) => {
    get().commitHistory();
    set((state) => ({
      regions: [...state.regions, { ...region, id: crypto.randomUUID() }],
    }));
  },
    
  removeRegion: (id) => {
    get().commitHistory();
    set((state) => ({
      regions: state.regions.filter((r) => r.id !== id),
    }));
  },
    
  updateRegion: (id, updates) => {
    // Note: commitHistory should be called by the component on drag start or end
    set((state) => ({
      regions: state.regions.map((r) => (r.id === id ? { ...r, ...updates } : r)),
    }));
  },
    
  setSelectedRegionId: (id) => set({ selectedRegionId: id }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setPlaybackTime: (time) => set({ playbackTime: time }),
  setTempo: (tempo) => {
    get().commitHistory();
    set({ tempo });
  },
  setBeatsPerBar: (beatsPerBar) => {
    get().commitHistory();
    set({ beatsPerBar });
  },
  setBeatUnit: (beatUnit) => {
    get().commitHistory();
    set({ beatUnit });
  },
  toggleLoop: () => set((state) => ({ loop: !state.loop })),
  setEditingRegionId: (id) => set({ editingRegionId: id }),
  setPixelsPerBeat: (pixelsPerBeat) => set({ pixelsPerBeat }),
  setPianoRollPixelsPerBeat: (pianoRollPixelsPerBeat) => set({ pianoRollPixelsPerBeat }),
  setTrackHeight: (trackHeight) => set({ trackHeight }),
  
  duplicateTrack: (trackId) => {
    get().commitHistory();
    set((state) => {
      const trackToDuplicate = state.tracks.find((t) => t.id === trackId);
      if (!trackToDuplicate) return state;

      const newTrackId = crypto.randomUUID();
      const newTrack: Track = {
        ...trackToDuplicate,
        id: newTrackId,
        name: `${trackToDuplicate.name} (Copy)`,
      };

      const newRegions = state.regions
        .filter((r) => r.trackId === trackId)
        .map((r) => ({
          ...r,
          id: crypto.randomUUID(),
          trackId: newTrackId,
          notes: r.notes.map((n) => ({ ...n })),
        }));

      return {
        tracks: [...state.tracks, newTrack],
        regions: [...state.regions, ...newRegions],
      };
    });
  },
  
  reorderTracks: (startIndex, endIndex) => {
    get().commitHistory();
    set((state) => {
      const newTracks = [...state.tracks];
      const [removed] = newTracks.splice(startIndex, 1);
      newTracks.splice(endIndex, 0, removed);
      return { tracks: newTracks };
    });
  },
  
  isMetronomeEnabled: false,
  toggleMetronome: () => set((state) => ({ isMetronomeEnabled: !state.isMetronomeEnabled })),
  
  duplicateRegion: (regionId: string) => {
    get().commitHistory();
    set((state) => {
      const regionToDuplicate = state.regions.find((r) => r.id === regionId);
      if (!regionToDuplicate) return state;

      const newId = crypto.randomUUID();
      const newRegion: Region = {
        ...regionToDuplicate,
        id: newId,
        start: regionToDuplicate.start + regionToDuplicate.length,
        notes: regionToDuplicate.notes.map((n) => ({ ...n })),
      };

      return {
        regions: [...state.regions, newRegion],
        selectedRegionId: newId,
      };
    });
  },

  copyRegion: (regionId: string) => {
    const region = get().regions.find((r) => r.id === regionId);
    if (region) {
      set({ clipboard: { ...region, notes: region.notes.map((n) => ({ ...n })) } });
    }
  },

  pasteRegion: (trackId?: string, startTime?: number) => {
    const { clipboard, tracks, playbackTime, regions } = get();
    if (!clipboard) return;

    get().commitHistory();
    const targetTrackId = trackId || clipboard.trackId;
    const targetStartTime = startTime ?? playbackTime;

    const newRegion: Region = {
      ...clipboard,
      id: crypto.randomUUID(),
      trackId: targetTrackId,
      start: targetStartTime,
      notes: clipboard.notes.map((n: MidiNote) => ({ ...n })),
    };

    set({
      regions: [...regions, newRegion],
      selectedRegionId: newRegion.id,
    });
  },
  
  isRecording: false,
  setIsRecording: (isRecording) => set({ isRecording }),
  isCountdownEnabled: false,
  setIsCountdownEnabled: (enabled) => set({ isCountdownEnabled: enabled }),
  
  theme: 'dark' as Theme,
  setTheme: (theme: Theme) => void set({ theme }),

  importProject: (data) => {
    get().commitHistory();
    set((state) => ({
      ...state,
      ...data,
      isPlaying: false,
      playbackTime: 0,
      selectedRegionId: null,
      editingRegionId: null,
      isRecording: false,
    }));
  },
}), {
  name: 'flottant-storage',
  partialize: (state) => ({
    tracks: state.tracks,
    regions: state.regions,
    tempo: state.tempo,
    beatsPerBar: state.beatsPerBar,
    beatUnit: state.beatUnit,
    pixelsPerBeat: state.pixelsPerBeat,
    pianoRollPixelsPerBeat: state.pianoRollPixelsPerBeat,
    trackHeight: state.trackHeight,
    loop: state.loop,
    isMetronomeEnabled: state.isMetronomeEnabled,
    isCountdownEnabled: state.isCountdownEnabled,
    theme: state.theme,
  }),
}));
