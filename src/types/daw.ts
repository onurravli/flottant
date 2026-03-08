export type InstrumentType = 'synth' | 'drums';

export type Theme = 'dark' | 'midnight' | 'sunshine' | 'random-access-memories' | 'currents' | 'demon-days';

export interface MidiNote {
  pitch: number;
  start: number; // in beats, relative to region start
  duration: number; // in beats
  velocity: number; // 0-1
}

export interface Region {
  id: string;
  trackId: string;
  start: number; // in beats (global timeline)
  length: number; // in beats
  notes: MidiNote[];
}

export interface Track {
  id: string;
  name: string;
  instrument: InstrumentType;
  volume: number; // 0-1
  pan: number; // -1 to 1
  muted: boolean;
  solo: boolean;
  color?: string;
}

export interface DAWState {
  tracks: Track[];
  regions: Region[];
  selectedRegionId: string | null;
  isPlaying: boolean;
  tempo: number;
  beatsPerBar: number; // time signature numerator (e.g., 4 for 4/4 time)
  beatUnit: number; // time signature denominator (e.g., 4 for quarter note, 8 for eighth note)
  playbackTime: number; // in beats
  loop: boolean;
  editingRegionId: string | null;
  pixelsPerBeat: number;
  pianoRollPixelsPerBeat: number;
  trackHeight: number;
  clipboard: Region | null;
  
  // Actions
  addTrack: (track: Omit<Track, 'id'>) => void;
  removeTrack: (id: string) => void;
  updateTrack: (id: string, updates: Partial<Track>) => void;
  
  addRegion: (region: Omit<Region, 'id'>) => void;
  removeRegion: (id: string) => void;
  updateRegion: (id: string, updates: Partial<Region>) => void;
  setSelectedRegionId: (id: string | null) => void;
  
  setIsPlaying: (isPlaying: boolean) => void;
  setPlaybackTime: (time: number) => void;
  setTempo: (tempo: number) => void;
  setBeatsPerBar: (beatsPerBar: number) => void;
  setBeatUnit: (beatUnit: number) => void;
  toggleLoop: () => void;
  setEditingRegionId: (id: string | null) => void;
  setPixelsPerBeat: (pixelsPerBeat: number) => void;
  setPianoRollPixelsPerBeat: (pixelsPerBeat: number) => void;
  setTrackHeight: (trackHeight: number) => void;
  duplicateTrack: (trackId: string) => void;
  duplicateRegion: (regionId: string) => void;
  copyRegion: (regionId: string) => void;
  pasteRegion: (trackId?: string, startTime?: number) => void;
  reorderTracks: (startIndex: number, endIndex: number) => void;
  
  isMetronomeEnabled: boolean;
  toggleMetronome: () => void;
  isRecording: boolean;
  setIsRecording: (isRecording: boolean) => void;
  isCountdownEnabled: boolean;
  setIsCountdownEnabled: (enabled: boolean) => void;
  
  theme: Theme;
  setTheme: (theme: Theme) => void;
  importProject: (data: Partial<DAWState>) => void;

  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  commitHistory: () => void;
  undoStack: any[]; // Internal use
  redoStack: any[]; // Internal use
}
