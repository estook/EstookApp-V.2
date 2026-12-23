import { afterAll, beforeAll, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarLaApi, type ApiDePrueba } from './despachador.ts';
import {
  barrer,
  contarLoQueSalio,
  instalarLasHuellas,
  lasOperaciones,
  recogerLoDeLaVictima,
  type LaVictima,
} from './el-barrido.ts';
import { montarUnaCaja, montarUnServicio, type UnaCaja } from './un-servicio-de-verdad.ts';

/**
 * **La gerente de un local no lee ni toca nada de otro local de su misma cadena** (la Auditoría 3, M2).
 *
 * Grupo Costa tiene seis locales. Vera es gerente de uno, Bar Ribera; Bar Puerto es de la misma empresa
 * y no es suyo. Elena (la dirección) monta en Bar Puerto un servicio de verdad, y Vera lanza cada
 * operación con los ids de Bar Puerto: primero con su sesión de Estook y después desde la caja de su
 * local, con su PIN.
 *
 * **Lo que sí comparte la cadena** no cuenta: la organización, sus personas y lo que es de toda ella
 * (G2 y G3, de la Auditoría 3, ya lo cierran para quien no es de toda la empresa, con su prueba). Aquí
 * cuenta lo que tiene el local: su carta, su almacén, su sala, su caja, sus reservas y sus clientes.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let suCaja: UnaCaja;
let victima: LaVictima;

const ELENA = 'elena@ejemplo.estook.com'; // dirección de Grupo Costa
const LUIS = 'luis@ejemplo.estook.com'; // jefe de cocina de Bar Puerto
const VERA = 'vera@ejemplo.estook.com'; // gerente de Bar Ribera

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), almacen: almacenEnMemoria() });
  await montarUnServicio(api, base, {
    local: 'bar-puerto',
    gerente: ELENA,
    sala: ELENA,
    trabajador: LUIS,
    series: 'BP',
  });
  suCaja = await montarUnaCaja(api, base, { local: 'bar-ribera', quien: VERA, series: 'BR' });
  await instalarLasHuellas(base.bd);
  const barPuerto = await base.localPorCodigo('bar-puerto');
  const [org] = await q(`select organizacion_id::text as id from estook.local where id = $1`, [
    barPuerto,
  ]);
  victima = await recogerLoDeLaVictima(q, {
    org: String(org?.['id']),
    local: barPuerto,
    soloElLocal: true,
  });
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('Bar Puerto tiene de todo, y lo de la empresa entera no cuenta como suyo', () => {
  for (const tabla of [
    'estook.terminal',
    'estook.cuenta',
    'estook.cobro',
    'facturacion.documento',
    'estook.reserva',
    'estook.cliente_del_local',
    'estook.espera',
    'estook.fichaje',
    'estook.solicitud_de_vacaciones',
  ])
    expect(victima.porTabla.get(tabla)?.length ?? 0, tabla).toBeGreaterThan(0);
  expect(victima.porTabla.has('estook.organizacion')).toBe(false);
  expect(victima.porTabla.has('estook.persona')).toBe(false);
});

it('con su sesión, la gerente de Bar Ribera no lee ni toca nada de Bar Puerto', async () => {
  let token = await api.entrar(VERA);
  const salio = await barrer({
    q,
    victima,
    quien: 'Vera en Estook',
    operaciones: lasOperaciones(),
    lanzar: (op, entrada) =>
      op.tipo === 'consulta'
        ? api.consultar(token, op.nombre, entrada as Record<string, string>)
        : api.ejecutar(token, op.nombre, entrada),
    despues: async () => {
      if ((await api.consultar(token, 'quien_soy', {})).estado !== 'ok')
        token = await api.entrar(VERA);
    },
  });
  contarLoQueSalio('Vera en Estook', salio);
  expect(salio.pasaron.length).toBeGreaterThan(100);
  expect(salio.hallazgos).toEqual([]);
}, 3_600_000);

it('desde la caja de su local, con su PIN, tampoco', async () => {
  let token = await suCaja.enLaCaja(VERA);
  const salio = await barrer({
    q,
    victima,
    quien: 'la caja de Bar Ribera',
    operaciones: lasOperaciones().filter((o) => o.enElTpv),
    lanzar: (op, entrada) =>
      op.tipo === 'consulta'
        ? api.consultar(token, op.nombre, entrada as Record<string, string>)
        : api.ejecutar(token, op.nombre, entrada),
    despues: async () => {
      if ((await api.consultar(token, 'la_caja', {})).estado !== 'ok')
        token = await suCaja.enLaCaja(VERA);
    },
  });
  contarLoQueSalio('La caja de Bar Ribera', salio);
  expect(salio.pasaron.length).toBeGreaterThan(30);
  expect(salio.hallazgos).toEqual([]);
}, 3_600_000);
