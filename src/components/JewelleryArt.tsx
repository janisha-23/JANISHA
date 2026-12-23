import { useState } from 'react';
import { safeUrl } from '../utils/format';

interface StudioPhotoProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
}

export function StudioPhoto({
  src,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  fallbackLabel = 'JANORA',
}: StudioPhotoProps) {
  const [failed, setFailed] = useState(false);
  const valid = safeUrl(src);

  if (!valid || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#F6F0E6] via-[#EDE3D5] to-[#E2D4C0] text-[#7A6B5D] ${className}`}
        aria-label={alt}
      >
        <div className="text-center px-4">
          <span className="font-display text-xl tracking-[0.22em] text-[#34291F]/80 block">
            JANORA
          </span>
          <span className="text-xs text-[#7A6B5D] mt-1 block">{fallbackLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#EDE3D5]/60 ${className}`}>
      <img
        src={valid}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
}

interface JewelleryVisualProps {
  illustrationKey: string;
  customImageUrl?: string | null;
  alt: string;
  className?: string;
}

// Each of the 20 JANORA pieces has a dedicated studio backdrop tone + bespoke gold SVG composition
const BACKDROP_MAP: Record<string, { bg1: string; bg2: string; accent: string }> = {
  'nk-minimal-chain': { bg1: '#FAF5EC', bg2: '#EAE0D0', accent: '#DFCEB4' },
  'nk-heart-pendant': { bg1: '#FCF7F0', bg2: '#EDE1D2', accent: '#E3D1B8' },
  'nk-classic-pendant': { bg1: '#F7F2E9', bg2: '#E7DAC7', accent: '#D8C7AE' },
  'nk-layered': { bg1: '#FBF6EE', bg2: '#EBE0D0', accent: '#DFCEB3' },
  'nk-statement': { bg1: '#F4EDE2', bg2: '#E2D4BF', accent: '#D4C0A3' },
  'rg-minimal-band': { bg1: '#FBF7F1', bg2: '#ECE2D4', accent: '#DFD0B8' },
  'rg-heart-open': { bg1: '#FAF4EB', bg2: '#EADFD0', accent: '#DECDB5' },
  'rg-stackable-trio': { bg1: '#F8F3EA', bg2: '#E8DAC6', accent: '#D9C7AD' },
  'rg-statement-dome': { bg1: '#F5EFE5', bg2: '#E3D6C3', accent: '#D5C3A8' },
  'rg-premium-wrap': { bg1: '#FBF6EE', bg2: '#E6D8C4', accent: '#D8C4A6' },
  'br-minimal-chain': { bg1: '#FAF6EE', bg2: '#ECE0CE', accent: '#DECDB2' },
  'br-heart-charm': { bg1: '#FCF7F1', bg2: '#EEE2D3', accent: '#E2D0B7' },
  'br-adjustable-slider': { bg1: '#F7F2E8', bg2: '#E6D9C7', accent: '#D8C7AE' },
  'br-tennis-style': { bg1: '#F5EFE6', bg2: '#E3D6C5', accent: '#D4C3AC' },
  'br-sculpted-cuff': { bg1: '#FBF5EB', bg2: '#E5D6C0', accent: '#D5C0A1' },
  'er-minimal-studs': { bg1: '#FAF6EF', bg2: '#ECE2D3', accent: '#DFD1BC' },
  'er-heart-studs': { bg1: '#FCF8F2', bg2: '#EDE1D1', accent: '#E1CEB4' },
  'er-classic-hoops': { bg1: '#F7F2E9', bg2: '#E8DBC9', accent: '#DAC9B0' },
  'er-huggies': { bg1: '#F6F0E6', bg2: '#E5D7C4', accent: '#D6C4AA' },
  'er-statement-drops': { bg1: '#FAF4EA', bg2: '#E4D4BE', accent: '#D4BF9F' },
};

function renderPieceArtwork(key: string) {
  switch (key) {
    case 'nk-minimal-chain':
      return (
        <g>
          <path d="M90 36 C115 190, 170 250, 200 250 C230 250, 285 190, 310 36" fill="none" stroke="url(#goldMain)" strokeWidth="2.8" strokeDasharray="5 2.4" filter="url(#softShadow)" />
          <path d="M98 36 C122 184, 173 242, 200 242 C227 242, 278 184, 302 36" fill="none" stroke="#F8E7BA" strokeWidth="0.9" opacity="0.7" />
          <circle cx="200" cy="252" r="4.5" fill="url(#goldHighlight)" filter="url(#softShadow)" />
        </g>
      );
    case 'nk-heart-pendant':
      return (
        <g>
          <path d="M94 34 C122 170, 172 216, 200 216 C228 216, 278 170, 306 34" fill="none" stroke="url(#goldMain)" strokeWidth="2.4" strokeDasharray="4.5 2" filter="url(#softShadow)" />
          <circle cx="200" cy="216" r="4.5" fill="none" stroke="url(#goldMain)" strokeWidth="2" />
          <path d="M200 266 C168 242, 165 218, 182 216 C192 215, 198 222, 200 227 C202 222, 208 215, 218 216 C235 218, 232 242, 200 266 Z" fill="url(#goldRich)" filter="url(#softShadow)" />
          <path d="M181 224 C174 228, 176 239, 188 249" fill="none" stroke="#FFF4D2" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
        </g>
      );
    case 'nk-classic-pendant':
      return (
        <g>
          <path d="M96 32 C124 168, 174 214, 200 214 C226 214, 276 168, 304 32" fill="none" stroke="url(#goldMain)" strokeWidth="2.3" strokeDasharray="4 2" filter="url(#softShadow)" />
          <circle cx="200" cy="244" r="24" fill="none" stroke="url(#goldRich)" strokeWidth="9" filter="url(#softShadow)" />
          <circle cx="200" cy="244" r="24" fill="none" stroke="#FFF2CB" strokeWidth="1.5" opacity="0.7" />
        </g>
      );
    case 'nk-layered':
      return (
        <g>
          <path d="M88 30 C122 152, 168 184, 200 184 C232 184, 278 152, 312 30" fill="none" stroke="url(#goldMain)" strokeWidth="2.1" strokeDasharray="4 2" filter="url(#softShadow)" />
          <circle cx="200" cy="190" r="6" fill="url(#crystal)" stroke="url(#goldMain)" strokeWidth="2" filter="url(#softShadow)" />
          <path d="M74 30 C110 202, 164 252, 200 252 C236 252, 290 202, 326 30" fill="none" stroke="url(#goldMain)" strokeWidth="2.6" strokeDasharray="5 2" filter="url(#softShadow)" />
          <circle cx="200" cy="274" r="21" fill="url(#goldRich)" filter="url(#softShadow)" />
          <circle cx="200" cy="274" r="14" fill="none" stroke="#FFF1C7" strokeWidth="1" opacity="0.65" />
          <circle cx="192" cy="266" r="4" fill="#FFF7DE" opacity="0.55" />
        </g>
      );
    case 'nk-statement':
      return (
        <g filter="url(#softShadow)">
          <path d="M88 92 C110 232, 154 276, 200 276 C246 276, 290 232, 312 92 L292 88 C276 208, 240 248, 200 248 C160 248, 124 208, 108 88 Z" fill="url(#goldRich)" />
          <path d="M104 114 C124 216, 162 255, 200 255 C238 255, 276 216, 296 114" fill="none" stroke="#FFF4D1" strokeWidth="2.2" opacity="0.7" />
          <path d="M138 232 C164 256, 184 264, 200 264" fill="none" stroke="#8C6B2D" strokeWidth="1.2" opacity="0.45" />
        </g>
      );
    case 'rg-minimal-band':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="212" rx="76" ry="38" fill="none" stroke="url(#goldDark)" strokeWidth="16" />
          <ellipse cx="200" cy="204" rx="76" ry="38" fill="none" stroke="url(#goldRich)" strokeWidth="14" />
          <path d="M138 188 C158 164, 236 162, 262 186" fill="none" stroke="#FFF5D6" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
        </g>
      );
    case 'rg-heart-open':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="218" rx="68" ry="34" fill="none" stroke="url(#goldRich)" strokeWidth="9" />
          <path d="M200 218 C168 188, 164 150, 184 148 C194 147, 198 155, 200 162 C202 155, 206 147, 216 148 C236 150, 232 188, 200 218 Z" fill="none" stroke="url(#goldRich)" strokeWidth="8.5" strokeLinejoin="round" />
          <path d="M180 156 C173 163, 177 180, 190 194" fill="none" stroke="#FFF4D2" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </g>
      );
    case 'rg-stackable-trio':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="172" cy="186" rx="58" ry="26" fill="none" stroke="url(#goldMain)" strokeWidth="7" transform="rotate(-10 172 186)" />
          <ellipse cx="212" cy="216" rx="62" ry="28" fill="none" stroke="url(#goldRich)" strokeWidth="8" transform="rotate(6 212 216)" />
          <ellipse cx="188" cy="244" rx="58" ry="24" fill="none" stroke="url(#goldMain)" strokeWidth="6" strokeDasharray="7 3" transform="rotate(-4 188 244)" />
          <path d="M168 196 C192 188, 224 188, 250 202" fill="none" stroke="#FFF4D2" strokeWidth="2" opacity="0.8" />
        </g>
      );
    case 'rg-statement-dome':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="226" rx="66" ry="30" fill="none" stroke="url(#goldDark)" strokeWidth="14" />
          <path d="M126 206 C132 152, 268 152, 274 206 C256 226, 144 226, 126 206 Z" fill="url(#goldRich)" />
          <path d="M150 178 C178 162, 222 162, 250 178" fill="none" stroke="#FFF5D9" strokeWidth="4" strokeLinecap="round" opacity="0.78" />
        </g>
      );
    case 'rg-premium-wrap':
      return (
        <g filter="url(#softShadow)">
          <path d="M134 226 C126 168, 200 132, 232 166 C256 192, 174 206, 166 172 C160 144, 240 128, 266 184 C282 222, 238 258, 178 252" fill="none" stroke="url(#goldRich)" strokeWidth="11" strokeLinecap="round" />
          <path d="M142 184 C162 154, 208 148, 230 168" fill="none" stroke="#FFF6D8" strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
        </g>
      );
    case 'br-minimal-chain':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="205" rx="92" ry="62" fill="none" stroke="url(#goldRich)" strokeWidth="5.5" strokeDasharray="9 3.5" transform="rotate(-14 200 205)" />
          <circle cx="276" cy="166" r="6" fill="url(#goldHighlight)" />
          <path d="M276 166 L298 146" stroke="url(#goldMain)" strokeWidth="3.5" strokeDasharray="5 2" />
          <ellipse cx="200" cy="205" rx="88" ry="58" fill="none" stroke="#FFF4D2" strokeWidth="1" opacity="0.6" transform="rotate(-14 200 205)" />
        </g>
      );
    case 'br-heart-charm':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="200" rx="90" ry="56" fill="none" stroke="url(#goldMain)" strokeWidth="5" strokeDasharray="8 3" transform="rotate(-8 200 200)" />
          <path d="M150 264 C138 254, 138 244, 145 243 C149 243, 150 247, 150 249 C150 247, 152 243, 156 243 C163 244, 162 254, 150 264 Z" fill="url(#goldRich)" />
          <path d="M204 274 C191 262, 190 251, 198 250 C202 250, 203 254, 204 257 C205 254, 206 250, 210 250 C218 251, 217 262, 204 274 Z" fill="url(#goldRich)" />
          <path d="M256 256 C244 246, 244 236, 250 235 C254 235, 255 239, 256 241 C256 239, 258 235, 261 235 C268 236, 268 246, 256 256 Z" fill="url(#goldRich)" />
        </g>
      );
    case 'br-adjustable-slider':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="196" rx="88" ry="56" fill="none" stroke="url(#goldRich)" strokeWidth="5.5" />
          <circle cx="200" cy="252" r="10.5" fill="url(#goldRich)" />
          <path d="M194 258 L174 294" stroke="url(#goldMain)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M206 258 L226 294" stroke="url(#goldMain)" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="172" cy="296" r="4.5" fill="url(#goldHighlight)" />
          <circle cx="228" cy="296" r="4.5" fill="url(#goldHighlight)" />
        </g>
      );
    case 'br-tennis-style':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="200" cy="205" rx="92" ry="58" fill="none" stroke="url(#goldRich)" strokeWidth="10" transform="rotate(-12 200 205)" />
          {Array.from({ length: 24 }).map((_, idx) => {
            const angle = (idx / 24) * Math.PI * 2;
            const x = 200 + Math.cos(angle) * 92;
            const y = 205 + Math.sin(angle) * 58;
            return (
              <circle
                key={idx}
                cx={x}
                cy={y}
                r="4.2"
                fill="url(#crystal)"
                stroke="#B89146"
                strokeWidth="0.9"
                transform={`rotate(-12 200 205)`}
              />
            );
          })}
        </g>
      );
    case 'br-sculpted-cuff':
      return (
        <g filter="url(#softShadow)">
          <path d="M148 258 C88 232, 92 152, 176 138 C264 124, 308 168, 294 222 C284 252, 258 262, 240 258" fill="none" stroke="url(#goldDark)" strokeWidth="19" strokeLinecap="round" />
          <path d="M148 252 C88 226, 92 146, 176 132 C264 118, 308 162, 294 216 C284 246, 258 256, 240 252" fill="none" stroke="url(#goldRich)" strokeWidth="16" strokeLinecap="round" />
          <path d="M132 168 C164 134, 232 128, 272 158" fill="none" stroke="#FFF6DA" strokeWidth="3.5" strokeLinecap="round" opacity="0.82" />
        </g>
      );
    case 'er-minimal-studs':
      return (
        <g filter="url(#softShadow)">
          <circle cx="152" cy="200" r="32" fill="url(#goldRich)" />
          <circle cx="141" cy="188" r="10" fill="#FFF7DE" opacity="0.72" />
          <circle cx="248" cy="216" r="32" fill="url(#goldRich)" />
          <circle cx="237" cy="204" r="10" fill="#FFF7DE" opacity="0.72" />
        </g>
      );
    case 'er-heart-studs':
      return (
        <g filter="url(#softShadow)">
          <path d="M150 236 C110 206, 108 172, 130 169 C142 168, 148 177, 150 184 C152 177, 158 168, 170 169 C192 172, 190 206, 150 236 Z" fill="url(#goldRich)" />
          <path d="M130 181 C122 187, 125 200, 136 212" fill="none" stroke="#FFF5D4" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
          <path d="M250 248 C210 218, 208 184, 230 181 C242 180, 248 189, 250 196 C252 189, 258 180, 270 181 C292 184, 290 218, 250 248 Z" fill="url(#goldRich)" />
          <path d="M230 193 C222 199, 225 212, 236 224" fill="none" stroke="#FFF5D4" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
        </g>
      );
    case 'er-classic-hoops':
      return (
        <g filter="url(#softShadow)">
          <circle cx="152" cy="202" r="46" fill="none" stroke="url(#goldRich)" strokeWidth="14" />
          <path d="M118 178 C130 162, 154 156, 174 166" fill="none" stroke="#FFF5D6" strokeWidth="3" strokeLinecap="round" opacity="0.82" />
          <circle cx="246" cy="216" r="46" fill="none" stroke="url(#goldRich)" strokeWidth="14" />
          <path d="M212 192 C224 176, 248 170, 268 180" fill="none" stroke="#FFF5D6" strokeWidth="3" strokeLinecap="round" opacity="0.82" />
        </g>
      );
    case 'er-huggies':
      return (
        <g filter="url(#softShadow)">
          <ellipse cx="156" cy="204" rx="32" ry="40" fill="none" stroke="url(#goldRich)" strokeWidth="20" />
          <ellipse cx="156" cy="204" rx="32" ry="40" fill="none" stroke="#FFF5D6" strokeWidth="2.5" strokeDasharray="34 190" opacity="0.85" />
          <ellipse cx="244" cy="214" rx="32" ry="40" fill="none" stroke="url(#goldRich)" strokeWidth="20" />
          <ellipse cx="244" cy="214" rx="32" ry="40" fill="none" stroke="#FFF5D6" strokeWidth="2.5" strokeDasharray="34 190" opacity="0.85" />
        </g>
      );
    case 'er-statement-drops':
    default:
      return (
        <g filter="url(#softShadow)">
          <path d="M150 118 C150 96, 166 96, 166 116 C166 130, 154 146, 152 162" fill="none" stroke="url(#goldMain)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M152 166 C132 214, 122 238, 128 260 C134 282, 170 282, 176 260 C182 238, 172 214, 152 166 Z" fill="url(#goldRich)" />
          <path d="M140 226 C135 246, 138 260, 146 268" fill="none" stroke="#FFF6DA" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          <path d="M244 128 C244 106, 260 106, 260 126 C260 140, 248 156, 246 172" fill="none" stroke="url(#goldMain)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M246 176 C226 224, 216 248, 222 270 C228 292, 264 292, 270 270 C276 248, 266 224, 246 176 Z" fill="url(#goldRich)" />
          <path d="M234 236 C229 256, 232 270, 240 278" fill="none" stroke="#FFF6DA" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
        </g>
      );
  }
}

export function JewelleryVisual({
  illustrationKey,
  customImageUrl,
  alt,
  className = '',
}: JewelleryVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const validCustom = safeUrl(customImageUrl);

  if (validCustom && !imgFailed) {
    return (
      <div className={`overflow-hidden bg-[#F6F0E6] ${className}`}>
        <img
          src={validCustom}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const tone = BACKDROP_MAP[illustrationKey] || {
    bg1: '#FAF5EC',
    bg2: '#EAE0D0',
    accent: '#DFCEB4',
  };
  const uid = illustrationKey.replace(/[^a-z0-9]/gi, '');

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(155deg, ${tone.bg1} 0%, ${tone.bg2} 100%)`,
      }}
      role="img"
      aria-label={alt}
    >
      <svg
        viewBox="0 0 400 400"
        className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="goldMain" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E4C882" />
            <stop offset="45%" stopColor="#C6A15B" />
            <stop offset="100%" stopColor="#9A7634" />
          </linearGradient>
          <linearGradient id="goldRich" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#F0D898" />
            <stop offset="32%" stopColor="#C9A258" />
            <stop offset="68%" stopColor="#B0893E" />
            <stop offset="100%" stopColor="#8C6A29" />
          </linearGradient>
          <linearGradient id="goldDark" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A6823F" />
            <stop offset="100%" stopColor="#6D511F" />
          </linearGradient>
          <radialGradient id="goldHighlight" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFF6DC" />
            <stop offset="60%" stopColor="#C6A15B" />
            <stop offset="100%" stopColor="#8E6B2C" />
          </radialGradient>
          <radialGradient id="crystal" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#F1EFE9" />
            <stop offset="100%" stopColor="#C9C4BA" />
          </radialGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
            <stop offset="100%" stopColor={tone.bg2} stopOpacity="0" />
          </radialGradient>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="12" stdDeviation="9" floodColor="#34291F" floodOpacity="0.16" />
          </filter>
        </defs>

        {/* Subtle editorial stone shadow plane & spotlight */}
        <circle cx="200" cy="188" r="158" fill={`url(#glow-${uid})`} />
        <ellipse cx="200" cy="304" rx="110" ry="18" fill={tone.accent} opacity="0.45" />
        <rect x="0" y="330" width="400" height="70" fill="#FFFFFF" opacity="0.18" />

        {renderPieceArtwork(illustrationKey)}
      </svg>
    </div>
  );
}
