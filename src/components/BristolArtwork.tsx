import React from 'react';

interface BristolArtworkProps {
  type: number;
  className?: string;
}

export const BristolArtwork: React.FC<BristolArtworkProps> = ({ type, className = 'w-full h-full' }) => {
  switch (type) {
    case 1:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <circle cx="17" cy="20" r="7.5" fill="#724A2D" />
          <circle cx="15" cy="17" r="2.2" fill="#9A6D49" opacity="0.55" />
          <circle cx="34" cy="14" r="6.5" fill="#8B5E3C" />
          <circle cx="32.5" cy="11.8" r="1.8" fill="#B68B6B" opacity="0.6" />
          <circle cx="48" cy="23" r="7" fill="#724A2D" />
          <circle cx="24" cy="34" r="7" fill="#8B5E3C" />
          <circle cx="41" cy="36" r="6" fill="#724A2D" />
          <circle cx="15" cy="20" r="1.2" fill="#2D1B0E" />
          <circle cx="19" cy="20" r="1.2" fill="#2D1B0E" />
          <path d="M15.4 23.2H18.6" stroke="#2D1B0E" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 2:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <circle cx="15" cy="24" r="9" fill="#724A2D" />
          <circle cx="26" cy="21" r="10" fill="#8B5E3C" />
          <circle cx="38" cy="26" r="10" fill="#724A2D" />
          <circle cx="49" cy="23" r="9" fill="#8B5E3C" />
          <path d="M21 15C24 13.5 28 13.5 31 15.5" stroke="#B68B6B" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          <circle cx="23" cy="22" r="1.6" fill="#2D1B0E" />
          <circle cx="31" cy="22" r="1.6" fill="#2D1B0E" />
          <path d="M25 26.2C26.2 25.2 27.8 25.2 29 26.2" stroke="#2D1B0E" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 3:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <rect x="7" y="14" width="50" height="20" rx="10" fill="#8B5E3C" />
          <path d="M18 14L20 20L17 24" stroke="#5A3820" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M39 34L37 28L41 25" stroke="#5A3820" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M47 14L45 19" stroke="#5A3820" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M22 18H36" stroke="#B68B6B" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          <circle cx="27" cy="24" r="1.8" fill="#2D1B0E" />
          <circle cx="36" cy="24" r="1.8" fill="#2D1B0E" />
          <path d="M29.2 28.2C30.8 29.8 33.2 29.8 34.8 28.2" stroke="#2D1B0E" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 4:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <path
            d="M10 28C10 18 22 14 34 15C46 16 54 19 54 27C54 34 45 36 33 35C20 34 10 35 10 28Z"
            fill="#8B5E3C"
          />
          <path
            d="M18 20C23 18 31 18 37 19"
            stroke="#C39A79"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />
          <circle cx="26" cy="25" r="2.2" fill="#2D1B0E" />
          <circle cx="38" cy="25" r="2.2" fill="#2D1B0E" />
          <circle cx="26.7" cy="24.2" r="0.75" fill="#FFFFFF" />
          <circle cx="38.7" cy="24.2" r="0.75" fill="#FFFFFF" />
          <ellipse cx="21" cy="28" rx="2.5" ry="1.3" fill="#E99F9F" opacity="0.72" />
          <ellipse cx="43" cy="28" rx="2.5" ry="1.3" fill="#E99F9F" opacity="0.72" />
          <path d="M29 29C30.5 31.2 33.5 31.2 35 29" stroke="#2D1B0E" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case 5:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <ellipse cx="19" cy="18" rx="10" ry="7.5" fill="#9C6F49" />
          <ellipse cx="44" cy="19" rx="11" ry="8" fill="#8B5E3C" />
          <ellipse cx="30" cy="34" rx="12" ry="8" fill="#9C6F49" />
          <circle cx="26" cy="33" r="1.6" fill="#2D1B0E" />
          <circle cx="34" cy="33" r="1.6" fill="#2D1B0E" />
          <path d="M28 36.5C29.5 37.8 30.5 37.8 32 36.5" stroke="#2D1B0E" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 6:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <path
            d="M12 24C9 18 17 12 24 14C29 9 39 10 42 16C50 15 56 22 52 28C56 34 49 40 41 37C36 42 25 41 22 36C14 38 8 31 12 24Z"
            fill="#A67B5B"
          />
          <circle cx="26" cy="24" r="2" fill="#2D1B0E" />
          <circle cx="38" cy="24" r="2" fill="#2D1B0E" />
          <path
            d="M28 30C29.5 28.5 31 30.5 32.5 29C34 28.5 35.5 30.5 36.5 29"
            stroke="#2D1B0E"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 48" className={className} fill="none" aria-hidden="true">
          <path
            d="M14 28C10 22 20 14 32 16C44 18 56 22 53 31C50 39 38 41 26 39C14 37 16 33 14 28Z"
            fill="#B58963"
          />
          <circle cx="52" cy="14" r="3" fill="#B58963" />
          <circle cx="13" cy="15" r="2.2" fill="#B58963" />
          <path d="M24 27C25 25 27 25 28 27" stroke="#2D1B0E" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M36 27C37 25 39 25 40 27" stroke="#2D1B0E" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="32" cy="32.5" r="2.4" fill="#2D1B0E" />
        </svg>
      );
  }
};

export const MascotSVG: React.FC<{
  mood?: 'happy' | 'sad' | 'wave';
  className?: string;
}> = ({ mood = 'happy', className = 'w-14 h-14' }) => {
  if (mood === 'sad') {
    return (
      <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
        <path
          d="M48 14C45 23 33 26 33 36C33 38 34 39.5 35 40.5C25 42 20 48.5 20 56.5C20 59 20.8 61 21.8 62.5C16 65 13 69.8 13 75.2C13 83 21.5 87.5 48 87.5C74.5 87.5 83 83 83 75.2C83 69.8 80 65 74.2 62.5C75.2 61 76 59 76 56.5C76 48.5 71 42 61 40.5C62 39.5 63 38 63 36C63 27 54 23 48 14Z"
          fill="#A67B5B"
        />
        <path d="M31 55L40 58" stroke="#2D1B0E" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M65 55L56 58" stroke="#2D1B0E" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="38" cy="64" r="4" fill="#2D1B0E" />
        <circle cx="58" cy="64" r="4" fill="#2D1B0E" />
        <path d="M41 75C44 70.5 52 70.5 55 75" stroke="#2D1B0E" strokeWidth="3" strokeLinecap="round" />
        <path d="M72 44C72 44 78 50 78 53.5C78 56.5 75.3 59 72 59C68.7 59 66 56.5 66 53.5C66 50 72 44 72 44Z" fill="#60A5FA" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 96 96" className={className} fill="none" aria-hidden="true">
      <path
        d="M48 14C45 23 33 26 33 36C33 38 34 39.5 35 40.5C25 42 20 48.5 20 56.5C20 59 20.8 61 21.8 62.5C16 65 13 69.8 13 75.2C13 83 21.5 87.5 48 87.5C74.5 87.5 83 83 83 75.2C83 69.8 80 65 74.2 62.5C75.2 61 76 59 76 56.5C76 48.5 71 42 61 40.5C62 39.5 63 38 63 36C63 27 54 23 48 14Z"
        fill="#8B5E3C"
      />
      <path
        d="M27 52C31 48 39 47 45 48"
        stroke="#C39A79"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.72"
      />
      <circle cx="37" cy="63" r="4.3" fill="#2D1B0E" />
      <circle cx="59" cy="63" r="4.3" fill="#2D1B0E" />
      <circle cx="38.4" cy="61.4" r="1.4" fill="#FFFFFF" />
      <circle cx="60.4" cy="61.4" r="1.4" fill="#FFFFFF" />
      <ellipse cx="29" cy="68" rx="4.5" ry="2.4" fill="#EBA6A6" opacity="0.75" />
      <ellipse cx="67" cy="68" rx="4.5" ry="2.4" fill="#EBA6A6" opacity="0.75" />
      <path d="M41.5 71.5C44.2 75.2 51.8 75.2 54.5 71.5" stroke="#2D1B0E" strokeWidth="3" strokeLinecap="round" />
      {mood === 'wave' && (
        <g className="mascot-wave">
          <path
            d="M75 64C81 61 86 55 85 50C84.2 46.8 79.8 47.5 78.2 51.2L73 61"
            fill="#8B5E3C"
            stroke="#5A3820"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
};
