import { describe, expect, it } from 'vitest';

import {
  claveDe,
  escribirMarca,
  escribirNotas,
  leerMarca,
  leerNotas,
  marcaDeAdopcion,
  nuevoId,
} from '../../core/marca.js';
import {
  esDia,
  siguienteDia,
  sumarMeses,
  sumarRepeticion,
  textoRepeticion,
} from '../../core/repeticion.js';
import {
  agrupar,
  camposDe,
  type CamposTarea,
  duplicadosABorrar,
  esMasNuevo,
  fusionar,
  leerTarea,
  sinMarca,
  type TareaMando,
} from '../../core/tareas.js';

const ID = 'abc123xyz9';

describe('marca', () => {
  it('lee y escribe la marca completa, en orden fijo', () => {
    const linea = `[mando:v1 id=${ID} n=3 o=suelta r=s2 h=09:30]`;
    const m = leerMarca(linea);
    expect(m).toEqual({ id: ID, n: 3, o: 'suelta', r: 's2', h: '09:30' });
    expect(escribirMarca(m!)).toBe(linea);
  });

  it('acepta los orígenes del contrato y la marca mínima', () => {
    for (const o of ['suelta', 'taller:impresora', 'proyecto:mi-app', 'cerebro:pendiente-x'])
      expect(leerMarca(`[mando:v1 id=${ID} n=1 o=${o}]`)?.o).toBe(o);
    expect(escribirMarca({ id: ID, n: 1, o: 'suelta' })).toBe(`[mando:v1 id=${ID} n=1 o=suelta]`);
  });

  it('lee campos en otro orden, y rechaza lo que no cumple', () => {
    expect(leerMarca(`[mando:v1 o=suelta n=2 id=${ID}]`)).toEqual({ id: ID, n: 2, o: 'suelta' });
    const malas = [
      `[mando:v1 id=ABC123xyz9 n=1 o=suelta]`, // mayúsculas
      `[mando:v1 id=abc n=1 o=suelta]`, // corto
      `[mando:v1 id=${ID} n=0 o=suelta]`,
      `[mando:v1 id=${ID} n=1 o=otro]`,
      `[mando:v1 id=${ID} n=1 o=suelta r=x3]`,
      `[mando:v1 id=${ID} n=1 o=suelta r=a2]`,
      `[mando:v1 id=${ID} n=1 o=suelta h=24:00]`,
      `[mando:v1 id=${ID} n=1 o=suelta h=9:30]`,
      `[mando:v1 id=${ID} n=1 o=suelta z=1]`,
      `[mando:v1 id=${ID} id=${ID} n=1 o=suelta]`,
      `[mando:v1  id=${ID} n=1 o=suelta]`, // espacio extra
      `[mando:v1 id=${ID} n=1]`,
    ];
    for (const m of malas) expect(leerMarca(m), m).toBeUndefined();
  });

  it('separa el texto libre de la marca sin tocarlo', () => {
    const texto = 'Línea uno\n\n  sangría y [corchetes]\nfin';
    const notas = `${texto}\n[mando:v1 id=${ID} n=1 o=suelta]`;
    const r = leerNotas(notas);
    expect(r.texto).toBe(texto);
    expect(r.marca?.id).toBe(ID);
    expect(escribirNotas(r.texto, r.marca)).toBe(notas);
  });

  it('notas solo con la marca, vacías, o con saltos de Windows y espacios al final', () => {
    expect(leerNotas(`[mando:v1 id=${ID} n=1 o=suelta]`)).toMatchObject({
      texto: '',
      marca: { n: 1 },
    });
    expect(leerNotas(undefined)).toEqual({ texto: '' });
    expect(leerNotas(`hola\r\n[mando:v1 id=${ID} n=1 o=suelta]\n\n`)).toMatchObject({
      texto: 'hola',
    });
    expect(escribirNotas('', { id: ID, n: 1, o: 'suelta' })).toBe(
      `[mando:v1 id=${ID} n=1 o=suelta]`,
    );
  });

  it('la marca solo cuenta en la última línea', () => {
    const r = leerNotas(`[mando:v1 id=${ID} n=1 o=suelta]\ntexto después`);
    expect(r.marca).toBeUndefined();
    expect(r.texto).toBe(`[mando:v1 id=${ID} n=1 o=suelta]\ntexto después`);
  });

  it('una marca de otra versión se guarda tal cual y no se reescribe', () => {
    const r = leerNotas('nota\n[mando:v2 id=zz n=1 nuevo=si]');
    expect(r).toEqual({ texto: 'nota', ajena: '[mando:v2 id=zz n=1 nuevo=si]' });
    expect(escribirNotas('nota editada', undefined, r.ajena)).toBe(
      'nota editada\n[mando:v2 id=zz n=1 nuevo=si]',
    );
  });

  it('ids de 10 caracteres a-z0-9, y la adopción como suelta n=1', () => {
    let i = 0;
    const seq = () => ((i++ % 36) + 0.5) / 36;
    expect(nuevoId(seq)).toBe('abcdefghij');
    for (let k = 0; k < 50; k++) expect(nuevoId()).toMatch(/^[a-z0-9]{10}$/);
    const m = marcaDeAdopcion();
    expect(m).toMatchObject({ n: 1, o: 'suelta' });
    expect(claveDe(m)).toBe(`${m.id}#1`);
  });
});

describe('repetición', () => {
  it('suma días, semanas, meses y años', () => {
    expect(sumarRepeticion('2026-12-30', 'd3')).toBe('2027-01-02');
    expect(sumarRepeticion('2026-12-02', 's2')).toBe('2026-12-16');
    expect(sumarRepeticion('2026-12-02', 'm1')).toBe('2027-01-02');
    expect(sumarRepeticion('2026-12-02', 'a1')).toBe('2027-12-02');
  });

  it('un día que el mes no tiene queda en su último', () => {
    expect(sumarMeses('2027-01-31', 1)).toBe('2027-02-28');
    expect(sumarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(sumarRepeticion('2028-02-29', 'a1')).toBe('2029-02-28');
    expect(sumarMeses('2026-10-31', 2)).toBe('2026-12-31');
  });

  it('siguiente vuelta: due + r; si ya pasó, la primera desde hoy (hoy cuenta)', () => {
    const hoy = '2026-12-02';
    expect(siguienteDia('2026-12-01', 's1', hoy)).toBe('2026-12-08');
    expect(siguienteDia('2026-11-25', 's1', hoy)).toBe('2026-12-02'); // cae hoy: vale
    expect(siguienteDia('2026-11-01', 's1', hoy)).toBe('2026-12-06');
    expect(siguienteDia('2026-01-15', 'm1', hoy)).toBe('2026-12-15');
    expect(siguienteDia('2020-12-01', 'd1', hoy)).toBe('2026-12-02');
    expect(siguienteDia(undefined, 'd3', hoy)).toBe('2026-12-05');
  });

  it('valida días y dice la repetición en español', () => {
    expect(esDia('2026-02-29')).toBe(false);
    expect(esDia('2028-02-29')).toBe(true);
    expect(esDia('2026-1-01')).toBe(false);
    expect(textoRepeticion('d1')).toBe('cada día');
    expect(textoRepeticion('s2')).toBe('cada 2 semanas');
    expect(textoRepeticion('m1')).toBe('cada mes');
    expect(textoRepeticion('a1')).toBe('cada año');
    expect(textoRepeticion(undefined)).toBe('');
  });
});

const tarea = (taskId: string, notas: string, extra: Partial<TareaMando> = {}): TareaMando => ({
  ...leerTarea({
    id: taskId,
    title: 't',
    notes: notas,
    status: 'needsAction',
    updated: '2026-12-02T10:00:00.000Z',
  }),
  ...extra,
});

describe('tareas', () => {
  it('lee una tarea de Google con su marca', () => {
    const t = leerTarea({
      id: 'g1',
      title: 'Pagar',
      notes: `nota\n[mando:v1 id=${ID} n=2 o=suelta r=m1 h=08:00]`,
      due: '2026-12-05',
      status: 'completed',
      completed: '2026-12-02T09:00:00.000Z',
      updated: '2026-12-02T09:00:00.000Z',
    });
    expect(t).toMatchObject({ taskId: 'g1', texto: 'nota', due: '2026-12-05', hecha: true });
    expect(camposDe(t)).toEqual({
      titulo: 'Pagar',
      texto: 'nota',
      due: '2026-12-05',
      h: '08:00',
      r: 'm1',
      hecha: true,
    });
    expect(sinMarca(t)).toBe(false);
    expect(sinMarca(tarea('g2', 'escrita a mano'))).toBe(true);
    expect(sinMarca(tarea('g3', '[mando:v9 algo]'))).toBe(false);
  });

  it('duplicados: misma marca, queda la de taskId menor (orden alfabético)', () => {
    const m = (n: number) => `[mando:v1 id=${ID} n=${n} o=suelta r=s1]`;
    const lista = [
      tarea('t0005', m(2)),
      tarea('t0003', m(2)),
      tarea('t0009', m(2)),
      tarea('t0001', m(1)),
      tarea('a0000', 'sin marca'),
      tarea('B0001', `[mando:v1 id=otraserie1 n=1 o=suelta]`),
      tarea('a0001', `[mando:v1 id=otraserie1 n=1 o=suelta]`),
    ];
    expect(duplicadosABorrar(lista).sort()).toEqual(['a0001', 't0005', 't0009']);
  });

  const base: CamposTarea = {
    titulo: 'A',
    texto: '',
    due: '2026-12-05',
    h: null,
    r: null,
    hecha: false,
  };

  it('fusionar: gana Google en lo que cambió allá; lo demás local queda', () => {
    const remoto = { ...base, titulo: 'A remoto' };
    const local = { ...base, titulo: 'A local', due: '2026-12-09' };
    const r = fusionar(base, remoto, local);
    expect(r.resultado).toEqual({ ...base, titulo: 'A remoto', due: '2026-12-09' });
    expect(r.descartados).toEqual(['titulo']);
  });

  it('fusionar: mismo cambio en los dos lados no es conflicto', () => {
    const remoto = { ...base, hecha: true };
    const r = fusionar(base, remoto, { ...base, hecha: true });
    expect(r).toEqual({ resultado: remoto, descartados: [] });
  });

  it('esMasNuevo compara fechas ISO', () => {
    expect(esMasNuevo('2026-12-02T10:00:01.000Z', '2026-12-02T10:00:00.000Z')).toBe(true);
    expect(esMasNuevo('2026-12-02T10:00:00.000Z', '2026-12-02T10:00:00.000Z')).toBe(false);
    expect(esMasNuevo('2026-12-02T09:00:00.000Z', '2026-12-02T10:00:00.000Z')).toBe(false);
  });

  it('agrupa: vencidas, hoy, después, sin fecha y hechas, cada una en orden', () => {
    const hoy = '2026-12-02';
    const x = (titulo: string, due?: string, h?: string, hecha = false, completada?: string) => ({
      titulo,
      due,
      h,
      hecha,
      completada,
    });
    const g = agrupar(
      [
        x('después 2', '2026-12-09'),
        x('hoy tarde', hoy, '18:00'),
        x('sin fecha b'),
        x('vencida', '2026-11-30'),
        x('hoy sin hora', hoy),
        x('hoy temprano', hoy, '08:00'),
        x('después 1', '2026-12-03'),
        x('sin fecha a'),
        x('hecha vieja', hoy, undefined, true, '2026-12-01T10:00:00Z'),
        x('hecha nueva', undefined, undefined, true, '2026-12-02T10:00:00Z'),
      ],
      hoy,
    );
    const t = (xs: { titulo: string }[]) => xs.map((v) => v.titulo);
    expect(t(g.vencidas)).toEqual(['vencida']);
    expect(t(g.hoy)).toEqual(['hoy temprano', 'hoy tarde', 'hoy sin hora']);
    expect(t(g.despues)).toEqual(['después 1', 'después 2']);
    expect(t(g.sinFecha)).toEqual(['sin fecha a', 'sin fecha b']);
    expect(t(g.hechas)).toEqual(['hecha nueva', 'hecha vieja']);
  });
});
