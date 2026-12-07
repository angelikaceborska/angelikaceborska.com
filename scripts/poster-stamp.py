"""Bakes the Playground poster tile's stamp film: four flower clips cut together.

The Pétalo poster (components/playground/poster-tile.ts) has a postage stamp
in the middle, and the stamp plays a montage: hard cuts from one clip to the
next, in the rhythm of Angelika's animation reference, measured frame by frame
from its screen recording. That rhythm is a 4.4s phrase of nine shots
(RHYTHM, in frames at 30fps): three quick cuts, then six longer shots. Here
the clips take turns, so with four clips the phrase comes round four times
before the order repeats, and the film loops every 17.6s. Every clip gets
each shot length once, 4.4s in all, and plays on from where it left off each
time it comes back, from its first frame, the one the Figma posters show.

Baking the cuts into one file costs one video decode, not four, and keeps the
cuts frame-exact with no script.

Each clip is cropped as Figma fills the stamp: scaled to cover it, centred.

  stamp.mp4   the film, H.264, the stamp's 390 × 494 (Figma's 1×)
  stamp.webp  its first frame: the video's poster, and the still shown with
              reduced motion

Run from the repo root (needs ffmpeg with libx264, and Pillow):
  python3 scripts/poster-stamp.py orange.mp4 mimosa.mp4 bougainvillea.mp4 daisies.mp4
The clips play in the order given.
"""

import io
import subprocess
import sys

from PIL import Image

W, H = 390, 494  # the stamp, Figma's 390 × 493.67, rounded to even
FPS = 30
# Shot lengths in frames, from the reference: cuts at 0, 6, 12, 27, 42, 66,
# 83, 102 and 126 of a 132-frame phrase.
RHYTHM = [6, 6, 15, 15, 24, 17, 19, 24, 6]
CRF = 24
OUT = "public/playground/poster"


def main(clips):
    n = len(clips)
    phrases = n // gcd(n, len(RHYTHM))  # until clip and shot line up again
    shots = [(i % n, RHYTHM[i % len(RHYTHM)]) for i in range(phrases * len(RHYTHM))]
    need = [sum(d for c, d in shots if c == k) for k in range(n)]
    uses = [sum(1 for c, _ in shots if c == k) for k in range(n)]

    graph = []
    for k in range(n):
        graph.append(
            f"[{k}:v]fps={FPS},scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop={W}:{H},setsar=1,trim=end_frame={need[k]},split={uses[k]}"
            + "".join(f"[c{k}p{p}]" for p in range(uses[k]))
        )
    done = [0] * n
    seen = [0] * n
    for i, (k, d) in enumerate(shots):
        graph.append(
            f"[c{k}p{seen[k]}]trim=start_frame={done[k]}:end_frame={done[k] + d},"
            f"setpts=PTS-STARTPTS[s{i}]"
        )
        done[k] += d
        seen[k] += 1
    graph.append("".join(f"[s{i}]" for i in range(len(shots))) + f"concat=n={len(shots)}:v=1:a=0[out]")

    inputs = [a for c in clips for a in ("-i", c)]
    run(
        ["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(graph), "-map", "[out]",
         "-r", str(FPS), "-c:v", "libx264", "-preset", "veryslow", "-crf", str(CRF),
         "-profile:v", "high", "-pix_fmt", "yuv420p", "-g", str(FPS * 2), "-an",
         "-movflags", "+faststart", f"{OUT}/stamp.mp4"]
    )
    png = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", f"{OUT}/stamp.mp4", "-frames:v", "1",
         "-f", "image2pipe", "-c:v", "png", "-"],
        check=True, capture_output=True,
    ).stdout
    Image.open(io.BytesIO(png)).save(f"{OUT}/stamp.webp", quality=82)
    total = sum(d for _, d in shots)
    print(f"{len(shots)} shots, {total} frames, {total / FPS:.1f}s")


def gcd(a, b):
    while b:
        a, b = b, a % b
    return a


def run(cmd):
    subprocess.run(cmd, check=True)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1:])
