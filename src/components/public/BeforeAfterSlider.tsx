import React, { useState } from 'react';
import { motion } from 'motion/react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  title: string;
  vehicle: string;
  description?: string;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Before Treatment',
  afterLabel = 'After Studio Polish',
  title,
  vehicle,
  description,
}) => {
  const [position, setPosition] = useState(52);

  return (
    <div className="bg-[#151515] border border-white/10 rounded-xl overflow-hidden">
      <div className="relative aspect-[16/10] w-full select-none overflow-hidden bg-[#080808]">
        {/* After Image (Full Background) */}
        <img
          src={afterSrc}
          alt={`${title} after detailing`}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Before Image (Clipped with subtle untreated contrast filter for clarity) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <img
            src={beforeSrc}
            alt={`${title} before detailing`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover brightness-75 contrast-90 saturate-75"
          />
        </div>

        {/* Vertical Divider Line */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-[#F5BD12] pointer-events-none"
          style={{ left: `${position}%` }}
        >
          <motion.div
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#080808] border-2 border-[#F5BD12] text-[#F5BD12] flex items-center justify-center shadow-lg"
          >
            <MoveHorizontal className="w-4 h-4" />
          </motion.div>
        </div>

        {/* Corner Labels */}
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#080808]/80 text-white text-xs font-medium pointer-events-none">
          {beforeLabel}
        </div>
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-[#119447]/90 text-white text-xs font-medium pointer-events-none">
          {afterLabel}
        </div>

        {/* Accessible Range Input Overlay */}
        <input
          type="range"
          min={5}
          max={95}
          value={position}
          aria-label={`Compare before and after for ${title}`}
          onChange={(e) => setPosition(Number(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>

      <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#F5BD12] font-medium">{vehicle}</p>
          <h3 className="font-display text-lg font-semibold text-white mt-0.5">{title}</h3>
          {description && (
            <p className="text-sm text-[#A5A5A5] mt-1">{description}</p>
          )}
        </div>
        <div className="text-xs text-[#A5A5A5] font-mono tabular-nums shrink-0">
          Drag slider ({position}%)
        </div>
      </div>
    </div>
  );
};
