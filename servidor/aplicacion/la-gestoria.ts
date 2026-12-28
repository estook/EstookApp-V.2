import {
  CUENTAS_DE_FABRICA,
  FORMAS_DE_PAGO,
  elIvaDeLaCompra,
  elNumeroEntero,
  porTipos,
  type CompraParaLaGestoria,
  type CuentasDeLaGestoria,
  type FormaDePago,
  type UnaBase,
  type UnTrimestre,
  type VentaParaLaGestoria,
} from '@estook/dominio';
import type { Contexto } from './contrato.ts';
import type { RelojYFiscoDelLocal } from './desviacion.ts';
import { losCobrosAnulados } from './lo-anulado.ts';
import { loDeLasPlataformas } from './lo-de-las-plataformas.ts';
import { loDevueltoDeCadaDia } from './lo-devuelto-por-forma.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo de un trimestre, para la gestoría** (0243): el IVA de lo emitido y de lo comprado, los cobros de cada día,
 * las compras de cada proveedor y las horas del equipo.
 *
 * Lo leen quien lleva la empresa y la propia gestoría, que no ve ni la caja ni el equipo en ninguna otra
 * pantalla (0137). Por eso se lee como el sistema, **siempre de este local y de estas fechas**, y solo después
 * de haber mirado `accion.exportar_contabilidad`.
 *
 * Las ventas van **por la fecha del documento**, que es la que tiene Hacienda, y no por la jornada: el ticket de
 * la 1:00 del 1 de octubre es del cuarto trimestre.
 */

// ── Lo emitido ───────────────────────────────────────────────────────────────

interface FilaDelDocumento {
  id: string;
  entorno: 'pruebas' | 'real';
  tipo: string;
  serie: string;
  numero: number;
  fecha: string;
  desglose: { regimen: string; tipo: number; base: number; cuota: number }[];
  nombre: string | null;
  nif: string | null;
  rectifica_numero: number | null;
  rectifica_serie: string | null;
  rectifica_fecha: string | null;
  sustituye: string[];
}

export interface LoEmitido {
  readonly ventas: readonly VentaParaLaGestoria[];
  readonly iva: readonly UnaBase[];
  /** Los tickets y las facturas que hay detrás, sin contar los que solo sustituyen a otro. */
  readonly documentos: number;
  /** Si lo que hay es de prueba: no vale ante Hacienda. */
  readonly deprueba: boolean;
  /** Los que Hacienda no ha aceptado: no cuentan hasta que se corrigen. */
  readonly sinAceptar: number;
  /** Las que sustituyen a un ticket de otro trimestre, que ya se declaró: no se cuentan otra vez. */
  readonly deOtroTrimestre: readonly string[];
}

/**
 * Lo emitido, listo para pasarlo: cada factura y cada abono por su lado, y **los tickets juntos por día y por
 * serie**, que es como se apuntan.
 *
 * Una factura que sustituye a un ticket (o que corrige los datos de otra) **no vende nada nuevo**: si las dos son
 * de este trimestre, va ella con su cliente y no el ticket; si el ticket es de uno anterior, ya está declarado y
 * ella no suma. Así el total es siempre el de lo vendido, y el de un trimestre pasado no cambia.
 */
async function loEmitido(contexto: Contexto, localId: string, t: UnTrimestre): Promise<LoEmitido> {
  const todos = await enNombreDelSistema(
    contexto,
    () => contexto.sql<(FilaDelDocumento & { en_pie: boolean; corregido: boolean })[]>`
      select d.id::text as id, d.entorno, d.tipo, d.serie, d.numero,
             to_char(d.fecha_operacion, 'YYYY-MM-DD') as fecha,
             d.desglose, d.destinatario ->> 'nombre' as nombre,
             d.destinatario ->> 'identificador' as nif,
             o.numero as rectifica_numero, o.serie as rectifica_serie,
             to_char(o.fecha_operacion, 'YYYY-MM-DD') as rectifica_fecha,
             -- A qué sustituye entero: los tickets de una factura canjeada, o el documento con los datos mal.
             array(select k.ticket_id::text from facturacion.canje k where k.factura_id = d.id
                   union all
                   select r.documento_id::text where r.clase = 'datos'
                   union all
                   select x::text from unnest(r.tambien) x where r.clase = 'datos') as sustituye,
             facturacion.sigue_en_pie(d.id) as en_pie,
             exists (select 1 from facturacion.rehecho h where h.original_id = d.id) as corregido
        from facturacion.documento d
        left join facturacion.rectificacion r on r.rectificativa_id = d.id
        left join facturacion.documento o on o.id = r.documento_id
       where d.local_id = ${localId}::uuid
         and d.fecha_operacion between ${t.desde}::date and ${t.hasta}::date
         and d.origen <> 'ticket_de_prueba'
         -- Lo anulado, fuera; salvo que Hacienda no admita la anulación.
         and not exists (
           select 1 from facturacion.anulacion a
            where a.documento_id = d.id
              and coalesce((select p.queda from facturacion.paso_de_anulacion p
                             where p.anulacion_id = a.id order by p.en desc, p.id desc limit 1),
                           'sigue') <> 'no_salio')
       order by d.fecha_operacion, d.serie, d.numero
    `,
  );
  // Los de verdad. Solo si no hay ninguno se preparan los de prueba, y se dice.
  const deprueba = todos.length > 0 && todos.every((d) => d.entorno === 'pruebas');
  const suyos = todos.filter((d) => (d.entorno === 'pruebas') === deprueba);
  const sinAceptar = suyos.filter((d) => !d.en_pie && !d.corregido).length;
  const enPie = suyos.filter((d) => d.en_pie && !d.corregido);

  const aqui = new Set(enPie.map((d) => d.id));
  const deOtroTrimestre: string[] = [];
  const sustituidos = new Set<string>();
  const losQueVan: FilaDelDocumento[] = [];
  // Del último al primero: una factura corregida sustituye también a los tickets de la que corrige.
  for (const d of [...enPie].reverse()) {
    if (d.sustituye.length === 0) continue;
    if (sustituidos.has(d.id)) {
      for (const id of d.sustituye) sustituidos.add(id);
      continue;
    }
    if (d.sustituye.every((id) => aqui.has(id))) {
      for (const id of d.sustituye) sustituidos.add(id);
      losQueVan.push(d);
    } else {
      deOtroTrimestre.push(elNumeroEntero(d.serie, d.numero));
      sustituidos.add(d.id);
    }
  }
  for (const d of enPie) {
    if (d.sustituye.length === 0 && !sustituidos.has(d.id)) losQueVan.push(d);
  }

  const lasBases = (d: FilaDelDocumento): readonly UnaBase[] =>
    porTipos(d.desglose.map((x) => ({ tipo: x.tipo, base: x.base, cuota: x.cuota })));
  const ventas: VentaParaLaGestoria[] = [];
  const porDia = new Map<string, FilaDelDocumento[]>();
  for (const d of losQueVan) {
    if (d.tipo === 'F2') {
      const clave = `${d.fecha} ${d.serie}`;
      porDia.set(clave, [...(porDia.get(clave) ?? []), d]);
      continue;
    }
    const rectifica =
      d.rectifica_numero === null || d.rectifica_serie === null || d.rectifica_fecha === null
        ? null
        : {
            numero: elNumeroEntero(d.rectifica_serie, d.rectifica_numero),
            fecha: d.rectifica_fecha,
          };
    ventas.push({
      fecha: d.fecha,
      // Una con los datos corregidos es la factura buena, no un abono: va por su importe entero.
      que: rectifica !== null && d.sustituye.length === 0 ? 'abono' : 'factura',
      numero: elNumeroEntero(d.serie, d.numero),
      nombre: d.nombre,
      nif: d.nif,
      bases: lasBases(d),
      tickets: null,
      rectifica,
    });
  }
  for (const delDia of porDia.values()) {
    const enOrden = [...delDia].sort((a, b) => a.numero - b.numero);
    const [primero] = enOrden;
    const ultimo = enOrden.at(-1);
    if (primero === undefined || ultimo === undefined) continue;
    ventas.push({
      fecha: primero.fecha,
      que: 'tickets',
      numero: elNumeroEntero(primero.serie, primero.numero),
      nombre: null,
      nif: null,
      bases: porTipos(enOrden.flatMap((d) => [...lasBases(d)])),
      tickets: { cuantos: enOrden.length, ultimo: elNumeroEntero(ultimo.serie, ultimo.numero) },
      rectifica: null,
    });
  }
  ventas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.numero.localeCompare(b.numero));
  return {
    ventas,
    iva: porTipos(ventas.flatMap((v) => [...v.bases])),
    documentos: losQueVan.length,
    deprueba,
    sinAceptar,
    deOtroTrimestre: deOtroTrimestre.reverse(),
  };
}

// ── Lo comprado ──────────────────────────────────────────────────────────────

export interface AlbaranSinFactura {
  readonly fecha: string;
  readonly proveedor: string;
  readonly numero: string | null;
  /** Sin IVA. Nulo: no trae precios. */
  readonly base: number | null;
}

export interface LoComprado {
  readonly facturas: readonly CompraParaLaGestoria[];
  readonly iva: readonly UnaBase[];
  /** Las que no se sabe su IVA por tipos: falta el total del papel o no cuadra. */
  readonly sinSuIva: number;
  readonly sinNif: number;
  readonly sinFactura: readonly AlbaranSinFactura[];
}

async function loComprado(
  contexto: Contexto,
  localId: string,
  t: UnTrimestre,
): Promise<LoComprado> {
  const [facturas, lineas, albaranes] = await enNombreDelSistema(contexto, () =>
    Promise.all([
      contexto.sql<
        {
          id: string;
          tipo: 'factura' | 'abono';
          numero: string;
          fecha: string;
          base: string;
          total: string | null;
          cargos: string;
          proveedor: string;
          cif: string | null;
        }[]
      >`
        select f.id::text as id, f.tipo::text as tipo, f.numero, to_char(f.fecha, 'YYYY-MM-DD') as fecha,
               f.base_centimos::text as base, f.total_centimos::text as total,
               f.cargos_centimos::text as cargos, v.nombre as proveedor, v.cif
          from estook.factura_de_compra f
          join estook.proveedor v on v.id = f.proveedor_id
         where f.local_id = ${localId}::uuid and f.quitada_en is null and not f.es_ejemplo
           and f.fecha between ${t.desde}::date and ${t.hasta}::date
         order by f.fecha, v.nombre, f.numero
      `,
      // Lo que cubre cada una, por el tipo de IVA de su producto. Lo devuelto en su albarán, restando.
      contexto.sql<{ factura_id: string; tipo: string | null; importe: string | null }[]>`
        select a.factura_id::text as factura_id, p.iva_de_compra::text as tipo,
               sum((case when a.tipo = 'devolucion' then -1 else 1 end)
                   * coalesce(l.importe_facturado_centimos, l.importe_centimos))::text as importe
          from estook.albaran a
          join estook.linea_de_albaran l on l.albaran_id = a.id
          join estook.producto p on p.id = l.producto_id
         where a.local_id = ${localId}::uuid
           and a.factura_id = any (array(
                 select f.id from estook.factura_de_compra f
                  where f.local_id = ${localId}::uuid and f.quitada_en is null
                    and f.fecha between ${t.desde}::date and ${t.hasta}::date))
         group by a.factura_id, p.iva_de_compra
      `,
      contexto.sql<
        { fecha: string; proveedor: string; numero: string | null; base: string | null }[]
      >`
        select to_char(a.fecha, 'YYYY-MM-DD') as fecha, v.nombre as proveedor, a.numero,
               ((case when a.tipo = 'devolucion' then -1 else 1 end)
                 * (select sum(l.importe_centimos) from estook.linea_de_albaran l
                     where l.albaran_id = a.id))::text as base
          from estook.albaran a
          join estook.proveedor v on v.id = a.proveedor_id
         where a.local_id = ${localId}::uuid and a.factura_id is null and not a.es_ejemplo
           and a.fecha between ${t.desde}::date and ${t.hasta}::date
         order by a.fecha, v.nombre
      `,
    ]),
  );
  const compras = facturas.map((f): CompraParaLaGestoria => {
    const signo = f.tipo === 'abono' ? -1 : 1;
    const suyas = lineas.filter((l) => l.factura_id === f.id);
    // Con portes o descuentos de todo el papel no se sabe a qué tipo van: solo vale si todo va a uno.
    const bases = elIvaDeLaCompra({
      base: Number(f.base),
      total: f.total === null ? null : Number(f.total),
      lineas:
        Number(f.cargos) !== 0 || suyas.some((l) => l.importe === null)
          ? []
          : suyas.map((l) => ({
              tipo: l.tipo === null ? null : Number(l.tipo),
              importe: Number(l.importe),
            })),
    });
    return {
      fecha: f.fecha,
      abono: f.tipo === 'abono',
      numero: f.numero,
      nombre: f.proveedor,
      nif: f.cif === null || f.cif.trim() === '' ? null : f.cif.trim(),
      base: signo * Number(f.base),
      total: f.total === null ? null : signo * Number(f.total),
      bases:
        bases === null
          ? null
          : bases.map((b) => ({ tipo: b.tipo, base: signo * b.base, cuota: signo * b.cuota })),
    };
  });
  return {
    facturas: compras,
    iva: porTipos(compras.flatMap((c) => [...(c.bases ?? [])])),
    sinSuIva: compras.filter((c) => c.bases === null).length,
    sinNif: compras.filter((c) => c.nif === null).length,
    sinFactura: albaranes.map((a) => ({
      fecha: a.fecha,
      proveedor: a.proveedor,
      numero: a.numero,
      base: a.base === null ? null : Number(a.base),
    })),
  };
}

// ── Lo cobrado cada día ──────────────────────────────────────────────────────

export interface CobradoEnUnDia extends Readonly<Record<FormaDePago, number>> {
  readonly fecha: string;
  readonly plataformas: number;
  /** De un cierre a mano: lo que no era ni tarjeta ni efectivo, o que no se dijo. */
  readonly otros: number;
}

/** Con IVA: es el dinero que ha entrado. Los mismos números que Dinero › Cobros. */
async function loCobradoCadaDia(
  contexto: Contexto,
  localId: string,
  t: UnTrimestre,
): Promise<readonly CobradoEnUnDia[]> {
  const [cobros, cierres] = await enNombreDelSistema(contexto, () =>
    Promise.all([
      contexto.sql<{ cobro_id: string; fecha: string; forma: FormaDePago; importe: number }[]>`
        select x.id::text as cobro_id, x.fecha, p.forma, sum(p.importe)::integer as importe
          from (
            select c.id, to_char(((c.cobrado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date,
                                 'YYYY-MM-DD') as fecha
              from estook.cobro c
              join estook.local l on l.id = c.local_id
             where c.local_id = ${localId}::uuid
               and c.cobrado_en >= (${t.desde}::date::timestamp at time zone 'UTC') - interval '2 days'
               and c.cobrado_en < (${t.hasta}::date::timestamp at time zone 'UTC') + interval '3 days'
          ) x
          join estook.pago_vigente p on p.cobro_id = x.id and p.local_id = ${localId}::uuid
         where x.fecha between ${t.desde} and ${t.hasta}
         group by x.id, x.fecha, p.forma
      `,
      contexto.sql<
        { fecha: string; total: string; tarjeta: string | null; efectivo: string | null }[]
      >`
        select to_char(fecha_operativa, 'YYYY-MM-DD') as fecha, total_centimos::text as total,
               tarjeta_centimos::text as tarjeta, efectivo_centimos::text as efectivo
          from estook.cierre_de_caja
         where local_id = ${localId}::uuid and origen <> 'tpv' and not es_ejemplo
           and fecha_operativa between ${t.desde}::date and ${t.hasta}::date
      `,
    ]),
  );
  const anulados = new Set(
    (await losCobrosAnulados(contexto, { localId, desde: t.desde, hasta: t.hasta })).map(
      (c) => c.cobroId,
    ),
  );
  const devuelto = await loDevueltoDeCadaDia(contexto, localId, t.desde, t.hasta);
  const repartos = await enNombreDelSistema(contexto, () =>
    loDeLasPlataformas(contexto, localId, t.desde, t.hasta),
  );

  const dias = new Map<string, Record<FormaDePago | 'plataformas' | 'otros', number>>();
  const elDia = (fecha: string) => {
    const ya = dias.get(fecha);
    if (ya !== undefined) return ya;
    const nuevo = { efectivo: 0, tarjeta: 0, bizum: 0, cheque: 0, plataformas: 0, otros: 0 };
    dias.set(fecha, nuevo);
    return nuevo;
  };
  for (const c of cobros) {
    if (!anulados.has(c.cobro_id)) elDia(c.fecha)[c.forma] += c.importe;
  }
  for (const [fecha, d] of devuelto) {
    for (const forma of FORMAS_DE_PAGO) elDia(fecha)[forma] -= d[forma];
  }
  for (const [fecha, suyas] of repartos) {
    const vendido = suyas.reduce((s, p) => s + p.vendido, 0);
    if (vendido !== 0) elDia(fecha).plataformas += vendido;
  }
  // Un día con cobros de Estook TPV ya está contado, uno a uno: su cierre a mano no suma otra vez.
  const conCobros = new Set(cobros.map((c) => c.fecha));
  for (const c of cierres) {
    if (conCobros.has(c.fecha)) continue;
    const dia = elDia(c.fecha);
    const tarjeta = Number(c.tarjeta ?? 0);
    const efectivo = Number(c.efectivo ?? 0);
    dia.tarjeta += tarjeta;
    dia.efectivo += efectivo;
    dia.otros += Number(c.total) - tarjeta - efectivo;
  }
  return [...dias]
    .map(([fecha, d]) => ({ fecha, ...d }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

// ── Las horas ────────────────────────────────────────────────────────────────

export interface HorasParaLaGestoria {
  readonly persona: string;
  /** Un total por mes del trimestre, en segundos, en su orden. */
  readonly meses: readonly number[];
  /** Fichajes sin la salida: no suman nada hasta que se corrigen. */
  readonly sinCerrar: number;
}

/** Lo fichado por cada persona en cada mes. Solo su nombre y sus horas: nada más de ella. */
async function lasHoras(
  contexto: Contexto,
  localId: string,
  t: UnTrimestre,
): Promise<readonly HorasParaLaGestoria[]> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      { persona_id: string; persona: string; mes: number; segundos: string; sin_cerrar: number }[]
    >`
      select f.persona_id::text as persona_id, concat_ws(' ', p.nombre, p.apellidos) as persona,
             extract(month from f.fecha_operativa)::int as mes,
             coalesce(sum(estook.segundos_trabajados(f, f.salio_en))
                        filter (where f.salio_en is not null), 0)::text as segundos,
             (count(*) filter (where f.salio_en is null))::int as sin_cerrar
        from estook.fichaje f
        join estook.persona p on p.id = f.persona_id
       where f.local_id = ${localId}::uuid
         and f.fecha_operativa between ${t.desde}::date and ${t.hasta}::date
       group by f.persona_id, p.nombre, p.apellidos, mes
    `,
  );
  const primerMes = t.numero * 3 - 2;
  const personas = new Map<string, { persona: string; meses: number[]; sinCerrar: number }>();
  for (const f of filas) {
    const suya = personas.get(f.persona_id) ?? {
      persona: f.persona,
      meses: [0, 0, 0],
      sinCerrar: 0,
    };
    suya.meses[f.mes - primerMes] = Number(f.segundos);
    suya.sinCerrar += f.sin_cerrar;
    personas.set(f.persona_id, suya);
  }
  return [...personas.values()].sort((a, b) => a.persona.localeCompare(b.persona, 'es'));
}

// ── Todo junto ───────────────────────────────────────────────────────────────

export interface LoDelTrimestre {
  readonly emitido: LoEmitido;
  readonly comprado: LoComprado;
  readonly cobrado: readonly CobradoEnUnDia[];
  readonly horas: readonly HorasParaLaGestoria[];
}

export async function loDelTrimestre(
  contexto: Contexto,
  localId: string,
  t: UnTrimestre,
): Promise<LoDelTrimestre> {
  return {
    emitido: await loEmitido(contexto, localId, t),
    comprado: await loComprado(contexto, localId, t),
    cobrado: await loCobradoCadaDia(contexto, localId, t),
    horas: await lasHoras(contexto, localId, t),
  };
}

/** Solo los programas de contabilidad con IVA: en Canarias, Ceuta y Melilla su formato es otro. */
export const conProgramas = (local: RelojYFiscoDelLocal) => local.regimen === 'iva';

// ── Su correo y sus cuentas ──────────────────────────────────────────────────

export interface MiGestoria {
  readonly correo: string | null;
  readonly cuentas: CuentasDeLaGestoria;
  readonly enviado: {
    readonly en: string;
    readonly de: string;
    readonly por: string | null;
  } | null;
}

/** La API puede llegar antes que la migración (lección 225): sin la tabla, lo de fábrica y sin mandar nada. */
export async function hayDondeApuntarLaGestoria(contexto: Contexto): Promise<boolean> {
  const [fila] = await contexto.sql<{ hay: boolean }[]>`
    select to_regclass('estook.gestoria_del_local') is not null as hay
  `;
  return fila?.hay === true;
}

export async function miGestoria(contexto: Contexto, localId: string): Promise<MiGestoria> {
  const nada: MiGestoria = { correo: null, cuentas: CUENTAS_DE_FABRICA, enviado: null };
  if (!(await hayDondeApuntarLaGestoria(contexto))) return nada;
  const [f] = await contexto.sql<
    {
      correo: string | null;
      empresa: string | null;
      clientes: string;
      proveedores: string;
      ventas: string;
      compras: string;
      iva_de_ventas: string;
      iva_de_compras: string;
      enviado_en: string | null;
      enviado_de: string | null;
      enviado_por: string | null;
    }[]
  >`
    select g.correo, g.empresa, g.clientes, g.proveedores, g.ventas, g.compras, g.iva_de_ventas,
           g.iva_de_compras, g.enviado_de, p.nombre as enviado_por,
           to_char(g.enviado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as enviado_en
      from estook.gestoria_del_local g
      left join estook.persona p on p.id = g.enviado_por
     where g.local_id = ${localId}::uuid
  `;
  if (f === undefined) return nada;
  return {
    correo: f.correo,
    cuentas: {
      empresa: f.empresa,
      clientes: f.clientes,
      proveedores: f.proveedores,
      ventas: f.ventas,
      compras: f.compras,
      ivaDeVentas: f.iva_de_ventas,
      ivaDeCompras: f.iva_de_compras,
    },
    enviado:
      f.enviado_en === null || f.enviado_de === null
        ? null
        : { en: f.enviado_en, de: f.enviado_de, por: f.enviado_por },
  };
}
