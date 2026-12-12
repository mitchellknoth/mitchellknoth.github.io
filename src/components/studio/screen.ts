// UVs for the case come from the lighting bake. The glass and shadow use the same vertex format.
export const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 uv;
layout(location=2) in float surface;
uniform mat4 camera;
out vec2 tex;
out vec2 clip;
flat out int part;
void main() {
  gl_Position = camera * vec4(position / 4096., 1.);
  clip = gl_Position.xy;
  tex = uv;
  part = int(surface);
}`;

export const fragment = `#version 300 es
precision highp float;
in vec2 tex;
in vec2 clip;
flat in int part;
uniform sampler2D plastic, shadow, icon;
uniform vec2 gaze;
uniform float blink, power, hover, reveal;
out vec4 color;

float box(vec2 point, vec2 size) {
  vec2 d = abs(point) - size;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Pixels and scan lines stay attached to the curved glass as the camera orbits.
vec4 display(vec2 glass) {
  vec2 uv = glass;
  if (box(uv * vec2(1.345, 1.0), vec2(1.115, .77)) > .23) discard;
  float r = dot(uv, uv);
  vec2 px = (uv * (1. + r * .06)) * vec2(24.,18.);
  vec2 p = floor(px - gaze) + vec2(.5, .5);
  vec2 eye = vec2(abs(p.x) - 7., p.y - 4.);
  float height = 3.45 - step(.99, abs(eye.x)) - 2.6 * blink;
  float openEye = box(eye, vec2(1.92, max(.5, height)));
  float happyEye = box(vec2(eye.x, eye.y - max(0., 2. - floor(abs(eye.x)))), vec2(2.6,1.));
  float eyes = mix(openEye, happyEye, hover);
  vec2 grin = vec2(p.x, p.y + 5. - floor(pow(abs(p.x)/3.4, 2.)));
  float smile = box(grin,vec2(5.6,1.1));
  float features = min(eyes, smile);
  float cheek = box(vec2(abs(p.x) - 11., p.y + 2.), vec2(1.8, .72));
  vec3 light = vec3(.46, 1., .74);
  vec2 center = px - gaze;
  center.x = abs(center.x);
  float glow = exp(-.44 * length(center - vec2(7.,4.))) + exp(-.47 * length(vec2(.55,1.)*(center - vec2(0., -5.))));
  vec3 face = light * (.99 * step(features, 0.) + .31 * glow);
  face += vec3(1., .43, .22) * (.9 * step(cheek,0.) + .07 * exp(-max(cheek,0.)));
  if (reveal > 0.) {
    vec2 at = .5 + px / vec2(27., -24.);
    vec3 glyph = vec3(0.);
    if (min(at.x, at.y) >= 0. && max(at.x, at.y) < 1.) {
      glyph = texture(icon, at).rgb;
    }
    float scan = reveal * 2. - 1. + uv.y;
    face = mix(face, glyph + .09 * light * exp(-3. * r), smoothstep(-.08, .08, scan));
    face += .13 * light * exp(-48. * abs(scan));
  }
  face *= .91 + .09 * sin(9.42 * px.y);
  vec3 base = vec3(.064, .118, .128) + vec3(.012,.045,.032) * (1. - r);
  // A dim reflection across the top of the tube and a hairline of light on the rim.
  float reflection = .09 * smoothstep(.76, .94, uv.y + .19 * uv.x * uv.x);
  reflection += .10 * smoothstep(.76,.94,-uv.x) * smoothstep(-.5,.86,uv.y);
  reflection += .048 * smoothstep(.0,.16,uv.y - .48 * uv.x + uv.x * uv.x * .17 - .42);
  vec3 col = base + reflection + face * power;
  return vec4(col, 1.);
}

void main() {
  if (part == 0) {
    color = texture(plastic, tex);
  } else if (part == 1) {
    color = display(tex * 2. - 1.);
  } else {
    float a = clamp((.99 - texture(shadow, tex).r) * .99, 0., .82);
    a *= 1. - smoothstep(.72, .99, max(abs(clip.x), abs(clip.y)));
    color = vec4(vec3(.066, .044, .028) * a, a);
  }
}`;
