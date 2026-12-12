"""Indexed web mesh shared by the body (0), curved CRT (1) and shadow catcher (2)."""

from pathlib import Path
from struct import pack


def unit(x):
    return round(max(0.0, min(x, 1.0)) * 65535)


def export_mesh(obj, target):
    index_by_value = {}
    body = bytearray()
    faces = bytearray()

    def point(x, y, z, u, v, surface):
        key = pack(
            "<hhhHHH", round(x * 4096), round(y * 4096), round(z * 4096), unit(u), unit(v), surface
        )
        if key not in index_by_value:
            index_by_value[key] = len(index_by_value)
            body.extend(key)
        return index_by_value[key]

    # Blender uses Z up. The web renderer uses Y up and a texture origin at the top.
    m = obj.data
    m.calc_loop_triangles()
    uv = m.uv_layers.active.data
    for tri in m.loop_triangles:
        for corner in tri.loops:
            x, y, z = m.vertices[m.loops[corner].vertex_index].co
            u, v = uv[corner].uv
            faces.extend(pack("<H", point(x, z, -y, u, 1 - v, 0)))

    def patch(nx, ny, surface, position):
        grid = []
        for row in range(ny + 1):
            for column in range(nx + 1):
                u = column / nx
                v = row / ny
                grid.append(point(*position(2 * u - 1, 2 * v - 1), u, v, surface))
                if row and column:
                    i = column + row * (nx + 1)
                    a, b, c, d = grid[i - nx - 2], grid[i - nx - 1], grid[i - 1], grid[i]
                    faces.extend(pack("<6H", a, b, c, b, d, c))

    patch(
        32,
        24,
        1,
        lambda x, y: (1.345 * x, 2.273 + y * 1.0025, 1.156 + 0.092 * (1 - x * x) * (1 - y * y)),
    )
    patch(1, 1, 2, lambda x, y: (5.5 * x, -0.04, 5.5 * y))
    Path(target).write_bytes(pack("<I", len(body)) + body + faces)
    print(len(index_by_value), "vertices,", len(faces) // 6, "triangles")
