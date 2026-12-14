// ЖИВЫЕ ПОВЕРХНОСТИ И ВЕТЕР — один атлас каустик на всю игру и один ветер на весь мир (из Atlas × Lithium).
// Правило: ../../01-stil-i-grafika/ATLAS_LITHIUM_MIR.md §2. Без DOM: JS-двойники шейдеров + сами шейдеры строкой.

// makeCausticAtlas: один раз при загрузке строит бесшовную текстуру Вороного (два независимых поля в каналах R и G).
// Вода, лава, светящиеся жилы, блики, пена — всё читает её же: 128×128×4 = 64 КБ на всю игру, без кадров анимации.
export function makeCausticAtlas(size = 128, cells = 7, seed = 31971) {
  if (!Number.isInteger(size) || size < 8 || size > 512 || !Number.isInteger(cells) || cells < 2 || cells > 32) throw new RangeError('atlas size/cells');
  let s = seed >>> 0; const rand = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const fields = Array.from({ length: 2 }, () => Array.from({ length: cells * cells }, () => [.12 + .76 * rand(), .12 + .76 * rand()]));
  const data = new Uint8Array(size * size * 4), wrap = x => ((x % cells) + cells) % cells;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) * cells / size, v = (y + .5) * cells / size, ix = Math.floor(u), iy = Math.floor(v), k = 4 * (y * size + x);
    for (let f = 0; f < 2; f++) { let a = 1e9, b = 1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const p = fields[f][wrap(iy + j) * cells + wrap(ix + i)], dx = ix + i + p[0] - u, dy = iy + j + p[1] - v, d = dx * dx + dy * dy;
      if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const edge = Math.sqrt(b) - Math.sqrt(a), z = Math.min(1, edge / .19); data[k + f] = Math.round(255 * (1 - z * z * (3 - 2 * z))); }
    data[k + 2] = 0; data[k + 3] = 255;
  }
  return { data, size };
}

// Шейдерная часть (GLSL ES 3.00): каустики на дне, пена у берега, круги от капель, свечение, блики — из одного атласа.
export const LIVING_SURFACES_GLSL = `
uniform sampler2D uCausticAtlas;
float lsCaustic(vec2 p,float t,vec2 flow,float scale){vec2 q=p*scale;vec2 wob=.035*vec2(sin(q.y*6.2+t*.8),cos(q.x*5.7-t*.65));
 float a=texture(uCausticAtlas,q+wob-t*(flow*scale+vec2(.022,.014))).r;float b=texture(uCausticAtlas,mat2(.8,.6,-.6,.8)*(q*1.12-wob-t*flow*scale)+t*vec2(.017,-.024)).g;return min(a,b)*.76+max(a,b)*.24;}
float lsBottomLight(vec2 p,float t,vec2 flow,float scale,float depth,float visibility){return lsCaustic(p,t,flow,scale)*exp(-max(0.,depth)*.65)*clamp(visibility,0.,1.);}
float lsShoreFoam(float shoreDistance,vec2 p,float t,vec2 flow,float scale){float d=shoreDistance-.11*sin(t*1.7+p.y*.6);float band=exp(-abs(d)*5.5)*smoothstep(-.25,.02,shoreDistance);return band*(.22+.78*smoothstep(.12,.55,lsCaustic(p,t,flow,scale)));}
float lsRipple(vec2 p,vec2 center,float age,float speed,float strength){if(age<0.||age>6.)return 0.;float r=length(p-center),d=r-age*speed;return strength*exp(-age*.65)*exp(-d*d*18.)*cos(d*19.);}
float lsEmission(vec2 p,float t,vec2 flow,float scale){return pow(lsCaustic(p,t,flow,scale),2.);}
float lsGlint(vec2 p,float t,vec2 flow,float scale){return smoothstep(.48,.72,lsCaustic(p,t,flow,scale))*(.75+.25*sin(t*2.+p.x*2.));}`;

// Круг от капли (JS-двойник lsRipple): для физики поплавков и звука — то же число, что видит игрок.
export function ripple(px, pz, cx, cz, age, speed, strength) {
  if (age < 0 || age > 6) return 0; const r = Math.hypot(px - cx, pz - cz), d = r - age * speed;
  return strength * Math.exp(-age * .65) * Math.exp(-d * d * 18) * Math.cos(d * 19);
}

// Один ветер на весь мир (raWind/raBend). JS-двойник — для логики (пыльца, листья, звук); GLSL — для травы и деревьев.
const fract = x => x - Math.floor(x);
export function raHash(x, y) { let q0 = fract(x * .1031), q1 = fract(y * .1031), q2 = fract(x * .1031); const d = q0 * (q1 + 33.33) + q1 * (q2 + 33.33) + q2 * (q0 + 33.33); q0 += d; q1 += d; q2 += d; return fract((q0 + q1) * q2); }
export function raNoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = raHash(ix, iy), b = raHash(ix + 1, iy), c = raHash(ix, iy + 1), d = raHash(ix + 1, iy + 1); return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy; }
// Ветер в точке: смещение по xz (единичная амплитуда) и порыв g (0…1) для света материала.
export function raWind(x, z, t, dir = [1, .38], scale = .23, speed = .65) {
  const l = Math.hypot(dir[0], dir[1]) || 1e-4, dx = dir[0] / l, dz = dir[1] / l, px = x * scale - dx * t * speed, pz = z * scale - dz * t * speed;
  const n = .5 * (raNoise(px, pz) + raNoise(px * 2 + 17.3, pz * 2 + 9.1)); let g = Math.min(1, Math.max(0, (n - .15) / .8)); g = g * g * (3 - 2 * g); g *= g;
  return [dx * n * g, dz * n * g, g];
}
// Изгиб с закреплённым корнем: h — высота точки (0 у корня, 1 у верхушки); корень никогда не двигается.
export function raBend(p, wind, h, amplitude, stiffness) { h = Math.min(1, Math.max(0, h)); const k = amplitude * h * h / Math.max(stiffness, .1); return [p[0] + wind[0] * k, p[1], p[2] + wind[1] * k]; }

export const WIND_GLSL = `
float raHash(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float raNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(raHash(i),raHash(i+vec2(1,0)),f.x),mix(raHash(i+vec2(0,1)),raHash(i+vec2(1,1)),f.x),f.y);}
vec3 raWind(vec2 worldXZ,float seconds,vec2 direction,float scale,float speed){vec2 dir=direction/max(length(direction),0.0001);vec2 p=worldXZ*max(scale,0.0001)-dir*seconds*speed;float n=0.5*(raNoise(p)+raNoise(p*2.0+vec2(17.3,9.1)));float g=smoothstep(0.15,0.95,n);g*=g;return vec3(dir*n*g,g);}
vec3 raBend(vec3 p,vec3 wind,float h,float amplitude,float stiffness){h=clamp(h,0.0,1.0);vec2 d=wind.xy*amplitude*h*h/max(stiffness,0.1);return p+vec3(d.x,0.0,d.y);}`;
