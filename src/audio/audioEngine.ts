import { DAWState, Track, MidiNote } from '@/types/daw';
import { Instrument, Synth, DrumMachine } from './instruments';

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tracks = new Map<string, { instrument: Instrument; gain: GainNode; pan: StereoPannerNode }>();
  
  // Scheduling
  private isPlaying = false;
  private startTime = 0; // When playback started (context time)
  private startOffset = 0; // Offset in the song (beat time) when playback started
  
  private lookahead = 25.0; // ms
  private scheduleAheadTime = 0.1; // seconds
  private nextNoteTime = 0.0;
  private nextNoteBeat = 0; // The next 16th note to schedule
  private timerID: number | null = null;
  
  // Standalone metronome scheduling
  private isMetronomeRunning = false;
  private metronomeTimerID: number | null = null;
  private nextMetronomeTime = 0.0;
  private nextMetronomeBeat = 0; // in quarter notes
  // private tempo = 120; // Removed unused property to use state.tempo

  // Store reference to read current state
  private getState: () => DAWState;

  constructor(getState: () => DAWState) {
    this.getState = getState;
  }
  
  // Recording
  private recorderDestination: MediaStreamAudioDestinationNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecording = false;

  public getCurrentBeat(): number {
    if (!this.isPlaying || !this.context) return this.startOffset;
    
    const elapsed = this.context.currentTime - this.startTime;
    const beats = elapsed * (this.getState().tempo / 60.0);
    return this.startOffset + beats;
  }

  async init() {
    if (this.context) return;
    
    this.context = new window.AudioContext();
    this.masterGain = this.context.createGain();
    this.masterGain.connect(this.context.destination);
    
    // Setup recording destination
    this.recorderDestination = this.context.createMediaStreamDestination();
    this.masterGain.connect(this.recorderDestination);
    
    // Sync tracks
    this.syncTracks(this.getState().tracks);
  }

  syncTracks(trackDefs: Track[]) {
    if (!this.context || !this.masterGain) return;

    // Remove old tracks
    const currentIds = new Set(trackDefs.map(t => t.id));
    for (const [id, ] of this.tracks) {
      if (!currentIds.has(id)) {
        this.tracks.delete(id);
      }
    }

    // Add/Update tracks
    trackDefs.forEach(track => {
      let trackObj = this.tracks.get(track.id);
      
      if (!trackObj) {
        const pan = this.context!.createStereoPanner();
        const gain = this.context!.createGain();
        
        pan.connect(gain);
        gain.connect(this.masterGain!);
        
        const instrument = track.instrument === 'drums' 
            ? new DrumMachine(this.context!, pan)
            : new Synth(this.context!, pan);
            
        trackObj = { instrument, gain, pan };
        this.tracks.set(track.id, trackObj);
      }
      
      trackObj.gain.gain.value = track.muted ? 0 : track.volume;
      trackObj.pan.pan.value = track.pan;
    });
  }

  togglePlay() {
    if (this.isPlaying) {
      if (this.isRecording) {
        this.stopRecording();
      } else {
        this.stop();
        this.getState().setIsPlaying(false);
      }
    } else {
      this.play();
      this.getState().setIsPlaying(true);
    }
  }

  public async startRecording() {
    if (!this.context) await this.init();
    if (this.context?.state === 'suspended') await this.context.resume();

    const state = this.getState();
    
    if (state.isCountdownEnabled) {
      // Logic for countdown: 1 cycle (1 bar)
      const beatsToWait = state.beatsPerBar;
      const secondsPerBeat = 60.0 / state.tempo;
      const totalWaitTime = beatsToWait * secondsPerBeat;
      
      // Start metronome for countdown
      const startTime = this.context!.currentTime;
      for (let i = 0; i < beatsToWait; i++) {
        const clickTime = startTime + (i * secondsPerBeat);
        this.playMetronomeClick(clickTime, i === 0);
      }
      
      // Schedule recording start after countdown
      setTimeout(() => {
        this.performStartRecording();
      }, totalWaitTime * 1000);
      
    } else {
      this.performStartRecording();
    }
  }

  private performStartRecording() {
    if (this.isRecording) return;
    
    this.recordedChunks = [];
    if (!this.recorderDestination) return;

    // Use high bitrate if possible
    const options = { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 128000 };
    try {
      this.mediaRecorder = new MediaRecorder(this.recorderDestination.stream, options);
    } catch (e) {
      // Fallback for Safari/other browsers that might not support the options
      this.mediaRecorder = new MediaRecorder(this.recorderDestination.stream);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    this.mediaRecorder.onstop = () => {
      this.saveRecording();
      this.getState().setIsRecording(false);
    };

    this.mediaRecorder.start();
    this.isRecording = true;
    this.getState().setIsRecording(true);
    
    // Also start playback if not playing
    if (!this.isPlaying) {
      this.play();
      this.getState().setIsPlaying(true);
    }
  }

  public stopRecording() {
    if (this.mediaRecorder && this.isRecording) {
      this.mediaRecorder.stop();
      this.isRecording = false;
      // Stop playback as well
      this.stop();
      this.getState().setIsPlaying(false);
    }
  }

  private saveRecording() {
    if (this.recordedChunks.length === 0) return;

    const blob = new Blob(this.recordedChunks, { type: 'audio/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    document.body.appendChild(a);
    a.style.display = 'none';
    a.href = url;
    
    // Use timestamp in filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.download = `flottant-recording-${timestamp}.webm`;
    
    a.click();
    
    // Cleanup
    setTimeout(() => {
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    }, 100);
  }

  play() {
    if (!this.context) this.init();
    if (this.context?.state === 'suspended') this.context.resume();
    
    if (this.isPlaying) return;

    this.isPlaying = true;
    const state = this.getState();
    this.startOffset = state.playbackTime;
    this.startTime = this.context!.currentTime;
    
    this.nextNoteTime = this.context!.currentTime;
    this.nextNoteBeat = Math.floor(this.startOffset * 4);
    
    this.scheduler();
  }

  stop() {
    this.isPlaying = false;
    if (this.timerID !== null) window.clearTimeout(this.timerID);
    
    if (!this.isMetronomeRunning && this.context && this.context.state === 'running') {
        this.context.suspend();
    }
  }

  // Standalone metronome methods
  async startMetronome() {
    if (!this.context) await this.init();
    if (this.context?.state === 'suspended') await this.context.resume();
    
    if (this.isMetronomeRunning) return;
    
    this.isMetronomeRunning = true;
    this.nextMetronomeTime = this.context!.currentTime;
    this.nextMetronomeBeat = 0;
    
    this.metronomeScheduler();
  }

  stopMetronome() {
    this.isMetronomeRunning = false;
    if (this.metronomeTimerID !== null) {
      window.clearTimeout(this.metronomeTimerID);
      this.metronomeTimerID = null;
    }
    
    // Only suspend if playback is also stopped
    if (!this.isPlaying && this.context && this.context.state === 'running') {
      this.context.suspend();
    }
  }

  private metronomeScheduler() {
    if (!this.isMetronomeRunning || !this.context) return;
    
    const state = this.getState();
    const secondsPerBeat = 60.0 / state.tempo;
    
    // Schedule metronome clicks ahead
    while (this.nextMetronomeTime < this.context.currentTime + this.scheduleAheadTime) {
      // Downbeat on first beat of bar
      const isDownbeat = this.nextMetronomeBeat % state.beatsPerBar === 0;
      this.playMetronomeClick(this.nextMetronomeTime, isDownbeat);
      
      this.nextMetronomeTime += secondsPerBeat;
      this.nextMetronomeBeat++;
    }
    
    this.metronomeTimerID = window.setTimeout(() => this.metronomeScheduler(), this.lookahead);
  }

  private scheduler() {
    if (!this.isPlaying) return;

    const state = this.getState();
    
    // Auto-stop / Loop logic
    if (state.regions.length > 0) {
        const songEnd = Math.max(...state.regions.map(r => r.start + r.length));
        const currentBeat = this.getCurrentBeat();
        
        if (currentBeat >= songEnd) {
             if (state.loop) {
                 this.startTime = this.context!.currentTime;
                 this.startOffset = 0;
                 this.nextNoteBeat = 0;
                 this.nextNoteTime = this.context!.currentTime;
             } else {
                 this.stop();
                 state.setIsPlaying(false);
                 state.setPlaybackTime(0);
                 return;
             }
        }
    }

    // While there are notes that will need to play before the next interval, 
    // schedule them and advance the pointer.
    while (this.nextNoteTime < this.context!.currentTime + this.scheduleAheadTime) {
      this.scheduleNotes(this.nextNoteBeat, this.nextNoteTime);
      this.advanceNote();
    }
    
    this.timerID = window.setTimeout(() => this.scheduler(), this.lookahead);
  }

  private playMetronomeClick(time: number, isDownbeat: boolean) {
    if (!this.context || !this.masterGain) return;
    
    const osc = this.context.createOscillator();
    const env = this.context.createGain();
    
    // Higher pitch for downbeat (beat 1), lower for other beats
    osc.frequency.value = isDownbeat ? 1200 : 800;
    osc.type = 'sine';
    
    osc.connect(env);
    env.connect(this.masterGain);
    
    // Short click envelope
    const clickDuration = 0.03;
    env.gain.setValueAtTime(0.3, time);
    env.gain.exponentialRampToValueAtTime(0.001, time + clickDuration);
    
    osc.start(time);
    osc.stop(time + clickDuration);
  }

  private scheduleNotes(beatNumber: number, time: number) {
    // beatNumber is in 16th notes
    // Calculate global beat position
    const beatPos = beatNumber / 4.0;
    
    const state = this.getState();
    
    // Metronome during playback: only play if standalone metronome is NOT running
    // (to avoid double clicks)
    if (state.isMetronomeEnabled && !this.isMetronomeRunning && beatNumber % 4 === 0) {
      // Downbeat is on first beat of bar based on beatsPerBar
      const sixteenthsPerBar = state.beatsPerBar * 4;
      const isDownbeat = beatNumber % sixteenthsPerBar === 0;
      this.playMetronomeClick(time, isDownbeat);
    }
    
    state.tracks.forEach(track => {
      // Find regions on this track that overlap with this measure
      // Optimization: This intersects check is run every 16th note for every track. 
      // Acceptable for MVP.
      
      const trackRegions = state.regions.filter(r => r.trackId === track.id);
      
      trackRegions.forEach(region => {
         // Check if region covers this beat
         if (beatPos >= region.start && beatPos < region.start + region.length) {
             // Calculate local beat inside region
             const localBeat = beatPos - region.start;
             
             // Find notes that start exactly at this 16th note
             // (Compare with small epsilon for floating point issues if notes weren't quantized)
             // Assuming notes are quantized to grid for now or we use a tolerance.
             // We'll use a tolerance of 0.01 beats.
             
             region.notes.forEach(note => {
                 if (Math.abs(note.start - localBeat) < 0.01) {
                     this.triggerNote(track.id, note, time);
                 }
             });
         }
      });
    });
    
    // Update visual playback time
    // Note: This updates state frequently, might cause re-renders. 
    // Better to use a requestAnimationFrame loop in UI for smooth playhead, 
    // but for state consistency we sync occasionally.
      // this.getState().setPlaybackTime(beatPos); 
      // Don't update Typescript store in audio loop to avoid thrashing.
  }

  private triggerNote(trackId: string, note: MidiNote, time: number) {
      const trackObj = this.tracks.get(trackId);
      if (!trackObj) return;
      if (this.getState().tracks.find(t => t.id === trackId)?.muted) return;
      
      const beatDuration = 60 / this.getState().tempo;
      const durationSeconds = note.duration * beatDuration;
      
      trackObj.instrument.playNote(note.pitch, time, durationSeconds, note.velocity);
  }

  private advanceNote() {
    const secondsPerBeat = 60.0 / this.getState().tempo;
    const secondsPer16th = secondsPerBeat * 0.25;
    this.nextNoteTime += secondsPer16th;
    this.nextNoteBeat++;
  }

  public async previewNote(trackId: string, pitch: number, duration: number = 1, velocity: number = 0.8) {
      if (!this.context) await this.init();
      if (this.context?.state === 'suspended') await this.context.resume();
      
      const trackObj = this.tracks.get(trackId);
      
      // If track isn't synced yet (e.g. newly created), try to sync
      if (!trackObj) {
          this.syncTracks(this.getState().tracks);
      }
      
      // Try getting it again
      const validTrackObj = this.tracks.get(trackId);
      if (!validTrackObj) return;

      const beatDuration = 60 / this.getState().tempo;
      const durationSeconds = duration * beatDuration;
      
      validTrackObj.instrument.playNote(pitch, this.context!.currentTime, durationSeconds, velocity);
  }

  public refreshTimeAnchors() {
    if (!this.isPlaying || !this.context) return;
    this.startOffset = this.getCurrentBeat();
    this.startTime = this.context.currentTime;
  }

  public seek(beat: number) {
    const state = this.getState();
    
    // Stop currently playing notes to prevent overlap
    this.stopAllSound();
    
    this.startOffset = beat;
    if (this.context) {
        // Update startTime so getCurrentBeat() returns the correct value
        this.startTime = this.context.currentTime;
        
        // Also update scheduler's next note tracking
        this.nextNoteTime = this.context.currentTime;
        this.nextNoteBeat = Math.floor(beat * 4); // 16th notes
    }
    state.setPlaybackTime(beat);
  }

  private stopAllSound() {
    this.tracks.forEach(track => {
      track.instrument.stopAll();
    });
  }
}

// Singleton instance
let audioEngineInstance: AudioEngine | null = null;

export const getAudioEngine = (getState: () => DAWState) => {
    if (!audioEngineInstance) {
        audioEngineInstance = new AudioEngine(getState);
    }
    return audioEngineInstance;
};

