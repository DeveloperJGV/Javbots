import { LUCES_BANDAS, LUCES_MAX, LUZ_PAREJA, SOMBRA_PASOS, TIRAS_MAX } from '../constants.js';
import type { EscenaLuces } from './fuentes.js';
import type { PlanoLuces } from './plano.js';

/**
 * La luz del HQ (y de la azotea) en la tarjeta de video: un lienzo WebGL2 fuera de pantalla donde cada texel es un pixel de sprite.
 * Arriba sale lo que multiplica a la escena (la luz que llega) y abajo lo que se le suma (el resplandor), los dos en
 * bandas con tramado para que siga siendo pixel art. Sin librerías.
 */

const VERTICES = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENTOS = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uPlano;
uniform vec2 uMide;
uniform float uOrigenY;
uniform int uNLuces;
uniform vec4 uLuz[${LUCES_MAX}];
uniform vec4 uColor[${LUCES_MAX}];
uniform int uNTiras;
uniform vec4 uTira[${TIRAS_MAX}];
uniform vec4 uTiraColor[${TIRAS_MAX}];
uniform vec4 uTubo;
uniform vec3 uTuboColor;
uniform vec3 uOndaColor;
uniform vec3 uFaroColor;
uniform float uFaroHaz;
// La luz pareja de cada superficie: roca, piso, cara, alto, fuera
uniform vec3 uPareja[5];
out vec4 sale;

vec4 plano(vec2 w) { return texture(uPlano, vec2(w.x, w.y - uOrigenY) / uMide); }

float bayer(ivec2 q) {
  int x = q.x & 3, y = q.y & 3;
  int a = x ^ y;
  return (float(((a & 1) << 3) | ((y & 1) << 2) | ((a & 2)) | ((y & 2) >> 1)) + 0.5) / 16.0;
}

// Cuánta luz pasa entre el piso en P y la luz en L: los muros la cortan
float pasa(vec2 P, vec2 L, float ruido) {
  for (int i = 0; i < ${SOMBRA_PASOS}; i++) {
    float f = (float(i) + ruido) / float(${SOMBRA_PASOS});
    if (plano(mix(P, L, f)).b > 0.5) return 0.0;
  }
  return 1.0;
}

vec3 bandas(vec3 c, float d) {
  float m = max(c.r, max(c.g, c.b));
  if (m <= 0.0) return c;
  float q = floor(m * ${LUCES_BANDAS.toFixed(1)} + d) / ${LUCES_BANDAS.toFixed(1)};
  return c * (q / m);
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int alto = int(uMide.y);
  // La mitad de arriba del lienzo es la luz; la de abajo, el resplandor
  bool suma = px.y < alto;
  float fila = float(suma ? alto - 1 - px.y : 2 * alto - 1 - px.y);
  vec2 W = vec2(float(px.x) + 0.5, fila + 0.5 + uOrigenY);
  vec4 g = plano(W);
  int s = int(g.r * 255.0 + 0.5);
  float h = g.g * 255.0;
  float d = bayer(ivec2(px.x, int(fila)));
  if (s == 5 || (s == 0 && W.y < 0.0)) { sale = vec4(0.0); return; }

  vec3 luz = uPareja[s];
  vec3 brillo = vec3(0.0);
  // El pie del pixel en el piso: una cara de muro se alumbra desde enfrente
  vec2 P = vec2(W.x, s >= 2 ? W.y + h + 1.0 : W.y);
  float recibe = s == 1 ? 1.0 : s == 2 ? 0.95 : s == 3 ? 0.4 : 0.08;

  for (int i = 0; i < uNLuces; i++) {
    vec4 l = uLuz[i];
    vec2 v = l.xy - (s == 3 ? W : P);
    float dz = s >= 2 ? l.z - h : l.z * 0.35;
    float r = sqrt(dot(v, v) + dz * dz) / l.w;
    if (r >= 1.0) continue;
    float c = 1.0 - r;
    c = c * c * (1.0 + r);
    if (s == 2) c *= smoothstep(-14.0, 22.0, v.y);
    if (uColor[i].a > 0.5 && (s == 1 || s == 2)) c *= pasa(P, l.xy, d);
    luz += uColor[i].rgb * c * recibe;
    brillo += uColor[i].rgb * c * recibe * (s == 2 ? 0.3 : 0.2);
  }
  for (int i = 0; i < uNTiras; i++) {
    vec4 t = uTira[i];
    vec2 b = t.zw - t.xy;
    vec2 q = W - t.xy;
    float f = clamp(dot(q, b) / max(dot(b, b), 1.0), 0.0, 1.0);
    float r = length(q - b * f) / uTiraColor[i].a;
    if (r >= 1.0) continue;
    float c = (1.0 - r) * (1.0 - r);
    luz += uTiraColor[i].rgb * c * (s == 3 ? 0.6 : s == 0 || s == 4 ? 0.3 : 1.1);
    brillo += uTiraColor[i].rgb * c * c * (s == 3 ? 0.18 : s == 0 || s == 4 ? 0.1 : 0.36);
  }

  // El tubo: su columna de luz en el aire y la onda que corre por el piso
  vec2 T = W - uTubo.xy;
  float lado = abs(T.x) / 34.0;
  float sube = smoothstep(14.0, -6.0, T.y) * smoothstep(-92.0, -50.0, T.y);
  if (lado < 1.0 && s != 0 && s != 4) brillo += uTuboColor * (1.0 - lado) * (1.0 - lado) * sube * 0.3;
  if (s == 1) {
    float e = length(vec2(T.x, T.y * 1.6));
    float cresta = uTubo.z * 120.0;
    float o = max(0.0, 1.0 - abs(e - cresta) / 7.0) * (1.0 - uTubo.z) * smoothstep(20.0, 34.0, e);
    if (o > 0.0) brillo += uOndaColor * o * pasa(P, uTubo.xy, d);
  }
  // La luz de aviso: dos haces que dan la vuelta desde el tubo, sobre piso y muros del Puente
  if (s != 0 && s != 4 && uFaroColor.r > 0.01) {
    vec2 q = P - uTubo.xy;
    float e = length(q);
    float an = cos(atan(q.y * 1.3, q.x) - uTubo.w);
    float haz = pow(abs(an), uFaroHaz) * smoothstep(150.0, 30.0, e) * smoothstep(10.0, 26.0, e);
    // El tubo tiene su propia luz: el aviso pasa por detrás
    if (abs(T.x) < 14.0 && T.y < 4.0 && T.y > -62.0) haz = 0.0;
    if (haz > 0.01) {
      if (s != 3) haz *= pasa(P, uTubo.xy, d);
      haz *= recibe;
      // Quita azul antes de poner su color: si no, el rojo se vería rosa
      luz = mix(luz, uFaroColor * 1.3, haz * 0.8 * max(uFaroColor.r, 0.0));
      brillo = mix(brillo, uFaroColor * 0.42, haz * max(uFaroColor.r, 0.0));
    }
  }

  if (suma) {
    brillo += max(luz - 1.0, 0.0) * 0.1;
    sale = vec4(min(bandas(brillo, d), 1.0), 1.0);
  } else {
    sale = vec4(min(bandas(luz, d), 1.0), 1.0);
  }
}`;

/** La luz pareja de cada superficie: lo que multiplica a lo dibujado antes de sumar las luces. */
export type LuzPareja = Record<keyof typeof LUZ_PAREJA, readonly [number, number, number]>;

export interface LuzGpu {
  /** El lienzo: `ancho` x dos veces `alto` (arriba la luz, abajo el resplandor). Null si se perdió el contexto. */
  dibujar(plano: PlanoLuces, e: EscenaLuces, base?: LuzPareja): HTMLCanvasElement | null;
}

/** Prepara el shader; null si el navegador no tiene WebGL2 (o no lo compila). */
export function crearLuzGpu(): LuzGpu | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;

  let prog: WebGLProgram | null = null;
  let lugares = new Map<string, WebGLUniformLocation | null>();
  let planoDe: PlanoLuces | null = null;
  const u = (n: string) => {
    if (!lugares.has(n)) lugares.set(n, gl.getUniformLocation(prog!, n));
    return lugares.get(n)!;
  };
  const preparar = (): boolean => {
    const p = gl.createProgram();
    for (const [tipo, texto] of [
      [gl.VERTEX_SHADER, VERTICES],
      [gl.FRAGMENT_SHADER, FRAGMENTOS],
    ] as const) {
      const sh = gl.createShader(tipo);
      if (!sh) return false;
      gl.shaderSource(sh, texto);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        if (!gl.isContextLost()) console.warn('[Webview] luces:', gl.getShaderInfoLog(sh));
        return false;
      }
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
    for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE);
    prog = p;
    lugares = new Map();
    planoDe = null;
    return true;
  };
  if (!preparar()) return null;
  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    prog = null;
  });
  canvas.addEventListener('webglcontextrestored', () => void preparar());

  const luz = new Float32Array(LUCES_MAX * 4);
  const color = new Float32Array(LUCES_MAX * 4);
  const tira = new Float32Array(TIRAS_MAX * 4);
  const tiraColor = new Float32Array(TIRAS_MAX * 4);
  const pareja = new Float32Array(5 * 3);
  return {
    dibujar(plano, e, base = LUZ_PAREJA) {
      if (!prog || gl.isContextLost()) return null;
      if (planoDe !== plano) {
        canvas.width = plano.ancho;
        canvas.height = plano.alto * 2;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          plano.ancho,
          plano.alto,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          plano.datos,
        );
        gl.uniform2f(u('uMide'), plano.ancho, plano.alto);
        gl.uniform1f(u('uOrigenY'), plano.origenY);
        planoDe = plano;
      }
      const nl = Math.min(LUCES_MAX, e.luces.length);
      for (let i = 0; i < nl; i++) {
        const l = e.luces[i];
        luz.set([l.x, l.y, l.z, l.radio], i * 4);
        color.set([...l.color, l.sombra ? 1 : 0], i * 4);
      }
      const nt = Math.min(TIRAS_MAX, e.tiras.length);
      for (let i = 0; i < nt; i++) {
        const t = e.tiras[i];
        tira.set([t.x0, t.y0, t.x1, t.y1], i * 4);
        tiraColor.set([...t.color, t.radio], i * 4);
      }
      gl.uniform1i(u('uNLuces'), nl);
      gl.uniform4fv(u('uLuz'), luz);
      gl.uniform4fv(u('uColor'), color);
      gl.uniform1i(u('uNTiras'), nt);
      gl.uniform4fv(u('uTira'), tira);
      gl.uniform4fv(u('uTiraColor'), tiraColor);
      gl.uniform4f(u('uTubo'), e.tubo.x, e.tubo.y, e.tubo.onda, e.faro.angulo);
      gl.uniform3f(u('uTuboColor'), ...e.tubo.color);
      gl.uniform3f(u('uOndaColor'), ...e.tubo.ondaColor);
      gl.uniform3f(u('uFaroColor'), ...e.faro.color);
      gl.uniform1f(u('uFaroHaz'), e.faro.haz);
      pareja.set([...base.roca, ...base.piso, ...base.cara, ...base.alto, ...base.fuera]);
      gl.uniform3fv(u('uPareja'), pareja);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  };
}
