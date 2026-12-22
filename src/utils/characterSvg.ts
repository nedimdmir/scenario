import type { CharacterDesign } from '../types/project.ts';

export function defaultCharacterDesign(isTr = true): CharacterDesign {
  return {
    build: 'average',
    skinColor: '#e5b899',
    faceShape: 'oval',
    hairStyle: 'short',
    hairColor: '#1f2937',
    eyeStyle: 'calm',
    eyeColor: '#38bdf8',
    facialMark: 'none',
    outfit: 'jacket',
    outfitPrimary: '#334155',
    outfitSecondary: '#f5b44b',
    accessory: 'none',
    bgStyle: 'studio',
    palette: ['#f5b44b', '#334155', '#38bdf8', '#0f172a'],
    traits: isTr
      ? [
          { label: 'Cesaret', value: 7 },
          { label: 'Zeka', value: 8 },
          { label: 'Empati', value: 6 },
          { label: 'Güç', value: 5 },
          { label: 'Karizma', value: 6 },
          { label: 'Kurnazlık', value: 7 },
        ]
      : [
          { label: 'Courage', value: 7 },
          { label: 'Intellect', value: 8 },
          { label: 'Empathy', value: 6 },
          { label: 'Strength', value: 5 },
          { label: 'Charisma', value: 6 },
          { label: 'Cunning', value: 7 },
        ],
    arcAct1: '',
    arcAct2: '',
    arcAct3: '',
  };
}

function getBg(bg: CharacterDesign['bgStyle']): [string, string] {
  switch (bg) {
    case 'amber': return ['#2d1b0e', '#78350f'];
    case 'cyber': return ['#0b132b', '#1e3a8a'];
    case 'forest': return ['#0b1f1a', '#065f46'];
    case 'crimson': return ['#2b0b12', '#7f1d1d'];
    case 'noir': return ['#0a0b0e', '#27272a'];
    case 'studio':
    default: return ['#151a28', '#2a334a'];
  }
}

export function renderCharacterSvg(d: CharacterDesign): string {
  const [bg1, bg2] = getBg(d.bgStyle);
  const shoulderW = d.build === 'slim' ? 68 : d.build === 'broad' ? 104 : d.build === 'athletic' ? 92 : 80;
  const faceRx = d.faceShape === 'round' ? 44 : d.faceShape === 'angular' ? 38 : d.faceShape === 'heart' ? 41 : 40;
  const faceRy = d.faceShape === 'round' ? 44 : 49;

  // Background hair layer (for long/ponytail/bun)
  let hairBack = '';
  if (d.hairStyle === 'long') {
    hairBack = `<path d="M${160 - faceRx - 8} 125 Q${160 - faceRx - 20} 230 ${160 - faceRx + 6} 265 L${160 + faceRx - 6} 265 Q${160 + faceRx + 20} 230 ${160 + faceRx + 8} 125 Z" fill="${d.hairColor}"/>`;
  } else if (d.hairStyle === 'bob') {
    hairBack = `<path d="M${160 - faceRx - 10} 125 Q${160 - faceRx - 14} 190 ${160 - faceRx - 4} 210 L${160 + faceRx + 4} 210 Q${160 + faceRx + 14} 190 ${160 + faceRx + 10} 125 Z" fill="${d.hairColor}"/>`;
  } else if (d.hairStyle === 'bun') {
    hairBack = `<circle cx="160" cy="70" r="24" fill="${d.hairColor}"/>`;
  } else if (d.hairStyle === 'ponytail') {
    hairBack = `<path d="M196 104 Q236 120 228 215 Q214 218 206 196 Q208 148 186 124 Z" fill="${d.hairColor}"/>`;
  }

  // Front hair layer
  let hairFront = '';
  if (d.hairStyle === 'short') {
    hairFront = `<path d="M${160 - faceRx - 2} 126 Q160 64 ${160 + faceRx + 2} 126 Q160 98 ${160 - faceRx - 2} 126 Z" fill="${d.hairColor}"/>`;
  } else if (d.hairStyle === 'curly') {
    hairFront = `<g fill="${d.hairColor}">
      <circle cx="122" cy="108" r="18"/><circle cx="142" cy="92" r="20"/><circle cx="168" cy="88" r="21"/><circle cx="192" cy="100" r="19"/><circle cx="204" cy="120" r="15"/>
    </g>`;
  } else if (d.hairStyle === 'mohawk') {
    hairFront = `<path d="M142 104 L160 54 L178 104 Q160 96 142 104 Z" fill="${d.hairColor}"/>`;
  } else if (d.hairStyle !== 'bald') {
    hairFront = `<path d="M${160 - faceRx - 3} 128 Q160 66 ${160 + faceRx + 3} 128 Q182 96 154 96 Q128 96 ${160 - faceRx - 3} 128 Z" fill="${d.hairColor}"/>`;
  }

  // Outfit path (extended cleanly for 4:5 Instagram vertical portrait)
  let outfitSvg = `<path d="M${160 - shoulderW - 14} 400 L${160 - shoulderW} 274 C${160 - shoulderW} 214 ${160 + shoulderW} 214 ${160 + shoulderW} 274 L${160 + shoulderW + 14} 400 Z" fill="${d.outfitPrimary}"/>`;
  if (d.outfit === 'jacket') {
    outfitSvg += `<path d="M142 222 L160 326 L178 222 Z" fill="#111827"/>
    <path d="M126 226 L152 340" stroke="${d.outfitSecondary}" stroke-width="5" stroke-linecap="round"/>
    <path d="M194 226 L168 340" stroke="${d.outfitSecondary}" stroke-width="5" stroke-linecap="round"/>`;
  } else if (d.outfit === 'coat') {
    outfitSvg += `<path d="M128 214 L142 400 L178 400 L192 214 Z" fill="#0f172a"/>
    <path d="M126 218 L152 272 L144 290 L118 228 Z" fill="${d.outfitSecondary}"/>
    <path d="M194 218 L168 272 L176 290 L202 228 Z" fill="${d.outfitSecondary}"/>`;
  } else if (d.outfit === 'armor') {
    outfitSvg += `<path d="M104 232 L160 250 L216 232 L204 360 L160 384 L116 360 Z" fill="${d.outfitPrimary}" stroke="${d.outfitSecondary}" stroke-width="4"/>
    <line x1="160" y1="250" x2="160" y2="380" stroke="${d.outfitSecondary}" stroke-width="3"/>`;
  } else if (d.outfit === 'suit') {
    outfitSvg += `<path d="M142 218 L160 340 L178 218 Z" fill="#f8fafc"/>
    <path d="M156 232 L164 232 L169 348 L160 364 L151 348 Z" fill="${d.outfitSecondary}"/>`;
  } else if (d.outfit === 'robe') {
    outfitSvg += `<path d="M116 216 L160 330 L204 216" fill="none" stroke="${d.outfitSecondary}" stroke-width="8"/>`;
  } else if (d.outfit === 'hoodie') {
    outfitSvg += `<path d="M120 220 Q160 248 200 220" fill="none" stroke="${d.outfitSecondary}" stroke-width="10" stroke-linecap="round"/>
    <line x1="148" y1="234" x2="148" y2="312" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>
    <line x1="172" y1="234" x2="172" y2="312" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>`;
  } else if (d.outfit === 'tunic') {
    outfitSvg += `<path d="M122 232 Q160 252 198 232" fill="none" stroke="${d.outfitSecondary}" stroke-width="4"/>
    <rect x="82" y="346" width="156" height="14" rx="4" fill="${d.outfitSecondary}" opacity="0.85"/>`;
  }

  // Accessories
  let accSvg = '';
  if (d.accessory === 'scarf') {
    accSvg = `<path d="M122 206 Q160 236 198 206 L204 234 Q160 258 116 234 Z" fill="${d.outfitSecondary}"/>`;
  } else if (d.accessory === 'necklace') {
    accSvg = `<path d="M138 208 Q160 242 182 208" fill="none" stroke="#fbbf24" stroke-width="2.5"/><circle cx="160" cy="231" r="6" fill="#38bdf8" stroke="#fbbf24" stroke-width="2"/>`;
  } else if (d.accessory === 'badge') {
    accSvg = `<polygon points="186,254 196,260 196,272 186,278 176,272 176,260" fill="#f5b44b" stroke="#0f172a" stroke-width="1.5"/>`;
  } else if (d.accessory === 'headset') {
    accSvg = `<path d="M112 134 Q110 80 160 80 Q210 80 208 134" fill="none" stroke="#cbd5e1" stroke-width="5"/>
    <rect x="108" y="128" width="12" height="28" rx="5" fill="#334155"/>
    <rect x="200" y="128" width="12" height="28" rx="5" fill="#334155"/>
    <path d="M206 148 Q198 176 172 176" fill="none" stroke="#cbd5e1" stroke-width="3"/>`;
  } else if (d.accessory === 'crown') {
    accSvg = `<path d="M128 96 L136 68 L150 86 L160 62 L170 86 L184 68 L192 96 Z" fill="#f5b44b" stroke="#92400e" stroke-width="2"/>`;
  } else if (d.accessory === 'cloak') {
    accSvg = `<path d="M${160 - shoulderW - 18} 400 L${160 - shoulderW + 10} 214 Q160 198 ${160 + shoulderW - 10} 214 L${160 + shoulderW + 18} 400 Z" fill="#1e1b4b" opacity="0.58"/>`;
  }

  // Eyes
  let eyesSvg = '';
  if (d.eyeStyle === 'cyber') {
    eyesSvg = `<circle cx="143" cy="142" r="6" fill="#0f172a"/><circle cx="143" cy="142" r="3.5" fill="${d.eyeColor}"/>
    <circle cx="177" cy="142" r="6" fill="#0f172a"/><circle cx="177" cy="142" r="3.5" fill="${d.eyeColor}"/>`;
  } else if (d.eyeStyle === 'sharp') {
    eyesSvg = `<path d="M134 140 L151 143 L137 146 Z" fill="#0f172a"/><circle cx="143" cy="143" r="3" fill="${d.eyeColor}"/>
    <path d="M186 140 L169 143 L183 146 Z" fill="#0f172a"/><circle cx="177" cy="143" r="3" fill="${d.eyeColor}"/>`;
  } else if (d.eyeStyle === 'wide') {
    eyesSvg = `<ellipse cx="143" cy="142" rx="7" ry="6" fill="#fff"/><circle cx="143" cy="142" r="3.8" fill="${d.eyeColor}"/><circle cx="143" cy="142" r="1.8" fill="#0f172a"/>
    <ellipse cx="177" cy="142" rx="7" ry="6" fill="#fff"/><circle cx="177" cy="142" r="3.8" fill="${d.eyeColor}"/><circle cx="177" cy="142" r="1.8" fill="#0f172a"/>`;
  } else {
    eyesSvg = `<ellipse cx="143" cy="142" rx="5.5" ry="4" fill="#fff"/><circle cx="143" cy="142" r="3" fill="${d.eyeColor}"/>
    <ellipse cx="177" cy="142" rx="5.5" ry="4" fill="#fff"/><circle cx="177" cy="142" r="3" fill="${d.eyeColor}"/>`;
  }

  // Facial marks
  let markSvg = '';
  if (d.facialMark === 'scar') {
    markSvg = `<path d="M134 128 L142 158" stroke="#991b1b" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>`;
  } else if (d.facialMark === 'beard') {
    markSvg = `<path d="M122 152 Q122 198 160 202 Q198 198 198 152 Q186 176 160 176 Q134 176 122 152 Z" fill="${d.hairColor}"/>`;
  } else if (d.facialMark === 'stubble') {
    markSvg = `<path d="M126 160 Q160 198 194 160" fill="none" stroke="${d.hairColor}" stroke-width="10" opacity="0.28" stroke-linecap="round"/>`;
  } else if (d.facialMark === 'glasses') {
    markSvg = `<g fill="none" stroke="#e2e8f0" stroke-width="2.5">
      <rect x="130" y="133" width="24" height="17" rx="4"/>
      <rect x="166" y="133" width="24" height="17" rx="4"/>
      <line x1="154" y1="141" x2="166" y2="141"/>
    </g>`;
  } else if (d.facialMark === 'visor') {
    markSvg = `<rect x="122" y="132" width="76" height="20" rx="6" fill="${d.eyeColor}" opacity="0.72" stroke="#e2e8f0" stroke-width="2"/>`;
  } else if (d.facialMark === 'freckles') {
    markSvg = `<g fill="#854d0e" opacity="0.45">
      <circle cx="136" cy="156" r="1.5"/><circle cx="141" cy="159" r="1.3"/><circle cx="132" cy="160" r="1.2"/>
      <circle cx="184" cy="156" r="1.5"/><circle cx="179" cy="159" r="1.3"/><circle cx="188" cy="160" r="1.2"/>
    </g>`;
  }

  // Face shape path
  const faceShape =
    d.faceShape === 'angular'
      ? `<polygon points="120,118 200,118 195,168 160,194 125,168" fill="${d.skinColor}"/>`
      : d.faceShape === 'heart'
      ? `<path d="M120 120 Q160 88 200 120 Q196 172 160 194 Q124 172 120 120 Z" fill="${d.skinColor}"/>`
      : `<ellipse cx="160" cy="144" rx="${faceRx}" ry="${faceRy}" fill="${d.skinColor}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="320" height="400" fill="url(#bg)"/>
  <circle cx="160" cy="146" r="118" fill="rgba(255,255,255,0.05)"/>
  ${hairBack}
  <rect x="145" y="182" width="30" height="44" rx="10" fill="${d.skinColor}"/>
  <path d="M145 182 Q160 202 175 182 Z" fill="rgba(0,0,0,0.14)"/>
  ${outfitSvg}
  ${accSvg}
  <circle cx="${160 - faceRx}" cy="144" r="8" fill="${d.skinColor}"/>
  <circle cx="${160 + faceRx}" cy="144" r="8" fill="${d.skinColor}"/>
  ${faceShape}
  <line x1="133" y1="131" x2="152" y2="132" stroke="${d.hairColor}" stroke-width="3.5" stroke-linecap="round"/>
  <line x1="187" y1="131" x2="168" y2="132" stroke="${d.hairColor}" stroke-width="3.5" stroke-linecap="round"/>
  ${eyesSvg}
  <path d="M158 148 L156 161 Q160 164 164 161" fill="none" stroke="rgba(0,0,0,0.22)" stroke-width="2" stroke-linecap="round"/>
  <path d="M148 174 Q160 180 172 174" fill="none" stroke="rgba(0,0,0,0.38)" stroke-width="2.5" stroke-linecap="round"/>
  ${markSvg}
  ${hairFront}
</svg>`;
}

export function characterSvgToDataUrl(d: CharacterDesign): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderCharacterSvg(d))}`;
}
