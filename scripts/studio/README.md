# Editing Mitch’s desktop

The two Blender 4.5 scenes in [source](./source/) are the originals. They open in
camera view. Press F12 in Blender to render either scene. The site serves only
the exported files in `public/studio/` and the social card. The ordinary site
build needs neither Python nor Blender.

## Rebuild the artwork

Run these commands at the repository root with [uv](https://docs.astral.sh/uv/)
and the site's Node dependencies installed. The first command uses the pinned
Blender Python package and the CPU to render the covers and bake the lighting.

```sh
uv run scripts/studio/export.py
npm run dev -- --host 127.0.0.1
```

With the site running, use a second terminal to capture the first frame and
the 1200 × 630 social card. Pass the server's actual URL if the port changes.

```sh
node scripts/studio/poster.mjs http://127.0.0.1:4321/
```

The capture script uses Playwright Chromium. It reads the new model files from
`public/` even when pointed at a local production preview. Stop the server
and run `npm run build` to include the new assets in `dist/`.

For a partial export, pass `body`, `shadow`, or `disks` to `export.py`. Add
`--out /tmp/studio-preview` to inspect an export before replacing the originals.

## Change the computer

In `MK-01.blend`, edit objects inside Computer, Decal, Keyboard, Mouse or
Plant. Rebuild both the body and the shadow after moving an object. The
Screen preview collection is for Blender renders only. The curved surface
in [meshpack.py](./meshpack.py) and the [CRT shader](../../src/components/studio/screen.ts)
provide the live screen. The shortcuts and game remain HTML controls.

The `Detail` UV layer keeps the keys, pot and front bezel continuous in the
upper strip of the atlas. The exporter unwraps the other surfaces below it.
Keep the desk mesh and its matching `plastic.webp` together.

`desk.bin` starts with the little-endian byte length of the vertex buffer
(uint32). Each 12-byte vertex holds three signed 16-bit position values at
4096 units per model unit, two normalized unsigned 16-bit UVs and an unsigned
16-bit surface number. The rest is a triangle list of uint16 indices. Surface
0 is the lit body, 1 the display and 2 the shadow.

## Add a project

In `Project disks.blend`, each project has a collection and a parent Empty
with the same name as its project slug. Duplicate a collection, give both
items the new slug, then change the label and plastic. The collection's
`tilt` sets the two export angles in degrees. The `cover_size` is 336 for an
index stamp or 720 for one of the three homepage covers. Export with
`uv run scripts/studio/export.py disks`.

The work index and case study pick up the cover by filename at build time.
To feature a project on the homepage, update [disks.ts](../../src/components/studio/disks.ts)
and give its collection the larger cover size.
