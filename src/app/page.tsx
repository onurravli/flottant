'use client';

import { useEffect, useState, useRef } from 'react';
import { Transport } from '@/components/Transport';
import { TrackList } from '@/components/TrackList';
import { Timeline } from '@/components/Timeline';
import { PianoRoll } from '@/components/PianoRoll';

export default function Home() {
  const [isClient, setIsClient] = useState(false);
  const trackListRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsClient(true);

    // Initialize audio context on first user interaction is best practice
    // but the engine handles lazy init.
  }, []);

  useEffect(() => {
    const trackList = trackListRef.current;
    const timeline = timelineRef.current;
    if (!trackList || !timeline) return;

    const handleTrackListScroll = () => {
      if (Math.abs(timeline.scrollTop - trackList.scrollTop) > 0.5) {
        timeline.scrollTop = trackList.scrollTop;
      }
    };

    const handleTimelineScroll = () => {
      if (Math.abs(trackList.scrollTop - timeline.scrollTop) > 0.5) {
        trackList.scrollTop = timeline.scrollTop;
      }
    };

    trackList.addEventListener('scroll', handleTrackListScroll);
    timeline.addEventListener('scroll', handleTimelineScroll);

    return () => {
      trackList.removeEventListener('scroll', handleTrackListScroll);
      timeline.removeEventListener('scroll', handleTimelineScroll);
    };
  }, [isClient]);

  if (!isClient) return null; // Avoid hydration mismatch for now

  return (
    <div className="flex flex-col h-screen w-screen text-white overflow-hidden" style={{ background: 'var(--background)' }}>
      {/* Top Bar: Transport */}
      <Transport />

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left: Track Headers */}
        <TrackList ref={trackListRef} />

        {/* Right: Timeline */}
        <Timeline ref={timelineRef} />
      </div>

      <PianoRoll />
    </div>
  );
}

