import { asset } from "./assets";
import "./PosterTile.css";

// The Pétalo poster tile in the Playground collage: a branding concept for a
// florist in Fuerteventura, from the Figma section "Branding concept"
// (921:435). The collage creates and recycles tiles imperatively, so this
// builds plain DOM, like folder-tile.ts.
//
// The poster's four Figma versions differ only in the clip playing in the
// stamp. Here one poster plays all four, cut together in the rhythm of
// Angelika's animation reference: scripts/poster-stamp.py bakes the cuts into
// one film, so it costs one video decode and no script, and the cuts are
// frame-exact.
//
// The film plays under the artwork (art.svg): the poster with a stamp-shaped
// window cut out of it, perforations and all, and the flower, its middle open,
// on top. So the stamp's shape is paint, with no mask or clip on the video.
// Figma's dark posters (923:52 on) differ only in colour, so dark mode swaps
// in art-dark.svg through a <picture>, which loads only the one it shows.

const ART = asset("/playground/poster/art.svg");
const ART_DARK = asset("/playground/poster/art-dark.svg");
const FILM = asset("/playground/poster/stamp.mp4");
const STILL = asset("/playground/poster/stamp.webp"); // the film's first frame

// The Figma poster, 751 × 1103.
export const POSTER_ASPECT = 1103 / 751;

// A tile for the collage's pool. The collage sets its size. The film loads
// when a tile first plays (preload none), so with reduced motion it never
// does, and the still shows.
export function createPosterTile(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "collage-tile collage-poster";
  el.dataset.kind = "poster";

  const film = document.createElement("video");
  film.className = "fp-film";
  film.muted = true;
  film.loop = true;
  film.playsInline = true;
  film.preload = "none";
  film.poster = STILL;
  film.disablePictureInPicture = true;
  film.disableRemotePlayback = true;
  // The attributes too: Safari reads them, not the properties, to allow
  // muted inline autoplay.
  film.setAttribute("muted", "");
  film.setAttribute("playsinline", "");
  film.src = FILM;

  const picture = document.createElement("picture");
  const dark = document.createElement("source");
  dark.media = "(prefers-color-scheme: dark)";
  dark.srcset = ART_DARK;
  const art = document.createElement("img");
  art.className = "fp-art";
  art.src = ART;
  art.alt = "";
  art.draggable = false;
  picture.append(dark, art);

  el.append(film, picture);
  return el;
}

export interface PosterTiles {
  attach(tile: HTMLElement): void;
  detach(tile: HTMLElement): void;
  destroy(): void;
}

// Plays each poster's film while any of it is on screen and pauses it
// otherwise, so a copy off screen, or the whole collage scrolled away,
// decodes nothing. A copy that starts while another plays jumps to that one's
// time, so copies on screen show the same shot (as LazyVideo does in the
// hero). With reduced motion none plays.
export function createPosterTiles(): PosterTiles {
  const films = new Map<HTMLElement, HTMLVideoElement>();
  const visible = new Set<HTMLElement>();
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");

  const play = (tile: HTMLElement) => {
    const film = films.get(tile);
    if (!film || !film.paused) return;
    for (const [other, peer] of films) {
      if (other !== tile && !peer.paused && peer.readyState >= 2) {
        if (Math.abs(peer.currentTime - film.currentTime) > 0.05) film.currentTime = peer.currentTime;
        break;
      }
    }
    film.play().catch(() => {});
  };
  const update = () => {
    for (const [tile, film] of films) {
      if (visible.has(tile) && !reduceMq.matches) play(tile);
      else if (!film.paused) film.pause();
    }
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const tile = e.target as HTMLElement;
      if (e.isIntersecting && films.has(tile)) visible.add(tile);
      else visible.delete(tile);
    }
    update();
  });
  reduceMq.addEventListener("change", update);

  return {
    attach(tile) {
      if (films.has(tile)) return;
      films.set(tile, tile.querySelector<HTMLVideoElement>(".fp-film")!);
      io.observe(tile);
    },
    detach(tile) {
      const film = films.get(tile);
      if (!film) return;
      io.unobserve(tile);
      films.delete(tile);
      visible.delete(tile);
      film.pause();
    },
    destroy() {
      io.disconnect();
      reduceMq.removeEventListener("change", update);
      for (const film of films.values()) film.pause();
      films.clear();
      visible.clear();
    },
  };
}
