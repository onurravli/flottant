import React, { useRef, useState } from 'react';
import { useDAWStore } from '@/state/useDAWStore';
import { Region } from './Region';
import { getAudioEngine } from '@/audio/audioEngine';

export const Timeline = React.forwardRef<HTMLDivElement>((props, ref) => {
    const {
        tracks, regions, playbackTime, tempo, beatsPerBar,
        updateRegion, addRegion, editingRegionId, theme,
        pixelsPerBeat, setPixelsPerBeat, trackHeight, setTrackHeight, commitHistory
    } = useDAWStore();
    const isPianoRollOpen = editingRegionId !== null;

    const rowHeight = trackHeight; // using trackHeight from store
    const rulerHeight = 32;

    const internalRef = useRef<HTMLDivElement>(null);
    const scrollContainerRef = (ref as React.MutableRefObject<HTMLDivElement>) || internalRef;

    // Dragging State
    const [dragState, setDragState] = useState<{
        type: 'move' | 'resize-left' | 'resize-right' | 'playhead' | null,
        regionId: string | null,
        initialMouseX: number,
        initialStart: number,
        initialLength: number
    }>({ type: null, regionId: null, initialMouseX: 0, initialStart: 0, initialLength: 0 });

    const handleMouseDown = (e: React.MouseEvent) => {
        // Check if clicking a region
        // Note: Bubbling from Region component
        const target = e.target as HTMLElement;
        const regionEl = target.closest('[data-region-id]');

        if (regionEl) {
            const regionId = regionEl.getAttribute('data-region-id');
            const region = regions.find(r => r.id === regionId);
            if (!region) return;

            // Check if clicking on a resize handle
            const resizeHandle = target.getAttribute('data-resize');
            let dragType: 'move' | 'resize-left' | 'resize-right' = 'move';

            if (resizeHandle === 'left') {
                dragType = 'resize-left';
            } else if (resizeHandle === 'right') {
                dragType = 'resize-right';
            }

            commitHistory();
            setDragState({
                type: dragType,
                regionId: region.id,
                initialMouseX: e.clientX,
                initialStart: region.start,
                initialLength: region.length
            });
        } else {
            // Clicked empty space -> Set playhead
            const rect = scrollContainerRef.current?.getBoundingClientRect();
            if (rect) {
                const x = e.clientX - rect.left + (scrollContainerRef.current?.scrollLeft || 0);
                const newBeat = Math.max(0, x / pixelsPerBeat);

                const engine = getAudioEngine(useDAWStore.getState);
                engine.seek(newBeat);

                setDragState({
                    type: 'playhead',
                    regionId: null,
                    initialMouseX: e.clientX,
                    initialStart: newBeat,
                    initialLength: 0
                });
            }
        }
    };

    const handleRulerMouseDown = (e: React.MouseEvent) => {
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left + (scrollContainerRef.current?.scrollLeft || 0);
        const newBeat = Math.max(0, x / pixelsPerBeat);

        const engine = getAudioEngine(useDAWStore.getState);
        engine.seek(newBeat);

        setDragState({
            type: 'playhead',
            regionId: null,
            initialMouseX: e.clientX,
            initialStart: newBeat,
            initialLength: 0
        });
    };



    const [scrollLeft, setScrollLeft] = useState(0);

    const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
        setScrollLeft(e.currentTarget.scrollLeft);
    };

    const handleWheel = (e: React.WheelEvent) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = -e.deltaY;
            const zoomFactor = 1.1;

            if (e.shiftKey) {
                // Vertical zoom
                const newTrackHeight = delta > 0
                    ? Math.min(trackHeight * zoomFactor, 400)
                    : Math.max(trackHeight / zoomFactor, 40);

                if (newTrackHeight !== trackHeight) {
                    setTrackHeight(newTrackHeight);
                }
            } else {
                // Horizontal zoom
                const newPixelsPerBeat = delta > 0
                    ? Math.min(pixelsPerBeat * zoomFactor, 400)
                    : Math.max(pixelsPerBeat / zoomFactor, 10);

                if (newPixelsPerBeat !== pixelsPerBeat && scrollContainerRef.current) {
                    const rect = scrollContainerRef.current.getBoundingClientRect();
                    const mouseX = e.clientX - rect.left;
                    const timeAtMouse = (mouseX + scrollContainerRef.current.scrollLeft) / pixelsPerBeat;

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
        }
    };

    const handleMouseUp = () => {
        setDragState({ type: null, regionId: null, initialMouseX: 0, initialStart: 0, initialLength: 0 });
    };

    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Only handle if not typing in an input
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

            const {
                selectedRegionId, removeRegion, copyRegion, pasteRegion,
                duplicateRegion, setSelectedRegionId
            } = useDAWStore.getState();

            if (selectedRegionId) {
                if (e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    removeRegion(selectedRegionId);
                    setSelectedRegionId(null);
                } else if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
                    e.preventDefault();
                    copyRegion(selectedRegionId);
                } else if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
                    e.preventDefault();
                    pasteRegion();
                } else if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
                    e.preventDefault();
                    duplicateRegion(selectedRegionId);
                }
            } else if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
                // Try to paste even if no region is selected (uses clipboard)
                e.preventDefault();
                pasteRegion();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    React.useEffect(() => {
        const container = scrollContainerRef.current;
        if (!container) return;

        const nativeWheelHandler = (e: WheelEvent) => {
            if (e.ctrlKey || e.metaKey || e.shiftKey) {
                e.preventDefault();
            }
        };

        container.addEventListener('wheel', nativeWheelHandler, { passive: false });
        return () => container.removeEventListener('wheel', nativeWheelHandler);
    }, []);

    React.useEffect(() => {
        if (dragState.type) {
            const moveHandler = (e: MouseEvent) => {
                // Wrap the React mouse move logic into a native one
                const deltaPixels = e.clientX - dragState.initialMouseX;
                const deltaBeats = deltaPixels / pixelsPerBeat;

                if (dragState.type === 'playhead') {
                    const newBeat = Math.max(0, dragState.initialStart + deltaBeats);
                    const engine = getAudioEngine(useDAWStore.getState);
                    engine.seek(newBeat);
                } else if (dragState.regionId) {
                    const region = regions.find(r => r.id === dragState.regionId);
                    if (!region) return;

                    if (dragState.type === 'move') {
                        const newStart = Math.max(0, Math.round((dragState.initialStart + deltaBeats) * 4) / 4);
                        if (newStart !== region.start) {
                            updateRegion(region.id, { start: newStart });
                        }
                    } else if (dragState.type === 'resize-left') {
                        const newStart = Math.max(0, Math.round((dragState.initialStart + deltaBeats) * 4) / 4);
                        const endPoint = dragState.initialStart + dragState.initialLength;
                        const newLength = endPoint - newStart;
                        if (newLength >= 0.25 && newStart !== region.start) {
                            updateRegion(region.id, { start: newStart, length: newLength });
                        }
                    } else if (dragState.type === 'resize-right') {
                        const newLength = Math.max(0.25, Math.round((dragState.initialLength + deltaBeats) * 4) / 4);
                        if (newLength !== region.length) {
                            updateRegion(region.id, { length: newLength });
                        }
                    }
                }
            };

            const upHandler = () => {
                handleMouseUp();
            };

            window.addEventListener('mousemove', moveHandler);
            window.addEventListener('mouseup', upHandler);
            return () => {
                window.removeEventListener('mousemove', moveHandler);
                window.removeEventListener('mouseup', upHandler);
            };
        }
    }, [dragState, regions, updateRegion]);

    const handleDoubleClick = (e: React.MouseEvent) => {
        const target = e.target as HTMLElement;

        // Don't create region if clicking on an existing region
        const regionEl = target.closest('[data-region-id]');
        if (regionEl) return;

        // Find which track row was clicked
        const trackRowEl = target.closest('[data-track-id]');
        if (!trackRowEl) return;

        const trackId = trackRowEl.getAttribute('data-track-id');
        if (!trackId) return;

        // Calculate the position in beats
        const rect = scrollContainerRef.current?.getBoundingClientRect();
        if (!rect) return;

        const x = e.clientX - rect.left + (scrollContainerRef.current?.scrollLeft || 0);
        // Snap to bar boundary
        const clickedBeat = x / pixelsPerBeat;
        const barStart = Math.floor(clickedBeat / beatsPerBar) * beatsPerBar;

        // Create a new region at this position
        addRegion({
            trackId: trackId,
            start: barStart,
            length: beatsPerBar, // Default to one bar
            notes: [],
        });
    };

    return (
        <div className="flex-1 overflow-hidden flex flex-col relative select-none" style={{ background: 'var(--timeline-bg)' }}>
            <div
                className="h-8 border-b border-neutral-700 flex relative overflow-hidden text-neutral-500 text-xs font-mono cursor-pointer"
                style={{ marginLeft: 0, background: 'var(--timeline-bg)' }}
                onMouseDown={handleRulerMouseDown}
                onWheel={handleWheel}
            >
                {/* Render ruler ticks */}
                <div
                    className="absolute top-0 bottom-0 left-0 flex"
                    style={{
                        transform: `translateX(-${scrollLeft}px)`
                    }}
                >
                    {Array.from({ length: 100 }).map((_, i) => (
                        <div key={i} className="flex relative" style={{ width: pixelsPerBeat * beatsPerBar }}>
                            <span className="pl-1 pt-1">{i + 1}</span>
                            <div className="absolute left-0 bottom-0 h-2 w-px bg-neutral-600"></div>
                            {/* Render beat ticks based on beatsPerBar */}
                            {Array.from({ length: beatsPerBar - 1 }).map((_, beatIdx) => (
                                <div
                                    key={beatIdx}
                                    className="absolute bottom-0 h-1 w-px bg-neutral-700"
                                    style={{ left: `${((beatIdx + 1) / beatsPerBar) * 100}%` }}
                                ></div>
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            {/* Tracks Area */}
            <div
                ref={scrollContainerRef}
                className="flex-1 overflow-auto relative"
                onMouseDown={handleMouseDown}
                onScroll={handleScroll}
                onWheel={handleWheel}
                onDoubleClick={handleDoubleClick}
            >
                <div
                    className="relative min-w-[2000px]"
                    style={{ paddingBottom: isPianoRollOpen ? '50vh' : 0, background: 'var(--grid-bg)' }}
                >
                    {/* Background Grid */}
                    <div className="absolute inset-0 pointer-events-none z-0"
                        style={{
                            backgroundImage: `linear-gradient(to right, var(--grid-line) 1px, transparent 1px)`,
                            backgroundSize: `${pixelsPerBeat}px 100%`
                        }}
                    ></div>
                    <div className="absolute inset-0 pointer-events-none z-0"
                        style={{
                            backgroundImage: `linear-gradient(to right, var(--grid-bar-line) 1px, transparent 1px)`,
                            backgroundSize: `${pixelsPerBeat * beatsPerBar}px 100%`
                        }}
                    ></div>

                    {tracks.map((track, index) => (
                        <div
                            key={track.id}
                            data-track-id={track.id}
                            className="border-b border-neutral-800 relative w-full"
                            style={{ height: rowHeight }}
                        >
                            {/* Regions for this track */}
                            {regions.filter(r => r.trackId === track.id).map(region => (
                                <Region
                                    key={region.id}
                                    region={region}
                                    pixelsPerBeat={pixelsPerBeat}
                                    rowHeight={rowHeight}
                                />
                            ))}
                        </div>
                    ))}

                    {/* Spacer to match Add Track button in TrackList */}
                    <div style={{ height: rowHeight }} className="border-b border-neutral-800/50" />

                    {/* Playhead */}
                    <div
                        className="absolute top-0 bottom-0 w-[2px] z-50 pointer-events-none"
                        style={{
                            left: `${playbackTime * pixelsPerBeat}px`,
                            backgroundColor: 'var(--playhead-color)',
                            boxShadow: theme === 'sunshine' ? 'none' : '0 0 10px rgba(255,255,255,0.5)'
                        }}
                    >
                        <div
                            className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent -ml-[5px]"
                            style={{ borderTop: `8px solid var(--playhead-color)` }}
                        ></div>
                    </div>
                </div>
            </div>
        </div>
    );
});

Timeline.displayName = 'Timeline';
