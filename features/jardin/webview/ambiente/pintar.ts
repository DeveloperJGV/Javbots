import {
  type Ambient,
  ambientFor,
  hexToRgb,
  type Rgb,
} from '../../../../webview-ui/src/office/effects/dayNight.js';
import {
  areParticlesEnabled,
  areShadowsEnabled,
  getDayNightMode,
} from '../../../../webview-ui/src/office/effects/effectsSettings.js';
import { LeisureActivity } from '../../../../webview-ui/src/office/leisure/leisure.js';
import { getCachedSprite } from '../../../../webview-ui/src/office/sprites/spriteCache.js';
import {
  type FurnitureInstance,
  TILE_SIZE,
  type TileType,
} from '../../../../webview-ui/src/office/types.js';
import { registrosDelMes } from '../../../humo/webview/humoStore.js';
import { LUCES } from '../../../mando/webview/constants.js';
import { type Animo, AnimoLuces, faseCompas } from '../../../mando/webview/luces/animo.js';
import { mezcla } from '../../../mando/webview/luces/fuentes.js';
import { pintarPiso } from '../../../mando/webview/luces/pintar.js';
import { type PlanoLuces, planoLuces, Superficie } from '../../../mando/webview/luces/plano.js';
import { musicStore } from '../../../musica/webview/musicStore.js';
import { hasRoofSky, skyRowsOf } from '../cielo.js';
import {
  AZ_CHISPA,
  AZ_ESCALONES,
  AZ_FLAMA,
  AZ_FOCO_APAGADO,
  AZ_HUMO,
  AZ_HUMO_COLOR,
  AZ_LUCIERNAGA,
  AZ_LUZ,
  AZ_MARIPOSA,
  AZ_MUSICA,
  AZ_POLEN,
  AZ_SOMBRA_NUBE,
  skyCss,
} from '../constants.js';
import { encendidos, focos, repartirFocos, titila } from './brillos.js';
import { brilloDe, escenaAzotea, FUENTES, luzPareja, type Paseante, tipoBase } from './fuentes.js';
import { letreroPrendido } from './letrero.js';
import {
  type Bocanada,
  chispas,
  enNube,
  flama,
  type Humo,
  humo,
  luciernagas,
  mariposas,
  polen,
  type Punto,
  sombrasNube,
} from './vida.js';

/** El ambiente de la azotea sobre la escena ya dibujada: sus luces (con el motor del HQ), el humo y lo que vuela. */

/** Dónde está el piso en el lienzo. `px` pinta un rectángulo en pixeles de sprite. */
interface Lienzo {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  zoom: number;
  px: (x: number, y: number, w: number, h: number) => void;
}
const entero = (c: readonly number[]) => c.map(Math.round) as Rgb;

const animo = new AnimoLuces();
let antes = 0;
const pocoMovimiento =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

/** Lleva el ánimo al cuadro de ahora: respira solo y, si suena algo, sigue el compás. */
function ahoraMismo(): Animo {
  const ms = performance.now();
  const dt = antes ? Math.min(0.1, (ms - antes) / 1000) : 0;
  antes = ms;
  const m = musicStore.get();
  const pista =
    m.track && m.status?.enabled !== false ? { ...m.track, receivedAt: m.receivedAt } : undefined;
  const compas = faseCompas(pista, Date.now());
  return animo.avanzar({ trabajo: 0, alerta: 'no', compas }, dt, pocoMovimiento?.matches);
}

let planoDe: { mapa: TileType[][]; clave: string; plano: PlanoLuces } | null = null;

/** El plano de luz de la azotea: el cielo no se toca, salvo donde un mueble (el elevador) sube hasta él. */
export function planoAzotea(mapa: TileType[][], muebles: readonly FurnitureInstance[]): PlanoLuces {
  // La fila de arriba del pretil ya es muro: cuentan los que suben más que ella
  const cielo = (skyRowsOf(mapa) - 1) * TILE_SIZE;
  const altos = muebles.filter((f) => f.type && f.y < cielo);
  const clave = altos.map((f) => `${tipoBase(f.type)}${f.x},${f.y}`).join('|');
  if (planoDe?.mapa === mapa && planoDe.clave === clave) return planoDe.plano;
  const plano = planoLuces(mapa, { x: 0, y: 0 });
  const { datos, ancho, alto, origenY } = plano;
  for (let i = 0; i < datos.length; i += 4)
    if (datos[i] === Superficie.ROCA) datos[i] = Superficie.CIELO;
  for (const f of altos)
    f.sprite.forEach((fila, y) =>
      fila.forEach((p, x) => {
        const X = Math.floor(f.x + (f.mirrored ? fila.length - 1 - x : x));
        const Y = Math.floor(f.y + y - origenY);
        if (!p || X < 0 || Y < 0 || X >= ancho || Y >= alto) return;
        const i = (Y * ancho + X) * 4;
        if (datos[i] === Superficie.CIELO) datos[i] = Superficie.ALTO;
      }),
    );
  // Sin las tiras de neón del HQ
  planoDe = { mapa, clave, plano: { ...plano, tiras: [] } };
  return planoDe.plano;
}

const PLANTA =
  /^JARDIN_(GREEN_WALL|GREENHOUSE|MONSTERA|HANGING_PLANT|CORN|TOMATOES|LAVENDER|LEMON_TREE|BONSAI|PALM|FERN)$/;
/** Por dónde rondan luciérnagas, mariposas y polen: lo alto de cada planta. */
export function plantasDe(muebles: readonly FurnitureInstance[]): Punto[] {
  return muebles
    .filter((f) => PLANTA.test(tipoBase(f.type)))
    .map((f) => ({ x: f.x + f.sprite[0].length / 2, y: f.y + f.sprite.length * 0.35 }));
}

/** Si un mueble con luz tiene algo encendido en su sprite (el letrero del Pomodoro se apaga fuera del descanso). */
function prendido(f: FurnitureInstance): boolean {
  const b = FUENTES[tipoBase(f.type)]?.brilla;
  return !b || encendidos(f.sprite, b[0], b[1]).hay;
}

const FOCO = hexToRgb(AZ_LUZ.foco);
const MORADA = hexToRgb(LUCES.morada);
const HUMO_DIA = hexToRgb(AZ_HUMO_COLOR.dia);
const HUMO_NOCHE = hexToRgb(AZ_HUMO_COLOR.noche);
const HUMO_BRASA = hexToRgb(AZ_HUMO_COLOR.brasa);
const CHISPA = hexToRgb(AZ_CHISPA.color);
const BICHO = hexToRgb(AZ_LUCIERNAGA.color);
const BICHO_HALO = hexToRgb(AZ_LUCIERNAGA.halo);
const POLEN = hexToRgb(AZ_POLEN.color);

/** Los focos de una guirnalda, cada uno con su resplandor y su titileo; los que pasan de `prendidos`, muy tenues. */
function pintarFocos(
  l: Lienzo,
  f: FurnitureInstance,
  color: Rgb,
  k: number,
  t: number,
  i: number,
  prendidos: number,
) {
  const { ctx, px } = l;
  const w = f.sprite[0].length;
  focos(f.sprite).forEach((b, n) => {
    const x = f.x + (f.mirrored ? w - 1 - b.x : b.x);
    const y = f.y + b.y;
    const v = k * titila(t, i * 20 + n) * (n < prendidos ? 1 : AZ_FOCO_APAGADO);
    ctx.fillStyle = skyCss(color, 0.1 * v);
    px(x - 3, y - 2, 7, 5);
    px(x - 2, y - 3, 5, 7);
    ctx.fillStyle = skyCss(color, 0.2 * v);
    px(x - 1, y - 2, 3, 5);
    px(x - 2, y - 1, 5, 3);
    ctx.fillStyle = skyCss(color, 0.75 * v);
    px(x, y - 1, 1, 3);
    px(x - 1, y, 3, 1);
  });
}

/** El letrero de neón encendido: el halo se suma a lo que hay detrás y los tubos van con su color. */
function pintarLetrero(l: Lienzo, f: FurnitureInstance, k: number) {
  const { ctx, zoom } = l;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = Math.max(0, Math.min(1, k));
  ctx.drawImage(
    getCachedSprite(letreroPrendido(f.sprite), zoom),
    l.x + f.x * zoom,
    l.y + f.y * zoom,
  );
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
}

/** Los pixeles encendidos de cada mueble, por encima de la noche: si no, la luna también los apagaría. */
function pintarBrillos(
  l: Lienzo,
  muebles: readonly FurnitureInstance[],
  a: Animo,
  noche: number,
): void {
  const { ctx, zoom } = l;
  ctx.globalCompositeOperation = 'lighter';
  const reparto = repartirFocos(muebles, registrosDelMes()?.length ?? null);
  const foco = entero(mezcla(FOCO, MORADA, AZ_MUSICA.focos * a.musica));
  muebles.forEach((f, i) => {
    const tipo = tipoBase(f.type);
    const q = FUENTES[tipo];
    if (!q) return;
    const k = brilloDe(q.vida, a, i) * noche;
    if (tipo === 'AZOTEA_GUIRNALDA')
      return pintarFocos(l, f, foco, k, a.t, i, reparto.de.get(f) ?? Infinity);
    if (tipo === 'AZOTEA_LETRERO') return pintarLetrero(l, f, k);
    if (!q.brilla) return;
    const m = encendidos(f.sprite, q.brilla[0], q.brilla[1]);
    if (!m.hay) return;
    const img = getCachedSprite(m.sprite, zoom);
    const x = l.x + f.x * zoom;
    const y = l.y + f.y * zoom;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, q.brilla[2] * k));
    if (f.mirrored) {
      ctx.translate(x + img.width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0);
    } else ctx.drawImage(img, x, y);
    ctx.restore();
  });
  ctx.globalCompositeOperation = 'source-over';
}

let nube: HTMLCanvasElement | null = null;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** La sombra de una nube, con la orilla tramada. Se dibuja una sola vez. */
function lienzoNube(): HTMLCanvasElement {
  if (nube) return nube;
  const { w, h, color } = AZ_SOMBRA_NUBE;
  nube = document.createElement('canvas');
  nube.width = w;
  nube.height = h;
  const c = nube.getContext('2d')!;
  c.fillStyle = color;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (enNube(x / w, y / h) > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) c.fillRect(x, y, 1, 1);
  return nube;
}

function pintarSombras(l: Lienzo, mapa: TileType[][], t: number, dia: number): void {
  const { ctx, zoom } = l;
  const arriba = Math.max(0, skyRowsOf(mapa) - 1) * TILE_SIZE;
  const ancho = mapa[0].length * TILE_SIZE;
  const alto = mapa.length * TILE_SIZE - arriba;
  ctx.save();
  ctx.beginPath();
  ctx.rect(l.x, l.y + arriba * zoom, ancho * zoom, alto * zoom);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  // Solo sobre lo ya dibujado: el vacío de las orillas no se mancha
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = AZ_SOMBRA_NUBE.alfa * dia;
  const img = lienzoNube();
  for (const p of sombrasNube(ancho, alto, t))
    ctx.drawImage(
      img,
      l.x + Math.round(p.x) * zoom,
      l.y + (arriba + Math.round(p.y)) * zoom,
      img.width * zoom,
      img.height * zoom,
    );
  ctx.restore();
}

/** Los muebles que echan humo y por dónde (pixeles del sprite). */
const BOCAS: Readonly<Record<string, { x: number; y: number; humo: Humo }>> = {
  AZOTEA_FOGATA: { x: 16, y: 6, humo: AZ_HUMO.fogata },
  AZOTEA_TINACO: { x: 16, y: 1, humo: AZ_HUMO.tinaco },
  AZOTEA_MESITA: { x: 8, y: 1, humo: AZ_HUMO.farolito },
  AZOTEA_MESA: { x: 24, y: 13, humo: AZ_HUMO.cenicero },
};

/** Dónde sale el humo de quien descansa en el camastro o la hamaca, desde sus pies (pixeles). */
const FUMA = { x: 4, y: -9 };
/** Y si está acostado (el camastro), desde su centro: ahí queda la boca. */
const FUMA_ACOSTADO = { x: 3, y: -2 };
/** Que su humo no salga igual que el de ningún mueble. */
const FUMA_SEMILLA = 977;

/** Las bocanadas de los muebles con humo y de quien descansa acostado (solo el dueño tiene ese rato libre). */
export function bocanadas(
  muebles: readonly FurnitureInstance[],
  paseantes: readonly Paseante[],
  t: number,
): { fuego: boolean; nube: Bocanada[] }[] {
  const out: { fuego: boolean; nube: Bocanada[] }[] = [];
  muebles.forEach((f, i) => {
    const tipo = tipoBase(f.type);
    const boca = BOCAS[tipo];
    if (!boca) return;
    const punto = { x: f.x + boca.x, y: f.y + boca.y };
    out.push({ fuego: tipo === 'AZOTEA_FOGATA', nube: humo(punto, boca.humo, t, i) });
  });
  for (const p of paseantes) {
    if (p.leisure?.activity !== LeisureActivity.ROOF_REST || !p.leisure.arrived) continue;
    const acostado = p.leisure.stops?.[0]?.lying;
    const punto = acostado
      ? { x: p.x + acostado.x + FUMA_ACOSTADO.x, y: p.y + acostado.y + FUMA_ACOSTADO.y }
      : { x: p.x + FUMA.x, y: p.y + FUMA.y };
    out.push({ fuego: false, nube: humo(punto, AZ_HUMO.fumador, t, FUMA_SEMILLA) });
  }
  return out;
}

function pintarHumo(
  { ctx, px }: Lienzo,
  muebles: readonly FurnitureInstance[],
  paseantes: readonly Paseante[],
  t: number,
  noche: number,
): void {
  const color = mezcla(HUMO_DIA, HUMO_NOCHE, noche);
  for (const { fuego, nube } of bocanadas(muebles, paseantes, t)) {
    for (const b of nube) {
      // Recién salido del fuego lleva su color, y al subir se enfría
      const tibio = fuego ? noche * Math.max(0, 1 - b.k * 2.2) : 0;
      ctx.fillStyle = skyCss(entero(mezcla(color, HUMO_BRASA, tibio)), b.alfa);
      const x = Math.round(b.x - b.w / 2);
      const y = Math.round(b.y - b.w / 2);
      // Redonda, renglón por renglón y sin encimarse, para que el color quede parejo
      const r = b.w / 2;
      for (let dy = 0; dy < b.w; dy++) {
        const orilla = Math.round(r - Math.sqrt(Math.max(0, r * r - (dy + 0.5 - r) ** 2)));
        if (b.w > orilla * 2) px(x + orilla, y + dy, b.w - orilla * 2, 1);
      }
    }
  }
}

/** La flama de cada fogata, de día y de noche, y sus chispas si las partículas están prendidas. */
function pintarFuego(
  { ctx, px }: Lienzo,
  muebles: readonly FurnitureInstance[],
  t: number,
  conChispas: boolean,
): void {
  for (const f of muebles) {
    if (tipoBase(f.type) !== 'AZOTEA_FOGATA') continue;
    const x = f.x + 16;
    const y = f.y + 23;
    const altos = flama(t);
    for (const c of AZ_FLAMA.capas) {
      ctx.fillStyle = c.color;
      const medio = Math.round(AZ_FLAMA.medio * c.ancho);
      for (let dx = -medio; dx <= medio; dx++) {
        // Cada capa es la misma flama, más angosta y más baja
        const h = Math.round(altos[AZ_FLAMA.medio + Math.round(dx / c.ancho)] * c.alto);
        if (h > 0) px(x + dx, y - h, 1, h);
      }
    }
    if (!conChispas) continue;
    for (const s of chispas({ x, y: y - 8 }, t)) {
      ctx.fillStyle = skyCss(CHISPA, s.alfa);
      px(s.x, s.y, 1, 1);
    }
  }
}

function pintarLuciernagas(
  { ctx, px }: Lienzo,
  plantas: readonly Punto[],
  t: number,
  k: number,
): void {
  ctx.globalCompositeOperation = 'lighter';
  for (const b of luciernagas(plantas, t)) {
    if (b.brillo <= 0.02) continue;
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    ctx.fillStyle = skyCss(BICHO_HALO, 0.16 * b.brillo * k);
    px(x - 2, y - 1, 5, 3);
    px(x - 1, y - 2, 3, 5);
    ctx.fillStyle = skyCss(BICHO, b.brillo * k);
    px(x, y, 1, 1);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function pintarMariposas(
  { ctx, px }: Lienzo,
  plantas: readonly Punto[],
  t: number,
  k: number,
): void {
  for (const p of polen(plantas, t)) {
    ctx.fillStyle = skyCss(POLEN, p.alfa * k);
    px(p.x, p.y, 1, 1);
  }
  ctx.globalAlpha = k;
  for (const m of mariposas(plantas, t)) {
    const x = Math.round(m.x);
    const y = Math.round(m.y);
    ctx.fillStyle = m.color;
    for (const lado of [-1, 1])
      if (m.abiertas) {
        px(lado < 0 ? x - 2 : x + 1, y - 1, 2, 2);
        px(x + lado, y + 1, 1, 1);
      } else px(x + lado, y - 2, 1, 3);
    ctx.fillStyle = AZ_MARIPOSA.cuerpo;
    px(x, y - 1, 1, 3);
  }
  ctx.globalAlpha = 1;
}

/**
 * El ambiente de la azotea. Devuelve false si este piso no es la azotea, y entonces va la luz de la oficina. De día no
 * corre el motor de luces: solo pasan las sombras de las nubes, el humo y lo que vuela.
 */
export function pintarAzotea(
  ctx: CanvasRenderingContext2D,
  muebles: readonly FurnitureInstance[],
  mapa: TileType[][],
  paseantes: readonly (readonly Paseante[])[],
  offsetX: number,
  offsetY: number,
  zoom: number,
  ambiente: Ambient = ambientFor(getDayNightMode(), new Date()),
): boolean {
  if (!hasRoofSky(muebles)) return false;
  const a = ahoraMismo();
  const noche = ambiente.lights;
  const l: Lienzo = {
    ctx,
    x: offsetX,
    y: offsetY,
    zoom,
    px: (x, y, w, h) =>
      ctx.fillRect(
        offsetX + Math.round(x) * zoom,
        offsetY + Math.round(y) * zoom,
        w * zoom,
        h * zoom,
      ),
  };
  ctx.save();
  if (noche < 1 && areShadowsEnabled()) pintarSombras(l, mapa, a.t, 1 - noche);
  if (noche > 0) {
    const plano = planoAzotea(mapa, muebles);
    // Sin tarjeta de video la luz va por escalones, para no volver a calcularla en cada cuadro
    const escalon = Math.ceil(noche * AZ_ESCALONES) / AZ_ESCALONES;
    const suena = a.musica > 0.5 ? 1 : 0;
    const amanece = new Date().getHours() < 12;
    const { parte } = repartirFocos(muebles, registrosDelMes()?.length ?? null);
    const encendidas = muebles.filter((f) => FUENTES[tipoBase(f.type)] && prendido(f)).length;
    const piso = {
      plano,
      base: luzPareja(ambiente, a.musica, amanece),
      clave: `azotea|${escalon}|${amanece}|${suena}|${encendidas}|${parte}`,
      escena: () => escenaAzotea(muebles, a, noche, plano.ancho, paseantes.flat(), prendido, parte),
      quieta: () => {
        const fijo = { ...a, t: 0, latido: 0.35, musica: suena };
        return escenaAzotea(muebles, fijo, escalon, plano.ancho, [], prendido, parte);
      },
    };
    pintarPiso(ctx, piso, offsetX, offsetY, zoom);
    pintarBrillos(l, muebles, a, noche);
  }
  const vuela = areParticlesEnabled();
  pintarFuego(l, muebles, a.t, vuela);
  if (vuela) {
    const plantas = plantasDe(muebles);
    pintarHumo(l, muebles, paseantes.flat(), a.t, noche);
    if (noche > AZ_LUCIERNAGA.desde)
      pintarLuciernagas(l, plantas, a.t, (noche - AZ_LUCIERNAGA.desde) / (1 - AZ_LUCIERNAGA.desde));
    if (noche < AZ_MARIPOSA.hasta) pintarMariposas(l, plantas, a.t, 1 - noche / AZ_MARIPOSA.hasta);
  }
  ctx.restore();
  return true;
}
