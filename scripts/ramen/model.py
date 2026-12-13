# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==4.5.3", "numpy==1.26.4"]
# ///
"""Sculpt the ramen in Y-up coordinates. Run with uv, independently of Astro."""

from argparse import ArgumentParser
from math import cos, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
from struct import pack

import bpy
from mathutils import Euler, Vector
from mathutils.bvhtree import BVHTree

rng = Random(14)
pick = rng.uniform
FOOD, CHINA, SOUP, GLAZE, NORI, OIL, PORK, BAMBOO = range(8)
ORIGIN = (0, 0, 0)
UP = Vector((0, 1, 0))


def rgb(color):
    return bytes.fromhex(color) if isinstance(color, str) else color


def mix(a, b, f):
    return bytes(round(x + (y - x) * f) for x, y in zip(rgb(a), rgb(b)))


def transform(center, angles=ORIGIN, scale=(1, 1, 1)):
    matrix = Euler(angles, 'YXZ').to_matrix()
    offset = Vector(center)
    return lambda p: offset + matrix @ (Vector(p) * Vector(scale))


class Part:
    """One rigid body. A fourth position component controls the flexible noodle lift."""

    def __init__(self, name):
        self.name = name
        self.points = []
        self.faces = []
        self.paint = []

    def surface(self, segments, rows, sample, material=FOOD, closed=True):
        start = len(self.points)
        n = segments if closed else segments + 1
        for j in range(rows + 1):
            for i in range(n):
                p, color, *flex = sample(i / segments, j / rows)
                self.points.append(Vector(p))
                self.paint.append((rgb(color), material, flex[0] if flex else 0))
                if j and i < segments:
                    a = start + (j - 1) * n + i
                    b = start + (j - 1) * n + (i + 1) % n
                    self.faces.extend([(a, b, b + n), (a, b + n, a + n)])

    def lathe(self, profile, color, material, segments=80, warp=lambda p: p):
        def vertex(u, v):
            r, y, *tint = profile[round(v * (len(profile) - 1))]
            return warp((r * sin(tau * u), y, r * cos(tau * u))), tint[0] if tint else color
        self.surface(segments, len(profile) - 1, vertex, material)

    def oval(self, center, scale, color, angles=ORIGIN, material=FOOD, n=12):
        warp = transform(center, angles, scale)
        def vertex(u, v):
            a, b = tau * u, (v - .5) * (pi - .001)
            return warp((cos(b) * sin(a), sin(b), cos(b) * cos(a))), color
        self.surface(n, n // 2, vertex, material)

    def tube(self, path, radius, color, material=FOOD, sides=8, flex=lambda t: 0):
        # Parallel transport keeps the tube's rings from flipping at an inflection.
        path = list(map(Vector, path))
        frames = []
        normal = None
        for j, p in enumerate(path):
            tangent = (path[min(j + 1, len(path) - 1)] - path[max(j - 1, 0)]).normalized()
            normal = tangent.orthogonal().normalized() if normal is None else (
                normal - tangent * normal.dot(tangent)).normalized()
            frames.append((normal, tangent.cross(normal)))

        def vertex(u, v):
            j = round(v * (len(path) - 1))
            a, b = frames[j]
            r = radius(v) if callable(radius) else radius
            return path[j] + (a * cos(tau*u) + b * sin(tau*u)) * r, color, flex(v)
        self.surface(sides, len(path) - 1, vertex, material)


def porcelain(part):
    part.lathe([
        (.001, .04), (.52, .04), (.55, .035), (.56, .015), (.58, 0), (.65, 0),
        (.68, .02), (.69, .06), (.69, .14), (.71, .17), (.86, .21), (1.01, .27),
        (1.16, .36), (1.32, .49), (1.47, .66), (1.59, .85), (1.68, 1.045),
        (1.745, 1.23), (1.77, 1.305), (1.768, 1.33), (1.754, 1.35),
        (1.734, 1.359), (1.707, 1.358), (1.684, 1.343), (1.674, 1.325),
        (1.645, 1.22), (1.59, 1.07), (1.48, .85), (.6, .3), (.001, .3)
    ], 'fff7e3', CHINA, 128)

    # A shallow meniscus and a scatter of translucent-looking oil beads.
    part.lathe([(.001, 1.1), (1.63, 1.1), (1.635, 1.183), (1.609, 1.16)] +
               [(1.59 * i / 30 + .001, 1.155) for i in reversed(range(31))], 'c85813', SOUP, 80)
    for i in range(84):
        a = pick(0, tau)
        r = pick(.65, 1.56)
        s = .009 + rng.random() ** 2 * .053
        part.oval((r * sin(a), 1.156, r * cos(a)), (s, s * .25, s),
                  rng.choice(['f79720', 'e3750d', 'ee8c1a']), material=OIL, n=8)


def ajitama(part):
    warp = transform((.894, 1.464, .627), (.42, -.58, .08), (.46, .355, .59))

    def egg(point):
        x, y, z = point
        return warp((x * (1 + z * .13), y, z))

    part.lathe([(.001, -1), (.42, -.92), (.7, -.74), (.85, -.54), (.95, -.33),
                (.99, -.16), (1, -.065), (.99, -.018, 'f5d399'), (.965, .012, 'fff2c9'),
                (.93, .027, 'fff8df'), (.83, .044, 'fff9ed'), (.68, .045, 'fff9e9'),
                (.51, .037, 'fae1a3'), (.401, .034, 'ffbf43'), (.01, .01, 'ffbf43')],
               'd89750', FOOD, 48, egg)
    part.lathe([(.002, -.03), (.585, -.01), (.59, .04), (.58, .075, 'ffb50e'),
                (.55, .12, 'ffb614'), (.47, .165, 'ff9a05'), (.34, .193, 'ff7900'),
                (.21, .211, 'ff7200'), (.001, .22, 'fc6f02')], 'f57800', GLAZE, 44,
               lambda p: warp((p[0], p[1], .092 + p[2] * .93)))


def chashu(part):
    for i, (pos, rotation) in enumerate([
        ((-1.05, 1.27, -.34), (.39, .24, .25)),
        ((-.99, 1.345, .26), (.44, -.18, .23)),
        ((-.735, 1.42, .782), (.57, -.28, .025)),
    ]):
        base = transform(pos, rotation, (.524, .10, .42))
        def warp(p):
            x, y, z = p
            d = 1 + .025 * sin(9*x + 4*z + i) + .021 * cos(11*z - x + i)
            return base((x*d, y + .16 * sin(x * 4 - z * 2), z*d))

        part.lathe([(.001, -1), (.91, -1), (.983, -.84), (1, -.48), (1, .38),
                    (.987, .73, 'a74920'), (.96, .88, 'd4773f'), (.89, .97, 'ffc58b'),
                    (.82, .99, 'e79365'), (.72, 1, 'b65333'), (.57, 1.015, 'de8259'),
                    (.37, 1.015, 'e49168'), (.17, 1, 'c86440'), (.001, 1, 'ce6241')],
                   '853812', PORK, 48, warp)
        def spiral(f, radius):
            a = tau * (f * 2.05 + .3 * i)
            r = .072 + .75 * f + radius + .028 * sin(a*3) + .023 * sin(a*5+i)
            return warp((sin(a) * r, .914, cos(a) * r))
        for offset, color in [(0, 'ffc78e'), (.125, 'a84925')]:
            path = [spiral(t / 83, offset) for t in range(84)]
            part.tube(path, lambda f: (.033 if not offset else .017) * (.34 + sin(pi*f)**.47 + .14*cos(26*f+i)),
                      color, PORK, 6)


def toppings(part):
    for i, x in enumerate([-1.01, -.68, -.32]):
        warp = transform((x, 1.645 - .08 * abs(i-1), -.94 - i * .13),
                         (-.32, -.44 + i * .09, .49 - .28*i))
        def leaf(u, v):
            z = .036*sin(u*8+v*3) + .02*cos(28*u+v*3) + pick(-.015, .015) - .15*(u-.5)**2
            return warp(((u-.5)*.685, (v-.5)*1.16 + pick(-.012,.012), z)), mix('18291b', '415024', rng.random()*.64)
        part.surface(18, 18, leaf, NORI, closed=False)

    # Narutomaki with a scalloped edge and a pink swirl.
    warp = transform((.544, 1.39, -.606), (.64, .42, -.12))
    def scallop(u, v):
        r, y = [(.001, -.08), (.32, -.08), (.34, -.057), (.34, .044),
                (.323, .07), (.283, .075), (.147, .075), (.001, .075)][round(v * 7)]
        r *= 1 + .055 * cos(tau * u * 14)
        return warp((r * sin(tau*u), y, r * cos(tau*u))), 'fffbea'
    part.surface(84, 7, scallop)
    path = [warp((sin(t * .172) * (.012 + t*.003), .074,
                  cos(t * .172) * (.012 + t*.003))) for t in range(80)]
    part.tube(path, lambda t: .021 * (.15 + sin(t*pi)**.35), 'fa5080', sides=6)

    # Negi, cut on the bias. Give every ring a hollow centre and a pale cut edge.
    for i in range(48):
        a = pick(0, tau)
        r = sqrt(rng.random())
        x, z = .265 + .565*r*sin(a), .02 + .388*r*cos(a)
        y = 1.357 + .22*(1 - r) + pick(-.06,.06)
        if i >= 28:
            x, z, y = 1.117 + .28*r*sin(a), -.26 + .4*r*cos(a), 1.188 + pick(0,.06)
        if i >= 41:
            x, z, y = pick(-.365,.24), pick(.86,1.17), 1.271
        warp = transform((x, y, z), (pick(-.38,1.14), pick(0,tau), pick(-.64,.64)),
                         (pick(.81,1.24), pick(.7,1.07), pick(.84,1.29)))
        inner, outer, rim = rng.choice([
            ('94ca40','327923','b8e566'), ('b4d859','4c981d','daee7d'),
            ('67ab2f','126432','80c934'), ('e0ef95','91b842','fafabc')
        ])
        part.lathe([(.058,-.046), (.087,-.046), (.09,.035), (.086,.046,rim),
                    (.062,.046,rim), (.059,.035,inner), (.058,-.046,inner)],
                   outer, FOOD, 12, warp)
    # Thin threads of chilli curling over the greens.
    for i in range(10):
        phase = pick(0,tau)
        path = []
        for j in range(22):
            t = j/21
            a = phase + 2.1*t
            r = .085 + .125*t
            path.append((.271 + r*sin(a), 1.468 + .32*t + .07*sin(t*6+phase), .038 + r*cos(a)))
        part.tube(path, lambda f: .013*(1 - .9*f), rng.choice(['ca2715','b72710','f94010']), sides=5)
    for i in range(50):
        a = pick(0,tau)
        r = pick(.86,1.52)
        x,z = r*sin(a),r*cos(a)
        part.oval((x, 1.168, z), (.014,.011,.03), rng.choice(['fff0b7','f0bc75','493018']),
                  (0, a*3, 0), n=6)


def noodles(part):
    for i in range(17):
        points = []
        a0 = .88*i
        for j in range(72):
            f = j / 71
            a = a0 + f * tau * 1.25
            r = .16 + .055*i + .18*cos(a*.8 + i*.6) + .05*cos(a*6+i)
            points.append((-.119 + r*.71*sin(a) + .042*sin(a*6),
                           1.188 + .041*sin(a*4+i) + .036*cos(a*6) + .041*sin(a*2+i) + .045*sin(f*pi),
                           .117 + (r+.03*sin(11*a))*cos(a) + .048*cos(a*6+i)))
        part.tube(points, .033, rng.choice(['ffd065','ffc554','ffda73','ffcf57']), sides=7)


def lift(part, sticks):
    # Seven strands hanging over a pair of lacquered chopsticks. The ends are buried in the broth.
    def grip(t, side):
        return Vector((-.694+2.806*t, 2.84+.482*t-side*(.015+.042*t), .05-.795*t+side*(.038+.146*t)))

    for side in [-1, 1]:
        tip = grip(0,side)
        end = grip(1,side)
        axis = end-tip
        rotate = UP.rotation_difference(axis.normalized())
        profile = [(0,.0001,'d5944e'), (0,.018,'d5944e'), (.002,.022,'ecb568'),
                   (.38,.032,'f6cb80'), (.385,.034,'2c1515'), (.396,.034,'2c1515'),
                   (.398,.034,'edad4c'), (.412,.034,'edad4c'), (.414,.034,'bc2514'),
                   (.92,.051,'de361e'), (.922,.051,'f7c758'), (.935,.051,'f7c758'),
                   (.938,.051,'b62713'), (.961,.052,'c72c19'), (.962,.052,'f7c758'),
                   (.97,.052,'f7c758'), (.972,.052,'321918'), (.999,.052,'2c1515'),
                   (1,.045,'2c1515'), (1,.0001,'2c1515')]
        sticks.lathe([(r, t*axis.length, color) for t,r,color in profile], 'bd3020', BAMBOO, 16,
                     lambda p: tip + rotate @ Vector(p))
    for i in range(7):
        root = grip(.105 + i*.028 + .004*sin(i*.75), 0)
        points = []
        for j in range(55):
            t = (j-27)/27
            f = max(0, (abs(t)-.13)/.87)
            a = max(-1,min(1,t/.13)) * pi/2
            length = root.y - 1.088
            x = f * ((i-3)*.058 + .098 * sin(f*10+i*.66) + .064*sin(f*17+i) + .051*sin(f*25+i*.57))
            y = .109*cos(a) - length*f
            z = .108*sin(a) + f * (.079*sin(f*16+i*1.5) + .14 + t*.17)
            points.append(root+Vector((x,y,z)))
        part.tube(points, .033, rng.choice(['ffcc58','ffce5f','ffda72','ffc559']), GLAZE, 8,
                  lambda f: min(1,(1-abs(2*f-1))/.87))


def visibility(tree, p, n, directions):
    # A short cosine-weighted ray fan catches the tiny contact shadows between strands.
    tangent = n.orthogonal().normalized()
    bitangent = n.cross(tangent)
    start = p + n * .002
    blocked = 0
    for x, y, z in directions:
        distance = tree.ray_cast(start, tangent*x + bitangent*y + n*z, .48)[3]
        if distance is not None:
            blocked += (1 - distance / .48) ** 2
    return 1 - blocked / max(1, len(directions))


def export(filename, parts, samples):
    body = bytearray()
    positions, triangles = [], []
    for part in parts:
        start = len(positions)
        positions.extend(part.points)
        triangles.extend(tuple(i+start for i in tri) for tri in part.faces)
    tree = BVHTree.FromPolygons(positions, triangles, all_triangles=True)
    rays = []
    for i in range(samples):
        r = sqrt((i+.5) / samples)
        rays.append((r*cos(2.399963*i), r*sin(2.399963*i), sqrt(1-r*r)))

    for part in parts:
        mesh = bpy.data.meshes.new(part.name)
        mesh.from_pydata(part.points, [], part.faces)
        mesh.update()
        print(part.name, len(mesh.vertices), "vertices", flush=True)
        body.extend(pack('<8sII', part.name.encode(), len(part.points), len(part.faces)*3))
        for vert, (color, material, flex) in zip(mesh.vertices, part.paint):
            p = vert.co
            n = vert.normal.normalized()
            ao = visibility(tree, p, n, rays) if rays else 1
            body.extend(pack('<4h4b4B', *(round(x*4096) for x in (*p, flex)),
                             *(round(x*127) for x in n), material, *color, round(ao*255)))
        for f in part.faces:
            body.extend(pack('<3H', *f))
        if len(body) % 4:
            body.extend(b'\0\0')
    filename.write_bytes(body)
    print(f'{filename}: {len(triangles)} triangles, {len(body):,} bytes')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--samples', type=int, default=64)
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'public/ramen/counter.bin')
    args = parser.parse_args()
    bowl, egg, meat, garnish, nest, strands, sticks = parts = [
        Part(name) for name in ('bowl', 'egg', 'meat', 'garnish', 'nest', 'strands', 'sticks')]
    porcelain(bowl)
    ajitama(egg)
    chashu(meat)
    toppings(garnish)
    noodles(nest)
    lift(strands, sticks)
    export(args.out, parts, args.samples)
