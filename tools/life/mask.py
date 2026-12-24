"""Writes public/art/<name>-life.webp: what moves in a painting. python3 tools/life/mask.py [names]

Needs numpy, opencv and Pillow. The picture is half as wide as the painting and has three bands:
leaves, clouds, falls / strings, ground, sky / water, lamps, northern lights.
The strings of the Sleeping Bridge were traced by hand, so its file is not made here.
"""
import os, re, sys
import cv2, numpy as np
from PIL import Image
from places import PLACES

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
W, H, U = 2064, 1168, 2.064
blur = lambda a, q: cv2.GaussianBlur(a.astype(np.float32), (0, 0), q)
ramp = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)

def fill(polys, k=U):
    m = np.zeros((H, W), np.uint8)
    for p in polys: cv2.fillPoly(m, [np.array([[x * k, y * k] for x, y in p], np.int32)], 1)
    return m.astype(np.float32)

def scene(name):
    """Floor and lamps, as the game knows them."""
    text = open(os.path.join(ROOT, 'src/content/world.ts')).read()
    name = {'brookset': 'brook', 'hallopen': 'hall'}.get(name, name)
    text = text[text.index(f"    id: '{name}', isle"):]
    pts = lambda key: [tuple(map(int, m)) for m in re.findall(r'\[(\d+), (\d+)\]', re.search(rf'    {key}: (.*)', text).group(1))]
    return pts('floor'), pts('lights')

def make(name):
    d = PLACES[name]
    rgb = np.asarray(Image.open(f'{ROOT}/public/art/{name}.jpg').convert('RGB')).astype(np.float32) / 255
    h, s, v = cv2.split(cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV))
    grey = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    busy = blur(np.abs(blur(grey, 1) - blur(grey, 4)), 6)
    floor, lights = scene(name)
    ground = fill([floor], 1)
    kinds = dict(pink=((h < 26) | (h > 300)) & (s > .16) & (v > .42), autumn=((h < 46) | (h > 350)) & (s > .42) & (v > .28),
                 green=(h > 48) & (h < 165) & (s > .16) & (v > .08), reed=(h > 22) & (h < 160) & (s > .2) & (v > .1),
                 lilac=(h > 225) & (h < 330) & (s > .1) & (v > .4), any=np.ones_like(h, bool))
    hard = blur(fill(d.get('hard', [])), 3)
    green = (h > 58) & (h < 155) & (s > .27) & (v > .1) & (v < .85)
    water = fill(d.get('water', [])) * (1 - ground)
    leaf = ramp(blur(green, 6), .4, .8) * ramp(busy, .008, .02) * .45 * (1 - hard) * (1 - blur(water, 3))
    for kind, p in d.get('leaf', []):
        leaf = np.maximum(leaf, ramp(blur(kinds[kind], 6), .25, .55) * blur(fill([p]), 9 if kind != 'any' else 2.5) * (.55 if kind == 'any' else 1))
    leaf *= 1 - blur(cv2.erode(ground, np.ones((5, 5))), 4)
    fall = np.zeros((H, W), np.float32)
    for x0, x1, y0, y1 in d.get('falls', []): fall = np.maximum(fall, blur(fill([[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]]), 5))
    fall = blur(fall * ramp(v, .4, .62) * ramp(.5 - s, 0, .15), 2) * (1 - ground)
    sky = fill(d.get('sky', [])) * (1 - hard) * (1 - ground)
    vegetation = ramp(blur((h > 50) & (h < 140) & (s > .25), 5), .2, .6)
    cloud = (1 - ramp(busy, .010, .022)) * sky * (1 - vegetation) * ramp(v, .2, .38) * (1 - leaf) * (1 - ramp(fall, .05, .3))
    cloud = blur(cv2.erode(cloud, np.ones((5, 5))), 3)
    water = blur(cv2.erode(np.clip(water - fill(d.get('hard', [])), 0, 1), np.ones((9, 9))), 4) * (1 - leaf) * (1 - ramp(fall, .1, .5))
    warm = (h > 12) & (h < 62) & (v > .72) & (s > .18)
    near = np.zeros((H, W), np.uint8)
    for x, y in lights: cv2.circle(near, (x, y), 34, 1, -1)
    lamp = blur(warm * near, 3)
    if d.get('lamps') == 'water':
        dots = ((h < 50) & (v > .8) & (s > .15) & (water > .3)).astype(np.uint8)
        # The light of the moon on the water is no lantern.
        dots[cv2.dilate(cv2.morphologyEx(dots, cv2.MORPH_OPEN, np.ones((26, 26))), np.ones((160, 90))) > 0] = 0
        lamp = np.maximum(lamp, blur(dots, 2) * 1.5)
    north = blur(fill(d.get('north', [])), 14) * (1 - hard)
    small = lambda a: cv2.resize(np.clip(a, 0, 1).astype(np.float32), (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    band = lambda *l: np.dstack([small(a) for a in l])
    out = np.vstack([band(leaf, cloud, fall), band(ground * 0, blur(ground, 3), blur(sky, 26)), band(water, lamp, north)])
    Image.fromarray((out * 255).astype(np.uint8)).save(f'{ROOT}/public/art/{name}-life.webp', quality=82, method=6)
    see = os.environ.get('SEE')
    if see:
        o = rgb * .45
        o[..., 0] += leaf * .6 + lamp; o[..., 1] += fall + north * .3; o[..., 2] += cloud * .6 + water * .3; o[..., 1] += water * .25 + lamp
        Image.fromarray((np.clip(o, 0, 1) * 255).astype(np.uint8)).resize((1000, 566)).save(f'{see}/{name}.jpg')

for n in sys.argv[1:] or PLACES: make(n)
