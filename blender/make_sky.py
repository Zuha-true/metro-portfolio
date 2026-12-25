"""Paints public/sky.webp, the deep-space view outside the train. Original artwork, no photos used.

Run:  python blender/make_sky.py      (needs: pip install numpy pillow)

The picture spans 180 degrees: left edge = left windows, middle = straight ahead, right edge = right windows.
"""
import os

import numpy as np
from PIL import Image

W, H = 2560, 1424
DEG = 180 / W
rng = np.random.default_rng(49)
X, Y = np.meshgrid((np.arange(W) + .5) * DEG - 90, (H / 2 - np.arange(H) - .5) * DEG)   # degrees right / up


def noise(cell, octaves=6, gain=.52):
    """Cloud noise, 0..1. `cell` is the size of the largest blobs in degrees."""
    out, amp, total = np.zeros((H, W), np.float32), 1, 0
    for _ in range(octaves):
        g = rng.random((max(4, int(100 / cell) + 3), max(4, int(180 / cell) + 3))).astype(np.float32)
        out += amp * np.asarray(Image.fromarray(g).resize((W, H), Image.BICUBIC))
        total, amp, cell = total + amp, amp * gain, cell / 2
    out /= total
    lo, hi = np.percentile(out, (1, 99))
    return np.clip((out - lo) / (hi - lo), 0, 1)


def warp(img, dx, dy):
    """Push pixels around (degrees) so clouds curl instead of looking like fog."""
    x = np.clip(np.arange(W)[None] + dx / DEG, 0, W - 1.001)
    y = np.clip(np.arange(H)[:, None] + dy / DEG, 0, H - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = x - x0, y - y0
    top = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    return top * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx) * fy


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blob(cx, cy, rx, ry, turn=0):
    a = np.radians(turn)
    u, v = X - cx, Y - cy
    return np.exp(-(((u * np.cos(a) + v * np.sin(a)) / rx) ** 2 + ((v * np.cos(a) - u * np.sin(a)) / ry) ** 2))


sky = np.zeros((H, W, 3), np.float32) + (.006, .007, .018)


def glow(mask, color):
    global sky
    sky = sky + mask[..., None] * np.array(color, np.float32)


bend1, bend2 = noise(26, 5) - .5, noise(26, 5) - .5
fine = warp(noise(9, 8, .6), bend1 * 14, bend2 * 14)
dust = warp(noise(12, 8, .58), bend2 * 18, bend1 * 18)

# --- left and ahead: a Milky Way band, blue haze with a pale broken core
a = np.radians(33)
across = (Y - 2) * np.cos(a) - (X + 42) * np.sin(a) + bend1 * 9
along = (X + 42) * np.cos(a) + (Y - 2) * np.sin(a)
band = np.exp(-(across / 15) ** 2) * np.exp(-(along / 62) ** 2)
core = np.exp(-(across / 5.5) ** 2) * np.exp(-(along / 30) ** 2)
lanes = 1 - .85 * smooth(.45, .75, dust) * np.exp(-(across / 7) ** 2)
glow(band * (.35 + .9 * fine) * lanes, (.035, .065, .21))
glow(core * fine ** 1.5 * lanes, (.42, .33, .42))
glow(core * smooth(.55, .95, fine) * lanes, (.5, .36, .30))
glow(blob(-30, -6, 26, 12, 30) * fine, (.03, .09, .26))

# --- right: a violet nebula with glowing rust-coloured edges
area = blob(63, 2, 31, 32, -12)
grain = noise(2.2, 6, .62)
glow(area * (.25 + fine) * (1 - .55 * dust), (.17, .065, .27))
glow(blob(50, -9, 17, 10, 25) * (.3 + fine), (.42, .22, .44))
wall = warp(noise(34, 7, .5), bend1 * 12, bend2 * 12) + .16 * (fine - .5) + .07 * (grain - .5)
inside = wall - .6                          # > 0: inside a dust cloud, lit only near its surface
lit = area * smooth(-.012, .012, inside)
sky *= (1 - .8 * np.clip(lit * 1.7, 0, 1) * smooth(0, .1, inside))[..., None]
glow(lit * np.exp(-np.clip(inside, 0, 1) / .055) * (.15 + .9 * fine) * (.5 + .8 * grain), (.46, .17, .10))
glow(lit * np.exp(-np.clip(inside, 0, 1) / .016) * fine * grain, (.62, .36, .25))
glow(lit * fine * grain, (.10, .035, .03))
glow(area * np.exp(-np.clip(-inside, 0, 1) / .07) * (inside < .01) * fine, (.16, .06, .13))


# --- a tilted spiral galaxy ahead on the right, and small distant ones
def galaxy(cx, cy, size, flat, turn, power=1.0, arms=2, detail=True):
    t = np.radians(turn)
    u, v = X - cx, Y - cy
    p, q = (u * np.cos(t) + v * np.sin(t)) / size, (v * np.cos(t) - u * np.sin(t)) / (size * flat)
    r, ang = np.hypot(p, q) + 1e-4, np.arctan2(q, p)
    disc = np.exp(-(r / .52) ** 1.7)
    spiral = .5 + .5 * np.cos(arms * (ang - 3.6 * np.log(r)) + (grain - .5) * 2.4)
    tex = (.18 + .95 * spiral ** 1.6) * (.3 + 1.1 * grain) if detail else .4 + .6 * spiral
    if detail:
        fade = np.clip(1 - r, 0, 1)[..., None] ** .5
        global sky
        sky = sky * (1 - .6 * fade)
    glow(power * disc * tex, (.30, .33, .52))
    glow(power * np.exp(-(r / .24) ** 1.3) * (.4 + .6 * tex), (.85, .46, .22))
    glow(power * np.exp(-(r / .05) ** 1.6), (1.3, 1.0, .66))
    if detail:
        knots = smooth(.66, .9, grain) * spiral * np.exp(-((r - .55) / .28) ** 2)
        glow(power * knots, (.42, .22, .62))


galaxy(22, 3.5, 21, .27, 9, 1.0)
for g in ((-9, 13, 2.6, .45, 30, .7), (36, 15, 2.2, .8, 0, .5), (-66, 21, 2.8, .4, -25, .6), (68, 17, 2, .5, 40, .6), (8, -11, 1.8, .4, 15, .5)):
    galaxy(*g, detail=False)

# --- stars: thousands of faint ones, thicker along the band, then a few bright ones with camera spikes
TINT = np.array([(1, 1, 1), (.72, .84, 1), (.6, .74, 1), (1, .86, .68), (.86, .78, 1)], np.float32)


def star(x, y, light, radius, tint):
    n = int(radius * 4) + 1
    x0, y0 = int(x), int(y)
    ys, xs = np.mgrid[max(0, y0 - n):min(H, y0 + n + 1), max(0, x0 - n):min(W, x0 + n + 1)]
    if xs.size:
        sky[ys, xs] += (light * np.exp(-((xs - x) ** 2 + (ys - y) ** 2) / radius ** 2))[..., None] * tint


def bright(az, el, size, tint=(.62, .72, 1)):
    x, y, tint = (az + 90) / DEG, H / 2 - el / DEG, np.array(tint, np.float32)
    star(x, y, 3, 1.5 * size, np.ones(3))
    star(x, y, .5, 6 * size, tint)
    for i in range(int(34 * size)):         # four diffraction spikes
        f = .95 * (1 - i / (34 * size)) ** 2.6
        for dx, dy in ((i, 0), (-i, 0), (0, i), (0, -i)):
            px, py = int(x + dx), int(y + dy)
            if 0 <= px < W and 0 <= py < H:
                sky[py, px] += f * tint


weight = (.22 + band * 1.5 + core * 1.2 + area * .35).ravel()
for i in rng.choice(W * H, 15000, p=weight / weight.sum()):
    power = rng.pareto(1.7)
    star(i % W + rng.random(), i // W + rng.random(), min(.16 + .2 * power, 1.7), min(.62 + .1 * power, 1.6), TINT[rng.integers(5)])
for _ in range(420):                        # open cluster ahead on the left
    r = abs(rng.normal(0, 3.1))
    t = rng.random() * 6.283
    star((-22 + r * np.cos(t) + 90) / DEG, H / 2 - (3 + .8 * r * np.sin(t)) / DEG, rng.uniform(.3, 1.4), rng.uniform(.7, 1.3), TINT[rng.integers(3)])
for b in ((-22.5, 2.2, 1.5), (-20.4, 1.3, 1.2), (-24.2, 5, 1.1), (-18.8, 5.4, .9), (-25.6, .4, .8), (52, 8, 2.1), (38, 2, 1), (63, -3, 1.2), (-52, 9, 1.2),
          (-38, -8, .9), (-70, 1, 1), (3, 9, 1), (31, 11, .9), (12, -6, .8), (77, 9, 1), (-2, 24, 1.2), (44, 24, 1.1), (-44, 26, 1)):
    bright(*b)

# --- film-like tone curve, then save
sky = 1 - np.exp(-sky * 1.55)
img = Image.fromarray((np.clip(sky, 0, 1) ** (1 / 1.8) * 255 + rng.random((H, W, 1)) * .9).clip(0, 255).astype(np.uint8))
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'sky.webp')
img.save(out, quality=74, method=6)
print(round(os.path.getsize(out) / 1024), 'KB')
