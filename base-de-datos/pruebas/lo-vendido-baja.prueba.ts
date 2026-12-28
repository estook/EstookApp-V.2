import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import type { ElLoteEntero } from '../../servidor/aplicacion/consultas/appcc-sanidad.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **M20 · 1 · Lo vendido baja del almacén** (decisión 0149, migración 0121), contra la base y con el
 * Verifacti de mentira. Cobra una camarera, que no lleva Almacén:
 *
 *   · cobrar resta el escandallo de cada plato, tal cual, con su coste congelado; el plato sin
 *     escandallo cuenta en dinero y no resta nada
 *   · el mismo cobro dos veces no resta dos veces
 *   · si restar falla, el cobro sigue, y el siguiente cobro lo vuelve a intentar
 *   · el ticket anulado devuelve todo; «Se cobró de más» devuelve lo suyo; «Mal hecho», nada
 *   · «Sacar género» ya no deja apuntar lo vendido ni lo cocinado
 *   · Cobros cuenta por el día del cobro, no por el de la caja (lección 277)
 *   · Por producto y Vendidos sin escandallo dicen lo cobrado, al céntimo
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-de-lo-vendido';
const UN_DIA = 24 * 60 * 60 * 1000;
/** El reloj de la API: la caja se abre hace cinco días y se cobra hoy (lección 277). */
let ahora = new Date(Date.now() - 5 * UN_DIA);

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
let carne: string;
let cebolla: string;
const plato: Record<string, string> = {};
const mesas: string[] = [];

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

/** Lo que hay en la cámara de un producto, según la última línea de su libro. */
async function loQueHay(productoId: string): Promise<number> {
  const [fila] = await comoDuena<{ cantidad: string }>(
    'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
    [productoId],
  );
  return Number(fila?.cantidad ?? 0);
}

/** Abre una mesa, pide y la cobra entera con tarjeta. Devuelve el cobro y su ticket. */
async function cobrarUnaMesa(
  mesa: number,
  platos: { nombre: string; cantidad?: number }[],
  total: number,
): Promise<{ cobroId: string; documentoId: string; numero: string }> {
  const cuenta = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesas[mesa],
      personas: 2,
    }),
  );
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: platos.map((p) => ({
        id: crypto.randomUUID(),
        plato_id: plato[p.nombre],
        pase: 1,
        cantidad: p.cantidad ?? 1,
      })),
    }),
  );
  const cobroId = crypto.randomUUID();
  const hecho = losDatos<{ documentoId: string; numero: string }>(
    await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
      cobro_id: cobroId,
      cuenta_id: cuenta,
      que: 'toda',
      importe: total,
      pagos: [{ forma: 'tarjeta', importe: total }],
    }),
  );
  return { cobroId, documentoId: hecho.documentoId, numero: hecho.numero };
}

/** Hacienda dice «Correcto» de un documento, y el reloj lo lee. */
async function correcto(numero: string): Promise<void> {
  const registro = verifacti.registros.find(
    (x) => x.numero === numero.slice(-6) && numero.startsWith(x.serie) && x.operacion === 'Alta',
  );
  if (registro === undefined) throw new Error(`Verifacti no tiene el alta de ${numero}`);
  verifacti.decirHacienda(registro.uuid, 'Correcto');
  ahora = new Date(ahora.getTime() + 3 * 60 * 1000);
  await api.despachador.repasarDocumentos(
    { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
    SECRETO_DEL_RELOJ,
  );
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifacti, ahora: () => ahora });
  barCentro = await base.localPorCodigo('bar-centro');

  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const entrada = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, ahora),
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-LV',
      factura: 'F-LV',
      rectificativa: 'R-LV',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosaEnEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  rosaEnEstook = await api.entrar(ROSA);

  // El género: 5 kg de carne a 12 €/kg, y 2 kg de cebolla a 2 €/kg.
  carne = losDatos<{ productoId: string }>(
    await api.ejecutar(rosaEnEstook, 'crear_producto', {
      nombre: 'Carne de hamburguesa M20',
      formato: 'Kilo',
      factor: 1000,
      unidad_de_uso: 'g',
      precio_centimos: 1200,
      cantidad_inicial: 5000,
    }),
  ).productoId;
  cebolla = losDatos<{ productoId: string }>(
    await api.ejecutar(rosaEnEstook, 'crear_producto', {
      nombre: 'Cebolla M20',
      formato: 'Kilo',
      factor: 1000,
      unidad_de_uso: 'g',
      precio_centimos: 200,
      cantidad_inicial: 2000,
    }),
  ).productoId;

  // La carta: la hamburguesa, a 12,00 €, con su escandallo; el pulpo, a 16,50 €, sin él.
  const { seccionId } = losDatos<{ seccionId: string }>(
    await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: 'Principales M20' }),
  );
  const creados = losDatos<{ creados: { platoId: string }[] }>(
    await api.ejecutar(rosaEnEstook, 'crear_platos', {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Hamburguesa M20', precio_centimos: 1200 },
        { nombre: 'Pulpo M20', precio_centimos: 1650 },
      ],
    }),
  ).creados;
  plato['Hamburguesa'] = creados[0]?.platoId ?? '';
  plato['Pulpo'] = creados[1]?.platoId ?? '';
  losDatos(
    await api.ejecutar(rosaEnEstook, 'guardar_ficha', {
      plato_id: plato['Hamburguesa'],
      version: 0,
      lineas: [
        { producto_id: carne, cantidad: 180, unidad: 'g' },
        { producto_id: cebolla, cantidad: 40, unidad: 'g' },
      ],
      pasos: [],
    }),
  );

  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(await enLaCaja(ROSA), 'crear_zona_de_sala', { nombre: 'Salón M20' }),
  );
  for (const nombre of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
    mesas.push(
      losDatos<{ mesaId: string }>(
        await api.ejecutar(await enLaCaja(ROSA), 'crear_mesa', {
          zona_id: zonaId,
          nombre,
          plazas: 4,
        }),
      ).mesaId,
    );
  }
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  // La caja se abrió hace cinco días y sigue abierta: desde aquí, se cobra hoy.
  ahora = new Date(Date.now());
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

let primero: { cobroId: string; documentoId: string };

describe('cobrar resta del almacén', () => {
  it('dos hamburguesas y un pulpo: resta lo que pide el escandallo; el pulpo, nada', async () => {
    primero = await cobrarUnaMesa(
      0,
      [{ nombre: 'Hamburguesa', cantidad: 2 }, { nombre: 'Pulpo' }],
      4050,
    );
    // 2 × 180 g de carne y 2 × 40 g de cebolla: lo que pide el escandallo (0150).
    expect(await loQueHay(carne)).toBe(4640);
    expect(await loQueHay(cebolla)).toBe(1920);

    const movimientos = await comoDuena<{
      tipo: string;
      origen: string;
      cantidad: string;
      motivo: string;
      persona: string | null;
    }>(
      `select m.tipo::text as tipo, m.origen, m.cantidad::text as cantidad, m.motivo,
              p.correo as persona
         from estook.movimiento_de_stock m left join estook.persona p on p.id = m.persona_id
        where m.referencia ->> 'cobro' = $1 order by m.producto_id = $2 desc`,
      [primero.cobroId, carne],
    );
    expect(movimientos).toEqual([
      {
        tipo: 'consumo',
        origen: 'venta',
        cantidad: '-360.0000',
        motivo: 'Vendido · Mesa 1',
        persona: SARA,
      },
      {
        tipo: 'consumo',
        origen: 'venta',
        cantidad: '-80.0000',
        motivo: 'Vendido · Mesa 1',
        persona: SARA,
      },
    ]);

    const bajadas = await comoDuena<{
      nombre: string;
      estado: string;
      coste: string | null;
      importe: number;
    }>(
      `select nombre, estado, coste_milesimas::text as coste, importe_centimos as importe
         from estook.linea_bajada where cobro_id = $1 order by nombre`,
      [primero.cobroId],
    );
    // 360 g × 1.200 milésimas + 80 g × 200 milésimas = 448.000 milésimas: 4,48 €.
    expect(bajadas).toEqual([
      { nombre: 'Hamburguesa M20', estado: 'bajada', coste: '448000', importe: 2400 },
      { nombre: 'Pulpo M20', estado: 'sin_escandallo', coste: null, importe: 1650 },
    ]);
    const [cola] = await comoDuena<{ n: number }>(
      'select count(*)::int as n from estook.lo_vendido_por_bajar where local_id = $1',
      [barCentro],
    );
    expect(cola?.n).toBe(0);
  });

  it('el mismo cobro otra vez no resta otra vez', async () => {
    const [cuenta] = await comoDuena<{ cuenta_id: string }>(
      'select cuenta_id::text as cuenta_id from estook.cobro where id = $1',
      [primero.cobroId],
    );
    const otraVez = losDatos<{ yaEstaba: boolean }>(
      await api.ejecutar(await enLaCaja(SARA), 'cobrar', {
        cobro_id: primero.cobroId,
        cuenta_id: cuenta?.cuenta_id,
        que: 'toda',
        importe: 4050,
        pagos: [{ forma: 'tarjeta', importe: 4050 }],
      }),
    );
    expect(otraVez.yaEstaba).toBe(true);
    expect(await loQueHay(carne)).toBe(4640);
  });

  it('si restar falla, el cobro sigue; y el siguiente cobro lo vuelve a intentar', async () => {
    // Se le quita al sistema el permiso de apuntar lo vendido: restar falla.
    await comoDuena('drop policy movimiento_lo_vendido on estook.movimiento_de_stock');
    const atascado = await cobrarUnaMesa(1, [{ nombre: 'Hamburguesa' }], 1200);
    expect(atascado.documentoId).toBeTruthy();
    expect(await loQueHay(carne)).toBe(4640);
    const [enCola] = await comoDuena<{ intentos: number; ultimo_fallo: string | null }>(
      'select intentos, ultimo_fallo from estook.lo_vendido_por_bajar where cobro_id = $1',
      [atascado.cobroId],
    );
    expect(enCola?.intentos).toBe(1);
    expect(enCola?.ultimo_fallo).toBeTruthy();

    // Vuelve el permiso, y el siguiente cobro hace lo suyo y lo que quedaba.
    await comoDuena(
      `create policy movimiento_lo_vendido on estook.movimiento_de_stock
         for insert with check (tipo = 'consumo' and origen = 'venta' and estook.es_el_sistema())`,
    );
    await cobrarUnaMesa(2, [{ nombre: 'Hamburguesa' }], 1200);
    expect(await loQueHay(carne)).toBe(4640 - 180 - 180);
    const [vacia] = await comoDuena<{ n: number }>(
      'select count(*)::int as n from estook.lo_vendido_por_bajar where local_id = $1',
      [barCentro],
    );
    expect(vacia?.n).toBe(0);
  });
});

describe('lo que vuelve', () => {
  it('el ticket anulado devuelve todo lo que restó, a sus lotes', async () => {
    const antes = { carne: await loQueHay(carne), cebolla: await loQueHay(cebolla) };
    const { cobroId, documentoId, numero } = await cobrarUnaMesa(
      3,
      [{ nombre: 'Hamburguesa', cantidad: 2 }],
      2400,
    );
    expect(await loQueHay(carne)).toBe(antes.carne - 360);
    // Anular es para lo que Hacienda ya tiene.
    await correcto(numero);
    losDatos(
      await api.ejecutar(rosaEnEstook, 'anular_el_documento', {
        documento_id: documentoId,
        motivo: 'Se cobró la mesa que no era',
      }),
    );
    expect(await loQueHay(carne)).toBe(antes.carne);
    expect(await loQueHay(cebolla)).toBe(antes.cebolla);
    const [anula] = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.movimiento_de_stock
        where referencia ->> 'cobro' = $1 and referencia ? 'anula'`,
      [cobroId],
    );
    expect(anula?.n).toBe(2);
  });

  it('«Se cobró de más» devuelve lo suyo; «Mal hecho», nada', async () => {
    const antes = await loQueHay(carne);
    const { documentoId } = await cobrarUnaMesa(4, [{ nombre: 'Hamburguesa', cantidad: 3 }], 3600);
    expect(await loQueHay(carne)).toBe(antes - 540);

    // Se cobraron tres y se sirvieron dos: la tercera no salió de la cocina y vuelve.
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'devolver_el_documento', {
        documento_id: documentoId,
        que: 'partes',
        partes: [{ linea: 0, cantidad: 1 }],
        motivo: 'de_mas',
      }),
    );
    expect(await loQueHay(carne)).toBe(antes - 360);

    // Otra salió mal y se devuelve el dinero: esa sí se gastó.
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'devolver_el_documento', {
        documento_id: documentoId,
        que: 'partes',
        partes: [{ linea: 0, cantidad: 1 }],
        motivo: 'mal_hecho',
      }),
    );
    expect(await loQueHay(carne)).toBe(antes - 360);
  });
});

describe('la cola de lo vendido, solo del sistema (0125, de la auditoría de la Ampliación)', () => {
  it('quien cobra no la escribe ni la vacía saltándose la API; el cobro, sí', async () => {
    const sara = await base.personaPorCorreo(SARA);
    // Un cobro de verdad de este local (los de arriba): la fila de la cola apunta a él.
    const [deVerdad] = await comoDuena<{ id: string }>(
      `select id::text as id from estook.cobro where local_id = $1 limit 1`,
      [barCentro],
    );
    const cobro = deVerdad?.id ?? '';
    expect(cobro).not.toBe('');
    await expect(
      base.comoPersona(sara, () =>
        base.bd.query(
          `insert into estook.lo_vendido_por_bajar (local_id, que, cobro_id)
           values ($1, 'cobro', $2)`,
          [barCentro, cobro],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
    // Una fila de verdad, puesta como el sistema: Sara la ve pero no la puede borrar.
    await base.bd.query(
      `insert into estook.lo_vendido_por_bajar (local_id, que, cobro_id) values ($1, 'cobro', $2)`,
      [barCentro, cobro],
    );
    const borradas = await base.comoPersona(sara, () =>
      base.bd.query(`delete from estook.lo_vendido_por_bajar where cobro_id = $1 returning 1`, [
        cobro,
      ]),
    );
    expect(borradas.rows).toHaveLength(0);
    const vistas = await base.comoPersona(sara, () =>
      base.bd.query(`select 1 from estook.lo_vendido_por_bajar where cobro_id = $1`, [cobro]),
    );
    expect(vistas.rows).toHaveLength(1);
    await base.bd.query(`delete from estook.lo_vendido_por_bajar where cobro_id = $1`, [cobro]);
  });
});

describe('sacar género, sin contar dos veces', () => {
  it('ya no deja apuntar lo vendido ni lo cocinado; una merma, sí', async () => {
    const yo = losDatos<{ local: { loVendidoBaja?: boolean } }>(
      await api.consultar(rosaEnEstook, 'quien_soy', {}),
    );
    expect(yo.local.loVendidoBaja).toBe(true);
    for (const por_que of ['gastado', 'vendido']) {
      const fallo = await api.ejecutar(rosaEnEstook, 'apuntar_salida', {
        producto_id: carne,
        cuanto: 100,
        por_que,
      });
      expect(elFallo(fallo)).toBe('faltan_datos');
      expect(JSON.stringify(fallo)).toContain('ya lo resta cada cobro');
    }
    losDatos(
      await api.ejecutar(rosaEnEstook, 'apuntar_salida', {
        producto_id: carne,
        cuanto: 100,
        por_que: 'traspaso',
      }),
    );
  });
});

describe('lo que se lee', () => {
  it('Cobros cuenta por el día del cobro, aunque la caja se abriera otro día (lección 277)', async () => {
    // La caja se abrió hace cinco días y sigue abierta: lo cobrado hoy es de hoy.
    const [caja] = await comoDuena<{ dias: number }>(
      `select (current_date - fecha_operativa)::int as dias from estook.turno_de_caja
        where local_id = $1 and cerrada_en is null`,
      [barCentro],
    );
    expect(caja?.dias).toBeGreaterThanOrEqual(4);
    const hoy = losDatos<{ totales: { cobros: number; tarjeta: number } }>(
      await api.consultar(rosaEnEstook, 'los_cobros', { dias: '1' }),
    );
    // Las cinco mesas cobradas hoy, sin la de 24,00 € que se anuló (0214), menos las dos hamburguesas
    // devueltas de la mesa 4: lo devuelto resta de su forma de pago (0213).
    expect(hoy.totales.cobros).toBe(4);
    expect(hoy.totales.tarjeta).toBe(4050 + 1200 + 1200 + 3600 - 2400);
  });

  it('Por producto dice lo cobrado, al céntimo, y su coste de aquel día', async () => {
    const r = losDatos<{
      conCoste: boolean;
      productos: {
        nombre: string;
        uds: number;
        ventas: number;
        coste: number | null;
        sinEscandallo: boolean;
      }[];
      ventas: number;
      coste: number | null;
      ventasConCoste: number | null;
      foodCost: number | null;
      sinEscandallo: number;
    }>(await api.consultar(rosaEnEstook, 'lo_vendido_por_producto', { dias: '1' }));
    expect(r.conCoste).toBe(true);
    const hamburguesa = r.productos.find((p) => p.nombre === 'Hamburguesa M20');
    const pulpo = r.productos.find((p) => p.nombre === 'Pulpo M20');
    // 2 + 1 + 1 + 2 + 3 hamburguesas cobradas; las 2 del ticket anulado no cuentan, y de las 3 de la mesa
    // 4 se devolvieron 2 («de más» y «mal hecha»): 9 − 2 − 2 = 5 (la Auditoría 3, 16.1).
    expect(hamburguesa?.uds).toBe(5);
    expect(pulpo).toMatchObject({ uds: 1, coste: null, sinEscandallo: true });
    // La tabla suma exactamente su total.
    expect(r.ventas).toBe(r.productos.reduce((s, p) => s + p.ventas, 0));
    expect(r.sinEscandallo).toBe(1);
    // Cada hamburguesa costó 180 g × 12 €/kg + 40 g × 2 €/kg = 2,24 €. Salieron 9, volvieron las 2 del
    // ticket anulado y la «cobrada de más»; la «mal hecha» se cocinó: 9 − 2 − 1 = 6.
    expect(hamburguesa?.coste).toBe(6 * 224);
  });

  it('Almacén › Ventas: una fila por producto, y en qué platos (0203)', async () => {
    interface Ventas {
      platos: number;
      productos: {
        id: string;
        cantidad: number;
        vendidos: number;
        valorCentimos?: number | null;
        platos: { nombre: string; cantidad: number; vendidos: number }[];
      }[];
    }
    const deRosa = losDatos<Ventas>(
      await api.consultar(rosaEnEstook, 'ventas_del_almacen', { cuando: 'hoy' }),
    );
    // Las mismas 6 que en «Por producto»: 9 cobradas, menos las 2 del ticket anulado y la «de más». La
    // «mal hecha» se cocinó y sigue contando.
    expect(deRosa.platos).toBe(6);
    expect(deRosa.productos.find((p) => p.id === carne)).toMatchObject({
      cantidad: 1080,
      vendidos: 6,
      valorCentimos: 1296,
      platos: [{ nombre: 'Hamburguesa M20', cantidad: 1080, vendidos: 6 }],
    });
    // La carne vale más que la cebolla, y va delante.
    expect(deRosa.productos.map((p) => p.id)).toEqual([carne, cebolla]);
    // Y cuadra con el libro: lo que ha bajado por ventas, menos lo que ha vuelto.
    const [libro] = await comoDuena<{ neto: string }>(
      `select (-sum(cantidad))::text as neto from estook.movimiento_de_stock
        where producto_id = $1 and tipo = 'consumo' and origen = 'venta'`,
      [carne],
    );
    expect(Number(libro?.neto)).toBe(1080);

    // Un cocinero ve cuánto, y ni un euro.
    const marcos = await api.entrar('marcos@ejemplo.estook.com');
    losDatos(await api.ejecutar(marcos, 'cambiar_de_contexto', { local_id: barCentro }));
    const deMarcos = losDatos<Ventas>(
      await api.consultar(marcos, 'ventas_del_almacen', { cuando: 'hoy' }),
    );
    expect(deMarcos.productos.find((p) => p.id === carne)?.cantidad).toBe(1080);
    expect(JSON.stringify(deMarcos)).not.toContain('valorCentimos');
    // Ayer no se vendió nada.
    expect(
      losDatos<Ventas>(await api.consultar(rosaEnEstook, 'ventas_del_almacen', { cuando: 'ayer' })),
    ).toMatchObject({ platos: 0, productos: [] });
  });

  it('Movimientos, sin lo que restan las ventas; y «Por cobro», solo eso (0203)', async () => {
    const tipos = async (entrada: Record<string, string>) =>
      losDatos<{ movimientos: { tipo: string; cobro?: string }[] }>(
        await api.consultar(rosaEnEstook, 'mis_movimientos', { limite: '200', ...entrada }),
      ).movimientos;
    const sinVentas = await tipos({ sin_ventas: 'si' });
    expect(sinVentas.length).toBeGreaterThan(0);
    expect(sinVentas.some((m) => m.tipo === 'consumo' || m.cobro !== undefined)).toBe(false);
    const ventas = await tipos({ tipo: 'venta' });
    expect(ventas.every((m) => m.cobro !== undefined)).toBe(true);
    // Entre las dos está todo el libro: no se pierde ninguna línea.
    expect(sinVentas.length + ventas.length).toBe((await tipos({})).length);
  });

  it('Vendidos sin escandallo: el pulpo, y deja de salir al crearle uno', async () => {
    const antes = losDatos<{ platos: { nombre: string; uds: number }[] }>(
      await api.consultar(rosaEnEstook, 'vendidos_sin_escandallo', {}),
    );
    expect(antes.platos).toEqual([{ platoId: plato['Pulpo'], nombre: 'Pulpo M20', uds: 1 }]);
    losDatos(
      await api.ejecutar(rosaEnEstook, 'guardar_ficha', {
        plato_id: plato['Pulpo'],
        version: 0,
        lineas: [{ producto_id: cebolla, cantidad: 10, unidad: 'g' }],
        pasos: [],
      }),
    );
    const despues = losDatos<{ platos: unknown[] }>(
      await api.consultar(rosaEnEstook, 'vendidos_sin_escandallo', {}),
    );
    expect(despues.platos).toEqual([]);
  });

  it('un plato ya vendido no se borra: se archiva, y lo dice (0198)', async () => {
    const resultado = await api.ejecutar(rosaEnEstook, 'borrar_plato', {
      plato_id: plato['Hamburguesa'],
    });
    expect(elFallo(resultado)).toBe('plato_ya_vendido');
    losDatos(
      await api.ejecutar(rosaEnEstook, 'archivar_plato', { plato_id: plato['Hamburguesa'] }),
    );
    const r = losDatos<{ productos: { nombre: string; uds: number }[] }>(
      await api.consultar(rosaEnEstook, 'lo_vendido_por_producto', { dias: '1' }),
    );
    expect(r.productos.find((p) => p.nombre === 'Hamburguesa M20')?.uds).toBe(5);
  });
});

/** Lo que no cuadra por un escandallo, y contar con mesas abiertas (0199, 27): necesitan vender. */
describe('lo que no cuadra', () => {
  let solomillo: string;
  const porQue = async () =>
    losDatos<{ productos: { id: string; hay: number; porQue: Record<string, unknown> | null }[] }>(
      await api.consultar(rosaEnEstook, 'lo_que_no_cuadra', {}),
    ).productos.find((p) => p.id === solomillo);
  const laFicha = (cantidad: number, version: number) =>
    api.ejecutar(rosaEnEstook, 'guardar_ficha', {
      plato_id: plato['Solomillo'],
      version,
      lineas: [{ producto_id: solomillo, cantidad, unidad: 'g' }],
      pasos: [],
    });

  it('un plato que resta dos kilos por ración: se dice cuál, y corregido toca contar', async () => {
    solomillo = losDatos<{ productoId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_producto', {
        nombre: 'Solomillo M20',
        formato: 'Kilo',
        factor: 1000,
        unidad_de_uso: 'g',
        precio_centimos: 3000,
        cantidad_inicial: 3000,
      }),
    ).productoId;
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: 'Carnes M20' }),
    );
    plato['Solomillo'] =
      losDatos<{ creados: { platoId: string }[] }>(
        await api.ejecutar(rosaEnEstook, 'crear_platos', {
          seccion_id: seccionId,
          platos: [{ nombre: 'Solomillo a la brasa M20', precio_centimos: 2400 }],
        }),
      ).creados[0]?.platoId ?? '';
    losDatos(await laFicha(2000, 0));
    await cobrarUnaMesa(6, [{ nombre: 'Solomillo', cantidad: 2 }], 4800);

    expect(await porQue()).toMatchObject({
      hay: -1000,
      porQue: {
        que: 'escandallo',
        platoId: plato['Solomillo'],
        plato: 'Solomillo a la brasa M20',
        raciones: 2,
        porRacion: 2000,
        losDemas: null,
      },
    });

    losDatos(await laFicha(200, 1));
    expect(await porQue()).toMatchObject({
      hay: -1000,
      porQue: { que: 'contado', yaCorregido: 'Solomillo a la brasa M20' },
    });
    losDatos(
      await api.ejecutar(rosaEnEstook, 'ajustar_stock', {
        producto_id: solomillo,
        hay: 2600,
        motivo: 'Contado',
      }),
    );
    expect(await porQue()).toBeUndefined();
  });

  it('al ir a contar se dicen las mesas que ya están tomando algo, y no las cobradas', async () => {
    const sinCobrar = async () =>
      losDatos<{ sinCobrar: string[] }>(await api.consultar(rosaEnEstook, 'el_inventario', {}))
        .sinCobrar;
    expect(await sinCobrar()).toEqual([]);
    const cuenta = crypto.randomUUID();
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', {
        cuenta_id: cuenta,
        mesa_id: mesas[5],
        personas: 2,
      }),
    );
    // Abierta y sin mandar nada todavía: no hay nada gastado.
    expect(await sinCobrar()).toEqual([]);
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato['Solomillo'], pase: 1, cantidad: 1 }],
      }),
    );
    expect(await sinCobrar()).toEqual(['Mesa 6']);
  });
});

describe('de un lote al plato (el APPCC para Sanidad, 0239)', () => {
  it('dice cuántos se sirvieron de ese lote; lo anulado no cuenta, y lo de otro lote tampoco', async () => {
    const { proveedorId } = losDatos<{ proveedorId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_proveedor', { nombre: 'Pescados Lonja M20' }),
    );
    const { productoId: merluza } = losDatos<{ productoId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_producto', {
        nombre: 'Merluza M20',
        formato: 'Kilo',
        factor: 1000,
        unidad_de_uso: 'g',
      }),
    );
    const enDias = (dias: number) =>
      new Date(ahora.getTime() + dias * UN_DIA).toISOString().slice(0, 10);
    for (const [lote, dias] of [
      ['PL-1', 4],
      ['PL-2', 9],
    ] as const) {
      losDatos(
        await api.ejecutar(rosaEnEstook, 'recibir_albaran', {
          proveedor_id: proveedorId,
          repetido: true,
          lineas: [
            {
              producto_id: merluza,
              formatos: 1,
              precio_centimos: 1500,
              lote,
              caduca_el: enDias(dias),
            },
          ],
        }),
      );
    }
    // Lo ve quien lleva el APPCC, con el plan aprobado.
    losDatos(
      await api.ejecutar(rosaEnEstook, 'aprobar_el_appcc', {
        forma: 'sencillo',
        apunta_temperaturas: true,
        hace: [],
        abre_a: null,
        cierra_a: null,
        no_abre_los: [],
        equipos: [{ nombre: 'Nevera', sitio: 'cocina', guarda: ['comida_hecha'], limite: 4 }],
        zonas: [],
        encargados: [],
        freidoras: [],
      }),
    );
    const [alHorno] = await comoDuena<{ id: string }>(
      `insert into estook.plato (local_id, seccion_id, nombre, precio_centimos)
       select $1, seccion_id, 'Merluza al horno M20', 1000 from estook.plato where id = $2
       returning id::text as id`,
      [barCentro, plato['Hamburguesa']],
    );
    plato['Merluza'] = alHorno?.id ?? '';
    losDatos(
      await api.ejecutar(rosaEnEstook, 'guardar_ficha', {
        plato_id: plato['Merluza'],
        version: 0,
        lineas: [{ producto_id: merluza, cantidad: 200, unidad: 'g' }],
        pasos: [],
      }),
    );

    await cobrarUnaMesa(7, [{ nombre: 'Merluza', cantidad: 3 }], 3000);
    const anulado = await cobrarUnaMesa(8, [{ nombre: 'Merluza', cantidad: 2 }], 2000);
    await correcto(anulado.numero);
    losDatos(
      await api.ejecutar(rosaEnEstook, 'anular_el_documento', {
        documento_id: anulado.documentoId,
        motivo: 'Se cobró la mesa que no era',
      }),
    );

    const lotes = await comoDuena<{ id: string; codigo: string }>(
      'select id::text as id, codigo from estook.lote where producto_id = $1',
      [merluza],
    );
    const elLote = async (codigo: string) =>
      losDatos<ElLoteEntero>(
        await api.consultar(rosaEnEstook, 'appcc_el_lote', {
          lotes: lotes.find((l) => l.codigo === codigo)?.id ?? '',
        }),
      );
    // Se gasta antes lo que antes caduca: los tres salieron del primero, y del segundo, ninguno.
    expect(await elLote('PL-1')).toMatchObject({
      queda: 400,
      sinVentas: false,
      servidos: 3,
      platos: [{ nombre: 'Merluza al horno M20', servidos: 3 }],
    });
    expect(await elLote('PL-2')).toMatchObject({ queda: 1000, servidos: 0 });
  });
});
