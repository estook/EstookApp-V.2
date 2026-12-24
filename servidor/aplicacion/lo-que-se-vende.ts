import { aCentimos, alCentimo, costeDeLaReceta, porRacion, sinElIva } from '@estook/dominio';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { enNombreDelSistema } from './pago.ts';
import { elLibroDelLocal, loQueSeEligeDe } from './escandallos.ts';
import { MOTIVO_DE_VOLVER_SIN_COBRAR } from './sala.ts';

/**
 * Lo que se vende y cómo va el servicio, leído de las mesas de Estook TPV (la pausa del 8-nov,
 * 0142). Lo comparten Servicio › Jornadas › Información, Negocio › Informes y Servicio › Empleados.
 *
 * Se lee con las dos funciones de la 0112, que solo dan las mesas a quien ve las ventas de ese
 * local. **Desde M20C · 1 (0156, migración 0144) es lo cobrado**: un plato cuenta si se cobró y su
 * ticket sigue en pie; una mesa abierta no cuenta hasta que se cobra. Lo devuelto resta el día en que
 * se devuelve (`loDevueltoEn`), como en la caja y en Tickets; los platos devueltos dejan de contar
 * como platos (`cantidadVendida`).
 */

export interface LineaVendida {
  readonly lineaId: string;
  readonly cuentaId: string;
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly parteDe: string | null;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly destino: 'cocina' | 'barra' | 'ninguno';
  readonly cantidad: number;
  readonly precioCentimos: number;
  readonly pedidaEn: string;
  readonly mandadaEn: string | null;
  readonly marchadoEn: string | null;
  readonly salioEn: string | null;
  readonly quitadaEn: string | null;
  readonly motivoDeQuitar: string | null;
  readonly cambiada: boolean;
  readonly estabaHecho: boolean | null;
  readonly vuelveEn: string | null;
  readonly motivoDeVuelve: string | null;
  readonly camareroId: string | null;
  readonly jornada: string;
  readonly hora: number;
  /** 1 es lunes y 7 domingo. */
  readonly diaDeSemana: number;
  /** Se cobró, con su ticket en pie (0144). */
  readonly cobrada: boolean;
  /** Cuántas de sus unidades se han cobrado (0184): de «4 Cañas» con una pagada, una. */
  readonly cobradas: number;
  /** Lo que se le quitó con el descuento de su cobro, con IVA (0184). */
  readonly descuento: number;
  /** Las raciones devueltas de este plato (0144); las de dentro de un menú, con su menú. */
  readonly devueltas: number;
}

export interface MesaDelServicio {
  readonly cuentaId: string;
  readonly tipo: string;
  readonly personas: number | null;
  readonly camareroId: string | null;
  readonly liberadaEn: string | null;
  readonly anuladaEn: string | null;
  readonly motivoDeAnular: string | null;
  readonly jornada: string;
  /** Tiene algún cobro con su ticket en pie (0144). */
  readonly cobrada: boolean;
}

const enTexto = (fecha: Date | string | null): string | null =>
  fecha === null ? null : fecha instanceof Date ? fecha.toISOString() : fecha;

/** Las líneas de las mesas de un local entre dos jornadas, quitadas incluidas. */
export async function lasLineasVendidas(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<readonly LineaVendida[]> {
  try {
    const filas = await contexto.sql<
      {
        linea_id: string;
        cuenta_id: string;
        plato_id: string | null;
        menu_id: string | null;
        parte_de: string | null;
        nombre: string;
        seccion: string | null;
        destino: 'cocina' | 'barra' | 'ninguno';
        cantidad: number;
        precio_centimos: number;
        pedida_en: Date | string;
        mandada_en: Date | string | null;
        marchado_en: Date | string | null;
        salio_en: Date | string | null;
        quitada_en: Date | string | null;
        motivo_de_quitar: string | null;
        cambiada: boolean;
        estaba_hecho: boolean | null;
        vuelve_en: Date | string | null;
        motivo_de_vuelve: string | null;
        camarero_id: string | null;
        jornada: Date | string;
        hora: number;
        dia_de_semana: number;
        cobrada: boolean | null;
        devueltas: string | number | null;
        cobradas?: number | null;
        descuento?: number | null;
      }[]
    >`
      select * from estook.las_lineas_vendidas(${localId}::uuid, ${desde}::date, ${hasta}::date)
    `;
    const lineas = filas.map((f) => ({
      lineaId: f.linea_id,
      cuentaId: f.cuenta_id,
      platoId: f.plato_id,
      menuId: f.menu_id,
      parteDe: f.parte_de,
      nombre: f.nombre,
      seccion: f.seccion,
      destino: f.destino,
      cantidad: f.cantidad,
      precioCentimos: f.precio_centimos,
      pedidaEn: enTexto(f.pedida_en) ?? '',
      mandadaEn: enTexto(f.mandada_en),
      marchadoEn: enTexto(f.marchado_en),
      salioEn: enTexto(f.salio_en),
      quitadaEn: enTexto(f.quitada_en),
      motivoDeQuitar: f.motivo_de_quitar,
      cambiada: f.cambiada,
      estabaHecho: f.estaba_hecho,
      vuelveEn: enTexto(f.vuelve_en),
      motivoDeVuelve: f.motivo_de_vuelve,
      camareroId: f.camarero_id,
      jornada: (enTexto(f.jornada) ?? '').slice(0, 10),
      hora: f.hora,
      diaDeSemana: f.dia_de_semana,
      // La API de antes de la 0144 no las trae: sin ellas, como hasta ahora (lo pedido).
      cobrada: f.cobrada ?? true,
      devueltas: Number(f.devueltas ?? 0),
      // La API de antes de la 0184 no las trae: la línea entera y sin descuento, como hasta ahora.
      cobradas: f.cobradas ?? f.cantidad,
      descuento: f.descuento ?? 0,
    }));
    return conLoDeDentroDeLosMenus(lineas);
  } catch (fallo) {
    throw sinPermisoSiLoEs(fallo);
  }
}

/**
 * Las mesas de un local entre dos jornadas, anuladas incluidas. La venta rápida que volvió al ticket
 * sin cobrar (0187) no está: no se vendió ni se anuló nada, solo se abrió para cobrarla.
 */
export async function lasMesasDelServicio(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<readonly MesaDelServicio[]> {
  try {
    const filas = await contexto.sql<
      {
        cuenta_id: string;
        tipo: string;
        personas: number | null;
        camarero_id: string | null;
        liberada_en: Date | string | null;
        anulada_en: Date | string | null;
        motivo_de_anular: string | null;
        jornada: Date | string;
        cobrada: boolean | null;
      }[]
    >`
      select * from estook.las_mesas_del_servicio(${localId}::uuid, ${desde}::date, ${hasta}::date)
    `;
    return filas
      .filter((f) => f.motivo_de_anular !== MOTIVO_DE_VOLVER_SIN_COBRAR)
      .map((f) => ({
        cuentaId: f.cuenta_id,
        tipo: f.tipo,
        personas: f.personas === null ? null : f.personas,
        camareroId: f.camarero_id,
        liberadaEn: enTexto(f.liberada_en),
        anuladaEn: enTexto(f.anulada_en),
        motivoDeAnular: f.motivo_de_anular,
        jornada: (enTexto(f.jornada) ?? '').slice(0, 10),
        cobrada: f.cobrada ?? true,
      }));
  } catch (fallo) {
    throw sinPermisoSiLoEs(fallo);
  }
}

/**
 * **Lo de dentro de un menú, devuelto con su menú** (0144): la base sabe lo devuelto de la línea que
 * sale en el ticket; los platos de dentro de un menú no salen, y se devuelven en la misma proporción.
 */
function conLoDeDentroDeLosMenus(lineas: readonly LineaVendida[]): LineaVendida[] {
  const porId = new Map(lineas.map((l) => [l.lineaId, l]));
  return lineas.map((l) => {
    if (l.parteDe === null || l.devueltas > 0) return l;
    const menu = porId.get(l.parteDe);
    if (menu === undefined || menu.devueltas <= 0 || menu.cantidad <= 0) return l;
    return { ...l, devueltas: (menu.devueltas / menu.cantidad) * l.cantidad };
  });
}

/** Una devolución, con su día, su hora, su importe con IVA y de quién era la mesa. */
export interface UnaDevolucion {
  readonly en: Date;
  readonly jornada: string;
  readonly hora: number;
  readonly diaDeSemana: number;
  readonly importe: number;
  readonly camareroId: string | null;
  readonly cuentaId: string | null;
  /** De qué era la cuenta: la mesa, la barra o para llevar (el canal del Panel, 0212). */
  readonly tipo: string | null;
}

/**
 * **Lo devuelto entre dos jornadas** (0156): cada devolución en pie, **el día en que se devolvió**,
 * como en la caja y en Tickets (la Auditoría 3, 16.2: una sola cifra, lo cobrado menos lo devuelto).
 * Con la mesa y el camarero del ticket que devuelve, para Empleados. Lo lee el sistema: quien ve las
 * ventas ya ha pasado por `lasLineasVendidas`.
 */
export async function loDevueltoEn(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
): Promise<readonly UnaDevolucion[]> {
  // Lo lee el sistema, pero solo para quien ve las ventas de ese local, como las dos funciones.
  const [permiso] = await contexto.sql<{ ve: boolean }[]>`
    select estook.puede_ver('dato.ventas', ${localId}::uuid) as ve
  `;
  if (permiso?.ve !== true) throw new FalloDeAplicacion('sin_permiso');
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        en: Date | string;
        jornada: string;
        hora: number;
        dia_de_semana: number;
        importe: number;
        camarero_id: string | null;
        cuenta_id: string | null;
        tipo: string | null;
      }[]
    >`
      select dr.preparado_en as en,
             to_char((dr.preparado_en at time zone l.zona_horaria) - l.hora_de_corte::interval,
                     'YYYY-MM-DD') as jornada,
             extract(hour from (dr.preparado_en at time zone l.zona_horaria))::integer as hora,
             extract(isodow from (dr.preparado_en at time zone l.zona_horaria))::integer
               as dia_de_semana,
             (-dr.total)::integer as importe,
             su.camarero_id, su.cuenta_id, su.tipo
        from facturacion.rectificacion r
        join facturacion.documento dr on dr.id = r.rectificativa_id
        join estook.local l on l.id = dr.local_id
        -- Por su índice: con un «o» entre las dos, la base repasaba los cobros de todos (0205). Y del
        -- ticket de verdad, aunque se devuelva sobre la factura o la corrección que lo sustituye (0212).
        left join lateral (
          select cu.camarero_id::text as camarero_id, co.cuenta_id::text as cuenta_id, cu.tipo
            from estook.cobro co
            join estook.cuenta cu on cu.id = co.cuenta_id
           where co.documento_id = any (array(
                   with recursive de (id) as (
                     select r.documento_id
                     union
                     select x.id
                       from de
                      cross join lateral (
                        select k.ticket_id as id from facturacion.canje k where k.factura_id = de.id
                        union all
                        select h.original_id from facturacion.rehecho h where h.nuevo_id = de.id
                        union all
                        select c.documento_id from facturacion.rectificacion c
                         where c.rectificativa_id = de.id and c.clase = 'datos'
                      ) x
                   )
                   select id from de))
           order by co.cobrado_en limit 1
        ) su on true
       where dr.local_id = ${localId}::uuid and r.clase = 'devolucion'
         -- Antes de la jornada exacta, los de esos días con holgura, por su índice (0205).
         and dr.preparado_en >= (${desde}::date::timestamp at time zone 'UTC') - interval '2 days'
         and dr.preparado_en < (${hasta}::date::timestamp at time zone 'UTC') + interval '3 days'
         and facturacion.sigue_en_pie(dr.id)
         and ((dr.preparado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
               between ${desde}::date and ${hasta}::date
    `,
  );
  return filas.map((f) => ({
    en: new Date(f.en),
    jornada: f.jornada,
    hora: f.hora,
    diaDeSemana: f.dia_de_semana,
    importe: f.importe,
    camareroId: f.camarero_id,
    cuentaId: f.cuenta_id,
    tipo: f.tipo,
  }));
}

/** La suma de unas devoluciones, con IVA. */
export function sumaDe(devoluciones: readonly UnaDevolucion[]): number {
  return devoluciones.reduce((s, d) => s + d.importe, 0);
}

function sinPermisoSiLoEs(fallo: unknown): unknown {
  const codigo = (fallo as { code?: string } | null)?.code;
  if (codigo === '42501') return new FalloDeAplicacion('sin_permiso');
  return fallo;
}

/** Lo que cuenta como vendido: **lo cobrado** (0156) que no se quitó. */
export function seVendio(l: LineaVendida): boolean {
  return l.quitadaEn === null && l.cobrada;
}

/** Las raciones que cuentan de un plato vendido: las cobradas menos las devueltas. */
export function cantidadVendida(l: LineaVendida): number {
  return Math.max(0, l.cobradas - l.devueltas);
}

/** Una mesa cuenta (para el ticket medio, las personas) si se cobró y no se anuló. */
export function seCobro(m: MesaDelServicio): boolean {
  return m.anuladaEn === null && m.cobrada;
}

/**
 * **Lo que se cobró de una línea**, con IVA, en céntimos: sus unidades cobradas, menos el descuento de su
 * cobro (0212). Es lo que dicen la caja y el ticket, no el precio de la carta.
 */
export function importeDe(l: LineaVendida): number {
  return l.precioCentimos * l.cobradas - l.descuento;
}

/** Lo cobrado de una línea sin lo que se devolvió de ella, con IVA, en céntimos. */
export function importeSinLoDevuelto(l: LineaVendida): number {
  return l.cobradas <= 0 ? 0 : alCentimo((importeDe(l) * cantidadVendida(l)) / l.cobradas);
}

/** Sin IVA, con el tipo del local (el de restauración, 0,10 de fábrica si no se sabe). */
export function sinIva(conIva: number, tipo: number | null): number {
  return sinElIva(conIva, tipo);
}

/**
 * Lo que cuesta una ración de cada plato, del escandallo y con el Almacén de hoy (el coste no se
 * guarda, 0086). Nulo para el que no tiene escandallo o le falta algún precio: no se inventa.
 */
export async function losCostesDeLosPlatos(
  contexto: Contexto,
  localId: string,
  platos: readonly string[],
): Promise<ReadonlyMap<string, number | null>> {
  const libro = await elLibroDelLocal(contexto, localId, true);
  const costes = new Map<string, number | null>();
  for (const id of new Set(platos)) {
    const receta = libro.recetaDelPlato.get(id);
    if (receta === undefined || receta.lineas.length === 0) {
      costes.set(id, null);
      continue;
    }
    const coste = costeDeLaReceta(receta.lineas, libro.libro);
    const racion = porRacion(coste.milesimas, receta.raciones);
    // Con lo que se elige al pedir, de media: el refresco de la copa (0190, la parte 3).
    const alPedir = loQueSeEligeDe(libro, id);
    costes.set(
      id,
      racion === null || alPedir === null ? null : Number(aCentimos(racion + alPedir)),
    );
  }
  return costes;
}
