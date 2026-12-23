import { afterAll, beforeAll, expect, it } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import {
  HOY,
  barrer,
  contarLoQueSalio,
  generar,
  instalarLasHuellas,
  lasOperaciones,
  recogerLoDeLaVictima,
  type LaVictima,
  type LoQueSalio,
} from './el-barrido.ts';
import { montarUnServicio } from './un-servicio-de-verdad.ts';

/**
 * **Nada de un negocio se lee ni se toca desde otro** (la auditoría del 20-oct, decisión 0101; la
 * Auditoría 3, M2).
 *
 * Las demás pruebas de permisos miran caso a caso lo que se sabe que hay que mirar. Esta mira **todas
 * las operaciones de la API** —y las que se añadan mañana sin acordarse de ella— con las entradas que
 * salen de su propio esquema, como haría alguien que prueba a ver qué pasa:
 *
 *   1 · Bar Centro tiene un servicio de verdad (`un-servicio-de-verdad.ts`: caja, mesas cobradas,
 *       devolución, reservas, clientes, una foto y una nómina en el almacén de ficheros), y Rosa lo
 *       llena de todo lo demás lanzando cada comando.
 *   2 · Elena (dirección de Grupo Costa) y Vera (gerente de Bar Ribera), dentro de sus locales, lanzan
 *       cada consulta y cada comando **con los ids de Bar Centro**. Lo que contestan no puede llevar
 *       ningún id de Bar Centro, y ninguna fila que sea de Bar Centro puede cambiar ni nacer —tampoco
 *       una contraseña, una sesión o un aparato—.
 *
 * Con un aparato del TPV ataca `nadie-toca-con-un-aparato`; entre dos locales de una misma cadena,
 * `nadie-toca-lo-de-otro-local`; y lo que ve cada rol dentro de su local, `cada-rol-ve-lo-suyo`.
 */

let base: BaseDePrueba;
let api: ApiDePrueba;

const VICTIMA = 'rosa@ejemplo.estook.com';
const ATACANTES = ['elena@ejemplo.estook.com', 'vera@ejemplo.estook.com'];

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), almacen: almacenEnMemoria() });
  await montarUnServicio(api, base, {
    local: 'bar-centro',
    gerente: VICTIMA,
    sala: 'sara@ejemplo.estook.com',
    trabajador: 'sara@ejemplo.estook.com',
    series: 'BC',
  });
  await instalarLasHuellas(base.bd);
}, 300_000);

afterAll(async () => {
  await base.cerrar();
});

it('desde otra organización, nada de Bar Centro se lee ni se toca', async () => {
  const barCentro = await base.localPorCodigo('bar-centro');
  const [org] = await q(`select organizacion_id::text as id from estook.local where id = $1`, [
    barCentro,
  ]);
  const donde = { org: String(org?.['id']), local: barCentro, soloElLocal: false };

  // 1 · Que Bar Centro tenga de todo. Lo principal, a mano y con entradas buenas…
  const rosa = await api.entrar(VICTIMA);
  const marcos = (
    await q(`select id::text from estook.persona where correo = 'marcos@ejemplo.estook.com'`)
  )[0]?.['id'];
  for (const [nombre, entrada] of [
    ['escribir_en_el_tablon', { texto: 'Nota de Bar Centro' }],
    ['crear_canal', { nombre: 'Barra de Bar Centro', personas: [marcos] }],
    [
      'crear_producto',
      {
        nombre: 'Harina de Bar Centro',
        unidad_de_uso: 'kg',
        cantidad_inicial: 5,
        precio_centimos: 90,
      },
    ],
    ['crear_proveedor', { nombre: 'Proveedor de Bar Centro' }],
    [
      'crear_platos',
      { seccion_id: null, platos: [{ nombre: 'Plato de Bar Centro', precio_centimos: 1200 }] },
    ],
    ['cerrar_la_caja', { fecha: HOY, total_centimos: 10_000 }],
  ] as const) {
    const r = await api.ejecutar(rosa, nombre, entrada);
    expect(r.estado, `${nombre}: ${JSON.stringify(r)}`).toBe('ok');
  }
  let victima: LaVictima = await recogerLoDeLaVictima(q, donde);
  const canal = victima.porTabla.get('estook.canal')?.[0];
  expect(
    (await api.ejecutar(rosa, 'escribir_en_el_chat', { canal_id: canal, texto: 'Hola' })).estado,
  ).toBe('ok');
  // …y lo demás, lanzando cada comando con sus propios ids. Menos cambiar el enlace de la carta (0196):
  // la carta es pública —es lo que ve quien escanea el QR—, y con un enlace inventado por la prueba
  // («2026-12-14») los atacantes, que inventan los mismos, la leerían como cualquier cliente.
  for (let vuelta = 1; vuelta <= 2; vuelta++) {
    for (const op of lasOperaciones()) {
      if (
        op.tipo !== 'comando' ||
        /borrar|quitar|retirar|cancelar|descartar|anular|salir|poner_clave_a|regenerar_pin|cambiar_el_enlace/.test(
          op.nombre,
        )
      )
        continue;
      try {
        await api.ejecutar(rosa, op.nombre, generar('', op.entrada, victima));
      } catch {
        /* lo que falle aquí no importa: solo se siembra */
      }
    }
    victima = await recogerLoDeLaVictima(q, donde);
  }
  // Sin víctima con datos, el barrido no probaría nada. Y lo del servicio, que antes no tenía.
  expect(victima.ids.size).toBeGreaterThan(50);
  for (const tabla of [
    'estook.cobro',
    'facturacion.documento',
    'estook.reserva',
    'estook.cliente_del_local',
    'estook.documento_de_persona',
    'estook.fichaje',
    'estook.solicitud_de_vacaciones',
  ])
    expect(victima.porTabla.get(tabla)?.length ?? 0, tabla).toBeGreaterThan(0);

  // 2 · Cada atacante, dentro de su local, lanza cada operación con los ids de Bar Centro.
  let salio: LoQueSalio | undefined;
  for (const correo of ATACANTES) {
    let token = await api.entrar(correo);
    const dentro = async () => {
      const suyos = await api.consultar(token, 'mis_locales', {});
      const uno = suyos.estado === 'ok' ? (suyos.datos as { id: string }[])[0] : undefined;
      if (uno) await api.ejecutar(token, 'cambiar_de_contexto', { local_id: uno.id });
    };
    await dentro();
    salio = await barrer({
      q,
      victima,
      quien: correo,
      operaciones: lasOperaciones(),
      lanzar: (op, entrada) =>
        op.tipo === 'consulta'
          ? api.consultar(token, op.nombre, entrada as Record<string, string>)
          : api.ejecutar(token, op.nombre, entrada),
      // ¿Sigue valiendo su sesión, y dentro de su local? Si no, se vuelve a entrar.
      despues: async () => {
        const yo = await api.consultar(token, 'quien_soy', {});
        if (yo.estado !== 'ok') {
          token = await api.entrar(correo);
          await dentro();
        } else if (((yo.datos as { local?: unknown } | null)?.local ?? null) === null) {
          await dentro();
        }
      },
      ...(salio ? { salio } : {}),
    });
  }
  if (!salio) throw new Error('No ha atacado nadie');
  contarLoQueSalio('Desde otra empresa', salio);
  expect(salio.hallazgos).toEqual([]);
}, 3_600_000);
