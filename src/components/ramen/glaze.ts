// The vertex colours, AO and ceramic artwork are authored in display space. Shade the little
// diorama in that same palette, with moving softbox reflections on the glaze, broth and yolk.
export const vertex = /* glsl */ `
  attribute vec4 paint;
  attribute vec4 surface;
  attribute float flex;
  uniform vec3 pull;
  varying vec4 vPaint;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying float kind;
  void main() {
    vPos = (position + pull * flex) / 4096.;
    kind = surface.w;
    vPaint = paint;
    vNormal = normalMatrix * (surface.xyz / 127.);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos,1.);
  }
`;

export const fragment = /* glsl */ `
  varying vec4 vPaint;
  varying vec3 vNormal;
  varying vec3 vPos;
  varying float kind;
  uniform sampler2D china;
  uniform float open;

  float hash(vec2 p) {
    vec3 v = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    v += dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main() {
    int id = int(kind+.5);
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n *= -1.;
    vec3 pigment = vPaint.rgb;
    float ao = vPaint.a;
    float gloss = .23;
    float grain = 0.;
    vec2 p = vPos.xz + vPos.y * vec2(.47,.87);
    if (id == 1) {
      // The pattern only wraps the outside of the vessel. Leave the inner lip unpainted.
      float longitude = atan(vPos.x,vPos.z)/6.2831853 + .5;
      vec2 uv = vec2(longitude,vPos.y/1.4);
      vec2 dx = dFdx(uv), dy = dFdy(uv);
      dx.x -= round(dx.x);
      dy.x -= round(dy.x);
      if (length(vPos.xz) > 1.68 || vPos.y < 1.11) pigment = textureGrad(china, uv, dx, dy).rgb;
      gloss = .53;
      grain = .018;
    } else if (id == 2 || id == 5) {
      float flow = noise(p*4.5) * .55 + noise(p*13.)*.45;
      n.x += (noise(p*3.)-.5)*.16;
      n.y += (flow-.5)*.17;
      n = normalize(n);
      pigment *= .88 + flow * .26;
      if (id == 2) {
        ao = mix(ao, .96, open * (1.-smoothstep(1.38,1.6,length(vPos.xz))));
        pigment *= mix(1.,.66,smoothstep(1.47,1.64,length(vPos.xz)));
      }
      gloss = .84;
    } else if (id == 3 || id == 7) {
      gloss = .45;
    } else if (id == 4) {
      grain = .22;
      gloss = .38;
    } else if (id == 6) {
      float sear = noise(p*18.)*.6 + noise(p*64.)*.4;
      pigment *= mix(.7, 1.12, smoothstep(.14,.69,sear));
      grain = .09;
      gloss = .15;
    }

    vec3 key = normalize(vec3(-.67,.79,.68));
    vec3 rim = normalize(vec3(.87,.47,-.47));
    float diffuse = max(0.,dot(n,key)*.5+.5);
    vec3 lighting = vec3(.4,.374,.37) + vec3(.635,.635,.625)*diffuse
                  + vec3(.35,.33,.31)*max(0.,dot(n,rim));
    float fresnel = pow(1.-max(n.z,0.), 4.);
    vec3 r = reflect(vec3(0.,0.,-1.), n);
    float gleam = .22 * pow(max(0., dot(r,key)), 7.)
                + .82 * pow(max(0., dot(r,key)), 78.)
                + .6 * pow(max(0., dot(r,rim)), 15.);
    float window = (1.-smoothstep(.03,.16,abs(r.x+.76))) *
                   (1.-smoothstep(.19,.51,abs(r.y-.27))) * smoothstep(-.1,.3,r.z);
    vec3 color = pigment * lighting * (1. + grain*(hash(floor(p*230.))-.5));
    color += gloss*(gleam + window*.68 + fresnel*.38);
    color *= mix(vec3(.46,.34,.23),vec3(1.), pow(ao,1.1));
    gl_FragColor = vec4(color,1.);
  }
`;
