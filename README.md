# flottant

A browser-based DAW (Digital Audio Workstation) built with Next.js and the Web Audio API. Compose and arrange MIDI tracks directly in the browser — no plugins, no installs.

## Features

- **Multi-track sequencer** — arrange regions on a scrollable timeline with multiple instrument tracks
- **Piano Roll** — edit MIDI notes per region with velocity support
- **Instruments** — sawtooth synth and a drum machine (kick, snare, hi-hat)
- **Transport** — play, pause, stop, record, loop, rewind/forward, jump to start/end
- **Time signature** — configurable beats per bar and beat unit
- **Tempo** — adjustable from 20–999 BPM
- **Metronome** — with optional record countdown
- **Track controls** — per-track volume, pan, mute, solo, color, and drag-to-reorder
- **Undo / Redo** — full history for all edits
- **Import / Export** — save and load projects as JSON
- **Themes** — Dark, Midnight, Sunshine, RAM, Currents, Demon Days
- **Fullscreen mode**

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `Enter` | Jump to start |
| `,` | Rewind one bar |
| `.` | Forward one bar |
| `Cmd+Z` | Undo |
| `Cmd+Shift+Z` / `Cmd+Y` | Redo |

## Getting Started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Example Projects

The `examples/` directory contains ready-to-import JSON projects, including arrangements of Super Mario, Chopin's Marche Funèbre, C418, and more. Import them via the upload button in the transport bar.

## Tech Stack

- [Next.js](https://nextjs.org/) 16 + React 19
- [Zustand](https://zustand-demo.pmnd.rs/) for state management
- [Tailwind CSS](https://tailwindcss.com/) v4
- [Radix UI](https://www.radix-ui.com/) for context menus
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) for audio synthesis
- [Biome](https://biomejs.dev/) for linting and formatting
- TypeScript
