// GLSL for the fresco hero. Written in GLSL ES 1.0 style; three.js compiles it as GLSL 3 on WebGL2.

const NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0)), c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s / 0.9375; }
`;

const SPARK_COL = `const vec3 SPARK = vec3(1.0, 0.80, 0.55);`;

/* ---------------- figures: displaced, relit painted planes ---------------- */
export const figVert = /* glsl */ `
uniform sampler2D uGeo;
uniform float uDisp;
uniform float uZ0;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vView;
void main(){
  vUv = uv;
  vec3 p = position;
  float d = texture2D(uGeo, uv).b;
  p.z += d * uDisp + uZ0;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vWorld = w.xyz;
  vView = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const figFrag = (steps) => /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform sampler2D uGeo;
uniform vec3 uKeyDir;
uniform float uRelight;
uniform vec3 uSpark;
uniform float uSparkI;
uniform float uSweepR;
uniform float uSweepI;
uniform float uReveal;
uniform float uDark;
uniform float uSeed;
uniform mat3 uRot;
uniform vec2 uPlane;
uniform vec2 uCenter;
uniform float uDisp;
uniform sampler2D uDot;
uniform sampler2D uNeb;
uniform float uNebOn;
uniform vec2 uCells;
uniform float uMorph;
uniform float uTime;
uniform vec3 uHourFig;
uniform float uFade;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vView;
${NOISE}
${SPARK_COL}
void main(){
  vec4 c = texture2D(uMap, vUv); // premultiplied
  // painterly emergence from the plaster
  float front = 0.0;
  if (uReveal < 0.999){
    // paint arrives from the fingertip outward, with a fine broken edge
    vec2 loc = (vUv - 0.5) * uPlane + uCenter;
    float d = length(loc) / length(uPlane);
    float n = fbm(vUv * uPlane * 9.0 + uSeed) * 0.6 + vnoise(vUv * uPlane * 46.0) * 0.4;
    float thr = uReveal * 1.45 - d - (n - 0.5) * 0.16;
    float m = smoothstep(0.0, 0.05, thr);
    front = (1.0 - smoothstep(0.0, 0.05, abs(thr - 0.02))) * (1.0 - smoothstep(0.8, 1.0, uReveal));
    c *= m;
  }
  // ---- painting -> dots: a front radiates from the fingertips
  float mo = 0.0, mfront = 0.0;
  vec4 dots = vec4(0.0);
  if (uMorph > 0.001){
    vec2 loc2 = (vUv - 0.5) * uPlane + uCenter;
    float d2 = length(loc2) / length(uPlane);
    float n2 = fbm(vUv * uPlane * 7.0 + uSeed * 1.7) * 0.7 + vnoise(vUv * uPlane * 38.0) * 0.3;
    float thr2 = uMorph * 1.6 - d2 - (n2 - 0.5) * 0.22;
    mo = smoothstep(0.0, 0.035, thr2);
    mfront = (1.0 - smoothstep(0.0, 0.04, abs(thr2 - 0.015))) * (1.0 - smoothstep(0.85, 1.0, uMorph));
    vec2 gc = vUv * uCells;
    vec2 cid = floor(gc);
    vec4 tg = texture2D(uDot, (cid + 0.5) / uCells);
    vec2 lc = fract(gc) - 0.5;
    float v = tg.a;
    vec3 trgb = tg.rgb;
    if (uNebOn > 0.5){
      // the faint cloak drifts like a nebula: slow flowing light, a red tint where it gathers
      vec4 nm = texture2D(uNeb, (cid + 0.5) / uCells);
      float gm = nm.r;
      if (nm.g > 0.5){
        // the red aura flows: warped noise streaming back off the body
        vec2 hp = cid * vec2(0.07, 0.09);
        vec2 hw = vec2(fbm(hp * 0.8 + vec2(-uTime * 0.05, 3.3)), fbm(hp * 0.8 + vec2(8.1, uTime * 0.04)));
        float hf = fbm(hp + hw * 2.2 - vec2(uTime * 0.11, -uTime * 0.035));
        float hb = smoothstep(0.28, 0.74, hf);
        v = v * (0.3 + 1.35 * hb);
        trgb = trgb * (0.5 + 0.8 * hb);
        lc -= 0.12 * vec2(sin(uTime * 0.8 + cid.y * 0.21), cos(uTime * 0.7 + cid.x * 0.19)) * hb;
      }
      if (gm > 0.5){
        vec2 fp = cid * 0.065;
        vec2 wv = vec2(fbm(fp + vec2(uTime * 0.045, 1.7)), fbm(fp + vec2(5.2, -uTime * 0.035)));
        float nf = fbm(fp * 1.3 + wv * 1.8 + vec2(-uTime * 0.07, uTime * 0.03));
        float b = smoothstep(0.3, 0.7, nf);
        v = clamp(v * (0.8 + 6.0 * b) + 0.1 * b, 0.0, 0.5);
        trgb = mix(trgb * (0.7 + 0.7 * b), vec3(1.0, 0.3, 0.22), 0.45 * b);
        lc -= 0.16 * vec2(sin(uTime * 0.6 + cid.y * 0.37), cos(uTime * 0.5 + cid.x * 0.31));
      }
    }
    float tw = 0.92 + 0.08 * sin(uTime * 2.3 + dot(cid, vec2(1.7, 2.9)));
    float r = (0.06 + 0.43 * pow(v, 1.5)) * mix(1.0, tw, step(0.01, v));
    float aa = max(fwidth(gc.x), fwidth(gc.y)) * 0.9;
    float da = (1.0 - smoothstep(r - aa, r + aa, length(lc))) * step(0.01, v);
    dots = vec4(trgb * da, da);
  }
  if (c.a < 0.004 && dots.a < 0.004 && mfront < 0.01) discard;
  vec3 alb = c.rgb / max(c.a, 1e-4);

  vec4 g = texture2D(uGeo, vUv);
  vec3 nl = vec3(g.rg * 2.0 - 1.0, 0.0);
  nl.z = sqrt(max(0.02, 1.0 - dot(nl.xy, nl.xy)));
  vec3 N = normalize(uRot * nl);
  vec3 V = normalize(vView);

  // key light: gentle relight around the painted shading
  float ndl = dot(N, uKeyDir);
  float key = mix(1.0, 0.74 + 0.46 * max(ndl, 0.0) + 0.06 * ndl, uRelight);

  // soft self-shadow by marching the height field toward the key light
  vec3 Ll = normalize(transpose(uRot) * uKeyDir);
  float h0 = g.b * uDisp;
  float sh = 1.0;
  for (int i = 1; i <= ${steps}; i++){
    float s = float(i) * (0.16 / float(${steps}));
    vec2 uv2 = vUv + Ll.xy * s / uPlane;
    float h = texture2D(uGeo, uv2).b * uDisp;
    float rayH = h0 + Ll.z * s;
    sh = min(sh, clamp(7.0 * (rayH - h) / s + 1.0, 0.0, 1.0));
  }
  float shadow = mix(0.62, 1.0, sh);
  float ao = mix(1.0, g.a, 0.8);

  // the spark is a light source between the fingertips
  vec3 Ls = uSpark - vWorld; float dist = length(Ls); Ls /= max(dist, 1e-4);
  float ndls = max(dot(N, Ls), 0.0);
  float att = 1.0 / (1.0 + pow(dist / 0.3, 2.0));
  vec3 sparkL = SPARK * uSparkI * att * (0.15 + 0.85 * ndls);
  float ring = exp(-pow((dist - uSweepR) / 0.13, 2.0)) * uSweepI;
  vec3 sweepL = SPARK * ring * (0.3 + 0.7 * ndls) * 0.8;
  float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.2);

  vec3 col = alb * key * shadow * ao;
  col *= uHourFig;
  col *= mix(1.0, 0.66, uDark);
  col += alb * (sparkL + sweepL);
  col += SPARK * rim * (0.03 + 0.05 * uDark + 0.3 * uSparkI * att);
  col += SPARK * front * 0.35;
  vec4 paint = vec4(col * c.a, c.a);
  vec4 edge = vec4(vec3(1.0, 0.42, 0.25) * mfront * 0.9 * max(c.a, 0.25), mfront * 0.6 * max(c.a, 0.25));
  vec4 dotsL = vec4(dots.rgb * 1.15, dots.a);
  gl_FragColor = (paint * (1.0 - mo) + dotsL * mo + edge) * uFade;
}`;

/* ---------------- wall: plaster, drop shadows, spark light, dot-field bloom ---------------- */
export const wallVert = /* glsl */ `
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const wallFrag = (taps) => /* glsl */ `
precision highp float;
uniform sampler2D uWall;
uniform vec4 uWallRect;
uniform sampler2D uMapA;
uniform sampler2D uMapG;
uniform mat4 uInvA;
uniform mat4 uInvG;
uniform vec4 uRectA;
uniform vec4 uRectG;
uniform float uZA;
uniform float uZG;
uniform float uRevA;
uniform float uRevG;
uniform vec3 uShadowDir;
uniform float uShadow;
uniform float uAmb;
uniform vec3 uSpark;
uniform float uSparkI;
uniform float uSweepR;
uniform float uSweepI;
uniform float uWipe;
uniform float uTime;
uniform float uDpr;
uniform float uReveal;
uniform vec2 uRes;
uniform vec2 uSparkPx;
uniform vec3 uCursor;
uniform float uCursorI;
uniform vec3 uHourTint;
uniform vec3 uHourGlow;
uniform vec2 uHourUV;
uniform float uCandle;
varying vec3 vWorld;
${NOISE}
${SPARK_COL}

float tapA(sampler2D m, vec2 uv, float lod){
  vec2 inb = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return textureLod(m, uv, lod).a * inb.x * inb.y;
}
float shadowOf(sampler2D map, mat4 inv, vec4 rect, float zp, vec3 L, float b0, float bk){
  vec3 o = (inv * vec4(vWorld, 1.0)).xyz;
  vec3 d = mat3(inv) * L;
  if (d.z <= 0.02) return 0.0;
  float t = (zp - o.z) / d.z;
  if (t <= 0.0) return 0.0;
  vec2 p = o.xy + d.xy * t;
  vec2 uv = (p - rect.xy) / rect.zw + 0.5;
  float blur = b0 + t * bk;                 // penumbra grows with distance from the wall
  vec2 r = vec2(blur) / rect.zw;
  float lod = clamp(log2(blur * 900.0), 0.0, 7.0);
  float a = tapA(map, uv, lod) * 0.4;
  for (int i = 0; i < ${taps}; i++){
    float ang = float(i) * 6.2831853 / float(${taps}) + 0.4;
    a += tapA(map, uv + vec2(cos(ang), sin(ang)) * r * 0.55, lod) * (0.6 / float(${taps}));
  }
  return a;
}

vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }

uniform float uDotK;
vec3 dotField(vec2 px, float t){
  float cell = 16.0;
  vec2 gcell = floor(px / cell);
  float breathe = 0.5 + 0.5 * sin(t * 6.2831853 / 6.0);
  float aa = 0.75 / uDpr;
  vec3 col = lin(vec3(0.0627));
  for (int j = -1; j <= 1; j++){
    for (int i = -1; i <= 1; i++){
      vec2 c = gcell + vec2(float(i), float(j));
      vec2 center = (c + 0.5) * cell;
      vec2 q = center / 150.0;
      vec2 disp = vec2(vnoise(q + vec2(t * 0.05, 3.1)), vnoise(q * 1.3 + vec2(7.3, -t * 0.045))) - 0.5;
      disp *= 2.0 * 12.0 * (0.55 + 0.45 * breathe);
      float dd = length(px - center - disp);
      float a = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, dd);
      float h = hash12(c * 1.37 + 0.5);
      vec3 dc = lin(max(vec3(0.0627), (h < 0.35 ? vec3(0.18) : h < 0.65 ? vec3(0.263) : h < 0.88 ? vec3(0.298, 0.282, 0.282) : vec3(0.482, 0.478, 0.478)) * uDotK));
      col = mix(col, dc, a);
    }
  }
  return col;
}

void main(){
  vec2 px = gl_FragCoord.xy / uDpr;
  float inside = 0.0, e = 1.0, live = 0.0, rr = 0.0;
  vec3 accent = vec3(0.0);
  if (uWipe > 0.0005){
    float diag = length(uRes);
    rr = length(px - uSparkPx) / diag;
    rr += (fbm(px / 70.0 + uTime * 0.12) - 0.5) * 0.045 + (vnoise(px / 9.0) - 0.5) * 0.006;
    float R = uWipe * 1.15;
    e = rr - R;
    inside = 1.0 - smoothstep(-0.004, 0.0, e);
    live = smoothstep(0.0, 0.04, uWipe) * (1.0 - smoothstep(0.82, 1.0, uWipe));
    float ang = atan(px.y - uSparkPx.y, px.x - uSparkPx.x);
    accent = mix(lin(vec3(0.435, 0.278, 1.0)), lin(vec3(0.878, 0.212, 0.953)), 0.5 + 0.5 * sin(ang + uTime * 0.4));
  }

  vec3 col = vec3(0.0);
  if (inside < 0.999){
    vec2 wuv = (vWorld.xy - uWallRect.xy) / uWallRect.zw;
    vec4 wt = texture2D(uWall, wuv);
    vec3 base = wt.rgb * 0.84;   // keep white marble under the bloom threshold
    float vein = smoothstep(0.16, 0.34, wt.r - wt.b) * smoothstep(0.5, 0.62, wt.g);
    // plaster micro-relief from luminance, used by the raking spark light
    float lum = dot(base, vec3(0.3, 0.59, 0.11));
    vec3 Nw = normalize(vec3(-dFdx(lum) * 1.2, -dFdy(lum) * 1.2, 1.0));   // marble is polished: barely any relief
    vec2 hourW = uWallRect.xy + uHourUV * uWallRect.zw;           // where the window light falls
    vec2 pc = vec2(0.12, 0.12) + (hourW - (uWallRect.xy + vec2(0.5, 0.78) * uWallRect.zw)) * 0.55;
    float r = length((vWorld.xy - pc) * vec2(0.46, 0.74));
    float pool = mix(1.04, 0.42, smoothstep(0.2, 1.9, r));
    float sh = 0.0, amb = 0.0;
    if (uShadow > 0.001){
      vec3 Z = vec3(0.0, 0.0, 1.0);
      float sa = shadowOf(uMapA, uInvA, uRectA, uZA, uShadowDir, 0.006, 0.11) * uRevA;
      float sg = shadowOf(uMapG, uInvG, uRectG, uZG, uShadowDir, 0.006, 0.11) * uRevG;
      sh = 1.0 - (1.0 - sa) * (1.0 - sg);
      float aa = shadowOf(uMapA, uInvA, uRectA, uZA, Z, 0.05, 0.35) * uRevA;
      float ag = shadowOf(uMapG, uInvG, uRectG, uZG, Z, 0.05, 0.35) * uRevG;
      amb = 1.0 - (1.0 - aa) * (1.0 - ag);
    }
    col = base * pool * (1.0 - uShadow * sh) * (1.0 - uAmb * amb);
    // the hour of the wall: daylight colour, a soft window glow, a candle at night
    {
      col *= uHourTint;
      vec2 dg = (vWorld.xy - hourW) / uWallRect.zw;
      col += base * uHourGlow * exp(-dot(dg * vec2(1.6, 1.25), dg * vec2(1.6, 1.25)) * 2.2) * (1.0 - uShadow * sh);
      if (uCandle > 0.001){
        vec2 cp = uWallRect.xy + vec2(0.5, -0.05) * uWallRect.zw;
        vec2 dcn = (vWorld.xy - cp) / uWallRect.zw;
        float fl = 0.86 + 0.1 * sin(uTime * 7.3) + 0.06 * sin(uTime * 13.1 + 1.7) + 0.05 * (vnoise(vec2(uTime * 3.0, 0.5)) - 0.5);
        col += base * lin(vec3(1.0, 0.62, 0.3)) * uCandle * fl * 0.8 * exp(-dot(dcn * vec2(1.7, 1.25), dcn * vec2(1.7, 1.25)) * 6.5) * (1.0 - 0.6 * uShadow * sh);
      }
    }
    // glimmering gold: slow travelling sheen + cursor highlight + sparkles, only on veins
    {
      float lit = (1.0 - uShadow * sh);
      float band = dot(vWorld.xy, normalize(vec2(0.8, 0.45))) - (mod(uTime * 0.22, 7.0) - 3.5);
      float sheen = exp(-band * band / 0.05);
      float dcur = length(uCursor.xy - vWorld.xy);
      float hot = uCursorI * exp(-dcur * dcur / 0.25);
      vec2 g = floor(px / 3.0);
      float h = hash12(g + 17.0);
      float tw = pow(max(0.0, sin(uTime * (1.5 + 3.0 * h) + h * 40.0)), 18.0) * step(0.86, h)
        * (1.0 - smoothstep(0.22, 0.5, length(fract(px / 3.0) - 0.5)));   // round glints, not square pixels
      vec3 goldHi = lin(vec3(1.0, 0.86, 0.52));
      col += goldHi * vein * lit * (0.18 * sheen + 0.45 * hot + 1.1 * tw * (0.3 + sheen + hot)) * uReveal;
    }
    vec3 Ls = uSpark - vWorld; float dist = length(Ls); Ls /= max(dist, 1e-4);
    float att = 1.0 / (1.0 + pow(dist / 0.16, 2.0));
    float rake = 0.45 + 0.9 * max(dot(Nw, Ls), 0.0);
    col += base * SPARK * uSparkI * att * rake * 0.2;
    float ring = exp(-pow((dist - uSweepR) / 0.16, 2.0)) * uSweepI;
    col += base * SPARK * ring * 0.16 * rake;
    vec3 Lc = uCursor + vec3(0.0, 0.0, 0.5) - vWorld; float dc = length(uCursor.xy - vWorld.xy); Lc = normalize(Lc);
    col += base * vec3(1.0, 0.93, 0.82) * uCursorI * 0.13 * exp(-dc * dc / 0.16) * (0.4 + 1.2 * max(dot(Nw, Lc), 0.0));
    col *= uReveal;
    // plaster scorches just ahead of the burning front
    float scorch = (1.0 - smoothstep(0.0, 0.05, e)) * step(0.0, e) * live;
    col *= 1.0 - scorch * 0.55;
  }

  // the old site's dot field blooms out of the spark
  if (inside > 0.001){
    vec3 field = dotField(px, uTime);
    float glow = exp(-rr * 9.0);
    field *= 1.0 + glow * 2.2 * (0.5 + uSparkI);
    field += SPARK * glow * 0.012 * (0.6 + uSparkI) + accent * 0.006 * exp(-rr * 4.0);
    col = mix(col, field, inside);
  }
  if (live > 0.0){
    // the edge burns: hot core, thin violet fringe outside it
    float core = exp(-pow(e / 0.0035, 2.0));
    float fringe = exp(-pow((e - 0.009) / 0.006, 2.0));
    col += (mix(SPARK, vec3(1.0, 0.5, 0.2), 0.35) * 1.6 * core + accent * 0.32 * fringe) * live;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------------- spark sprite ---------------- */
export const sparkVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export const sparkFrag = /* glsl */ `
precision highp float;
uniform float uI;
uniform float uFlick;
uniform float uTime;
varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float core = exp(-r * r * 1600.0) * 3.2;
  float inner = exp(-r * r * 220.0) * 0.7;
  float halo = 1.0 / (1.0 + pow(r * 20.0, 2.0)) * 0.55;
  float wide = exp(-r * r * 14.0) * 0.05;
  float streak = exp(-abs(p.y) * 260.0) * exp(-abs(p.x) * 6.5) * 0.9;
  float streak2 = exp(-abs(p.x) * 300.0) * exp(-abs(p.y) * 10.0) * 0.22;
  float ang = atan(p.y, p.x);
  float rays = pow(0.5 + 0.5 * sin(ang * 9.0 + uTime * 0.5), 10.0) * exp(-r * 9.0) * 0.5;
  vec3 col = vec3(1.0, 0.97, 0.92) * (core + inner)
           + vec3(1.0, 0.76, 0.45) * (halo + wide)
           + vec3(1.0, 0.86, 0.66) * (streak + streak2)
           + vec3(1.0, 0.8, 0.55) * rays;
  float edge = 1.0 - smoothstep(0.8, 1.0, r);
  gl_FragColor = vec4(col * uI * uFlick * edge, 1.0);
}`;

/* ---------------- particles: dust motes + embers ---------------- */
export const partVert = /* glsl */ `
attribute vec4 aData; // size, alpha, heat, unused
uniform float uScale;
varying float vA;
varying float vHeat;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, aData.x * uScale / -mv.z);
  vA = aData.y; vHeat = aData.z;
}`;

export const partFrag = /* glsl */ `
precision highp float;
varying float vA;
varying float vHeat;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float r = dot(p, p);
  if (r > 1.0) discard;
  float a = exp(-r * 3.5) * vA;
  vec3 col = mix(vec3(1.0, 0.58, 0.24), vec3(1.0, 0.95, 0.86), vHeat);
  gl_FragColor = vec4(col * a, 1.0);
}`;

/* ---------------- final pass (after OutputPass, sRGB) ---------------- */
export const finalShader = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: null },
    uTime: { value: 0 },
    uRip: { value: null },
    uFlash: { value: 0 },
    uGrain: { value: 0.05 },
    uVig: { value: 0.5 },
    uFade: { value: 1 },
  },
  vertexShader: /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uRip;
uniform float uFlash;
uniform float uGrain;
uniform float uVig;
uniform float uFade;
varying vec2 vUv;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  vec2 d = (vUv - uRip.xy) * asp;
  float r = length(d);
  float w = 0.07;
  float x = (r - uRip.z) / w;
  float k = exp(-x * x) * uRip.w;
  vec2 dir = r > 1e-4 ? d / r : vec2(0.0);
  vec2 off = dir * k * sin(x * 2.4) / asp;
  vec3 col;
  col.r = texture2D(tDiffuse, vUv + off * 1.25).r;
  col.g = texture2D(tDiffuse, vUv + off).g;
  col.b = texture2D(tDiffuse, vUv + off * 0.75).b;
  col += vec3(1.0, 0.93, 0.8) * k * 2.0;
  col = mix(col, vec3(1.0, 0.96, 0.88), clamp(uFlash * (0.3 + 0.7 * exp(-r * r * 6.0)), 0.0, 1.0));
  vec2 q = (vUv - 0.5) * vec2(asp.x * 0.62, 1.0);
  float v = 1.0 - smoothstep(0.35, 0.95, length(q));
  col *= mix(1.0, v, uVig);
  float g = hash12(vUv * uRes + fract(uTime * 0.731) * 517.0) - 0.5;
  col += g * uGrain * (0.6 + 0.4 * (1.0 - dot(col, vec3(0.333))));
  col *= uFade;
  gl_FragColor = vec4(col, 1.0);
}`,
};
