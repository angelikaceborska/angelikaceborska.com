// Picks a four-colour palette from a photo, for the palette tile
// (palette-tile.ts).
//
// The photo is cropped like the tile shows it (object-fit: cover), shrunk to a
// 48-pixel-wide sample and clustered in OKLab, where distances follow how
// different colours look. Twelve clusters come from a median cut refined by
// k-means. Four are picked greedily: each pick favours clusters that are big,
// colourful and far from the ones already picked, with hue differences
// counting three times as much as lightness, so a small vivid accent (a
// salmon streak, green grass) beats a second shade of the main colour. The
// swatches run dark to light.
//
// The constants were tuned against the four palettes drawn in the Figma
// section "Palette" (912:47) for its four photos. Everything is deterministic,
// so a photo always gives the same palette.

const SAMPLE_W = 48;
const BOX = 4; // the photo is drawn at 4× the sample and box-averaged, so every browser shrinks it alike
const CLUSTERS = 12;
const ROUNDS = 10; // k-means iterations
const MIN_SHARE = 0.01; // clusters smaller than this share of the photo are specks, not colours
const HUE_WEIGHT = 3; // a, b scaled against L while clustering and picking
const SIZE_POWER = 0.3; // how much a cluster's size counts
const CHROMA_FLOOR = 0.01; // added to chroma, so greys can still be picked when nothing is colourful
const DISTANCE_POWER = 2; // how much distance from earlier picks counts
const COLORS = 4;

let canvas: HTMLCanvasElement | null = null;

// sRGB byte → linear light.
const LINEAR = new Float32Array(256).map((_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function linearToOklab(r: number, g: number, b: number, out: Float32Array, o: number) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  out[o] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  out[o + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  out[o + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
}

function oklabToHex(L: number, a: number, b: number): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return (
    "#" +
    rgb
      .map((c) => {
        const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
        return Math.round(Math.min(1, Math.max(0, v)) * 255)
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
  );
}

// The photo as OKLab pixels (L, a, b triples), cropped to `aspect`
// (height ÷ width) like object-fit: cover. The photo must be decoded.
function sample(img: HTMLImageElement, aspect: number): Float32Array {
  const w = SAMPLE_W;
  const h = Math.round(SAMPLE_W * aspect);
  canvas ??= document.createElement("canvas");
  canvas.width = w * BOX;
  canvas.height = h * BOX;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d context");
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  let sw = iw;
  let sh = iw * aspect;
  if (sh > ih) {
    sh = ih;
    sw = ih / aspect;
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w * BOX, h * BOX);
  const { data } = ctx.getImageData(0, 0, w * BOX, h * BOX);
  const out = new Float32Array(w * h * 3);
  const stride = w * BOX * 4;
  const n = BOX * BOX;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = 0; dy < BOX; dy++) {
        let i = (y * BOX + dy) * stride + x * BOX * 4;
        for (let dx = 0; dx < BOX; dx++, i += 4) {
          r += LINEAR[data[i]];
          g += LINEAR[data[i + 1]];
          b += LINEAR[data[i + 2]];
        }
      }
      linearToOklab(r / n, g / n, b / n, out, (y * w + x) * 3);
    }
  }
  return out;
}

interface Cluster {
  c: [number, number, number]; // centre, a and b scaled by HUE_WEIGHT
  share: number;
}

function dist2(p: ArrayLike<number>, i: number, q: ArrayLike<number>, j: number) {
  const d0 = p[i] - q[j];
  const d1 = p[i + 1] - q[j + 1];
  const d2 = p[i + 2] - q[j + 2];
  return d0 * d0 + d1 * d1 + d2 * d2;
}

function cluster(px: Float32Array): Cluster[] {
  const n = px.length / 3;
  // Median cut: split the box with the widest spread (weighted by its
  // size) at its median until there are CLUSTERS boxes.
  const boxes: number[][] = [Array.from({ length: n }, (_, i) => i)];
  while (boxes.length < CLUSTERS) {
    let pick = -1;
    let axis = 0;
    let widest = -1;
    boxes.forEach((box, bi) => {
      if (box.length < 2) return;
      for (let a = 0; a < 3; a++) {
        let lo = Infinity;
        let hi = -Infinity;
        for (const i of box) {
          const v = px[i * 3 + a];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        const spread = (hi - lo) * Math.sqrt(box.length);
        if (spread > widest) [widest, pick, axis] = [spread, bi, a];
      }
    });
    if (pick < 0) break;
    const box = boxes[pick].sort((i, j) => px[i * 3 + axis] - px[j * 3 + axis]);
    const half = box.length >> 1;
    boxes.splice(pick, 1, box.slice(0, half), box.slice(half));
  }
  const k = boxes.length;
  const centres = new Float64Array(k * 3);
  boxes.forEach((box, bi) => {
    for (const i of box) for (let a = 0; a < 3; a++) centres[bi * 3 + a] += px[i * 3 + a] / box.length;
  });
  // k-means from there.
  const owner = new Int32Array(n);
  const sums = new Float64Array(k * 4);
  for (let round = 0; round < ROUNDS; round++) {
    sums.fill(0);
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = dist2(px, i * 3, centres, c * 3);
        if (d < bestD) [bestD, best] = [d, c];
      }
      owner[i] = best;
      sums[best * 4] += px[i * 3];
      sums[best * 4 + 1] += px[i * 3 + 1];
      sums[best * 4 + 2] += px[i * 3 + 2];
      sums[best * 4 + 3]++;
    }
    for (let c = 0; c < k; c++) {
      const count = sums[c * 4 + 3];
      if (count) for (let a = 0; a < 3; a++) centres[c * 3 + a] = sums[c * 4 + a] / count;
    }
  }
  return Array.from({ length: k }, (_, c) => ({
    c: [centres[c * 3], centres[c * 3 + 1], centres[c * 3 + 2]],
    share: sums[c * 4 + 3] / n,
  }));
}

// Four hex colours, dark to light, picked from the photo as the tile shows
// it: cropped to `aspect` (height ÷ width). The photo must be decoded.
export function paletteFromImage(img: HTMLImageElement, aspect: number): string[] {
  const px = sample(img, aspect);
  for (let i = 0; i < px.length; i += 3) {
    px[i + 1] *= HUE_WEIGHT;
    px[i + 2] *= HUE_WEIGHT;
  }
  const clusters = cluster(px).sort((p, q) => q.share - p.share);
  const pool = clusters.filter((c) => c.share > MIN_SHARE);
  // A photo with fewer real colours than swatches lends its specks, then
  // repeats its last colour.
  for (const c of clusters) if (pool.length < COLORS && !pool.includes(c)) pool.push(c);
  const picked: Cluster[] = [];
  while (picked.length < COLORS && pool.length) {
    let best = 0;
    let bestScore = -1;
    pool.forEach((c, i) => {
      const chroma = Math.hypot(c.c[1], c.c[2]) / HUE_WEIGHT;
      const far = picked.length ? Math.min(...picked.map((p) => Math.sqrt(dist2(c.c, 0, p.c, 0)))) : 1;
      const score = c.share ** SIZE_POWER * (CHROMA_FLOOR + chroma) * far ** DISTANCE_POWER;
      if (score > bestScore) [bestScore, best] = [score, i];
    });
    picked.push(pool.splice(best, 1)[0]);
  }
  while (picked.length < COLORS) picked.push(picked[picked.length - 1]);
  return picked
    .sort((p, q) => p.c[0] - q.c[0])
    .map((p) => oklabToHex(p.c[0], p.c[1] / HUE_WEIGHT, p.c[2] / HUE_WEIGHT));
}
