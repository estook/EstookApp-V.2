import {
  conciliar,
  fechaOperativa,
  masDias,
  numeroDelPapel,
  precioPorFormato,
  REDONDEO_DE_LA_FACTURA,
} from '@estook/dominio';
import { publicar } from '../eventos/bandeja.ts';
import { laOrganizacionDeLaSesion } from './alta.ts';
import { ponerUnPrecio } from './almacen.ts';
import { elProveedor, type FichaDelProveedor } from './compras.ts';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { comoLista } from './listas.ts';
import { hayFacturaEntera, unirElPapel } from './papel-de-factura.ts';

/**
 * La factura de un proveedor y las compras que cubre (M7; 0199, apartados 22 y 25).
 *
 * «Y algo que casi ningún programa hace: **la factura del proveedor se concilia con sus albaranes**,
 *  con las diferencias señaladas. El albarán mueve stock; la factura confirma el precio»
 *  (Manifiesto 12).
 *
 *   · **No mueve género.** Lo movió el albarán el día que llegó.
 *   · **Confirma el precio.** Si una persona dice que el bueno es el de la factura, se apunta en esa
 *     línea y, si es un precio nuevo, se abre **desde hoy** (0032): lo que entró, entró a lo que se
 *     dijo en la puerta, y el libro no se reescribe.
 *   · **No se bloquea si no cuadra**: se guarda con su diferencia, que es lo que hay que reclamar.
 *
 * Aquí está lo que comparten guardarla, cambiar qué compras cubre, quitarla y **registrar una compra
 * que una factura estaba esperando**. Es una sola cuenta: si cada uno hiciera la suya, la misma
 * factura diría dos cosas.
 */

export interface Correccion {
  readonly linea_de_albaran_id: string;
  readonly importe_centimos: number;
}

/** Un albarán de los que lista el papel, y con qué compra se ha unido. */
export interface AlbaranDelPapel {
  readonly numero: string;
  readonly fecha: string | null;
  readonly importe_centimos: number | null;
  readonly albaran_id: string | null;
  readonly no_ha_llegado?: boolean | undefined;
}

export type ComoEstaElAlbaran = 'unida' | 'falta' | 'no_ha_llegado' | 'en_otra' | 'sin_marcar';

/** Tal como se guarda en `albaranes_del_papel`. */
export interface AlbaranGuardado {
  readonly numero: string;
  readonly fecha: string | null;
  readonly importe_centimos: number | null;
  readonly albaran_id: string | null;
  readonly como: ComoEstaElAlbaran;
  /** La otra factura en la que ya estaba. */
  readonly en_la_factura?: string;
}

export interface SalidaDeConciliar {
  readonly facturaId: string;
  readonly estado: 'sin_conciliar' | 'conciliada' | 'con_diferencia';
  readonly diferenciaCentimos: number | null;
  readonly frase: string | null;
  readonly precios: readonly { readonly producto: string; readonly frase: string }[];
}

interface FacturaGuardada {
  readonly id: string;
  readonly localId: string;
  readonly proveedorId: string;
  readonly tipo: 'factura' | 'abono';
  readonly numero: string;
  readonly fecha: string;
  readonly baseCentimos: number;
  readonly cargosCentimos: number;
  readonly estado: 'sin_conciliar' | 'conciliada' | 'con_diferencia';
  readonly diferenciaCentimos: number | null;
  readonly albaranesDelPapel: readonly AlbaranGuardado[];
  readonly arreglaA: string | null;
  readonly resueltaComo: 'a_mano' | 'abono' | null;
}

/** La factura, con su candado: dos personas a la vez no la dejan con las compras de las dos. */
export async function laFacturaBloqueada(
  contexto: Contexto,
  facturaId: string,
): Promise<FacturaGuardada> {
  await contexto.sql`select pg_advisory_xact_lock(hashtextextended(${`factura:${facturaId}`}, 0))`;
  const filas = await contexto.sql<
    {
      id: string;
      local_id: string;
      proveedor_id: string;
      tipo: 'factura' | 'abono';
      numero: string;
      fecha: string;
      base: string;
      estado: FacturaGuardada['estado'];
      diferencia: string | null;
      entera: {
        cargos_centimos?: number;
        albaranes_del_papel?: AlbaranGuardado[];
        arregla_a?: string | null;
        resuelta_como?: 'a_mano' | 'abono' | null;
        quitada_en?: string | null;
      };
    }[]
  >`
    select f.id, f.local_id, f.proveedor_id, f.tipo::text as tipo, f.numero,
           to_char(f.fecha, 'YYYY-MM-DD') as fecha, f.base_centimos::text as base,
           f.estado::text as estado, f.diferencia_centimos::text as diferencia,
           to_jsonb(f) as entera
      from estook.factura_de_compra f where f.id = ${facturaId}::uuid
  `;
  const f = filas[0];
  if (f === undefined || (f.entera.quitada_en ?? null) !== null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Esa factura no está, o no es de un local que puedas ver.',
    });
  }
  return {
    id: f.id,
    localId: f.local_id,
    proveedorId: f.proveedor_id,
    tipo: f.tipo,
    numero: f.numero,
    fecha: f.fecha,
    baseCentimos: Number(f.base),
    cargosCentimos: f.entera.cargos_centimos ?? 0,
    estado: f.estado,
    diferenciaCentimos: f.diferencia === null ? null : Number(f.diferencia),
    albaranesDelPapel: f.entera.albaranes_del_papel ?? [],
    arreglaA: f.entera.arregla_a ?? null,
    resueltaComo: f.entera.resuelta_como ?? null,
  };
}

interface LineaDeCompra {
  id: string;
  albaran_id: string;
  producto_id: string;
  producto: string;
  formatos: string | null;
  cantidad: string;
  importe: string | null;
  facturado: string | null;
  formato: string | null;
  factor: string;
  unidad_de_uso: string;
}

/** El precio que valía antes de que esta factura lo corrigiera, para devolverlo. */
async function devolverElPrecio(
  contexto: Contexto,
  factura: { readonly id: string; readonly localId: string; readonly numero: string },
  linea: LineaDeCompra,
  proveedorId: string,
): Promise<void> {
  const [vigente] = await contexto.sql<{ id: string; suyo: boolean }[]>`
    select id::text as id,
           (origen::text = 'factura' and referencia ->> 'facturaId' = ${factura.id}
             and not coalesce((referencia ->> 'devuelto')::boolean, false)) as suyo
      from estook.precio_de_producto
     where producto_id = ${linea.producto_id}::uuid and proveedor_id = ${proveedorId}::uuid
       and hasta is null
  `;
  // Si después se ha puesto otro precio, manda ese: no se pisa lo más nuevo.
  if (vigente?.suyo !== true) return;
  const [anterior] = await contexto.sql<
    { precio: string; formato: string | null; factor: string; unidad: string }[]
  >`
    select precio_centimos::text as precio, formato, factor::text as factor,
           unidad_de_uso::text as unidad
      from estook.precio_de_producto
     where producto_id = ${linea.producto_id}::uuid and proveedor_id = ${proveedorId}::uuid
       and hasta is not null
       and creado_en < (select creado_en from estook.precio_de_producto where id = ${vigente.id}::uuid)
       and not (origen::text = 'factura' and referencia ->> 'facturaId' = ${factura.id}
                and not coalesce((referencia ->> 'devuelto')::boolean, false))
     order by creado_en desc
     limit 1
  `;
  if (anterior === undefined) return;
  await ponerUnPrecio(contexto, {
    productoId: linea.producto_id,
    localId: factura.localId,
    nombre: linea.producto,
    unidadDeUso: anterior.unidad,
    proveedorId,
    precioCentimos: Number(anterior.precio),
    formato: anterior.formato,
    factor: Number(anterior.factor),
    origen: 'factura',
    referencia: { facturaId: factura.id, numero: factura.numero, devuelto: true },
    soloSiCambia: true,
  });
}

/**
 * Pone las compras que cubre una factura y la compara con ellas. **Lo que se manda es lo que
 * queda**: las compras que ya no están vuelven a estar sin factura, y una corrección que ya no viene
 * se deshace, con su precio.
 */
export async function ponerSusCompras(
  contexto: Contexto,
  factura: FacturaGuardada,
  que: {
    readonly albaranes: readonly string[];
    readonly correcciones: readonly Correccion[];
    readonly delPapel: readonly AlbaranDelPapel[];
    readonly arreglaA: string | null;
    readonly notas?: string | null | undefined;
  },
): Promise<SalidaDeConciliar> {
  const entera = await hayFacturaEntera(contexto);
  if (!entera && factura.estado !== 'sin_conciliar') throw comparadaAntes(factura.numero);
  const proveedor = await elProveedor(contexto, factura.proveedorId);
  const ids = [...new Set(que.albaranes)];

  const albaranes = await contexto.sql<
    {
      id: string;
      tipo: 'entrega' | 'devolucion';
      factura_id: string | null;
      numero: string | null;
      fecha: string;
    }[]
  >`
    select id, tipo::text as tipo, factura_id, numero, to_char(fecha, 'YYYY-MM-DD') as fecha
      from estook.albaran
     where id = any(${comoLista(ids)}::text::uuid[])
       and proveedor_id = ${factura.proveedorId}
       and local_id = ${factura.localId}
     order by id
       for update
  `;
  if (albaranes.length !== ids.length) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['albaranes'],
      porque: 'Alguna de esas compras no está, o no es de este proveedor.',
    });
  }
  const deOtra = albaranes.find((a) => a.factura_id !== null && a.factura_id !== factura.id);
  if (deOtra !== undefined) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque: `El albarán ${deOtra.numero ?? `del ${deOtra.fecha}`} ya está en otra factura.`,
    });
  }

  // Las de ahora y las que tenía: a las que salen también hay que quitarles lo suyo.
  const lineas = await contexto.sql<LineaDeCompra[]>`
    select l.id::text as id, l.albaran_id, l.producto_id, p.nombre as producto,
           l.formatos::text as formatos, l.cantidad::text as cantidad,
           l.importe_centimos::text as importe, l.importe_facturado_centimos::text as facturado,
           p.formato, p.factor::text as factor,
           p.unidad_de_uso::text as unidad_de_uso
      from estook.linea_de_albaran l
      join estook.producto p on p.id = l.producto_id
     where l.albaran_id = any (array(
             select unnest(${comoLista(ids)}::text::uuid[])
             union
             select a.id from estook.albaran a where a.factura_id = ${factura.id}))
     order by l.id
  `;
  const suyas = new Set(ids);
  const corregidas = new Map<string, number>();
  for (const c of que.correcciones) {
    const linea = lineas.find((l) => l.id === c.linea_de_albaran_id && suyas.has(l.albaran_id));
    if (linea === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['correcciones'],
        porque: 'Uno de los productos corregidos no es de estas compras.',
      });
    }
    corregidas.set(linea.id, c.importe_centimos);
  }

  // ── Lo que ya no va ────────────────────────────────────────────────────────
  for (const linea of lineas) {
    const nuevo = corregidas.get(linea.id);
    if (linea.facturado === null && nuevo === undefined) continue;
    if (nuevo !== undefined && linea.facturado === String(nuevo)) continue;
    await contexto.sql`
      update estook.linea_de_albaran
         set importe_facturado_centimos = ${nuevo ?? null}
       where id = ${linea.id}::bigint
    `;
    if (linea.facturado !== null && nuevo === undefined) {
      await devolverElPrecio(contexto, factura, linea, factura.proveedorId);
    }
  }
  await contexto.sql`
    update estook.albaran set factura_id = null
     where factura_id = ${factura.id} and not (id = any(${comoLista(ids)}::text::uuid[]))
  `;
  await contexto.sql`
    update estook.albaran set factura_id = ${factura.id}
     where id = any(${comoLista(ids)}::text::uuid[]) and factura_id is null
  `;

  // ── Un abono puede devolver lo que otra factura cobró de más ───────────────
  const arreglada =
    que.arreglaA === null || !entera ? null : await laQueArregla(contexto, factura, que.arreglaA);

  // ── La cuenta ──────────────────────────────────────────────────────────────
  const cuenta = conciliar(
    factura.tipo,
    factura.baseCentimos,
    albaranes.map((a) => ({
      tipo: a.tipo,
      lineas: lineas
        .filter((l) => l.albaran_id === a.id)
        .map((l) => ({
          importeCentimos: l.importe === null ? null : Number(l.importe),
          importeFacturadoCentimos: corregidas.get(l.id) ?? null,
        })),
    })),
    factura.cargosCentimos + (arreglada?.diferenciaCentimos ?? 0),
  );
  const delPapel = entera ? await comoEstaCadaUno(contexto, factura, que.delPapel, suyas) : [];
  // Lo que cobra y no ha llegado, o ya cobró en otra, también se compara: es todo de más.
  const cobraDeMas = delPapel.some((a) => a.como === 'no_ha_llegado' || a.como === 'en_otra');
  const sinNada = ids.length === 0 && arreglada === null && !cobraDeMas;
  const estado = sinNada ? 'sin_conciliar' : cuenta.estado;
  const diferencia = sinNada ? null : cuenta.diferenciaCentimos;

  await contexto.sql`
    update estook.factura_de_compra
       set estado = ${estado}::estook.estado_de_factura,
           diferencia_centimos = ${diferencia},
           conciliada_en = case when ${sinNada} then null else now() end,
           conciliada_por = case when ${sinNada} then null else ${contexto.personaId}::uuid end,
           notas = coalesce(${que.notas ?? null}, notas)
     where id = ${factura.id}
  `;
  if (entera) {
    // Reclamada o resuelta lo estaba con otra cuenta: si cambia, se vuelve a mirar.
    const otraCuenta = diferencia !== factura.diferenciaCentimos;
    await contexto.sql`
      update estook.factura_de_compra
         set albaranes_del_papel = ${JSON.stringify(delPapel)}::text::jsonb,
             faltan = ${delPapel.filter((a) => a.como === 'falta').length},
             arregla_a = ${arreglada?.id ?? null}::uuid,
             reclamada_en = case when ${otraCuenta} then null else reclamada_en end,
             reclamada_por = case when ${otraCuenta} then null else reclamada_por end,
             resuelta_en = case when ${otraCuenta} then null else resuelta_en end,
             resuelta_por = case when ${otraCuenta} then null else resuelta_por end,
             resuelta_como = case when ${otraCuenta} then null else resuelta_como end
       where id = ${factura.id}
    `;
    if (factura.arreglaA !== null && factura.arreglaA !== arreglada?.id) {
      await reabrir(contexto, factura.arreglaA);
    }
    if (factura.tipo === 'factura' && otraCuenta) await volverAMirarSuAbono(contexto, factura.id);
    if (arreglada !== null) {
      if (Math.abs(cuenta.diferenciaCentimos) <= REDONDEO_DE_LA_FACTURA) {
        await contexto.sql`
          update estook.factura_de_compra
             set resuelta_en = now(), resuelta_por = ${contexto.personaId}, resuelta_como = 'abono'
           where id = ${arreglada.id}::uuid and resuelta_en is null
        `;
      } else {
        await reabrir(contexto, arreglada.id);
      }
    }
  }

  // ── La factura confirma el precio ─────────────────────────────────────────
  // Solo de lo que ha **entrado**, y solo si es un precio nuevo.
  const frases: { producto: string; frase: string }[] = [];
  for (const linea of lineas) {
    const importe = corregidas.get(linea.id);
    if (importe === undefined || linea.facturado === String(importe)) continue;
    const albaran = albaranes.find((a) => a.id === linea.albaran_id);
    if (albaran?.tipo !== 'entrega') continue;
    const precio = precioPorFormato(importe, {
      formatos: linea.formatos === null ? null : Number(linea.formatos),
      cantidadDeUso: Number(linea.cantidad),
      factor: Number(linea.factor),
    });
    if (precio === null) continue;
    const puesto = await ponerUnPrecio(contexto, {
      productoId: linea.producto_id,
      localId: factura.localId,
      nombre: linea.producto,
      unidadDeUso: linea.unidad_de_uso,
      proveedorId: factura.proveedorId,
      precioCentimos: precio,
      formato: linea.formato,
      factor: Number(linea.factor),
      origen: 'factura',
      referencia: { facturaId: factura.id, numero: factura.numero, albaranId: linea.albaran_id },
      soloSiCambia: true,
    });
    if (puesto !== null) frases.push({ producto: linea.producto, frase: puesto.cambio.frase });
  }

  const organizacionId = laOrganizacionDeLaSesion(contexto);
  await contexto.sql`
    select estook.anotar(
      ${organizacionId}::uuid, 'cambiar', 'factura_de_compra', ${factura.id}, ${factura.localId}::uuid,
      ${JSON.stringify({ estado: factura.estado, diferencia_centimos: factura.diferenciaCentimos })}::text::jsonb,
      ${JSON.stringify({ estado, diferencia_centimos: diferencia, albaranes: ids.length })}::text::jsonb,
      null
    )
  `;
  if (!sinNada) {
    await publicar(contexto.sql, {
      tipo: 'factura.conciliada',
      organizacionId,
      localId: factura.localId,
      datos: {
        facturaId: factura.id,
        proveedorId: factura.proveedorId,
        proveedor: proveedor.nombre,
        tipo: factura.tipo,
        estado,
        diferenciaCentimos: diferencia,
      },
      correlacionId: contexto.correlacionId,
    });
  }

  return {
    facturaId: factura.id,
    estado,
    diferenciaCentimos: diferencia,
    frase: sinNada ? null : cuenta.frase,
    precios: frases,
  };
}

function comparadaAntes(numero: string): FalloDeAplicacion {
  return new FalloDeAplicacion('ya_hecho', {
    porque: `La factura ${numero} ya está comparada con sus compras. Vuelve a intentarlo en unos minutos.`,
  });
}

/** La factura que arregla un abono: del mismo proveedor, y que cobró de más. */
async function laQueArregla(
  contexto: Contexto,
  abono: FacturaGuardada,
  facturaId: string,
): Promise<{ readonly id: string; readonly diferenciaCentimos: number }> {
  const [fila] = await contexto.sql<{ id: string; diferencia: string }[]>`
    select id::text as id, diferencia_centimos::text as diferencia
      from estook.factura_de_compra
     where id = ${facturaId}::uuid and local_id = ${abono.localId}::uuid
       and proveedor_id = ${abono.proveedorId}::uuid and tipo = 'factura'
       and quitada_en is null and diferencia_centimos > ${REDONDEO_DE_LA_FACTURA}
  `;
  if (fila === undefined || abono.tipo !== 'abono') {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['arregla_a'],
      porque: 'Esa factura no cobró nada de más, o ya no está.',
    });
  }
  return { id: fila.id, diferenciaCentimos: Number(fila.diferencia) };
}

/** Vuelve a estar pendiente una factura que había cerrado un abono. Lo dicho a mano no se toca. */
async function reabrir(contexto: Contexto, facturaId: string): Promise<void> {
  await contexto.sql`
    update estook.factura_de_compra
       set resuelta_en = null, resuelta_por = null, resuelta_como = null
     where id = ${facturaId}::uuid and resuelta_como = 'abono' and quitada_en is null
  `;
}

/** Cómo está cada albarán que lista el papel. */
async function comoEstaCadaUno(
  contexto: Contexto,
  factura: FacturaGuardada,
  delPapel: readonly AlbaranDelPapel[],
  suyas: ReadonlySet<string>,
): Promise<AlbaranGuardado[]> {
  if (delPapel.length === 0) return [];
  const enOtras = await enOtrasFacturas(contexto, factura.localId, factura.proveedorId, factura.id);
  return delPapel.map((a): AlbaranGuardado => {
    const base = {
      numero: a.numero,
      fecha: a.fecha,
      importe_centimos: a.importe_centimos,
      albaran_id: a.albaran_id,
    };
    if (a.albaran_id !== null) {
      return { ...base, como: suyas.has(a.albaran_id) ? 'unida' : 'sin_marcar' };
    }
    const otra = enOtras.get(numeroDelPapel(a.numero));
    if (otra !== undefined) return { ...base, como: 'en_otra', en_la_factura: otra };
    return { ...base, como: a.no_ha_llegado === true ? 'no_ha_llegado' : 'falta' };
  });
}

/** Los albaranes de ese proveedor que ya están en otra factura, del último año: cobrados dos veces. */
export async function enOtrasFacturas(
  contexto: Contexto,
  localId: string,
  proveedorId: string,
  menosEsta: string | null,
): Promise<ReadonlyMap<string, string>> {
  const filas = await contexto.sql<{ numero: string; factura: string }[]>`
    select a.numero, f.numero as factura
      from estook.albaran a
      join estook.factura_de_compra f on f.id = a.factura_id
     where a.local_id = ${localId}::uuid and a.proveedor_id = ${proveedorId}::uuid
       and a.tipo = 'entrega' and a.numero is not null
       and f.id is distinct from ${menosEsta}::uuid
       and a.fecha > (${contexto.ahora}::timestamptz - interval '1 year')::date
     order by a.fecha
  `;
  return new Map(
    filas
      .map((f) => [numeroDelPapel(f.numero), f.factura] as const)
      .filter(([numero]) => numero !== ''),
  );
}

/** Vuelve a hacer la cuenta de una factura con lo que ya tiene, y una compra más si se dice. */
export async function volverAComparar(
  contexto: Contexto,
  factura: FacturaGuardada,
  masUna?: { readonly albaranId: string; readonly numero: string | null },
): Promise<SalidaDeConciliar> {
  const suyas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.albaran where factura_id = ${factura.id}::uuid
  `;
  const correcciones = await contexto.sql<{ id: string; importe: string }[]>`
    select l.id::text as id, l.importe_facturado_centimos::text as importe
      from estook.linea_de_albaran l
      join estook.albaran a on a.id = l.albaran_id
     where a.factura_id = ${factura.id}::uuid and l.importe_facturado_centimos is not null
  `;
  const buscado = numeroDelPapel(masUna?.numero ?? '');
  let puesta = false;
  return ponerSusCompras(contexto, factura, {
    albaranes: [...suyas.map((a) => a.id), ...(masUna === undefined ? [] : [masUna.albaranId])],
    correcciones: correcciones.map((c) => ({
      linea_de_albaran_id: c.id,
      importe_centimos: Number(c.importe),
    })),
    delPapel: factura.albaranesDelPapel.map((a) => {
      const esta =
        !puesta &&
        masUna !== undefined &&
        a.albaran_id === null &&
        buscado !== '' &&
        numeroDelPapel(a.numero) === buscado;
      if (esta) puesta = true;
      return {
        numero: a.numero,
        fecha: a.fecha,
        importe_centimos: a.importe_centimos,
        albaran_id: esta ? masUna.albaranId : a.albaran_id,
        no_ha_llegado: a.como === 'no_ha_llegado',
      };
    }),
    arreglaA: factura.arreglaA,
  });
}

/** Si cambia lo que cobró de más una factura, el abono que la arreglaba se vuelve a mirar. */
export async function volverAMirarSuAbono(contexto: Contexto, facturaId: string): Promise<void> {
  const abonos = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.factura_de_compra
     where arregla_a = ${facturaId}::uuid and quitada_en is null
  `;
  for (const a of abonos) {
    const abono = await laFacturaBloqueada(contexto, a.id);
    const [sigue] = await contexto.sql<{ si: boolean }[]>`
      select (quitada_en is null and coalesce(diferencia_centimos, 0) > ${REDONDEO_DE_LA_FACTURA}) as si
        from estook.factura_de_compra where id = ${facturaId}::uuid
    `;
    await volverAComparar(contexto, sigue?.si === true ? abono : { ...abono, arreglaA: null });
  }
}

// ── Apuntarla ────────────────────────────────────────────────────────────────

export interface FacturaYaGuardada {
  readonly id: string;
  readonly numero: string;
  /** El día en que se guardó, AAAA-MM-DD. */
  readonly fecha: string;
  readonly quien: string | null;
}

/** Si esa factura de ese proveedor ya está. Por su número, escrito como sea, y del mismo año. */
export async function laFacturaYaGuardada(
  contexto: Contexto,
  proveedorId: string,
  tipo: 'factura' | 'abono',
  numero: string,
  fecha: string | null,
  menosEsta: string | null = null,
): Promise<FacturaYaGuardada | null> {
  const buscado = numeroDelPapel(numero);
  if (buscado === '') return null;
  const filas = await contexto.sql<
    { id: string; numero: string; fecha: string; quien: string | null }[]
  >`
    select f.id::text as id, f.numero, p.nombre as quien,
           to_char(f.registrada_en at time zone 'Europe/Madrid', 'YYYY-MM-DD') as fecha
      from estook.factura_de_compra f
      left join estook.persona p on p.id = f.registrada_por
     where f.proveedor_id = ${proveedorId}::uuid and f.tipo = ${tipo}::estook.tipo_de_factura
       and ltrim(regexp_replace(upper(f.numero), '[^A-Z0-9]', '', 'g'), '0') = ${buscado}
       and to_jsonb(f) ->> 'quitada_en' is null
       and f.id is distinct from ${menosEsta}::uuid
       and (${fecha}::date is null
            or extract(year from f.fecha) = extract(year from ${fecha}::date))
     order by f.registrada_en desc
     limit 1
  `;
  return filas[0] ?? null;
}

/** Dos personas guardando la misma factura a la vez, desde dos móviles. */
export async function deUnaEnUna(contexto: Contexto, proveedorId: string): Promise<void> {
  await contexto.sql`
    select pg_advisory_xact_lock(hashtextextended(${`facturas:${proveedorId}`}, 0))
  `;
}

/** Apunta una factura, sin compararla todavía. */
export async function crearLaFactura(
  contexto: Contexto,
  proveedor: FichaDelProveedor,
  datos: {
    readonly tipo: 'factura' | 'abono';
    readonly numero: string;
    readonly fecha: string;
    /** Sin decir: sale de su forma de pago. */
    readonly venceEl?: string | null | undefined;
    readonly baseCentimos: number;
    readonly totalCentimos: number | null;
    readonly cargosCentimos: number;
    readonly notas?: string | null | undefined;
    readonly envioId?: string | undefined;
  },
): Promise<FacturaGuardada> {
  // «A 30 días» son treinta días desde la fecha de la factura.
  const venceEl =
    datos.venceEl !== undefined
      ? datos.venceEl
      : proveedor.diasDePago === null || datos.tipo === 'abono'
        ? null
        : masDias(fechaOperativa(datos.fecha), proveedor.diasDePago);
  const creadas = await contexto.sql<{ id: string }[]>`
    insert into estook.factura_de_compra (
      local_id, proveedor_id, tipo, numero, fecha, vence_el, base_centimos, total_centimos,
      notas, registrada_por, es_ejemplo
    )
    values (
      ${proveedor.localId}, ${proveedor.id}, ${datos.tipo}::estook.tipo_de_factura, ${datos.numero},
      ${datos.fecha}::date, ${venceEl}::date, ${datos.baseCentimos}, ${datos.totalCentimos},
      ${datos.notas ?? null}, ${contexto.personaId}, ${proveedor.esEjemplo}
    )
    returning id
  `;
  const id = creadas[0]?.id;
  if (id === undefined) throw new FalloDeAplicacion('sin_permiso');

  if (await hayFacturaEntera(contexto)) {
    if (datos.cargosCentimos !== 0) {
      await contexto.sql`
        update estook.factura_de_compra set cargos_centimos = ${datos.cargosCentimos} where id = ${id}
      `;
    }
    if (datos.envioId !== undefined) {
      await unirElPapel(contexto, proveedor.localId, datos.envioId, { id, fecha: datos.fecha });
    }
  }
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, 'crear', 'factura_de_compra', ${id},
      ${proveedor.localId}::uuid, null,
      ${JSON.stringify({ tipo: datos.tipo, numero: datos.numero, proveedor: proveedor.nombre, base_centimos: datos.baseCentimos })}::text::jsonb,
      null
    )
  `;
  return {
    id,
    localId: proveedor.localId,
    proveedorId: proveedor.id,
    tipo: datos.tipo,
    numero: datos.numero,
    fecha: datos.fecha,
    baseCentimos: datos.baseCentimos,
    cargosCentimos: datos.cargosCentimos,
    estado: 'sin_conciliar',
    diferenciaCentimos: null,
    albaranesDelPapel: [],
    arreglaA: null,
    resueltaComo: null,
  };
}

// ── Al registrar una compra ──────────────────────────────────────────────────

export interface LaFacturaDeEstaCompra {
  readonly id: string;
  readonly numero: string;
  /** «guardada»: vino con la compra. «unida»: ya estaba, y esperaba este albarán. */
  readonly como: 'guardada' | 'unida';
}

/**
 * Lo que hace una compra recién registrada con las facturas (0199, apartado 25):
 *
 *   · **Si ha venido con su factura**, se guarda sola en Facturas, con su papel y 6 años. O se une a
 *     la que ya estuviera, si alguien la adjuntó antes.
 *   · **Si una factura esperaba ese albarán**, se une solo y se vuelve a comparar.
 */
export async function unirASuFactura(
  contexto: Contexto,
  proveedor: FichaDelProveedor,
  compra: {
    readonly albaranId: string;
    readonly papel: 'albaran' | 'factura' | 'tique';
    readonly numero: string | null;
    readonly fecha: string;
    readonly sumaCentimos: number;
    readonly loQueCobra?:
      | {
          readonly base_centimos: number | null;
          readonly total_centimos: number | null;
          readonly cargos_centimos: number;
        }
      | undefined;
    readonly envioId?: string | undefined;
    /** Se registra desde una factura a la que le faltaba: el número que lista. */
    readonly deLaFactura?: { readonly factura_id: string; readonly numero: string } | undefined;
  },
): Promise<LaFacturaDeEstaCompra | null> {
  if (compra.papel === 'tique' || !(await hayFacturaEntera(contexto))) return null;
  await deUnaEnUna(contexto, proveedor.id);

  if (compra.papel === 'factura' && compra.numero !== null) {
    const ya = await laFacturaYaGuardada(
      contexto,
      proveedor.id,
      'factura',
      compra.numero,
      compra.fecha,
    );
    if (ya !== null) {
      const guardada = await laFacturaBloqueada(contexto, ya.id);
      if (compra.envioId !== undefined && !(await tienePapel(contexto, ya.id))) {
        await unirElPapel(contexto, proveedor.localId, compra.envioId, guardada);
      }
      await volverAComparar(contexto, guardada, {
        albaranId: compra.albaranId,
        numero: compra.numero,
      });
      return { id: ya.id, numero: ya.numero, como: 'unida' };
    }
    const base = compra.loQueCobra?.base_centimos ?? null;
    const nueva = await crearLaFactura(contexto, proveedor, {
      tipo: 'factura',
      numero: compra.numero,
      fecha: compra.fecha,
      // Sin leer lo que cobra, lo que suma lo registrado: es lo que ha dado por bueno una persona.
      baseCentimos: base ?? compra.sumaCentimos,
      totalCentimos: base === null ? null : (compra.loQueCobra?.total_centimos ?? null),
      cargosCentimos: base === null ? 0 : (compra.loQueCobra?.cargos_centimos ?? 0),
      envioId: compra.envioId,
    });
    await ponerSusCompras(contexto, nueva, {
      albaranes: [compra.albaranId],
      correcciones: [],
      delPapel: [],
      arreglaA: null,
    });
    return { id: nueva.id, numero: nueva.numero, como: 'guardada' };
  }

  const esperan = await contexto.sql<{ id: string; albaranes: AlbaranGuardado[] }[]>`
    select id::text as id, albaranes_del_papel as albaranes
      from estook.factura_de_compra
     where proveedor_id = ${proveedor.id}::uuid and local_id = ${proveedor.localId}::uuid
       and quitada_en is null
       and (faltan > 0 or id = ${compra.deLaFactura?.factura_id ?? null}::uuid)
     order by (id = ${compra.deLaFactura?.factura_id ?? null}::uuid) desc nulls last, fecha desc
  `;
  const buscado = numeroDelPapel(compra.numero ?? '');
  for (const f of esperan) {
    const suya = f.id === compra.deLaFactura?.factura_id;
    // Desde la propia factura vale aunque el número se haya escrito de otra forma.
    const numero = suya ? numeroDelPapel(compra.deLaFactura.numero) : buscado;
    const esta = f.albaranes.find(
      (a) => a.albaran_id === null && a.como !== 'en_otra' && numeroDelPapel(a.numero) === numero,
    );
    if (numero === '' || (esta === undefined && !suya)) continue;
    const guardada = await laFacturaBloqueada(contexto, f.id);
    await volverAComparar(contexto, guardada, {
      albaranId: compra.albaranId,
      numero: esta?.numero ?? compra.numero,
    });
    return { id: guardada.id, numero: guardada.numero, como: 'unida' };
  }
  return null;
}

export async function tienePapel(contexto: Contexto, facturaId: string): Promise<boolean> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select exists (
      select 1 from estook.papel_de_factura where factura_id = ${facturaId}::uuid
    ) as si
  `;
  return fila?.si === true;
}
