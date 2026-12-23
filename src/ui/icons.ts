/** Small hand-made pictures, 48 by 48. */
const circle = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, color: string, width = 4) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const petals = (x: number, y: number, r: number, count: number, size: number, fill: string) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return circle(+(x + Math.sin(a) * r).toFixed(1), +(y - Math.cos(a) * r).toFixed(1), size, fill);
  }).join('');
const INK = '#5b4636';
const GOLD = '#ffc93c';
const LEAF = '#5fb548';
const BLUE = '#38a8e0';
const RED = '#e4572e';
const can = (x = 0) =>
  line(`M${28 + x} 17a8 8 0 0 1 10 9`, '#2b86a8', 3) + path(`M${14 + x} 18h18l3 22h-24z`, '#4cc9f0') + line(`M${13 + x} 28L${4 + x} 18`, '#4cc9f0', 5);
const shirt = (fill: string) => path('M16 8l-12 8 5 9 5-3v18h20V22l5 3 5-9-12-8a8 6 0 0 1-16 0z', fill);
const pad = path('M14 15h20c7 0 10 8 11 15 1 6-5 8-9 3l-3-4H15l-3 4c-4 5-10 3-9-3 1-7 4-15 11-15z', '#6b7a8f') + line('M15 19v7M11.500 22.500h7', '#fff', 3) + circle(33, 20, 2.500, GOLD) + circle(37, 25, 2.500, RED);

const ICONS = {
  carrot: path('M24 6c-3 3-3 8 0 12 3-4 3-9 0-12zM15 9c0 5 3 9 8 10-1-6-4-9-8-10zM33 9c-4 1-7 4-8 10 5-1 8-5 8-10z', LEAF) + path('M14 20c4-4 16-4 20 0 0 9-6 19-10 24-4-5-10-15-10-24z', '#f58220') + line('M19 26h6M24 33h4', '#d96a10', 2),
  sunflower: petals(24, 24, 13, 10, 6.500, '#ffd02e') + circle(24, 24, 10, '#6b4226'),
  strawberry: path('M24 44C14 38 8 28 10 19c4-6 24-6 28 0 2 9-4 19-14 25z', '#e63946') + path('M24 18l-10-4 7-2 3-7 3 7 7 2z', LEAF) + [[18, 24], [30, 24], [24, 30], [20, 34], [29, 34]].map(([x, y]) => circle(x!, y!, 1.500, '#ffe08a')).join(''),
  wheat: line('M24 45V18', '#c99a2e', 3) + [[24, 8, 0], [17, 15, -35], [31, 15, 35], [17, 24, -35], [31, 24, 35], [17, 33, -35], [31, 33, 35]].map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="4" ry="7" fill="#f0c04a" stroke="#c99a2e" stroke-width="1.500" transform="rotate(${a} ${x} ${y})"/>`).join(''),
  bread: path('M5 26c0-11 8-15 19-15s19 4 19 15c0 4-2 5-3 6v7H8v-7c-1-1-3-2-3-6z', '#c9803a') + path('M9 26c0-8 7-11 15-11s15 3 15 11c0 3-2 4-3 5v5H12v-5c-1-1-3-2-3-5z', '#eab069') + line('M17 20l4 5M25 19l4 5M33 21l2 4', '#c9803a', 3),
  cookies: circle(18, 20, 14, '#d99a52') + circle(32, 32, 13, '#e5ad68') + [[12, 17], [20, 13], [22, 23], [14, 26], [28, 29], [36, 27], [37, 36], [29, 38]].map(([x, y]) => circle(x!, y!, 2.200, '#6b4226')).join(''),
  carrotCake: path('M5 22L30 10l13 12v18H5z', '#d98a3d') + path('M5 22L30 10l13 12z', '#fff3dc') + path('M5 27h38v5H5z', '#fff3dc') + path('M24 8h6l-2 11h-3z', '#f58220') + line('M27 8V3M27 8l4-4M27 8l-4-4', LEAF, 2.500),
  strawberryTart: path('M5 25h38l-6 16H11z', '#d99a52') + `<ellipse cx="24" cy="25" rx="20" ry="7" fill="#fff3dc"/>` + [[13, 21], [24, 18], [35, 21], [19, 26], [30, 26]].map(([x, y]) => circle(x!, y!, 5, '#e63946') + circle(x! - 1.5, y! - 1.5, 1.200, '#ffb3b8')).join(''),
  pizza: path('M4 12c12-8 28-8 40 0L24 45z', '#d99a52') + path('M9 16c10-5 20-5 30 0L24 40z', '#ffd45e') + [[18, 19], [30, 19], [24, 28]].map(([x, y]) => circle(x!, y!, 4, '#e23b2e')).join('') + [[24, 17], [19, 26], [28, 34]].map(([x, y]) => circle(x!, y!, 1.700, LEAF)).join(''),
  pumpkinPie: path('M4 24h40l-6 16H10z', '#c9803a') + `<ellipse cx="24" cy="24" rx="20" ry="9" fill="#dba05a"/><ellipse cx="24" cy="23" rx="15" ry="6" fill="#f08a24"/>` + circle(24, 21, 5, '#fff') + circle(24, 18, 3, '#fff'),
  bakery: path('M7 22h34v21H7z', '#ffe9c9') + path('M3 23L24 5l21 18z', '#b5653a') + path('M14 27h20c4 0 4 6 1 7v5H13v-5c-3-1-3-7 1-7z', '#d9924a') + line('M19 29l2 4M25 29l2 4', '#fff3dc', 2.500),
  rainbow: line('M6 38a18 18 0 0 1 36 0', RED, 5) + line('M11 38a13 13 0 0 1 26 0', GOLD, 5) + line('M16 38a8 8 0 0 1 16 0', LEAF, 5) + line('M21 38a3 3 0 0 1 6 0', BLUE, 5),
  tomato: circle(24, 28, 16, '#e23b2e') + `<ellipse cx="17" cy="23" rx="4" ry="3" fill="#ff8a75"/>` + path('M24 16l-11-3 7-2 4-7 4 7 7 2z', LEAF) + path('M24 15l-6 6 6-2 6 2z', LEAF),
  watermelon: path('M3 16a21 21 0 0 0 42 0z', '#3f8f3a') + path('M7 16a17 17 0 0 0 34 0z', '#e9f5c9') + path('M10 16a14 14 0 0 0 28 0z', '#f0445a') + [[17, 20], [24, 21], [31, 20], [20, 25.5], [28, 25.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.300" ry="2" fill="#3a2a20"/>`).join(''),
  pumpkin: path('M22 6h5v9h-5z', '#3f8f3a') + `<ellipse cx="14" cy="28" rx="10" ry="13" fill="#e56f10"/><ellipse cx="34" cy="28" rx="10" ry="13" fill="#e56f10"/><ellipse cx="24" cy="28" rx="10" ry="15" fill="#f7821b"/>`,
  sprinkler: path('M20 24h8v14h-8z', '#8d99ae') + path('M13 38h22v5H13z', '#5c6b7a') + line('M12 21h24', '#4cc9f0', 6) + circle(24, 21, 4, GOLD) + [[6, 14], [12, 9], [36, 9], [42, 14], [4, 22], [44, 22]].map(([x, y]) => circle(x!, y!, 2.500, BLUE)).join(''),
  chicken: path('M10 22c0 14 7 20 16 20s15-7 15-16c0-3-1-6-3-8-3 5-7 6-11 5-3-9-6-14-11-14S9 14 10 22z', '#fff') + path('M11 12c-3-6 2-9 4-6 1-4 6-3 5 1 3 0 3 4 0 5z', RED) + path('M10 17l-7 3 7 3z', '#f58220') + circle(15, 16, 2, INK) + line('M22 42v4M29 42v4', '#f58220', 3) + line('M24 29c3 5 9 4 11 0', '#e7d3ad', 3),
  bunny: path('M15 20C9 4 14 1 17 3c4 3 5 10 5 15zM33 20C39 4 34 1 31 3c-4 3-5 10-5 15z', '#e9dcd0') + path('M17 16c-3-7-2-10 0-9 2 2 2 6 2 9zM31 16c3-7 2-10 0-9-2 2-2 6-2 9z', '#ffb3c6') + circle(24, 30, 15, '#e9dcd0') + circle(18, 27, 2.500, INK) + circle(30, 27, 2.500, INK) + path('M21 32h6l-3 3.500z', '#ff8fab') + line('M24 36v2M20 39a5 4 0 0 0 8 0', INK, 2),
  capybara: circle(12, 14, 5, '#8a5a35') + circle(36, 14, 5, '#8a5a35') + `<rect x="7" y="11" width="34" height="33" rx="14" fill="#b07a4a"/><rect x="13" y="26" width="22" height="16" rx="7" fill="#8a5a35"/>` + circle(15, 22, 2.500, INK) + circle(33, 22, 2.500, INK) + line('M20 31h1M27 31h1', INK, 3) + line('M20 37a5 3 0 0 0 8 0', INK, 2) + circle(24, 7, 6, '#f58220') + path('M24 3c1-3 5-3 6-1-1 2-4 3-6 1z', LEAF),
  fence: line('M3 21h42M3 33h42', '#c98a4b', 5) + [10, 24, 38].map((x) => path(`M${x - 4} 12l4-6 4 6v31h-8z`, '#dba768')).join(''),
  egg: path('M24 2c11 0 18 16 18 26a18 18 0 0 1-36 0C6 18 13 2 24 2z', '#d3a86c') + path('M24 5c9 0 15 14 15 23a15 15 0 0 1-30 0C9 19 15 5 24 5z', '#fff6e4') + line('M17 20c1-4 3-7 5-8', '#fff', 4) + [[29, 22], [19, 32], [30, 34]].map(([x, y]) => circle(x!, y!, 2, '#e3c49a')).join(''),
  wool: petals(24, 25, 11, 8, 10.500, '#a996cf') + petals(24, 25, 11, 8, 7.500, '#f3ecff') + circle(24, 25, 11, '#fff') + line('M18 23a6 6 0 0 1 12 1 4 4 0 0 1-8 1', '#cdbfe6', 3),
  animalStore: path('M6 22L24 8l18 14v21H6z', '#d9694f') + path('M2 23L24 4l22 19-4 4L24 12 6 27z', '#fff3dc') + circle(24, 33, 6, '#fff') + [[15, 27], [21, 23], [27, 23], [33, 27]].map(([x, y]) => circle(x!, y!, 3, '#fff')).join(''),
  come: path('M8 30c0-6 10-6 10 0 0 5-2 9-5 9s-5-4-5-9zM26 20c0-6 10-6 10 0 0 5-2 9-5 9s-5-4-5-9z', '#a86f3f') + line('M36 40c6 0 8-6 6-12M38 31l4-4 4 4', '#f3a712', 4),
  stay: path('M8 34c5-6 27-6 32 0v7H8z', LEAF) + line('M24 5v20M16 18l8 8 8-8', '#f3a712', 6),
  sit: line('M14 6v22h20v14M14 28v14', '#a86f3f', 5) + line('M29 6v13M23 13l6 7 6-7', '#f3a712', 4),
  decoBox: path('M6 18h36v24H6z', '#c98a4b') + path('M3 12h42v9H3z', '#dba768') + petals(24, 9, 5, 5, 3.500, '#ff8fab') + circle(24, 9, 3, GOLD) + path('M20 26l4-3 4 3 0 5-4 3-4-3z', '#ff6b8b'),
  decoCart: path('M8 22h32v12H8z', '#c98a4b') + path('M4 8h40l-3 10H7z', '#5fb548') + path('M14 8h7l-1 10h-7zM28 8h7l1 10h-7z', '#fff') + line('M9 17v8M39 17v8', '#a86f3f', 3) + circle(16, 38, 6, '#7d4f2b') + circle(33, 38, 6, '#7d4f2b') + circle(16, 38, 2, GOLD) + circle(33, 38, 2, GOLD),
  flowerBed: path('M4 32h40v10H4z', '#a86f3f') + line('M12 32v-9M24 32V20M36 32v-9', LEAF, 3) + petals(12, 19, 5, 6, 3, RED) + petals(24, 15, 5, 6, 3, GOLD) + petals(36, 19, 5, 6, 3, '#b79cff') + circle(12, 19, 2.500, '#fff') + circle(24, 15, 2.500, '#fff') + circle(36, 19, 2.500, '#fff'),
  bush: circle(15, 29, 12, '#4f9a40') + circle(33, 29, 12, '#4f9a40') + circle(24, 21, 13, LEAF) + [[14, 27], [25, 16], [34, 27], [24, 31]].map(([x, y]) => circle(x!, y!, 3, '#ff8fab')).join(''),
  smallTree: path('M21 28h6v15h-6z', '#7d4f2b') + circle(24, 18, 14, LEAF) + [[18, 14], [29, 13], [24, 23]].map(([x, y]) => circle(x!, y!, 3, RED)).join(''),
  steppingStones: [[14, 14, 9, 6], [32, 23, 10, 7], [17, 36, 11, 7]].map(([x, y, a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#9aa5b1"/><ellipse cx="${x}" cy="${y! - 2}" rx="${a! - 1}" ry="${b! - 1}" fill="#c3ccd6"/>`).join(''),
  bench: line('M7 14h34M7 21h34', '#c98a4b', 5) + line('M5 30h38', '#dba768', 6) + line('M10 14v28M38 14v28', '#7d4f2b', 4),
  picnicTable: line('M7 17h34', '#dba768', 6) + line('M3 29h42', '#c98a4b', 5) + line('M17 18L10 42M31 18l7 24', '#7d4f2b', 4),
  swing: line('M10 43L15 6h18l5 37', '#7d4f2b', 4) + line('M20 7v24M29 7v24', '#8d99ae', 2.500) + line('M17 32h15', RED, 5),
  lantern: line('M24 24v18M16 43h16', '#4a5568', 4) + path('M15 11h18l-3 16H18z', '#ffe08a') + path('M13 11l11-8 11 8z', '#4a5568') + circle(24, 19, 4, '#fff'),
  stringLights: line('M6 43V8M42 43V8', '#7d4f2b', 4) + line('M6 10c10 12 26 12 36 0', INK, 2.500) + [[13, 18, RED], [21, 21, GOLD], [29, 21, BLUE], [36, 17, LEAF]].map(([x, y, c]) => circle(Number(x), Number(y), 4, String(c))).join(''),
  campfire: line('M9 40l30-7M9 33l30 7', '#7d4f2b', 6) + path('M24 4c10 10 12 15 10 22-2 9-18 9-20 0-1-5 2-8 5-10 1 3 2 4 4 5 1-6-1-10 1-17z', '#f58220') + path('M24 17c5 5 6 8 5 11-1 5-9 5-10 0 0-3 3-5 5-11z', GOLD),
  fountain: path('M4 30h40l-5 13H9z', '#9aa5b1') + `<ellipse cx="24" cy="30" rx="20" ry="5" fill="#5cc4e8"/>` + path('M21 14h6v16h-6z', '#c3ccd6') + line('M24 12c-2-8-12-6-13 6M24 12c2-8 12-6 13 6', '#7fd6f5', 4),
  scarecrow: line('M24 20v25M8 25h32', '#7d4f2b', 4) + path('M15 22h18l2 15H13z', RED) + circle(24, 14, 8, '#f0d080') + path('M10 9h28l-6-1-3-7H19l-3 7z', '#c98a4b') + circle(21, 14, 1.500, INK) + circle(27, 14, 1.500, INK) + line('M21 18h6', INK, 1.500),
  balloonArch: [[6, 41, RED], [6, 31, GOLD], [9, 21, LEAF], [16, 12, BLUE], [26, 9, '#ff8fab'], [35, 14, GOLD], [41, 23, RED], [43, 33, BLUE], [43, 42, LEAF]].map(([x, y, c]) => circle(Number(x), Number(y), 5.500, String(c))).join(''),
  snowman: circle(24, 34, 12, '#dfe9f5') + circle(24, 33, 11, '#fff') + circle(24, 16, 9, '#dfe9f5') + circle(24, 15.500, 8, '#fff') + path('M16 6h16v3H16zM19 0h10v7H19z', INK) + path('M24 16l9 2-9 2z', '#f58220') + circle(21, 14, 1.500, INK) + circle(27, 14, 1.500, INK) + line('M17 24h14M29 24v8', RED, 4),
  trough: path('M4 20h40l-5 18H9z', '#a86f3f') + `<ellipse cx="24" cy="20" rx="20" ry="5" fill="#5cc4e8"/>` + line('M12 38v5M36 38v5', '#7d4f2b', 4) + line('M9 29h30', '#7d4f2b', 2),
  hutch: path('M8 22h32v21H8z', '#dba768') + path('M3 24L24 6l21 18z', RED) + path('M17 43V33a7 7 0 0 1 14 0v10z', '#5b3a22') + path('M17 40h14v3H17z', '#f0c850'),
  gnome: path('M12 24L24 1l12 23z', RED) + circle(24, 25, 8, '#f6cba6') + path('M14 27h20c0 9-5 14-10 17-5-3-10-8-10-17z', '#fff') + circle(24, 27, 3, '#e8a07a') + path('M12 38h24v7H12z', '#3a6ea5') + path('M16 33h16l-8 11z', '#fff'),
  goldenCapybara: path('M9 40h30v6H9z', '#8d99ae') + `<rect x="9" y="12" width="30" height="28" rx="12" fill="#f3b21a"/><rect x="14" y="24" width="20" height="14" rx="6" fill="#d9920f"/>` + circle(12, 14, 4, '#d9920f') + circle(36, 14, 4, '#d9920f') + circle(17, 21, 2, INK) + circle(31, 21, 2, INK) + path('M24 2l2 5 5 0-4 3 1 5-4-3-4 3 1-5-4-3 5 0z', '#fff3b0'),
  can: can(2),
  bigCan: can(4) + [[4, 10], [10, 8], [3, 25]].map(([x, y]) => circle(x!, y!, 3, BLUE)).join(''),
  bigField: [[4, 6], [26, 6], [4, 27], [26, 27]].map(([x, y]) => `<rect x="${x}" y="${y}" width="18" height="17" rx="3" fill="#a06a3f"/>` + line(`M${x! + 9} ${y! + 13}v-7M${x! + 9} ${y! + 9}l4-4`, LEAF, 3)).join(''),
  wideField: [2, 17.500, 33].flatMap((x) => [8, 25].map((y) => `<rect x="${x}" y="${y}" width="13" height="15" rx="3" fill="#a06a3f"/>` + line(`M${x + 6.5} ${y + 11}v-6M${x + 6.5} ${y + 8}l3-3`, LEAF, 2.500))).join(''),
  hugeField: [2, 17.500, 33].flatMap((x) => [2, 17.500, 33].map((y) => `<rect x="${x}" y="${y}" width="13" height="13" rx="3" fill="#a06a3f"/>` + line(`M${x + 6.5} ${y + 10}v-6M${x + 6.5} ${y + 7}l3-3`, LEAF, 2.500))).join(''),
  seedBag: path('M13 14h22l4 26c-8 4-22 4-30 0z', '#d9a566') + path('M15 6l18 0-3 9H18z', '#c08a4a') + line('M16 15h16', RED, 3) + [[18, 27], [25, 24], [30, 30], [22, 34]].map(([x, y]) => circle(x!, y!, 2.500, '#6b4226')).join(''),
  coin: circle(24, 24, 19, '#e09f1f') + circle(24, 24, 15.500, GOLD) + path('M24 13l3.300 7 7.700 1-5.600 5.300 1.400 7.700-6.800-3.700-6.800 3.700 1.400-7.700L13 21l7.700-1z', '#fff3b0'),
  basket: line('M12 22a12 13 0 0 1 24 0', '#a86f3f') + path('M6 21h36l-5 21H11z', '#c98a4b') + line('M12 28h24M13 35h22', '#a86f3f', 2.500),
  drop: path('M24 5c8 11 13 17 13 25a13 13 0 0 1-26 0c0-8 5-14 13-25z', BLUE) + path('M17 30a7 7 0 0 0 7 7', 'none') + line('M17 30a7 7 0 0 0 5 7', '#fff', 3),
  sprout: path('M23 26h3v16h-3z', LEAF) + path('M24 28C10 28 8 18 8 12c10 0 16 6 16 16zM25 24c0-9 6-14 15-14 0 8-4 14-15 14z', LEAF),
  shop: path('M7 20h34v22H7z', '#fff3dc') + path('M4 8h40l2 12H2z', RED) + path('M12 8h8l-1 12h-9zM28 8h8l2 12h-9z', '#fff') + path('M19 28h10v14H19z', '#a86f3f'),
  ideas: path('M20 30h8l3 14H17z', '#7d4f2b') + circle(14, 23, 10, '#6bbb5b') + circle(34, 23, 10, '#6bbb5b') + circle(24, 15, 12, '#7cc96a') + circle(15, 22, 3.500, '#ff8fab') + circle(25, 13, 3.500, GOLD) + circle(33, 23, 3.500, '#4cc9f0'),
  bed: path('M31 6a16 16 0 1 0 11 25A15 15 0 0 1 31 6z', '#f5d76e') + line('M33 14h7l-7 8h7', '#8fa6ff', 3),
  wardrobe: shirt('#d95d8a') + path('M24 20l2 4 4.500.500-3.300 3 1 4.500-4.200-2.300-4.200 2.300 1-4.500-3.300-3 4.500-.500z', GOLD),
  talk: path('M6 8h36a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H24l-10 9v-9H6a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3z', '#fff') + [14, 24, 34].map((x) => circle(x, 21, 3.500, INK)).join(''),
  hand: line('M15 24V11M22 22V7M29 22V9M36 26V15', '#f6cba6', 6) + path('M12 22h27v8c0 9-6 14-13 14-8 0-14-7-19-16 2-4 5-3 8 1z', '#f6cba6'),
  heart: path('M24 42C8 31 4 23 6 15 9 5 21 6 24 14 27 6 39 5 42 15c2 8-2 16-18 27z', '#ff6b8b'),
  plus: line('M24 9v30M9 24h30', LEAF, 9),
  dice: `<rect x="7" y="7" width="34" height="34" rx="8" fill="#7b5ea7"/>` + [[16, 16], [32, 16], [24, 24], [16, 32], [32, 32]].map(([x, y]) => circle(x!, y!, 3.500, '#fff')).join(''),
  tick: circle(24, 24, 20, LEAF) + line('M14 25l7 7 13-15', '#fff', 6),
  back: circle(24, 24, 20, '#f3a712') + line('M33 24H15M22 16l-8 8 8 8', '#fff', 5),
  giveBack: line('M38 30a14 14 0 1 1-4-14', '#f3a712', 6) + path('M40 6v15H25z', '#f3a712'),
  play: circle(24, 24, 20, LEAF) + path('M19 14l16 10-16 10z', '#fff'),
  leave: path('M8 5h22v38H8z', '#a86f3f') + circle(25, 25, 2.500, GOLD) + line('M33 24h11M39 18l6 6-6 6', RED, 4),
  music: line('M18 36V11l20-4v24', INK, 4) + circle(13, 36, 6, '#7b5ea7') + circle(33, 32, 6, '#7b5ea7'),
  sound: path('M6 18h9l11-9v30l-11-9H6z', '#3a6ea5') + line('M32 17a10 10 0 0 1 0 14M37 11a18 18 0 0 1 0 26', '#3a6ea5', 4),
  home: path('M4 24L24 6l20 18-4 4L24 14 8 28z', RED) + path('M10 26L24 14l14 12v16H10z', '#fff0d2') + path('M20 29h9v13h-9z', '#2a9d8f'),
  gear: petals(24, 24, 15, 8, 5, '#8d99ae') + circle(24, 24, 14, '#8d99ae') + circle(24, 24, 6, '#fff'),
  sad: path('M12 38a10 10 0 0 1 0-19 13 13 0 0 1 25-1 10 10 0 0 1 0 20z', '#b8c4d4') + circle(19, 26, 2.500, INK) + circle(29, 26, 2.500, INK) + line('M19 34a6 5 0 0 1 10 0', INK, 3),
  pad,
  padLost: pad + line('M7 7l34 34', RED, 5),
  notSaving: path('M6 6h30l6 6v30H6z', '#8d99ae') + path('M13 6h18v12H13zM12 26h24v16H12z', '#fff') + line('M8 8l32 32', RED, 5),
  sun: petals(24, 24, 17, 8, 3.500, '#ffb52e') + circle(24, 24, 11.500, GOLD),
  moon: path('M31 5a19 19 0 1 0 12 27A17 17 0 0 1 31 5z', '#f5e6a8'),
  skin: circle(24, 24, 18, '#e8b088') + line('M16 28a9 8 0 0 0 16 0', INK, 3) + circle(18, 20, 2.500, INK) + circle(30, 20, 2.500, INK),
  face: circle(24, 24, 18, '#ffe08a') + line('M14 21a4 4 0 0 1 7 0M27 21a4 4 0 0 1 7 0', INK, 3) + path('M15 27h18a9 10 0 0 1-18 0z', '#b3423a'),
  hair: circle(24, 27, 14, '#f6cba6') + path('M8 28C6 12 16 5 25 5s18 7 15 23c-3-3-4-8-5-11-6 3-16 3-22 1-1 3-2 7-5 10z', '#6b4226'),
  top: shirt('#4cc9f0'),
  bottom: path('M12 6h24l3 36H27l-3-22-3 22H9z', '#3a6ea5'),
  shoes: path('M8 14h13v12c8 2 18 3 19 12H8z', RED) + path('M7 37h34v5H7z', '#fff') + line('M22 22l4-3M26 25l4-3', '#fff', 2.500),
  hat: path('M12 30c0-16 24-16 24 0z', '#f0d080') + `<ellipse cx="24" cy="32" rx="21" ry="6" fill="#e8c570"/>` + line('M13 28c6 2 16 2 22 0', RED, 4),
  extra: line('M19 24a5 5 0 0 1 10 0M4 20l3 2M44 20l-3 2', INK, 3) + [13, 35].map((x) => `<circle cx="${x}" cy="25" r="8" fill="#cdefff" stroke="${INK}" stroke-width="3.500"/>`).join(''),
  none: `<circle cx="24" cy="24" r="16" fill="none" stroke="#c9b79c" stroke-width="5"/>` + line('M13 35l22-22', '#c9b79c', 5),
  up: path('M24 10l16 22H8z', '#f3a712'),
  down: path('M24 38L8 16h32z', '#f3a712'),
  left: path('M10 24l22-16v32z', '#f3a712'),
  right: path('M38 24L16 8v32z', '#f3a712'),
  pause: circle(24, 24, 20, '#3a6ea5') + line('M18 16v16M30 16v16', '#fff', 6),
  hop: line('M10 40h28', LEAF, 5) + line('M24 32V9M15 18l9-9 9 9', '#f3a712', 6),
  controls: `<rect x="3" y="11" width="42" height="27" rx="5" fill="#6b7a8f"/>` + line('M11 19h1M19 19h1M28 19h1M36 19h1M11 25h1M19 25h1M28 25h1M36 25h1M16 32h16', '#fff', 4),
  save: line('M24 6v22M14 19l10 10 10-10M8 40h32', '#3a6ea5', 5),
  load: line('M24 30V8M14 17L24 7l10 10M8 40h32', '#3a6ea5', 5),
  bin: path('M10 14h28l-3 30H13z', RED) + path('M7 8h34v5H7zM19 4h10v5H19z', '#b3423a') + line('M19 21v15M29 21v15', '#fff', 3),
  present: path('M7 20h34v23H7z', '#ff8fab') + path('M4 12h40v9H4z', '#ff6b8b') + path('M21 12h6v31h-6z', GOLD) + line('M24 12c-10-12-15 0 0 0 15 0 10-12 0 0', GOLD, 4),
} as const;

export type IconName = keyof typeof ICONS;
export const icon = (name: IconName): string => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[name]}</svg>`;
