import { z } from 'zod';
import {
  esUnMovimientoDelReparto,
  loQueDiceElDatafono,
  type LoQueFaltaParaVender,
} from '@estook/dominio';
import {
  loDeLasPlataformas,
  loVendidoPorTodas,
  type LoDeUnaPlataforma,
} from '../lo-de-las-plataformas.ts';
import {
  NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA,
  cuantosDiasLleva,
  elNumeroEntero,
  elPeriodoDeNegocio,
  enDinero,
  laDiferenciaEnTexto,
  loQueSeProponeRetirar,
} from '@estook/dominio';
import { documentoDelZ } from '@estook/documentos';
import { hacerElPdf, hechoEl, laMarcaDelLocal, type UnPdf } from '../documentos.ts';
import type {
  FormaDePago,
  ElRecuento,
  LosDescuentosDeLaCaja,
  MotivoDeLaDiferencia,
  PeriodoDeNegocio,
} from '@estook/dominio';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { elLocalDeLaSesion } from '../alta.ts';
import { enNombreDelSistema } from '../pago.ts';
import { loDevueltoDeLoSustituido } from '../de-que-ticket-es.ts';
import { loAnuladoTrasCerrar, losCobrosAnulados } from '../lo-anulado.ts';
import {
  loDevueltoDeCadaDia,
  loDevueltoDeUnaCaja,
  NADA_DEVUELTO,
  sumarPorForma,
  totalDe,
} from '../lo-devuelto-por-forma.ts';
import { elLocalDelServicio, elTituloDeLaCuenta, laJornadaDeHoy } from '../sala.ts';
import {
  elCajonDelAparato,
  lasFormasDelLocal,
  laCajaAbiertaDe,
  loCobradoDelDia,
  losDiasDeLaCaja,
  loDeLaUltimaVez,
  loQueDeberiaHaberEn,
  loQueLlevaLaCaja,
  losAjustesDeLaCaja,
  losMovimientosParaElPapel,
  nombreCorto,
  puedeLlevarLaCaja,
  quienYCuando,
  type LosAjustesDeLaCaja,
  type UnDiaDeLaCaja,
  type UnMovimientoDeLaCaja,
} from '../caja.ts';
import { laGenteDelReparto } from '../el-reparto.ts';
import { loQueFaltaParaVender } from '../las-puertas.ts';
import { comoLista } from '../listas.ts';
import {
  losCanceladosPorDecir,
  type PedidoCanceladoPorDecir,
} from '../el-almacen-de-las-plataformas.ts';

/**
 * **Lo que se pregunta de la caja** (R3 · 1, decisión 0144):
 *
 *   la_caja           en Estook TPV: el cajón del aparato, si está abierta, lo que se propone al abrir,
 *                     los ajustes y lo que puede hacer quien está
 *   como_va_la_caja   el X: lo cobrado, lo movido y lo que debería haber, sin cerrarla
 *   cierres_de_caja   en Estook, con Pro: hoy en vivo y un día por fila, **solo para ver**
 *   un_dia_de_caja    el día entero y cada caja con su Z
 */

// ═══ En Estook TPV ══════════════════════════════════════════════════════════════════

export interface LaCajaDelAparato {
  readonly cajon: { readonly id: string; readonly nombre: string } | null;
  readonly abierta: {
    readonly turnoId: string;
    readonly desde: string;
    readonly abiertaPor: string;
    readonly fondo: number;
    readonly fecha: string;
    /** Abierta otro día: «La caja del sábado 5 sigue abierta desde las 18:02» (0170). */
    readonly deOtroDia: boolean;
    /** Los días del restaurante que lleva abierta: 1 si es de hoy; del sábado al lunes, 3 (0170). */
    readonly dias: number;
  } | null;
  /** Lo que se dejó al cerrar la última vez: lo que se propone al abrir. Nulo el primer día. */
  readonly loDeLaUltimaVez: number | null;
  readonly ajustes: LosAjustesDeLaCaja;
  readonly formas: readonly FormaDePago[];
  /** Si quien está puede abrir y cerrar, y abrir el cajón, sin que lo apruebe nadie. */
  readonly puedoLlevarla: boolean;
  readonly puedoAbrirElCajon: boolean;
  /** Las mesas que siguen abiertas: al cerrar caja se avisa, sin parar. */
  readonly mesasAbiertas: number;
  /** El dinero que tienen que traer quienes reparten (0255): al cerrar se avisa, sin parar. */
  readonly porTraer: readonly LoQueTraera[];
  /**
   * **«Retirar»** (E2, 0152): el cajón pasa de la cifra del local. Solo a quien lleva la caja, y con lo
   * que se propone sacar a la caja fuerte. `vez` cuenta lo ya sacado: si se retira y vuelve a pasar,
   * es otro aviso y vuelve a salir. Nulo si no toca.
   */
  readonly retirar: {
    readonly propuesta: number;
    readonly desde: number;
    readonly vez: number;
  } | null;
  /**
   * **Los pedidos cancelados por decir** (0193): la plataforma los canceló después de aceptarlos y algo
   * bajó del almacén. La caja dice qué se llegó a hacer; si nadie lo dice, se guarda al cerrar. Una API
   * de antes no los dice.
   */
  readonly cancelados?: readonly PedidoCanceladoPorDecir[];
  /**
   * **Un solo cobro** (0260): la API guarda con cuánto paga el cliente y deja cobrar con tarjeta lo que
   * esperaba en efectivo. Una API de antes no lo dice, y el TPV no se lo pide.
   */
  readonly unSoloCobro?: true;
  /**
   * **Lo que falta para poder cobrar** (0275): sin la facturación no hay ticket, y se dice antes de abrir la
   * caja y no con el cliente delante. Nulo, nada. Una API de antes no lo dice.
   */
  readonly faltaParaVender?: LoQueFaltaParaVender | null;
}

export const laCaja = consulta<Record<string, never>, LaCajaDelAparato>({
  nombre: 'la_caja',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const [cajon, ajustes, hoy, puedo, mesas, cancelados, porTraer] = await Promise.all([
      elCajonDelAparato(contexto),
      losAjustesDeLaCaja(contexto, localId),
      laJornadaDeHoy(contexto, localId),
      contexto.sql<{ llevarla: boolean; cajon: boolean }[]>`
        select estook.puede_llevar_la_caja(${localId}::uuid) as llevarla,
               estook.puede_editar('accion.abrir_el_cajon', ${localId}::uuid)
                 or estook.puede_llevar_la_caja(${localId}::uuid) as cajon
      `,
      contexto.sql<{ cuantas: number }[]>`
        select count(*)::integer as cuantas from estook.cuenta
         where local_id = ${localId}::uuid and liberada_en is null and anulada_en is null
      `,
      losCanceladosPorDecir(contexto, localId),
      loQueTraeran(contexto, localId),
    ]);
    const [abierta, ultima] =
      cajon === null
        ? [null, null]
        : await Promise.all([
            laCajaAbiertaDe(contexto, cajon.id),
            loDeLaUltimaVez(contexto, cajon.id),
          ]);
    const puedoLlevarla = puedo[0]?.llevarla === true;
    let retirar: LaCajaDelAparato['retirar'] = null;
    // **Retirar, también en la caja de otro día** (0170): mientras siga abierta, sigue cobrando y el
    // cajón se llena igual.
    if (abierta !== null && puedoLlevarla) {
      const lleva = await loQueLlevaLaCaja(contexto, abierta.id);
      const enElCajon = loQueDeberiaHaberEn(abierta.fondo, lleva);
      const propuesta = loQueSeProponeRetirar({
        enElCajon,
        fondoDeSiempre: ajustes.fondoDeSiempre,
        fondoDeLaCaja: abierta.fondo,
      });
      if (enElCajon > ajustes.retirarDesde && propuesta > 0) {
        retirar = {
          propuesta,
          desde: ajustes.retirarDesde,
          // El cambio de quien reparte no es una retirada (0255).
          vez: lleva.movimientos.filter(
            (m) => m.tipo === 'sacar' && !esUnMovimientoDelReparto(m.motivo),
          ).length,
        };
      }
    }
    return {
      cajon,
      abierta:
        abierta === null
          ? null
          : {
              turnoId: abierta.id,
              desde: abierta.abiertaEn,
              abiertaPor: abierta.abiertaPorNombre,
              fondo: abierta.fondo,
              fecha: abierta.fecha,
              deOtroDia: abierta.fecha < hoy,
              dias: cuantosDiasLleva(abierta.fecha, hoy),
            },
      loDeLaUltimaVez: ultima,
      ajustes,
      formas: lasFormasDelLocal(ajustes),
      puedoLlevarla,
      puedoAbrirElCajon: puedo[0]?.cajon === true,
      mesasAbiertas: mesas[0]?.cuantas ?? 0,
      porTraer,
      retirar,
      unSoloCobro: true,
      cancelados,
      // Con la caja ya abierta no se pregunta: no se para a nadie que está trabajando.
      faltaParaVender: abierta === null ? await loQueFaltaParaVender(contexto, localId) : null,
    };
  },
});

/** Lo que tiene que entregar quien reparte: su cambio y lo cobrado en efectivo (0255). */
export interface LoQueTraera {
  readonly nombre: string;
  readonly importe: number;
}

async function loQueTraeran(contexto: Contexto, localId: string): Promise<readonly LoQueTraera[]> {
  return (await laGenteDelReparto(contexto, localId))
    .filter((p) => p.tieneQueEntregar > 0)
    .map((p) => ({ nombre: p.nombre, importe: p.tieneQueEntregar }));
}

export interface ComoVaLaCaja {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abiertaPor: string;
  readonly desde: string;
  readonly fondo: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. */
  readonly tarjetaDevuelta: number;
  /** De la tarjeta, lo pagado en la tienda online sin lo devuelto por ahí (0267): no está en el datáfono. */
  readonly enLaWeb: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly tickets: number;
  readonly deberiaHaber: number;
  readonly cajonSinVenta: number;
  readonly movimientos: readonly UnMovimientoDeLaCaja[];
  /** Las propinas en efectivo que hay en el cajón (E5, 0152). */
  readonly propinas: number;
  /** Las que fueron al bote (0140): no están en el cajón. */
  readonly propinasAlBote: number;
  /** De quién se recibió, si llegó entregada (E7, 0152): el fondo es lo que contó al entregarla. */
  readonly recibidaDe: string | null;
  /** Lo que traerán quienes reparten (0255): aún no está en el cajón, y se dice para que no falte. */
  readonly porTraer: readonly LoQueTraera[];
  /** **Los descuentos** de la caja (0173): cuántos, cuánto y de quién. */
  readonly descuentos?: LosDescuentosDeLaCaja;
  /**
   * **Lo de cada día, antes de contar** (0171; Richi, 8-dic: «al cerrarla dice los días, su cierre
   * automático y lo generado cada día, y pide contar»). Uno si es de hoy. Cada día se cerró solo a
   * las 5:00 del siguiente; el cajón se cuenta una vez.
   */
  readonly dias: readonly {
    readonly fecha: string;
    readonly cobrado: number;
    readonly tickets: number;
  }[];
}

/** **«Cómo va»**, el X (Anexo 11.6): lo ven quien lleva la caja. Nada se cierra al mirarlo. */
export const comoVaLaCaja = consulta<Record<string, never>, ComoVaLaCaja>({
  nombre: 'como_va_la_caja',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    if (!(await puedeLlevarLaCaja(contexto, localId))) throw new FalloDeAplicacion('sin_permiso');
    const cajon = await elCajonDelAparato(contexto);
    const caja = cajon === null ? null : await laCajaAbiertaDe(contexto, cajon.id);
    if (cajon === null || caja === null) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'La caja no está abierta.' });
    }
    const lleva = await loQueLlevaLaCaja(contexto, caja.id);
    const dias = await losDiasDeLaCaja(contexto, localId, caja.id, caja.fecha);
    const recibida = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ nombre: string }[]>`
        select p.nombre from estook.turno_de_caja n
          join estook.turno_de_caja a on a.id = n.recibida_de
          join estook.persona p on p.id = a.cerrada_por
         where n.id = ${caja.id}::uuid
      `,
    );
    return {
      turnoId: caja.id,
      cajon: cajon.nombre,
      abiertaPor: caja.abiertaPorNombre,
      desde: caja.abiertaEn,
      fondo: caja.fondo,
      efectivo: lleva.efectivo,
      tarjeta: lleva.tarjeta,
      tarjetaDevuelta: lleva.tarjetaDevuelta,
      enLaWeb: lleva.enLaWeb,
      bizum: lleva.bizum,
      cheque: lleva.cheque,
      tickets: lleva.tickets,
      deberiaHaber: loQueDeberiaHaberEn(caja.fondo, lleva),
      cajonSinVenta: lleva.cajonSinVenta,
      movimientos: lleva.movimientos,
      propinas: lleva.propinas,
      propinasAlBote: lleva.propinasAlBote,
      porTraer: await loQueTraeran(contexto, localId),
      ...(lleva.descuentos === undefined ? {} : { descuentos: lleva.descuentos }),
      recibidaDe: recibida[0] === undefined ? null : nombreCorto(recibida[0].nombre),
      dias: dias.map((d) => ({ fecha: d.fecha, cobrado: loCobradoDelDia(d), tickets: d.tickets })),
    };
  },
});

// ═══ En Estook: Cierres de caja ═════════════════════════════════════════════════════

export interface UnaCajaDeHoy {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abiertaPor: string;
  readonly desde: string;
  /** El día del restaurante en que se abrió (0170). */
  readonly fecha: string;
  /** Sigue abierta de otro día: «La caja del sábado 5 sigue abierta desde las 18:02» (0170). */
  readonly deOtroDia: boolean;
  /** Lo que debería haber ahora en su cajón. */
  readonly enElCajon: number;
  /** El fondo con el que se abrió, que va dentro de lo del cajón (0240). */
  readonly fondo: number;
  readonly tarjeta: number;
  readonly tickets: number;
}

export interface UnDiaDeCaja {
  readonly fecha: string;
  /** Lo cobrado ese día menos lo devuelto, con IVA: es la caja (16.2 y 16.3). */
  readonly total: number;
  readonly diferencia: number;
  readonly cajas: number;
  readonly ultimaCerro: string;
  readonly ultimaHora: string;
  /** La primera caja que se abrió ese día, y quién (0193): «11:02 – 23:48». Nulo sin caja. */
  readonly abrioEn: string | null;
  readonly abrioPor: string;
  /** Alguna caja de ese día sigue abierta. */
  readonly abierto: boolean;
  /** Tiene lo de una caja que estuvo abierta varios días (0170): cada día va con lo suyo. */
  readonly conCajaDeVariosDias: boolean;
  /** Lo de Uber Eats y Glovo ese día (0193), aparte de la caja. */
  readonly plataformas: readonly LoDeUnaPlataforma[];
  /** Lo vendido: la caja más las plataformas, con IVA. */
  readonly vendido: number;
}

export interface LosCierresDeCaja {
  readonly hoy: readonly UnaCajaDeHoy[];
  readonly dias: readonly UnDiaDeCaja[];
  /** Si hay días antes de los que van: «Ver más días» (0193). Una API de antes no lo dice. */
  readonly hayMas: boolean;
  /** El primer día de los que van: «Ver más días» pide los de antes de él (0193). */
  readonly desde?: string;
  /** La jornada de ahora en el local (0240): lo que es hoy en el calendario. */
  readonly elDeHoy: string;
}

/** Los días de cada vez en la lista de cierres (0193): «Ver más días» trae los 30 de antes. */
export const DIAS_POR_VEZ = 30;

interface FilaDelTurno {
  readonly id: string;
  readonly cajon: string;
  readonly fecha: string;
  readonly abrio: string;
  readonly abierta_en: string;
  readonly cerro: string | null;
  readonly cerrada_en: string | null;
  readonly fondo: number;
  readonly contado_al_abrir: ElRecuento | null;
  readonly lo_de_la_ultima_vez: number | null;
  readonly contado_total: number | null;
  readonly datafono: number | null;
  readonly para_manana: number | null;
  readonly efectivo_cobrado: number | null;
  readonly tarjeta_cobrada: number | null;
  /** Nula en las cerradas antes de la 0194: se enseñan como salieron. */
  readonly tarjeta_devuelta: number | null;
  readonly en_la_web: number | null;
  readonly bizum_cobrado: number | null;
  readonly cheque_cobrado: number | null;
  readonly metido: number | null;
  readonly sacado: number | null;
  readonly devuelto: number | null;
  readonly tickets: number | null;
  readonly cajon_sin_venta: number | null;
  readonly deberia_haber: number | null;
  readonly diferencia: number | null;
  readonly motivo: MotivoDeLaDiferencia | null;
  readonly cajon_id: string;
  readonly propinas: number | null;
  readonly propinas_al_bote: number | null;
  readonly entregada_a: string | null;
  readonly recibida_de: string | null;
}

async function losTurnos(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  /** Con las que siguen abiertas desde antes: sus días aún no están apuntados (0212). */
  conLasAbiertas = false,
): Promise<FilaDelTurno[]> {
  return contexto.sql<FilaDelTurno[]>`
    select t.id::text as id, c.nombre as cajon, t.fecha_operativa::text as fecha,
           pa.nombre as abrio,
           to_char(t.abierta_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as abierta_en,
           pc.nombre as cerro,
           to_char(t.cerrada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cerrada_en,
           t.fondo, t.contado_al_abrir, t.lo_de_la_ultima_vez, t.contado_total, t.datafono,
           t.para_manana, t.efectivo_cobrado, t.tarjeta_cobrada, t.bizum_cobrado, t.cheque_cobrado,
           (to_jsonb(t) ->> 'tarjeta_devuelta')::integer as tarjeta_devuelta,
           (to_jsonb(t) ->> 'tarjeta_en_la_web')::integer as en_la_web,
           t.metido, t.sacado, t.devuelto, t.tickets, t.cajon_sin_venta, t.deberia_haber,
           t.diferencia, t.motivo_de_la_diferencia as motivo, t.cajon_id::text as cajon_id,
           t.propinas, t.propinas_al_bote, pe.nombre as entregada_a, pr.nombre as recibida_de
      from estook.turno_de_caja t
      join estook.cajon c on c.id = t.cajon_id
      join estook.persona pa on pa.id = t.abierta_por
      left join estook.persona pc on pc.id = t.cerrada_por
      left join estook.persona pe on pe.id = t.entregada_a
      left join estook.turno_de_caja tr on tr.id = t.recibida_de
      left join estook.persona pr on pr.id = tr.cerrada_por
     where t.local_id = ${localId}::uuid
       and (t.fecha_operativa between ${desde}::date and ${hasta}::date
            -- Una caja de varios días que cobró en estos días, aunque se abriera antes (0170).
            or exists (select 1 from estook.dia_de_la_caja d
                        where d.turno_id = t.id and d.fecha between ${desde}::date and ${hasta}::date)
            or (${conLasAbiertas}::boolean and t.cerrada_en is null
                and t.fecha_operativa <= ${hasta}::date))
     order by t.fecha_operativa desc, t.abierta_en
  `;
}

/**
 * **Lo de cada día de unas cajas** (0170): lo apuntado al cerrarlas. Una cerrada antes de la 0156 no
 * tiene días: es uno, el que se abrió, con lo de su Z. Una abierta, ninguno todavía.
 */
async function losDiasDeLosTurnos(
  contexto: Contexto,
  turnos: readonly FilaDelTurno[],
): Promise<Map<string, UnDiaDeLaCaja[]>> {
  const cerrados = turnos.filter((t) => t.cerrada_en !== null);
  const filas =
    cerrados.length === 0
      ? []
      : await enNombreDelSistema(
          contexto,
          () => contexto.sql<(UnDiaDeLaCaja & { turno_id: string })[]>`
            select turno_id::text as turno_id, fecha::text as fecha, efectivo, tarjeta, bizum,
                   cheque, tickets, devuelto
              from estook.dia_de_la_caja
             where turno_id = any (${comoLista(cerrados.map((t) => t.id))}::text::uuid[])
             order by fecha
          `,
        );
  const porTurno = new Map<string, UnDiaDeLaCaja[]>();
  for (const { turno_id, ...dia } of filas) {
    porTurno.set(turno_id, [...(porTurno.get(turno_id) ?? []), dia]);
  }
  for (const t of cerrados) {
    if (porTurno.has(t.id)) continue;
    porTurno.set(t.id, [
      {
        fecha: t.fecha,
        efectivo: t.efectivo_cobrado ?? 0,
        tarjeta: t.tarjeta_cobrada ?? 0,
        bizum: t.bizum_cobrado ?? 0,
        cheque: t.cheque_cobrado ?? 0,
        tickets: t.tickets ?? 0,
        devuelto: t.devuelto ?? 0,
      },
    ]);
  }
  return porTurno;
}

/** Los cajones se leen como el sistema: quien ve las ventas no tiene por qué ver los aparatos. */
async function losTurnosDelLocal(
  contexto: Contexto,
  localId: string,
  desde: string,
  hasta: string,
  conLasAbiertas = false,
): Promise<FilaDelTurno[]> {
  // Primero, que pueda ver la caja: el sistema solo lee lo de este local.
  const puede = await contexto.sql<
    { ve: boolean }[]
  >`select estook.ve_la_caja(${localId}::uuid) as ve`;
  if (puede[0]?.ve !== true) throw new FalloDeAplicacion('sin_permiso');
  return enNombreDelSistema(contexto, () =>
    losTurnos(contexto, localId, desde, hasta, conLasAbiertas),
  );
}

/**
 * Si el local tiene algo antes de `desde`: una caja o un pedido de una plataforma. Por sus índices
 * (el turno por local y fecha; el pedido por local y llegada), sin contar nada. Ya mirado que ve la caja.
 */
async function hayDiasAntes(contexto: Contexto, localId: string, desde: string): Promise<boolean> {
  const [fila] = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ hay: boolean }[]>`
      select exists (
               select 1 from estook.turno_de_caja t
                where t.local_id = ${localId}::uuid and t.fecha_operativa < ${desde}::date
             )
          or exists (
               select 1 from estook.pedido_de_uber u
                where u.local_id = ${localId}::uuid and u.cuenta_id is not null
                  and u.llego_en < ${desde}::date
             )
          or exists (
               select 1 from estook.pedido_de_glovo g
                where g.local_id = ${localId}::uuid and g.cuenta_id is not null
                  and g.llego_en < ${desde}::date
             ) as hay
    `,
  );
  return fila?.hay === true;
}

/** Un día suelto, un mes del calendario (hasta hoy si es el de ahora) o los treinta de cada vez. */
function losDiasQueSePiden(
  entrada: {
    readonly dia?: string | undefined;
    antes?: string | undefined;
    mes?: string | undefined;
  },
  hoy: string,
): readonly [string, string] {
  if (entrada.dia !== undefined) return [entrada.dia, entrada.dia];
  if (entrada.mes !== undefined) {
    const { desde, hasta } = elPeriodoDeNegocio('mes', `${entrada.mes}-01`, `${entrada.mes}-01`);
    return [desde, hoy >= desde && hoy < hasta ? hoy : hasta];
  }
  const hasta = entrada.antes === undefined ? hoy : menosDias(entrada.antes, 1);
  return [menosDias(hasta, DIAS_POR_VEZ - 1), hasta];
}

function menosDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

/**
 * **Cierres de caja** (0142 y 0144): en Estook, con Pro, Servicio › Jornada › Cierres de caja, **solo
 * para ver**. Hoy en vivo (lo que hay ahora en cada cajón) y un día por fila con el total y si cuadra.
 * «Buscar un día» pide ese día. **De 30 en 30 días** (0193): «Ver más días» pide los de antes de
 * `antes`, para no bajarse meses de golpe.
 */
export const cierresDeCaja = consulta<
  { dia?: string | undefined; antes?: string | undefined; mes?: string | undefined },
  LosCierresDeCaja
>({
  nombre: 'cierres_de_caja',
  entrada: z
    .object({
      dia: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      antes: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      // El calendario de un mes (0240): «2026-12».
      mes: z
        .string()
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
        .optional(),
    })
    .strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const hoy = await laJornadaDeHoy(contexto, localId);
    const [desde, hasta] = losDiasQueSePiden(entrada, hoy);
    // En el mes de hoy, también la que se abrió en el de antes y sigue abierta (0240).
    const turnos = await losTurnosDelLocal(
      contexto,
      localId,
      desde,
      hasta,
      entrada.mes !== undefined && hasta === hoy,
    );
    const devueltoDe = await loDevueltoDeCadaDia(contexto, localId, desde, hasta);
    const anuladoDe = await loAnuladoTrasCerrar(contexto, localId, desde, hasta);

    // Lo que sigue abierto es de hoy: en «Ver más días» no se repite.
    const abiertos = entrada.antes === undefined ? turnos.filter((t) => t.cerrada_en === null) : [];
    const hoyEnVivo: UnaCajaDeHoy[] = [];
    for (const t of abiertos) {
      const lleva = await enNombreDelSistema(contexto, () => loQueLlevaLaCaja(contexto, t.id));
      hoyEnVivo.push({
        turnoId: t.id,
        cajon: t.cajon,
        abiertaPor: nombreCorto(t.abrio),
        desde: t.abierta_en,
        fecha: t.fecha,
        deOtroDia: t.fecha < hoy,
        enElCajon: loQueDeberiaHaberEn(t.fondo, lleva),
        fondo: t.fondo,
        // Lo que debería decir su datáfono: lo mismo que dice su cierre (0226).
        tarjeta: loQueDiceElDatafono(lleva),
        tickets: lleva.tickets,
      });
    }

    // **Cada día con lo suyo** (0170): una caja que estuvo abierta del sábado al lunes pone en cada día
    // lo que se cobró ese día. Su diferencia, que es del cajón contado una vez, va al día en que se
    // abrió, como su recuento.
    const losDias = await losDiasDeLosTurnos(contexto, turnos);
    // **La que sigue abierta, también** (0193): lo cobrado hasta ahora va a su día, como al cerrarla.
    // Sin esto, «Hoy, en vivo» no sabía lo vendido de hoy ni lo sumaba a las plataformas.
    for (const t of abiertos) {
      losDias.set(t.id, await losDiasDeLaCaja(contexto, localId, t.id, t.fecha));
    }
    const enElDia = new Map<string, { turno: FilaDelTurno; dia: UnDiaDeLaCaja }[]>();
    for (const t of turnos) {
      for (const dia of losDias.get(t.id) ?? []) {
        if (dia.fecha < desde || dia.fecha > hasta) continue;
        enElDia.set(dia.fecha, [...(enElDia.get(dia.fecha) ?? []), { turno: t, dia }]);
      }
    }
    // Ya mirado que ve la caja: lo de las plataformas lo niega la base a quien no ve las ventas.
    const plataformas = await loDeLasPlataformas(contexto, localId, desde, hasta);
    const dias: UnDiaDeCaja[] = [];
    for (const [fecha, deEseDia] of enElDia) {
      const ultima = deEseDia.reduce((a, b) =>
        (a.turno.cerrada_en ?? '') > (b.turno.cerrada_en ?? '') ? a : b,
      ).turno;
      // La primera que se abrió ese día; si todas venían de otro día, la primera de ellas.
      const abiertasEseDia = deEseDia.filter(({ turno }) => turno.fecha === fecha);
      const primera = (abiertasEseDia.length > 0 ? abiertasEseDia : deEseDia).reduce((a, b) =>
        a.turno.abierta_en < b.turno.abierta_en ? a : b,
      ).turno;
      dias.push({
        fecha,
        total: Math.max(
          0,
          deEseDia.reduce((s, { dia }) => s + loCobradoDelDia(dia), 0) -
            totalDe(devueltoDe.get(fecha) ?? NADA_DEVUELTO) -
            totalDe(anuladoDe.get(fecha)?.pagos ?? NADA_DEVUELTO),
        ),
        diferencia: deEseDia
          .filter(({ turno }) => turno.fecha === fecha)
          .reduce((s, { turno }) => s + (turno.diferencia ?? 0), 0),
        // Una caja entregada a media tarde sigue siendo una caja: la entregada no cuenta (E7). Con las
        // que siguen abiertas de ese día.
        // Las abiertas ya están en el día (0193): no se cuentan dos veces.
        cajas: deEseDia.filter(({ turno }) => turno.entregada_a === null).length,
        ultimaCerro: nombreCorto(ultima.cerro ?? ''),
        ultimaHora: ultima.cerrada_en ?? '',
        abrioEn: primera.abierta_en,
        abrioPor: nombreCorto(primera.abrio),
        abierto: abiertos.some((t) => t.fecha <= fecha),
        conCajaDeVariosDias: deEseDia.some(({ turno }) => (losDias.get(turno.id)?.length ?? 0) > 1),
        plataformas: [],
        vendido: 0,
      });
    }
    // Cada día con lo suyo de las plataformas; y el día con pedidos y sin caja también sale.
    for (const fecha of plataformas.keys()) {
      if (dias.some((d) => d.fecha === fecha)) continue;
      dias.push({
        fecha,
        total: 0,
        diferencia: 0,
        cajas: 0,
        ultimaCerro: '',
        ultimaHora: '',
        abrioEn: null,
        abrioPor: '',
        abierto: false,
        conCajaDeVariosDias: false,
        plataformas: [],
        vendido: 0,
      });
    }
    const conLasPlataformas = dias.map((d) => {
      const suyas = plataformas.get(d.fecha) ?? [];
      return { ...d, plataformas: suyas, vendido: d.total + loVendidoPorTodas(suyas) };
    });
    conLasPlataformas.sort((a, b) => b.fecha.localeCompare(a.fecha));
    const hayMas = entrada.dia === undefined && (await hayDiasAntes(contexto, localId, desde));
    return { hoy: hoyEnVivo, dias: conLasPlataformas, hayMas, desde, elDeHoy: hoy };
  },
});

export interface UnaCajaCerrada {
  readonly turnoId: string;
  readonly cajon: string;
  readonly abrio: string;
  readonly abiertaEn: string;
  /** Contada al abrir, o «Está correcto»: lo de la última vez. */
  readonly abiertaContando: boolean;
  /** Lo contado al abrir frente a lo que se dejó: «Había 5,00 € menos». */
  readonly alAbrirHabia: number | null;
  readonly cerro: string | null;
  readonly cerradaEn: string | null;
  readonly fondo: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. */
  readonly tarjetaDevuelta: number;
  /** De la tarjeta, lo pagado en la tienda online sin lo devuelto por ahí (0267): no está en el datáfono. */
  readonly enLaWeb: number;
  readonly datafono: number | null;
  readonly bizum: number;
  readonly cheque: number;
  readonly movimientos: readonly UnMovimientoDeLaCaja[];
  readonly deberiaHaber: number;
  readonly contado: number | null;
  readonly diferencia: number | null;
  readonly motivo: MotivoDeLaDiferencia | null;
  readonly paraManana: number | null;
  readonly tickets: number;
  readonly cajonSinVenta: number;
  /** Las propinas en efectivo de esta caja que se quedaron en el cajón (E5, 0152). */
  readonly propinas: number;
  /** Las que fueron al bote (0140): no suman en lo que debería haber. */
  readonly propinasAlBote: number;
  /** E7: a quién se entregó («Ana») o de quién se recibió («Marcos»). */
  readonly entregadaA: string | null;
  readonly recibidaDe: string | null;
  /**
   * **Una caja de varios días** (0170): del día en que se abrió al último en que cobró; nulo si es de
   * uno. El día en que se abrió lleva su Z entero; los demás, solo lo cobrado ese día (`soloEsteDia`).
   */
  readonly variosDias: { readonly desde: string; readonly hasta: string } | null;
  readonly soloEsteDia: boolean;
}

export interface ElDiaDeCaja {
  readonly fecha: string;
  readonly total: number;
  readonly efectivo: number;
  readonly tarjeta: number;
  readonly bizum: number;
  readonly cheque: number;
  readonly tickets: number;
  readonly diferencia: number;
  readonly cajonSinVenta: number;
  readonly devuelto: number;
  /** Las propinas del día, las del cajón y las del bote (0140). */
  readonly propinas: number;
  readonly propinasAlBote: number;
  readonly cajas: readonly UnaCajaCerrada[];
  /**
   * **Lo vendido por Uber Eats y Glovo** (0193): lo cobran ellas, así que no está en la caja ni cambia
   * el arqueo. Con lo que se lleva cada una, que es un gasto y va aparte.
   */
  readonly plataformas: readonly LoDeUnaPlataforma[];
  /** Lo vendido del día: la caja más las plataformas, con IVA. */
  readonly vendido: number;
}

/** **Un día**, con el día entero arriba y cada caja con su Z (como Toast; Richi, 9-nov). */
export const unDiaDeCaja = consulta<{ fecha: string }, ElDiaDeCaja>({
  nombre: 'un_dia_de_caja',
  entrada: z.object({ fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const posibles = await losTurnosDelLocal(contexto, localId, entrada.fecha, entrada.fecha, true);
    const losDias = await losDiasDeLosTurnos(contexto, posibles);
    // La que sigue abierta, día a día también (0212), como en la lista: ni todo es de hoy, ni el domingo
    // de una caja abierta el sábado «no se abrió la caja».
    for (const t of posibles) {
      if (t.cerrada_en === null)
        losDias.set(t.id, await losDiasDeLaCaja(contexto, localId, t.id, t.fecha));
    }
    const turnos = posibles.filter(
      (t) =>
        t.cerrada_en !== null ||
        t.fecha === entrada.fecha ||
        losDias.get(t.id)?.some((d) => d.fecha === entrada.fecha),
    );
    // Ya mirado que ve la caja: lo de las plataformas lo niega la base a quien no ve las ventas.
    const plataformas =
      (await loDeLasPlataformas(contexto, localId, entrada.fecha, entrada.fecha)).get(
        entrada.fecha,
      ) ?? [];
    // Un día sin caja, pero con pedidos de Uber o de Glovo, también es un día de ventas.
    if (turnos.length === 0 && plataformas.length === 0)
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese día no se abrió la caja.' });
    const devueltoEn =
      (await loDevueltoDeCadaDia(contexto, localId, entrada.fecha, entrada.fecha)).get(
        entrada.fecha,
      ) ?? NADA_DEVUELTO;
    const devuelto = totalDe(devueltoEn);
    // Lo anulado con su caja ya cerrada también resta del día (0214): su Z no cambia.
    const anulado = (
      await loAnuladoTrasCerrar(contexto, localId, entrada.fecha, entrada.fecha)
    ).get(entrada.fecha);
    const restaEn = sumarPorForma([devueltoEn, anulado?.pagos ?? NADA_DEVUELTO]);
    const cajas: UnaCajaCerrada[] = [];
    /** Lo de cada caja en este día: lo que suma «Todo el día» (0170). */
    const delDia: (UnDiaDeLaCaja & { diferencia: number })[] = [];
    for (const t of turnos) {
      const lleva = await enNombreDelSistema(contexto, () => loQueLlevaLaCaja(contexto, t.id));
      const cerrada = t.cerrada_en !== null;
      const susDias = losDias.get(t.id) ?? [];
      const variosDias =
        susDias.length > 1
          ? {
              desde: susDias[0]?.fecha ?? t.fecha,
              hasta: susDias[susDias.length - 1]?.fecha ?? t.fecha,
            }
          : null;
      const esteDia = susDias.find((d) => d.fecha === entrada.fecha);
      // Abierta, o de un día: entera. De varios días, el día en que se abrió lleva el Z entero y los
      // demás solo lo suyo.
      const soloEsteDia = variosDias !== null && t.fecha !== entrada.fecha;
      if (esteDia !== undefined) {
        delDia.push({
          ...esteDia,
          diferencia: t.fecha === entrada.fecha ? (t.diferencia ?? 0) : 0,
        });
      }
      if (soloEsteDia) {
        cajas.push({
          turnoId: t.id,
          cajon: t.cajon,
          abrio: nombreCorto(t.abrio),
          abiertaEn: t.abierta_en,
          abiertaContando: false,
          alAbrirHabia: null,
          cerro: t.cerro === null ? null : nombreCorto(t.cerro),
          cerradaEn: t.cerrada_en,
          fondo: t.fondo,
          efectivo: esteDia?.efectivo ?? 0,
          tarjeta: esteDia?.tarjeta ?? 0,
          tarjetaDevuelta: 0,
          enLaWeb: 0,
          datafono: null,
          bizum: esteDia?.bizum ?? 0,
          cheque: esteDia?.cheque ?? 0,
          movimientos: [],
          deberiaHaber: 0,
          contado: null,
          diferencia: null,
          motivo: null,
          paraManana: null,
          tickets: esteDia?.tickets ?? 0,
          cajonSinVenta: 0,
          propinas: 0,
          propinasAlBote: 0,
          entregadaA: t.entregada_a === null ? null : nombreCorto(t.entregada_a),
          recibidaDe: t.recibida_de === null ? null : nombreCorto(t.recibida_de),
          variosDias,
          soloEsteDia: true,
        });
        continue;
      }
      cajas.push({
        turnoId: t.id,
        cajon: t.cajon,
        abrio: nombreCorto(t.abrio),
        abiertaEn: t.abierta_en,
        abiertaContando: t.contado_al_abrir !== null,
        alAbrirHabia:
          t.contado_al_abrir === null || t.lo_de_la_ultima_vez === null
            ? null
            : t.fondo - t.lo_de_la_ultima_vez,
        cerro: t.cerro === null ? null : nombreCorto(t.cerro),
        cerradaEn: t.cerrada_en,
        fondo: t.fondo,
        efectivo: cerrada ? (t.efectivo_cobrado ?? 0) : lleva.efectivo,
        tarjeta: cerrada ? (t.tarjeta_cobrada ?? 0) : lleva.tarjeta,
        tarjetaDevuelta: cerrada ? (t.tarjeta_devuelta ?? 0) : lleva.tarjetaDevuelta,
        enLaWeb: cerrada ? (t.en_la_web ?? 0) : lleva.enLaWeb,
        datafono: t.datafono,
        bizum: cerrada ? (t.bizum_cobrado ?? 0) : lleva.bizum,
        cheque: cerrada ? (t.cheque_cobrado ?? 0) : lleva.cheque,
        movimientos: lleva.movimientos,
        deberiaHaber: cerrada ? (t.deberia_haber ?? 0) : loQueDeberiaHaberEn(t.fondo, lleva),
        contado: t.contado_total,
        diferencia: t.diferencia,
        motivo: t.motivo,
        paraManana: t.para_manana,
        tickets: cerrada ? (t.tickets ?? 0) : lleva.tickets,
        cajonSinVenta: cerrada ? (t.cajon_sin_venta ?? 0) : lleva.cajonSinVenta,
        propinas: cerrada ? (t.propinas ?? lleva.propinas) : lleva.propinas,
        propinasAlBote: cerrada
          ? (t.propinas_al_bote ?? lleva.propinasAlBote)
          : lleva.propinasAlBote,
        entregadaA: t.entregada_a === null ? null : nombreCorto(t.entregada_a),
        recibidaDe: t.recibida_de === null ? null : nombreCorto(t.recibida_de),
        variosDias,
        soloEsteDia: false,
      });
    }
    const suma = (f: (c: UnaCajaCerrada) => number) => cajas.reduce((s, c) => s + f(c), 0);
    const delDiaSuma = (f: (d: (typeof delDia)[number]) => number) =>
      delDia.reduce((s, d) => s + f(d), 0);
    // **Todo el día, solo lo de este día** (0170): de una caja de varios días, lo que cobró hoy. Y menos
    // lo devuelto (0212), como en la lista de días, en Tickets y en el cierre.
    const total = Math.max(0, delDiaSuma((d) => loCobradoDelDia(d)) - totalDe(restaEn));
    return {
      fecha: entrada.fecha,
      total,
      // Y cada forma, menos lo devuelto en ella (0213): suman el total. El Z de cada caja no se toca.
      efectivo: Math.max(0, delDiaSuma((d) => d.efectivo) - restaEn.efectivo),
      tarjeta: Math.max(0, delDiaSuma((d) => d.tarjeta) - restaEn.tarjeta),
      bizum: Math.max(0, delDiaSuma((d) => d.bizum) - restaEn.bizum),
      cheque: Math.max(0, delDiaSuma((d) => d.cheque) - restaEn.cheque),
      tickets: Math.max(0, delDiaSuma((d) => d.tickets) - (anulado?.tickets ?? 0)),
      diferencia: delDiaSuma((d) => d.diferencia),
      cajonSinVenta: suma((c) => c.cajonSinVenta),
      devuelto,
      propinas: suma((c) => c.propinas),
      propinasAlBote: suma((c) => c.propinasAlBote),
      cajas,
      plataformas,
      vendido: total + loVendidoPorTodas(plataformas),
    };
  },
});

// ═══ En Estook: los cobros (0145) ════════════════════════════════════════════════════

export interface UnCobroEnEstook {
  readonly cobroId: string;
  readonly en: string;
  /** «Mesa 4», «Rápida 23 · Laura». */
  readonly titulo: string;
  /** Lo que pagó el cliente: con descuento, ya descontado (0173). */
  readonly importe: number;
  /** El descuento del cobro (0173), si lo tuvo: cuánto y cómo se dijo. */
  readonly descuento?: { readonly centimos: number; readonly como: string };
  readonly parte: number | null;
  readonly de: number | null;
  readonly pagos: readonly {
    readonly forma: 'efectivo' | 'tarjeta' | 'bizum' | 'cheque';
    readonly importe: number;
    /** Solo en efectivo: lo que dio el cliente, y el cambio. */
    readonly entregado: number | null;
    readonly cambio: number | null;
  }[];
  readonly cobradoPor: string;
  readonly camarero: string | null;
  readonly cajon: string;
  readonly turnoId: string;
  readonly ticket: { readonly documentoId: string; readonly numero: string };
  /** Lo devuelto después, con su rectificativa: un ticket devuelto entero da su importe. */
  readonly devuelto: number;
  /** Su ticket se anuló (0214): sale en la lista y no suma en los totales. */
  readonly anulado?: boolean;
}

export interface LosCobrosEnEstook {
  readonly desde: string;
  readonly hasta: string;
  /** Lo cobrado menos lo devuelto (0213), y así cada forma de pago: suman el total. */
  readonly totales: {
    readonly cobros: number;
    readonly total: number;
    readonly efectivo: number;
    readonly tarjeta: number;
    readonly bizum: number;
    readonly cheque: number;
    readonly devuelto: number;
  };
  readonly cobros: readonly UnCobroEnEstook[];
  /** Pidiendo un periodo (0242): sus fechas y sus flechas, lo de Uber Eats y Glovo, y lo de los cierres. */
  readonly delPeriodo?: {
    readonly periodo: PeriodoDeNegocio;
    readonly desde: string;
    readonly hasta: string;
    readonly hoy: string;
    readonly enCurso: boolean;
    readonly anteriorDel: string;
    readonly siguienteDel: string | null;
    /** Lo que pagó el cliente en las plataformas, con IVA. */
    readonly plataformas: number;
    /** Lo de los días cerrados a mano, sin Estook TPV: lo que se apuntó de cada forma, y el total. */
    readonly deLosCierres: {
      readonly dias: number;
      readonly total: number;
      readonly tarjeta: number;
      readonly efectivo: number;
      readonly otros: number;
    } | null;
  };
}

interface FilaDelCobro {
  readonly id: string;
  readonly en: string;
  readonly tipo: string;
  readonly mesa: string | null;
  readonly nombre: string | null;
  readonly numero_de_llevar: number | null;
  readonly importe: number;
  readonly descuento: number;
  readonly descuento_como: string | null;
  readonly parte: number | null;
  readonly de_partes: number | null;
  readonly pagos: {
    forma: 'efectivo' | 'tarjeta' | 'bizum' | 'cheque';
    importe: number;
    entregado: number | null;
  }[];
  readonly cobro_por: string;
  readonly camarero: string | null;
  readonly cajon: string;
  readonly turno_id: string;
  readonly documento_id: string;
  readonly serie: string;
  readonly numero: number;
  readonly devuelto: number;
}

/**
 * **Los cobros** (0145; Richi, 10-nov): Negocio › Dinero › Cobros, cada cobro con su hora, su mesa, cómo
 * se pagó, lo que dio el cliente y el cambio, quién lo cobró y su ticket. Y sus totales por forma de
 * pago, para el Resumen. Por días del restaurante (hoy, la semana, el mes…) o los de una caja (los de
 * su Z, «Sus tickets»). Solo para quien ve las ventas.
 */
export const losCobros = consulta<
  {
    dias?: string | undefined;
    dia?: string | undefined;
    turno_id?: string | undefined;
    periodo?: PeriodoDeNegocio | undefined;
    del?: string | undefined;
  },
  LosCobrosEnEstook
>({
  nombre: 'los_cobros',
  entrada: z
    .object({
      dias: z
        .string()
        .regex(/^\d{1,3}$/)
        .optional(),
      dia: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      turno_id: z.guid().optional(),
      // El mismo selector que las demás de Negocio (0242). Un año de cobros uno a uno no se lee: hasta el mes.
      periodo: z.enum(['dia', 'semana', 'mes']).optional(),
      del: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    })
    .strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const puede = await contexto.sql<
      { ve: boolean }[]
    >`select estook.ve_la_caja(${localId}::uuid) as ve`;
    if (puede[0]?.ve !== true) throw new FalloDeAplicacion('sin_permiso');
    const hoy = await laJornadaDeHoy(contexto, localId);
    const dias = Math.min(366, Math.max(1, Number(entrada.dias ?? '1')));
    const p =
      entrada.periodo === undefined || entrada.turno_id !== undefined
        ? null
        : elPeriodoDeNegocio(entrada.periodo, entrada.del ?? null, hoy);
    const desde = p?.desde ?? entrada.dia ?? menosDias(hoy, dias - 1);
    const hasta = p?.hasta ?? entrada.dia ?? hoy;
    const turno = entrada.turno_id ?? null;

    // Las cuentas, sus cajas y quién las cobró se leen como el sistema, ya mirado que puede.
    const filas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<FilaDelCobro[]>`
        select c.id::text as id,
               to_char(c.cobrado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as en,
               -- Lo que pagó el cliente: lo de la carta menos el descuento (0173).
               cu.tipo, m.nombre as mesa, cu.nombre,
               (to_jsonb(cu) ->> 'numero_de_llevar')::integer as numero_de_llevar,
               c.importe - c.descuento as importe, c.descuento,
               c.descuento_como, c.parte, c.de_partes,
               coalesce((select jsonb_agg(jsonb_build_object('forma', p.forma, 'importe', p.importe,
                                                            'entregado', p.entregado)
                                          order by p.forma)
                           from estook.pago_vigente p where p.cobro_id = c.id), '[]'::jsonb) as pagos,
               pc.nombre as cobro_por, pm.nombre as camarero, cj.nombre as cajon,
               t.id::text as turno_id, d.id::text as documento_id, d.serie, d.numero,
               coalesce((select sum(-dr.total)::integer
                           from facturacion.rectificacion r
                           join facturacion.documento dr on dr.id = r.rectificativa_id
                          where r.documento_id = d.id and r.clase = 'devolucion'
                            -- La anulada no resta (0170), como en Tickets y en la caja.
                            and facturacion.sigue_en_pie(dr.id)), 0) as devuelto
          from estook.cobro c
          join estook.turno_de_caja t on t.id = c.turno_id
          join estook.cajon cj on cj.id = t.cajon_id
          join estook.cuenta cu on cu.id = c.cuenta_id
          left join estook.mesa m on m.id = cu.mesa_id
          join estook.persona pc on pc.id = c.cobrado_por
          left join estook.persona pm on pm.id = cu.camarero_id
          join facturacion.documento d on d.id = c.documento_id
          join estook.local l on l.id = c.local_id
         where c.local_id = ${localId}::uuid
           and (${turno}::uuid is null or c.turno_id = ${turno}::uuid)
           -- **El día del cobro, no el de la caja** (22-nov, lección 277): una caja abierta el 18 y
           -- sin cerrar se llevaba al 18 lo cobrado el 22, y «Hoy» salía vacío. Cada cobro cuenta en
           -- la jornada en que se cobró, con la hora de corte del local.
           and (${turno}::uuid is not null
                or (
                  -- Antes de la jornada exacta, los de esos días con holgura, por su índice (0205).
                  c.cobrado_en >= (${desde}::date::timestamp at time zone 'UTC') - interval '2 days'
                  and c.cobrado_en < (${hasta}::date::timestamp at time zone 'UTC') + interval '3 days'
                  and ((c.cobrado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date
                        between ${desde}::date and ${hasta}::date))
         order by c.cobrado_en desc
      `,
    );
    // Lo devuelto sobre la factura de un ticket (0212), en su cobro: en Tickets restaba y aquí no.
    const enFacturas = new Map<string, number>();
    for (const x of await loDevueltoDeLoSustituido(
      contexto,
      localId,
      filas.map((f) => f.documento_id),
    )) {
      enFacturas.set(x.cobroId, (enFacturas.get(x.cobroId) ?? 0) + x.importe);
    }
    // Los de un ticket anulado salen, dichos, y no suman (0214).
    const anulados = new Set(
      (
        await losCobrosAnulados(
          contexto,
          turno === null ? { localId, desde, hasta } : { turnoId: turno },
        )
      ).map((c) => c.cobroId),
    );
    const cobros: UnCobroEnEstook[] = filas.map((f) => ({
      cobroId: f.id,
      ...(anulados.has(f.id) ? { anulado: true } : {}),
      en: f.en,
      titulo: elTituloDeLaCuenta(f),
      importe: f.importe,
      ...(f.descuento > 0
        ? { descuento: { centimos: f.descuento, como: f.descuento_como ?? '' } }
        : {}),
      parte: f.parte,
      de: f.de_partes,
      pagos: f.pagos.map((p) => ({
        forma: p.forma,
        importe: p.importe,
        entregado: p.forma === 'efectivo' ? p.entregado : null,
        cambio:
          p.forma === 'efectivo' && p.entregado !== null
            ? Math.max(0, p.entregado - p.importe)
            : null,
      })),
      cobradoPor: nombreCorto(f.cobro_por),
      camarero: f.camarero === null ? null : nombreCorto(f.camarero),
      cajon: f.cajon,
      turnoId: f.turno_id,
      ticket: { documentoId: f.documento_id, numero: elNumeroEntero(f.serie, f.numero) },
      devuelto: f.devuelto + (enFacturas.get(f.id) ?? 0),
    }));
    // **Lo devuelto, de su forma de pago** (0213). Por días, lo que se devolvió esos días, como el Panel,
    // el cierre y Tickets; de una caja, lo devuelto de lo que ella cobró.
    const devueltoEn =
      turno === null
        ? sumarPorForma([...(await loDevueltoDeCadaDia(contexto, localId, desde, hasta)).values()])
        : await loDevueltoDeUnaCaja(contexto, localId, turno);
    const devuelto = totalDe(devueltoEn);
    const losQueSuman = cobros.filter((c) => c.anulado !== true);
    const deLaForma = (forma: FormaDePago) =>
      Math.max(
        0,
        losQueSuman.reduce(
          (s, c) => s + c.pagos.filter((p) => p.forma === forma).reduce((t, p) => t + p.importe, 0),
          0,
        ) - devueltoEn[forma],
      );
    return {
      desde,
      hasta,
      totales: {
        cobros: losQueSuman.length,
        total: Math.max(0, losQueSuman.reduce((s, c) => s + c.importe, 0) - devuelto),
        efectivo: deLaForma('efectivo'),
        tarjeta: deLaForma('tarjeta'),
        bizum: deLaForma('bizum'),
        cheque: deLaForma('cheque'),
        devuelto,
      },
      cobros,
      ...(p === null
        ? {}
        : {
            delPeriodo: {
              periodo: entrada.periodo ?? 'dia',
              desde,
              hasta,
              hoy,
              enCurso: p.enCurso,
              anteriorDel: p.anteriorDel,
              siguienteDel: p.siguienteDel,
              plataformas: loVendidoPorTodas(
                [...(await loDeLasPlataformas(contexto, localId, desde, hasta)).values()].flat(),
              ),
              deLosCierres: await loDeLosCierres(contexto, localId, desde, hasta),
            },
          }),
    };
  },
});

/** Lo cerrado a mano, con lo que se apuntó de cada forma de pago. Lo que cerró Estook TPV ya está en sus cobros. */
async function loDeLosCierres(contexto: Contexto, localId: string, desde: string, hasta: string) {
  const [f] = await contexto.sql<
    { dias: number; total: string; tarjeta: string; efectivo: string; otros: string }[]
  >`
    select count(*)::int as dias, coalesce(sum(c.total_centimos), 0)::text as total,
           coalesce(sum(c.tarjeta_centimos), 0)::text as tarjeta,
           coalesce(sum(c.efectivo_centimos), 0)::text as efectivo,
           coalesce(sum(c.otros_centimos), 0)::text as otros
      from estook.cierre_de_caja c
      join estook.local l on l.id = c.local_id
     where c.local_id = ${localId}::uuid and c.origen <> 'tpv'
       and c.fecha_operativa between ${desde}::date and ${hasta}::date
       -- Un día con cobros de Estook TPV ya está contado, uno a uno: su cierre a mano no suma otra vez.
       and not exists (
         select 1 from estook.cobro k
          where k.local_id = c.local_id
            and k.cobrado_en >= ((c.fecha_operativa::timestamp + l.hora_de_corte::interval)
                                  at time zone l.zona_horaria)
            and k.cobrado_en < ((c.fecha_operativa::timestamp + interval '1 day'
                                  + l.hora_de_corte::interval) at time zone l.zona_horaria))
  `;
  return f === undefined || f.dias === 0
    ? null
    : {
        dias: f.dias,
        total: Number(f.total),
        tarjeta: Number(f.tarjeta),
        efectivo: Number(f.efectivo),
        otros: Number(f.otros),
      };
}

// ═══ En Estook: el Z de una caja, en PDF (0145) ═══════════════════════════════════════

/** «martes, 10 de noviembre de 2026». */
function elDiaLargo(fecha: string): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${fecha}T12:00:00Z`));
}

/**
 * **«Descargar su Z»** (0145; la maqueta de R3): el cierre de una caja, en A4, como salió al cerrarla. Lo
 * descarga quien ve las ventas, desde Servicio › Jornadas › Cierres de caja. No es un documento fiscal.
 */
export const elZEnPdf = consulta<{ turno_id: string }, UnPdf>({
  nombre: 'el_z_en_pdf',
  entrada: z.object({ turno_id: z.guid() }).strict(),
  exige: 'dato.ventas',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const cuando = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ fecha: string }[]>`
        select fecha_operativa::text as fecha from estook.turno_de_caja
         where id = ${entrada.turno_id}::uuid and local_id = ${localId}::uuid
      `,
    );
    const fecha = cuando[0]?.fecha;
    if (fecha === undefined) throw new FalloDeAplicacion('no_existe');
    const t = (await losTurnosDelLocal(contexto, localId, fecha, fecha)).find(
      (x) => x.id === entrada.turno_id,
    );
    if (t === undefined) throw new FalloDeAplicacion('no_existe');
    const marca = await laMarcaDelLocal(contexto, localId);
    const lleva = await enNombreDelSistema(contexto, () => loQueLlevaLaCaja(contexto, t.id));
    const cerrada = t.cerrada_en !== null;
    const efectivo = cerrada ? (t.efectivo_cobrado ?? 0) : lleva.efectivo;
    const tarjeta = cerrada ? (t.tarjeta_cobrada ?? 0) : lleva.tarjeta;
    const devuelta = cerrada ? (t.tarjeta_devuelta ?? 0) : lleva.tarjetaDevuelta;
    const enLaWeb = cerrada ? (t.en_la_web ?? 0) : lleva.enLaWeb;
    const bizum = cerrada ? (t.bizum_cobrado ?? 0) : lleva.bizum;
    const cheque = cerrada ? (t.cheque_cobrado ?? 0) : lleva.cheque;
    const deberia = cerrada ? (t.deberia_haber ?? 0) : loQueDeberiaHaberEn(t.fondo, lleva);
    const html = documentoDelZ({
      marca,
      hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
      caja: t.cajon,
      dia: elDiaLargo(fecha),
      abrio: `${quienYCuando(t.abrio, t.abierta_en, marca.zonaHoraria)}${t.contado_al_abrir === null ? '' : ' · contando'}`,
      cerro:
        t.cerro === null || t.cerrada_en === null
          ? null
          : `${quienYCuando(t.cerro, t.cerrada_en, marca.zonaHoraria)}${
              t.entregada_a === null ? '' : ` · entregada a ${nombreCorto(t.entregada_a)}`
            }`,
      delCajon: [
        {
          que: t.recibida_de === null ? 'Fondo' : `Recibida de ${nombreCorto(t.recibida_de)}`,
          importe: enDinero(t.fondo),
        },
        { que: 'Cobrado en efectivo', importe: enDinero(efectivo) },
        ...((t.propinas ?? lleva.propinas) > 0
          ? [{ que: 'Propinas en el cajón', importe: `+${enDinero(t.propinas ?? lleva.propinas)}` }]
          : []),
        ...losMovimientosParaElPapel(lleva.movimientos).map((m) => ({
          que: m.que,
          importe: `${m.importe < 0 ? '−' : '+'}${enDinero(Math.abs(m.importe))}`,
        })),
      ],
      deberiaHaber: enDinero(deberia),
      contado: t.contado_total === null ? null : enDinero(t.contado_total),
      comoCuadra: t.diferencia === null ? 'Sigue abierta' : laDiferenciaEnTexto(t.diferencia),
      cuadra: t.diferencia === 0,
      motivo: t.motivo === null ? null : NOMBRE_DEL_MOTIVO_DE_LA_DIFERENCIA[t.motivo],
      cobrado: enDinero(efectivo + tarjeta + bizum + cheque),
      formas: [
        { que: 'Efectivo', importe: enDinero(efectivo) },
        { que: 'Tarjeta', importe: enDinero(tarjeta) },
        ...(devuelta > 0
          ? [{ que: 'Devuelto con tarjeta', importe: `−${enDinero(devuelta)}` }]
          : []),
        ...(enLaWeb === 0 ? [] : [{ que: 'Pagado en la web', importe: enDinero(enLaWeb) }]),
        ...(devuelta > 0 || enLaWeb !== 0
          ? [
              {
                que: 'En el datáfono',
                importe: enDinero(
                  loQueDiceElDatafono({ tarjeta, tarjetaDevuelta: devuelta, enLaWeb }),
                ),
              },
            ]
          : []),
        ...(bizum > 0 ? [{ que: 'Bizum', importe: enDinero(bizum) }] : []),
        ...(cheque > 0 ? [{ que: 'Cheques', importe: enDinero(cheque) }] : []),
      ],
      paraManana: t.para_manana === null ? null : enDinero(t.para_manana),
      tickets: cerrada ? (t.tickets ?? 0) : lleva.tickets,
      cajonSinVenta: cerrada ? (t.cajon_sin_venta ?? 0) : lleva.cajonSinVenta,
      propinasAlBote: (() => {
        const alBote = cerrada
          ? (t.propinas_al_bote ?? lleva.propinasAlBote)
          : lleva.propinasAlBote;
        return alBote > 0 ? enDinero(alBote) : null;
      })(),
      // Los descuentos (0173): de los cobros, que no cambian; igual abierta que cerrada.
      descuentos:
        lleva.descuentos === undefined || lleva.descuentos.cuantos === 0
          ? null
          : {
              total: `${String(lleva.descuentos.cuantos)} · −${enDinero(lleva.descuentos.centimos)}`,
              quien: lleva.descuentos.quien.map(
                (q) => `${q.nombre} ${String(q.cuantos)} (−${enDinero(q.centimos)})`,
              ),
            },
    });
    const nombre = `z-${t.cajon.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${fecha}.pdf`;
    return hacerElPdf(contexto, html, {
      nombre,
      pie: `Cierre de caja · ${t.cajon} · ${fecha}`,
    });
  },
});
