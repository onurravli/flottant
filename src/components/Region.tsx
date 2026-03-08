import React, { useRef, useState } from 'react';
import { Region as RegionType } from '@/types/daw';
import { useDAWStore } from '@/state/useDAWStore';
import { Trash2, Copy } from 'lucide-react';

interface RegionProps {
  region: RegionType;
  pixelsPerBeat: number;
  rowHeight: number;
}

export const Region: React.FC<RegionProps> = ({ region, pixelsPerBeat, rowHeight }) => {
  const { updateRegion, removeRegion, duplicateRegion, selectedRegionId, setSelectedRegionId, setEditingRegionId } = useDAWStore();
  const [isDragging, setIsDragging] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);

  const width = region.length * pixelsPerBeat;
  const left = region.start * pixelsPerBeat;
  const isSelected = selectedRegionId === region.id;

  // Render simplified notes
  // Note: we just render little blocks relative to region
  // Pitch range: approx 36 to 84 (4 octaves)
  const minPitch = 36;
  const maxPitch = 84;
  const pitchRange = maxPitch - minPitch;

  return (
    <div
      ref={regionRef}
      className={`absolute top-1 bottom-1 rounded border overflow-hidden cursor-pointer group ${isDragging ? 'opacity-80 z-20 shadow-lg' : 'z-10'} ${isSelected ? 'border-white ring-1 ring-white' : 'border-black/20'}`}
      style={{
        left: `${left}px`,
        width: `${width}px`,
        height: `${rowHeight - 8}px`, // slightly smaller than row
        backgroundColor: 'var(--region-color)', // Uses theme variable
      }}
      onMouseDown={(e) => {
        // Don't stop propagation - let Timeline handle the drag logic
        setSelectedRegionId(region.id);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditingRegionId(region.id);
      }}
      data-region-id={region.id}
    >
      {/* Header / Click Area */}
      <div className="h-4 bg-black/10 w-full absolute top-0 left-0 flex items-center justify-between px-1 pointer-events-none group-hover:bg-black/20 transition-colors">
        <span className="text-[10px] text-white font-bold opacity-70 truncate">Region</span>
        <div className="flex items-center gap-1">
          <button
            className="pointer-events-auto opacity-0 group-hover:opacity-100 hover:text-blue-300 transition-opacity"
            title="Duplicate"
            onClick={(e) => {
              e.stopPropagation();
              duplicateRegion(region.id);
            }}
          >
            <Copy size={10} />
          </button>
          <button
            className="pointer-events-auto opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity"
            title="Delete"
            onClick={(e) => {
              e.stopPropagation();
              removeRegion(region.id);
            }}
          >
            <Trash2 size={10} />
          </button>
        </div>
      </div>

      {/* Resize Handle Left */}
      <div
        className="absolute left-0 top-0 bottom-0 w-3 cursor-w-resize hover:bg-white/30 z-20"
        data-resize="left"
      ></div>

      {/* Notes Visualization */}
      <div className="absolute top-4 bottom-0 left-0 right-0 pointer-events-none">
        {region.notes.map((note, idx) => {
          const noteLeft = note.start * pixelsPerBeat;
          const noteWidth = note.duration * pixelsPerBeat;
          const noteTopPercent = 100 - ((note.pitch - minPitch) / pitchRange) * 100;

          return (
            <div
              key={idx}
              className="absolute h-1 bg-black/40 rounded-sm"
              style={{
                left: `${noteLeft}px`,
                width: `${Math.max(noteWidth, 2)}px`,
                top: `${noteTopPercent}%`
              }}
            />
          );
        })}
      </div>

      {/* Resize Handle Right */}
      <div
        className="absolute right-0 top-0 bottom-0 w-3 cursor-e-resize hover:bg-white/30 z-20"
        data-resize="right"
      ></div>

    </div>
  );
};
