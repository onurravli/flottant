export class Instrument {
  protected context: AudioContext;
  protected outputNode: GainNode;

  constructor(context: AudioContext, destination: AudioNode) {
    this.context = context;
    this.outputNode = context.createGain();
    this.outputNode.connect(destination);
  }

  setVolume(value: number) {
    this.outputNode.gain.value = value;
  }
  
  // Abstract-like method, to be overridden
  playNote(pitch: number, time: number, duration: number, velocity: number) {}
  
  stopAll() {} 
}

export class Synth extends Instrument {
  private activeOscillators = new Set<OscillatorNode>();

  playNote(pitch: number, time: number, duration: number, velocity: number) {
    const osc = this.context.createOscillator();
    const env = this.context.createGain();
    
    // Simple saw wave
    osc.type = 'sawtooth';
    
    // Frequency from MIDI pitch
    const freq = 440 * Math.pow(2, (pitch - 69) / 12);
    osc.frequency.value = freq;
    
    // Envelope connection
    osc.connect(env);
    env.connect(this.outputNode);
    
    // Envelope shape (ADSR-ish)
    const attack = 0.01;
    const release = 0.1;

    // Ensure release start time is valid (non-negative relative to context)
    // Fixes "Time must be a finite non-negative number" error for short notes
    const releaseStart = Math.max(time, time + duration - release);
    
    env.gain.setValueAtTime(0, time);
    env.gain.linearRampToValueAtTime(velocity, time + attack);
    env.gain.setValueAtTime(velocity, releaseStart);
    env.gain.linearRampToValueAtTime(0, time + duration);
    
    osc.start(time);
    osc.stop(time + duration);
    
    this.activeOscillators.add(osc);
    osc.onended = () => {
        this.activeOscillators.delete(osc);
        // disconnect for GC
        setTimeout(() => {
            osc.disconnect();
            env.disconnect();
        }, 100);
    };
  }

  stopAll() {
    this.activeOscillators.forEach(osc => {
        try {
            osc.stop();
        } catch (e) {
            // ignore if already stopped
        }
    });
    this.activeOscillators.clear();
  }
}

export class DrumMachine extends Instrument {
  private activeNodes = new Set<AudioScheduledSourceNode>();

  private registerNode(node: AudioScheduledSourceNode) {
      this.activeNodes.add(node);
      node.onended = () => {
          this.activeNodes.delete(node);
      };
  }

  stopAll() {
      this.activeNodes.forEach(node => {
          try {
              node.stop();
          } catch (e) {
              // ignore
          }
      });
      this.activeNodes.clear();
  }

  playNote(pitch: number, time: number, duration: number, velocity: number) {
    // Basic mapping: 36=Kick, 38=Snare, 42=HiHat
    if (pitch === 36) this.playKick(time, velocity);
    else if (pitch === 38) this.playSnare(time, velocity);
    else if (pitch === 42) this.playHiHat(time, velocity);
  }

  private playKick(time: number, velocity: number) {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
    
    gain.gain.setValueAtTime(velocity, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
    
    osc.connect(gain);
    gain.connect(this.outputNode);
    
    osc.start(time);
    osc.stop(time + 0.5);
    this.registerNode(osc);
    
    // Cleanup
    osc.onended = () => {
        this.activeNodes.delete(osc);
        setTimeout(() => {
             osc.disconnect();
             gain.disconnect();
        }, 100);
    }
  }

  private playSnare(time: number, velocity: number) {
    // Noise
    const bufferSize = this.context.sampleRate * 0.2; // 200ms
    const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    
    const noise = this.context.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = this.context.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1000;
    const noiseEnv = this.context.createGain();
    
    // Body (Osc)
    const osc = this.context.createOscillator();
    osc.type = 'triangle';
    const oscEnv = this.context.createGain();
    
    osc.frequency.setValueAtTime(100, time);
    oscEnv.gain.setValueAtTime(0, time);
    oscEnv.gain.linearRampToValueAtTime(velocity, time + 0.01);
    oscEnv.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
    
    noiseEnv.gain.setValueAtTime(velocity, time);
    noiseEnv.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
    
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseEnv);
    noiseEnv.connect(this.outputNode);
    
    osc.connect(oscEnv);
    oscEnv.connect(this.outputNode);
    
    noise.start(time);
    osc.start(time);
    osc.stop(time + 0.2);
    
    this.registerNode(noise);
    this.registerNode(osc);
    
    const cleanup = () => {
        // Simple heuristic cleanup
        setTimeout(() => {
             try { noise.disconnect(); noiseFilter.disconnect(); noiseEnv.disconnect(); } catch(e){}
             try { osc.disconnect(); oscEnv.disconnect(); } catch(e){}
        }, 500);
    };
    osc.onended = cleanup;
  }

  private playHiHat(time: number, velocity: number) {
     const bufferSize = this.context.sampleRate * 0.05; // 50ms
    const buffer = this.context.createBuffer(1, bufferSize, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    // Bandpass noise approx
    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }
    
    const noise = this.context.createBufferSource();
    noise.buffer = buffer;
    
    const filter = this.context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5000;
    
    const env = this.context.createGain();
    env.gain.setValueAtTime(velocity * 0.7, time);
    env.gain.exponentialRampToValueAtTime(0.01, time + 0.05);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.outputNode);
    
    noise.start(time);
    this.registerNode(noise);
    
    noise.onended = () => {
        this.activeNodes.delete(noise);
        setTimeout(() => {
             try { noise.disconnect(); filter.disconnect(); env.disconnect(); } catch(e){}
        }, 100);
    };
  }
}
