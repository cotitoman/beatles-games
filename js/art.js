// Ilustraciones originales en SVG: escenario, bombo, fundas de los juegos y paso de cebra.
// En la fuente Bootle la "T" mayúscula es la T caída del logo: por eso se escribe "BeaTles".

const INK = '#111';

// ---------- Cabezas con flequillo ----------
const HAIR = 'M8 47 C1 10 17 3 30 3 C43 3 59 10 52 47 L47 47 L46 33 C38 37 22 37 14 33 L13 47Z';
const FACE = 'M13 30H47V46C47 60 38 68 30 68C22 68 13 60 13 46Z';
const BODY = 'M0 92C2 78 18 75 30 75C42 75 58 78 60 92Z';

function head({ gaze = 0, mouth = 'flat', back = false, skin = '#f2f2f0', hair = INK } = {}) {
  if (back) return `<path d="${BODY}" fill="${hair}"/><path d="M25 62h10v14H25z" fill="${skin}"/><path d="M7 48C0 8 18 3 30 3S60 8 53 48C52 60 42 66 30 66S8 60 7 48Z" fill="${hair}"/>`;
  const m = { flat: 'M24 59Q30 60 36 59', smile: 'M22 57Q30 65 38 57', oh: 'M27 59a3 3.4 0 1 0 6 0a3 3.4 0 1 0-6 0' }[mouth];
  return `<path d="${BODY}" fill="${hair}"/><path d="M24 62h12v12l-6 8-6-8z" fill="${skin}"/><path d="M28.5 79h3l1.5 13h-6z" fill="${hair}"/>
    <path d="${FACE}" fill="${skin}"/><path d="${HAIR}" fill="${hair}"/>
    <g fill="${hair}"><ellipse cx="${22 + gaze}" cy="44" rx="2.3" ry="1.9"/><ellipse cx="${38 + gaze}" cy="44" rx="2.3" ry="1.9"/></g>
    <path d="M18 40Q22 37.5 26 40M34 40Q38 37.5 42 40M30 45l-2 8h3.5${m}" fill="none" stroke="${hair}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------- Fundas de disco de cada juego (300 × 300) ----------
const sleeve = (bg, body) => `<svg viewBox="0 0 300 300" aria-hidden="true"><rect width="300" height="300" fill="${bg}"/>${body}</svg>`;

// Cuatro rostros a media luz sobre negro
function halfLight() {
  const one = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="${FACE}" fill="#dcdcd8"/><path d="${HAIR}" fill="#000"/><path d="M30 34C31 46 27 52 32 56C29 60 31 66 30 70H52V30H30Z" fill="#0b0b0b"/>
    <path d="M9 44C4 12 18 5 29 5" fill="none" stroke="#6d6d6a" stroke-width="1.6"/>
    <ellipse cx="22" cy="44" rx="2.3" ry="1.9" fill="#0b0b0b"/><path d="M18 40Q22 37.5 26 40M24 59Q27 60 30 59.6" fill="none" stroke="#0b0b0b" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M14 82Q24 74 32 82" fill="none" stroke="#3c3c3a" stroke-width="2"/></g>`;
  return sleeve('#0b0b0b', one(14, 22, 1.65) + one(102, 12, 1.65) + one(190, 22, 1.65) + one(176, 158, 1.65));
}

// Tira de fotogramas: una película contra el reloj
function contactSheet() {
  const f = [
    [{ gaze: 0 }, { gaze: 3 }, { mouth: 'oh' }, { gaze: -3 }, { mouth: 'smile' }],
    [{ gaze: -3 }, { mouth: 'smile' }, { back: true }, { gaze: 2, mouth: 'smile' }, { gaze: -2 }],
    [{ mouth: 'oh' }, { gaze: -2 }, { gaze: 3, mouth: 'smile' }, { mouth: 'flat' }, { gaze: 3, mouth: 'oh' }],
    [{ mouth: 'smile' }, { gaze: 3 }, { gaze: -3 }, { mouth: 'oh' }, { back: true }],
  ];
  return sleeve('#1c4f9c', f.map((row, r) => row.map((o, c) => {
    const x = 8 + c * 57.4, y = 9 + r * 72;
    return `<svg x="${x}" y="${y}" width="54" height="66" viewBox="-4 -6 68 84" preserveAspectRatio="xMidYMid slice"><rect x="-10" y="-10" width="90" height="110" fill="#fff"/>${head({ ...o, skin: '#fff' })}</svg>`;
  }).join('')).join(''));
}

// Una melena a tinta que enmarca la pregunta
function inkHair() {
  let d = '';
  for (let i = 0; i < 17; i++) {
    const y = 16 + i * 3.2;
    const a = 108 - i * 1.5, b = 8 + i * 5.2, e = -14 + i * 7.1;
    d += `M150 ${y}C${a} ${6 + i * 5} ${b} ${48 + i * 8} ${e} 304`;
    d += `M150 ${y}C${300 - a} ${6 + i * 5} ${300 - b} ${48 + i * 8} ${300 - e} 304`;
  }
  return sleeve('#fff', `<path d="${d}" fill="none" stroke="${INK}" stroke-width="3.1"/>
    <text x="150" y="268" text-anchor="middle" class="art-type" font-size="190" fill="${INK}">?</text>`);
}

// Cuatro casacas de satén; los galones son los huecos por rellenar
function tunics() {
  const colors = ['#ddc91f', '#2a9fd6', '#e9532b', '#e5448f'];
  return sleeve('#111', colors.map((c, i) => `
    <g transform="translate(${i * 75} 0)"><rect width="75" height="300" fill="${c}"/><path d="M0 0H75V30C60 44 15 44 0 30Z" fill="#111" opacity=".16"/>
      <path d="M37.5 38V300" stroke="#111" stroke-width="1.5" opacity=".45"/>
      ${[70, 116, 162, 208, 254].map((y) => `<path d="M12 ${y}h51" stroke="#f7e7ae" stroke-width="9" stroke-linecap="round"/><path d="M12 ${y}h51" stroke="#a87b1c" stroke-width="1.6" stroke-dasharray="3 3"/>
        <circle cx="37.5" cy="${y}" r="6.5" fill="#f0c64a" stroke="#8a6313" stroke-width="1.5"/>`).join('')}</g>`).join(''));
}

// Funda blanca con el título apenas en relieve: hay que adivinarlo
function blankWhite() {
  const t = (dx, dy, fill) => `<text x="${150 + dx}" y="${176 + dy}" text-anchor="middle" class="art-type" font-size="37" fill="${fill}">¿Qué canción es?</text>`;
  return sleeve('#fdfdfc', `<g transform="rotate(-4 150 170)">${t(1.4, 1.6, '#c9c9c6')}${t(-1, -1, '#fff')}${t(0, 0, '#f1f1ef')}</g>`);
}

// La manzana del sello: lo que viene
function appleLabel() {
  return sleeve('#101210', `<g transform="translate(-30 30) scale(3)"><path d="M60 22C40 10 20 24 24 46C28 66 44 78 60 70C76 78 92 66 96 46C100 24 80 10 60 22Z" fill="#4f9d2f"/>
    <path d="M60 22C76 12 96 22 96 44C96 66 76 78 60 70C84 66 88 34 60 22Z" fill="#2f6d1b"/><path d="M60 24C60 14 63 8 69 3" stroke="#5a3a1d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M36 32C30 38 30 48 33 54" stroke="#d6f0b4" stroke-width="4" fill="none" stroke-linecap="round"/></g>`);
}

export const SLEEVES = { cancion: halfLight, contrarreloj: contactSheet, trivia: inkHair, completa: tunics, porletra: blankWhite, pronto: appleLabel };

// ---------- Escenario: flechas que apuntan al bombo ----------
export function stageArrows() {
  // [ángulo, distancia de la punta al centro, largo, ancho, color]
  const arrows = [
    [0, 270, 620, 120, '#fff'], [180, 270, 620, 120, '#fff'],
    [33, 285, 620, 104, '#8f9596'], [147, 285, 620, 104, '#8f9596'], [-33, 285, 620, 104, '#8f9596'], [213, 285, 620, 104, '#8f9596'],
    [-66, 290, 400, 84, '#fff'], [246, 290, 400, 84, '#fff'],
  ];
  return `<svg class="stage-arrows" viewBox="0 0 1600 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${arrows.map(([deg, d, len, w, c], i) => `<g transform="translate(800 280) rotate(${deg})"><path class="arrow" style="--i:${i}" fill="${c}"
      d="M${d} 0L${d + w} ${-w}V${-w * .48}H${d + len}V${w * .48}H${d + w}V${w}Z"/></g>`).join('')}</svg>`;
}

// ---------- Bombo ----------
export function bassDrum() {
  const claws = Array.from({ length: 10 }, (_, i) => `<g transform="rotate(${18 + i * 36} 200 200)"><rect x="191" y="1" width="18" height="34" rx="3" fill="#c9cccc" stroke="#55595a" stroke-width="1.5"/><path d="M200 4v22" stroke="#7b8081" stroke-width="3"/></g>`).join('');
  return `<svg class="bass-drum" viewBox="0 0 400 400" role="img" aria-label="The Beatles Games">
    <circle cx="200" cy="200" r="192" fill="#1a1b1c"/><circle cx="200" cy="200" r="186" fill="none" stroke="#3d4142" stroke-width="10" stroke-dasharray="3 7 9 4 2 11"/>
    <circle cx="200" cy="200" r="172" fill="#f8f7f3" stroke="#b9bdbd" stroke-width="9"/><circle cx="200" cy="200" r="166" fill="none" stroke="#6b7071" stroke-width="1.5"/>
    ${claws}
    <g class="art-type" fill="${INK}" text-anchor="middle"><text x="200" y="142" font-size="44">the</text><text x="200" y="226" font-size="74">BeaTles</text><text x="200" y="286" font-size="44">games</text></g></svg>`;
}

// ---------- Paso de cebra ----------
export function crossing() {
  const who = [['#f3f3f0', '#5b3a22'], ['#17181a', '#17120f'], ['#7d8288', '#17120f'], ['#3f6ea3', '#2a1b12']];
  return who.map(([suit, hair], i) => `<svg class="walker" style="--i:${i}" viewBox="0 0 60 110">
    <g class="leg back"><path d="M27 60L20 104H31L35 62Z" fill="${suit}" stroke="#111" stroke-opacity=".35"/></g>
    <g class="leg front"><path d="M25 60L28 104H39L36 60Z" fill="${suit}" stroke="#111" stroke-opacity=".35"/></g>
    <path d="M22 28C18 40 19 54 20 66H41C42 52 42 38 38 28Z" fill="${suit}" stroke="#111" stroke-opacity=".35"/>
    <g class="arm"><path d="M27 31L24 62H30L34 32Z" fill="${suit}" stroke="#111" stroke-opacity=".45"/></g>
    <path d="M25 8H37V20C37 26 27 27 25 21Z" fill="#e3b994"/><path d="M20 25C17 4 27 1 32 2C38 2 41 7 39 12C35 9 32 10 31 14C31 20 30 24 27 27Z" fill="${hair}"/></svg>`).join('');
}
