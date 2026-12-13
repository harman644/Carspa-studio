import React from 'react';
import { STUDIO_IMAGES } from '../../data/defaults';

interface CarsPaaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showTagline?: boolean;
  className?: string;
}

export const CarsPaaLogo: React.FC<CarsPaaLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  className = '',
}) => {
  const dimensions =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';
  const titleClass =
    size === 'sm'
      ? 'text-base tracking-[0.14em]'
      : size === 'lg'
        ? 'text-xl tracking-[0.18em]'
        : 'text-lg tracking-[0.16em]';

  return (
    <span className={`inline-flex items-center gap-3 shrink-0 ${className}`}>
      <span
        className={`${dimensions} rounded-full overflow-hidden border border-white/15 bg-white shrink-0 relative shadow-sm`}
      >
        <img
          src={STUDIO_IMAGES.logoProfile}
          alt="CarsPaa Studio Logo"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_44.5%] scale-[1.58] select-none pointer-events-none"
        />
      </span>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-display font-bold text-white whitespace-nowrap ${titleClass}`}
          >
            CARSPAA STUDIO
          </span>
          {showTagline && (
            <span className="text-[11px] text-[#F5BD12] tracking-wide mt-1 whitespace-nowrap">
              Purity In Every Polish
            </span>
          )}
        </span>
      )}
    </span>
  );
};
