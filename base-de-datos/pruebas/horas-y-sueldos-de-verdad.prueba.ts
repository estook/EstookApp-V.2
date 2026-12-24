import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

/**
 * **Las horas y lo que cuestan, con la cuenta a mano** (0213): quien se va sin fichar no sigue sumando, y
 * cada día cuesta lo que se cobraba ese día. Se compara en todos los sitios donde sale.
 */
let bar: UnBar;
let marcos: string;
let sara: string;

const laPersona = async (correo: string) => {
  const [p] = await bar.comoDuena<{ id: string }>(
    'select id::text as id from estook.persona where correo = $1',
    [correo],
  );
  return p?.id ?? '';
};

/** Un turno: entró hace tantas horas y salió tantas horas después, o no salió. */
const fichar = (persona: string, haceHoras: number, durante: number | null) =>
  bar.comoDuena(
    `insert into estook.fichaje (persona_id, local_id, fecha_operativa, entro_en, salio_en, entro_sin_donde, salio_sin_donde)
     select $1::uuid, l.id, ((e.en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date, e.en,
            case when $4::numeric is null then null else e.en + $4::numeric * interval '1 hour' end, 'sin_senal',
            case when $4::numeric is null then null else 'sin_senal' end
       from estook.local l, (select $3::timestamptz - $5::numeric * interval '1 hour' as en) e
      where l.id = $2`,
    [persona, bar.local, bar.ahora().toISOString(), durante, haceHoras],
  );

/** Las horas y el coste de alguien en el Resumen, y lo que dicen las cifras de Equipo y su ficha. */
async function loQueDicen(persona: string) {
  await bar.enEstook();
  const resumen = await bar.leer<{
    filas: { personaId: string; minutos: number; costeCentimos?: number | null }[];
    costeTotalCentimos: number;
  }>('resumen_del_equipo', { periodo: '30' });
  const fila = resumen.filas.find((f) => f.personaId === persona);
  const ficha = await bar.leer<{ minutosDelMes: number; costeDelMesCentimos: number | null }>(
    'una_persona',
    { persona_id: persona },
  );
  const cifra = await bar.leer<{ total: number }>('un_indicador', {
    indicador: 'coste-personal',
    dias: '30',
  });
  expect(cifra.total).toBe(resumen.costeTotalCentimos);
  return {
    minutos: fila?.minutos,
    coste: fila?.costeCentimos ?? null,
    enSuFicha: [ficha.minutosDelMes, ficha.costeDelMesCentimos],
  };
}

/** Se le pone la salida al turno abierto, como en la app: con su motivo. */
async function corregir(horas: number) {
  const [f] = await bar.comoDuena<{ id: string; salio: string }>(
    `select id::text as id,
            to_char((entro_en + $2::numeric * interval '1 hour') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as salio
       from estook.fichaje where persona_id = $1 and salio_en is null`,
    [sara, horas],
  );
  await bar.hacer('corregir_fichaje', {
    fichaje_id: f?.id,
    salio_en: f?.salio,
    motivo: 'Se fue sin fichar',
  });
}

const cobra = (persona: string, importe: number) =>
  bar.hacer('poner_retribucion', {
    persona_id: persona,
    local_id: bar.local,
    forma: 'por_hora',
    importe_centimos: importe,
  });

beforeAll(async () => {
  bar = await levantarUnBar();
  marcos = await laPersona('marcos@ejemplo.estook.com');
  sara = await laPersona('sara@ejemplo.estook.com');
  await bar.comoDuena('delete from estook.fichaje where persona_id = any ($1::uuid[])', [
    [marcos, sara],
  ]);
  await bar.comoDuena('delete from estook.retribucion where persona_id = any ($1::uuid[])', [
    [marcos, sara],
  ]);
}, 240_000);
afterAll(async () => {
  await bar.base.cerrar();
});

describe('un cambio de sueldo no toca lo trabajado antes', () => {
  it('10 h a 12 € y, desde hoy, 2 h a 15 €: 120 + 30 = 150 €', async () => {
    await bar.enEstook();
    // El sueldo de 12 € se puso cuando ya llevaba tres días: esos tres también cuestan 12 €.
    await fichar(marcos, 24 * 5, 6);
    await cobra(marcos, 1200);
    await bar.comoDuena(
      `update estook.retribucion set desde = desde - 2 where persona_id = $1 and hasta is null`,
      [marcos],
    );
    await fichar(marcos, 24 * 2, 4);
    expect(await loQueDicen(marcos)).toEqual({
      minutos: 600,
      coste: 12_000,
      enSuFicha: [600, 12_000],
    });
    await cobra(marcos, 1500);
    expect((await loQueDicen(marcos)).coste).toBe(12_000);
    // Dos horas de hoy: apuntadas en la jornada de hoy, sea la hora que sea.
    await fichar(marcos, 2, 2);
    await bar.comoDuena(
      `update estook.fichaje f set fecha_operativa = r.desde from estook.retribucion r
        where f.persona_id = $1 and r.persona_id = $1 and r.hasta is null
          and f.entro_en > $2::timestamptz - interval '3 hours'`,
      [marcos, bar.ahora().toISOString()],
    );
    expect(await loQueDicen(marcos)).toEqual({
      minutos: 720,
      coste: 15_000,
      enSuFicha: [720, 15_000],
    });
  }, 120_000);
});

describe('quien se va sin fichar la salida', () => {
  it('a las doce horas deja de sumar, y sale en Incidencias', async () => {
    await bar.enEstook();
    await cobra(sara, 1200);
    // Un turno largo cerrado cuenta entero: 13 h.
    await fichar(sara, 24 * 6, 13);
    await fichar(sara, 72, null);
    // 13 + 12 = 25 h, y no 85. A 12 €, 300 €.
    expect(await loQueDicen(sara)).toEqual({
      minutos: 1500,
      coste: 30_000,
      enSuFicha: [1500, 30_000],
    });
    const { incidencias } = await bar.leer<{ incidencias: { personaId: string; tipo: string }[] }>(
      'las_incidencias',
      { periodo: '30' },
    );
    expect(incidencias.filter((i) => i.personaId === sara).map((i) => i.tipo)).toContain(
      'sin_cerrar',
    );
  }, 120_000);

  it('en el registro para la Inspección, «Sin salida» y sin horas inventadas', async () => {
    const hoy = bar.ahora().toISOString().slice(0, 10);
    const antes = new Date(bar.ahora().getTime() - 10 * 86_400_000).toISOString().slice(0, 10);
    const { base64 } = await bar.leer<{ base64: string }>('registro_de_jornada', {
      desde: antes,
      hasta: hoy,
      formato: 'hoja',
      persona_id: sara,
    });
    const filas = Buffer.from(base64, 'base64').toString('utf8').split('\r\n').slice(1, 3);
    const trabajado = filas.map((f) => f.split(';')).map((c) => [c[3] === 'Sin salida', c[5]]);
    expect(trabajado).toEqual([
      [false, String(13 * 60)],
      [true, '0'],
    ]);
  }, 120_000);

  it('con una pausa por medio tampoco pasa de doce, y al ponerle la salida cuenta lo de verdad', async () => {
    await bar.comoDuena(
      `insert into estook.pausa (fichaje_id, persona_id, local_id, empezo_en, acabo_en)
       select id, persona_id, local_id, entro_en + interval '4 hours', entro_en + interval '5 hours'
         from estook.fichaje where persona_id = $1 and salio_en is null`,
      [sara],
    );
    await bar.comoDuena(
      'update estook.local set pausas_en_uso = true, pausa_cuenta_como_trabajo = false where id = $1',
      [bar.local],
    );
    expect((await loQueDicen(sara)).minutos).toBe((13 + 11) * 60);
    await corregir(8);
    expect((await loQueDicen(sara)).minutos).toBe((13 + 7) * 60);
  }, 120_000);
});
