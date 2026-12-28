import { z } from 'zod';
import {
  conSimbolo,
  centimos,
  fechaEnLetra,
  fechaOperativa,
  incidenciasDe,
  lineaRecibida,
  masDias,
  type Incidencia,
  type LineaRecibida,
} from '@estook/dominio';
import { publicar } from '../../eventos/bandeja.ts';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import {
  elPedidoBloqueado,
  elProveedor,
  elRelojDelLocal,
  estaAbierto,
  loQuePuedeConLosPrecios,
  precioEsperado,
  yaEstaCerrado,
  type PedidoBloqueado,
} from '../compras.ts';
import { unirASuFactura, type LaFacturaDeEstaCompra } from '../facturas-de-compra.ts';
import { unirLasHojas } from '../hojas-de-compra.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { comoLista } from '../listas.ts';
import {
  aprenderDelPapel,
  elAlbaranYaRegistrado,
  hayPapel,
  laCompraIgual,
} from '../lo-que-se-sabe-del-papel.ts';
import { elDiaQueLlego, loYaContado } from '../ya-contado.ts';
import {
  apuntar,
  elProductoBloqueado,
  laJornadaDelProducto,
  ponerUnPrecio,
  type FichaBasica,
} from '../almacen.ts';

/**
 * Recibir lo que llega, y devolver lo que no vale (M7).
 *
 * «Al recibir, lo primero que pregunta es **"¿entero o con cambios?"**: entero
 *  son dos toques» (Manifiesto 12). Y la regla crítica de la ficha de M7: **el
 * albarán mueve stock; la factura confirma el precio.**
 *
 * ── Lo que pasa al recibir, en orden ─────────────────────────────────────────
 *
 *   1. Se cierra el pedido con su candado: dos personas recibiendo el mismo
 *      pedido a la vez no dejan dos albaranes. La segunda se entera de que ya
 *      está recibido.
 *   2. Se decide cada línea: lo que ha llegado, a cuánto y qué no ha cuadrado.
 *      Lo que el pedido tenía y no ha venido, se apunta como falta: una línea sin
 *      mover nada que está ahí para decirlo.
 *   3. Se apunta el albarán, y **cada línea entra en el libro por `apuntar`**,
 *      con el mismo candado por producto que una entrada a mano.
 *   4. Si quien recibe ve precios y el precio ha cambiado, se abre el precio
 *      nuevo desde el albarán, que es lo que M6 dejó esperando.
 *   5. El pedido queda recibido, o recibido con incidencias.
 *
 * ── Quien no ve precios también recibe ───────────────────────────────────────
 *
 * Un cocinero recibe el camión, y no ve lo que cuesta. Si dice «entero», cada
 * línea se apunta **al precio que se esperaba** —el del pedido—, y no se abre
 * ningún precio nuevo: eso lo confirmará la factura, que la verá alguien que sí
 * ve precios. Si intenta escribir un precio, se le dice que no, en vez de
 * guardarlo sin decirle nada.
 */

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha se escribe así: 2026-09-30.');

export const PAPELES_DE_COMPRA = ['albaran', 'factura', 'tique'] as const;
export type PapelDeCompra = (typeof PAPELES_DE_COMPRA)[number];

const NOMBRE_DEL_PAPEL: Readonly<Record<PapelDeCompra, string>> = {
  albaran: 'Albarán',
  factura: 'Factura',
  tique: 'Tique',
};

/** Más atrás de un año no se apunta una compra: casi seguro es una fecha mal escrita. */
const DIAS_HACIA_ATRAS = 366;

const lineaQueLlega = z
  .object({
    /** Contra qué línea del pedido llega, si llega contra alguna. */
    linea_de_pedido_id: z.string().regex(/^\d+$/).optional(),
    producto_id: z.string().uuid(),
    /** Cuántos formatos. Para lo que no es peso variable. */
    formatos: z.number().min(0).max(100_000).nullable().optional(),
    /**
     * Cuánto de verdad, en unidad de uso. Para el peso variable, los kilos. En lo demás, si
     * se dice, manda sobre los formatos: 12,5 kg de algo que viene en cajas de 6.
     */
    cantidad: z.number().min(0).max(10_000_000).nullable().optional(),
    /** Por formato, sin impuestos. */
    precio_centimos: z.number().int().min(0).max(100_000_000).nullable().optional(),
    /**
     * Lo que cobra la línea entera, sin impuestos. En el peso variable, siempre; en lo que va
     * por formatos, si se sabe, manda sobre el precio: es lo que se paga de verdad.
     */
    importe_centimos: z.number().int().min(0).max(100_000_000).nullable().optional(),
    /** Ha llegado y no se acepta: en mal estado, roto, caducado. */
    rechazada: z.boolean().optional(),
    nota: z.string().trim().max(200).nullable().optional(),
    lote: z.string().trim().max(64).nullable().optional(),
    caduca_el: fecha.nullable().optional(),
    /**
     * De qué línea del papel sale, si lo ha leído Fogón: se aprende cómo llama ese proveedor
     * a este producto, y la próxima vez no se pregunta (0199, apartado 18).
     */
    leido: z
      .object({
        texto: z.string().trim().min(1).max(200),
        unidad: z.string().trim().max(20),
        por_unidad: z.number().positive().max(1_000_000).nullable(),
      })
      .strict()
      .optional(),
  })
  .strict();

type LineaQueLlega = z.infer<typeof lineaQueLlega>;

export const entradaRecibirAlbaran = z
  .object({
    pedido_id: z.string().uuid().optional(),
    /** Sin pedido: el de la fruta, que llega todas las mañanas sin que nadie pida. */
    proveedor_id: z.string().uuid().optional(),
    /** «Ha llegado entero»: lo del pedido, tal cual. Dos toques. */
    entero: z.boolean().optional(),
    numero: z.string().trim().max(60).nullable().optional(),
    /** Con qué papel viene. Un tique no espera factura (0175). */
    papel: z.enum(PAPELES_DE_COMPRA).optional(),
    /** De cuándo es el papel, si no es de hoy: el tique de ayer. Solo sin pedido. */
    fecha: fecha.optional(),
    notas: z.string().trim().max(1000).nullable().optional(),
    /** Ya hay una igual apuntada, y una persona dice que es otra. */
    repetido: z.boolean().optional(),
    /** Las hojas leídas de este papel: se guardan 3 meses con la compra (0176). */
    lectura_id: z.string().uuid().optional(),
    /** Si el papel es la factura: lo que cobra. Se guarda sola en Facturas (0177). */
    factura: z
      .object({
        base_centimos: z.number().int().min(0).max(1_000_000_000).nullable(),
        total_centimos: z.number().int().min(0).max(1_000_000_000).nullable(),
        cargos_centimos: z.number().int().min(-100_000_000).max(100_000_000),
      })
      .strict()
      .optional(),
    /** Su PDF o sus fotos, ya subidos con `guardar_papel_de_factura`: 6 años. */
    envio_id: z.string().uuid().optional(),
    /** Se registra desde una factura a la que le faltaba este albarán: se une a ella. */
    de_la_factura: z
      .object({ factura_id: z.string().uuid(), numero: z.string().trim().min(1).max(60) })
      .strict()
      .optional(),
    lineas: z.array(lineaQueLlega).max(300).optional(),
    /**
     * Lo que ya estaba cuando se contó (0199, 27): la compra, su factura y su precio se guardan
     * igual, y el almacén no sube, porque lo contado ya lo tenía.
     */
    ya_estaban: z.array(z.string().uuid()).max(300).optional(),
  })
  .strict()
  .refine((e) => e.pedido_id !== undefined || e.proveedor_id !== undefined, {
    message: 'Hace falta el pedido, o el proveedor si llega sin pedido.',
  });

export type EntradaRecibirAlbaran = z.infer<typeof entradaRecibirAlbaran>;

export interface IncidenciaDeUnaLinea {
  readonly producto: string;
  readonly incidencias: readonly Incidencia[];
}

export interface SalidaRecibirAlbaran {
  readonly albaranId: string;
  /** El estado en que queda el pedido, si había pedido. */
  readonly estadoDelPedido: 'recibido' | 'recibido_con_incidencias' | null;
  readonly lineas: number;
  readonly incidencias: readonly IncidenciaDeUnaLinea[];
  /** «El aceite ha subido un 12 %.» Solo a quien ve precios. */
  readonly precios?: readonly { readonly producto: string; readonly frase: string }[];
  /** «Te han cobrado el aceite por encima de lo pactado.» Solo a quien ve precios. */
  readonly avisos?: readonly string[];
  readonly totalCentimos?: number;
  /** Su factura, si ha venido con ella o si una la estaba esperando (0177). */
  readonly factura?: LaFacturaDeEstaCompra | null;
}

interface LineaDelPedido {
  id: string;
  producto_id: string;
  cantidad: string;
  precio: string | null;
}

/** Lo que va a pasar con cada línea, antes de escribir nada. */
interface Planeada {
  readonly producto: FichaBasica;
  readonly lineaDePedidoId: string | null;
  readonly pedida: number | null;
  readonly precioEsperado: number | null;
  readonly entrada: LineaQueLlega | null;
  readonly rechazada: boolean;
  readonly recibida: LineaRecibida;
  readonly incidencias: readonly Incidencia[];
}

/** El coste de hoy, para lo que entra sin valorar: «un producto sin precio se usa igual». */
async function costeDeHoy(contexto: Contexto, productoId: string): Promise<number | null> {
  const filas = await contexto.sql<{ coste: string }[]>`
    select coste_milesimas::text as coste
      from estook.precio_vigente(${productoId}::uuid)
     where id is not null
  `;
  const fila = filas[0];
  return fila === undefined ? null : Number(fila.coste);
}

async function loPactado(
  contexto: Contexto,
  productoId: string,
  proveedorId: string,
): Promise<number | null> {
  // Vale hasta el final de su último día **de jornada** (regla 10, 0096): el género que
  // llega a la 1:00 del día siguiente aún es de esa noche.
  const hoy = await laJornadaDelProducto(contexto, productoId);
  const filas = await contexto.sql<{ precio: string }[]>`
    select precio_centimos::text as precio from estook.precio_pactado
     where producto_id = ${productoId} and proveedor_id = ${proveedorId}
       and anulado_en is null and (hasta is null or hasta >= ${hoy}::date)
  `;
  const fila = filas[0];
  return fila === undefined ? null : Number(fila.precio);
}

/**
 * Si ese proveedor ya tiene puesto un precio posterior al papel que se apunta.
 *
 * Se compara **el día del papel** de cada uno. Un precio se guarda desde el día en que se registra, y
 * quien pone al día el lunes y el viernes los dos el domingo se quedaba con el del lunes: el del
 * lunes contaba como «de hoy», y el del viernes parecía viejo (0199, 26).
 */
async function hayPrecioMasNuevo(
  contexto: Contexto,
  productoId: string,
  proveedorId: string,
  delPapel: string,
): Promise<boolean> {
  const filas = await contexto.sql<{ si: boolean }[]>`
    select exists (
      select 1 from estook.precio_de_producto pr
        left join lateral (
          select (pr.referencia ->> 'albaranId')::uuid as id offset 0
        ) su_papel on true
        left join estook.albaran papel on papel.id = su_papel.id
       where pr.producto_id = ${productoId} and pr.proveedor_id = ${proveedorId}
         and pr.hasta is null and least(pr.desde, coalesce(papel.fecha, pr.desde)) > ${delPapel}::date
    ) or exists (
      -- Una compra posterior al mismo precio no abre otro, y también manda sobre la vieja.
      select 1 from estook.albaran a
        join estook.linea_de_albaran l on l.albaran_id = a.id
       where a.proveedor_id = ${proveedorId} and l.producto_id = ${productoId}
         and a.tipo = 'entrega' and l.cantidad > 0 and l.importe_centimos is not null
         and a.fecha > ${delPapel}::date
    ) as si
  `;
  return filas[0]?.si === true;
}

/** Lo que lee quien no puede registrar compras. */
export const SOLO_QUIEN_VE_LOS_PRECIOS =
  'Las compras las registra quien ve los precios de compra: el jefe de cocina o el gerente.';

/**
 * Registrar una compra, solo quien ve los precios de compra (0199, apartado 21; Richi, 21-dic): el
 * precio viene en el papel que tiene en la mano, y sin verlo no puede comprobar si cuadra. La base
 * lo niega igual (la 0176); esto lo dice antes y en castellano.
 */
export async function soloQuienVeLosPrecios(contexto: Contexto, localId: string): Promise<void> {
  const precios = await loQuePuedeConLosPrecios(contexto, localId);
  if (!precios.editar) {
    throw new FalloDeAplicacion('sin_permiso', { porque: SOLO_QUIEN_VE_LOS_PRECIOS });
  }
}

export const recibirAlbaran = comando<EntradaRecibirAlbaran, SalidaRecibirAlbaran>({
  nombre: 'recibir_albaran',
  entrada: entradaRecibirAlbaran,
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    await soloQuienVeLosPrecios(contexto, localId);

    // ── 1 · El pedido, con su candado ─────────────────────────────────────────
    let pedido: PedidoBloqueado | null = null;
    if (entrada.pedido_id !== undefined) {
      pedido = await elPedidoBloqueado(contexto, entrada.pedido_id);
      if (!estaAbierto(pedido.estado)) throw yaEstaCerrado(pedido);
    }

    const proveedorId = pedido?.proveedorId ?? entrada.proveedor_id ?? '';
    const proveedor = await elProveedor(contexto, proveedorId);
    if (proveedor.localId !== localId) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese proveedor no es de este local.' });
    }

    // ── De cuándo es el papel ─────────────────────────────────────────────────
    // Lo pedido llega hoy, que es cuando se recibe. Una compra sin pedido puede ser de ayer:
    // se guarda su fecha, y el género entra en el libro ahora, que es cuando se apunta.
    const reloj = await elRelojDelLocal(contexto, localId);
    const papel = entrada.papel ?? 'albaran';
    const delPapel = pedido === null ? (entrada.fecha ?? reloj.jornada) : reloj.jornada;
    if (delPapel > reloj.jornada && delPapel > reloj.hoy) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['fecha'],
        porque: 'Esa fecha todavía no ha llegado. Mira la del papel.',
      });
    }
    if (delPapel < masDias(reloj.jornada, -DIAS_HACIA_ATRAS)) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['fecha'],
        porque: 'Esa compra es de hace más de un año. Mira la fecha del papel.',
      });
    }

    // ── Nada dos veces (0199, apartado 15) ────────────────────────────────────
    // Con su candado: dos personas apuntando el mismo papel a la vez, desde dos móviles.
    const numero = entrada.numero === undefined || entrada.numero === '' ? null : entrada.numero;
    if (entrada.repetido !== true && (numero !== null || pedido === null)) {
      await contexto.sql`select pg_advisory_xact_lock(hashtext(${`albaran:${proveedor.id}`}))`;
      const ya = await elAlbaranYaRegistrado(contexto, localId, proveedor.id, numero);
      if (ya !== null) {
        throw new FalloDeAplicacion('ya_registrado', {
          porque: `El ${ya.numero} de ${proveedor.nombre} ya está registrado.`,
          yaRegistrado: ya,
        });
      }
    }

    const precios = await loQuePuedeConLosPrecios(contexto, localId);
    const conPrecios = precios.editar;

    for (const linea of entrada.lineas ?? []) {
      const traePrecio =
        (linea.precio_centimos !== undefined && linea.precio_centimos !== null) ||
        (linea.importe_centimos !== undefined && linea.importe_centimos !== null);
      if (traePrecio && !conPrecios) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque:
            'Tu acceso no ve precios de compra: apunta lo que ha llegado y el precio lo pondrá la factura.',
        });
      }
    }

    // ── 2 · Qué va a pasar con cada línea ─────────────────────────────────────
    const dichas = [...(entrada.lineas ?? [])];
    const cogerLaDicha = (lineaId: string, productoId: string): LineaQueLlega | null => {
      const i = dichas.findIndex(
        (d) =>
          d.linea_de_pedido_id === lineaId ||
          (d.linea_de_pedido_id === undefined && d.producto_id === productoId),
      );
      if (i < 0) return null;
      const [dicha] = dichas.splice(i, 1);
      return dicha ?? null;
    };

    const bosquejo: {
      productoId: string;
      lineaDePedidoId: string | null;
      pedida: number | null;
      precioEsperado: number | null;
      entrada: LineaQueLlega | null;
    }[] = [];

    if (pedido !== null) {
      const delPedido = await contexto.sql<LineaDelPedido[]>`
        select id::text as id, producto_id, cantidad::text as cantidad,
               precio_centimos::text as precio
          from estook.linea_de_pedido where pedido_id = ${pedido.id}
         order by orden, id
      `;
      for (const linea of delPedido) {
        bosquejo.push({
          productoId: linea.producto_id,
          lineaDePedidoId: linea.id,
          pedida: Number(linea.cantidad),
          // Un borrador que hizo quien no ve precios se guardó sin ellos. Si quien
          // recibe sí los ve, se espera lo de siempre: lo pactado o lo último.
          precioEsperado:
            linea.precio !== null
              ? Number(linea.precio)
              : conPrecios
                ? await precioEsperado(contexto, linea.producto_id, proveedor.id)
                : null,
          entrada: cogerLaDicha(linea.id, linea.producto_id),
        });
      }
    }

    // Lo que no estaba en el pedido, o todo si no hay pedido.
    for (const dicha of dichas) {
      bosquejo.push({
        productoId: dicha.producto_id,
        lineaDePedidoId: null,
        pedida: null,
        precioEsperado: null,
        entrada: dicha,
      });
    }

    if (bosquejo.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['lineas'],
        porque: 'Dime qué ha llegado: no hay ninguna línea que apuntar.',
      });
    }

    // Siempre en el mismo orden, para que dos recepciones con los mismos
    // productos pidan los candados igual y no se esperen la una a la otra.
    bosquejo.sort((a, b) =>
      a.productoId < b.productoId ? -1 : a.productoId > b.productoId ? 1 : 0,
    );

    const entero = entrada.entero === true;
    const sinKilos: string[] = [];
    const planeadas: Planeada[] = [];

    for (const b of bosquejo) {
      const producto = await elProductoBloqueado(contexto, b.productoId);
      if (producto.localId !== localId) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Uno de los productos no está, o no es de este local.',
        });
      }

      const rechazada = b.entrada?.rechazada === true;
      let recibida: LineaRecibida;

      if (producto.pesoVariable) {
        // «Se pide en piezas y entra en kilos reales» (Manifiesto 29). Los kilos
        // no se pueden suponer, ni siquiera si ha llegado entero.
        const kilos = b.entrada?.cantidad ?? null;
        if (kilos === null && !rechazada && b.pedida !== null && (entero || b.entrada !== null)) {
          sinKilos.push(producto.nombre);
        }
        recibida = lineaRecibida({
          pesoVariable: true,
          factor: producto.factor,
          formatos: b.entrada?.formatos ?? null,
          cantidadDeUso: rechazada ? 0 : (kilos ?? 0),
          importeCentimos: conPrecios ? (b.entrada?.importe_centimos ?? null) : null,
        });
      } else {
        const medido = b.entrada?.cantidad ?? null;
        const formatos =
          (medido === null ? null : medido / producto.factor) ??
          b.entrada?.formatos ??
          (entero && b.pedida !== null && b.entrada === null ? b.pedida : 0);
        const precio =
          conPrecios && b.entrada?.precio_centimos !== undefined
            ? b.entrada.precio_centimos
            : b.precioEsperado;
        recibida = lineaRecibida({
          pesoVariable: false,
          factor: producto.factor,
          formatos,
          precioFormatoCentimos: precio,
          importeCentimos: conPrecios ? (b.entrada?.importe_centimos ?? null) : null,
        });
        if (rechazada) {
          recibida = {
            ...recibida,
            cantidadDeUso: 0,
            importeCentimos: null,
            costeMilesimas: null,
          };
        }
      }

      const incidencias: readonly Incidencia[] =
        pedido === null
          ? rechazada
            ? ['rechazado']
            : []
          : incidenciasDe({
              pedida: b.pedida,
              recibida: producto.pesoVariable ? recibida.cantidadDeUso : (recibida.formatos ?? 0),
              rechazada,
              pesoVariable: producto.pesoVariable,
              precioEsperado: producto.pesoVariable ? null : b.precioEsperado,
              precioCobrado: producto.pesoVariable ? null : recibida.precioFormatoCentimos,
            });

      // Una línea que no mueve nada y no tiene nada que contar no se apunta.
      if (recibida.cantidadDeUso <= 0 && incidencias.length === 0) continue;

      planeadas.push({
        producto,
        lineaDePedidoId: b.lineaDePedidoId,
        pedida: b.pedida,
        precioEsperado: b.precioEsperado,
        entrada: b.entrada,
        rechazada,
        recibida,
        incidencias,
      });
    }

    if (sinKilos.length > 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['cantidad'],
        porque: `Dime cuántos kilos han llegado de verdad de ${sinKilos.join(', ')}: va a peso variable.`,
      });
    }

    if (planeadas.length === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['lineas'],
        porque: 'No ha llegado nada que apuntar.',
      });
    }

    // Un tique casi nunca se apunta con su número: si ese proveedor ya tiene ese día una compra
    // con lo mismo, se pregunta antes de meterlo otra vez (0199, apartado 20).
    if (pedido === null && numero === null && entrada.repetido !== true) {
      const ya = await laCompraIgual(
        contexto,
        localId,
        proveedor.id,
        delPapel,
        planeadas.map((p) => ({ productoId: p.producto.id, cantidad: p.recibida.cantidadDeUso })),
        planeadas.some((p) => p.recibida.importeCentimos === null)
          ? null
          : planeadas.reduce((s, p) => s + (p.recibida.importeCentimos ?? 0), 0),
      );
      if (ya !== null) {
        throw new FalloDeAplicacion('ya_registrado', {
          porque: `Ya hay una compra de ${proveedor.nombre} de ese día con lo mismo.`,
          yaRegistrado: ya,
        });
      }
    }

    // ── 3 · El albarán, y cada línea al libro ─────────────────────────────────
    const conIncidencias = planeadas.some((p) => p.incidencias.length > 0);

    // La API puede ir por delante de la 0175: sin la columna, se apunta como albarán.
    const albaranes =
      papel !== 'albaran' && (await hayPapel(contexto))
        ? await contexto.sql<{ id: string }[]>`
            insert into estook.albaran (
              local_id, proveedor_id, pedido_id, tipo, numero, fecha, con_incidencias, notas,
              recibido_por, es_ejemplo, papel
            )
            values (
              ${localId}, ${proveedor.id}, ${pedido?.id ?? null}, 'entrega', ${numero},
              ${delPapel}::date, ${conIncidencias}, ${entrada.notas ?? null},
              ${contexto.personaId}, ${proveedor.esEjemplo}, ${papel}
            )
            returning id
          `
        : await contexto.sql<{ id: string }[]>`
            insert into estook.albaran (
              local_id, proveedor_id, pedido_id, tipo, numero, fecha, con_incidencias, notas,
              recibido_por, es_ejemplo
            )
            values (
              ${localId}, ${proveedor.id}, ${pedido?.id ?? null}, 'entrega', ${numero},
              ${delPapel}::date, ${conIncidencias}, ${entrada.notas ?? null},
              ${contexto.personaId}, ${proveedor.esEjemplo}
            )
            returning id
          `;
    const albaranId = albaranes[0]?.id;
    if (albaranId === undefined) throw new FalloDeAplicacion('sin_permiso');
    if (entrada.lectura_id !== undefined) {
      await unirLasHojas(contexto, localId, entrada.lectura_id, albaranId);
    }

    const referencia = { albaranId, pedidoId: pedido?.id ?? null, numero };
    // **Que nada cuente dos veces** (0199, 27). Lo dice la persona, y aquí se comprueba que de verdad
    // se contó después de llegar: si no, entra como siempre.
    const yaEstaban = await loYaContado(
      contexto,
      localId,
      entrada.ya_estaban ?? [],
      elDiaQueLlego(pedido === null ? delPapel : pedido.llegaEl, fechaOperativa(reloj.jornada)),
    );
    const frases: { producto: string; frase: string }[] = [];
    const avisos: string[] = [];
    let total = 0;

    for (const p of planeadas) {
      let loteId: string | null = null;
      const lote = p.entrada?.lote ?? null;
      const caduca = p.entrada?.caduca_el ?? null;

      if (p.recibida.cantidadDeUso > 0 && ((lote !== null && lote !== '') || caduca !== null)) {
        const lotes = await contexto.sql<{ id: string }[]>`
          insert into estook.lote (local_id, producto_id, codigo, caduca_el, recibido_el, es_ejemplo, cantidad)
          values (${localId}, ${p.producto.id}, ${lote === '' ? null : lote}, ${caduca}::date,
                  ${reloj.jornada}::date, ${p.producto.esEjemplo}, ${p.recibida.cantidadDeUso})
          returning id
        `;
        loteId = lotes[0]?.id ?? null;
        if (loteId !== null && caduca !== null) {
          await publicar(contexto.sql, {
            tipo: 'lote.creado',
            organizacionId,
            localId,
            datos: { loteId, productoId: p.producto.id, caducaEl: caduca },
            correlacionId: contexto.correlacionId,
          });
        }
      }

      let movimientoId: string | null = null;
      if (p.recibida.cantidadDeUso > 0) {
        const coste = p.recibida.costeMilesimas ?? (await costeDeHoy(contexto, p.producto.id));
        const contado = yaEstaban.get(p.producto.id);
        const apuntado = await apuntar(contexto, p.producto, {
          tipo: 'entrada',
          cantidad: p.recibida.cantidadDeUso,
          costeMilesimas: coste,
          loteId,
          motivo:
            numero === null
              ? `${NOMBRE_DEL_PAPEL[papel]} de ${proveedor.nombre}`
              : `${NOMBRE_DEL_PAPEL[papel]} ${numero} de ${proveedor.nombre}`,
          origen: 'albaran',
          referencia:
            contado === undefined
              ? referencia
              : { ...referencia, ya_contado: contado.hastaMovimiento },
          esEjemplo: p.producto.esEjemplo,
        });
        movimientoId = apuntado.movimientoId;
        if (contado !== undefined) {
          // Entra, que es una compra y tiene su coste, y sale lo mismo: el recuento ya lo sumó. En
          // las cuentas entre dos recuentos cae donde se contó (`desviacion.ts`).
          await apuntar(contexto, p.producto, {
            tipo: 'recuento',
            cantidad: -p.recibida.cantidadDeUso,
            motivo: `Ya estaba al contar el ${fechaEnLetra(contado.contadoEl)}`,
            origen: 'albaran',
            referencia: { albaranId, ya_contado: contado.hastaMovimiento },
            esEjemplo: p.producto.esEjemplo,
            sinLotes: true,
          });
        }
      }

      await contexto.sql`
        insert into estook.linea_de_albaran (
          albaran_id, producto_id, linea_de_pedido_id, formatos, cantidad, importe_centimos,
          coste_milesimas, incidencias, nota, lote_id, movimiento_id
        )
        values (
          ${albaranId}, ${p.producto.id}, ${p.lineaDePedidoId}::bigint, ${p.recibida.formatos},
          ${p.recibida.cantidadDeUso}, ${p.recibida.importeCentimos}, ${p.recibida.costeMilesimas},
          ${comoLista(p.incidencias)}::text::estook.incidencia_de_recepcion[],
          ${p.entrada?.nota ?? null},
          ${loteId}, ${movimientoId}::bigint
        )
      `;

      total += p.recibida.importeCentimos ?? 0;

      // ── 4 · El precio nuevo, desde el albarán ───────────────────────────────
      const precioFormato = p.recibida.precioFormatoCentimos;
      if (
        conPrecios &&
        !p.rechazada &&
        p.recibida.cantidadDeUso > 0 &&
        precioFormato !== null &&
        // Un papel de hace días no pisa un precio más nuevo.
        (delPapel >= reloj.jornada ||
          !(await hayPrecioMasNuevo(contexto, p.producto.id, proveedor.id, delPapel)))
      ) {
        const puesto = await ponerUnPrecio(contexto, {
          productoId: p.producto.id,
          localId,
          nombre: p.producto.nombre,
          unidadDeUso: p.producto.unidadDeUso,
          proveedorId: proveedor.id,
          precioCentimos: precioFormato,
          formato: p.producto.formato,
          factor: p.producto.factor,
          origen: 'albaran',
          referencia,
          soloSiCambia: true,
        });
        if (puesto !== null && puesto.cambio.subeBaja !== 'primero') {
          frases.push({ producto: p.producto.nombre, frase: puesto.cambio.frase });
        }

        // «Contratos marco con precio de referencia, para comparar lo pactado con
        // lo que de verdad te cobran» (Manifiesto 12): se dice aquí, en la puerta.
        const pactado = await loPactado(contexto, p.producto.id, proveedor.id);
        if (pactado !== null && precioFormato > pactado) {
          avisos.push(
            `${proveedor.nombre} te ha cobrado ${p.producto.nombre} a ${conSimbolo(centimos(precioFormato))} y teníais pactado ${conSimbolo(centimos(pactado))}.`,
          );
        }
      }
    }

    // Lo que ha dado por bueno una persona, para no volver a preguntarlo (0174).
    await aprenderDelPapel(
      contexto,
      localId,
      proveedor.id,
      planeadas.flatMap((p) =>
        p.entrada?.leido === undefined
          ? []
          : [
              {
                texto: p.entrada.leido.texto,
                unidad: p.entrada.leido.unidad,
                productoId: p.producto.id,
                porUnidad: p.entrada.leido.por_unidad,
              },
            ],
      ),
    );

    // ── 5 · El pedido, recibido ───────────────────────────────────────────────
    let estadoDelPedido: SalidaRecibirAlbaran['estadoDelPedido'] = null;
    if (pedido !== null) {
      estadoDelPedido = conIncidencias ? 'recibido_con_incidencias' : 'recibido';
      await contexto.sql`
        update estook.pedido_de_compra
           set estado = ${estadoDelPedido}::estook.estado_de_pedido,
               recibido_en = now(),
               recibido_por = ${contexto.personaId},
               actualizado_en = now()
         where id = ${pedido.id}
      `;
      await publicar(contexto.sql, {
        tipo: 'pedido.recibido',
        organizacionId,
        localId,
        datos: { pedidoId: pedido.id, numero: pedido.numero, albaranId, conIncidencias },
        correlacionId: contexto.correlacionId,
      });
    }

    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'crear', 'albaran', ${albaranId}, ${localId}::uuid, null,
        ${JSON.stringify({ proveedor: proveedor.nombre, pedido: pedido?.numero ?? null, lineas: planeadas.length, con_incidencias: conIncidencias })}::text::jsonb,
        null
      )
    `;

    // Las compras, para quien las tenga que sumar: el food cost real de M8 es
    // «(inicial + compras − final) ÷ ventas», y las compras son esto.
    await publicar(contexto.sql, {
      tipo: 'albaran.apuntado',
      organizacionId,
      localId,
      datos: {
        albaranId,
        tipo: 'entrega',
        proveedorId: proveedor.id,
        pedidoId: pedido?.id ?? null,
        importeCentimos: total,
        lineas: planeadas.length,
        conIncidencias,
      },
      correlacionId: contexto.correlacionId,
    });

    // Su factura: se guarda sola si ha venido con ella, o se une a la que la esperaba (0199, 25).
    const suFactura = await unirASuFactura(contexto, proveedor, {
      albaranId,
      papel,
      numero,
      fecha: delPapel,
      sumaCentimos: total,
      loQueCobra: entrada.factura,
      envioId: entrada.envio_id,
      deLaFactura: entrada.de_la_factura,
    });

    const incidencias = planeadas
      .filter((p) => p.incidencias.length > 0)
      .map((p) => ({ producto: p.producto.nombre, incidencias: p.incidencias }));

    return {
      albaranId,
      estadoDelPedido,
      lineas: planeadas.length,
      incidencias,
      ...(precios.ver ? { precios: frases, avisos, totalCentimos: total, factura: suFactura } : {}),
    };
  },
});

// ── Devolver ─────────────────────────────────────────────────────────────────

const lineaQueSeDevuelve = z
  .object({
    producto_id: z.string().uuid(),
    /** Cuántos formatos, o… */
    formatos: z.number().positive().max(100_000).optional(),
    /** …cuánto en unidad de uso. Uno de los dos. */
    cantidad: z.number().positive().max(10_000_000).optional(),
    /** De qué lote sale: al retirar un producto (0239) es ese y no el que antes caduca. */
    lote_id: z.string().uuid().optional(),
    /** Lo que se espera que abonen por esto, sin impuestos. */
    importe_centimos: z.number().int().min(0).max(100_000_000).nullable().optional(),
  })
  .strict()
  .refine((l) => (l.formatos === undefined) !== (l.cantidad === undefined), {
    message: 'Di cuántas cajas o cuánta cantidad, una de las dos.',
  });

export const entradaDevolverAlProveedor = z
  .object({
    proveedor_id: z.string().uuid(),
    motivo: z.string().trim().min(1).max(400),
    numero: z.string().trim().max(60).nullable().optional(),
    lineas: z.array(lineaQueSeDevuelve).min(1).max(100),
  })
  .strict();

export type EntradaDevolverAlProveedor = z.infer<typeof entradaDevolverAlProveedor>;

/**
 * Devolver género al proveedor: el yogur que llegó caducado y se vio al día
 * siguiente, la caja de tomate podrido del fondo.
 *
 * Es **un albarán al revés**: sale del libro con su motivo, queda con su papel, y
 * el abono del proveedor lo concilia igual que una factura concilia entregas.
 * Lo que se rechaza en la puerta no se devuelve: no llegó a entrar.
 */
export const devolverAlProveedor = comando<EntradaDevolverAlProveedor, { albaranId: string }>({
  nombre: 'devolver_al_proveedor',
  entrada: entradaDevolverAlProveedor,
  exige: 'app.almacen',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const proveedor = await elProveedor(contexto, entrada.proveedor_id);
    if (proveedor.localId !== localId) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese proveedor no es de este local.' });
    }

    // Una devolución es un albarán al revés: la apunta quien registra las compras (0199, 21).
    await soloQuienVeLosPrecios(contexto, localId);

    const reloj = await elRelojDelLocal(contexto, localId);
    const numero = entrada.numero === undefined || entrada.numero === '' ? null : entrada.numero;

    const albaranes = await contexto.sql<{ id: string }[]>`
      insert into estook.albaran (
        local_id, proveedor_id, tipo, numero, fecha, notas, recibido_por, es_ejemplo
      )
      values (
        ${localId}, ${proveedor.id}, 'devolucion', ${numero}, ${reloj.jornada}::date,
        ${entrada.motivo}, ${contexto.personaId}, ${proveedor.esEjemplo}
      )
      returning id
    `;
    const albaranId = albaranes[0]?.id;
    if (albaranId === undefined) throw new FalloDeAplicacion('sin_permiso');

    const ordenadas = [...entrada.lineas].sort((a, b) =>
      a.producto_id < b.producto_id ? -1 : a.producto_id > b.producto_id ? 1 : 0,
    );

    let total = 0;
    for (const linea of ordenadas) {
      const producto = await elProductoBloqueado(contexto, linea.producto_id);
      if (producto.localId !== localId) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Uno de los productos no está, o no es de este local.',
        });
      }
      const cuanto = linea.cantidad ?? (linea.formatos ?? 0) * producto.factor;

      const apuntado = await apuntar(contexto, producto, {
        tipo: 'salida',
        cantidad: -cuanto,
        motivo: `Devuelto a ${proveedor.nombre}: ${entrada.motivo}`,
        loteId: linea.lote_id ?? null,
        origen: 'devolucion',
        referencia: { albaranId, numero },
        esEjemplo: producto.esEjemplo,
      });

      await contexto.sql`
        insert into estook.linea_de_albaran (
          albaran_id, producto_id, formatos, cantidad, importe_centimos, movimiento_id
        )
        values (
          ${albaranId}, ${producto.id}, ${linea.formatos ?? null}, ${cuanto},
          ${linea.importe_centimos ?? null}, ${apuntado.movimientoId}::bigint
        )
      `;
      total += linea.importe_centimos ?? 0;
    }

    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'crear', 'albaran', ${albaranId}, ${localId}::uuid, null,
        ${JSON.stringify({ tipo: 'devolucion', proveedor: proveedor.nombre, lineas: ordenadas.length })}::text::jsonb,
        ${entrada.motivo}
      )
    `;

    await publicar(contexto.sql, {
      tipo: 'albaran.apuntado',
      organizacionId,
      localId,
      datos: {
        albaranId,
        tipo: 'devolucion',
        proveedorId: proveedor.id,
        importeCentimos: total,
        lineas: ordenadas.length,
      },
      correlacionId: contexto.correlacionId,
    });

    return { albaranId };
  },
});
