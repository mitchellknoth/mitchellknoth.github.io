import { Matrix4 } from 'three/src/math/Matrix4.js';
import { fragment, vertex } from './screen';

async function asset(path: string, signal: AbortSignal) {
  const response = await fetch('/studio/' + path, { signal });
  if (!response.ok) throw new Error(`Missing desk asset: ${path}`);
  return response;
}

/**
 * One camera, one unlit mesh, one draw. Use Three.js for the camera and native WebGL2 for this
 * fixed pass so the home page doesn't need the general-purpose renderer and a glTF parser.
 */
export async function createRenderer(canvas: HTMLCanvasElement, signal: AbortSignal) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return;
  const program = gl.createProgram()!;
  const buffers = [gl.createBuffer(), gl.createBuffer()];
  const textures = [gl.createTexture(), gl.createTexture(), gl.createTexture()];
  function dispose() {
    gl!.deleteProgram(program);
    buffers.forEach(buffer => gl!.deleteBuffer(buffer));
    textures.forEach(texture => gl!.deleteTexture(texture));
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
  }

  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Shader error');
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const location = (name: string) => gl.getUniformLocation(program, name);
    const camera = location('camera'), gaze = location('gaze'), blink = location('blink');
    const power = location('power'), hover = location('hover'), reveal = location('reveal');
    const [mesh, ...images] = await Promise.all([
      asset('desk.bin', signal).then(res => res.arrayBuffer()),
      asset('plastic.webp', signal).then(res => res.blob()),
      asset('shadow.webp', signal).then(res => res.blob()),
    ]);
    // A byte count followed by interleaved positions (int16), UVs (unorm16), surface IDs
    // (uint16) and a single uint16 index buffer. The exporter writes little-endian data.
    const size = new DataView(mesh).getUint32(0, true);
    const indices = new Uint16Array(mesh, 4 + size);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(mesh, 4, size), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0);
    gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 12, 6);
    gl.vertexAttribPointer(2, 1, gl.UNSIGNED_SHORT, false, 12, 10);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    for (const [i, blob] of images.entries()) {
      const image = await createImageBitmap(blob);
      try {
        signal.throwIfAborted();
        // Oversized uploads set a GL error without throwing. Keep the still frame on older hardware.
        if (image.width > limit || image.height > limit) throw new Error('Texture exceeds the device limit');
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(location(i ? 'shadow' : 'plastic'), i);
      } finally {
        image.close();
      }
    }

    // Rasterize the actual desktop icons at their native pixel size, only when the link changes.
    const icon = document.createElement('canvas');
    icon.width = 18;
    icon.height = 16;
    const pen = icon.getContext('2d')!;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, textures[2]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, icon);
    gl.uniform1i(location('icon'), 2);

    const projection = new Matrix4(), tmp = new Matrix4();
    const count = indices.length;
    return {
      dispose,
      preview(path: SVGPathElement) {
        pen.clearRect(0, 0, 18, 16);
        pen.fillStyle = getComputedStyle(path).color;
        pen.fill(new Path2D(path.getAttribute('d')!), 'evenodd');
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, icon);
      },
      draw(aspect: number, a: number, e: number, zoom: number, x: number, y: number, lid: number, happy: number, mix: number) {
        // Transform into camera space before projecting. At full zoom the CRT is parallel to the viewport.
        const w = (7.65 - 4.43 * zoom) / 2;
        projection.makeOrthographic(-w, w, w / aspect, -w / aspect, -10, 10)
          .multiply(tmp.makeRotationX(e * (1 - zoom)))
          .multiply(tmp.makeRotationY(-a * (1 - zoom)))
          .multiply(tmp.makeTranslation(-.08 * (1 - zoom), -1.69 - .583 * zoom, -.55 - .606 * zoom));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(camera, false, projection.elements);
        gl.uniform2f(gaze, x * 2.7, -y * 1.7);
        gl.uniform1f(blink, lid);
        gl.uniform1f(hover, happy);
        gl.uniform1f(reveal, mix);
        gl.uniform1f(power, Math.max(0, 1 - zoom * 1.7));
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      },
    };
  } catch (err) {
    dispose();
    throw err;
  }
}
