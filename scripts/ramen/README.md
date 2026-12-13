# Editing the ramen bowl

[model.py](./model.py) builds the bowl, food and chopsticks in Blender’s Python
runtime. [porcelain.svg](../../public/ramen/porcelain.svg) wraps the outside of
the bowl. Both the interactive illustration and the stills use the shader in
[glaze.ts](../../src/components/ramen/glaze.ts).

## Rebuild the art

Run these commands from the repository root with the site dependencies,
Playwright Chromium and [uv](https://docs.astral.sh/uv/) installed.

```sh
uv run scripts/ramen/model.py
npm run dev -- --host 127.0.0.1
```

With the dev server running, use a second terminal to render the two transparent
fallbacks and the seven small ranking illustrations. Substitute the actual local
port if it differs.

```sh
node scripts/ramen/posters.mjs http://127.0.0.1:4321
```

The ordinary site build uses the checked-in assets and needs no Blender or Python.
For geometry experiments, use `--samples 0 --out /tmp/ramen.bin` to skip contact
shadows and keep the published mesh intact. Use the default 64 samples for the final bake.

## Keep the pieces aligned

The camera in [hero-scene.ts](../../src/components/ramen/hero-scene.ts) is shared
with the poster exporter. The rig in [bowl-model.ts](../../src/components/ramen/bowl-model.ts)
positions each piece at rest and when separated. The five controls in
[Counter.tsx](../../src/components/ramen/Counter.tsx) cover both the food and its
label. When moving a piece, check both targets at every viewport in
[ramen-counter.spec.ts](../../tests/ramen-counter.spec.ts) and render the stills again.

## Mesh format

`counter.bin` concatenates seven little-endian meshes. Each has an eight-byte
NUL-padded ASCII name, a uint32 vertex count and a uint32 index count. Each
16-byte vertex stores four int16 values (XYZ and a lift weight scaled by 4096),
three int8 normal components scaled by 127, one material number, then four bytes
of display RGB and ambient visibility. The triangles use uint16 indices local to
each mesh. Padding aligns the next header to four bytes.
