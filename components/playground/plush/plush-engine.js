/* eslint-disable */
// A Camerall crew plush, live, for one tile of the Playground collage (plush-tile.ts).
//
// Ported from Camerall's plush study, studies/plush-crew-agents.html ("Plush Crew Agents", material
// study Nº 09): the whole study wrapped in a factory that draws into the canvas it is given. Its physics,
// fur, googly eyes, mouth, idle bits, doze and grooming code are the study's, unchanged, so the two stay
// comparable. What differs:
//   - it sizes to the tile (setSize), not the window, and its camera is the studio portraits' framing
//     (the 14×14 grid spans FRAME of the tile), following the plush softly;
//   - the backdrop is the portraits' seamless white, or black (setBackdrop), so the live plush matches
//     the tile's still (the study's camera-right-alpha portrait);
//   - building the character and settling it run in slices (buildCharacterSteps, blur2dSteps, edt2dSteps:
//     generator copies that pause between stages), so loading never holds the page for more than a few ms;
//   - pipelines compile asynchronously on a low-power adapter, and only WGSL errors are logged;
//   - it draws at most about 60 frames a second, and only between start() and stop();
//   - the study's panel, phone sheet, keyboard, comb cursor, orbit, zoom, pinch and portrait export are
//     gone, and its sculpted hand (for shaking) is never built: the hand tool's grab is all the tile offers;
//   - a press counts only when it lands on the plush. Anywhere else it is left to the page, so the
//     collage behind still pans. The eyes follow a cursor anywhere over the collage (look / lookAway).
// It throws when there is no WebGPU; the tile keeps its still then.

export async function createPlushEngine(canvas, { crew = 'camera', backdrop = 1, frame = 0.6, drop = 0.6, onLost = () => {} } = {}) {
const FRAME = frame;
let destroyed = false, restC = 0;

/* =====================================================================
   Plush Crew Agents — material study Nº 09.
   Each 14×14 pixel avatar is "cut" twice and joined by a side gusset:
   pixel mask → rounded SDF → stuffed implicit surface → surface nets mesh.
   Stuffing is lattice shape matching (one voxel per avatar pixel); the
   render mesh rides the lattice. Fur is shell-textured with strands placed
   in the fabric's rest space. Units: 1 = 10 cm, grams, seconds.
   ===================================================================== */

const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = t => { t = clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rng = mulberry32(20261009);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/* ---------------------------------------------------------------- palette + crew */
const SWATCHES = [
  ['Ink', '#000000'], ['Mustard', '#CEA200'], ['Pebble', '#818181'], ['Tomato', '#F01F06'],
  ['Coral', '#FF5845'], ['Tangerine', '#F97907'], ['Violet', '#6C4DFF'], ['Cobalt', '#1877F2'],
  ['Mint', '#00C273'], ['Olive', '#758A1A'], ['Fuchsia', '#DB2587'], ['Oxblood', '#7F120F'],
];
const srgb2lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const hex2lin = h => [1, 3, 5].map(i => srgb2lin(parseInt(h.slice(i, i + 2), 16) / 255));
// Fur dye per swatch (linear albedo), calibrated so the median colour of the lit fur in a studio portrait matches the
// flat vector swatch; the pile's root shadow, sheen and soft tonemap shoulder would otherwise read ~25 % darker and duller.
// Ink aims for a soft black so the pile still reads; channels that are ~0 in the swatch bottom out near sRGB 20 under the sheen.
const FUR_DYE = [   // values above 1 are fine here: they push saturated swatches into the tonemap shoulder like the flat vector
  /* Ink */ [0.0003, 0.0003317, 0.0004075], /* Mustard */ [1.13, 0.6428, 0.0003],
  /* Pebble */ [0.3608, 0.3683, 0.376], /* Tomato */ [2.075, 0.008717, 0.0003],
  /* Coral */ [2.978, 0.1482, 0.08305], /* Tangerine */ [2.606, 0.3389, 0.0003],
  /* Violet */ [0.2411, 0.109, 3.155], /* Cobalt */ [0.002149, 0.309, 2.218],
  /* Mint */ [0.0003, 0.9614, 0.2861], /* Olive */ [0.3007, 0.4534, 0.005208],
  /* Fuchsia */ [1.274, 0.01363, 0.4126], /* Oxblood */ [0.3811, 0.0008961, 0.0004792],
];
// Pixel patterns sampled from the Camerall "Crew Member Avatars WIP" sheet (Figma 3537:17958).
const E = '..............';
const wrap12 = rows => [E, E, ...rows.map(r => '.' + r + '.'), E, E, E];   // 12-wide shapes sitting on the half-cell Figma offset
const CREW = [
  { key: 'default', shape: 'Default', name: 'Chief of Staff', colour: 0, pellets: 30, gusset: 0.66, figma: '3537:25536',
    rows: ['......##......', '......##......', '..##..##..##..', '..###.##.###..', '...########...', '....######....', '##############', '##############', '....######....', '...########...', '..###.##.###..', '..##..##..##..', '......##......', '......##......'],
    dek: 'The original asterisk: eight stubby spokes cut from one pattern. Too pointy to stand on one, so it settles on whichever two the table offers.',
    fill: 'Firm hub, softer spokes' },
  { key: 'sparkle', shape: 'Sparkle', name: 'Glow Up', colour: 1, pellets: 25, figma: '3540:2853',
    rows: ['......##......', '......##......', '.....####.....', '.....####.....', '....######....', '.############.', '##############', '##############', '.############.', '....######....', '.....####.....', '.....####.....', '......##......', '......##......'],
    dek: 'A four-point sparkle in mustard minky. It cannot balance on a single tip, so it leans on two of them like it means it.',
    fill: 'Even fibrefill to every point' },
  { key: 'ghost', shape: 'Ghost', name: 'Street Ghost', colour: 2, pellets: 20, figma: '3541:2510',
    rows: [E, '....######....', '...########...', '..##########..', '..##########..', '..##########..', '..##########..', '..##########..', '..##########..', '..##########..', '..##########..', '..##..##..##..', '..##..##..##..', E],
    dek: 'Pebble-grey ghost on three stubby feet, with nothing to hide. The steadiest stander in the crew.',
    fill: 'Medium fibrefill, pellets in the hem' },
  { key: 'flower', shape: 'Flower', name: 'Golden Hour', colour: 3, pellets: 20, figma: '3541:3346',
    rows: [E, '......##......', '...##.##.##...', '...########...', '....######....', '...########...', '.############.', '.############.', '...########...', '....######....', '...########...', '...##.##.##...', '......##......', E],
    dek: 'An eight-petal daisy in tomato red, packed full in the middle so the petals stay perky.',
    fill: 'Packed disc, loose petals' },
  { key: 'camera', shape: 'Camera', name: 'Point & Shoot', colour: 4, pellets: 20, yShift: 0.4375, figma: '3540:2516',
    rows: wrap12(['..####..###.', '############', '############', '############', '############', '############', '############', '############', '.##########.']),
    dek: 'A compact body with a viewfinder bump and a flash tab sewn on top. The googly eyes double as the lens.',
    fill: 'Firm body, soft top tabs' },
  { key: 'bolt', shape: 'Bolt', name: 'Night Shift', colour: 5, pellets: 25, figma: '3541:2249',
    rows: ['.....######...', '....######....', '....######....', '...######.....', '...######.....', '..###########.', '..##########..', '.##########...', '....#####.....', '...#####......', '...####.......', '..####........', '..###.........', '.###..........'],
    dek: 'A lightning bolt with a tapering tail. It sews up lopsided on purpose, so it never quite sits straight.',
    fill: 'Even fibrefill, light tail' },
  { key: 'loupe', shape: 'Loupe', name: 'Pixel Peeper', colour: 6, pellets: 20, figma: '3553:2386',
    rows: [E, '...#####......', '..#######.....', '.#########....', '.#########....', '.#########....', '.#########....', '.#########....', '..########....', '...########...', '.........###..', '..........###.', '...........##.', E],
    dek: 'A violet magnifier with a chunky handle. The eyes peer out through the lens, which is the whole point.',
    fill: 'Plump lens, firm handle' },
  { key: 'cloud', shape: 'Cloud', name: 'Daydream', colour: 7, pellets: 15, yShift: 0.4375, figma: '3541:2971',
    rows: wrap12(['..####......', '.######.###.', '############', '############', '############', '############', '############', '############', '.##.####.##.']),
    dek: 'A wide, low cobalt cloud with two puffs on top. The most huggable shape on the sheet.',
    fill: 'Loose, extra-lofty fibrefill' },
  { key: 'droplet', shape: 'Droplet', name: 'Color Grader', colour: 8, pellets: 40, figma: '3552:2275',
    rows: [E, '......##......', '......##......', '.....####.....', '....######....', '...########...', '..##########..', '..##########..', '..##########..', '..##########..', '...########...', '....######....', '.....####.....', E],
    dek: 'A mint teardrop with a pinched top and a round, pellet-weighted bottom that rocks back to centre.',
    fill: 'Fibrefill top, pellet-weighted base' },
  { key: 'crown', shape: 'Crown', name: 'Main Character', colour: 9, pellets: 20, yShift: 0.4375, figma: '3556:2755',
    rows: wrap12(['##...##...##', '##...##...##', '###.####.###', '############', '############', '############', '############', '############', '.##########.']),
    dek: 'Three spikes and a band in olive minky, flat-bottomed and very sure of itself.',
    fill: 'Firm band, stiff spikes' },
  { key: 'film', shape: 'Film', name: 'Film Nerd', colour: 10, pellets: 50, figma: '3556:2436',
    rows: ['.....####.....', '..##########..', '...########...', '...########...', '...########...', '...########...', '...########...', '...########...', '...########...', '...########...', '...########...', '...########...', '..##########..', E],
    dek: 'A 35 mm canister with flanged caps and a spool nub on top, stuffed firm like the real thing.',
    fill: 'Packed tight, flat caps' },
  { key: 'aperture', shape: 'Aperture', name: 'Manual Mode', colour: 11, pellets: 25, figma: '3540:2171',
    rows: ['...####.......', '...#####......', '....####......', '.....###....##', '......##...###', '.....####.####', '.#############', '#############.', '####.####.....', '###...##......', '##....###.....', '......####....', '......#####...', '.......####...'],
    dek: 'A four-blade pinwheel in oxblood. It lands at whatever angle the blades decide and stays there.',
    fill: 'Firm centre, floppy blades' },
  { key: 'wizard', shape: 'Wizard Hat', name: 'Instagram Wizard', colour: 10, pellets: 20, figma: '3569:3615',
    rows: ['........##....', '......####....', '......###.....', '.....####.....', '.....####.....', '....######....', '....######....', '...########...', '...########...', '..##########..', '##############', '.############.', E, E],
    dek: 'The bent-tip hat, cut twice from one pixel pattern and joined by a gusset. The point is stuffed loosely, so it flops when you pick it up by the tip.',
    fill: 'Loose in the point, firm in the brim' },
  { key: 'binoculars', shape: 'Binoculars', name: 'Wes Fan', colour: 5, pellets: 20, figma: '3570:3745',
    rows: [E, E, '....##..##....', '....######....', '..##########..', '.############.', '.############.', '.############.', '.############.', '.#####..#####.', '.#####..#####.', '..####..####..', E, E],
    dek: 'Tangerine binoculars, symmetrical to a fault, eyepieces sewn as two tufts. Stands on its barrels and keeps its composure.',
    fill: 'Even fibrefill, pellets in both barrels' },
  { key: 'mic', shape: 'Microphone', name: 'TikTok Specialist', colour: 0, pellets: 70, quilt: true, figma: '3571:3875',
    rows: [E, E, '....######....', '...########...', '...########...', '...########...', '...########...', '...########...', '...########...', '....######....', '......##......', '......##......', '...########...', E],
    dek: 'A studio microphone in ink minky with a quilted grille, a soft stem and a pellet-weighted base, so it wobbles but stays up.',
    fill: 'Fibrefill head, poly-pellet base' },
  { key: 'flame', shape: 'Flame', name: 'Social Media Specialist', colour: 4, pellets: 20, figma: '3918:4219',
    rows: ['......#.......', '.....##.......', '.....###......', '....####...#..', '..#.#####.##..', '..##########..', '.###########..', '.############.', '.############.', '..##########..', '..##########..', '...########...', '.....####.....', E],
    dek: 'A coral flame with one tall lick and two small ones, sewn a little lopsided so it always looks mid-flicker.',
    fill: 'Plump body, loose tips' },
];

/* ---------------------------------------------------------------- dimensions */
const V = 0.18;                       // one avatar pixel = 1.8 cm of fabric
const GUSSET = 0.5, PUFF = 0.2, PROFILE_R = 0.45, DOME = 0.05, SEAM_K = 0.05;   // gusset = side strip depth (5 cm)
const SUB = 8, H = 1 / (60 * SUB), GRAV = 98;
const CELL_PX = 32 / 14;
const EYE_CELLS = [[(11.91 + 1.51) / CELL_PX, (12.8 + 1.51) / CELL_PX], [(17.067 + 1.51) / CELL_PX, (12.8 + 1.51) / CELL_PX]];
const EYE_RAD = 1.51 / CELL_PX * V, PUPIL_RAD = EYE_RAD * 0.56;   // googly eyes: the pupil disc is 56 % of the eye, as in the Figma core (1.7 / 3.02)
const EYE_CLEAR = 0.14;   // how far (in eye radii) the stuffing may rise under an eye's rim before the eye tilts to clear it
// mouth: a crease where the pile parts, under the eyes in the reference's proportions (2.2 eye radii down, 3.8 wide)
const MOUTH = { drop: 2.2 * 1.51 / CELL_PX, hw: 1.9 * EYE_RAD, th: 0.016, smile: 0.08 };

/* =================================================================== PATTERN → STUFFED SURFACE */
function smax(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; }
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function edt2d(f, N) {   // squared distance transform in place
  const col = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  for (let x = 0; x < N; x++) { for (let y = 0; y < N; y++) col[y] = f[y * N + x]; edt1d(col, N, d, v, z); for (let y = 0; y < N; y++) f[y * N + x] = d[y]; }
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) col[x] = f[y * N + x]; edt1d(col, N, d, v, z); for (let x = 0; x < N; x++) f[y * N + x] = d[x]; }
}
function* edt2dSteps(f, N) {   // squared distance transform in place
  const col = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  for (let x = 0; x < N; x++) { if ((x & 31) === 31) yield; for (let y = 0; y < N; y++) col[y] = f[y * N + x]; edt1d(col, N, d, v, z); for (let y = 0; y < N; y++) f[y * N + x] = d[y]; }
  for (let y = 0; y < N; y++) { if ((y & 31) === 31) yield; for (let x = 0; x < N; x++) col[x] = f[y * N + x]; edt1d(col, N, d, v, z); for (let x = 0; x < N; x++) f[y * N + x] = d[x]; }
}
function blur2d(a, N, sigma) {
  if (sigma < 0.3) return a;
  const r = Math.ceil(sigma * 3), k = []; let ks = 0;
  for (let i = -r; i <= r; i++) { const w = Math.exp(-i * i / (2 * sigma * sigma)); k.push(w); ks += w; }
  for (let i = 0; i < k.length; i++) k[i] /= ks;
  const t = new Float32Array(N * N), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * N + clamp(x + i, 0, N - 1)] * k[i + r]; t[y * N + x] = s; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[clamp(y + i, 0, N - 1) * N + x] * k[i + r]; o[y * N + x] = s; }
  return o;
}
function* blur2dSteps(a, N, sigma) {
  if (sigma < 0.3) return a;
  const r = Math.ceil(sigma * 3), k = []; let ks = 0;
  for (let i = -r; i <= r; i++) { const w = Math.exp(-i * i / (2 * sigma * sigma)); k.push(w); ks += w; }
  for (let i = 0; i < k.length; i++) k[i] /= ks;
  const t = new Float32Array(N * N), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) { if ((y & 31) === 31) yield; for (let x = 0; x < N; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * N + clamp(x + i, 0, N - 1)] * k[i + r]; t[y * N + x] = s; } }
  for (let y = 0; y < N; y++) { if ((y & 31) === 31) yield; for (let x = 0; x < N; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[clamp(y + i, 0, N - 1) * N + x] * k[i + r]; o[y * N + x] = s; } }
  return o;
}

function* buildCharacterSteps(def, rounding) {
  const rows = def.rows;
  let rMin = 99, rMax = -1, cMin = 99, cMax = -1;
  for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) if (rows[r][c] === '#') { rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); cMin = Math.min(cMin, c); cMax = Math.max(cMax, c); }
  const yb = rMax + 1;
  // --- rounded silhouette as a signed distance field (pixel mask → blur → EDT → smooth)
  const PX = 16, M = 2, N = (14 + 2 * M) * PX;
  let mask = new Float32Array(N * N);
  for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) if (rows[r][c] === '#')
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) mask[((r + M) * PX + y) * N + (c + M) * PX + x] = 1;
  yield;
  mask = yield* blur2dSteps(mask, N, rounding * PX);
  yield;
  const fin = new Float64Array(N * N), fout = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) { const inside = mask[i] >= 0.5; fin[i] = inside ? 1e20 : 0; fout[i] = inside ? 0 : 1e20; }
  yield;
  yield* edt2dSteps(fin, N); yield* edt2dSteps(fout, N);
  yield;
  let sd = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) sd[i] = mask[i] >= 0.5 ? -(Math.sqrt(fin[i]) - 0.5) : (Math.sqrt(fout[i]) - 0.5);
  yield;
  sd = yield* blur2dSteps(sd, N, 1.3);
  yield;
  const toPx = V / PX;
  const sdf = (x, y) => {
    const fx = clamp((x / V + 7 + M) * PX - 0.5, 0, N - 1.001), fy = clamp((yb - y / V + M) * PX - 0.5, 0, N - 1.001);
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, o = iy * N + ix;
    return ((sd[o] * (1 - tx) + sd[o + 1] * tx) * (1 - ty) + (sd[o + N] * (1 - tx) + sd[o + N + 1] * tx) * ty) * toPx;
  };
  const GS = def.gusset ?? GUSSET;
  const halfT = d => { const u = Math.min(d / PROFILE_R, 1); return GS * 0.5 + PUFF * (2 * u - u * u) + DOME * smooth(0.1, 1.2, d); };
  const Fs = (s, z) => smax(s, Math.abs(z) - halfT(s < 0 ? -s : 0), SEAM_K);
  const F = (x, y, z) => Fs(sdf(x, y), z);
  // --- surface nets
  const g = V / 5, zM = GS * 0.5 + PUFF + DOME + 3 * g;
  const X0 = (cMin - 7) * V - 3 * g, Y0 = -3 * g, Z0 = -zM;
  const nx = Math.ceil(((cMax + 1 - 7) * V + 3 * g - X0) / g) + 1, ny = Math.ceil(((yb - rMin) * V + 3 * g - Y0) / g) + 1, nz = Math.ceil(2 * zM / g) + 1;
  const S2 = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) S2[j * nx + i] = sdf(X0 + i * g, Y0 + j * g);
  yield;
  const FV = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) FV[(k * ny + j) * nx + i] = Fs(S2[j * nx + i], Z0 + k * g); yield; }
  const cid = (i, j, k) => (k * (ny - 1) + j) * (nx - 1) + i;
  const cellV = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const P = [];
  const CE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) { if (k) yield; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { cv[c] = FV[((k + (c >> 2)) * ny + j + ((c >> 1) & 1)) * nx + i + (c & 1)]; if (cv[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of CE) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    cellV[cid(i, j, k)] = P.length / 3;
    P.push(X0 + (i + sx / n) * g, Y0 + (j + sy / n) * g, Z0 + (k + sz / n) * g);
  } }
  yield;
  const quads = [];
  const fv = (i, j, k) => FV[(k * ny + j) * nx + i];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) if ((fv(i, j, k) < 0) !== (fv(i + 1, j, k) < 0)) quads.push(cellV[cid(i, j - 1, k - 1)], cellV[cid(i, j, k - 1)], cellV[cid(i, j, k)], cellV[cid(i, j - 1, k)]);
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if ((fv(i, j, k) < 0) !== (fv(i, j + 1, k) < 0)) quads.push(cellV[cid(i - 1, j, k - 1)], cellV[cid(i, j, k - 1)], cellV[cid(i, j, k)], cellV[cid(i - 1, j, k)]);
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if ((fv(i, j, k) < 0) !== (fv(i, j, k + 1) < 0)) quads.push(cellV[cid(i - 1, j - 1, k)], cellV[cid(i, j - 1, k)], cellV[cid(i, j, k)], cellV[cid(i - 1, j, k)]);
  yield;
  const NV = P.length / 3;
  // project onto the surface, take gradients as normals
  const REST = new Float32Array(P), RN = new Float32Array(NV * 3);
  const e = g * 0.3;
  const grad = (x, y, z) => [(F(x + e, y, z) - F(x - e, y, z)) / (2 * e), (F(x, y + e, z) - F(x, y - e, z)) / (2 * e), (F(x, y, z + e) - F(x, y, z - e)) / (2 * e)];
  for (let v = 0; v < NV; v++) {
    if (v % 512 === 511) yield;
    let x = REST[v * 3], y = REST[v * 3 + 1], z = REST[v * 3 + 2];
    for (let it = 0; it < 3; it++) { const f = F(x, y, z), gr = grad(x, y, z), g2 = gr[0] * gr[0] + gr[1] * gr[1] + gr[2] * gr[2] + 1e-9; x -= f * gr[0] / g2; y -= f * gr[1] / g2; z -= f * gr[2] / g2; }
    REST[v * 3] = x; REST[v * 3 + 1] = y; REST[v * 3 + 2] = z;
    const n = norm(grad(x, y, z)); RN[v * 3] = n[0]; RN[v * 3 + 1] = n[1]; RN[v * 3 + 2] = n[2];
  }
  yield;
  const idx = [];
  const triOK = (a, b, c) => {
    const A = a * 3, B = b * 3, Cc = c * 3;
    const n = cross([REST[B] - REST[A], REST[B + 1] - REST[A + 1], REST[B + 2] - REST[A + 2]], [REST[Cc] - REST[A], REST[Cc + 1] - REST[A + 1], REST[Cc + 2] - REST[A + 2]]);
    if (len(n) < 1e-10) return;
    const vn = [RN[A] + RN[B] + RN[Cc], RN[A + 1] + RN[B + 1] + RN[Cc + 1], RN[A + 2] + RN[B + 2] + RN[Cc + 2]];
    if (dot(n, vn) >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const d2 = (a, b) => { const A = a * 3, B = b * 3; return (REST[A] - REST[B]) ** 2 + (REST[A + 1] - REST[B + 1]) ** 2 + (REST[A + 2] - REST[B + 2]) ** 2; };
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, c, dd] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]];
    if (a < 0 || b < 0 || c < 0 || dd < 0) continue;
    if (d2(a, c) < d2(b, dd)) { triOK(a, b, c); triOK(a, c, dd); } else { triOK(a, b, dd); triOK(b, c, dd); }
  }
  const IDX = Uint32Array.from(idx);
  yield;
  // seam (front/back panel meets gusset) and quilt region attributes
  const STAT = new Float32Array(NV * 8);
  let yTop = 0;
  for (let v = 0; v < NV; v++) {
    const x = REST[v * 3], y = REST[v * 3 + 1], z = REST[v * 3 + 2]; yTop = Math.max(yTop, y);
    const s = sdf(x, y), ds = Math.abs(s), dz = Math.abs(Math.abs(z) - halfT(0));
    const seam = 1 - smooth(0.012, 0.055, Math.hypot(ds * 0.8, dz));
    let region = 0;
    if (def.quilt) { const r = yb - y / V; if (r > 2.2 && r < 9.8 && Math.abs(RN[v * 3 + 2]) > 0.55) region = 1; }
    STAT.set([x, y, z, RN[v * 3], RN[v * 3 + 1], RN[v * 3 + 2], seam, region], v * 8);
  }
  yield;
  // --- stuffing lattice: one voxel per avatar pixel
  const LZ = -Math.ceil(zM / V) * V;
  const vkey = (i, j, k) => ((i + 64) * 256 + (j + 64)) * 256 + (k + 64);
  const vox = new Set();
  const voxOf = (x, y, z) => [Math.floor(x / V + 7), Math.floor(y / V), Math.floor((z - LZ) / V)];
  for (let v = 0; v < NV; v++) { const [i, j, k] = voxOf(REST[v * 3], REST[v * 3 + 1], REST[v * 3 + 2]); vox.add(vkey(i, j, k)); }
  for (let j = -1; j <= 16; j++) for (let i = -1; i <= 15; i++) for (let k = 0; k <= Math.round(-2 * LZ / V); k++) {
    const x = (i + 0.5 - 7) * V, y = (j + 0.5) * V, z = LZ + (k + 0.5) * V;
    if (F(x, y, z) < 0) vox.add(vkey(i, j, k));
  }
  yield;
  const nodeMap = new Map(), NODE = [];
  const nodeOf = (i, j, k) => { const key = vkey(i, j, k); let n = nodeMap.get(key); if (n === undefined) { n = NODE.length / 3; nodeMap.set(key, n); NODE.push((i - 7) * V, j * V, LZ + k * V); } return n; };
  for (const key of vox) { const k = key % 256 - 64, j = Math.floor(key / 256) % 256 - 64, i = Math.floor(key / 65536) - 64; for (let c = 0; c < 8; c++) nodeOf(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)); }
  yield;
  const EMB_N = new Int32Array(NV * 8), EMB_W = new Float32Array(NV * 8);
  const embed = (x, y, z, outN, outW, o) => {
    const fx = x / V + 7, fy = y / V, fz = (z - LZ) / V, i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz), u = fx - i, w = fy - j, t = fz - k;
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, d = c >> 2;
      let n = nodeMap.get(vkey(i + a, j + b, k + d)); if (n === undefined) n = nodeOf(i + a, j + b, k + d);
      outN[o + c] = n; outW[o + c] = (a ? u : 1 - u) * (b ? w : 1 - w) * (d ? t : 1 - t);
    }
  };
  for (let v = 0; v < NV; v++) embed(REST[v * 3], REST[v * 3 + 1], REST[v * 3 + 2], EMB_N, EMB_W, v * 8);
  const embedPoint = p => { const n = new Int32Array(8), w = new Float32Array(8); embed(p[0], p[1], p[2], n, w, 0); return { n, w }; };
  yield;
  // interior occluder spheres
  const OCCS = [];
  for (let y = V * 0.75; y < yTop; y += V * 1.25) for (let x = (cMin - 7) * V; x <= (cMax + 1 - 7) * V; x += V * 1.25) {
    const f = F(x, y, 0); if (f > -0.08) continue;
    OCCS.push({ p: [x, y, 0], r: Math.min(-f * 0.92, 0.42), e: embedPoint([x, y, 0]) });
  }
  // eyes (Figma positions). A googly eye is a flat disc: where the puff is steep under it (Crown, Aperture) the stuffing
  // would rise through one side, so the disc tilts toward the surface beneath it, only as far as it takes to clear.
  const surfZ = (x, y) => { let lo = 0, hi = zM; for (let it = 0; it < 40; it++) { const m = (lo + hi) / 2; if (F(x, y, m) < 0) lo = m; else hi = m; } return lo; };
  const eyes = EYE_CELLS.map(([c, r0]) => {
    const r = r0 - (def.yShift || 0), x = (c - 7) * V, y = (yb - r) * V, z = surfZ(x, y);
    const S = [];   // the surface under the disc, in eye radii from its centre
    for (let k = 1; k <= 6; k++) for (let a = 0; a < 24; a++) {
      const t = a / 24 * 2 * Math.PI, u = Math.cos(t) * k / 6, v = Math.sin(t) * k / 6, sx = x + u * EYE_RAD, sy = y + v * EYE_RAD;
      if (F(sx, sy, 0) < 0) S.push([u, v, (surfZ(sx, sy) - z) / EYE_RAD]);
    }
    let suu = 0, svv = 0, suv = 0, suw = 0, svw = 0;   // least-squares slope of a plane through the centre
    for (const [u, v, w] of S) { suu += u * u; svv += v * v; suv += u * v; suw += u * w; svw += v * w; }
    const det = suu * svv - suv * suv, gu = (suw * svv - svw * suv) / det, gv = (svw * suu - suw * suv) / det;
    const rise = k => S.reduce((m, [u, v, w]) => Math.max(m, w - k * (gu * u + gv * v)), 0);
    let k = 0;
    if (rise(0) > EYE_CLEAR) { let lo = 0, hi = 1; for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; if (rise(m) > EYE_CLEAR) lo = m; else hi = m; } k = hi; }
    const tx = norm([1, 0, k * gu]), ty0 = [0, 1, k * gv], ty = norm(sub(ty0, vscl(tx, dot(ty0, tx)))), n = cross(tx, ty);
    const rest = [x, y, z], p = vadd(rest, vscl(n, Math.max(0, rise(k) - EYE_CLEAR) * EYE_RAD));
    return { rest, e0: embedPoint(p), ex: embedPoint(vadd(p, vscl(tx, 0.06))), ey: embedPoint(vadd(p, vscl(ty, 0.06))) };
  });
  yield;
  const my = (yb - (EYE_CELLS[0][1] + MOUTH.drop - (def.yShift || 0))) * V;
  const mouth = [0, my, F(0, my, 0) < 0 ? surfZ(0, my) : 0];
  const NN2 = NODE.length / 3;   // embedding may add corner nodes for points just outside
  // regions: node + face neighbours
  const RG = [], RGO = new Int32Array(NN2 + 1);
  for (let n = 0; n < NN2; n++) {
    RGO[n] = RG.length; RG.push(n);
    const i = Math.round(NODE[n * 3] / V + 7), j = Math.round(NODE[n * 3 + 1] / V), k = Math.round((NODE[n * 3 + 2] - LZ) / V);
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const m = nodeMap.get(vkey(i + a, j + b, k + c)); if (m !== undefined) RG.push(m); }
  }
  RGO[NN2] = RG.length;
  yield;
  // collision points: one surface vertex per ~0.11 cell
  const cpSet = new Map();
  for (let v = 0; v < NV; v++) { const key = `${Math.floor(REST[v * 3] / 0.11)},${Math.floor(REST[v * 3 + 1] / 0.11)},${Math.floor(REST[v * 3 + 2] / 0.11)}`; if (!cpSet.has(key)) cpSet.set(key, v); }
  const CPS = Int32Array.from(cpSet.values());
  // masses: fabric + fibrefill spread evenly, pellets in the bottom row of voxels
  let vol = 0;
  for (let t = 0; t < IDX.length; t += 3) { const a = IDX[t] * 3, b = IDX[t + 1] * 3, c = IDX[t + 2] * 3; vol += REST[a] * (REST[b + 1] * REST[c + 2] - REST[b + 2] * REST[c + 1]) + REST[a + 1] * (REST[b + 2] * REST[c] - REST[b] * REST[c + 2]) + REST[a + 2] * (REST[b] * REST[c + 1] - REST[b + 1] * REST[c]); }
  vol /= 6;
  const MASS = new Float64Array(NN2);
  const bottom = []; for (let n = 0; n < NN2; n++) if (NODE[n * 3 + 1] < V * 1.05) bottom.push(n);
  const body = 32 * vol + 36;
  for (let n = 0; n < NN2; n++) MASS[n] = body / NN2;
  for (const n of bottom) MASS[n] += def.pellets / bottom.length;
  yield;
  // per-region rest data
  const RC0 = new Float64Array(NN2 * 3), RAQI = new Float64Array(NN2 * 9), RLIN = new Uint8Array(NN2);
  for (let r = 0; r < NN2; r++) {
    let mx = 0, my = 0, mz = 0, ms = 0;
    for (let q = RGO[r]; q < RGO[r + 1]; q++) { const n = RG[q], m = MASS[n]; mx += NODE[n * 3] * m; my += NODE[n * 3 + 1] * m; mz += NODE[n * 3 + 2] * m; ms += m; }
    mx /= ms; my /= ms; mz /= ms; RC0[r * 3] = mx; RC0[r * 3 + 1] = my; RC0[r * 3 + 2] = mz;
    const A = new Float64Array(9);
    for (let q = RGO[r]; q < RGO[r + 1]; q++) { const n = RG[q], m = MASS[n], x = NODE[n * 3] - mx, y = NODE[n * 3 + 1] - my, z = NODE[n * 3 + 2] - mz; A[0] += m * x * x; A[1] += m * x * y; A[2] += m * x * z; A[3] += m * y * x; A[4] += m * y * y; A[5] += m * y * z; A[6] += m * z * x; A[7] += m * z * y; A[8] += m * z * z; }
    const det = inv3(A, RAQI.subarray(r * 9, r * 9 + 9));
    RLIN[r] = Math.abs(det) > 1e-9 && RGO[r + 1] - RGO[r] >= 5 ? 1 : 0;
  }
  return { def, NV, REST, RN, STAT, IDX, NN: NN2, NODE: Float64Array.from(NODE), MASS, RG: Int32Array.from(RG), RGO, RC0, RAQI, RLIN, EMB_N, EMB_W, CPS, OCCS, eyes, mouth, vol, yTop, yb, sdf, F, rounding, totalMass: MASS.reduce((s, m) => s + m, 0) };
}
function buildCharacter(def, rounding) {
  const steps = buildCharacterSteps(def, rounding);
  for (;;) { const s = steps.next(); if (s.done) return s.value; }
}
function inv3(m, o) {
  const a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
  const A = e * i - f * h, B = -(d * i - f * g), Cc = d * h - e * g;
  const det = a * A + b * B + c * Cc, id = 1 / (Math.abs(det) > 1e-14 ? det : 1e-14);
  o[0] = A * id; o[1] = -(b * i - c * h) * id; o[2] = (b * f - c * e) * id;
  o[3] = B * id; o[4] = (a * i - c * g) * id; o[5] = -(a * f - c * d) * id;
  o[6] = Cc * id; o[7] = -(a * h - b * g) * id; o[8] = (a * e - b * d) * id;
  return det;
}

/* =================================================================== PHYSICS (lattice shape matching) */
let B = null;                                   // current character build
let X, PX, VEL, W, VPREV, ACC, LAG, LAGV, RQ, GX, GC, SOFT, NN = 0;
const bodyC = [0, 0.9, 0], bodyR = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), bodyQ = [0, 0, 0, 1];
let bodyC0 = [0, 0.9, 0];
const K = {};
const params = { firm: 0.55, pile: 7, damp: 0.40, round: 0.34 };
function applyMaterial() {
  const f = params.firm, d = params.damp;
  K.sm = lerp(0.07, 0.5, f * f * 0.6 + f * 0.4);
  K.beta = lerp(0.55, 0.22, f);
  K.global = lerp(0.11, 0.16, f);
  K.dRigid = lerp(0.0008, 0.03, d);
}
applyMaterial();
function qmulA(ax, ay, az, aw, bx, by, bz, bw, o, k) {
  o[k] = aw * bx + ax * bw + ay * bz - az * by; o[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[k + 2] = aw * bz + ax * by - ay * bx + az * bw; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
const TQ = [0, 0, 0, 0];
function extractRotation(A, q, qo, iters) {
  for (let it = 0; it < iters; it++) {
    const x = q[qo], y = q[qo + 1], z = q[qo + 2], w = q[qo + 3];
    const r00 = 1 - 2 * (y * y + z * z), r10 = 2 * (x * y + w * z), r20 = 2 * (x * z - w * y);
    const r01 = 2 * (x * y - w * z), r11 = 1 - 2 * (x * x + z * z), r21 = 2 * (y * z + w * x);
    const r02 = 2 * (x * z + w * y), r12 = 2 * (y * z - w * x), r22 = 1 - 2 * (x * x + y * y);
    const a00 = A[0], a10 = A[3], a20 = A[6], a01 = A[1], a11 = A[4], a21 = A[7], a02 = A[2], a12 = A[5], a22 = A[8];
    let ox = (r10 * a20 - r20 * a10) + (r11 * a21 - r21 * a11) + (r12 * a22 - r22 * a12);
    let oy = (r20 * a00 - r00 * a20) + (r21 * a01 - r01 * a21) + (r22 * a02 - r02 * a22);
    let oz = (r00 * a10 - r10 * a00) + (r01 * a11 - r11 * a01) + (r02 * a12 - r12 * a02);
    const den = Math.abs(r00 * a00 + r10 * a10 + r20 * a20 + r01 * a01 + r11 * a11 + r21 * a21 + r02 * a02 + r12 * a12 + r22 * a22) + 1e-9;
    ox /= den; oy /= den; oz /= den;
    const wl = Math.hypot(ox, oy, oz); if (wl < 1e-9) break;
    const sh = Math.sin(wl * 0.5) / wl, ch = Math.cos(wl * 0.5);
    qmulA(ox * sh, oy * sh, oz * sh, ch, x, y, z, w, TQ, 0);
    const l = Math.hypot(TQ[0], TQ[1], TQ[2], TQ[3]); q[qo] = TQ[0] / l; q[qo + 1] = TQ[1] / l; q[qo + 2] = TQ[2] / l; q[qo + 3] = TQ[3] / l;
  }
}
const AM = new Float64Array(9), TL = new Float64Array(9);
// whole-toy shape memory: seams and fibrefill keep the pattern standing
function globalShape(k0) {
  bodyFit(1, true);
  const ND = B.NODE;
  for (let n = 0; n < NN; n++) {
    if (W[n] === 0) continue;
    const k = k0 * (1 - SOFT[n]);   // stuffing gives way locally where it is being pressed or held
    const q0 = ND[n * 3] - bodyC0[0], q1 = ND[n * 3 + 1] - bodyC0[1], q2 = ND[n * 3 + 2] - bodyC0[2];
    X[n * 3] += k * (bodyC[0] + bodyR[0] * q0 + bodyR[1] * q1 + bodyR[2] * q2 - X[n * 3]);
    X[n * 3 + 1] += k * (bodyC[1] + bodyR[3] * q0 + bodyR[4] * q1 + bodyR[5] * q2 - X[n * 3 + 1]);
    X[n * 3 + 2] += k * (bodyC[2] + bodyR[6] * q0 + bodyR[7] * q1 + bodyR[8] * q2 - X[n * 3 + 2]);
  }
}
function solveLSM(k0, beta) {
  const { RG, RGO, RC0, RAQI, RLIN, NODE, MASS } = B;
  GX.fill(0); GC.fill(0);
  for (let r = 0; r < NN; r++) {
    const o0 = RGO[r], o1 = RGO[r + 1];
    let cx = 0, cy = 0, cz = 0, ms = 0;
    for (let q = o0; q < o1; q++) { const n = RG[q], m = MASS[n]; cx += X[n * 3] * m; cy += X[n * 3 + 1] * m; cz += X[n * 3 + 2] * m; ms += m; }
    cx /= ms; cy /= ms; cz /= ms;
    const c0x = RC0[r * 3], c0y = RC0[r * 3 + 1], c0z = RC0[r * 3 + 2];
    AM.fill(0);
    for (let q = o0; q < o1; q++) {
      const n = RG[q], m = MASS[n], px = (X[n * 3] - cx) * m, py = (X[n * 3 + 1] - cy) * m, pz = (X[n * 3 + 2] - cz) * m;
      const qx = NODE[n * 3] - c0x, qy = NODE[n * 3 + 1] - c0y, qz = NODE[n * 3 + 2] - c0z;
      AM[0] += px * qx; AM[1] += px * qy; AM[2] += px * qz; AM[3] += py * qx; AM[4] += py * qy; AM[5] += py * qz; AM[6] += pz * qx; AM[7] += pz * qy; AM[8] += pz * qz;
    }
    extractRotation(AM, RQ, r * 4, 1);
    const x = RQ[r * 4], y = RQ[r * 4 + 1], z = RQ[r * 4 + 2], w = RQ[r * 4 + 3];
    const R0 = 1 - 2 * (y * y + z * z), R1 = 2 * (x * y - w * z), R2 = 2 * (x * z + w * y), R3 = 2 * (x * y + w * z), R4 = 1 - 2 * (x * x + z * z), R5 = 2 * (y * z - w * x), R6 = 2 * (x * z - w * y), R7 = 2 * (y * z + w * x), R8 = 1 - 2 * (x * x + y * y);
    let T0 = R0, T1 = R1, T2 = R2, T3 = R3, T4 = R4, T5 = R5, T6 = R6, T7 = R7, T8 = R8;
    if (beta > 0 && RLIN[r]) {
      const Q = RAQI, b9 = r * 9;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) TL[i * 3 + j] = AM[i * 3] * Q[b9 + j] + AM[i * 3 + 1] * Q[b9 + 3 + j] + AM[i * 3 + 2] * Q[b9 + 6 + j];
      const det = TL[0] * (TL[4] * TL[8] - TL[5] * TL[7]) - TL[1] * (TL[3] * TL[8] - TL[5] * TL[6]) + TL[2] * (TL[3] * TL[7] - TL[4] * TL[6]);
      if (det > 0.05) {
        const sc = 1 / Math.cbrt(det), b1 = 1 - beta;
        T0 = beta * TL[0] * sc + b1 * R0; T1 = beta * TL[1] * sc + b1 * R1; T2 = beta * TL[2] * sc + b1 * R2;
        T3 = beta * TL[3] * sc + b1 * R3; T4 = beta * TL[4] * sc + b1 * R4; T5 = beta * TL[5] * sc + b1 * R5;
        T6 = beta * TL[6] * sc + b1 * R6; T7 = beta * TL[7] * sc + b1 * R7; T8 = beta * TL[8] * sc + b1 * R8;
      }
    }
    for (let q = o0; q < o1; q++) {
      const n = RG[q], qx = NODE[n * 3] - c0x, qy = NODE[n * 3 + 1] - c0y, qz = NODE[n * 3 + 2] - c0z;
      GX[n * 3] += cx + T0 * qx + T1 * qy + T2 * qz; GX[n * 3 + 1] += cy + T3 * qx + T4 * qy + T5 * qz; GX[n * 3 + 2] += cz + T6 * qx + T7 * qy + T8 * qz; GC[n]++;
    }
  }
  for (let n = 0; n < NN; n++) {
    if (W[n] === 0) continue;
    const ic = 1 / GC[n], k = k0 * (1 - 0.6 * SOFT[n]);
    X[n * 3] += k * (GX[n * 3] * ic - X[n * 3]); X[n * 3 + 1] += k * (GX[n * 3 + 1] * ic - X[n * 3 + 1]); X[n * 3 + 2] += k * (GX[n * 3 + 2] * ic - X[n * 3 + 2]);
  }
}
// embedded surface point helpers
function embPos(N8, W8, o, out) {
  let x = 0, y = 0, z = 0;
  for (let c = 0; c < 8; c++) { const n = N8[o + c] * 3, w = W8[o + c]; x += X[n] * w; y += X[n + 1] * w; z += X[n + 2] * w; }
  out[0] = x; out[1] = y; out[2] = z; return out;
}
function embPrev(N8, W8, o, out) {
  let x = 0, y = 0, z = 0;
  for (let c = 0; c < 8; c++) { const n = N8[o + c] * 3, w = W8[o + c]; x += PX[n] * w; y += PX[n + 1] * w; z += PX[n + 2] * w; }
  out[0] = x; out[1] = y; out[2] = z; return out;
}
function embPush(N8, W8, o, dx, dy, dz) {
  let w2 = 0; for (let c = 0; c < 8; c++) w2 += W8[o + c] * W8[o + c];
  if (w2 < 1e-9) return;
  const s = 1 / w2;
  for (let c = 0; c < 8; c++) { const n = N8[o + c], w = W8[o + c] * s; if (W[n] === 0) continue; X[n * 3] += dx * w; X[n * 3 + 1] += dy * w; X[n * 3 + 2] += dz * w; }
}
const CPP = [0, 0, 0], CPQ = [0, 0, 0];
function collideTable() {
  const { CPS, EMB_N, EMB_W } = B, r = 0.025;
  for (let i = 0; i < CPS.length; i++) {
    const o = CPS[i] * 8; embPos(EMB_N, EMB_W, o, CPP);
    if (CPP[1] >= r) continue;
    const pen = r - CPP[1];
    embPrev(EMB_N, EMB_W, o, CPQ);
    let dx = CPP[0] - CPQ[0], dz = CPP[2] - CPQ[2]; const dl = Math.hypot(dx, dz);
    let fx = 0, fz = 0;
    if (dl < 1.0 * pen) { fx = -dx; fz = -dz; } else if (dl > 0) { const f = Math.min(0.8 * pen / dl, 1); fx = -dx * f; fz = -dz * f; }
    const rr = Math.hypot(CPP[0], CPP[2]); if (rr > 7) { fx -= CPP[0] / rr * (rr - 7) * 0.05; fz -= CPP[2] / rr * (rr - 7) * 0.05; }
    embPush(EMB_N, EMB_W, o, fx, pen, fz);
  }
}
function collidePlate(y) {
  const { CPS, EMB_N, EMB_W } = B, r = 0.025;
  for (let i = 0; i < CPS.length; i++) {
    const o = CPS[i] * 8; embPos(EMB_N, EMB_W, o, CPP);
    if (CPP[1] + r <= y || Math.hypot(CPP[0] - squish.cx, CPP[2] - squish.cz) > 2.2) continue;
    embPrev(EMB_N, EMB_W, o, CPQ);
    embPush(EMB_N, EMB_W, o, -(CPP[0] - CPQ[0]) * 0.5, y - r - CPP[1], -(CPP[2] - CPQ[2]) * 0.5);
  }
}
function damping(h) {
  const air = Math.exp(-0.35 * h);
  for (let k = 0; k < NN * 3; k++) VEL[k] *= air;
  const MS = B.MASS; let vx = 0, vy = 0, vz = 0, M = 0, cx = 0, cy = 0, cz = 0;
  for (let n = 0; n < NN; n++) { const m = MS[n]; vx += VEL[n * 3] * m; vy += VEL[n * 3 + 1] * m; vz += VEL[n * 3 + 2] * m; cx += X[n * 3] * m; cy += X[n * 3 + 1] * m; cz += X[n * 3 + 2] * m; M += m; }
  vx /= M; vy /= M; vz /= M; cx /= M; cy /= M; cz /= M;
  let Lx = 0, Ly = 0, Lz = 0, I00 = 0, I01 = 0, I02 = 0, I11 = 0, I12 = 0, I22 = 0;
  for (let n = 0; n < NN; n++) {
    const m = MS[n], rx = X[n * 3] - cx, ry = X[n * 3 + 1] - cy, rz = X[n * 3 + 2] - cz, ux = VEL[n * 3], uy = VEL[n * 3 + 1], uz = VEL[n * 3 + 2];
    Lx += m * (ry * uz - rz * uy); Ly += m * (rz * ux - rx * uz); Lz += m * (rx * uy - ry * ux);
    I00 += m * (ry * ry + rz * rz); I11 += m * (rx * rx + rz * rz); I22 += m * (rx * rx + ry * ry); I01 -= m * rx * ry; I02 -= m * rx * rz; I12 -= m * ry * rz;
  }
  const Ii = new Float64Array(9); inv3([I00, I01, I02, I01, I11, I12, I02, I12, I22], Ii);
  const wx = Ii[0] * Lx + Ii[1] * Ly + Ii[2] * Lz, wy = Ii[3] * Lx + Ii[4] * Ly + Ii[5] * Lz, wz = Ii[6] * Lx + Ii[7] * Ly + Ii[8] * Lz;
  const kd = K.dRigid;
  for (let n = 0; n < NN; n++) {
    const rx = X[n * 3] - cx, ry = X[n * 3 + 1] - cy, rz = X[n * 3 + 2] - cz;
    VEL[n * 3] += kd * (vx + wy * rz - wz * ry - VEL[n * 3]);
    VEL[n * 3 + 1] += kd * (vy + wz * rx - wx * rz - VEL[n * 3 + 1]);
    VEL[n * 3 + 2] += kd * (vz + wx * ry - wy * rx - VEL[n * 3 + 2]);
  }
}
// global fit: centre of mass + best rotation of the whole lattice (for nap, eyes, tilt, righting)
const BA = new Float64Array(9);
function bodyFit(iters = 2, ignoreSoft = false) {
  // ignoreSoft: leave pressed/held regions out, so a dent can't tilt the whole toy's memory of its shape
  const MS = B.MASS, ND = B.NODE; let cx = 0, cy = 0, cz = 0, M = 0, qcx = 0, qcy = 0, qcz = 0;
  for (let n = 0; n < NN; n++) { const m = MS[n] * (ignoreSoft ? 1 - SOFT[n] : 1); cx += X[n * 3] * m; cy += X[n * 3 + 1] * m; cz += X[n * 3 + 2] * m; qcx += ND[n * 3] * m; qcy += ND[n * 3 + 1] * m; qcz += ND[n * 3 + 2] * m; M += m; }
  cx /= M; cy /= M; cz /= M; qcx /= M; qcy /= M; qcz /= M;
  // re-express the centre against the full rest centroid so callers can keep using bodyC0
  BA.fill(0);
  for (let n = 0; n < NN; n++) {
    const m = MS[n] * (ignoreSoft ? 1 - SOFT[n] : 1), px = (X[n * 3] - cx) * m, py = (X[n * 3 + 1] - cy) * m, pz = (X[n * 3 + 2] - cz) * m, qx = ND[n * 3] - qcx, qy = ND[n * 3 + 1] - qcy, qz = ND[n * 3 + 2] - qcz;
    BA[0] += px * qx; BA[1] += px * qy; BA[2] += px * qz; BA[3] += py * qx; BA[4] += py * qy; BA[5] += py * qz; BA[6] += pz * qx; BA[7] += pz * qy; BA[8] += pz * qz;
  }
  extractRotation(BA, bodyQ, 0, iters);
  const x = bodyQ[0], y = bodyQ[1], z = bodyQ[2], w = bodyQ[3];
  bodyR[0] = 1 - 2 * (y * y + z * z); bodyR[1] = 2 * (x * y - w * z); bodyR[2] = 2 * (x * z + w * y);
  bodyR[3] = 2 * (x * y + w * z); bodyR[4] = 1 - 2 * (x * x + z * z); bodyR[5] = 2 * (y * z - w * x);
  bodyR[6] = 2 * (x * z - w * y); bodyR[7] = 2 * (y * z + w * x); bodyR[8] = 1 - 2 * (x * x + y * y);
  // centre of the full rest centroid under this fit
  const dx = bodyC0[0] - qcx, dy = bodyC0[1] - qcy, dz = bodyC0[2] - qcz;
  bodyC[0] = cx + bodyR[0] * dx + bodyR[1] * dy + bodyR[2] * dz; bodyC[1] = cy + bodyR[3] * dx + bodyR[4] * dy + bodyR[5] * dz; bodyC[2] = cz + bodyR[6] * dx + bodyR[7] * dy + bodyR[8] * dz;
}
const bodyUp = () => [bodyR[1], bodyR[4], bodyR[7]];

/* =================================================================== INTERACTION STATE */
const grab = { active: false, parts: [], target: [0, 0, 0], plane: [0, 0, 0], planeN: [0, 0, 1] };
const squish = { active: false, t: 0, top0: 2, cx: 0, cz: 0, y: Infinity, min: 1 };
// the mouth reacts: a wide, wobbly "aaah" while it's shaken, an "o" while it flies, a chomp when it lands
const mouthFx = { open: 0, vel: 0, round: 0, tilt: 0, smile: 0.08, shift: 0, air: 0, v: null, a: [0, 0, 0] };
function resetMouth() { Object.assign(mouthFx, { open: 0, vel: 0, round: 0, tilt: 0, smile: MOUTH.smile, shift: 0, air: 0, v: null, a: [0, 0, 0] }); resetExpr(); }
function updateMouth(dt) {
  const m = mouthFx, MS = B.MASS; let vx = 0, vy = 0, vz = 0, M = 0;
  for (let n = 0; n < NN; n++) { const w = MS[n]; vx += VEL[n * 3] * w; vy += VEL[n * 3 + 1] * w; vz += VEL[n * 3 + 2] * w; M += w; }
  const v = [vx / M, vy / M, vz / M];
  if (m.v) for (let k = 0; k < 3; k++) m.a[k] += ((v[k] - m.v[k]) / dt - m.a[k]) * 0.5;
  m.v = v;
  // in the air = the centre of mass is in free fall (a toss, a fling, the drop after a shake)
  const held = grab.active || shake.active || squish.active;
  m.air = !held && Math.hypot(m.a[0], m.a[1] + GRAV, m.a[2]) < 35 ? m.air + dt : 0;
  let target = 0, round = 0, tilt = 0, smile = MOUTH.smile, shift = 0;
  if (shake.active) {
    target = 0.35 + 0.6 * Math.min(len(m.a) / 400, 1); round = 0.15;
    tilt = clamp(-dot(m.a, [bodyR[0], bodyR[3], bodyR[6]]) / 700, -0.3, 0.3);   // sloshes against the shake
  } else if (m.air > 0.06) { target = 0.8; round = 1; }
  else if (expr.mouth) { const em = expr.mouth; target = em.open || 0; round = em.round || 0; tilt = em.tilt || 0; smile = em.smile ?? MOUTH.smile; shift = em.shift || 0; }
  const K = 700, C = 2 * 0.35 * Math.sqrt(K);
  m.vel += (K * (target - m.open) - C * m.vel) * dt;
  m.open = Math.min(m.open + m.vel * dt, 1.1);
  if (m.open < 0) { m.open = 0; if (m.vel < 0) m.vel *= -0.3; }   // snaps shut with a little chomp
  const e = 1 - Math.exp(-dt * 12); m.round += (round - m.round) * e; m.tilt += (tilt - m.tilt) * e;
  m.smile += (smile - m.smile) * e; m.shift += (shift - m.shift) * e;
}
const shake = { active: false, t: 0, parts: [], a0: [0, 0, 0], anchor: [0, 0, 0], right: [1, 0, 0], fwd: [0, 0, -1], roll: 0 };
const righting = { timer: 0, active: false, axis: [1, 0, 0], pivot: [0, 0, 0], speed: 0 };
let simTime = 0, lastKE = 0;

function kinetic() { let e = 0; const MS = B.MASS; for (let n = 0; n < NN; n++) { const i3 = n * 3; e += MS[n] * (VEL[i3] * VEL[i3] + VEL[i3 + 1] * VEL[i3 + 1] + VEL[i3 + 2] * VEL[i3 + 2]); } return e * 5e-3; }
function shakeAnchor(t) {
  const a0 = shake.a0, lift = 2.6;
  let y = a0[1], side = 0, bob = 0, roll = 0;
  if (t < 0.75) y += lift * ease(t / 0.75);
  else if (t < 2.95) {
    const tau = t - 0.75, env = smooth(0, 0.3, tau) * (1 - smooth(1.85, 2.2, tau)), w = TAU * 3.0;
    y += lift; side = 0.6 * Math.sin(w * tau) * env; bob = 0.12 * Math.sin(2 * w * tau + 0.6) * env; roll = 0.34 * Math.sin(w * tau - 0.9) * env;
  } else y += lift * (1 - ease((t - 2.95) / 1.0));
  const r = shake.right;
  shake.anchor[0] = a0[0] + r[0] * side; shake.anchor[1] = y + bob; shake.anchor[2] = a0[2] + r[2] * side;
  shake.roll = roll;
}
function squishY(t) {
  const s = squish, hi = s.top0 + 1.3;
  if (t < 0.55) return lerp(hi, s.min, ease(t / 0.55));
  if (t < 1.25) return s.min + 0.04 * Math.sin((t - 0.55) * 14) * (1 - (t - 0.55) / 0.7);
  return lerp(s.min, hi + 0.3, ease((t - 1.25) / 0.6));
}
function applyRighting() {
  if (!righting.active) return;
  const upY = bodyUp()[1], near = clamp((1 - upY) / 0.25, 0.2, 1);
  const p = righting.pivot, ax = righting.axis, om = righting.speed * near, k = 0.06, lift = GRAV * H * 0.7 * near;
  for (let n = 0; n < NN; n++) {
    const rx = X[n * 3] - p[0], ry = X[n * 3 + 1] - p[1], rz = X[n * 3 + 2] - p[2];
    VEL[n * 3] += ((ax[1] * rz - ax[2] * ry) * om - VEL[n * 3]) * k;
    VEL[n * 3 + 1] += ((ax[2] * rx - ax[0] * rz) * om - VEL[n * 3 + 1]) * k + lift;
    VEL[n * 3 + 2] += ((ax[0] * ry - ax[1] * rx) * om - VEL[n * 3 + 2]) * k;
  }
}
function applyInteractions(h) {
  if (grab.active) {
    const tg = grab.target, kg = 0.3, maxStep = 0.035;
    for (const p of grab.parts) {
      const i3 = p.i * 3;
      const dx = tg[0] + p.ox - X[i3], dy = tg[1] + p.oy - X[i3 + 1], dz = tg[2] + p.oz - X[i3 + 2];
      const l = Math.hypot(dx, dy, dz) * kg * p.w; if (l < 1e-9) continue;
      const f = Math.min(l, maxStep) / l * kg * p.w;
      X[i3] += dx * f; X[i3 + 1] += dy * f; X[i3 + 2] += dz * f;
    }
  }
  if (shake.active) {
    shake.t += h; shakeAnchor(shake.t);
    const A = shake.anchor, c = Math.cos(shake.roll), s = Math.sin(shake.roll), f = shake.fwd;
    for (const p of shake.parts) {
      const ox = p.ox, oy = p.oy, oz = p.oz, kd = f[0] * ox + f[1] * oy + f[2] * oz;
      const cxp = f[1] * oz - f[2] * oy, cyp = f[2] * ox - f[0] * oz, czp = f[0] * oy - f[1] * ox;
      const rx = ox * c + cxp * s + f[0] * kd * (1 - c), ry = oy * c + cyp * s + f[1] * kd * (1 - c), rz = oz * c + czp * s + f[2] * kd * (1 - c);
      const i3 = p.i * 3, k = 0.35 * p.w;
      X[i3] += (A[0] + rx - X[i3]) * k; X[i3 + 1] += (A[1] + ry - X[i3 + 1]) * k; X[i3 + 2] += (A[2] + rz - X[i3 + 2]) * k;
    }
    if (shake.t > 4.0) endShake();
  }
  if (squish.active) {
    squish.t += h; squish.y = squishY(squish.t);
    if (squish.t > 1.9) { squish.active = false; squish.y = Infinity; setBusy('bSquish', false); }
  }
}
function substep(h) {
  applyRighting();
  const g = GRAV * h;
  for (let n = 0; n < NN; n++) {
    const i3 = n * 3; PX[i3] = X[i3]; PX[i3 + 1] = X[i3 + 1]; PX[i3 + 2] = X[i3 + 2];
    if (W[n] === 0) continue;
    VEL[i3 + 1] -= g; X[i3] += VEL[i3] * h; X[i3 + 1] += VEL[i3 + 1] * h; X[i3 + 2] += VEL[i3 + 2] * h;
  }
  solveLSM(K.sm, K.beta);
  globalShape(K.global);
  applyInteractions(h);
  if (squish.active) collidePlate(squish.y);
  collideTable();
  const ih = 1 / h;
  for (let k = 0; k < NN * 3; k++) VEL[k] = (X[k] - PX[k]) * ih;
  damping(h);
  simTime += h;
}
function frameLogic(dt) {
  if (dt <= 0) return;
  bodyFit(2);
  const inv = 1 / dt;
  for (let k = 0; k < NN * 3; k++) {
    let a = (VEL[k] - VPREV[k]) * inv; VPREV[k] = VEL[k];
    a = clamp(a, -700, 700); ACC[k] += (a - ACC[k]) * 0.45;
    const eff = ACC[k] + ((k % 3) === 1 ? GRAV : 0);
    LAGV[k] += (-eff * 0.6 - 380 * LAG[k] - 24 * LAGV[k]) * dt;
    LAG[k] += LAGV[k] * dt;
  }
  for (let n = 0; n < NN; n++) { const i3 = n * 3, l = Math.hypot(LAG[i3], LAG[i3 + 1], LAG[i3 + 2]); if (l > 0.9) { const f = 0.9 / l; LAG[i3] *= f; LAG[i3 + 1] *= f; LAG[i3 + 2] *= f; } }
  lastKE = kinetic();
  updateExpression(dt);
  updateMouth(dt);
  // where the toy is being held, let the local stuffing give (and relax again once it's let go)
  for (let n = 0; n < NN; n++) SOFT[n] *= 0.65;
  if (grab.active) for (const p of grab.parts) SOFT[p.i] = Math.max(SOFT[p.i], 0.6 * p.w);
  // tipped over? roll back up once it settles
  const up = bodyUp(), fwdY = bodyR[5];   // y component of the front-panel normal (body z axis)
  const busy = grab.active || shake.active || squish.active;
  if (!righting.active) {
    // only a toy lying on its face or back gets up again; star shapes may rest tilted on two points
    if (Math.abs(fwdY) > 0.7 && !busy && lastKE < 3) {
      righting.timer += dt;
      if (righting.timer > 0.8) {
        // roll about the base edge that is resting on the table, chosen once
        righting.active = true; righting.speed = 0;
        const ax = cross(up, [0, 1, 0]); righting.axis = len(ax) > 1e-3 ? norm(ax) : [1, 0, 0];
        const dir = norm(cross(righting.axis, [0, 1, 0])), reach = Math.max(0.3, bodyC0[1] * 0.85);
        righting.pivot = [bodyC[0] + dir[0] * reach, 0, bodyC[2] + dir[2] * reach];
      }
    } else righting.timer = 0;
  } else {
    const ax = cross(up, [0, 1, 0]); if (len(ax) > 1e-3) righting.axis = norm(ax);
    righting.speed = Math.min(righting.speed + dt * 1.6, 1.7) ;
    if (Math.abs(fwdY) < 0.12 || up[1] > 0.985 || busy) { righting.active = false; righting.timer = 0; }
  }
}
/* ------------------------------------------------ idle expressions */
// Left alone (cursor off the stage, or parked on it for a while) the plush gets bored: it looks around for you,
// yawns, pulls a side-mouth, sighs, whistles, and eventually dozes off. Coming back to a dozing plush startles it.
// It blinks the whole time with its felt lids, from wherever they are (a bored half-lid blinks shut and back).
const IDLE = { start: 2.5, still: 7, doze: 30 };
const NOD = { droop: 7, jerk: -1.5, slump: 4, breathe: 0.6 };   // degrees the doze tips the plush forward (steered, so every shape nods alike)
const kf = (u, keys) => {   // smooth keyframes: [[time, value | [values]], ...]
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) {
    const [t0, a] = keys[i - 1], [t1, b] = keys[i], k = smooth(t0, t1, u);
    return Array.isArray(a) ? a.map((x, j) => x + (b[j] - x) * k) : a + (b - a) * k;
  }
  return keys[keys.length - 1][1];
};
// each bit: gaze in face space ([right, up], 1 ≈ a full sideways look), lid 0 open … 1 shut, mouth targets
const BITS = {
  lookAround: { dur: 2.6, w: 2, f: (u, s) => ({   // "where did you go?"
    gaze: kf(u, [[0, [0, 0]], [0.25, [-0.9 * s, 0.15]], [0.9, [-0.9 * s, 0.15]], [1.15, [0.9 * s, 0.15]], [1.85, [0.9 * s, 0.15]], [2.25, [0, 0]]]),
    mouth: { open: kf(u, [[0, 0], [0.35, 0.16], [2.0, 0.16], [2.4, 0]]), round: 1 } }) },
  yawn: { dur: 2.9, w: 2, f: u => ({
    gaze: [0, 0.45], lid: kf(u, [[0.45, 0], [0.95, 1], [2.15, 1], [2.7, 0]]),
    mouth: { open: kf(u, [[0, 0], [0.6, 0.4], [1.35, 1.05], [1.85, 0.95], [2.35, 0]]), round: 0.8 } }) },
  sideMouth: { dur: 2.5, w: 2, f: (u, s) => { const e = kf(u, [[0, 0], [0.35, 1], [2.0, 1], [2.4, 0]]);   // "hmm."
    return { gaze: [0.8 * s * e, -0.15 * e], mouth: { round: 0.55 * e, tilt: 0.18 * s * e, shift: 0.07 * s * e, smile: MOUTH.smile + (-0.04 - MOUTH.smile) * e } }; } },
  sigh: { dur: 2.5, w: 1.5, f: u => { const e = kf(u, [[0, 0], [0.4, 1], [1.9, 1], [2.4, 0]]);
    return { gaze: [0, -0.5 * e], lid: 0.72 * e, mouth: { open: kf(u, [[0.5, 0], [0.8, 0.13], [1.3, 0.1], [1.6, 0]]), round: 0.3 * e, smile: MOUTH.smile + (-0.14 - MOUTH.smile) * e } }; } },
  whistle: { dur: 3.0, w: 1.5, f: (u, s) => { const e = kf(u, [[0, 0], [0.3, 1], [2.6, 1], [3.0, 0]]);   // nothing to see here
    return { gaze: kf(u, [[0, [0, 0]], [0.3, [0.5 * s, 0.7]], [1.4, [0.5 * s, 0.7]], [1.7, [-0.5 * s, 0.7]], [2.6, [-0.5 * s, 0.7]], [3.0, [0, 0]]]),
      mouth: { open: e * (0.3 + 0.05 * Math.sin(u * 17)), round: e, shift: 0.03 * s * e } }; } },
};
const expr = { idle: 0, still: 0, hx: 0, hy: 0, bit: null, u: 0, side: 1, gap: 0, last: null, dozing: false, wake: -1,
  blinkT: -1, blinkDur: 0.16, nextBlink: 2, dbl: false, lid: 0, lidEye: [0, 0], lidSmile: 0, lidSlant: 0, pupil: 1, gaze: null, mouth: null };
function resetExpr() { Object.assign(expr, { idle: 0, bit: null, last: null, dozing: false, wake: -1, blinkT: -1, lid: 0, lidEye: [0, 0], lidSmile: 0, lidSlant: 0, pupil: 1, gaze: null, mouth: null }); resetGroom(); }
function pickBit() {
  if (expr.last === null) return 'lookAround';
  const keys = Object.keys(BITS).filter(k => k !== expr.last);
  let r = rng() * keys.reduce((t, k) => t + BITS[k].w, 0);
  for (const k of keys) { r -= BITS[k].w; if (r <= 0) return k; }
  return keys[0];
}
function hop() { for (let n = 0; n < NN; n++) VEL[n * 3 + 1] += 7; }
// Steering: tip the whole plush toward a target angle with a small PD+I controller acting on velocities, so every shape
// moves alike (a fixed kick toppled Street Ghost). pitch = nod forward, roll = lean to its own right (+x), yaw = twist.
// Its own motion doesn't count as company.
function tip(ax, w) {
  for (let n = 0; n < NN; n++) {
    const i3 = n * 3, v = cross(ax, [X[i3] - bodyC[0], X[i3 + 1] - bodyC[1], X[i3 + 2] - bodyC[2]]);
    VEL[i3] += v[0] * w; VEL[i3 + 1] += v[1] * w; VEL[i3 + 2] += v[2] * w;
  }
  expr.selfT = 1.8;
}
const STEER = {
  pitch: { read: () => -bodyR[5], axis: () => [bodyR[0], bodyR[3], bodyR[6]], sign: 1, kp: 220, ki: 900, kd: 25, max: 150 },
  roll: { read: () => -bodyR[3], axis: () => [bodyR[2], bodyR[5], bodyR[8]], sign: -1, kp: 220, ki: 900, kd: 25, max: 150 },
  yaw: { read: () => Math.atan2(bodyR[2], bodyR[8]), axis: () => [0, 1, 0], sign: 1, kp: 1400, ki: 0, kd: 30, max: 1400 },
};
const steerSt = { pitch: null, roll: null, yaw: null };
function steer(targets, dt) {   // radians from where each axis was when steering on it began; null lets go
  for (const k of ['pitch', 'roll', 'yaw']) {
    const T = targets[k], c = STEER[k];
    if (T === null || T === undefined) { steerSt[k] = null; continue; }
    const m = c.read(), st = steerSt[k] || (steerSt[k] = { base: m, prev: null, I: 0 });
    let q = m - st.base; if (k === 'yaw') q = Math.atan2(Math.sin(q), Math.cos(q));
    const qd = st.prev === null ? 0 : (q - st.prev) / dt; st.prev = q;
    st.I = clamp(st.I + (T - q) * dt, -0.2, 0.2);
    tip(c.axis(), c.sign * clamp(c.kp * (T - q) + c.ki * st.I - c.kd * qd, -c.max, c.max) * dt);
  }
}

/* ------------------------------------------------ grooming */
// Combing with the grain soothes it: a contented squint and smile, leaning into the comb. Against the grain it turns grumpy
// (flat lids slanting in, a frown, leaning away), and once ruffled enough it does a wet-dog shake that flings the pile flat.
// A comb across an eye makes it squeeze shut and knocks the googly pupil along. A dozing plush can be combed without
// waking it: it smiles in its sleep (comb against the grain and it wakes up cross).
// Everyone also has a ticklish spot on one of the tips of its shape: comb near it and it tries not to laugh, comb on it and it
// giggles, eyes squeezed into crescents, mouth fluttering, wiggling all over.
const GROOM = { calm: 0.4, ruffle: 0.4, eye: 1.6, tickle: 5, spot: 1.3 };   // gains per unit of stroke; eye reach in eye radii, spot in cells
const TICKLE = {   // [column, row from the top] on the 14×14 avatar sheet
  default: [[13, 7]],          // the tip of its right spoke
  sparkle: [[7, 1]],           // its top point
  ghost: [[7, 12]],            // the middle foot
  flower: [[7, 1.5]],          // the top petal
  camera: [[10.5, 2.5]],       // the flash tab
  bolt: [[2.5, 13]],           // the end of its tail
  loupe: [[12, 12.5]],         // the end of the handle
  cloud: [[5, 2.5]],           // the big puff on top
  droplet: [[7, 1.5]],         // the pinched tip
  crown: [[7, 2.5]],           // the middle spike
  film: [[7, 0.6]],            // the spool nub
  aperture: [[4.5, 0.6]],      // the tip of its top blade
  wizard: [[9, 0.6]],          // the floppy hat tip
  binoculars: [[5, 2.5], [9, 2.5]],   // both eyepieces
  mic: [[7, 10.8]],            // its neck
};
const groom = { calm: 0, ruffle: 0, tickle: 0, near: 0, t: 0, quiet: 9, side: 0, align: 1, lastT: 0, rub: [0, 0], shut: [0, 0], shakeT: -1, swept: false, pet: 0 };
function resetGroom() { Object.assign(groom, { calm: 0, ruffle: 0, tickle: 0, near: 0, quiet: 9, side: 0, align: 1, rub: [0, 0], shut: [0, 0], shakeT: -1, swept: false, pet: 0 }); }
function groomStroke(hit, dw, align) {
  const now = performance.now() / 1000, L = len(dw), dtS = clamp(now - groom.lastT, 1 / 120, 0.25), speed = L / dtS;
  groom.lastT = now; groom.quiet = 0; groom.align = align;
  groom.side += (clamp(hit.rest[0] / 0.5, -1, 1) - groom.side) * 0.3;
  B.eyes.forEach((eye, k) => {
    if (len(sub(hit.rest, eye.rest)) > EYE_RAD * GROOM.eye) return;
    groom.rub[k] = 0.3;
    const fr = frameFrom(eye.e0, eye.ex, eye.ey), st = googly[k];
    st.v[0] += dot(dw, fr.x) / dtS * 0.25; st.v[1] += dot(dw, fr.y) / dtS * 0.25;
  });
  if (groom.shakeT >= 0) return;
  let dSpot = Infinity;
  for (const [cx, cy] of TICKLE[B.def.key] || []) dSpot = Math.min(dSpot, Math.hypot(hit.rest[0] - (cx - 7) * V, hit.rest[1] - (B.yb - cy) * V));
  const R = GROOM.spot * V;
  groom.near = Math.max(groom.near, 1 - smooth(R, R * 2.6, dSpot));
  if (dSpot < R) { groom.tickle = Math.min(1.4, groom.tickle + L * GROOM.tickle); return; }   // tickled (wakes it up too)
  if (expr.dozing && align > -0.2) { groom.pet = 1; return; }
  if (align > 0.25) {   // slow strokes soothe more than scrubbing
    groom.calm = Math.min(1, groom.calm + L * align * GROOM.calm * (1 - 0.6 * smooth(4, 10, speed)));
    groom.ruffle = Math.max(0, groom.ruffle - L * 0.25);
  } else if (align < -0.25) {
    groom.ruffle = Math.min(1.1, groom.ruffle - L * align * GROOM.ruffle);
    groom.calm = Math.max(0, groom.calm - L * 0.8);
  }
}
function updateGroom(dt) {
  const g = groom; g.quiet += dt; g.t += dt;
  if (g.quiet > 0.25) g.tickle = Math.max(0, g.tickle - dt);
  g.near = Math.max(0, g.near - dt * 2);
  if (g.quiet > 1.2) g.calm = Math.max(0, g.calm - dt * 0.3);
  if (g.quiet > 2.0) g.ruffle = Math.max(0, g.ruffle - dt * 0.12);
  g.pet = Math.max(0, g.pet - dt / 1.6);
  for (let k = 0; k < 2; k++) { g.rub[k] -= dt; const t = g.rub[k] > 0 ? 1 : 0; g.shut[k] += (t - g.shut[k]) * (1 - Math.exp(-dt * (t ? 30 : 9))); }
  if (g.shakeT < 0 && g.ruffle >= 1 && !expr.dozing && expr.wake < 0) { g.shakeT = 0; g.swept = false; }
  if (g.shakeT >= 0) {
    g.shakeT += dt;
    if (!g.swept && g.shakeT >= 0.25) { smoothing = 0; g.swept = true; }   // the pile flings flat, top to bottom
    if (g.shakeT > 1.7) { g.shakeT = -1; g.ruffle = 0; g.calm = 0.15; }
  }
}
function groomFace(dt) {   // what grooming does to the face and body right now, or null
  const g = groom, D = Math.PI / 180;
  if (g.shakeT >= 0) {   // wind up, squeeze shut, brrrr, then a satisfied "ahh"
    const u = g.shakeT, t = u - 0.25;
    return { lid: kf(u, [[0, 0], [0.12, 1], [1.2, 1], [1.4, 0]]), lidSmile: 0.6,
      mouth: u < 1.25 ? { open: kf(u, [[0, 0], [0.2, 0.22], [1.15, 0.22], [1.25, 0]]), round: 0.9 } : { smile: MOUTH.smile + 0.14 },
      pose: { yaw: t > 0 && t < 0.9 ? 26 * D * Math.sin(TAU * 5.5 * t) * (1 - t / 0.9) : 0 } };
  }
  if (g.tickle > 0.08) {   // giggling: eyes squeezed into crescents, a fluttering "hahaha", squirming
    const t = smooth(0.08, 0.7, g.tickle);
    return { lid: t, lidSmile: 1, mouth: { open: t * (0.5 + 0.3 * Math.sin(TAU * 6 * g.t)), round: 0.08, smile: MOUTH.smile + 0.18 * t },
      pose: { yaw: 10 * D * t * Math.sin(TAU * 6.5 * g.t), roll: -3 * D * t * g.side, pitch: 3 * D * t } };
  }
  if (g.ruffle > 0.1) {   // grumpy: flat lids slanting in, a tight frown, leaning away from the comb
    const r = smooth(0.1, 0.6, g.ruffle);
    return { lid: 0.5 * r, lidSlant: r, mouth: { round: 0.4 * r, smile: MOUTH.smile - 0.2 * r, tilt: -0.1 * g.side * r, shift: -0.03 * g.side * r },
      pose: { roll: -g.side * 3 * D * r } };
  }
  if (g.calm > 0.05) {   // content: a happy squint that closes into ^ ^, a soft smile, leaning into the comb
    const c = smooth(0.05, 1, g.calm);
    return { lid: 0.88 * smooth(0.1, 1, g.calm), lidSmile: 1, mouth: { round: 0.2 * c, smile: MOUTH.smile + 0.16 * c },
      pose: { roll: g.side * 5 * D * c, pitch: 2 * D * c } };
  }
  if (g.near > 0.05) {   // the comb's getting close to the spot: trying not to laugh
    const n = g.near;
    return { lid: 0.35 * n, lidSmile: 1, mouth: { round: 0.35 * n, smile: MOUTH.smile + 0.12 * n }, pose: {} };
  }
  return null;
}
function updateExpression(dt) {
  const e = expr, D = Math.PI / 180;
  updateGroom(dt);
  // is anyone there? a cursor moving over the stage, or the plush in play. Tiptoeing up to a dozing plush with the comb
  // (and combing it with the grain) doesn't count.
  if (hover.x !== e.hx || hover.y !== e.hy) { e.hx = hover.x; e.hy = hover.y; e.still = 0; } else e.still += dt;
  const sneaky = e.dozing && tool === 'comb' && groom.align > -0.2 && groom.tickle < 0.08;
  const away = !hover.on || e.still > IDLE.still || sneaky;
  e.selfT = Math.max(0, (e.selfT || 0) - dt);
  const busy = grab.active || shake.active || squish.active || righting.active || mouthFx.air > 0 || (lastKE > 3 && e.selfT <= 0);
  if (away && !busy) e.idle += dt;
  else if (e.idle > 0) {
    if (e.dozing) { e.wake = 0; e.blinkT = -1; e.nextBlink = 1.5; if (!busy) hop(); }   // oh! you're back
    e.idle = 0; e.bit = null; e.dozing = false; e.gap = 0; e.last = null;
  }
  let out = {}, pose = {};
  const gf = e.wake < 0 && !e.dozing ? groomFace(dt) : null;
  if (e.wake >= 0) {   // startled awake: eyes snap open with small pupils, a quick "o"
    const u = e.wake += dt;
    out = { lid: kf(u, [[0, 1], [0.08, 0]]), pupil: kf(u, [[0, 0.72], [0.5, 0.72], [0.85, 1]]), mouth: { open: kf(u, [[0, 0.1], [0.1, 0.55], [0.45, 0.5], [0.75, 0]]), round: 1 } };
    if (u > 0.9) e.wake = -1;
  } else if (gf) { out = gf; pose = gf.pose; }
  else if (e.idle > IDLE.start) {
    if (!e.bit && !e.dozing) {
      if (e.idle > IDLE.doze) e.dozing = true;
      else if ((e.gap -= dt) <= 0) { e.bit = pickBit(); e.last = e.bit; e.u = 0; e.side = rng() < 0.5 ? -1 : 1; }
    }
    if (e.bit) {
      const b = BITS[e.bit]; e.u += dt; out = b.f(e.u, e.side);
      if (e.u >= b.dur) { e.bit = null; e.gap = 1.6 + rng() * 2.4; out = {}; }
    } else if (e.dozing) {   // heavy lids, a nod-off it catches itself in, then asleep: lids shut, mouth slack, breathing slowly
      const u = e.idle - IDLE.doze, k = smooth(0, 1.4, u), pet = groom.pet;
      const lid = kf(u, [[0, 0], [1.2, 0.64], [3.5, 0.8], [4.3, 0.9], [4.55, 0.42], [5.3, 0.6], [7.5, 0.87], [9.0, 1.0]]);
      const awake = kf(u, [[4.3, 0], [4.5, 1], [5.4, 1], [7.0, 0]]);   // the catch: mouth snaps shut, eyes up for a moment
      // the head droops as it nods off, jerks back up at the catch, then slumps and breathes once asleep
      const qT = u < 3.6 ? null : u < 4.4 ? NOD.droop * D * smooth(3.6, 4.3, u) : u < 4.9 ? NOD.jerk * D : u < 8.0 ? 0   // held upright between nods
        : (NOD.slump * smooth(8.0, 9.2, u) + NOD.breathe * Math.sin(u * 1.7) * smooth(9, 10, u)) * D;
      // combed in its sleep: the slack mouth closes into a smile and it nuzzles toward the comb
      out = { lid, gaze: [0, -0.6 * k * (1 - awake)], mouth: { open: k * (1 - awake) * (1 - pet) * (0.1 + 0.05 * Math.sin(u * 1.7)), round: 0.6 * k * (1 - pet), smile: MOUTH.smile * (1 - k) + (MOUTH.smile + 0.16) * pet } };
      pose = { pitch: qT, roll: pet > 0.01 ? groom.side * 3 * D * pet : null };
    }
  }
  steer(pose, dt);
  // blinking all along: a quick blink when you're around, a slower, heavier one when it's bored
  let nb = 0;
  if (e.blinkT < 0 && (e.dozing || e.wake >= 0 || groom.shakeT >= 0)) e.nextBlink = Math.max(e.nextBlink, 0.6);   // not while it nods off, startles or shakes
  else if (e.blinkT < 0) {
    if ((e.nextBlink -= dt) <= 0) { e.blinkT = 0; e.blinkDur = e.idle > IDLE.start ? 0.34 : 0.16; }
  } else {
    e.blinkT += dt; nb = Math.pow(Math.sin(Math.PI * Math.min(e.blinkT / e.blinkDur, 1)), 0.7);
    if (e.blinkT >= e.blinkDur) { e.blinkT = -1; e.dbl = !e.dbl && rng() < 0.18; e.nextBlink = e.dbl ? 0.1 : 2.2 + rng() * 4; nb = 0; }
  }
  e.lid = Math.max(nb, out.lid || 0); e.pupil = out.pupil || 1; e.gaze = out.gaze || null; e.mouth = out.mouth || null;
  const k = 1 - Math.exp(-dt * 10);
  e.lidSmile += ((out.lidSmile || 0) - e.lidSmile) * k; e.lidSlant += ((out.lidSlant || 0) - e.lidSlant) * k;
  // each eye: the shared lids, or squeezed shut where the comb passes (the other one winces along)
  for (let i = 0; i < 2; i++) e.lidEye[i] = Math.max(e.lid, groom.shut[i], 0.45 * groom.shut[1 - i]);
}
function cancelActions() {
  grab.active = false; if (shake.active) endShake();
  squish.active = false; squish.y = Infinity; setBusy('bSquish', false);
  righting.active = false;
}
function startShake() {
  cancelActions();
  const top = B.yTop, ND = B.NODE;
  let cx = 0, cy = 0, cz = 0, n = 0; shake.parts = [];
  for (let i = 0; i < NN; i++) { if (ND[i * 3 + 1] < top - V * 1.6) continue; shake.parts.push({ i, w: 0.4 + 0.6 * smooth(top - V * 1.6, top, ND[i * 3 + 1]) }); cx += X[i * 3]; cy += X[i * 3 + 1]; cz += X[i * 3 + 2]; n++; }
  shake.a0 = [cx / n, cy / n, cz / n];
  for (const p of shake.parts) { p.ox = X[p.i * 3] - shake.a0[0]; p.oy = X[p.i * 3 + 1] - shake.a0[1]; p.oz = X[p.i * 3 + 2] - shake.a0[2]; }
  const fwd = norm([cam.target[0] - cam.pos[0], 0, cam.target[2] - cam.pos[2]]);
  shake.fwd = fwd; shake.right = norm(cross(fwd, [0, 1, 0]));
  shake.t = 0; shake.active = true; shakeAnchor(0); setBusy('bShake', true);
}
function endShake() { shake.active = false; shake.parts = []; setBusy('bShake', false); }
function startSquish() {
  cancelActions();
  let top = 0; for (let i = 0; i < NN; i++) top = Math.max(top, X[i * 3 + 1]);
  squish.top0 = top; squish.min = Math.max(0.5, top * 0.52); squish.cx = bodyC[0]; squish.cz = bodyC[2];
  squish.t = 0; squish.active = true; squish.y = squishY(0); setBusy('bSquish', true);
}
function toss() {
  cancelActions();
  const com = bodyC, ang = rng() * TAU, spin = (6 + rng() * 6) * (rng() < 0.5 ? -1 : 1);
  const ax = [Math.cos(ang), 0, Math.sin(ang)];
  const v = [-com[0] * 1.3 + (rng() - .5) * 2.2, 21 + rng() * 5, -com[2] * 1.3 + (rng() - .5) * 2.2];
  for (let n = 0; n < NN; n++) {
    const rx = X[n * 3] - com[0], ry = X[n * 3 + 1] - com[1], rz = X[n * 3 + 2] - com[2];
    VEL[n * 3] = v[0] + spin * (ax[1] * rz - ax[2] * ry); VEL[n * 3 + 1] = v[1] + spin * (ax[2] * rx - ax[0] * rz); VEL[n * 3 + 2] = v[2] + spin * (ax[0] * ry - ax[1] * rx);
  }
}
function resetSim(drop = 0.6) {
  cancelActions();
  X.set(B.NODE); VEL.fill(0);
  for (let r = 0; r < NN; r++) { RQ[r * 4] = RQ[r * 4 + 1] = RQ[r * 4 + 2] = 0; RQ[r * 4 + 3] = 1; }
  bodyQ[0] = bodyQ[1] = bodyQ[2] = 0; bodyQ[3] = 1;
  for (let k = 0; k < 240; k++) substep(H);
  for (let n = 0; n < NN; n++) X[n * 3 + 1] += drop;
  VEL.fill(0); VPREV.fill(0); ACC.fill(0); LAGV.fill(0); resetMouth();
  for (let n = 0; n < NN; n++) { LAG[n * 3] = 0; LAG[n * 3 + 1] = -0.155; LAG[n * 3 + 2] = 0; }
  bodyFit(6);
}
function allocPhysics() {
  NN = B.NN;
  X = new Float64Array(NN * 3); PX = new Float64Array(NN * 3); VEL = new Float64Array(NN * 3);
  W = new Float64Array(NN); for (let n = 0; n < NN; n++) W[n] = 1 / B.MASS[n];
  VPREV = new Float64Array(NN * 3); ACC = new Float64Array(NN * 3); LAG = new Float64Array(NN * 3); LAGV = new Float64Array(NN * 3);
  RQ = new Float64Array(NN * 4); GX = new Float64Array(NN * 3); GC = new Float64Array(NN); SOFT = new Float64Array(NN);
  let cx = 0, cy = 0, cz = 0, M = 0; for (let n = 0; n < NN; n++) { const m = B.MASS[n]; cx += B.NODE[n * 3] * m; cy += B.NODE[n * 3 + 1] * m; cz += B.NODE[n * 3 + 2] * m; M += m; }
  bodyC0 = [cx / M, cy / M, cz / M];
}

/* =================================================================== RENDER DATA */
let DYN = new Float32Array(0), COMB = new Uint8Array(0), FN = new Float32Array(0);
let combDirty = true, smoothing = -1;
const NAP_LIFT = 0.15, NAP_GLOSS = 0.5;
function combFill() { for (let v = 0; v < COMB.length / 4; v++) { COMB[v * 4] = 255; COMB[v * 4 + 1] = 128; COMB[v * 4 + 2] = Math.round(NAP_LIFT * 255); COMB[v * 4 + 3] = Math.round(NAP_GLOSS * 255); } combDirty = true; }
function buildBody() {
  const { NV, EMB_N, EMB_W, IDX } = B;
  for (let v = 0; v < NV; v++) {
    const o8 = v * 8; let x = 0, y = 0, z = 0, lx = 0, ly = 0, lz = 0;
    for (let c = 0; c < 8; c++) { const n = EMB_N[o8 + c] * 3, w = EMB_W[o8 + c]; x += X[n] * w; y += X[n + 1] * w; z += X[n + 2] * w; lx += LAG[n] * w; ly += LAG[n + 1] * w; lz += LAG[n + 2] * w; }
    const o = v * 12; DYN[o] = x; DYN[o + 1] = y; DYN[o + 2] = z; DYN[o + 9] = lx; DYN[o + 10] = ly; DYN[o + 11] = lz;
  }
  FN.fill(0);
  for (let t = 0; t < IDX.length; t += 3) {
    const a = IDX[t], b = IDX[t + 1], c = IDX[t + 2], A = a * 12, Bb = b * 12, Cc = c * 12;
    const ux = DYN[Bb] - DYN[A], uy = DYN[Bb + 1] - DYN[A + 1], uz = DYN[Bb + 2] - DYN[A + 2], vx = DYN[Cc] - DYN[A], vy = DYN[Cc + 1] - DYN[A + 1], vz = DYN[Cc + 2] - DYN[A + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    FN[a * 3] += nx; FN[a * 3 + 1] += ny; FN[a * 3 + 2] += nz; FN[b * 3] += nx; FN[b * 3 + 1] += ny; FN[b * 3 + 2] += nz; FN[c * 3] += nx; FN[c * 3 + 1] += ny; FN[c * 3 + 2] += nz;
  }
  // nap: fur lies "down" in the toy's own frame
  const dx = -bodyR[1], dy = -bodyR[4], dz = -bodyR[7], bx = -bodyR[2], by = -bodyR[5], bz = -bodyR[8];
  for (let v = 0; v < NV; v++) {
    let nx = FN[v * 3], ny = FN[v * 3 + 1], nz = FN[v * 3 + 2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = v * 12; DYN[o + 3] = nx; DYN[o + 4] = ny; DYN[o + 5] = nz;
    let k = dx * nx + dy * ny + dz * nz, tx = dx - nx * k, ty = dy - ny * k, tz = dz - nz * k;
    const tl = Math.hypot(tx, ty, tz);
    if (tl < 0.35) { const k2 = bx * nx + by * ny + bz * nz, f = 1 - tl / 0.35; tx += (bx - nx * k2) * f; ty += (by - ny * k2) * f; tz += (bz - nz * k2) * f; }
    DYN[o + 6] = tx; DYN[o + 7] = ty; DYN[o + 8] = tz;
  }
}

/* ---------------------------------------------------------------- prop meshes */
function lathe(profile, segs, sx = 1, sz = 1) {
  const pos = [], idx = [], n = profile.length;
  for (let k = 0; k < n; k++) {
    const p = profile[Math.max(k - 1, 0)], q = profile[Math.min(k + 1, n - 1)];
    let tr = q[0] - p[0], ty = q[1] - p[1]; const tl = Math.hypot(tr, ty) || 1; tr /= tl; ty /= tl;
    for (let j = 0; j <= segs; j++) {
      const a = TAU * j / segs, c = Math.cos(a), s = Math.sin(a), r = profile[k][0];
      const nn = norm([ty * c / sx, -tr, ty * s / sz]);
      pos.push(r * c * sx, profile[k][1], r * s * sz, nn[0], nn[1], nn[2]);
    }
  }
  for (let k = 0; k < n - 1; k++) for (let j = 0; j < segs; j++) { const a = k * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return { pos, idx };
}
function fixWinding(m) {
  const P = m.pos, I = m.idx;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 6, b = I[t + 1] * 6, c = I[t + 2] * 6;
    const n = cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]);
    const vn = [P[a + 3] + P[b + 3] + P[c + 3], P[a + 4] + P[b + 4] + P[c + 4], P[a + 5] + P[b + 5] + P[c + 5]];
    if (dot(n, vn) < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k; }
  }
  return m;
}
const sphereProfile = []; for (let k = 0; k <= 18; k++) { const a = -Math.PI / 2 + Math.PI * k / 18; sphereProfile.push([Math.cos(a) + 1e-4, Math.sin(a)]); }
const cylProfile = [[0.001, -0.5], [0.97, -0.5], [1.0, -0.47], [1.0, 0.47], [0.97, 0.5], [0.001, 0.5]];
const PROP_MESHES = [fixWinding(lathe(sphereProfile, 28)), fixWinding(lathe(cylProfile, 64))];
const PM = { pos: [], idx: [], ranges: [] };
for (const m of PROP_MESHES) { const base = PM.pos.length / 6, first = PM.idx.length; PM.pos.push(...m.pos); for (const i of m.idx) PM.idx.push(i + base); PM.ranges.push({ first, count: m.idx.length }); }
const INST_EYES = 0, INST_DOMES = 4, INST_HAND = 6, INST_PLATE = 7, INST_LIDS = 8, NINST = 10;   // eyes: backs 0–1 and pupils 2–3 (discs), clear domes 4–5, lids 8–9
const INST = new Float32Array(NINST * 32);
function writeInst(k, pos, xa, ya, za, sx, sy, sz, prm) {
  const o = k * 32;
  INST[o] = xa[0] * sx; INST[o + 1] = xa[1] * sx; INST[o + 2] = xa[2] * sx; INST[o + 3] = 0;
  INST[o + 4] = ya[0] * sy; INST[o + 5] = ya[1] * sy; INST[o + 6] = ya[2] * sy; INST[o + 7] = 0;
  INST[o + 8] = za[0] * sz; INST[o + 9] = za[1] * sz; INST[o + 10] = za[2] * sz; INST[o + 11] = 0;
  INST[o + 12] = pos[0]; INST[o + 13] = pos[1]; INST[o + 14] = pos[2]; INST[o + 15] = 1;
  INST[o + 16] = xa[0] / sx; INST[o + 17] = xa[1] / sx; INST[o + 18] = xa[2] / sx; INST[o + 19] = 0;
  INST[o + 20] = ya[0] / sy; INST[o + 21] = ya[1] / sy; INST[o + 22] = ya[2] / sy; INST[o + 23] = 0;
  INST[o + 24] = za[0] / sz; INST[o + 25] = za[1] / sz; INST[o + 26] = za[2] / sz; INST[o + 27] = 0;
  INST[o + 28] = prm[0]; INST[o + 29] = prm[1]; INST[o + 30] = prm[2]; INST[o + 31] = prm[3];
}

/* =================================================================== THE HAND
   A procedurally sculpted right hand in a thumb–index pinch, gripping the toy for Shake.
   Bones are flattened round cones blended with smooth-min; nails are thin ellipsoids
   sitting proud of the nail bed; the palm is a tapered rounded box. The SDF is meshed
   with surface nets once (in slices, so the page never hitches) and each vertex carries
   anatomy for the skin shader: digit/phalanx, distance to the nearest joint, dorsal-ness,
   local thickness, nail coordinates and baked self-occlusion. Units: 1 = 10 cm. */
const HAND = { ready: false, range: null, caps: null }, H_GAP = {};
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vscl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function rotAxis(v, k, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), kd = dot(k, v), kx = cross(k, v);
  return [v[0] * c + kx[0] * s + k[0] * kd * (1 - c), v[1] * c + kx[1] * s + k[1] * kd * (1 - c), v[2] * c + kx[2] * s + k[2] * kd * (1 - c)];
}
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
const DEG = Math.PI / 180;

function primCone(bone, flat, k) {
  const ba = sub(bone.b, bone.a), l2 = dot(ba, ba), c = vlerp(bone.a, bone.b, 0.5);
  return { t: 0, bone, k, ax: bone.a[0], ay: bone.a[1], az: bone.a[2], bax: ba[0], bay: ba[1], baz: ba[2], l2, ra: bone.ra, rb: bone.rb,
    Dx: bone.D[0], Dy: bone.D[1], Dz: bone.D[2], fk: 1 / flat - 1, c, br: Math.sqrt(l2) * 0.5 + Math.max(bone.ra, bone.rb) };
}
function primSphere(c, r, k, bone) { return { t: 1, bone, k, c, r, br: r }; }
function primEllipsoid(c, U, Vv, Wd, ru, rv, rw, k, bone) { return { t: 2, bone, k, c, U, V: Vv, W: Wd, ru, rv, rw, br: Math.max(ru, rv, rw) }; }
function primBox(c, X1, Y1, Z1, hx, hy, hz, r, taper, k) { return { t: 3, bone: null, k, c, X: X1, Y: Y1, Z: Z1, hx, hy, hz, r, taper, br: Math.hypot(hx, hy, hz) * (1 + Math.abs(taper)) + r }; }

function evalPrim(P, x, y, z) {
  switch (P.t) {
    case 0: {   // flattened round cone (iq), dorsal axis squeezed for an oval cross-section
      let qx = x - P.ax, qy = y - P.ay, qz = z - P.az;
      const f = (qx * P.Dx + qy * P.Dy + qz * P.Dz) * P.fk; qx += P.Dx * f; qy += P.Dy * f; qz += P.Dz * f;
      const l2 = P.l2, rr = P.ra - P.rb, a2 = l2 - rr * rr, il2 = 1 / l2;
      const yy = qx * P.bax + qy * P.bay + qz * P.baz, zz = yy - l2;
      const wx = qx * l2 - P.bax * yy, wy = qy * l2 - P.bay * yy, wz = qz * l2 - P.baz * yy, x2 = wx * wx + wy * wy + wz * wz;
      const y2 = yy * yy * l2, z2 = zz * zz * l2, kk = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > kk) return Math.sqrt(x2 + z2) * il2 - P.rb;
      if (Math.sign(yy) * a2 * y2 < kk) return Math.sqrt(x2 + y2) * il2 - P.ra;
      return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - P.ra;
    }
    case 1: return Math.hypot(x - P.c[0], y - P.c[1], z - P.c[2]) - P.r;
    case 2: {
      const dx = x - P.c[0], dy = y - P.c[1], dz = z - P.c[2];
      const lx = (dx * P.U[0] + dy * P.U[1] + dz * P.U[2]) / P.ru, ly = (dx * P.V[0] + dy * P.V[1] + dz * P.V[2]) / P.rv, lz = (dx * P.W[0] + dy * P.W[1] + dz * P.W[2]) / P.rw;
      const k0 = Math.hypot(lx, ly, lz), k1 = Math.hypot(lx / P.ru, ly / P.rv, lz / P.rw);
      return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(P.ru, P.rv, P.rw);
    }
    default: {   // tapered rounded box (palm)
      const dx = x - P.c[0], dy = y - P.c[1], dz = z - P.c[2];
      const lx = dx * P.X[0] + dy * P.X[1] + dz * P.X[2], ly = dx * P.Y[0] + dy * P.Y[1] + dz * P.Y[2], lz = dx * P.Z[0] + dy * P.Z[1] + dz * P.Z[2];
      const sx = 1 + P.taper * clamp(ly / P.hy, -1, 1);
      const qx = Math.abs(lx) - (P.hx * sx - P.r), qy = Math.abs(ly) - (P.hy - P.r), qz = Math.abs(lz) - (P.hz - P.r);
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - P.r;
    }
  }
}
function sdfHand(prims, x, y, z) {
  let d = 1e9;
  for (let i = 0; i < prims.length; i++) {
    const P = prims[i], c = P.c;
    if (Math.hypot(x - c[0], y - c[1], z - c[2]) - P.br > d + P.k) continue;   // can't touch the blend
    d = smin(d, evalPrim(P, x, y, z), P.k);
  }
  return d;
}

// ---- skeleton ------------------------------------------------------------------
function handSkeleton() {
  const prims = [], bones = [];
  const addBone = (digit, phal, a, b, ra, rb, D) => { const dir = norm(sub(b, a)); const Dn = norm(sub(D, vscl(dir, dot(D, dir)))); const bone = { digit, phal, a, b, ra, rb, D: Dn, dir, L: cross(Dn, dir) }; bones.push(bone); prims.push(primCone(bone, 0.84, 0.022)); return bone; };
  const FINGERS = [
    { digit: 1, base: [0, 0.02, 0], lens: [0.42, 0.25, 0.22], radii: [0.087, 0.083, 0.077, 0.066], pinch: [10, 16, 10], spread: -3 },
    { digit: 2, base: [0.19, 0, -0.005], lens: [0.46, 0.29, 0.24], radii: [0.092, 0.088, 0.081, 0.069], pinch: [14, 20, 12], spread: 0 },
    { digit: 3, base: [0.37, 0.03, -0.012], lens: [0.43, 0.28, 0.23], radii: [0.088, 0.084, 0.077, 0.065], pinch: [48, 72, 40], spread: 4 },
    { digit: 4, base: [0.53, 0.09, -0.024], lens: [0.34, 0.2, 0.2], radii: [0.078, 0.073, 0.066, 0.056], pinch: [58, 82, 44], spread: 9 },
  ];
  const distal = {};
  for (const F of FINGERS) {
    const zA = [0, 0, 1], sp = F.spread * DEG;
    let d = rotAxis([0, -1, 0], zA, sp); const L = rotAxis([1, 0, 0], zA, sp); let D = [0, 0, 1];
    let p = F.base; const fl = F.pinch;
    for (let i = 0; i < 3; i++) {
      d = rotAxis(d, L, fl[i] * DEG); D = rotAxis(D, L, fl[i] * DEG);
      const q = vadd(p, vscl(d, F.lens[i]));
      const bone = addBone(F.digit, 2 - i, p, q, F.radii[i], F.radii[i + 1], D);
      if (i === 0) prims.push(primSphere(vadd(p, vscl(bone.D, 0.03)), F.radii[0] * 0.86, 0.035, bone));   // knuckle
      if (i === 2) distal[F.digit] = bone;
      p = q;
    }
  }
  // thumb: metacarpal from the heel of the hand, then two phalanges
  const cmc = [-0.07, 0.56, -0.12], mcLen = 0.42, pLen = 0.3, dLen = 0.26;
  // grip from above: thumb runs down the front in palmar abduction, its pad facing the index and middle fingers behind
  const d1 = norm([0.05, -0.58, -0.81]), d2 = norm([0.22, -0.92, -0.06]), d3 = norm([0.25, -0.96, 0.14]);
  const m = vadd(cmc, vscl(d1, mcLen)), ip = vadd(m, vscl(d2, pLen)), tip = vadd(ip, vscl(d3, dLen));
  const Dref = norm([-0.25, 0, -0.97]);
  addBone(0, 2, cmc, m, 0.13, 0.1, [-0.7, 0, 0.7]); addBone(0, 1, m, ip, 0.1, 0.092, Dref);
  const thumbD = addBone(0, 0, ip, tip, 0.092, 0.078, Dref);
  distal[0] = thumbD;
  // pads and nails on every distal phalanx
  for (const dg of [0, 1, 2, 3, 4]) {
    const b = distal[dg]; if (!b) continue;
    prims.push(primSphere(vadd(vadd(b.b, vscl(b.dir, -0.04)), vscl(b.D, -b.rb * 0.3)), b.rb * 0.9, 0.025, b));
    const nl = dg === 0 ? 0.085 : dg === 4 ? 0.058 : 0.072, nwid = b.rb * 0.82;
    const nc = vadd(vadd(b.b, vscl(b.dir, -nl * 0.85)), vscl(b.D, b.rb * 0.84 * 0.93));
    b.nail = { c: nc, len: nl, wid: nwid };
    prims.push(primEllipsoid(nc, b.L, b.dir, b.D, nwid, nl, 0.016, 0.006, b));
  }
  // palm and wrist
  prims.push(primBox([0.27, 0.43, -0.065], [1, 0, 0], [0, 1, 0], [0, 0, 1], 0.33, 0.43, 0.115, 0.075, -0.1, 0.075));
  const wrist = { digit: 6, phal: 0, a: [0.27, 0.8, -0.06], b: [0.3, 4.6, -0.03], ra: 0.235, rb: 0.3, D: [0, 0, 1], dir: norm([0.03, 3.8, 0.03]) };
  wrist.L = cross(wrist.D, wrist.dir); bones.push(wrist); prims.push(primCone(wrist, 0.7, 0.09));
  // frame: origin between the thumb pad and the palmar face of the index at the same height; y along the forearm, z toward the thumb
  const padT = vadd(vadd(thumbD.b, vscl(thumbD.dir, -0.05)), vscl(thumbD.D, -thumbD.rb * 0.84));
  let best = null;
  for (const b of bones) if (b.digit === 1) { const t = clamp(dot(sub(padT, b.a), b.dir), 0, len(sub(b.b, b.a))); const c = vadd(b.a, vscl(b.dir, t)), pp = vadd(c, vscl(b.D, -lerp(b.ra, b.rb, t / len(sub(b.b, b.a))) * 0.84)); if (!best || len(sub(pp, padT)) < len(sub(best, padT))) best = pp; }
  const o = vlerp(best, padT, 0.5);
  const ey = norm(sub(wrist.b, wrist.a)), zz = sub(padT, best), ez = norm(sub(zz, vscl(ey, dot(zz, ey))));
  H_GAP.pinch = len(sub(padT, best));
  const ex = cross(ey, ez);
  // simplified capsules for shadows and contact, in frame space
  const toF = p => { const q = sub(p, o); return [dot(q, ex), dot(q, ey), dot(q, ez)]; };
  const caps = [];
  for (const b of bones) if (b.digit !== 6 && (b.digit <= 1 || b.phal === 2)) caps.push([toF(b.a), toF(b.digit <= 1 ? b.b : distal[b.digit].b), (b.ra + b.rb) * 0.45]);
  caps.push([toF([0.27, 0.12, -0.065]), toF([0.27, 0.75, -0.065]), 0.24]);
  caps.push([toF([0.28, 0.95, -0.06]), toF([0.3, 3.6, -0.03]), 0.26]);
  return { prims, bones, distal, o, ex, ey, ez, caps, wrist, yCut: 1.3 };
}

// ---- meshing ------------------------------------------------------------------
const tick = () => new Promise(r => setTimeout(r, 0));
async function meshHand() {
  const H = handSkeleton(), prims = H.prims, F = (x, y, z) => sdfHand(prims, x, y, z);
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const P of prims) { if (P.bone && P.bone.digit === 6) continue; x0 = Math.min(x0, P.c[0] - P.br); x1 = Math.max(x1, P.c[0] + P.br); y0 = Math.min(y0, P.c[1] - P.br); y1 = Math.max(y1, P.c[1] + P.br); z0 = Math.min(z0, P.c[2] - P.br); z1 = Math.max(z1, P.c[2] + P.br); }
  const g = 0.017; x0 -= 0.06; y0 -= 0.06; z0 -= 0.06; x1 += 0.06; z1 += 0.06; y1 = H.yCut;
  const nx = Math.ceil((x1 - x0) / g) + 1, ny = Math.ceil((y1 - y0) / g) + 1, nz = Math.ceil((z1 - z0) / g) + 1;
  // narrow band: a coarse pass every 4 samples, exact values only where the surface can be
  const FV = new Float32Array(nx * ny * nz), CS = 4, cx = Math.ceil((nx - 1) / CS) + 1, cy = Math.ceil((ny - 1) / CS) + 1, cz = Math.ceil((nz - 1) / CS) + 1;
  const CV = new Float32Array(cx * cy * cz);
  let t0 = performance.now();
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) CV[(k * cy + j) * cx + i] = F(x0 + i * CS * g, y0 + j * CS * g, z0 + k * CS * g);
  const band = CS * g * 1.25;
  for (let k = 0; k < nz; k++) {
    const kc = Math.min(Math.floor(k / CS), cz - 2), tk = k / CS - kc;
    for (let j = 0; j < ny; j++) {
      const jc = Math.min(Math.floor(j / CS), cy - 2), tj = j / CS - jc;
      for (let i = 0; i < nx; i++) {
        const ic = Math.min(Math.floor(i / CS), cx - 2), ti = i / CS - ic, o0 = (kc * cy + jc) * cx + ic;
        const c00 = CV[o0] + (CV[o0 + 1] - CV[o0]) * ti, c10 = CV[o0 + cx] + (CV[o0 + cx + 1] - CV[o0 + cx]) * ti;
        const o1 = o0 + cx * cy, c01 = CV[o1] + (CV[o1 + 1] - CV[o1]) * ti, c11 = CV[o1 + cx] + (CV[o1 + cx + 1] - CV[o1 + cx]) * ti;
        const c = (c00 + (c10 - c00) * tj) * (1 - tk) + (c01 + (c11 - c01) * tj) * tk;
        FV[(k * ny + j) * nx + i] = Math.abs(c) < band ? F(x0 + i * g, y0 + j * g, z0 + k * g) : c;
      }
    }
    if (performance.now() - t0 > 10) { await tick(); t0 = performance.now(); }
  }
  // surface nets (one vertex per sign-changing cell, quads across sign-changing edges)
  const cid = (i, j, k) => (k * (ny - 1) + j) * (nx - 1) + i, cellV = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1), P = [];
  const CE = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let c = 0; c < 8; c++) { cv[c] = FV[((k + (c >> 2)) * ny + j + ((c >> 1) & 1)) * nx + i + (c & 1)]; if (cv[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of CE) { if ((cv[a] < 0) === (cv[b] < 0)) continue; const t = cv[a] / (cv[a] - cv[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    cellV[cid(i, j, k)] = P.length / 3; P.push(x0 + (i + sx / n) * g, y0 + (j + sy / n) * g, z0 + (k + sz / n) * g);
  }
  const fv = (i, j, k) => FV[(k * ny + j) * nx + i], quads = [];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) if ((fv(i, j, k) < 0) !== (fv(i + 1, j, k) < 0)) quads.push(cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k));
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if ((fv(i, j, k) < 0) !== (fv(i, j + 1, k) < 0)) quads.push(cid(i - 1, j, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i - 1, j, k));
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) if ((fv(i, j, k) < 0) !== (fv(i, j, k + 1) < 0)) quads.push(cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k));
  await tick();
  // project onto the surface, gradient normals, anatomy attributes, baked occlusion
  const NV = P.length / 3, OUT = new Float32Array(NV * 14), e = g * 0.25;
  const TET = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
  const grad = (x, y, z) => { let gx = 0, gy = 0, gz = 0; for (const [a, b, c] of TET) { const f = F(x + a * e, y + b * e, z + c * e); gx += a * f; gy += b * f; gz += c * f; } return norm([gx, gy, gz]); };
  t0 = performance.now();
  for (let v = 0; v < NV; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    for (let it = 0; it < 2; it++) { const f = F(x, y, z), n = grad(x, y, z); x -= f * n[0]; y -= f * n[1]; z -= f * n[2]; }
    const n = grad(x, y, z);
    // nearest anatomy (raw, unblended distance)
    let best = 1e9, bone = null;
    for (const Pm of prims) { if (!Pm.bone) continue; const d = evalPrim(Pm, x, y, z); if (d < best) { best = d; bone = Pm.bone; } }
    if (!bone) bone = H.wrist;
    const p = [x, y, z], ba = sub(bone.b, bone.a), bl = len(ba), t = dot(sub(p, bone.a), bone.dir);
    // distance to the nearest interphalangeal joint only (the knuckle line on the back of the hand stays smooth)
    const axial = bone.digit === 6 ? 1 : bone.phal === 2 ? t - bl : bone.phal === 1 ? (Math.abs(t) < Math.abs(t - bl) ? t : t - bl) : t;
    const dors = dot(n, bone.D), rad = lerp(bone.ra, bone.rb, clamp(t / bl, 0, 1));
    let u = 9, vv = 9, nail = 0, tipM = 0;   // u, v only exist on the distal pads; far values switch the pad detail off smoothly
    if (bone.phal === 0 && bone.digit <= 4) {
      const q = sub(p, bone.b); u = dot(q, bone.L); vv = -dot(q, bone.dir);   // v measured back from the tip
      tipM = 1 - smooth(0.02, 0.12, vv);
      if (bone.nail) { const nq = sub(p, bone.nail.c), nu = dot(nq, bone.L) / bone.nail.wid, nvv = dot(nq, bone.dir) / bone.nail.len; nail = (1 - smooth(0.82, 1.0, Math.pow(Math.abs(nu), 2.4) + Math.pow(Math.abs(nvv), 2.2))) * smooth(0.25, 0.55, dors); }
    }
    let occ = 0, w = 1;
    for (let s = 1; s <= 5; s++) { const h = 0.022 * s, d = F(x + n[0] * h, y + n[1] * h, z + n[2] * h); occ += (h - d) * w; w *= 0.6; }
    const ao = clamp(1 - occ * 7, 0.3, 1);
    OUT.set([x, y, z, n[0], n[1], n[2], tipM, axial, dors, rad, u, vv, nail, ao], v * 14);
    if (performance.now() - t0 > 10) { await tick(); t0 = performance.now(); }
  }
  // forearm: an oval tube continuing the wrist above the sculpted region
  const W = H.wrist, wl = len(sub(W.b, W.a)), tubeStart = (H.yCut - 0.05 - W.a[1]) / W.dir[1];
  const RINGS = 26, SEGS = 40, tubeBase = NV, TUBE = [];
  const wx = norm(cross(W.dir, W.D)), wz = W.D;
  for (let r = 0; r < RINGS; r++) {
    const s = tubeStart + (wl - tubeStart) * r / (RINGS - 1), c = vadd(W.a, vscl(W.dir, s)), rad = lerp(W.ra, W.rb, s / wl) * 0.997;
    for (let k = 0; k <= SEGS; k++) {
      const a = TAU * k / SEGS, ca = Math.cos(a), sa = Math.sin(a);
      const p = vadd(c, vadd(vscl(wx, ca * rad), vscl(wz, sa * rad * 0.7))), n = norm(vadd(vscl(wx, ca / rad), vscl(wz, sa / (rad * 0.7))));
      TUBE.push(p[0], p[1], p[2], n[0], n[1], n[2], 0, 1, n[0] * wz[0] + n[1] * wz[1] + n[2] * wz[2], rad, 9, 9, 0, 1);
    }
  }
  const ALL = new Float32Array(OUT.length + TUBE.length); ALL.set(OUT); ALL.set(TUBE, OUT.length);
  const idx = [];
  const tri = (a, b, c) => {
    const A = a * 14, Bb = b * 14, Cc = c * 14;
    const nn = cross([ALL[Bb] - ALL[A], ALL[Bb + 1] - ALL[A + 1], ALL[Bb + 2] - ALL[A + 2]], [ALL[Cc] - ALL[A], ALL[Cc + 1] - ALL[A + 1], ALL[Cc + 2] - ALL[A + 2]]);
    if (len(nn) < 1e-12) return;
    const vn = [ALL[A + 3] + ALL[Bb + 3] + ALL[Cc + 3], ALL[A + 4] + ALL[Bb + 4] + ALL[Cc + 4], ALL[A + 5] + ALL[Bb + 5] + ALL[Cc + 5]];
    if (dot(nn, vn) >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const d2 = (a, b) => (ALL[a * 14] - ALL[b * 14]) ** 2 + (ALL[a * 14 + 1] - ALL[b * 14 + 1]) ** 2 + (ALL[a * 14 + 2] - ALL[b * 14 + 2]) ** 2;
  for (let q = 0; q < quads.length; q += 4) {
    const a = cellV[quads[q]], b = cellV[quads[q + 1]], c = cellV[quads[q + 2]], dd = cellV[quads[q + 3]];
    if (a < 0 || b < 0 || c < 0 || dd < 0) continue;
    if (d2(a, c) < d2(b, dd)) { tri(a, b, c); tri(a, c, dd); } else { tri(a, b, dd); tri(b, c, dd); }
  }
  for (let r = 0; r < RINGS - 1; r++) for (let k = 0; k < SEGS; k++) { const a = tubeBase + r * (SEGS + 1) + k, b = a + SEGS + 1; tri(a, b, a + 1); tri(a + 1, b, b + 1); }
  // into the pose frame
  const { o, ex, ey, ez } = H;
  for (let v = 0; v < ALL.length / 14; v++) {
    const k = v * 14, q = [ALL[k] - o[0], ALL[k + 1] - o[1], ALL[k + 2] - o[2]], n = [ALL[k + 3], ALL[k + 4], ALL[k + 5]];
    ALL[k] = dot(q, ex); ALL[k + 1] = dot(q, ey); ALL[k + 2] = dot(q, ez);
    ALL[k + 3] = dot(n, ex); ALL[k + 4] = dot(n, ey); ALL[k + 5] = dot(n, ez);
  }
  return { verts: ALL, idx: Uint32Array.from(idx), caps: H.caps, grid: [nx, ny, nz] };
}

async function buildHands() {
  const hand = await meshHand();
  HAND.range = { first: 0, count: hand.idx.length }; HAND.caps = hand.caps;
  const Bu = GPUBufferUsage;
  bufs.hv = device.createBuffer({ size: hand.verts.byteLength, usage: Bu.VERTEX | Bu.COPY_DST }); device.queue.writeBuffer(bufs.hv, 0, hand.verts);
  bufs.hi = device.createBuffer({ size: hand.idx.byteLength, usage: Bu.INDEX | Bu.COPY_DST }); device.queue.writeBuffer(bufs.hi, 0, hand.idx);
  HAND.ready = true;
}

/* ---------------------------------------------------------------- comb strokes (per vertex) */
function combStroke(hit, dw) {
  const { NV, REST } = B;
  const lw = len(dw); if (lw < 1e-5) return;
  const rad = 0.2, r2 = rad * rad, hr = hit.rest;
  let sw = 0, sa = 0;   // how well the stroke runs with the nap: +1 with the grain, -1 against
  for (let v = 0; v < NV; v++) {
    const ddx = REST[v * 3] - hr[0], ddy = REST[v * 3 + 1] - hr[1], ddz = REST[v * 3 + 2] - hr[2], d2 = ddx * ddx + ddy * ddy + ddz * ddz;
    if (d2 > r2) continue;
    const o = v * 12, N = [DYN[o + 3], DYN[o + 4], DYN[o + 5]];
    if (dot(N, hit.N) < 0.2) continue;
    let T = [DYN[o + 6], DYN[o + 7], DYN[o + 8]]; T = norm(T);
    const Bv = cross(N, T), ts = dot(dw, T), tb = dot(dw, Bv), l = Math.hypot(ts, tb); if (l < 1e-6) continue;
    const dx = ts / l, dy = tb / l, lift = clamp((1 - dx) * 0.55, 0, 1), gloss = clamp((1 + dx) * 0.5, 0, 1);
    const w = Math.pow(1 - d2 / r2, 2) * 0.75, k = v * 4; sw += w; sa += w * dx;
    let cx = COMB[k] / 127.5 - 1, cy = COMB[k + 1] / 127.5 - 1;
    cx += (dx - cx) * w; cy += (dy - cy) * w; const cl = Math.hypot(cx, cy) || 1; cx /= cl; cy /= cl;
    COMB[k] = Math.round((cx * .5 + .5) * 255); COMB[k + 1] = Math.round((cy * .5 + .5) * 255);
    COMB[k + 2] = Math.round(lerp(COMB[k + 2] / 255, lift, w) * 255); COMB[k + 3] = Math.round(lerp(COMB[k + 3] / 255, gloss, w) * 255);
  }
  combDirty = true;
  if (sw > 0) groomStroke(hit, dw, sa / sw);
}
function updateSmoothing(dt) {
  if (smoothing < 0) return;
  smoothing += dt / 0.9;
  const front = smoothing * 1.3, L0 = Math.round(NAP_LIFT * 255), G0 = Math.round(NAP_GLOSS * 255), top = B.yTop;
  for (let v = 0; v < B.NV; v++) {
    const p = (top - B.REST[v * 3 + 1]) / top, w = clamp((front - p) * 3, 0, 1) * 0.3; if (w <= 0) continue;
    const o = v * 4; COMB[o] += (255 - COMB[o]) * w; COMB[o + 1] += (128 - COMB[o + 1]) * w; COMB[o + 2] += (L0 - COMB[o + 2]) * w; COMB[o + 3] += (G0 - COMB[o + 3]) * w;
  }
  if (smoothing >= 1) { combFill(); smoothing = -1; }
  combDirty = true;
}

/* ---------------------------------------------------------------- picking (ray vs deformed mesh, blocked AABBs) */
const BLOCK = 96;
let blockBox = new Float32Array(0), blocksDirty = true;
function updateBlocks() {
  blocksDirty = false;
  const I = B.IDX, nb = Math.ceil(I.length / 3 / BLOCK);
  if (blockBox.length !== nb * 6) blockBox = new Float32Array(nb * 6);
  for (let b = 0; b < nb; b++) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (let t = b * BLOCK; t < Math.min((b + 1) * BLOCK, I.length / 3); t++) for (let c = 0; c < 3; c++) {
      const o = I[t * 3 + c] * 12; x0 = Math.min(x0, DYN[o]); x1 = Math.max(x1, DYN[o]); y0 = Math.min(y0, DYN[o + 1]); y1 = Math.max(y1, DYN[o + 1]); z0 = Math.min(z0, DYN[o + 2]); z1 = Math.max(z1, DYN[o + 2]);
    }
    const p = params.pile / 100; blockBox.set([x0 - p, y0 - p, z0 - p, x1 + p, y1 + p, z1 + p], b * 6);
  }
}
function pickSurface(ro, rd) {
  if (!B) return null;
  if (blocksDirty) updateBlocks();
  const I = B.IDX, nb = blockBox.length / 6, off = params.pile / 100 * 0.7;
  let best = Infinity, bt = -1, bu = 0, bv = 0;
  const inv = [1 / (rd[0] || 1e-9), 1 / (rd[1] || 1e-9), 1 / (rd[2] || 1e-9)];
  for (let b = 0; b < nb; b++) {
    let tmin = -Infinity, tmax = Infinity;
    for (let a = 0; a < 3; a++) { const t1 = (blockBox[b * 6 + a] - ro[a]) * inv[a], t2 = (blockBox[b * 6 + 3 + a] - ro[a]) * inv[a]; tmin = Math.max(tmin, Math.min(t1, t2)); tmax = Math.min(tmax, Math.max(t1, t2)); }
    if (tmax < Math.max(tmin, 0) || tmin > best) continue;
    for (let t = b * BLOCK; t < Math.min((b + 1) * BLOCK, I.length / 3); t++) {
      const A = I[t * 3] * 12, Bb = I[t * 3 + 1] * 12, Cc = I[t * 3 + 2] * 12;
      // offset the triangle outward by the pile so the fur tips are what you touch
      const ax = DYN[A] + DYN[A + 3] * off, ay = DYN[A + 1] + DYN[A + 4] * off, az = DYN[A + 2] + DYN[A + 5] * off;
      const e1x = DYN[Bb] + DYN[Bb + 3] * off - ax, e1y = DYN[Bb + 1] + DYN[Bb + 4] * off - ay, e1z = DYN[Bb + 2] + DYN[Bb + 5] * off - az;
      const e2x = DYN[Cc] + DYN[Cc + 3] * off - ax, e2y = DYN[Cc + 1] + DYN[Cc + 4] * off - ay, e2z = DYN[Cc + 2] + DYN[Cc + 5] * off - az;
      const px = rd[1] * e2z - rd[2] * e2y, py = rd[2] * e2x - rd[0] * e2z, pz = rd[0] * e2y - rd[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
      const id = 1 / det, sx = ro[0] - ax, sy = ro[1] - ay, sz = ro[2] - az, u = (sx * px + sy * py + sz * pz) * id; if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (rd[0] * qx + rd[1] * qy + rd[2] * qz) * id; if (v < 0 || u + v > 1) continue;
      const tt = (e2x * qx + e2y * qy + e2z * qz) * id;
      if (tt > 1e-4 && tt < best) { best = tt; bt = t; bu = u; bv = v; }
    }
  }
  if (bt < 0) return null;
  const vi = [I[bt * 3], I[bt * 3 + 1], I[bt * 3 + 2]], wv = [1 - bu - bv, bu, bv];
  const lerp3 = (arr, stride, off2) => [0, 1, 2].map(c => vi.reduce((s, v, k) => s + arr[v * stride + off2 + c] * wv[k], 0));
  const p = [ro[0] + rd[0] * best, ro[1] + rd[1] * best, ro[2] + rd[2] * best];
  const N = norm(lerp3(DYN, 12, 3)), T = norm(lerp3(DYN, 12, 6));
  return { p, N, T, B: cross(N, T), rest: lerp3(B.REST, 3, 0), t: best };
}

/* =================================================================== CAMERA */
const cam = { yaw: 0.32, pitch: 0.36, dist: 9.4, tYaw: 0.32, tPitch: 0.36, tDist: 9.4, target: [0, 0.9, 0], focus: [0, 0.9, 0], fov: 30 * Math.PI / 180, pos: [0, 0, 0], shiftX: 0, shiftY: 0 };
const VIEW = new Float32Array(16), PROJ = new Float32Array(16), VP = new Float32Array(16), IVP = new Float32Array(16);
function mul4(a, b, o) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
function invert4(m, o) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3], a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7], a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11], a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det; o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det; o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det; o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det; o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return o;
}
// The tile's camera is the studio portraits' (yaw 0.3, pitch 0.16, fov 24°), with the 14×14 avatar grid spanning
// FRAME of the tile and centred, so at rest the live plush lines up with its still. It holds still while the plush
// is held, so the plush stays under the cursor; let go, it follows softly, backing off a little while it is up in the air.
const TILE_CAM = { yaw: 0.3, pitch: 0.16, fov: 24 * Math.PI / 180 };
const camC = [0, 0, 0];
let camReady = false;
function gridCentre() {
  let ox = 0, oy = 0, oz = 0;
  const NV = B.NV, R = B.REST;
  for (let v = 0; v < NV; v++) { ox += DYN[v * 12] - R[v * 3]; oy += DYN[v * 12 + 1] - R[v * 3 + 1]; oz += DYN[v * 12 + 2] - R[v * 3 + 2]; }
  return [ox / NV, oy / NV + (B.yb - 7 + (B.def.yShift || 0)) * V, oz / NV];
}
function updateCamera(dt, aspect) {
  const c = gridCentre();
  if (!camReady) { camC[0] = c[0]; camC[1] = c[1]; camC[2] = c[2]; camReady = true; }
  const k = grab.active ? 0 : 1 - Math.exp(-dt * 2.2);
  for (let i = 0; i < 3; i++) camC[i] += (c[i] - camC[i]) * k;
  const lifted = Math.max(0, camC[1] - restC);
  const dist = 7 * V / (Math.tan(TILE_CAM.fov / 2) * FRAME) + lifted * 0.9;
  const { yaw, pitch } = TILE_CAM;
  const e = [camC[0] + dist * Math.sin(yaw) * Math.cos(pitch), camC[1] + dist * Math.sin(pitch), camC[2] + dist * Math.cos(yaw) * Math.cos(pitch)];
  cam.pos = e; cam.target = camC;
  const z = norm(sub(e, camC)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  VIEW.set([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
  const f = 1 / Math.tan(TILE_CAM.fov / 2), n = 0.1, fa = 120;
  PROJ.fill(0); PROJ[0] = f / aspect; PROJ[5] = f; PROJ[10] = fa / (n - fa); PROJ[11] = -1; PROJ[14] = n * fa / (n - fa);
  mul4(PROJ, VIEW, VP); invert4(VP, IVP);
}
function screenRay(px, py) {
  const w = cssW, h = cssH, nx = px / w * 2 - 1, ny = 1 - py / h * 2;
  const un = (z) => { const m = IVP, x = m[0] * nx + m[4] * ny + m[8] * z + m[12], y = m[1] * nx + m[5] * ny + m[9] * z + m[13], zz = m[2] * nx + m[6] * ny + m[10] * z + m[14], ww = m[3] * nx + m[7] * ny + m[11] * z + m[15]; return [x / ww, y / ww, zz / ww]; };
  const a = un(0), b = un(1);
  return { o: a, d: norm(sub(b, a)) };
}

/* =================================================================== WGSL */
const TABLE_RES = 320, TABLE_SPAN = 13.0;
const WGSL_COMMON = /* wgsl */`
struct Scene {
  viewProj: mat4x4f, invViewProj: mat4x4f,
  camPos: vec4f, keyDir: vec4f, keyCol: vec4f, fillDir: vec4f, fillCol: vec4f, rimDir: vec4f, rimCol: vec4f,
  furA: vec4f, furB: vec4f, blush: vec4f, misc: vec4f,
  bodyC: vec4f, eyeA: vec4f, eyeB: vec4f, quilt: vec4f,
  view: vec4f, thread: vec4f, plate: vec4f, sky: vec4f, ground: vec4f,
  mouth: vec4f, mouthB: vec4f, mouthC: vec4f,
};
const PI = 3.14159265;
const TAU = 6.28318531;
const TABLE_RES = ${TABLE_RES}u;
const TABLE_SPAN = ${TABLE_SPAN.toFixed(2)};
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn pcg(v: u32) -> u32 { let s = v * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
fn hash4(a: u32, b: u32, c: u32) -> vec4f {
  let h = pcg((a * 73856093u) ^ (b * 19349663u) ^ (c * 83492791u));
  let g = pcg(h ^ 0x9E3779B9u);
  return vec4f(f32(h & 0xFFFFu), f32(h >> 16u), f32(g & 0xFFFFu), f32(g >> 16u)) * (1.0 / 65535.0);
}
fn hash1(a: u32, b: u32, c: u32) -> f32 { return f32(pcg((a * 73856093u) ^ (b * 19349663u) ^ (c * 83492791u)) >> 8u) * (1.0 / 16777215.0); }
fn tonemap(c: vec3f) -> vec3f {
  let x = max(c * S.misc.w, vec3f(0.0));
  let k = 0.66;
  let hi = k + (1.0 - k) * (1.0 - exp(-(x - k) / (1.0 - k)));
  return pow(select(x, hi, x > vec3f(k)), vec3f(1.0 / 2.2));
}
fn capShadow(ro: vec3f, rd: vec3f, a: vec3f, b: vec3f, r: f32, k: f32) -> f32 {
  let ba = b - a; let oa = ro - a;
  let oad = dot(oa, rd); let dba = dot(rd, ba); let baba = dot(ba, ba); let oaba = dot(oa, ba);
  let den = max(baba - dba * dba, 1e-6);
  var th = vec2f(-oad * baba + dba * oaba, oaba - oad * dba) / den;
  th.x = max(th.x, 0.0001);
  th.y = clamp(th.y, 0.0, 1.0);
  let d = length(a + ba * th.y - (ro + rd * th.x)) - r;
  let s = sat(k * d / th.x + 0.5);
  return s * s * (3.0 - 2.0 * s);
}
fn occlusion(p: vec3f, n: vec3f, skipG: f32) -> vec2f {
  var ao = 1.0;
  var sh = 1.0;
  let L = S.keyDir.xyz;
  let cnt = u32(S.misc.x);
  for (var i = 0u; i < cnt; i = i + 1u) {
    let A = OCC[2u * i];
    let Bq = OCC[2u * i + 1u];
    if (abs(Bq.w - skipG) < 0.5) { continue; }
    let a = A.xyz; let b = Bq.xyz; let r = A.w;
    let ba = b - a;
    let m = (a + b) * 0.5 - p;
    let R = 0.5 * length(ba) + r;
    let d2 = dot(m, m);
    if (d2 < R * R * 49.0) {
      let hh = sat(dot(p - a, ba) / max(dot(ba, ba), 1e-6));
      let dv = a + ba * hh - p;
      let l = max(length(dv), 1e-4);
      let nl = dot(n, dv) / l;
      let rl = sat(r / l);
      ao *= 1.0 - 0.85 * sat(nl * 0.8 + 0.2) * rl * sqrt(rl) * sqrt(sqrt(rl));
    }
    let tl = dot(m, L);
    let reach = R + 0.25 + 0.22 * max(tl, 0.0);
    if (tl > -R && d2 - tl * tl < reach * reach) { sh = min(sh, capShadow(p, L, a, b, r, 5.0)); }
  }
  return vec2f(ao, sh);
}
fn floorAO(p: vec3f, n: vec3f) -> f32 {
  let k = exp(-max(p.y, 0.0) / 0.13);
  return mix(1.0, 0.38 + 0.62 * sat(n.y * 0.5 + 0.5), k);
}
fn studioEnv(d: vec3f) -> vec3f {
  var c = mix(vec3f(0.30, 0.28, 0.26), vec3f(0.60, 0.58, 0.55), sat(d.y * 0.6 + 0.5));
  let k = S.keyDir.xyz;
  let ku = normalize(cross(k, vec3f(0.0, 1.0, 0.0)));
  let kv = cross(ku, k);
  let kd = dot(d, k);
  if (kd > 0.0) {
    let q = vec2f(dot(d, ku), dot(d, kv)) / kd;
    c += S.keyCol.xyz * (1.0 - smoothstep(0.30, 0.36, abs(q.x))) * (1.0 - smoothstep(0.21, 0.26, abs(q.y))) * 9.0;
  }
  let r = S.rimDir.xyz;
  let ru = normalize(cross(r, vec3f(0.0, 1.0, 0.0)));
  let rv = cross(ru, r);
  let rdd = dot(d, r);
  if (rdd > 0.0) {
    let q = vec2f(dot(d, ru), dot(d, rv)) / rdd;
    c += S.rimCol.xyz * (1.0 - smoothstep(0.06, 0.09, abs(q.x))) * (1.0 - smoothstep(0.5, 0.62, abs(q.y))) * 5.0;
  }
  if (d.y < 0.0) { c = mix(c, vec3f(0.74, 0.69, 0.61), sat(-d.y * 5.0)); }
  return c;
}
`;
const WGSL_RENDER = /* wgsl */`
@group(0) @binding(0) var<uniform> S: Scene;
@group(0) @binding(1) var<storage, read> OCC: array<vec4f>;
@group(0) @binding(2) var tableTex: texture_2d<f32>;
@group(0) @binding(3) var linSamp: sampler;

fn vnoise(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let o = vec2u(vec2i(i) + vec2i(65536));
  return mix(mix(hash1(o.x, o.y, 3u), hash1(o.x + 1u, o.y, 3u), u.x), mix(hash1(o.x, o.y + 1u, 3u), hash1(o.x + 1u, o.y + 1u, 3u), u.x), u.y);
}
fn backdrop(rd: vec3f) -> vec3f { return mix(vec3f(0.70, 0.655, 0.59), vec3f(0.54, 0.51, 0.47), smoothstep(0.0, 0.6, rd.y)); }
fn vignette(fc: vec2f) -> f32 {
  let res = S.view.xy;
  let uv = fc / res;
  let vg = length((uv - vec2f(0.5 + S.view.z * 0.25, 0.5)) * vec2f(res.x / res.y, 1.0));
  return mix(1.0, 0.80, smoothstep(0.45, 1.35, vg));
}
fn finish(col: vec3f, fc: vec2f) -> vec4f {
  let dith = (hash1(u32(fc.x), u32(fc.y), 9u) - 0.5) / 255.0;
  return vec4f(tonemap(col * vignette(fc)) + dith, 1.0);
}
@vertex fn vsBack(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 1.0, 1.0);
}
@fragment fn fsBack(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  if (S.misc.y > 0.5) { return vec4f(vec3f(select(1.0, 0.0, S.misc.y > 2.5)), 1.0); }   // portrait mode: seamless white (black for the matte pass)
  let uv = fc.xy / S.view.xy;
  let ndc = vec2f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  let a = S.invViewProj * vec4f(ndc, 0.0, 1.0);
  let b = S.invViewProj * vec4f(ndc, 1.0, 1.0);
  return finish(backdrop(normalize(b.xyz / b.w - a.xyz / a.w)), fc.xy);
}
struct TabOut { @builtin(position) clip: vec4f, @location(0) wp: vec3f };
@vertex fn vsTable(@builtin(vertex_index) i: u32) -> TabOut {
  var q = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0));
  let p = vec3f(q[i].x * 80.0 + S.bodyC.x, 0.0, q[i].y * 80.0 + S.bodyC.z);
  var o: TabOut;
  o.clip = S.viewProj * vec4f(p, 1.0);
  o.wp = p;
  return o;
}
@fragment fn fsTable(v: TabOut) -> @location(0) vec4f {
  let p = v.wp;
  let toCam = p - S.camPos.xyz;
  let t = length(toCam);
  let bg = backdrop(toCam / t);
  let tuv = (p.xz - S.bodyC.xz) / TABLE_SPAN + 0.5;
  let edge = smoothstep(0.0, 0.06, min(min(tuv.x, tuv.y), min(1.0 - tuv.x, 1.0 - tuv.y)));
  let oc = mix(vec2f(1.0), textureSampleLevel(tableTex, linSamp, clamp(tuv, vec2f(0.0), vec2f(1.0)), 0.0).xy, edge);
  if (S.misc.y > 0.5) {   // portrait mode: plain white sweep, soft contact shadow only when asked for (misc.y = 2)
    if (S.misc.y > 2.5) { return vec4f(0.0, 0.0, 0.0, 1.0); }   // black for the matte pass
    let shade = select(1.0, mix(1.0, oc.x * (0.6 + 0.4 * oc.y), 0.9), S.misc.y > 1.5);
    return vec4f(vec3f(pow(shade, 1.0 / 2.2)), 1.0);
  }
  var alb = vec3f(0.80, 0.745, 0.665);
  let fade = 1.0 - smoothstep(8.0, 20.0, t);
  var n1 = 0.5;
  if (fade > 0.0) { n1 = vnoise(p.xz * 17.0) * 0.55 + vnoise(p.xz * 41.0 + 7.0) * 0.45; }
  alb *= 1.0 + ((n1 - 0.5) * 0.05 + (vnoise(p.xz * 1.9 + 3.0) - 0.5) * 0.05) * fade;
  let L = S.keyDir.xyz;
  let lit = S.keyCol.xyz * max(L.y, 0.0) * oc.y + S.sky.xyz * oc.x + S.fillCol.xyz * 0.3 * oc.x;
  let pool = mix(1.04, 0.80, smoothstep(1.0, 11.0, length(p.xz - S.bodyC.xz * 0.6)));
  let tc = alb * lit * pool + S.furA.xyz * 0.06 * (1.0 - oc.x);
  return finish(mix(tc, bg, smoothstep(10.0, 34.0, t)), v.clip.xy);
}

/* ------------------------------------------------ fur shells, strands placed in fabric rest space */
struct FurIn {
  @location(0) pos: vec3f, @location(1) nrm: vec3f, @location(2) tan: vec3f, @location(3) lag: vec3f,
  @location(4) rest: vec3f, @location(5) rnrm: vec3f, @location(6) seam: f32, @location(7) region: f32,
  @location(8) occ: vec2f, @location(9) comb: vec4f,
};
struct FurOut {
  @builtin(position) clip: vec4f,
  @location(0) wpos: vec3f,
  @location(1) nrm: vec3f,
  @location(2) strand: vec3f,
  @location(3) rest: vec3f,
  @location(4) rnrm: vec3f,
  @location(5) occ: vec2f,
  @location(6) comb: vec4f,
  @location(7) misc: vec3f,
};
@vertex fn vsFur(in: FurIn, @builtin(instance_index) ii: u32) -> FurOut {
  var o: FurOut;
  let t = f32(ii) / S.furB.w;
  var cd = in.comb.xy * 2.0 - 1.0;
  cd = cd / max(length(cd), 1e-3);
  let lift = in.comb.z;
  let N = normalize(in.nrm);
  var Tg = in.tan - N * dot(N, in.tan);
  Tg = Tg / max(length(Tg), 1e-6);
  let cw = Tg * cd.x + cross(N, Tg) * cd.y;
  let pile = S.furA.w * (1.0 - 0.55 * in.seam);
  var bend = cw * mix(0.95, 0.16, lift) + in.lag;
  bend = bend - N * dot(bend, N);
  let bl = length(bend);
  if (bl > 1.35) { bend = bend * (1.35 / bl); }
  let bk = min(bl, 1.0);
  let wp = in.pos + (N * t * (1.0 - 0.28 * bk * t) + bend * t * t * 0.6) * pile;
  o.clip = S.viewProj * vec4f(wp, 1.0);
  o.wpos = wp;
  o.nrm = N;
  o.strand = N * (1.0 - 0.3 * bk * t) + bend * (0.15 + 1.1 * t);
  o.rest = in.rest;
  o.rnrm = in.rnrm;
  o.occ = in.occ;
  o.comb = vec4f(cd, lift, in.comb.w);
  o.misc = vec3f(t, in.seam, in.region);
  return o;
}
fn strand3(P: vec3f, N: vec3f, t: f32, cell: f32, seed: u32, hmin: f32, rb: f32, fw: f32) -> vec2f {
  if (t >= 1.0) { return vec2f(0.0, 0.5); }
  let q = P / cell;
  let ci = floor(q);
  let ic = vec3u(vec3i(ci) + vec3i(32768));
  let h = hash4(ic.x, ic.y, ic.z ^ seed);
  let h2 = hash4(ic.z + 17u, ic.x ^ seed, ic.y);
  let dv = q - (ci + vec3f(0.24) + 0.52 * vec3f(h.x, h.y, h2.x));
  let d = length(dv - N * dot(dv, N));
  let height = hmin + (1.0 - hmin) * h.z;
  let tt = t / height;
  let r = rb * (1.0 - 0.8 * pow(min(tt, 1.0), 1.25)) * (0.82 + 0.36 * h.w);
  let fwc = fw / cell;
  let aa = clamp(fwc * 1.1, 0.03, 0.5);
  var a = (1.0 - smoothstep(r - aa, r + aa, d)) * step(tt, 1.0);
  let ra = rb * (1.0 - 0.8 * pow(sat(t), 1.25));
  let cov = min(3.14159 * ra * ra * 1.25, 1.0) * sat((1.0 - t) / (1.0 - hmin));
  a = mix(a, cov, smoothstep(0.5, 1.2, fwc));
  return vec2f(a, h2.y);
}
@fragment fn fsFur(v: FurOut) -> @location(0) vec4f {
  let fw = length(fwidth(v.rest));
  let t = v.misc.x;
  let seam = v.misc.y;
  var furH = 1.0 - 0.45 * seam;
  var deco = vec4f(0.0);
  // safety eyes part the pile
  let de = min(length(v.rest - S.eyeA.xyz), length(v.rest - S.eyeB.xyz));
  furH = min(furH, smoothstep(S.eyeA.w * 0.97, S.eyeA.w * 1.38, de));
  // the mouth: a shallow smile-curve where the pile parts, thinning toward the corners. Shaken or tossed,
  // it opens onto a felt lining: the lower lip drops for a wide "aaah", or both lips part into an "o".
  let dm = v.rest - S.mouth.xyz - vec3f(S.mouthC.z, 0.0, 0.0);
  let mOpen = S.mouthB.w;
  let mRound = S.mouthC.x;
  var mq = 1e3;
  var mv = 0.0;
  var mt = 0.0;
  if (dm.z > -0.2) {
    let w = S.mouth.w * mix(1.0, 0.46 * mix(0.3, 1.0, sat(mOpen * 1.25)), mRound);   // an "o" puckers smaller as it closes
    let cu = clamp(dm.x / w, -1.0, 1.0);
    let sc = sqrt(max(1.0 - cu * cu, 0.0));
    let cy = -S.mouthB.y * w * (1.0 - cu * cu) + S.mouthC.y * dm.x;
    let hgt = mOpen * S.mouth.w * 0.5 * sc;
    let lo = cy - hgt * mix(1.0, 0.9, mRound);
    let hi = cy + hgt * 0.9 * mRound;
    let ex = abs(dm.x) - w;
    let ey = max(lo - dm.y, dm.y - hi);
    mq = select(max(ex, ey), length(max(vec2f(ex, ey), vec2f(0.0))) / (1.0 - 0.45 * cu * cu), ex > 0.0 || ey > 0.0);
    mv = sat((hi - dm.y) / max(hi - lo, 1e-4));   // 0 under the top lip, 1 at the bottom one
    mt = smoothstep(-0.05, 0.05, mv - mix(0.6, 0.7, mRound) - 0.9 * cu * cu);   // a tongue on the bottom lip
  }
  let mth = S.mouthB.x;
  furH = min(furH, smoothstep(mth * 0.6, mth * 3.2, mq));
  let crease = 1.0 - smoothstep(mth * 0.5, mth * 1.4, mq);
  let creaseAO = 1.0 - smoothstep(mth, mth * 4.0, mq);
  // quilted grille (microphone): channels stitched on a diamond grid
  if (v.misc.z > 0.5) {
    let qs = S.quilt.x;
    let g = vec2f(v.rest.x + v.rest.y, v.rest.x - v.rest.y) / qs;
    let dl = min(abs(fract(g.x + 0.5) - 0.5), abs(fract(g.y + 0.5) - 0.5)) * qs * 0.7071;
    let quiet = smoothstep(mth * 1.6, mth * 4.0, mq);   // the quilting stops short of the mouth so the crease reads as one line
    furH = min(furH, mix(1.0, mix(0.18, 1.0, smoothstep(0.007, 0.026, dl)), quiet));
    let along = fract(max(g.x, g.y) * 6.0);
    let th = (1.0 - smoothstep(0.0035, 0.0065, dl)) * step(along, 0.7) * quiet;
    deco = vec4f(S.thread.xyz, th);
  }
  var alpha = 1.0;
  var sv = 0.5;
  if (t > 0.0) {
    if (furH < 0.03) { discard; }
    let tt = t / furH;
    if (tt >= 1.0) { discard; }
    let cell = S.blush.w;
    let N0 = normalize(v.rnrm);
    let g1 = strand3(v.rest, N0, tt, cell, 11u, 0.6, 0.36, fw);
    let u1 = strand3(v.rest, N0, tt / 0.72, cell * 0.58, 37u, 0.3, 0.40, fw);
    alpha = 1.0 - (1.0 - g1.x) * (1.0 - u1.x);
    sv = select(u1.y, g1.y, g1.x >= u1.x);
    if (alpha < 0.04) { discard; }
  }
  let N = normalize(v.nrm);
  let Ts = normalize(v.strand);
  let V = normalize(S.camPos.xyz - v.wpos);
  let lift = v.comb.z;
  let gloss = v.comb.w;
  var alb = S.furA.xyz * (0.84 + 0.32 * sv);
  alb = mix(alb, alb * 1.12 + vec3f(0.006), smoothstep(0.6, 1.0, t));
  var depthF = mix(0.30, 1.0, pow(t, 0.75));
  depthF *= mix(1.0, 0.64, lift * (1.0 - 0.5 * t));
  depthF *= 1.0 - 0.25 * seam * (1.0 - t);
  alb *= mix(1.0, 0.8, lift);
  alb = mix(alb, mix(alb * 0.16, S.thread.xyz, S.mouthB.z), crease * (1.0 - t));   // on dark pile the parted crease shows the paler knit backing
  let lining = (1.0 - smoothstep(-fw, fw, mq)) * step(0.001, mOpen) * (1.0 - t);
  let felt = mix(vec3f(0.045, 0.008, 0.012) * mix(0.35, 1.0, smoothstep(0.0, 0.5, mv)), vec3f(0.50, 0.10, 0.13), mt);
  alb = mix(alb, felt, lining);
  depthF = mix(depthF, 0.7, lining);   // recessed felt, not pile in its own shade
  depthF *= 1.0 - 0.55 * creaseAO * (1.0 - 0.6 * t);
  var thread = 0.0;
  if (t == 0.0 && deco.a > 0.0) { alb = mix(alb, deco.rgb, deco.a); depthF = mix(depthF, 1.0, deco.a); thread = deco.a; }
  let ao = v.occ.x;
  let sh = v.occ.y;
  let L = S.keyDir.xyz;
  let ndl = dot(N, L);
  let tdl = dot(Ts, L);
  let diff = mix(sat((ndl + 0.4) / 1.4), sqrt(max(0.0, 1.0 - tdl * tdl)) * sat(ndl * 0.6 + 0.55), 0.3);
  var col = alb * S.keyCol.xyz * diff * sh * depthF;
  col += alb * S.fillCol.xyz * sat((dot(N, S.fillDir.xyz) + 0.3) / 1.3) * depthF * ao;
  col += alb * mix(S.ground.xyz, S.sky.xyz, N.y * 0.5 + 0.5) * ao * depthF;
  let Hk = normalize(L + V);
  let a1 = dot(normalize(Ts + N * 0.10), Hk);
  let a2 = dot(normalize(Ts - N * 0.16), Hk);
  let s1 = pow(sqrt(max(0.0, 1.0 - a1 * a1)), 110.0);
  let s2 = pow(sqrt(max(0.0, 1.0 - a2 * a2)), 26.0);
  let specAmt = mix(0.07, 0.40, gloss) * (1.0 - 0.72 * lift) * smoothstep(0.12, 0.9, t) * (1.0 - thread);
  col += S.keyCol.xyz * (vec3f(s1 * 0.9) + s2 * 0.55 * (alb * 1.5 + vec3f(0.12))) * specAmt * sh * sat(ndl * 2.0 + 0.4);
  let fres = pow(1.0 - sat(dot(N, V)), 3.0);
  let back = sat(dot(-V, S.rimDir.xyz) * 0.5 + 0.5);
  col += mix(alb * 1.4, vec3f(1.0), 0.3) * S.rimCol.xyz * fres * (0.22 + 0.78 * back * back) * mix(0.5, 1.0, gloss) * (1.0 - 0.5 * lift) * t * ao;
  return vec4f(tonemap(col), alpha);
}

/* ------------------------------------------------ props: felt eyes, beads, squish plate */
struct PropIn {
  @location(0) pos: vec3f, @location(1) nrm: vec3f,
  @location(2) m0: vec4f, @location(3) m1: vec4f, @location(4) m2: vec4f, @location(5) m3: vec4f,
  @location(6) n0: vec4f, @location(7) n1: vec4f, @location(8) n2: vec4f, @location(9) prm: vec4f,
};
struct PropOut {
  @builtin(position) clip: vec4f,
  @location(0) wpos: vec3f, @location(1) nrm: vec3f, @location(2) lpos: vec3f,
  @location(3) @interpolate(flat) prm: vec4f,
  @location(4) occ: vec2f,
};
@vertex fn vsProp(in: PropIn) -> PropOut {
  var o: PropOut;
  let M = mat4x4f(in.m0, in.m1, in.m2, in.m3);
  let wp = (M * vec4f(in.pos, 1.0)).xyz;
  o.clip = S.viewProj * vec4f(wp, 1.0);
  o.wpos = wp;
  o.nrm = mat3x3f(in.n0.xyz, in.n1.xyz, in.n2.xyz) * in.nrm;
  o.lpos = in.pos;
  o.prm = in.prm;
  if (in.prm.x < 3.5 || in.prm.x > 4.5) {
    let n = normalize(o.nrm);
    var oc = occlusion(wp + n * 0.01, n, in.prm.y);
    oc.x *= floorAO(wp, n);
    o.occ = oc;
  } else { o.occ = vec2f(1.0); }
  return o;
}
fn litMatte(alb: vec3f, N: vec3f, oc: vec2f, wrap: f32) -> vec3f {
  let L = S.keyDir.xyz;
  var c = alb * S.keyCol.xyz * sat((dot(N, L) + wrap) / (1.0 + wrap)) * oc.y;
  c += alb * S.fillCol.xyz * sat((dot(N, S.fillDir.xyz) + 0.3) / 1.3) * oc.x;
  c += alb * mix(S.ground.xyz, S.sky.xyz, N.y * 0.5 + 0.5) * oc.x;
  return c;
}
@fragment fn fsProp(v: PropOut) -> @location(0) vec4f {
  let N = normalize(v.nrm);
  let V = normalize(S.camPos.xyz - v.wpos);
  let L = S.keyDir.xyz;
  let mat = u32(v.prm.x + 0.5);
  let oc = v.occ;
  let Hh = normalize(L + V);
  let nv = sat(dot(N, V));
  var col = vec3f(0.0);
  switch mat {
    case 0u: {   // googly-eye back: white plastic, a touch greyer under the dome's edge, with a clear flange ring
      let rr = length(v.lpos.xz);
      var alb = vec3f(0.85, 0.85, 0.84) * mix(1.0, 0.82, smoothstep(0.70, 0.90, rr));
      alb = mix(alb, vec3f(0.93, 0.93, 0.92), smoothstep(0.90, 0.95, rr));
      col = litMatte(alb, N, oc, 0.35);
      col += S.keyCol.xyz * pow(sat(dot(N, Hh)), 80.0) * 0.08 * oc.y;
    }
    case 1u: {   // pupil: a matte black disc that slides loose under the dome
      col = litMatte(vec3f(0.016, 0.015, 0.016), N, oc, 0.2);
      col += S.keyCol.xyz * pow(sat(dot(N, Hh)), 30.0) * 0.02 * oc.y;
    }
    default: {
      col = litMatte(vec3f(0.6), N, oc, 0.3);
    }
  }
  return vec4f(tonemap(col), 1.0);
}

// the googly eye's clear dome: reflections only, added over the back and pupil (so the glints sit on top, like plastic)
@fragment fn fsGlass(v: PropOut) -> @location(0) vec4f {
  let N = normalize(v.nrm);
  let V = normalize(S.camPos.xyz - v.wpos);
  let Hh = normalize(S.keyDir.xyz + V);
  let nv = sat(dot(N, V));
  let F = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
  // only the bright studio lights show in clear plastic; the dim ambient would just grey the pupil (this adds after tonemapping)
  var col = max(studioEnv(reflect(-V, N)) - vec3f(0.8), vec3f(0.0)) * F * mix(0.5, 1.0, v.occ.x);
  col += S.keyCol.xyz * pow(sat(dot(N, Hh)), 400.0) * 3.0 * v.occ.y;   // the sharp key glint
  col += vec3f(0.025) * pow(1.0 - nv, 4.0);                              // a hairline sheen where the dome turns edge-on
  return vec4f(tonemap(col), 0.0);
}

// eyelids: felt in the plush's own colour, sliding down inside the googly eye (prm.z: 0 open … 1 shut; prm.w packs the
// shape). Sleepy lids close into a curved lash line ‿ with three little lashes; content ones squint into a ∩ crescent, the
// lower lid rising to meet them; slant drops the inner corner for a grumpy look. Alpha-to-coverage keeps the edges soft.
fn lidU(x: f32, l: f32, smile: f32, slant: f32) -> f32 {   // the upper lid's edge
  let sleepy = mix(1.08, -0.28, l) + mix(-0.1, 0.3, l) * x * x;
  let happy = mix(1.08, 0.12, pow(l, 1.5)) - 0.45 * smoothstep(0.0, 0.4, l) * x * x;
  return mix(sleepy, happy, smile) - slant * 0.4 * x;
}
fn lidL(x: f32, l: f32, smile: f32) -> f32 {   // the lower lid's top
  let sleepy = mix(1.08, -0.28, l) + mix(-0.1, 0.3, l) * x * x - mix(2.5, 0.0, smoothstep(0.82, 1.0, l));
  let happy = mix(-1.15, 0.12, pow(l, 0.7)) - 0.45 * smoothstep(0.0, 0.4, l) * x * x;
  return mix(sleepy, happy, smile);
}
@fragment fn fsLid(v: PropOut) -> @location(0) vec4f {
  let p = vec2f(v.lpos.x, -v.lpos.z);   // eye-local, y up, 1 = the lid's radius
  let aa = length(fwidth(p)) * 0.8;
  let l = v.prm.z;
  let pw = u32(v.prm.w + 0.5);
  let smile = f32(pw & 255u) / 255.0;
  let slant = (f32(pw >> 8u) - 128.0) / 127.0;
  let dU = p.y - lidU(p.x, l, smile, slant);   // > 0 under the upper lid
  let dL = lidL(p.x, l, smile) - p.y;          // > 0 under the lower lid
  let lw = mix(0.035, 0.07, smoothstep(0.6, 1.0, l));
  var line = (1.0 - smoothstep(lw - aa, lw + aa, abs(dU))) * smoothstep(0.25, 0.4, l);
  let shut = smoothstep(0.9, 1.0, l) * (1.0 - smile);   // lashes only on a sleepy shut eye
  for (var i = -1; i <= 1; i++) {
    let a = vec2f(f32(i) * 0.42, lidU(f32(i) * 0.42, l, smile, slant));
    let d = normalize(vec2f(f32(i) * 0.45, -1.0));
    let q = p - a;
    line = max(line, shut * (1.0 - smoothstep(lw * 0.7 - aa, lw * 0.7 + aa, length(q - d * clamp(dot(q, d), 0.0, 0.2)))));
  }
  let cover = smoothstep(-aa, aa, max(dU, dL));
  let shade = (1.0 - smoothstep(0.0, 0.2, -dU)) * step(dU, 0.0) * 0.4 * smoothstep(0.1, 0.4, l);   // the lid's soft shadow on the eye
  let alpha = max(max(cover, line), shade);
  if (alpha < 0.01) { discard; }
  let N = normalize(v.nrm);
  let fur = S.furA.xyz;
  let alb = fur * 0.68 * mix(0.7, 1.0, smoothstep(0.0, 0.45, min(abs(dU), abs(dL))));   // shadowed where the lids meet
  var col = litMatte(alb, N, v.occ, 0.35) * step(0.5, max(cover, line));
  col = mix(col, litMatte(mix(fur * 0.1, S.thread.xyz * 1.2, S.mouthB.z), N, v.occ, 0.2), line);
  return vec4f(tonemap(col), alpha);
}

/* ------------------------------------------------ the hand: layered skin */
struct HandIn {
  @location(0) pos: vec3f, @location(1) nrm: vec3f, @location(2) a: vec4f, @location(3) b: vec4f,
  @location(4) m0: vec4f, @location(5) m1: vec4f, @location(6) m2: vec4f, @location(7) m3: vec4f,
  @location(8) n0: vec4f, @location(9) n1: vec4f, @location(10) n2: vec4f, @location(11) prm: vec4f,
};
struct HandOut {
  @builtin(position) clip: vec4f,
  @location(0) wpos: vec3f, @location(1) nrm: vec3f, @location(2) lpos: vec3f,
  @location(3) a: vec4f, @location(4) b: vec4f, @location(5) occ: vec2f,
};
@vertex fn vsHand(in: HandIn) -> HandOut {
  var o: HandOut;
  let M = mat4x4f(in.m0, in.m1, in.m2, in.m3);
  let wp = (M * vec4f(in.pos, 1.0)).xyz;
  let n = normalize(mat3x3f(in.n0.xyz, in.n1.xyz, in.n2.xyz) * in.nrm);
  o.clip = S.viewProj * vec4f(wp, 1.0);
  o.wpos = wp; o.nrm = n; o.lpos = in.pos; o.a = in.a; o.b = in.b;
  var oc = occlusion(wp + n * 0.01, n, 8.0);
  oc.x *= floorAO(wp, n) * in.b.w;
  o.occ = oc;
  return o;
}
fn vnoise3(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let o = vec3u(vec3i(i) + vec3i(65536));
  let n000 = hash1(o.x, o.y, o.z); let n100 = hash1(o.x + 1u, o.y, o.z);
  let n010 = hash1(o.x, o.y + 1u, o.z); let n110 = hash1(o.x + 1u, o.y + 1u, o.z);
  let n001 = hash1(o.x, o.y, o.z + 1u); let n101 = hash1(o.x + 1u, o.y, o.z + 1u);
  let n011 = hash1(o.x, o.y + 1u, o.z + 1u); let n111 = hash1(o.x + 1u, o.y + 1u, o.z + 1u);
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y), mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}
struct Skin { h: f32, wrinkle: f32, crease: f32, nailK: f32, tipF: f32, knk: f32 };
// micro-relief and anatomy masks; fp = local size of one pixel, so detail fades instead of shimmering
fn skinDetail(v: HandOut, fp: f32) -> Skin {
  var s: Skin;
  let ax = abs(v.a.y);   // distance to the nearest finger joint (1 = not on a finger)
  let dors = v.a.z;
  let pore = (vnoise3(v.lpos * 260.0) - 0.5) * (1.0 - smoothstep(0.0015, 0.005, fp))
           + 0.6 * (vnoise3(v.lpos * 640.0 + 7.0) - 0.5) * (1.0 - smoothstep(0.0006, 0.002, fp));
  // fine wrinkles over the back of each finger joint
  let wob = vnoise3(v.lpos * 60.0) * 3.0 + vnoise3(v.lpos * 150.0 + 3.0) * 1.2;
  let period = 0.0085 * (0.75 + 0.5 * vnoise3(v.lpos * 25.0 + 11.0));
  s.wrinkle = pow(0.5 + 0.5 * sin(ax * TAU / period + wob), 4.0) * (1.0 - smoothstep(0.01, 0.034, ax)) * smoothstep(0.3, 0.85, dors)
            * (0.55 + 0.45 * vnoise3(v.lpos * 80.0 + 5.0)) * (1.0 - smoothstep(0.003, 0.01, fp));
  // flexion creases on the palm side of the joints
  s.crease = (exp(-pow(ax / 0.005, 2.0)) + 0.6 * exp(-pow((ax - 0.016) / 0.004, 2.0))) * (1.0 - smoothstep(-0.55, -0.1, dors));
  // fingerprint loops on each pad
  let uv = vec2f(v.b.x * 1.15, v.b.y - 0.085);
  let r = length(uv);
  let padM = (1.0 - smoothstep(-0.45, -0.05, dors)) * (1.0 - smoothstep(0.1, 0.16, r));
  let whorl = sin(r * TAU / 0.0045 + atan2(uv.y, uv.x) * 0.5) * padM * (1.0 - smoothstep(0.0015, 0.0045, fp));
  s.nailK = v.b.z;
  let nailRidge = sin(v.b.x * TAU / 0.0042) * s.nailK * (1.0 - smoothstep(0.0012, 0.004, fp));
  s.tipF = v.a.x;
  s.knk = (1.0 - smoothstep(0.0, 0.05, ax)) * smoothstep(0.2, 0.7, dors);
  s.h = pore * 0.0007 * (1.0 - s.nailK) - s.wrinkle * 0.0011 - s.crease * 0.0026 + whorl * 0.00022 + nailRidge * 0.00012;
  return s;
}
fn ggx(ndh: f32, rough: f32) -> f32 {
  let a = rough * rough; let a2 = a * a;
  let d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d);
}
@fragment fn fsHand(v: HandOut) -> @location(0) vec4f {
  let fp = length(fwidth(v.lpos));
  let sk = skinDetail(v, fp);
  // bump the shading normal with the micro-relief (surface-gradient method: no tangents needed)
  let dpx = dpdx(v.wpos); let dpy = dpdy(v.wpos);
  let dhx = dpdx(sk.h); let dhy = dpdy(sk.h);
  let N0 = normalize(v.nrm);
  let r1 = cross(dpy, N0); let r2 = cross(N0, dpx);
  let det = dot(dpx, r1);
  let N = select(N0, normalize(abs(det) * N0 - sign(det) * (dhx * r1 + dhy * r2)), abs(det) > 1e-14);
  let V = normalize(S.camPos.xyz - v.wpos);
  let L = S.keyDir.xyz;
  let dors = v.a.z;
  // albedo: warmer at the tips and knuckles, paler on the palm side, gently mottled, darker in the folds
  var alb = vec3f(0.57, 0.38, 0.30);
  alb = mix(alb, vec3f(0.64, 0.31, 0.26), sat(sk.tipF * 0.7 + sk.knk * 0.4));
  alb = mix(alb, vec3f(0.67, 0.44, 0.36), sat(-dors) * 0.3);
  alb *= 0.95 + 0.1 * vnoise3(v.lpos * 9.0) + 0.04 * (vnoise3(v.lpos * 32.0) - 0.5);
  alb *= 1.0 - 0.16 * sk.wrinkle - 0.3 * sk.crease;
  // nail: pink bed, pale lunula at the root, white free edge, cuticle line around the plate
  var nailC = mix(vec3f(0.78, 0.50, 0.46), vec3f(0.88, 0.80, 0.76), smoothstep(0.095, 0.125, v.b.y) * 0.8);
  nailC = mix(nailC, vec3f(0.92, 0.88, 0.82), 1.0 - smoothstep(0.004, 0.018, v.b.y));
  let nk = sk.nailK;
  alb = mix(alb, nailC, nk) * (1.0 - 0.6 * nk * (1.0 - nk));
  let ao = v.occ.x;
  let sh = v.occ.y;
  // diffuse with per-channel wrap: light bleeds further in red, so terminators and shadow edges stay warm
  let ndl = dot(N, L);
  let wrapW = vec3f(0.5, 0.28, 0.22);
  let diff = clamp((vec3f(ndl) + wrapW) / (vec3f(1.0) + wrapW), vec3f(0.0), vec3f(1.0));
  var col = alb * S.keyCol.xyz * diff * mix(vec3f(0.22, 0.12, 0.10), vec3f(1.0), sh);
  col += alb * S.fillCol.xyz * sat((dot(N, S.fillDir.xyz) + 0.35) / 1.35) * ao;
  col += alb * mix(S.ground.xyz, S.sky.xyz, N.y * 0.5 + 0.5) * ao;
  // translucency: thin fingers glow red where light comes through from behind
  let thinF = 1.0 - smoothstep(0.06, 0.2, v.a.w);
  let rimE = pow(1.0 - sat(dot(N, V)), 2.0);
  let tr = pow(sat(dot(V, -S.rimDir.xyz)), 3.0) * 1.2 + pow(sat(dot(V, -L)), 4.0) * 0.6;
  col += vec3f(1.0, 0.32, 0.18) * alb * (tr * (0.4 + rimE) + rimE * 0.15) * thinF * S.rimCol.xyz;
  // specular: a broad oily lobe plus a tighter one; the nail gets a lacquer-like coat
  let Hh = normalize(L + V);
  let ndh = sat(dot(N, Hh));
  let ndv = max(dot(N, V), 0.05);
  let fH = pow(1.0 - sat(dot(Hh, V)), 5.0);
  let oil = 0.7 + 0.6 * sat(sk.tipF + sk.knk);
  let skinSpec = (ggx(ndh, 0.48) * 0.8 + ggx(ndh, 0.3) * 0.2) * (0.028 + 0.972 * fH) * oil / (4.0 * ndv);
  let nailSpec = ggx(ndh, 0.16) * (0.04 + 0.96 * fH) / (4.0 * ndv);
  col += S.keyCol.xyz * mix(skinSpec, nailSpec, nk) * sat(ndl) * sh;
  col += studioEnv(reflect(-V, N)) * (0.028 + 0.972 * pow(1.0 - ndv, 5.0)) * mix(0.18, 0.6, nk) * ao;
  return vec4f(tonemap(col), 1.0);
}
@fragment fn fsPlate(v: PropOut) -> @location(0) vec4f {
  let N0 = normalize(v.nrm);
  let V = normalize(S.camPos.xyz - v.wpos);
  let N = select(-N0, N0, dot(N0, V) > 0.0);
  let F = 0.04 + 0.96 * pow(1.0 - sat(dot(N, V)), 5.0);
  let edge = smoothstep(0.9, 1.0, length(v.lpos.xz));
  let c = studioEnv(reflect(-V, N)) * (F * 0.9 + edge * 0.18) + vec3f(0.93, 0.96, 1.0) * edge * 0.12;
  let a = clamp(0.05 + F * 0.6 + edge * 0.3, 0.0, 0.8);
  return vec4f(tonemap(c) * a, a);
}
`;
const WGSL_COMPUTE = /* wgsl */`
@group(0) @binding(0) var<uniform> S: Scene;
@group(0) @binding(1) var<storage, read> OCC: array<vec4f>;
@group(0) @binding(2) var<storage, read> DYNB: array<f32>;
@group(0) @binding(3) var<storage, read_write> OUTB: array<vec2f>;
@group(0) @binding(4) var tableOut: texture_storage_2d<rgba8unorm, write>;
@compute @workgroup_size(64) fn csOcc(@builtin(global_invocation_id) gid: vec3u) {
  let i = gid.x;
  if (i >= arrayLength(&OUTB)) { return; }
  let p = vec3f(DYNB[i * 12u], DYNB[i * 12u + 1u], DYNB[i * 12u + 2u]);
  let n = normalize(vec3f(DYNB[i * 12u + 3u], DYNB[i * 12u + 4u], DYNB[i * 12u + 5u]));
  var o = occlusion(p + n * 0.02, n, -1.0);
  o.x *= floorAO(p, n);
  OUTB[i] = o;
}
@compute @workgroup_size(8, 8) fn csTable(@builtin(global_invocation_id) gid: vec3u) {
  if (gid.x >= TABLE_RES || gid.y >= TABLE_RES) { return; }
  let uv = (vec2f(gid.xy) + 0.5) / f32(TABLE_RES);
  let p = vec3f(S.bodyC.x + (uv.x - 0.5) * TABLE_SPAN, 0.0, S.bodyC.z + (uv.y - 0.5) * TABLE_SPAN);
  textureStore(tableOut, vec2i(gid.xy), vec4f(occlusion(p, vec3f(0.0, 1.0, 0.0), -1.0), 0.0, 1.0));
}
`;

/* =================================================================== GPU */
const DBG = { compute: true, table: true, fur: true, shells: undefined };
let device, ctx, format, pipes = {}, bufs = {}, bindRender, bindCompute, bglC, tableTex, msaaTex, depthTex, nIndex = 0;
const U = new Float32Array(128);
const OCCD = new Float32Array(80 * 8);   // 64 plush spheres + up to 14 hand capsules
let nOcc = 0;
const SAMPLES = 4;

async function initGPU() {
  if (!navigator.gpu) throw new Error('WebGPU unavailable');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' });
  if (!adapter) throw new Error('No WebGPU adapter');
  device = await adapter.requestDevice();
  device.lost.then(info => { if (!destroyed) onLost(info); });
  ctx = canvas.getContext('webgpu');
  format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: 'opaque' });
  const modR = device.createShaderModule({ code: WGSL_COMMON + WGSL_RENDER, label: 'render' });
  const modC = device.createShaderModule({ code: WGSL_COMMON + WGSL_COMPUTE, label: 'compute' });
  DBG.wgsl = { render: WGSL_COMMON + WGSL_RENDER, compute: WGSL_COMMON + WGSL_COMPUTE };
  for (const m of [modR, modC]) m.getCompilationInfo().then(info => { for (const msg of info.messages) if (msg.type === 'error') console.error(`WGSL ${msg.lineNum}:${msg.linePos} ${msg.message}`); });
  const VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, CS = GPUShaderStage.COMPUTE;
  const bglR = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: VF, buffer: { type: 'uniform' } },
    { binding: 1, visibility: VF, buffer: { type: 'read-only-storage' } },
    { binding: 2, visibility: VF, texture: { sampleType: 'float' } },
    { binding: 3, visibility: VF, sampler: { type: 'filtering' } },
  ] });
  bglC = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: CS, buffer: { type: 'uniform' } },
    { binding: 1, visibility: CS, buffer: { type: 'read-only-storage' } },
    { binding: 2, visibility: CS, buffer: { type: 'read-only-storage' } },
    { binding: 3, visibility: CS, buffer: { type: 'storage' } },
    { binding: 4, visibility: CS, storageTexture: { access: 'write-only', format: 'rgba8unorm' } },
  ] });
  const layR = device.createPipelineLayout({ bindGroupLayouts: [bglR] }), layC = device.createPipelineLayout({ bindGroupLayouts: [bglC] });
  const Bu = GPUBufferUsage;
  bufs.uni = device.createBuffer({ size: U.byteLength, usage: Bu.UNIFORM | Bu.COPY_DST });
  bufs.occ = device.createBuffer({ size: OCCD.byteLength, usage: Bu.STORAGE | Bu.COPY_DST });
  const PMV = Float32Array.from(PM.pos), PMI = Uint32Array.from(PM.idx);
  bufs.pmv = device.createBuffer({ size: PMV.byteLength, usage: Bu.VERTEX | Bu.COPY_DST }); device.queue.writeBuffer(bufs.pmv, 0, PMV);
  bufs.pmi = device.createBuffer({ size: Math.ceil(PMI.byteLength / 4) * 4, usage: Bu.INDEX | Bu.COPY_DST }); device.queue.writeBuffer(bufs.pmi, 0, PMI);
  bufs.inst = device.createBuffer({ size: INST.byteLength, usage: Bu.VERTEX | Bu.COPY_DST });
  tableTex = device.createTexture({ size: [TABLE_RES, TABLE_RES], format: 'rgba8unorm', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING });
  const samp = device.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  bindRender = device.createBindGroup({ layout: bglR, entries: [
    { binding: 0, resource: { buffer: bufs.uni } }, { binding: 1, resource: { buffer: bufs.occ } },
    { binding: 2, resource: tableTex.createView() }, { binding: 3, resource: samp },
  ] });
  const depth = (write, compare) => ({ format: 'depth24plus', depthWriteEnabled: write, depthCompare: compare });
  const ms = (a2c) => ({ count: SAMPLES, alphaToCoverageEnabled: a2c });
  pipes.table = await device.createRenderPipelineAsync({ layout: layR, vertex: { module: modR, entryPoint: 'vsTable' }, fragment: { module: modR, entryPoint: 'fsTable', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: depth(true, 'less'), multisample: ms(false) });
  pipes.back = await device.createRenderPipelineAsync({ layout: layR, vertex: { module: modR, entryPoint: 'vsBack' }, fragment: { module: modR, entryPoint: 'fsBack', targets: [{ format }] },
    primitive: { topology: 'triangle-list' }, depthStencil: depth(false, 'less-equal'), multisample: ms(false) });
  pipes.fur = await device.createRenderPipelineAsync({ layout: layR, label: 'fur',
    vertex: { module: modR, entryPoint: 'vsFur', buffers: [
      { arrayStride: 48, attributes: [0, 1, 2, 3].map(k => ({ shaderLocation: k, offset: k * 12, format: 'float32x3' })) },
      { arrayStride: 32, attributes: [{ shaderLocation: 4, offset: 0, format: 'float32x3' }, { shaderLocation: 5, offset: 12, format: 'float32x3' }, { shaderLocation: 6, offset: 24, format: 'float32' }, { shaderLocation: 7, offset: 28, format: 'float32' }] },
      { arrayStride: 8, attributes: [{ shaderLocation: 8, offset: 0, format: 'float32x2' }] },
      { arrayStride: 4, attributes: [{ shaderLocation: 9, offset: 0, format: 'unorm8x4' }] },
    ] },
    fragment: { module: modR, entryPoint: 'fsFur', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' }, depthStencil: depth(true, 'less'), multisample: ms(true) });
  const propBuffers = [
    { arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] },
    { arrayStride: 128, stepMode: 'instance', attributes: [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ shaderLocation: 2 + k, offset: k * 16, format: 'float32x4' })) },
  ];
  pipes.prop = await device.createRenderPipelineAsync({ layout: layR, vertex: { module: modR, entryPoint: 'vsProp', buffers: propBuffers }, fragment: { module: modR, entryPoint: 'fsProp', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' }, depthStencil: depth(true, 'less'), multisample: ms(false) });
  pipes.lid = await device.createRenderPipelineAsync({ layout: layR, vertex: { module: modR, entryPoint: 'vsProp', buffers: propBuffers }, fragment: { module: modR, entryPoint: 'fsLid', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' }, depthStencil: depth(true, 'less'), multisample: ms(true) });
  pipes.glass = await device.createRenderPipelineAsync({ layout: layR, vertex: { module: modR, entryPoint: 'vsProp', buffers: propBuffers },
    fragment: { module: modR, entryPoint: 'fsGlass', targets: [{ format, blend: { color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } } }] },
    primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' }, depthStencil: depth(false, 'less-equal'), multisample: ms(false) });
  pipes.plate = await device.createRenderPipelineAsync({ layout: layR, vertex: { module: modR, entryPoint: 'vsProp', buffers: propBuffers },
    fragment: { module: modR, entryPoint: 'fsPlate', targets: [{ format, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } } }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' }, depthStencil: depth(false, 'less'), multisample: ms(false) });
  pipes.hand = await device.createRenderPipelineAsync({ layout: layR, label: 'hand',
    vertex: { module: modR, entryPoint: 'vsHand', buffers: [
      { arrayStride: 56, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x4' }, { shaderLocation: 3, offset: 40, format: 'float32x4' }] },
      { arrayStride: 128, stepMode: 'instance', attributes: [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ shaderLocation: 4 + k, offset: k * 16, format: 'float32x4' })) },
    ] },
    fragment: { module: modR, entryPoint: 'fsHand', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'back', frontFace: 'ccw' }, depthStencil: depth(true, 'less'), multisample: ms(false) });
  pipes.occ = await device.createComputePipelineAsync({ layout: layC, compute: { module: modC, entryPoint: 'csOcc' } });
  pipes.tableOcc = await device.createComputePipelineAsync({ layout: layC, compute: { module: modC, entryPoint: 'csTable' } });
}
function uploadCharacter() {   // (re)create the per-character GPU buffers
  const Bu = GPUBufferUsage;
  for (const k of ['dyn', 'stat', 'ao', 'comb', 'idx']) bufs[k]?.destroy();
  const NV = B.NV;
  bufs.dyn = device.createBuffer({ size: NV * 48, usage: Bu.VERTEX | Bu.STORAGE | Bu.COPY_DST });
  bufs.stat = device.createBuffer({ size: NV * 32, usage: Bu.VERTEX | Bu.COPY_DST }); device.queue.writeBuffer(bufs.stat, 0, B.STAT);
  bufs.ao = device.createBuffer({ size: NV * 8, usage: Bu.VERTEX | Bu.STORAGE });
  bufs.comb = device.createBuffer({ size: Math.ceil(NV * 4 / 16) * 16, usage: Bu.VERTEX | Bu.COPY_DST });
  bufs.idx = device.createBuffer({ size: B.IDX.byteLength, usage: Bu.INDEX | Bu.COPY_DST }); device.queue.writeBuffer(bufs.idx, 0, B.IDX);
  nIndex = B.IDX.length;
  bindCompute = device.createBindGroup({ layout: bglC, entries: [
    { binding: 0, resource: { buffer: bufs.uni } }, { binding: 1, resource: { buffer: bufs.occ } },
    { binding: 2, resource: { buffer: bufs.dyn } }, { binding: 3, resource: { buffer: bufs.ao } }, { binding: 4, resource: tableTex.createView() },
  ] });
  combDirty = true;
}
let renderScale = 1, cw = 0, ch = 0, cssW = 1, cssH = 1;
function resize() {   // the tile's size; it is small, so no pixel budget is needed
  const dpr = Math.min(devicePixelRatio || 1, 2) * renderScale;
  const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
  if (w === cw && h === ch && msaaTex) return;
  cw = w; ch = h; canvas.width = w; canvas.height = h;
  msaaTex?.destroy(); depthTex?.destroy();
  msaaTex = device.createTexture({ size: [w, h], sampleCount: SAMPLES, format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
  depthTex = device.createTexture({ size: [w, h], sampleCount: SAMPLES, format: 'depth24plus', usage: GPUTextureUsage.RENDER_ATTACHMENT });
}
function layoutShift() {}   // no side panel to make room for

/* ---------------------------------------------------------------- scene state for the GPU */
const look = { colour: 10, fur: [0, 0, 0], thread: [0, 0, 0], target: null };
function applyColour(i) {
  const first = look.target === null;
  look.colour = i;
  const lin = hex2lin(SWATCHES[i][1]).map(c => Math.max(c, 0.014));
  const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  look.target = { fur: [...FUR_DYE[i]], thread: lum < 0.045 ? [0.10, 0.10, 0.11] : lin.map(c => c * 0.45), dark: lum < 0.045 ? 1 : 0 };
  if (first) { look.fur = [...look.target.fur]; look.thread = [...look.target.thread]; }
}
function easeLook(dt) { const k = 1 - Math.exp(-dt * 11); for (const key of ['fur', 'thread']) for (let c = 0; c < 3; c++) look[key][c] += (look.target[key][c] - look[key][c]) * k; }
const KEY_DIR = norm([-0.5, 0.86, 0.42]), FILL_DIR = norm([0.85, 0.3, 0.55]), RIM_DIR = norm([0.25, 0.55, -1.0]);
function shellCount() { return Math.round(clamp(13 + params.pile * 2.0, 18, 40)); }
function fillUniforms(time) {
  U.set(VP, 0); U.set(IVP, 16);
  const set4 = (o, a, w) => { U[o] = a[0]; U[o + 1] = a[1]; U[o + 2] = a[2]; U[o + 3] = w; };
  set4(32, cam.pos, time);
  set4(36, KEY_DIR, 1); set4(40, [0.86, 0.826, 0.774], 0);
  set4(44, FILL_DIR, 0); set4(48, [0.18, 0.194, 0.22], 0);
  set4(52, RIM_DIR, 0); set4(56, [0.95, 0.9, 0.836], 0);
  const pile = params.pile / 100;
  set4(60, look.fur, pile); set4(64, [0, 0, 0], shellCount());
  set4(68, [0, 0, 0], 0.012 + pile * 0.15);
  set4(72, [nOcc, EXPORT.active ? EXPORT.mode : backdrop, time], 1.0);
  set4(76, bodyC, 0);
  set4(80, B.eyes[0].rest, EYE_RAD); set4(84, B.eyes[1].rest, EYE_RAD);
  set4(88, [0.15, B.def.quilt ? 1 : 0, 0], 0);
  set4(92, [cw, ch, cam.shiftX], cam.shiftY);
  set4(96, look.thread, 0);
  set4(100, [squish.y, 0, 0], 0);
  set4(104, [0.36, 0.37, 0.40], 0); set4(108, [0.30, 0.26, 0.22], 0);
  set4(112, B.mouth, MOUTH.hw); set4(116, [MOUTH.th, EXPORT.active ? MOUTH.smile : mouthFx.smile, look.target?.dark || 0], EXPORT.active ? 0 : mouthFx.open);
  set4(120, EXPORT.active ? [0, 0, 0] : [mouthFx.round, mouthFx.tilt, mouthFx.shift], 0);
}
const EP = [0, 0, 0];
function embAt(e) { let x = 0, y = 0, z = 0; for (let c = 0; c < 8; c++) { const n = e.n[c] * 3, w = e.w[c]; x += X[n] * w; y += X[n + 1] * w; z += X[n + 2] * w; } return [x, y, z]; }
function fillOccluders() {
  let n = 0;
  const put = (a, b, r, g) => { const o = n * 8; OCCD[o] = a[0]; OCCD[o + 1] = a[1]; OCCD[o + 2] = a[2]; OCCD[o + 3] = r; OCCD[o + 4] = b[0]; OCCD[o + 5] = b[1]; OCCD[o + 6] = b[2]; OCCD[o + 7] = g; n++; };
  for (const s of B.OCCS) { if (n >= 64) break; const p = embAt(s.e); put(p, p, s.r, 0); }
  const putHand = (caps, fr) => { if (!caps) return; const w = q => [fr.p[0] + fr.x[0] * q[0] + fr.y[0] * q[1] + fr.z[0] * q[2], fr.p[1] + fr.x[1] * q[0] + fr.y[1] * q[1] + fr.z[1] * q[2], fr.p[2] + fr.x[2] * q[0] + fr.y[2] * q[1] + fr.z[2] * q[2]]; for (const [a, b, r] of caps) if (n < 78) put(w(a), w(b), r, 8); };
  if (shake.active) putHand(HAND.caps, pinchFrame());
  nOcc = n;
}
// where the hand sits: origin between thumb and index, y up the forearm, z toward the thumb (camera side), rolling with the shake
function pinchFrame() {
  const f = shake.fwd, toCam = [-f[0], 0, -f[2]];
  let y = norm([toCam[0] * 0.28, 1, toCam[2] * 0.28]); y = rotAxis(y, f, shake.roll);
  const z = norm(sub(toCam, vscl(y, dot(toCam, y))));
  return { p: vadd(shake.anchor, vscl(y, 0.03)), x: cross(y, z), y, z };
}
// Googly pupils that still look where you point: each disc springs toward its gaze offset with a little overshoot,
// gets jostled by the eye's own acceleration (felt as a pseudo-force) and bounces off the dome's inner wall.
const PUPIL_TRAVEL = EYE_RAD * 0.9 - PUPIL_RAD;
const googly = [0, 1].map(() => ({ g: [0, 0], v: [0, 0], p: null, vel: [0, 0, 0], acc: [0, 0, 0] }));
function googlyStep(st, p, ex, ez, dt, aim) {
  if (!st.p || dt <= 0 || dt > 0.1 || len(sub(p, st.p)) / dt > 80) { st.p = [...p]; st.vel = [0, 0, 0]; st.acc = [0, 0, 0]; return st.g; }   // first frame, a stall, or a teleport (crew switch, reset)
  const vel = vscl(sub(p, st.p), 1 / dt), acc = vscl(sub(vel, st.vel), 1 / dt);
  st.p = [...p]; st.vel = vel;
  for (let k = 0; k < 3; k++) st.acc[k] += (clamp(acc[k], -900, 900) - st.acc[k]) * 0.5;   // frame-differenced, so smooth it
  const ax = -dot(st.acc, ex), ay = -dot(st.acc, ez), n = Math.ceil(dt * 240), h = dt / n;
  const K = 700, C = 2 * 0.32 * Math.sqrt(K);   // ~26 rad/s and under-damped: it overshoots and wobbles into place
  for (let i = 0; i < n; i++) {
    st.v[0] += (K * (aim[0] - st.g[0]) - C * st.v[0] + ax) * h; st.v[1] += (K * (aim[1] - st.g[1]) - C * st.v[1] + ay) * h;
    st.g[0] += st.v[0] * h; st.g[1] += st.v[1] * h;
    const r = Math.hypot(st.g[0], st.g[1]);
    if (r > PUPIL_TRAVEL) {
      const nx = st.g[0] / r, ny = st.g[1] / r, vn = st.v[0] * nx + st.v[1] * ny;
      st.g[0] = nx * PUPIL_TRAVEL; st.g[1] = ny * PUPIL_TRAVEL;
      if (vn > 0) { st.v[0] = (st.v[0] - 1.35 * vn * nx) * 0.9; st.v[1] = (st.v[1] - 1.35 * vn * ny) * 0.9; }   // a little bounce off the rim
    }
  }
  return st.g;
}
// Where the eyes look: at your hand while you drag the plush, at the cursor (or your finger) while it's over the stage,
// otherwise at you, with an occasional glance away.
const gaze = { next: 2, glance: [0, 0, 0], until: 0 };
const hover = { on: false, x: 0, y: 0 };
function gazeTarget(time) {
  if (grab.active) return [...grab.target];
  if (expr.gaze) {   // a bored look, in the plush's own frame: front, right, up
    const g = expr.gaze;
    return [0, 1, 2].map(i => bodyC[i] + (bodyR[i * 3 + 2] + bodyR[i * 3] * g[0] + bodyR[i * 3 + 1] * g[1]) * 3);
  }
  if (hover.on) {   // the cursor, placed on a plane a little in front of the plush, facing the camera
    const r = screenRay(hover.x, hover.y), n = norm(sub(cam.pos, bodyC)), c = vadd(bodyC, vscl(n, 2.5)), den = dot(r.d, n);
    if (Math.abs(den) > 1e-4) { const t = dot(sub(c, r.o), n) / den; if (t > 0) return vadd(r.o, vscl(r.d, t)); }
  }
  if (time > gaze.next) { gaze.glance = [(rng() - 0.5) * 6, rng() * 3, (rng() - 0.5) * 4]; gaze.until = time + 0.6 + rng() * 0.9; gaze.next = time + 2.5 + rng() * 3.5; }
  return time < gaze.until ? vadd(cam.pos, gaze.glance) : [...cam.pos];
}
function frameFrom(e0, ex, ey) {
  const p = embAt(e0), px = embAt(ex), py = embAt(ey);
  let X1 = norm(sub(px, p)), Y1 = sub(py, p); Y1 = norm(sub(Y1, X1.map(c => c * dot(Y1, X1))));
  return { p, x: X1, y: Y1, n: cross(X1, Y1) };
}
function buildProps(time, dt) {
  const aimAt = EXPORT.active ? null : gazeTarget(time);
  B.eyes.forEach((eye, e) => {
    const fr = frameFrom(eye.e0, eye.ex, eye.ey), N = fr.n, ez = fr.y, ex = fr.x, nz = [-ez[0], -ez[1], -ez[2]];
    const base = [0, 1, 2].map(i => fr.p[i] + N[i] * 0.01), at = h => [0, 1, 2].map(i => base[i] + N[i] * h * EYE_RAD);
    // a flat white back, a loose black disc on it, and a clear dome over both
    writeInst(INST_EYES + e, at(0.04), ex, N, nz, EYE_RAD, EYE_RAD * 0.12, EYE_RAD, [0, -1, 0, 0]);
    let g;
    if (EXPORT.active) g = [EXPORT.pupil[0] * (EYE_RAD - PUPIL_RAD), EXPORT.pupil[1] * (EYE_RAD - PUPIL_RAD)];
    else {   // aim the pupil along the eye's view of the target, then let the googly spring carry it there
      const tv = norm(sub(aimAt, base)), gx = dot(tv, ex), gy = dot(tv, ez), gl = Math.hypot(gx, gy);
      const s = Math.min(1, gl * 1.6) * PUPIL_TRAVEL * 0.95 / (gl || 1);
      g = googlyStep(googly[e], base, ex, ez, dt, [gx * s, gy * s]);
    }
    const ps = EXPORT.active ? 1 : expr.pupil;   // small, startled pupils as it wakes
    const pp = at(0.112).map((c, i) => c + ex[i] * g[0] + ez[i] * g[1]);
    const bs = [ps, ps];
    writeInst(INST_EYES + 2 + e, pp, ex, N, nz, PUPIL_RAD * bs[0], EYE_RAD * 0.02, PUPIL_RAD * bs[1], [1, -1, 0, 0]);
    const lid = EXPORT.active ? (EXPORT.blink ? 1 : 0) : expr.lidEye[e];   // the avatar sheet's Blink: lids shut
    const sm = EXPORT.active ? 0 : expr.lidSmile, sl = EXPORT.active ? 0 : expr.lidSlant * (e === 0 ? 1 : -1);   // slant drops each eye's inner corner
    const shape = Math.round(clamp(sm, 0, 1) * 255) + (Math.round(clamp(sl, -1, 1) * 127) + 128) * 256;
    writeInst(INST_LIDS + e, at(0.135), ex, N, nz, EYE_RAD * 0.96, EYE_RAD * 0.02, EYE_RAD * 0.96, [7, -1, lid, shape]);
    writeInst(INST_DOMES + e, at(0.10), ex, N, nz, EYE_RAD * 0.99, EYE_RAD * 0.5, EYE_RAD * 0.99, [6, -1, lid, 0]);
  });
  if (shake.active) { const fr = pinchFrame(); writeInst(INST_HAND, fr.p, fr.x, fr.y, fr.z, 1, 1, 1, [5, 8, 0, 0]); }
  if (squish.active) writeInst(INST_PLATE, [squish.cx, squish.y + 0.05, squish.cz], [1, 0, 0], [0, 1, 0], [0, 0, 1], 2.0, 0.1, 2.0, [4, -1, 0, 0]);
}
function render(time, dt) {
  if (!EXPORT.active) { resize(); layoutShift(); updateCamera(dt, cw / ch); }
  buildBody();
  blocksDirty = true;
  fillOccluders();
  buildProps(time, dt);
  easeLook(dt);
  fillUniforms(time);
  const q = device.queue;
  q.writeBuffer(bufs.uni, 0, U);
  q.writeBuffer(bufs.occ, 0, OCCD, 0, Math.max(nOcc, 1) * 8);
  q.writeBuffer(bufs.dyn, 0, DYN);
  q.writeBuffer(bufs.inst, 0, INST);
  if (combDirty) { q.writeBuffer(bufs.comb, 0, COMB); combDirty = false; }
  const enc = device.createCommandEncoder();
  if (DBG.compute) {
    const cp = enc.beginComputePass(); cp.setBindGroup(0, bindCompute);
    cp.setPipeline(pipes.occ); cp.dispatchWorkgroups(Math.ceil(B.NV / 64));
    cp.setPipeline(pipes.tableOcc); cp.dispatchWorkgroups(Math.ceil(TABLE_RES / 8), Math.ceil(TABLE_RES / 8));
    cp.end();
  }
  const pass = enc.beginRenderPass({
    colorAttachments: [{ view: msaaTex.createView(), resolveTarget: EXPORT.active ? EXPORT.view : ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'discard', clearValue: { r: 0.9, g: 0.88, b: 0.85, a: 1 } }],
    depthStencilAttachment: { view: depthTex.createView(), depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'discard' },
  });
  pass.setBindGroup(0, bindRender);
  pass.setPipeline(pipes.fur);
  pass.setVertexBuffer(0, bufs.dyn); pass.setVertexBuffer(1, bufs.stat); pass.setVertexBuffer(2, bufs.ao); pass.setVertexBuffer(3, bufs.comb);
  pass.setIndexBuffer(bufs.idx, 'uint32');
  if (DBG.fur) pass.drawIndexed(nIndex, DBG.shells ?? shellCount() + 1);
  pass.setPipeline(pipes.prop);
  pass.setVertexBuffer(0, bufs.pmv); pass.setVertexBuffer(1, bufs.inst); pass.setIndexBuffer(bufs.pmi, 'uint32');
  const [rs, rc] = PM.ranges;
  pass.drawIndexed(rc.count, 4, rc.first, 0, INST_EYES);   // eye backs and pupils (flat discs)
  if (EXPORT.active ? EXPORT.blink : Math.max(expr.lidEye[0], expr.lidEye[1]) > 0.001) { pass.setPipeline(pipes.lid); pass.drawIndexed(rc.count, 2, rc.first, 0, INST_LIDS); }
  if (shake.active && HAND.ready) {
    pass.setPipeline(pipes.hand); pass.setVertexBuffer(0, bufs.hv); pass.setVertexBuffer(1, bufs.inst); pass.setIndexBuffer(bufs.hi, 'uint32');
    pass.drawIndexed(HAND.range.count, 1, HAND.range.first, 0, INST_HAND);
  }
  if (DBG.table) { pass.setPipeline(pipes.table); pass.draw(6); }
  pass.setPipeline(pipes.back); pass.draw(3);
  pass.setPipeline(pipes.glass); pass.setVertexBuffer(0, bufs.pmv); pass.setVertexBuffer(1, bufs.inst); pass.setIndexBuffer(bufs.pmi, 'uint32');
  pass.drawIndexed(rs.count, 2, rs.first, 0, INST_DOMES);   // clear domes over the eyes
  if (squish.active) { pass.setPipeline(pipes.plate); pass.setVertexBuffer(0, bufs.pmv); pass.setVertexBuffer(1, bufs.inst); pass.setIndexBuffer(bufs.pmi, 'uint32'); pass.drawIndexed(rc.count, 1, rc.first, 0, INST_PLATE); }
  pass.end();
  q.submit([enc.finish()]);
}

/* ---------------------------------------------------------------- studio portraits (for the Figma avatar sheet) */
// Each crew member in its sewn rest shape, standing upright on plain white (no floor shadow unless asked), fur hanging naturally,
// eyes in one of the avatar sheet's poses. Rendered offscreen and read back as PNG.
const EXPORT = { active: false, view: null, mode: 1, pupil: [0, 0], blink: false };   // mode 1 white, 2 white + contact shadow, 3 black (matte pass)
// Eye poses from the Figma "Goolgly Eyes" variants: the pupil core (Ø 1.7) sits inside a Ø 3.02 eye, centred at 0.66;
// Blink squashes it into a centred 2 × 0.55 sliver. Offsets become a fraction of the pupil's travel on the eye's back.
const EYE_POSES = { right: [1.09, 0.66], down: [0.66, 1.09], up: [0.66, 0.24], left: [0.24, 0.66], blink: [0.66, 0.66] };

/* =====================================================================
   THE TILE — in place of the study's UI, phone sheet, pointer handling
   and main loop.
   ===================================================================== */
let tool = 'hand', paused = false, timeScale = 1;
function setBusy() {}
/* ---------------------------------------------------------------- pointer */
// Only a press that lands on the plush is the plush's: it grabs, and the press goes no further. Anywhere
// else it goes on to the page, so the collage behind still pans. `hoverAt` is in client pixels and is
// turned into tile pixels once a frame, as the collage moves the tile under a resting cursor.
const pointers = new Map();
let mode = null, hoverAt = null;
// The study's grab, on a leash: the tile is small, so a grabbed point goes at most about LEASH from where it was
// picked up (stiffening on the way, not stopping dead), and a throw leaves at most TOSS_MAX. Otherwise a long pull
// lifts the plush high, it lands hard and skids, and the softly following camera loses it for seconds.
const LEASH = 1.3, TOSS_MAX = 4;
function beginGrab(hit) {
  grab.active = true; grab.parts = []; grab.start = [...hit.p];
  grab.plane = [...hit.p]; grab.planeN = norm(sub(cam.pos, cam.target)); grab.target = [...hit.p];
  for (let n = 0; n < NN; n++) {
    const d = Math.hypot(X[n * 3] - hit.p[0], X[n * 3 + 1] - hit.p[1], X[n * 3 + 2] - hit.p[2]);
    if (d < 0.36) grab.parts.push({ i: n, w: Math.pow(1 - d / 0.36, 1.5), ox: X[n * 3] - hit.p[0], oy: X[n * 3 + 1] - hit.p[1], oz: X[n * 3 + 2] - hit.p[2] });
  }
  if (!grab.parts.length) grab.active = false;
}
function moveGrab(x, y) {
  const r = screenRay(x, y), n = grab.planeN, den = dot(r.d, n);
  if (Math.abs(den) < 1e-5) return;
  const t = dot(sub(grab.plane, r.o), n) / den, s = grab.start;
  let dx = r.o[0] + r.d[0] * t - s[0], dy = r.o[1] + r.d[1] * t - s[1], dz = r.o[2] + r.d[2] * t - s[2];
  const d = Math.hypot(dx, dy, dz);
  if (d > 1e-6) { const k = LEASH * Math.tanh(d / LEASH) / d; dx *= k; dy *= k; dz *= k; }
  grab.target = [s[0] + dx, Math.max(s[1] + dy, 0.05), s[2] + dz];
}
function letGo() {
  grab.active = false;
  const M = B.MASS; let vx = 0, vy = 0, vz = 0, m = 0;
  for (let n = 0; n < NN; n++) { vx += VEL[n * 3] * M[n]; vy += VEL[n * 3 + 1] * M[n]; vz += VEL[n * 3 + 2] * M[n]; m += M[n]; }
  vx /= m; vy /= m; vz /= m;
  const v = Math.hypot(vx, vy, vz);
  if (v <= TOSS_MAX) return;
  const f = 1 - TOSS_MAX / v;   // slow the whole plush down, and leave its wobble alone
  for (let n = 0; n < NN; n++) { VEL[n * 3] -= vx * f; VEL[n * 3 + 1] -= vy * f; VEL[n * 3 + 2] -= vz * f; }
}
function local(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function onDown(e) {
  if (e.button !== 0 || pointers.size || !running) return;
  const p = local(e), r = screenRay(p.x, p.y), hit = pickSurface(r.o, r.d);
  if (!hit) return;
  e.stopPropagation();
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic or stale pointer */ }
  pointers.set(e.pointerId, p);
  hoverAt = { x: e.clientX, y: e.clientY }; Object.assign(hover, { on: true, x: p.x, y: p.y });
  beginGrab(hit);
  if (grab.active) { mode = 'grab'; canvas.classList.add('grabbing'); }
}
function onMove(e) {
  if (!pointers.has(e.pointerId)) return;
  const p = local(e);
  hoverAt = { x: e.clientX, y: e.clientY }; hover.x = p.x; hover.y = p.y;
  if (mode === 'grab') moveGrab(p.x, p.y);
}
function onUp(e) {
  if (!pointers.delete(e.pointerId)) return;
  if (mode === 'grab') letGo();
  mode = null; canvas.classList.remove('grabbing');
  if (e.pointerType === 'touch') { hover.on = false; hoverAt = null; }   // a lifted finger stops being something to look at
}
canvas.addEventListener('pointerdown', onDown);
canvas.addEventListener('pointermove', onMove);
canvas.addEventListener('pointerup', onUp);
canvas.addEventListener('pointercancel', onUp);
function lookAt(x, y) { if (!pointers.size) { hoverAt = { x, y }; hover.on = true; } }
function lookAway() { if (!pointers.size) { hoverAt = null; hover.on = false; } }

/* ---------------------------------------------------------------- loop */
// At most about 60 frames a second, as in the study on most screens: on a 120Hz one every other frame is skipped.
// The simulation steps at its own fixed rate either way; only drawing (and the per-frame logic) halves.
const MIN_FRAME_MS = 12;
let raf = 0, running = false, lastT = 0, acc = 0, slowFrames = 0, fastFrames = 0, drawn;
const firstFrame = new Promise(r => { drawn = r; });
function stepFrame(now) {
  raf = 0;
  if (!running) return;
  if (now - lastT < MIN_FRAME_MS) { raf = requestAnimationFrame(stepFrame); return; }
  const dtReal = Math.min((now - lastT) / 1000, 0.05); lastT = now;
  if (hover.on && hoverAt) { const r = canvas.getBoundingClientRect(); hover.x = hoverAt.x - r.left; hover.y = hoverAt.y - r.top; }
  if (!paused) {
    acc += dtReal * timeScale; let n = 0;
    while (acc >= H && n < SUB * 3) { substep(H); acc -= H; n++; }
    if (n >= SUB * 3) acc = 0;
    frameLogic(n * H);
    updateSmoothing(dtReal);
  }
  render(now / 1000, dtReal);
  drawn();
  if (dtReal > 0.026) { slowFrames++; fastFrames = 0; } else if (dtReal < 0.018) { fastFrames++; slowFrames = 0; }
  if (slowFrames > 45 && renderScale > 0.6) { renderScale = Math.max(0.6, renderScale - 0.12); slowFrames = 0; }
  if (fastFrames > 240 && renderScale < 1) { renderScale = Math.min(1, renderScale + 0.08); fastFrames = 0; }
  raf = requestAnimationFrame(stepFrame);
}
function stop() {
  running = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (mode === 'grab') letGo();
  pointers.clear(); mode = null; canvas.classList.remove('grabbing');
}

/* ---------------------------------------------------------------- start */
// The study's selectCrew and resetSim, in slices: building the character (~70ms) and settling it under gravity
// (240 substeps, ~80ms) run a few milliseconds per task, so the collage keeps moving while the plush loads.
const SLICE_MS = 4;
async function sliced(steps) {
  let t = performance.now();
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
    if (destroyed) throw new Error('destroyed');
    if (performance.now() - t > SLICE_MS) { await new Promise(r => setTimeout(r, 0)); t = performance.now(); }
  }
}
function* settleSteps() {
  for (let k = 0; k < 240; k++) { substep(H); if (k % 2) yield; }
}
const def = CREW.find(c => c.key === crew) || CREW[0];
B = await sliced(buildCharacterSteps(def, params.round));
allocPhysics();
DYN = new Float32Array(B.NV * 12); FN = new Float32Array(B.NV * 3); COMB = new Uint8Array(Math.ceil(B.NV * 4 / 16) * 16); combFill();
// resetSim(drop), with its settling substeps sliced
cancelActions();
X.set(B.NODE); VEL.fill(0);
for (let r = 0; r < NN; r++) { RQ[r * 4] = RQ[r * 4 + 1] = RQ[r * 4 + 2] = 0; RQ[r * 4 + 3] = 1; }
bodyQ[0] = bodyQ[1] = bodyQ[2] = 0; bodyQ[3] = 1;
await sliced(settleSteps());
{ buildBody(); const c = gridCentre(); restC = c[1]; camC[0] = c[0]; camC[1] = c[1]; camC[2] = c[2]; camReady = true; }   // the camera's rest, before any drop
for (let n = 0; n < NN; n++) X[n * 3 + 1] += drop;
VEL.fill(0); VPREV.fill(0); ACC.fill(0); LAGV.fill(0); resetMouth();
for (let n = 0; n < NN; n++) { LAG[n * 3] = 0; LAG[n * 3 + 1] = -0.155; LAG[n * 3 + 2] = 0; }
bodyFit(6);
buildBody(); blocksDirty = true;
applyColour(def.colour); look.crew = CREW.indexOf(def);
await initGPU();
uploadCharacter();

return {
  /** Run the simulation and draw, once a frame, until stop(). */
  start() {
    if (running || destroyed) return;
    running = true; lastT = performance.now() - MIN_FRAME_MS;
    raf = requestAnimationFrame(stepFrame);
  },
  stop,
  /** The canvas's CSS size; the drawing buffer follows on the next frame. */
  setSize(w, h) { cssW = Math.max(1, w); cssH = Math.max(1, h); },
  /** 1: seamless white, 3: black. */
  setBackdrop(mode) { backdrop = mode; },
  /** Look at a point in client pixels (a cursor anywhere over the collage), or stop looking. */
  look: lookAt,
  lookAway,
  /** Resolves once the first frame is drawn. */
  firstFrame,
  destroy() {
    destroyed = true;
    stop();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    device?.destroy();
  },
};
}
