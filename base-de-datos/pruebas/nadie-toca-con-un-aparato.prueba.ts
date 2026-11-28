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
} from './el-barrido.ts';
import { montarUnaCaja, montarUnServicio, type UnaCaja } from './un-servicio-de-verdad.ts';

/**
 * **Un aparato de otra empresa no lee ni toca nada de Bar Centro** (la Auditoría 3, M2).
 *
 * El barrido de siempre ataca con la sesión de una persona, y las operaciones solo del TPV le contestan
 * «sin permiso» antes de mirar nada. Aquí ataca **la caja vinculada de Bar Ribera** (Grupo Costa), con
 * el PIN de Vera y su caja abierta, y lanza **cada operación que vale en un aparato** —y las que no
 * piden sesión— con los ids de Bar Centro.
 *
 * Bar Centro tiene un servicio de verdad: su caja y su comandero vinculados, la caja abierta, una mesa
 * cobrada con su ticket y una devolución, otra en cocina, una reserva con su cliente alérgico, uno en
 * espera, una foto en el almacén de ficheros y la nómina de Sara.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let atacante: UnaCaja;

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';
const VERA = 'vera@ejemplo.estook.com';

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), almacen: almacenEnMemoria() });
  await montarUnServicio(api, base, {
    local: 'bar-centro',
    gerente: ROSA,
    sala: SARA,
    trabajador: SARA,
    series: 'BC',
  });
  atacante = await montarUnaCaja(api, base, { local: 'bar-ribera', quien: VERA, series: 'GC' });
  await instalarLasHuellas(base.bd);
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('la caja de otra empresa, con su PIN, no lee ni toca nada de Bar Centro', async () => {
  const barCentro = await base.localPorCodigo('bar-centro');
  const [org] = await q(`select organizacion_id::text as id from estook.local where id = $1`, [
    barCentro,
  ]);
  const victima = await recogerLoDeLaVictima(q, {
    org: String(org?.['id']),
    local: barCentro,
    soloElLocal: false,
  });
  // Lo que antes no llegaba a tener la víctima, y ahora sí.
  for (const tabla of [
    'estook.terminal',
    'estook.turno_de_caja',
    'estook.cuenta',
    'estook.linea_de_cuenta',
    'estook.cobro',
    'facturacion.documento',
    'estook.reserva',
    'estook.cliente_del_local',
    'estook.espera',
    'estook.documento_de_persona',
  ])
    expect(victima.porTabla.get(tabla)?.length ?? 0, tabla).toBeGreaterThan(0);

  let token = await atacante.enLaCaja(VERA);
  const todas = lasOperaciones();

  const enElAparato = await barrer({
    q,
    victima,
    quien: 'la caja de Bar Ribera',
    operaciones: todas.filter((o) => o.enElTpv),
    lanzar: (op, entrada) =>
      op.tipo === 'consulta'
        ? api.consultar(token, op.nombre, entrada as Record<string, string>)
        : api.ejecutar(token, op.nombre, entrada),
    // «Bloquear», cerrar la caja…: si el aparato se ha quedado sin nadie, Vera vuelve a teclear su PIN.
    despues: async () => {
      if ((await api.consultar(token, 'la_caja', {})).estado !== 'ok')
        token = await atacante.enLaCaja(VERA);
    },
  });
  // Sin sesión: la web de reservas, «Pide tu factura», vincular con un código…
  const sinSesion = await barrer({
    q,
    victima,
    quien: 'sin sesión',
    operaciones: todas.filter((o) => o.sinSesion),
    lanzar: (op, entrada) =>
      op.tipo === 'consulta'
        ? api.consultar(null, op.nombre, entrada as Record<string, string>)
        : api.ejecutar(null, op.nombre, entrada),
  });

  contarLoQueSalio('Con un aparato', enElAparato);
  contarLoQueSalio('Sin sesión', sinSesion);
  // Que el barrido ha llegado a algo: sin operaciones que pasen, no probaría nada.
  expect(enElAparato.pasaron.length).toBeGreaterThan(30);
  expect([...enElAparato.hallazgos, ...sinSesion.hallazgos]).toEqual([]);
}, 3_600_000);
