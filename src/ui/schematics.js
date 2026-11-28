// Crisp inline SVG CAD schematics displayed inside unswapped [SWAP IMAGE] trays
// so every collapsible slot looks intentional with zero broken image placeholders.

export function getSchematicMarkup(type) {
  switch (type) {
    case 'nidar':
      return `
        <svg viewBox="0 0 320 128" class="schematic-svg" aria-hidden="true">
          <defs>
            <pattern id="grid-nidar" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(56,189,248,0.12)" stroke-width="0.6"/>
            </pattern>
          </defs>
          <rect width="320" height="128" fill="url(#grid-nidar)" />
          <g stroke="#FF5A1F" stroke-width="1.3" fill="none">
            <rect x="44" y="34" width="94" height="58" rx="4" stroke-dasharray="3 2"/>
            <circle cx="91" cy="63" r="14"/>
            <line x1="65" y1="34" x2="52" y2="20"/>
            <line x1="117" y1="34" x2="130" y2="20"/>
            <circle cx="52" cy="20" r="10" stroke="#38BDF8"/>
            <circle cx="130" cy="20" r="10" stroke="#38BDF8"/>
          </g>
          <g stroke="#38BDF8" stroke-width="1.2" fill="none">
            <rect x="178" y="30" width="98" height="64" rx="4"/>
            <path d="M 196 74 L 227 52 L 258 74 Z"/>
            <line x1="192" y1="38" x2="262" y2="38" stroke-dasharray="4 3"/>
          </g>
          <text x="50" y="110" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="8">SURVEILLANCE UAV // OPTIC POD</text>
          <text x="184" y="110" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="8">LOGISTICS UAV // PAYLOAD DROP</text>
        </svg>
      `;
    case 'cfd':
      return `
        <svg viewBox="0 0 320 128" class="schematic-svg" aria-hidden="true">
          <defs>
            <pattern id="grid-cfd" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(56,189,248,0.12)" stroke-width="0.6"/>
            </pattern>
          </defs>
          <rect width="320" height="128" fill="url(#grid-cfd)" />
          <path d="M 12 34 C 90 34, 118 22, 160 22 C 204 22, 232 42, 308 44" fill="none" stroke="#38BDF8" stroke-width="1.4"/>
          <path d="M 12 52 C 92 52, 120 38, 160 38 C 205 38, 228 62, 308 66" fill="none" stroke="#7DD3FC" stroke-width="1.2"/>
          <path d="M 12 76 C 92 76, 120 90, 160 90 C 205 90, 232 76, 308 82" fill="none" stroke="#38BDF8" stroke-width="1.2"/>
          <path d="M 12 96 C 96 96, 124 106, 160 106 C 204 106, 236 92, 308 96" fill="none" stroke="rgba(56,189,248,0.55)" stroke-width="1"/>
          <circle cx="158" cy="64" r="21" fill="rgba(255,90,31,0.14)" stroke="#FF5A1F" stroke-width="1.5"/>
          <path d="M 146 47 C 154 60, 162 68, 170 81" fill="none" stroke="#FF5A1F" stroke-width="1.4" stroke-dasharray="3 2"/>
          <text x="16" y="18" fill="#38BDF8" font-family="JetBrains Mono, monospace" font-size="8">BOUNDARY LAYER &amp; MAGNUS WAKE // Re_c</text>
          <text x="188" y="118" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="8">SEAM / DIMPLE SEPARATION</text>
        </svg>
      `;
    case 'steam':
      return `
        <svg viewBox="0 0 320 128" class="schematic-svg" aria-hidden="true">
          <defs>
            <pattern id="grid-steam" width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M 16 0 L 0 0 0 16" fill="none" stroke="rgba(56,189,248,0.12)" stroke-width="0.6"/>
            </pattern>
          </defs>
          <rect width="320" height="128" fill="url(#grid-steam)" />
          <line x1="160" y1="10" x2="160" y2="118" stroke="#38BDF8" stroke-width="1" stroke-dasharray="4 3"/>
          <rect x="136" y="18" width="48" height="18" fill="none" stroke="#FF5A1F" stroke-width="1.3"/>
          <rect x="142" y="44" width="36" height="26" fill="none" stroke="#E2E8F0" stroke-width="1.2"/>
          <line x1="160" y1="70" x2="160" y2="92" stroke="#38BDF8" stroke-width="2"/>
          <circle cx="160" cy="98" r="14" fill="none" stroke="#FF5A1F" stroke-width="1.3"/>
          <circle cx="96" cy="98" r="16" fill="none" stroke="#94A3B8" stroke-width="1.1" stroke-dasharray="3 2"/>
          <line x1="112" y1="98" x2="146" y2="98" stroke="#38BDF8" stroke-width="1" stroke-dasharray="2 2"/>
          <text x="14" y="22" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="8">INVENTOR .IAM // 50+ PARTS</text>
          <text x="196" y="114" fill="#38BDF8" font-family="JetBrains Mono, monospace" font-size="8">FITMENT &amp; CLEARANCE</text>
        </svg>
      `;
    case 'event':
      return `
        <svg viewBox="0 0 320 112" class="schematic-svg" aria-hidden="true">
          <rect width="320" height="112" fill="rgba(7,10,15,0.65)" />
          <rect x="16" y="16" width="288" height="80" rx="4" fill="none" stroke="rgba(255,90,31,0.45)" stroke-dasharray="4 3"/>
          <path d="M 44 74 L 92 40 L 146 62 L 208 28 L 272 54" fill="none" stroke="#38BDF8" stroke-width="1.5"/>
          <circle cx="92" cy="40" r="3.5" fill="#FF5A1F"/>
          <circle cx="208" cy="28" r="3.5" fill="#FF5A1F"/>
          <text x="28" y="34" fill="#F8FAFC" font-family="JetBrains Mono, monospace" font-size="8.5">NIRMITI CADATHON // 46 COMPETITORS</text>
          <text x="28" y="88" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="8">DTU • NSUT • GGSIPU • G.L. BAJAJ • SOLIDWORKS</text>
        </svg>
      `;
    default:
      return `
        <svg viewBox="0 0 320 112" class="schematic-svg" aria-hidden="true">
          <rect width="320" height="112" fill="rgba(7,10,15,0.65)" />
          <rect x="16" y="16" width="288" height="80" rx="4" fill="none" stroke="rgba(56,189,248,0.45)" stroke-dasharray="4 3"/>
          <polygon points="84,74 116,32 148,74" fill="none" stroke="#FF5A1F" stroke-width="1.3"/>
          <rect x="174" y="34" width="52" height="38" fill="none" stroke="#38BDF8" stroke-width="1.3"/>
          <text x="28" y="34" fill="#F8FAFC" font-family="JetBrains Mono, monospace" font-size="8.5">FUSION 360 // HANDS-ON MENTORSHIP</text>
          <text x="28" y="88" fill="#94A3B8" font-family="JetBrains Mono, monospace" font-size="8">20+ UNDERGRADS • DESIGN TO PROTOTYPE</text>
        </svg>
      `;
  }
}
