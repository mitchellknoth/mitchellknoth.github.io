# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==4.5.3", "numpy==1.26.4"]
# ///
"""Bake the editable Blender scenes to the self-hosted desk and project covers."""

from argparse import ArgumentParser
from math import radians
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

from meshpack import export_mesh

HERE = Path(__file__).resolve().parent


def open_scene(filename):
    bpy.ops.wm.open_mainfile(filepath=str(HERE / "source" / filename), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.film_transparent = False
    scene.render.threads = 4
    scene.render.use_file_extension = True
    return scene


def render_disks(folder):
    scene = open_scene("Project disks.blend")
    scene.cycles.samples = 32
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 95
    scene.collection.children["Floor"].hide_render = True
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.64
    camera = scene.camera
    camera.location = (0, -4, 14)
    camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.ortho_scale = 4.045
    disks = [c for c in scene.collection.children if "cover_size" in c]
    for disk in disks:
        disk.hide_render = True
    for disk in disks:
        disk.hide_render = False
        tilt, turn = map(radians, disk["tilt"])
        handle = disk.objects[disk.name]
        handle.matrix_world = (
            Matrix.Rotation(turn, 4, "Z")
            @ Matrix.Rotation(radians(-5), 4, "X")
            @ Matrix.Rotation(tilt, 4, "Y")
        )
        scene.render.resolution_x = scene.render.resolution_y = disk["cover_size"]
        scene.render.filepath = str(folder / (disk.name + ".webp"))
        bpy.ops.render.render(write_still=True)
        disk.hide_render = True


def select(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def bake(scene, obj, target, size, quality):
    tex = bpy.data.images.new(target.stem, size, size, alpha=False)
    for mat in obj.data.materials:
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = tex
        mat.node_tree.nodes.active = node
    select([obj])
    scene.render.bake.margin_type = "EXTEND" if len(obj.data.polygons) == 1 else "ADJACENT_FACES"
    bpy.ops.object.bake(
        type="COMBINED",
        pass_filter={"DIRECT", "INDIRECT", "DIFFUSE", "EMIT"},
        target="IMAGE_TEXTURES",
        margin=9,
    )
    scene.render.image_settings.quality = quality
    tex.save_render(filepath=str(target), scene=scene)


def render_body(folder, size):
    scene = open_scene("MK-01.blend")
    # The editable display in the .blend is a preview. The browser provides the pixels.
    scene.collection.children["Screen preview"].hide_render = True
    body = [
        obj
        for obj in scene.objects
        if obj.users_collection[0].name in {"Computer", "Decal", "Keyboard", "Mouse", "Plant"}
    ]
    select(sorted(body, key=lambda obj: obj.name))
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    obj = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Reserve the top strip of the atlas for the continuous UVs authored on
    # the keys, the pot, the outer case, the mouse and the rings around the CRT.
    layers = obj.data.uv_layers
    layers.active = layers.new(name="Atlas", do_init=False)
    layers.active.active_render = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=radians(53),
        margin_method="FRACTION",
        island_margin=5.8 / size,
        area_weight=0.33,
        correct_aspect=True,
        scale_to_bounds=True,
    )
    bpy.ops.object.mode_set(mode="OBJECT")
    override = layers["Detail"].data
    for uv, detail in zip(layers.active.data, override):
        if detail.uv.y > 0.735:
            uv.uv = detail.uv
        else:
            uv.uv.y *= 0.733
    export_mesh(obj, folder / "desk.bin")
    scene.cycles.samples = 24
    bake(scene, obj, folder / "plastic.webp", size, 86)


def render_shadow(folder):
    scene = open_scene("MK-01.blend")
    for name in ("Screen preview", "Floor", "Lighting"):
        scene.collection.children[name].hide_render = True
    sky = scene.world.node_tree.nodes.get("Background")
    sky.inputs["Color"].default_value = (1, 1, 1, 1)
    sky.inputs["Strength"].default_value = 0.37
    data = bpy.data.lights.new("Sun", type="SUN")
    data.angle = radians(37)
    data.energy = 2.61
    sun = bpy.data.objects.new("Sun", data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.6, 0.56, -1)).to_track_quat("-Z", "Y").to_euler()
    scene.cycles.max_bounces = 1
    scene.cycles.diffuse_bounces = 0
    scene.cycles.samples = 96
    bpy.ops.mesh.primitive_plane_add(size=11, location=(0, 0, 0))
    plane = bpy.context.active_object
    white = bpy.data.materials.new("Shadow catcher")
    white.use_nodes = True
    node = white.node_tree.nodes["Principled BSDF"]
    node.inputs["Base Color"].default_value = (1, 1, 1, 1)
    node.inputs["Specular IOR Level"].default_value = 0
    plane.data.materials.append(white)
    bake(scene, plane, folder / "shadow.webp", 1024, 84)


if __name__ == "__main__":
    if not bpy.app.background:
        raise SystemExit("Run this script outside an interactive Blender session.")
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("part", nargs="?", default="all", choices=("all", "body", "shadow", "disks"))
    parser.add_argument("--out", type=Path, default=HERE.parents[1] / "public" / "studio")
    parser.add_argument("--size", type=int, default=2560)
    args = parser.parse_args()
    folder = args.out.resolve()
    folder.mkdir(parents=True, exist_ok=True)
    if args.part in ("all", "body"):
        render_body(folder, args.size)
    if args.part in ("all", "shadow"):
        render_shadow(folder)
    if args.part in ("all", "disks"):
        render_disks(folder)
