"""Builds the metro scene and exports blender/metro-full.glb (also saves blender/metro.blend).
The website adds the lighting (src/components/materials.js). Afterwards run `npm run model` to make public/metro.glb.

Run:  blender --background --factory-startup --python blender/build_metro.py

All coordinates below are written in the website's axes: x along the train
(it drives toward -x), y up, z across the train (+z = departure platform).
"""
import math
import os

import bmesh
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)


# ---------- materials ----------
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c]


def mat(name, color, metal=0.0, rough=.6, emit=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = True
    m.diffuse_color = (*lin(color), alpha)
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*lin(color), 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Alpha'].default_value = alpha
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(color), 1)
        b.inputs['Emission Strength'].default_value = emit
    return m


STEEL = mat('Steel', 'd3d6db', .85, .24)
TRIM = mat('Trim', '8f949c', .85, .28)
CHROME = mat('Chrome', 'dfe4ea', .95, .18)
RUBBER = mat('Rubber', '14161a', 0, .8)
CREAM = mat('Cream', 'f1ece1', 0, .35)
GREY = mat('Grey', '8d97a6', 0, .6)
SEAT = mat('Seat', 'ffa200', 0, .18)
FLOOR = mat('Floor', '34557f', 0, .22)
NAVY = mat('Navy', '1a3a80', 0, .3)
LIGHT = mat('Light', 'ffb765', 0, .5, 1.0)
LAMP = mat('Lamp', 'ffb060', 0, .5, 1.0)
WARMGLASS = mat('WarmGlass', 'ff9838', 0, .2, .4, .45)
GLASS = mat('Glass', '6fb4e8', 0, .1, 0, .06)
YELLOW = mat('Yellow', 'ffb400', 0, .35)
TILE = mat('Tile', '5c6675', 0, .3)
WALLTILE = mat('WallTile', 'e3e8ee', 0, .2)
DARK = mat('Dark', '20252f', 0, .9)
CONSOLE = mat('Console', '28324a', .2, .3)
PANEL = mat('Panel', '0a0f18', 0, .3)
RED = mat('GlowRed', 'ff2a1c', 0, .5, .45)
GREEN = mat('GlowGreen', '14d873', 0, .5, .45)
AMBER = mat('GlowAmber', 'ff9d0a', 0, .5, .45)
CYAN = mat('GlowCyan', '22aaff', 0, .5, .45)


UNLIT = (LIGHT, LAMP, RED, GREEN, AMBER, CYAN, DARK)


# ---------- geometry helpers: each returns (verts, faces) ----------
def take(bm):
    bm.verts.index_update()
    g = [tuple(v.co) for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return g


def box(c, s, bevel=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = [v.co[i] * s[i] for i in range(3)]
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, profile=.5, affect='EDGES')
    for v in bm.verts:
        v.co = [v.co[i] + c[i] for i in range(3)]
    return take(bm)


def cyl(c, r, length, axis='y', seg=12, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=length)
    turn = {'y': lambda x, y, z: (x, z, -y), 'x': lambda x, y, z: (z, y, -x), 'z': lambda x, y, z: (x, y, z)}[axis]
    for v in bm.verts:
        v.co = [a + b for a, b in zip(turn(*v.co), c)]
    return take(bm)


def torus(c, R, r, seg=16, ring=6):
    vs, fs = [], []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(ring):
            b = 2 * math.pi * j / ring
            d = R + r * math.cos(b)
            vs.append((c[0] + d * math.cos(a), c[1] + d * math.sin(a), c[2] + r * math.sin(b)))
            n, m = (i + 1) % seg, (j + 1) % ring
            fs.append([i * ring + j, n * ring + j, n * ring + m, i * ring + m])
    return vs, fs


def fix_normals(vs, fs):
    bm = bmesh.new()
    bv = [bm.verts.new(v) for v in vs]
    for f in fs:
        bm.faces.new([bv[i] for i in f])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return take(bm)


def prism(pts, a, b, axis):
    """Extrude a 2D outline. axis 'x': pts are (z, y). axis 'z': pts are (x, y)."""
    n = len(pts)
    put = (lambda p, t: (t, p[1], p[0])) if axis == 'x' else (lambda p, t: (p[0], p[1], t))
    vs = [put(p, a) for p in pts] + [put(p, b) for p in pts]
    fs = [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]
    return fix_normals(vs, fs)


def rr(x0, y0, x1, y1, r=0, seg=7):
    if not r:
        return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    out = []
    for cx, cy, s in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 1), (x0 + r, y0 + r, 2), (x1 - r, y0 + r, 3)):
        for i in range(seg + 1):
            a = (s + i / seg) * math.pi / 2
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def sheet(outline, holes, thick, at, axis='z'):
    """Flat panel with holes. axis 'z': lies in x/y at z=at. axis 'x': lies in z/y at x=at."""
    cu = bpy.data.curves.new('tmp', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude = '2D', 'BOTH', thick / 2
    for loop in [outline, *holes]:
        sp = cu.splines.new('POLY')
        sp.points.add(len(loop) - 1)
        for p, (x, y) in zip(sp.points, loop):
            p.co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    ob = bpy.data.objects.new('tmp', cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    put = (lambda v: (v[0], v[1], at + v[2])) if axis == 'z' else (lambda v: (at + v[2], v[1], v[0]))
    g = fix_normals([put(v.co) for v in me.vertices], [list(p.vertices) for p in me.polygons])
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return g


class Obj:
    """Collects geometry into one named object; the website animates objects by name."""

    def __init__(self, name):
        self.name, self.v, self.f, self.m, self.mats = name, [], [], [], []

    def add(self, geo, material, by_normal=None):
        """by_normal: {(axis, sign): material} overrides for faces pointing that way."""
        vs, fs = geo
        base = len(self.v)
        self.v += vs
        for f in fs:
            use = material
            if by_normal:
                n = bpy_normal([vs[i] for i in f])
                for (ax, sg), m in by_normal.items():
                    if n[ax] * sg > .9:
                        use = m
            if use not in self.mats:
                self.mats.append(use)
            self.f.append([base + i for i in f])
            self.m.append(self.mats.index(use))
        return self

    def done(self, pos=(0, 0, 0)):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([(x, -z, y) for x, y, z in self.v], [], self.f)
        for m in self.mats:
            me.materials.append(m)
        me.polygons.foreach_set('material_index', self.m)
        me.polygons.foreach_set('use_smooth', [True] * len(self.f))
        me.set_sharp_from_angle(angle=math.radians(40))
        return place(me, self.name, pos)


class Static(Obj):
    """A static object. Large surfaces glow; glass, lamps and tiny parts are kept apart."""

    def __init__(self, name):
        super().__init__(name)
        self.small, self.glass = Obj(name + 'Detail'), Obj(name + 'Glass')

    def add(self, geo, material, by_normal=None):
        size = max(max(v[i] for v in geo[0]) - min(v[i] for v in geo[0]) for i in range(3))
        if material in (GLASS, WARMGLASS):
            self.glass.add(geo, material, by_normal)
        elif size < .3 or (material in UNLIT and not by_normal):
            self.small.add(geo, material, by_normal)
        else:
            super().add(geo, material, by_normal)
        return self

    def done(self, pos=(0, 0, 0)):
        ob = super().done(pos)
        for part in (self.small, self.glass):
            if part.v:
                part.done().parent = ob
        return ob


def bpy_normal(p):
    n = [0, 0, 0]
    for i in range(len(p)):  # Newell's method: safe for concave faces
        a, b = p[i], p[(i + 1) % len(p)]
        n[0] += (a[1] - b[1]) * (a[2] + b[2])
        n[1] += (a[2] - b[2]) * (a[0] + b[0])
        n[2] += (a[0] - b[0]) * (a[1] + b[1])
    l = math.sqrt(sum(c * c for c in n)) or 1
    return [c / l for c in n]


def place(mesh, name, pos, turn=0):
    ob = bpy.data.objects.new(name, mesh)
    ob.location = (pos[0], -pos[2], pos[1])
    ob.rotation_euler[2] = turn
    bpy.context.scene.collection.objects.link(ob)
    return ob


# ---------- the car ----------
X0, X1, BULK = -10.4, 5.6, -7.8     # front, rear, wall between saloon and cab
CAB_DOOR = -8.9                     # centre of the cab's side door (arrival platform)
WIN = (.98, 1.86)

car = Static('Car')
for side, windows, door in ((1, [4.2, 2.2, -2.2, -4.4, -6.6, -9.1], 0), (-1, [4.2, 2.2, 0, -2.2, -4.4, -6.6], CAB_DOOR)):
    z = side * 1.45
    holes = [rr(x - .75, WIN[0], x + .75, WIN[1], .14) for x in windows] + [rr(door - .66, 0, door + .66, 2.08, .1)]
    car.add(sheet(rr(X0, -.45, X1, 2.62), holes, .1, z), TRIM, {(2, side): STEEL, (2, -side): CREAM})
    for x in windows:
        for s in (side, -side):
            ring = sheet(rr(x - .81, WIN[0] - .06, x + .81, WIN[1] + .06, .19), [rr(x - .75, WIN[0], x + .75, WIN[1], .14)], .03, z + s * .055)
            car.add(ring, TRIM if s == side else RUBBER)
        car.add(box((x, 1.6, z), (1.5, .035, .06)), TRIM)
        pane = sheet(rr(x - .75, WIN[0], x + .75, WIN[1], .14), [], .01, z)
        car.add(pane, GLASS, {(2, side): WARMGLASS} if side > 0 else None)
    for s in (side, -side):
        car.add(sheet(rr(door - .74, -.02, door + .74, 2.16, .16), [rr(door - .66, 0, door + .66, 2.08, .1)], .04, z + s * .06), TRIM)
    for y in (.8, .86, 2.4):
        for a, b in ((X0, door - .75), (door + .75, X1)) if y < 2 else ((X0, X1),):
            car.add(box(((a + b) / 2, y, z + side * .055), (b - a, .022, .02)), STEEL)
    for a, b in ((X0, door - .75), (door + .75, X1)):
        car.add(box(((a + b) / 2, .02, z + side * .055), (b - a, .05, .03)), TRIM)
    # ceiling cove, light strips, grab rail
    car.add(prism([(side * 1.41, 1.96), (side * 1.41, 2.36), (side * .98, 2.36)], X0 + .05, X1 - .05, 'x'), CREAM)
    x = X1 - .8
    while x > BULK + .5:
        # only the middle lamps are lit, so both ends of the car fall into shadow
        car.add(box((x, 2.335, side * .72), (1.1, .03, .2)), LIGHT if -3.5 < x < -.5 else GREY)
        x -= 1.25
    car.add(cyl(((BULK + X1) / 2, 2.17, side * .47), .016, X1 - BULK, 'x', 8), CHROME)
    for i in range(7):
        car.add(cyl((X1 - 1 - i * 2, 2.26, side * .47), .012, .18, 'y', 6), CHROME)

for x in (1.0, 1.16):               # intercom and key switch beside the doors
    car.add(cyl((x, 1.9, 1.515), .055, .04, 'z', 14), TRIM).add(cyl((x, 1.9, 1.54), .03, .02, 'z', 10), RUBBER)

car.add(box(((X0 + X1) / 2, -.05, 0), (X1 - X0, .1, 2.82)), DARK, {(1, 1): FLOOR})
car.add(box(((X0 + X1) / 2, 2.4, 0), (X1 - X0, .1, 2.82)), CREAM)
car.add(box(((X0 + X1) / 2, -.3, 0), (X1 - X0, .3, 2.6)), DARK)
car.add(prism([(-1.5, 2.6), (-1.36, 2.8), (-1.0, 2.92), (1.0, 2.92), (1.36, 2.8), (1.5, 2.6)], X0, X1, 'x'), TRIM)
car.add(box((X1 - .05, 1.1, 0), (.1, 2.7, 2.82)), CREAM)

# benches
SEAT_W, left, right = .64, [-1.27 - i * .64 for i in range(10)], [1.27 + i * .64 for i in range(6)]
for side in (1, -1):
    for xs in (left, right):
        a, b = min(xs) - SEAT_W / 2, max(xs) + SEAT_W / 2
        car.add(box(((a + b) / 2, .22, side * 1.13), (b - a, .3, .5)), GREY)
        car.add(box(((a + b) / 2, .05, side * 1.11), (b - a, .1, .54)), NAVY)
        for x in (a - .01, b + .01):
            car.add(box((x, .62, side * 1.12), (.03, .72, .52), .012), CREAM)
            if x > BULK + .8:
                car.add(cyl((x, 1.36, side * .84), .017, 2.0, 'y', 8), CHROME)
    car.add(box((-2.9, .335, side * .868), (3.4, .025, .02)), LIGHT)     # low glow under the seats
for x in (3.0, -2.75, -5.3):        # centre poles
    car.add(cyl((x, 1.18, 0), .024, 2.36, 'y', 14), CHROME)
    car.add(cyl((x, .05, 0), .045, .1, 'y', 14, .034), TRIM).add(cyl((x, 2.31, 0), .045, .08, 'y', 14), TRIM)

# wall between saloon and cab, with the route map over its door
car.add(sheet(rr(-1.41, -.09, 1.41, 2.36), [rr(-.45, 0, .45, 1.93, .08)], .08, BULK, 'x'), CREAM)
car.add(sheet(rr(-.51, -.02, .51, 1.99, .13), [rr(-.45, 0, .45, 1.93, .08)], .12, BULK, 'x'), TRIM)
mx = BULK + .05
car.add(box((mx, 2.17, 0), (.03, .27, 1.7)), TRIM).add(box((mx + .012, 2.17, 0), (.02, .23, 1.66)), PANEL)
for y, m, z0, z1 in ((2.23, AMBER, .75, -.3), (2.17, RED, .6, -.72), (2.11, GREEN, .75, -.6)):
    car.add(box((mx + .024, y, (z0 + z1) / 2), (.008, .012, abs(z1 - z0))), m)
    for i in range(6):
        car.add(cyl((mx + .028, y, z0 + (z1 - z0) * i / 5), .014, .012, 'x', 8), LIGHT)
for side in (1, -1):                # framed blank panels either side of the cab door
    car.add(box((mx, 1.42, side * .93), (.02, .72, .5)), TRIM).add(box((mx + .008, 1.42, side * .93), (.02, .66, .44)), WALLTILE)

# cab: ceiling lamp, windshield, desk, controls
car.add(box((-9.0, 2.335, 0), (.3, .03, .7)), LIGHT)
car.add(sheet(rr(-1.5, -.45, 1.5, 2.62), [rr(-1.2, 1.02, 1.2, 2.08, .16)], .1, X0, 'x'), STEEL, {(0, 1): CREAM})
car.add(sheet(rr(-1.26, .96, 1.26, 2.14, .2), [rr(-1.2, 1.02, 1.2, 2.08, .16)], .04, X0 + .06, 'x'), RUBBER)
car.add(sheet(rr(-1.2, 1.02, 1.2, 2.08, .16), [], .01, X0, 'x'), GLASS)
DESK = [(-10.34, 0), (-9.78, 0), (-9.68, .76), (-9.72, .82), (-10.1, .98), (-10.34, .98)]
car.add(prism(DESK, -1.38, 1.38, 'z'), CONSOLE)
car.add(box((-9.69, .77, 0), (.03, .03, 2.76), .01), CHROME)


def desk(t, z, up=0):               # point on the sloped desk top, t = 0 (near) .. 1 (far)
    return (-9.72 - .38 * t, .82 + .16 * t + up, z)


for z in (1.12, -1.12):             # two instrument displays
    c = desk(.55, z)
    car.add(prism([(c[0] + .16, c[1] - .06), (c[0] + .16, c[1] - .035), (c[0] - .14, c[1] + .1), (c[0] - .14, c[1] - .06)], z - .21, z + .21, 'z'), PANEL)
    for i in range(4):
        w = (.3, .2, .34, .14)[i]
        t = .28 + i * .16
        car.add(box(desk(t, z + .17 - w / 2, .034), (.018, .01, w)), CYAN if i % 2 else GREEN)
for i, m in enumerate((RED, AMBER, GREEN, CYAN, AMBER, RED)):
    z = (.62, .53, .44, -.44, -.53, -.62)[i]
    car.add(cyl(desk(.62, z), .034, .05, 'y', 12), TRIM).add(cyl(desk(.62, z, .02), .024, .05, 'y', 12), m)
car.add(box(desk(.35, .79, .01), (.3, .05, .09), .012), PANEL)
car.add(box(desk(.3, 0, .004), (.1, .05, .8), .01), PANEL)
car.add(box(desk(.3, 0, .031), (.012, .006, .7)), GREY)
car.done()

stop = Obj('Stop0').add(cyl((0, 0, 0), .022, .02, 'y', 16), CYAN).done(desk(.3, .352, .036))
for i in range(1, 12):              # one lamp per project, left to right
    place(stop.data, f'Stop{i}', desk(.3, .352 - i * .064, .036))
for i, m in enumerate((RED, GREEN, AMBER)):
    Obj(f'Blink{i}').add(cyl((0, 0, 0), .02, .04, 'y', 12), m).done(desk(.88, .14 - i * .14, .015))

# the lever pivots at its base; the website tilts it from project to project
lever = Obj('Lever').add(cyl((0, 0, 0), .05, .07, 'z', 14), TRIM).add(cyl((0, .15, 0), .014, .3, 'y', 8), CHROME)
lever.add(box((0, .32, 0), (.06, .06, .17), .02), RED).done(desk(.35, .79, .03))
# a phone somebody left on a seat
Obj('Phone').add(box((0, 0, 0), (.19, .016, .1), .006), RUBBER).add(box((0, .009, 0), (.17, .004, .086)), CYAN).done((-3.83, .478, .95))

OUTLINE = [(.79, .36), (.765, .41), (.79, .455), (.87, .468), (.98, .455), (1.12, .44), (1.21, .47), (1.26, .6), (1.31, .82), (1.335, .92), (1.365, .945), (1.39, .93)]
curve = [OUTLINE[0]]
for (x0, y0), (x1, y1) in zip(OUTLINE, OUTLINE[1:]):    # cut the corners once for a rounder shell
    curve += [(x0 * .75 + x1 * .25, y0 * .75 + y1 * .25), (x0 * .25 + x1 * .75, y0 * .25 + y1 * .75)]
curve.append(OUTLINE[-1])
seats = Static('Seats')
for x in left + right:
    for side in (1, -1):
        vs, n = [], len(curve)
        for dx, rise in ((-.312, -.014), (-.295, .006), (-.2, .004), (0, -.008), (.2, .004), (.295, .006), (.312, -.014)):
            vs += [(x + dx, y + rise, side * (z - rise)) for z, y in curve]     # moulded, slightly dished
        fs = [[k * n + i, k * n + i + 1, (k + 1) * n + i + 1, (k + 1) * n + i][::side] for k in range(6) for i in range(n - 1)]
        seats.add((vs, fs), SEAT)
seats.done()
strap = Obj('Handle0')
strap.add(box((0, -.1, 0), (.024, .2, .008)), RUBBER).add(cyl((0, 0, 0), .024, .04, 'x', 10), RUBBER)
strap.add(torus((0, -.27, 0), .068, .011), RUBBER)
strap = strap.done((-1.5, 2.17, .47))
for i in range(1, 16):
    place(strap.data, f'Handle{i}', (-1.5 - (i // 2) * .78, 2.17, .47 if i % 2 == 0 else -.47))


# ---------- doors: closed at position 0, the website slides them ----------
def leaf(name, cx, z, w, outside):
    d = Obj(name)
    hole = rr(-.2, .95, .2, 1.85, .13)
    d.add(sheet(rr(-w / 2, .01, w / 2, 2.07, .05), [hole], .045, 0), TRIM, {(2, 1): STEEL, (2, -1): STEEL})
    for s in (1, -1):
        d.add(sheet(rr(-.235, .915, .235, 1.885, .16), [hole], .012, s * .025), TRIM)
    edge = -1 if cx > 0 else 1
    d.add(box((edge * w / 2, 1.04, 0), (.022, 2.05, .05)), RUBBER)
    d.add(cyl((edge * .262, 1.02, outside * .045), .011, .34, 'y', 8), CHROME)
    d.add(sheet(hole, [], .008, 0), GLASS, {(2, 1): WARMGLASS} if outside > 0 else None)
    d.done((cx, 0, z))


leaf('DoorL', -.33, 1.45, .66, 1)
leaf('DoorR', .33, 1.45, .66, 1)
leaf('ArriveL', CAB_DOOR - .33, -1.45, .66, -1)
leaf('ArriveR', CAB_DOOR + .33, -1.45, .66, -1)
d = Obj('CabDoor')
hole = rr(-.24, 1.0, .24, 1.7, .1)
d.add(sheet(rr(-.45, .01, .45, 1.92, .07), [hole], .04, 0, 'x'), STEEL)
d.add(sheet(rr(-.28, .96, .28, 1.74, .13), [hole], .056, 0, 'x'), RUBBER)
d.add(sheet(hole, [], .008, 0, 'x'), GLASS).add(cyl((.035, .95, -.36), .012, .3, 'y', 8), CHROME)
d.done((BULK, 0, 0))


# ---------- platforms ----------
def platform(name, side, x0, x1, back):
    p = Static(name)
    mid, w = (x0 + x1) / 2, x1 - x0

    def slab(y, h, a, b, m, xx=mid, ww=w):
        p.add(box((xx, y, side * (a + b) / 2), (ww, h, abs(b - a))), m)
    slab(-.15, .3, 1.58, back, TILE)
    slab(-.09, .22, 1.56, 2.2, YELLOW)
    for i in range(int(w / .16)):   # tactile studs, only near the doors
        x = x0 + .08 + i * .16
        if abs(x - (0 if side > 0 else CAB_DOOR)) < 3.4:
            for j in range(4):
                vs, fs = cyl((x, .027, side * (1.66 + j * .15)), .034, .014, 'y', 6, .022)
                p.add((vs, fs), YELLOW)
    slab(.004, .012, 2.24, 2.42, YELLOW)    # hazard line
    for i in range(int(w / .3)):
        x = x0 + .1 + i * .3
        pts = [(x, side * 2.24), (x + .13, side * 2.24), (x + .27, side * 2.42), (x + .14, side * 2.42)]
        vs = [(a, .0125, b) for a, b in pts]
        p.add((vs, [[3, 2, 1, 0] if side > 0 else [0, 1, 2, 3]]), RUBBER)
    slab(1.7, 3.6, back, back + .2, WALLTILE)
    slab(.45, .9, back - .04, back, NAVY)
    slab(2.35, .34, back - .05, back, NAVY)
    slab(2.35, .05, back - .06, back, YELLOW)
    slab(3.5, .2, 1.9, back, DARK)
    # warm lamps around the doors only: the platform fades to dark at both ends
    cx = 0 if side > 0 else CAB_DOOR
    slab(3.08, .05, 1.86, 1.92, LAMP, cx, 3.6)              # tube above the train
    slab(3.2, .06, back - .4, back - .32, LAMP, cx, 3.2)    # tube washing the back wall
    slab(.93, .03, back - .05, back, LAMP, cx, 2.8)         # low strip on the wall
    for dx in (-1.1, 1.1):
        p.add(cyl((cx + dx, 3.37, side * 4.3), .55, .05, 'y', 32), LAMP)
    for i in range(int(w / 5) + 1):
        x = x0 + i * 5
        p.add(box((x, 1.7, side * (back - 1.4)), (.34, 3.4, .34), .04), NAVY)
        p.add(box((x, 1.0, side * (back - 1.4)), (.37, .08, .37)), YELLOW)
    return p.done()


platform('PlatformA', 1, -12.5, 12.5, 8.2)
platform('PlatformB', -1, -21.4, 3.6, 6.4)

# ---------- save + export ----------
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'blender', 'metro.blend'))
out = os.path.join(ROOT, 'blender', 'metro-full.glb')      # `npm run model` compresses it into public/
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_texcoords=False, export_animations=False)
print('EXPORTED', round(os.path.getsize(out) / 1024), 'KB model,', len(bpy.data.objects), 'objects',
      sum(len(o.data.polygons) for o in bpy.data.objects if o.data), 'faces')
