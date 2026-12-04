const fs = require('fs');
const path = require('path');

const products = JSON.parse(fs.readFileSync(path.join(__dirname, 'generated-product-images.json'), 'utf8'));
const outputDirectory = path.resolve(__dirname, '..', '..', 'frontend', 'public', 'images', 'products');
const fallbackProducts = [
  { key: 'AIR-ISI-ULANG', name: 'Air isi ulang', category: 'air-isi-ulang', file: 'air-isi-ulang.svg' },
  { key: 'AIR-MINERAL', name: 'Air mineral', category: 'air-mineral', file: 'air-mineral.svg' },
  { key: 'AIR-KEMASAN', name: 'Air kemasan', category: 'air-kemasan', file: 'air-kemasan.svg' },
  { key: 'FILTER-AIR', name: 'Filter air', category: 'filter-air', file: 'filter-air.svg' },
  { key: 'SUMUR-BOR', name: 'Jasa sumur bor', category: 'sumur-bor', file: 'sumur-bor.svg' },
  { key: 'PAKET-MINGGUAN', name: 'Paket langganan mingguan', category: 'paket-langganan', file: 'paket-mingguan.svg' },
  { key: 'PAKET-BULANAN', name: 'Paket langganan bulanan', category: 'paket-langganan', file: 'paket-bulanan.svg' },
  { key: 'GALON-ISI-ULANG', name: 'Galon isi ulang', category: 'galon-isi-ulang', file: 'galon-isi-ulang.svg' },
  { key: 'GALON-KOSONG', name: 'Galon kosong', category: 'galon-kosong', file: 'galon-kosong.svg' },
  { key: 'DISPENSER-PORTABLE', name: 'Perlengkapan depot', category: 'perlengkapan-depot', file: 'perlengkapan-depot.svg' }
];
const palettes = [
  { bg: '#eaf8ff', light: '#b5e7f2', main: '#38a8c2', dark: '#176785', accent: '#ffc85b' },
  { bg: '#edfbf6', light: '#b7eee0', main: '#35b89b', dark: '#197c75', accent: '#f5b657' },
  { bg: '#f0f3ff', light: '#c4d2ff', main: '#657edb', dark: '#384d9e', accent: '#ffcb72' },
  { bg: '#fff5e9', light: '#ffdbad', main: '#e99b46', dark: '#a65e2d', accent: '#59c7c3' },
  { bg: '#f6f0ff', light: '#dbcbff', main: '#9271d6', dark: '#61479f', accent: '#f5b657' }
];

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[character]);
}

function jug(x, y, scale, color, empty = false) {
  const body = 'M34 22h28v12c0 5 19 7 28 20 9 12 11 25 11 43v49c0 13-9 22-22 22H17c-13 0-22-9-22-22V97c0-18 2-31 11-43 9-13 28-15 28-20z';
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="${body}" fill="url(#glass)" stroke="${color.dark}" stroke-width="3"/>
    ${empty ? '' : '<path d="M-3 100h105v46c0 13-9 22-22 22H17c-13 0-22-9-22-22z" fill="url(#water)" clip-path="url(#jugClip)"/>'}
    <path d="M34 22h28v12c0 5 19 7 28 20 9 12 11 25 11 43v49c0 13-9 22-22 22H17c-13 0-22-9-22-22V97c0-18 2-31 11-43 9-13 28-15 28-20z" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="3"/>
    <path d="M70 56c18 3 26 15 26 33v24c0 5-4 9-9 9s-9-4-9-9V90c0-7-3-10-8-12" fill="none" stroke="${color.light}" stroke-width="8" stroke-linecap="round"/>
    <path d="M35 10h26v17H35z" rx="4" fill="${color.accent}" stroke="${color.dark}" stroke-width="2"/>
    <path d="M20 70c-4 11-5 24-5 38v23" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

function smallBottle(x, y, scale, color) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="M38 20h24v13c0 5 17 7 24 18 7 10 9 22 9 38v57c0 13-8 21-21 21H26c-13 0-21-8-21-21V89c0-16 2-28 9-38 7-11 24-13 24-18z" fill="url(#glass)" stroke="${color.dark}" stroke-width="3"/>
    <path d="M7 99h82v47c0 13-8 21-21 21H26c-13 0-21-8-21-21z" fill="url(#water)"/>
    <path d="M38 8h24v18H38z" fill="${color.accent}" stroke="${color.dark}" stroke-width="2"/>
    <path d="M18 72v61" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

function cups(color) {
  return `<g class="float">
    <g transform="translate(100 80) scale(.72)" opacity=".74">
      <path d="M90 140h130l-15 230c-2 23-19 39-42 39h-16c-23 0-40-16-42-39z" fill="url(#glass)" stroke="${color.dark}" stroke-width="8"/>
      <ellipse cx="155" cy="142" rx="66" ry="19" fill="#fff" stroke="${color.dark}" stroke-width="8"/>
    </g>
    <g transform="translate(190 45) scale(.92)">
      <path d="M90 140h130l-15 230c-2 23-19 39-42 39h-16c-23 0-40-16-42-39z" fill="url(#glass)" stroke="${color.dark}" stroke-width="8"/>
      <path d="M99 270h112l-7 100c-2 23-19 39-42 39h-16c-23 0-40-16-42-39z" fill="url(#water)"/>
      <ellipse cx="155" cy="142" rx="66" ry="19" fill="#fff" stroke="${color.dark}" stroke-width="8"/>
      <path d="M114 170v156" stroke="#fff" stroke-opacity=".8" stroke-width="9" stroke-linecap="round"/>
    </g>
    <g transform="translate(300 125) scale(.64)" opacity=".84">
      <path d="M90 140h130l-15 230c-2 23-19 39-42 39h-16c-23 0-40-16-42-39z" fill="url(#glass)" stroke="${color.dark}" stroke-width="8"/>
      <ellipse cx="155" cy="142" rx="66" ry="19" fill="#fff" stroke="${color.dark}" stroke-width="8"/>
    </g>
  </g>`;
}

function bottles(color) {
  return `<g class="float">
    ${smallBottle(96, 142, .75, color)}
    ${smallBottle(194, 80, 1, color)}
    ${smallBottle(307, 151, .72, color)}
    <path d="M108 375h295" stroke="${color.dark}" stroke-opacity=".14" stroke-width="9" stroke-linecap="round"/>
  </g>`;
}

function filter(color, variant) {
  const count = variant % 2 === 0 ? 3 : 2;
  const cartridges = Array.from({ length: count }, (_, index) => {
    const x = count === 3 ? 110 + index * 105 : 155 + index * 125;
    return `<g transform="translate(${x} 0)">
      <ellipse cx="54" cy="183" rx="43" ry="17" fill="#fff" stroke="${color.dark}" stroke-width="6"/>
      <path d="M11 183v177c0 12 19 22 43 22s43-10 43-22V183z" fill="url(#glass)" stroke="${color.dark}" stroke-width="6"/>
      <path d="M18 218h72v93H18z" fill="${index === 1 ? color.accent : color.light}" opacity=".72"/>
      <ellipse cx="54" cy="360" rx="43" ry="17" fill="${color.main}" stroke="${color.dark}" stroke-width="6"/>
      <path d="M26 207v116" stroke="#fff" stroke-opacity=".8" stroke-width="7" stroke-linecap="round"/>
    </g>`;
  }).join('');
  return `<g class="float">
    <path d="M114 165h284v-43h32v61H99v-61h32z" fill="${color.dark}"/>
    ${cartridges}
    <path d="M98 400h310v30H98z" rx="10" fill="${color.dark}"/>
    <path d="M409 153c43 0 52 21 52 47v61h-24v-61c0-13-7-23-28-23z" fill="${color.main}" stroke="${color.dark}" stroke-width="6"/>
  </g>`;
}

function well(color, variant) {
  const offset = variant % 2 ? 18 : 0;
  return `<g class="float">
    <path d="M78 371h356v74H78z" rx="22" fill="#c9905b"/>
    <path d="M78 371h356v22H78z" fill="#e2b27d"/>
    <path d="M141 354 233 ${102 + offset}h45l95 252h-40l-78-198-74 198h-42l91-252z" fill="url(#metal)" stroke="${color.dark}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M231 133h48v248h-48z" fill="${color.accent}" stroke="${color.dark}" stroke-width="7"/>
    <path d="M216 374h79v81h-79z" fill="${color.main}" stroke="${color.dark}" stroke-width="7"/>
    <path d="M235 456v-84h40v84" fill="#d8f6ff" stroke="${color.dark}" stroke-width="7"/>
    <ellipse cx="255" cy="460" rx="72" ry="14" fill="${color.dark}" opacity=".24"/>
    <path d="M209 240h92M188 298h131" stroke="#fff" stroke-opacity=".8" stroke-width="9" stroke-linecap="round"/>
  </g>`;
}

function subscription(color, variant) {
  const count = 3 + variant % 3;
  const positions = count === 3
    ? [[112, 190, .8], [204, 128, 1], [298, 190, .8]]
    : [[92, 210, .68], [170, 142, .8], [254, 142, .8], [333, 210, .68], [176, 267, .62]].slice(0, count);
  const jugs = positions.map(([x, y, scale]) => jug(x, y, scale, color)).join('');
  return `<g class="float">
    <path d="M90 133h332a20 20 0 0 1 20 20v236a20 20 0 0 1-20 20H90a20 20 0 0 1-20-20V153a20 20 0 0 1 20-20z" fill="#fff" fill-opacity=".72" stroke="${color.light}" stroke-width="7"/>
    <path d="M97 151h318" stroke="${color.main}" stroke-width="12" stroke-linecap="round"/>
    ${jugs}
    <path d="M112 430h288" stroke="${color.dark}" stroke-opacity=".16" stroke-width="8" stroke-linecap="round"/>
  </g>`;
}

function equipment(color, key) {
  if (/tutup/i.test(key)) {
    return `<g class="float">
      <path d="M153 190h206v52l-23 25v130c0 34-28 62-62 62h-36c-34 0-62-28-62-62V267l-23-25z" fill="url(#glass)" stroke="${color.dark}" stroke-width="10"/>
      <path d="M163 195h186v55H163z" fill="${color.main}" stroke="${color.dark}" stroke-width="8"/>
      <path d="M181 205v35m30-35v35m30-35v35m30-35v35m30-35v35m30-35v35" stroke="#fff" stroke-opacity=".7" stroke-width="8"/>
      <path d="M195 293v111" stroke="#fff" stroke-opacity=".72" stroke-width="13" stroke-linecap="round"/>
    </g>`;
  }
  if (/segel/i.test(key)) {
    return `<g class="float">
      <path d="M256 143c70 0 126 56 126 126v85c0 37-30 67-67 67h-118c-37 0-67-30-67-67v-85c0-70 56-126 126-126z" fill="url(#glass)" stroke="${color.dark}" stroke-width="12"/>
      <path d="M256 211c33 0 59 26 59 59v48c0 18-14 32-32 32h-54c-18 0-32-14-32-32v-48c0-33 26-59 59-59z" fill="${color.bg}" stroke="${color.main}" stroke-width="11"/>
      <path d="M179 155h155v39H179z" rx="12" fill="${color.accent}" stroke="${color.dark}" stroke-width="7"/>
      <path d="M183 372h145" stroke="#fff" stroke-opacity=".75" stroke-width="10" stroke-linecap="round"/>
    </g>`;
  }
  if (/keran/i.test(key)) {
    return `<g class="float">
      <path d="M141 315h174v55H141z" rx="18" fill="url(#metal)" stroke="${color.dark}" stroke-width="10"/>
      <path d="M280 315V235c0-30 23-53 53-53h46v48h-42v85" fill="none" stroke="${color.main}" stroke-width="42" stroke-linejoin="round"/>
      <path d="M339 180v-46h86v43h-42v33" fill="none" stroke="${color.dark}" stroke-width="16" stroke-linecap="round"/>
      <path d="M168 370v65h119v-65" fill="${color.light}" stroke="${color.dark}" stroke-width="9"/>
      <path d="M384 315v28" stroke="${color.dark}" stroke-width="14" stroke-linecap="round"/>
      <path d="M384 363c-16 19-17 37 0 48 17-11 16-29 0-48z" fill="#48c8e4"/>
    </g>`;
  }
  if (/bersih/i.test(key)) {
    return `<g class="float">
      <path d="M145 171 311 337" stroke="${color.dark}" stroke-width="30" stroke-linecap="round"/>
      <path d="M138 153c28-28 71-28 99 0l44 44-99 99-44-44c-28-28-28-71 0-99z" fill="url(#glass)" stroke="${color.dark}" stroke-width="9"/>
      <path d="m163 176 95 95m-124-61 80 80m-34-125 80 80" stroke="${color.accent}" stroke-width="10" stroke-linecap="round"/>
      <path d="M290 327h102v106H290z" rx="18" fill="${color.light}" stroke="${color.dark}" stroke-width="9"/>
      <path d="M310 348h62m-62 25h62m-62 25h62" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
    </g>`;
  }
  return `<g class="float">
    <path d="M171 249h170c27 0 49 22 49 49v95c0 27-22 49-49 49H171c-27 0-49-22-49-49v-95c0-27 22-49 49-49z" fill="url(#glass)" stroke="${color.dark}" stroke-width="10"/>
    <path d="M214 219h85v30h-85z" rx="10" fill="${color.accent}" stroke="${color.dark}" stroke-width="8"/>
    <circle cx="200" cy="325" r="20" fill="${color.main}" stroke="#fff" stroke-width="7"/>
    <path d="M341 285c52 0 66 23 66 63v15" fill="none" stroke="${color.dark}" stroke-width="13" stroke-linecap="round"/>
    <path d="M173 278v125" stroke="#fff" stroke-opacity=".78" stroke-width="13" stroke-linecap="round"/>
    <path d="M414 365c-18 20-18 38 0 52 19-14 19-32 0-52z" fill="#51c9e8"/>
  </g>`;
}

function illustration(product, index) {
  const key = product.key || '';
  const details = `${key} ${product.name || ''} ${product.category || ''}`.toLowerCase();
  const color = palettes[index % palettes.length];
  if (/sumur|bor|survei/.test(details)) return well(color, index);
  if (/filter/.test(details)) return filter(color, index);
  if (/paket|langganan|mingguan|bulanan/.test(details)) return subscription(color, index);
  if (/tutup|segel|keran|bersih|dispenser/.test(details)) return equipment(color, key);
  if (/gelas/.test(details)) return cups(color);
  if (/amdk|botol|air-mineral|air-kemasan/.test(details)) return bottles(color);
  return `<g class="float">${jug(150, 100, 1.65, color, /kosong/.test(details))}</g>`;
}

function createSvg(product, index) {
  const color = palettes[index % palettes.length];
  const label = escapeXml(`${product.name} - ikon 3D animasi AIR PASTI`);
  const content = illustration(product, index);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="${label}">
  <defs>
    <linearGradient id="background" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${color.bg}"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2=".2"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="${color.light}" stop-opacity=".8"/><stop offset="1" stop-color="${color.main}" stop-opacity=".72"/></linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8ce5f1"/><stop offset=".55" stop-color="${color.main}"/><stop offset="1" stop-color="${color.dark}"/></linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2=".4"><stop stop-color="#fff"/><stop offset=".48" stop-color="#c5e0e9"/><stop offset="1" stop-color="#7399aa"/></linearGradient>
    <linearGradient id="base" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color.light}"/><stop offset="1" stop-color="${color.main}"/></linearGradient>
    <filter id="shadow" x="-35%" y="-30%" width="170%" height="180%"><feDropShadow dx="0" dy="15" stdDeviation="13" flood-color="${color.dark}" flood-opacity=".22"/></filter>
    <clipPath id="jugClip"><path d="M34 22h28v12c0 5 19 7 28 20 9 12 11 25 11 43v49c0 13-9 22-22 22H17c-13 0-22-9-22-22V97c0-18 2-31 11-43 9-13 28-15 28-20z"/></clipPath>
  </defs>
  <style>
    @keyframes float { 0%,100% { transform: translateY(0) rotate(0deg) } 50% { transform: translateY(-7px) rotate(-1deg) } }
    @keyframes glint { 0%,100% { opacity: .35 } 50% { opacity: .9 } }
    .float { transform-box: fill-box; transform-origin: center; animation: float 4.2s ease-in-out infinite }
    .glint { animation: glint 3s ease-in-out infinite }
    @media (prefers-reduced-motion: reduce) { .float, .glint { animation: none } }
  </style>
  <rect width="512" height="512" rx="44" fill="url(#background)"/>
  <circle cx="407" cy="116" r="38" fill="${color.light}" opacity=".28"/>
  <circle cx="91" cy="349" r="24" fill="${color.accent}" opacity=".18"/>
  <ellipse cx="256" cy="428" rx="150" ry="25" fill="${color.dark}" opacity=".12"/>
  <g filter="url(#shadow)">${content}</g>
  <path class="glint" d="M94 118c22-26 48-40 78-42" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>
  <path d="M398 354c12 13 16 24 9 32-9 9-22 4-28-4-7-11 3-20 19-28z" fill="#fff" opacity=".55"/>
</svg>
`;
}

fs.mkdirSync(outputDirectory, { recursive: true });
const generatedFiles = new Set();
for (const [index, product] of products.entries()) {
  const file = path.join(outputDirectory, product.file);
  fs.writeFileSync(file, createSvg(product, index), 'utf8');
  generatedFiles.add(product.file);
}
for (const [index, product] of fallbackProducts.entries()) {
  if (generatedFiles.has(product.file)) continue;
  const file = path.join(outputDirectory, product.file);
  fs.writeFileSync(file, createSvg(product, products.length + index), 'utf8');
  generatedFiles.add(product.file);
}
console.log(`Generated ${generatedFiles.size} animated 3D-style product icons in ${outputDirectory}`);