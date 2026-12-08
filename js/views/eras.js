// Épocas de la banda y sus símbolos (ilustraciones SVG originales)
export const ERAS = {
  cavern:      { id: 'cavern',      name: 'The Cavern',        years: '1962–1963', motif: 'brick',     text: 'Chaquetas de cuero, sótanos de Liverpool y Hamburgo. Rock and roll crudo y "Please Please Me".' },
  beatlemania: { id: 'beatlemania', name: 'Beatlemanía',       years: '1963–1965', motif: 'mopTops',   text: 'Trajes sin solapa, flequillos y gritos. Películas, giras mundiales y Ed Sullivan.' },
  studio:      { id: 'studio',      name: 'Años de estudio',   years: '1965–1966', motif: 'sitar',     text: 'Rubber Soul y Revolver: sitar, cintas al revés y el fin de las giras.' },
  psychedelic: { id: 'psychedelic', name: 'Psicodelia',        years: '1967–1969', motif: 'flower',    text: 'Sgt. Pepper, el Magical Mystery Tour y un submarino amarillo en Pepperland.' },
  late:        { id: 'late',        name: 'Apple y el final',  years: '1968–1970', motif: 'apple',     text: 'El Álbum Blanco, la azotea de Savile Row y el paso de cebra de Abbey Road.' },
  singles:     { id: 'singles',     name: 'Singles',           years: '1962–1970', motif: 'vinyl',     text: 'Los 45 rpm que no estaban en los álbumes.' },
};

export const eraOf = (album) => ERAS[album?.era] || ERAS.singles;

const M = {
  brick: `<svg viewBox="0 0 120 80"><g fill="none" stroke="currentColor" stroke-width="3">
    <rect x="2" y="2" width="116" height="76" rx="4"/><path d="M2 21h116M2 40h116M2 59h116M30 2v19M70 2v19M110 2v19M14 21v19M50 21v19M90 21v19M30 40v19M70 40v19M110 40v19M14 59v19M50 59v19M90 59v19"/></g></svg>`,
  mopTops: `<svg viewBox="0 0 160 80">${[0, 1, 2, 3].map((i) => `
    <g transform="translate(${10 + i * 38} 8)" fill="currentColor"><path d="M0 26 C0 6 34 6 34 26 L34 34 L28 30 L22 34 L17 30 L12 34 L6 30 L0 34Z"/>
    <ellipse cx="17" cy="36" rx="12" ry="14" fill="none" stroke="currentColor" stroke-width="3"/><path d="M3 64 Q17 52 31 64 V72 H3Z"/></g>`).join('')}</svg>`,
  sitar: `<svg viewBox="0 0 120 80" fill="none" stroke="currentColor" stroke-width="3"><circle cx="30" cy="52" r="22"/><circle cx="30" cy="52" r="8"/><path d="M46 38 L112 8"/><path d="M58 33l4 8M70 27l4 8M82 22l4 8M94 16l4 8"/><circle cx="108" cy="10" r="5"/></svg>`,
  flower: `<svg viewBox="0 0 120 80">${[[30, 40, '#e8318a'], [70, 30, '#f6c026'], [96, 54, '#2aa39a']].map(([x, y, c]) => `
    <g transform="translate(${x} ${y})">${[0, 60, 120, 180, 240, 300].map((r) => `<ellipse rx="7" ry="15" cy="-13" fill="${c}" transform="rotate(${r})"/>`).join('')}<circle r="8" fill="#ef7d22"/></g>`).join('')}</svg>`,
  apple: `<svg viewBox="0 0 120 80"><path d="M60 22 C40 10 20 24 24 46 C28 66 44 78 60 70 C76 78 92 66 96 46 C100 24 80 10 60 22Z" fill="#5aa832"/><path d="M60 22 C60 12 64 6 70 2" stroke="#4b2e17" stroke-width="4" fill="none"/><path d="M64 12 C74 2 88 6 90 10 C80 16 70 16 64 12Z" fill="#3f8a22"/><ellipse cx="44" cy="38" rx="6" ry="10" fill="#fff" opacity=".35"/></svg>`,
  vinyl: `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="38" fill="#111"/><g fill="none" stroke="#333" stroke-width="1.2"><circle cx="40" cy="40" r="32"/><circle cx="40" cy="40" r="27"/><circle cx="40" cy="40" r="22"/></g><circle cx="40" cy="40" r="14" fill="#c8102e"/><circle cx="40" cy="40" r="2.5" fill="#f4ead5"/><path d="M14 22 A32 32 0 0 1 30 10" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none"/></svg>`,
  guitar: `<svg viewBox="0 0 120 80" fill="currentColor"><path d="M28 44 C10 40 6 60 18 70 C30 80 50 74 50 60 C58 58 60 50 54 46 C58 40 50 32 42 36 C38 30 30 34 28 44Z"/><rect x="50" y="34" width="56" height="6" rx="2" transform="rotate(-24 50 34)"/><circle cx="30" cy="58" r="5" fill="#f4ead5"/></svg>`,
  submarine: `<svg viewBox="0 0 260 150">
    <g class="bubbles" fill="none" stroke="#2aa39a" stroke-width="3"><circle cx="20" cy="70" r="6"/><circle cx="8" cy="48" r="4"/><circle cx="26" cy="30" r="8"/></g>
    <path d="M40 90 C40 62 70 54 130 54 C200 54 230 66 230 90 C230 114 200 124 130 124 C70 124 40 118 40 90Z" fill="#f6c026" stroke="#151312" stroke-width="4"/>
    <path d="M110 54 V30 H160 V54" fill="#f6c026" stroke="#151312" stroke-width="4"/>
    <path d="M140 30 V10 H170" fill="none" stroke="#151312" stroke-width="4"/>
    <g fill="#2aa39a" stroke="#151312" stroke-width="3"><circle cx="90" cy="88" r="11"/><circle cx="130" cy="88" r="11"/><circle cx="170" cy="88" r="11"/><circle cx="205" cy="88" r="9"/></g>
    <path d="M230 82 L250 70 L250 110 L230 98" fill="#ef7d22" stroke="#151312" stroke-width="4"/>
    <path d="M60 124 Q70 140 84 124" fill="#e8318a" stroke="#151312" stroke-width="3"/></svg>`,
};

export function motif(name) { return M[name] || ''; }
