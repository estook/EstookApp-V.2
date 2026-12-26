import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { elLunesDe, fechaOperativa, masDias, type FechaOperativa } from '@estook/dominio';
import type { SalidaMisAvisosElegidos } from '../../servidor/aplicacion/consultas/avisos.ts';
import type {
  SalidaComparar,
  SalidaMisRestaurantes,
} from '../../servidor/aplicacion/consultas/centro-de-control.ts';
import type { LasCuentas } from '../../servidor/aplicacion/consultas/las-cuentas.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **El plan de gestión, por fuera** (decisión 0232): lo que enseñan sus pantallas, contra la base y con dos
 * restaurantes.
 *
 *   · el Panel, el lunes, sabe la semana pasada; y a quien no ha empezado no se le reclama nada
 *   · la puesta en marcha son sus cuatro pasos, y se marcan solos
 *   · el Centro dice lo de ayer, a quién le falta su total, y el género es lo comprado
 *   · los avisos que salen de cada venta no se pueden elegir
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let centro: string;
let norte: string;
let organizacion: string;
let hoy: FechaOperativa;

async function sql<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  return (await base.bd.query<T>(consulta, parametros)).rows;
}
const conElPlan = (plan: string) =>
  sql(
    `update estook.suscripcion set plan = $1, estado = 'activa', de_la_casa = false
      where organizacion_id = $2`,
    [plan, organizacion],
  );
const lasCuentas = async (periodo: string) =>
  losDatos<LasCuentas>(await api.consultar(rosa, 'las_cuentas', { periodo }));
const elCentro = async (periodo = 'hoy') =>
  losDatos<SalidaMisRestaurantes>(await api.consultar(rosa, 'mis_restaurantes', { periodo }));
const elDe = (r: SalidaMisRestaurantes, id: string) => r.restaurantes.find((x) => x.id === id);
const elPaso = async (paso: string) =>
  losDatos<{ pasos: { paso: string; hecho: boolean }[] }>(
    await api.consultar(rosa, 'la_puesta_en_marcha'),
  ).pasos.find((p) => p.paso === paso)?.hecho;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  rosa = await api.entrar('rosa@ejemplo.estook.com');
  centro = await base.localPorCodigo('bar-centro');
  const [fila] = await sql<{ organizacion_id: string }>(
    'select organizacion_id from estook.local where id = $1',
    [centro],
  );
  organizacion = fila?.organizacion_id ?? '';
  await sql('update estook.organizacion set es_ejemplo = false where id = $1', [organizacion]);
  await sql('delete from estook.linea_de_cierre');
  await sql('delete from estook.cierre_de_caja where local_id = $1', [centro]);
  await sql('delete from estook.cifra_del_dia where local_id = $1', [centro]);
  await conElPlan('gestion');
  hoy = fechaOperativa((await lasCuentas('semana')).hoy);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Cuentas y el Panel', () => {
  it('sin ningún total no ha empezado, y el paso de ponerlo está sin hacer', async () => {
    const cuentas = await lasCuentas('semana');
    expect(cuentas).toMatchObject({ empezado: false, diasConTotal: 0, vendido: 0 });
    expect(await elPaso('total')).toBe(false);
    const { pasos } = losDatos<{ pasos: { paso: string }[] }>(
      await api.consultar(rosa, 'la_puesta_en_marcha'),
    );
    expect(pasos.map((p) => p.paso)).toEqual(['albaran', 'platos', 'equipo', 'total']);
  });

  it('puesto el de ayer: el Panel lo sabe caiga en la semana que caiga, y el paso se marca', async () => {
    losDatos(
      await api.ejecutar(rosa, 'poner_los_totales', {
        dias: [{ fecha: masDias(hoy, -1), total_centimos: 254_100 }],
      }),
    );
    const cuentas = await lasCuentas('semana');
    expect(cuentas.ultimos.map((d) => d.fecha)).toEqual([hoy, masDias(hoy, -1), masDias(hoy, -2)]);
    expect(cuentas.ultimos[1]).toMatchObject({ como: 'con_total', vendido: 231_000 });
    expect(cuentas).toMatchObject({ empezado: true, conTickets: false });
    expect(await elPaso('total')).toBe(true);
  });

  it('la semana pasada es la de lunes a domingo de antes', async () => {
    const pasada = await lasCuentas('semana_pasada');
    const lunes = masDias(fechaOperativa(elLunesDe(hoy)), -7);
    expect(pasada).toMatchObject({ desde: lunes, hasta: masDias(lunes, 6) });
    expect(pasada.dias.every((d) => d.fecha >= lunes && d.fecha <= masDias(lunes, 6))).toBe(true);
  });
});

describe('el Centro de control, con dos restaurantes', () => {
  beforeAll(async () => {
    const [nuevo] = await sql<{ id: string }>(
      `insert into estook.local (organizacion_id, codigo, nombre, territorio, regimen, zona_horaria,
                                 hora_de_corte, onboarding_terminado, onboarding_terminado_en)
       select organizacion_id, 'bar-norte', 'Bar Norte', territorio, regimen, zona_horaria,
              hora_de_corte, true, now()
         from estook.local where id = $1 returning id::text as id`,
      [centro],
    );
    norte = nuevo?.id ?? '';
    await sql(
      `insert into estook.membresia (persona_id, organizacion_id, local_id, alcance, rol)
       select p.id, $2, $1, 'local', 'gerente' from estook.persona p
        where p.correo = 'rosa@ejemplo.estook.com'`,
      [norte, organizacion],
    );
  });

  it('dice lo de ayer de cada uno y su plan; quien no ha empezado no sale como que le falta', async () => {
    const r = await elCentro();
    expect(r).toMatchObject({ deAyer: true, conElDeAyer: 1 });
    expect(elDe(r, centro)).toMatchObject({
      plan: 'Gestión',
      enGestion: true,
      totalesQueFaltan: 0,
    });
    expect(elDe(r, centro)?.ventas).toMatchObject({ valor: 231_000, cambio: null });
    expect(elDe(r, norte)?.ventas?.valor).toBeNull();
    expect(elDe(r, norte)?.atencion).toEqual([]);
  });

  it('a quien le falta su total se le dice de qué días, el primero de todo', async () => {
    await sql(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, origen)
       values ($1, $2::date, 100000, 'a_mano')`,
      [norte, masDias(hoy, -3)],
    );
    const suyo = elDe(await elCentro(), norte);
    expect(suyo?.totalesQueFaltan).toBe(2);
    expect(suyo?.atencion[0]).toMatchObject({ motivo: 'total', boton: 'Ponerlos' });
    expect(suyo?.atencion[0]?.que).toMatch(/^Faltan los totales del \S+ y del \S+$/);
  });

  it('un día que se marcó cerrado no falta, y no se vende «cero»: se sabe', async () => {
    await sql(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, origen, no_se_abrio)
       values ($1, $2::date, 0, 'a_mano', true)`,
      [norte, masDias(hoy, -1)],
    );
    const r = await elCentro();
    expect(r.conElDeAyer).toBe(2);
    expect(elDe(r, norte)?.ventas?.valor).toBe(0);
    expect(elDe(r, norte)?.totalesQueFaltan).toBe(1);
  });

  it('el género es lo comprado, el mismo que en Cuentas', async () => {
    const delMes = await lasCuentas('mes');
    const suyo = elDe(await elCentro('mes'), centro);
    // El día 1, ayer es del mes pasado y no hay nada que comparar.
    if (delMes.vendido > 0) expect(suyo?.genero).toBe(delMes.genero?.porciento);
    else expect(suyo?.genero).toBeNull();
  });

  it('no se compara lo que deja cada mesa: del total de un día no se saca', async () => {
    const enGestion = losDatos<SalidaComparar>(await api.consultar(rosa, 'comparar_restaurantes'));
    expect(enGestion.sePuede).not.toContain('ticket');
    expect(enGestion.sePuede).toContain('genero');
    await conElPlan('pro');
    const enPro = losDatos<SalidaComparar>(await api.consultar(rosa, 'comparar_restaurantes'));
    expect(enPro.sePuede).toContain('ticket');
    expect((await elCentro()).deAyer).toBe(false);
    await conElPlan('gestion');
  });
});

describe('el aviso de cada mañana', () => {
  const SECRETO = 'el-secreto-del-reloj-de-gestion';
  const latir = (dia: string) =>
    montarLaApi(base.bd, { ahora: () => new Date(`${dia}T07:10:00Z`) }).despachador.latir(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      SECRETO,
    );
  const suyos = async () =>
    losDatos<{ avisos: { tipo: string; titulo: string; ir: string | null }[] }>(
      await api.consultar(rosa, 'mis_avisos'),
    ).avisos;

  it('dice en qué local falta el total y lleva a ponerlo; ni informes ni caja de otro día', async () => {
    await sql('update estook.local set es_ejemplo = false where organizacion_id = $1', [
      organizacion,
    ]);
    await sql(
      `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
      [SECRETO],
    );
    await sql(
      `delete from estook.cierre_de_caja where local_id = $1 and fecha_operativa = $2::date`,
      [centro, masDias(hoy, -1)],
    );
    await sql(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, origen)
       values ($1, $2::date, 254100, 'a_mano')`,
      [centro, masDias(hoy, -2)],
    );
    await latir(hoy);
    const avisos = await suyos();
    expect(avisos.find((a) => a.titulo === 'Falta el total de ayer en Bar Centro')).toMatchObject({
      tipo: 'informe.dia',
      ir: '/?hacer=total',
    });
    for (const no of ['informe.semana', 'informe.mes', 'caja.otro_dia', 'google.nota']) {
      expect(avisos.map((a) => a.tipo)).not.toContain(no);
    }
  }, 60_000);
});

describe('los avisos y los planes que se contratan', () => {
  const susTipos = async () =>
    losDatos<SalidaMisAvisosElegidos>(await api.consultar(rosa, 'mis_avisos_elegidos')).avisos;

  it('lo que sale de cada venta no se elige, y el de cada mañana es el total', async () => {
    const enGestion = await susTipos();
    const tipos = enGestion.map((a) => a.tipo as string);
    for (const no of ['informe.semana', 'informe.mes', 'caja.descuadre', 'google.nota']) {
      expect(tipos).not.toContain(no);
    }
    expect(enGestion.find((a) => a.tipo === 'informe.dia')?.nombre).toBe('Falta el total del día');
    await conElPlan('pro');
    expect((await susTipos()).map((a) => a.tipo)).toContain('informe.semana');
    await conElPlan('gestion');
  });

  it('Gestión y Pro se contratan; Esencial y Pay, todavía no', async () => {
    const { seContratan } = losDatos<{ seContratan: string[] }>(
      await api.consultar(null, 'como_se_entra'),
    );
    expect([...seContratan].sort()).toEqual(['gestion', 'pro']);
  });
});
