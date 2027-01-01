import { z } from 'zod';
import {
  guardarElPedidoCancelado,
  guardarLasCancelacionesPendientes,
} from '../el-almacen-de-las-plataformas.ts';
import {
  FORMAS_DE_PAGO,
  MOTIVOS_DEL_CAMBIO_DE_PAGO,
  MOTIVOS_DE_LA_DIFERENCIA,
  aQueSePuedeCambiar,
  loQueDiceElDatafono,
  porQueNoSeCambiaLaForma,
  type FechaOperativa,
  type FormaDePago,
  avisaDelDescuadre,
  MOTIVOS_PARA_METER,
  MOTIVOS_PARA_SACAR,
  POR_QUE_NO_SE_COBRA,
  abreElCajon,
  elCambio,
  elNumeroEntero,
  elTotalContado,
  esLoContado,
  fechaEnElLocal,
  laHoraDeLoHecho,
  CON_SU_JUSTIFICANTE,
  LO_COBRADO_SE_SUBE_HASTA_MS,
  laDescripcion,
  laLineaDeUnaParte,
  laLineaSinPlatos,
  loConsumido,
  laParte,
  porQueNoSeCobra,
  quedaAlgoPorServir,
  sinLosCeros,
  POR_QUE_NO_VA_EL_DESCUENTO,
  TOPE_DE_UN_TICKET,
  comoSeDiceElDescuento,
  cuantoSeDescuenta,
  dondeSeConsumio,
  porQueNoVaElDescuento,
  repartirElDescuento,
  type LineaVendida,
  type LosDescuentosDeLaCaja,
  type ElRecuento,
  type MotivoDeLaDiferencia,
} from '@estook/dominio';
import { publicar } from '../../eventos/bandeja.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { laOrganizacionDeLaSesion } from '../alta.ts';
import { enNombreDelSistema } from '../pago.ts';
import { loAnuladoTrasCerrar } from '../lo-anulado.ts';
import { apuntarLoDevueltoConTarjeta } from '../lo-devuelto-con-tarjeta.ts';
import {
  apuntarLoDeLaWeb,
  esDeLaWeb,
  siQuedaAlgoPagadoEnLaWeb,
  siSeEstaCobrandoEnLaWeb,
} from '../hay-pago-online.ts';
import { loQueFaltaParaVender } from '../las-puertas.ts';
import {
  loDevueltoDeCadaDia,
  NADA_DEVUELTO,
  sumarPorForma,
  totalDe,
} from '../lo-devuelto-por-forma.ts';
import { tocarElServicio } from '../al-segundo.ts';
import {
  aprobarConElPin,
  quienEsElPin,
  usarLaAprobacion,
  type OperacionQueSeAprueba,
} from '../aprobaciones.ts';
import { elRelojYElFisco, losTiposParaCobrar } from '../desviacion.ts';
import { lasLineasDelTicket } from '../el-iva-del-cobro.ts';
import {
  apuntarQueSeCobro,
  elRepartoDe,
  losQueTraeElReparto,
  elTicketDeLaBolsa,
  type ElTicketDeLaBolsa,
} from '../el-reparto.ts';
import { hayLoConsumido, prepararUnDocumento } from '../emitir.ts';
import { losDocumentosDeLaVenta } from '../de-que-ticket-es.ts';
import { bajarLoPendiente, ponerEnLaCola } from '../lo-vendido.ts';
import { cuandoEnElLocal, loDelLocalParaImprimir } from '../impresion.ts';
import {
  elLocalDelServicio,
  elTituloDeLaCuenta,
  laCuentaAbierta,
  laJornadaDeHoy,
  lasCuentas,
  losPases,
  losPlatos,
  loQueQuedaPorServirEn,
} from '../sala.ts';
import { huellaDeToken } from '../../dominio/secretos.ts';
import { elPinCifrado } from './aparato-para-fichar.ts';
import { soloEnLaCaja } from './aparatos.ts';
import { laRapidaPorHacer, mandarLoQueFalta } from './sala.ts';
import { comoLista } from '../listas.ts';
import {
  comoVaLaRonda,
  lasQueSeCobran,
  loCobradoDeUna,
  loCobradoEnLaRonda,
  loQueFaltaDe,
  loQueQuedaDe,
  loQueValen,
} from '../lo-cobrado.ts';
import {
  abrirElCajonDeEsteAparato,
  apuntarLosDiasDeLaCaja,
  avisarDelDescuadre,
  loCobradoDelDia,
  losDiasApuntadosDeLaCaja,
  losDiasDeLaCaja,
  type UnDiaDeLaCaja,
  elCajonDelAparato,
  elCajonOFallo,
  imprimirLaCaja,
  laCadenaDeLaCaja,
  laCajaAbiertaDe,
  laCajaEnPapel,
  lasFormasDelLocal,
  lasPropinasDe,
  loDeLaUltimaVez,
  loQueDeberiaHaberEn,
  loQueLlevaLaCaja,
  losAjustesDeLaCaja,
  losMovimientosParaElPapel,
  nombreCorto,
  puedeLlevarLaCaja,
  quienYCuando,
} from '../caja.ts';

/**
 * **La caja de Estook TPV** (R3 · 1, decisión 0144; Anexo 5.1, 10.5, 10.6 y 11.6; maqueta del 9-nov):
 *
 *   abrir_caja                 con lo de la última vez («Está correcto») o contando el cajón
 *   cobrar                     una cuenta entera, unos platos (o unas unidades), una parte igual o un
 *                              importe: un cobro, un ticket; en la caja, y en el comandero lo que no es
 *                              efectivo (0145). La mesa sigue abierta si se pide (0167)
 *   dejar_el_cobro_en_la_caja  el efectivo de una mesa, pendiente en la caja a nombre del camarero
 *   quitar_el_cobro_pendiente  el cliente pagó al final de otra forma
 *   quien_cobra_con_este_pin   en la caja, el PIN de quien cobra un pendiente, antes de cobrarlo
 *   mover_dinero               abrir el cajón para cambio, sacar o meter dinero, siempre con para qué
 *   cerrar_caja                contando a ciegas; la diferencia se ve con la caja ya cerrada
 *   explicar_la_diferencia     el motivo de un toque, después, una vez
 *   imprimir_como_va           el X, en papel
 *   imprimir_el_z              el Z de una caja cerrada (otra vez, sale «COPIA»)
 *   guardar_ajustes_de_la_caja quién abre, el recuento, a ciegas, el fondo, Bizum y el cheque; y desde
 *                              R3 · 2 · 1 (0152), escribir el total y los dos avisos; y desde la
 *                              0140, si las propinas se quedan en el cajón
 *   entregar_la_caja           el cambio de turno sin cerrar el día: se cuenta a ciegas y sigue abierta
 *                              a nombre de quien la recibe, con lo contado (E7, 0152)
 *   cambiar_la_forma_de_pago   se marcó efectivo y pagó con tarjeta: mueve la caja, no el ticket, y
 *                              solo con la caja de ese cobro abierta (M20C · 1, 0156)
 *
 * **Todo en la caja** (el aparato con cajón) y con quien tecleó su PIN. Abrir, cerrar y el cajón los
 * hace quien puede; si quien está no puede, lo aprueba un encargado con su PIN ahí mismo.
 */

const id = z.guid();

const loContado = z
  .record(z.string(), z.number().int().min(0).max(9999))
  .refine(esLoContado, 'Solo billetes y monedas de euro, contados enteros.');

/** E6 (0152): el total ya contado a mano, en lugar de billete a billete. */
const elTotalEscrito = z.number().int().min(0).max(100000000);

/**
 * **Lo contado, de una forma o de la otra** (E6, 0152): billete a billete, o escribiendo el total si el
 * local lo deja. Devuelve el recuento que se guarda (nulo si se escribió el total) y el total.
 */
function loQueSeConto(
  ajustes: { readonly contarEscribiendo: boolean },
  contado: ElRecuento | null | undefined,
  escrito: number | undefined,
): { readonly recuento: ElRecuento | null; readonly total: number } | null {
  if (contado != null && escrito !== undefined) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Cuenta de una forma: billete a billete o escribiendo el total.',
    });
  }
  if (escrito !== undefined) {
    if (!ajustes.contarEscribiendo) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'En este local se cuenta billete a billete.',
      });
    }
    return { recuento: null, total: escrito };
  }
  if (contado == null) return null;
  const recuento = sinLosCeros(contado);
  return { recuento, total: elTotalContado(recuento) };
}

// ── Lo de todos ────────────────────────────────────────────────────────────────────

/**
 * **Quién lo hace, y si hace falta un encargado.** Si quien está puede, nada; si no, sin PIN se pide
 * («lo_aprueba_un_encargado») y con PIN se aprueba ahí mismo. Devuelve quién lo aprobó.
 */
async function quienLoAprueba(
  contexto: Contexto,
  puede: boolean,
  que: {
    readonly operacion: OperacionQueSeAprueba;
    readonly sobre: string;
    readonly motivo: string;
    readonly pin: string | undefined;
    /** Quien lo pide, si no es quien está dentro (0179). */
    readonly pide?: string;
    /** Y su nombre, para que la pantalla diga «Lo pide Sara» al encargado. */
    readonly pideNombre?: string;
  },
): Promise<{ readonly aprobadoPor: string | null; readonly aprobacionId: string | null }> {
  if (puede) return { aprobadoPor: null, aprobacionId: null };
  if (que.pin === undefined) {
    throw new FalloDeAplicacion('lo_aprueba_un_encargado', {
      que: que.operacion,
      ...(que.pideNombre === undefined ? {} : { quien: que.pideNombre }),
    });
  }
  const aprobacionId = await aprobarConElPin(contexto, {
    operacion: que.operacion,
    sobre: que.sobre,
    motivo: que.motivo,
    pin: que.pin,
    ...(que.pide === undefined ? {} : { pide: que.pide }),
  });
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ aprobada_por: string }[]>`
      select aprobada_por::text as aprobada_por from estook.aprobacion where id = ${aprobacionId}::uuid
    `,
  );
  return { aprobadoPor: filas[0]?.aprobada_por ?? null, aprobacionId };
}

/** Lo hace la persona; lo aprobado por un encargado, el sistema con los dos nombres. */
async function comoQuien<T>(
  contexto: Contexto,
  aprobado: boolean,
  hacer: () => Promise<T>,
): Promise<T> {
  return aprobado ? enNombreDelSistema(contexto, hacer) : hacer();
}

async function apuntar(
  contexto: Contexto,
  accion: string,
  sobre: 'turno_de_caja' | 'cuenta' | 'movimiento_de_caja',
  sobreId: string,
  localId: string,
  despues: unknown,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${laOrganizacionDeLaSesion(contexto)}::uuid, ${accion}, ${sobre}, ${sobreId},
      ${localId}::uuid, null, ${JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

// ═══ Lo hecho sin internet (M20C · 2, 0157) ═════════════════════════════════════════

/**
 * **Cuándo se hizo**, si se hizo sin internet: la hora del servidor menos lo que dice el aparato que ha
 * pasado (0070). Nula si se hace ahora. La venta, el almacén y la caja van con esta hora; el documento
 * fiscal se prepara y se manda con la de ahora, que es la que pide Hacienda (Anexo 4.11).
 */
export function laHoraSinInternet(contexto: Contexto): Date | null {
  const hace = contexto.hechoHaceMs ?? null;
  return hace === null ? null : laHoraDeLoHecho(contexto.ahora, hace);
}

/**
 * **Quién lo hizo**. Lo normal: quien está en el aparato. **Lo hecho sin internet** sube con el turno de
 * quien lo hizo; si ese turno ya no vale (internet volvió al día siguiente), lo sube quien esté dentro
 * ahora y dice de quién era. Así lo cobrado nunca se queda sin subir. Solo se acepta sin internet, y de
 * alguien del local que podía hacerlo.
 */
async function quienLoHizo(
  contexto: Contexto,
  localId: string,
  hechoPor: string | undefined,
  puede: 'cobrar' | 'llevar_la_caja',
  prueba: LaPruebaDeQuienFue = {},
): Promise<{ readonly personaId: string; readonly otro: boolean }> {
  const enElAparato = contexto.personaId;
  if (enElAparato === null) throw new FalloDeAplicacion('sin_sesion');
  if (hechoPor === undefined || hechoPor === enElAparato) {
    return { personaId: enElAparato, otro: false };
  }
  if (laHoraSinInternet(contexto) === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Solo lo hecho sin internet sube a nombre de otra persona.',
    });
  }
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ puede: boolean }[]>`
      select case ${puede}
               when 'cobrar' then
                 estook.nivel_de_permiso(${hechoPor}::uuid, ${localId}::uuid, 'accion.cobrar')::text
                   = 'ver_y_editar'
               else
                 estook.nivel_de_permiso(${hechoPor}::uuid, ${localId}::uuid,
                                         'accion.llevar_la_caja')::text = 'ver_y_editar'
                 or (estook.nivel_de_permiso(${hechoPor}::uuid, ${localId}::uuid,
                                             'accion.tomar_nota')::text = 'ver_y_editar'
                     and exists (select 1 from estook.ajustes_del_tpv a
                                  where a.local_id = ${localId}::uuid and a.caja_la_abren = 'todos'))
             end as puede
    `,
  );
  if (filas[0]?.puede !== true) {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Quien lo hizo sin internet ya no puede hacerlo en este local.',
    });
  }
  if (
    puede === 'llevar_la_caja' &&
    !(await puedeLlevarLaCaja(contexto, localId)) &&
    !(await estuvoDeVerdad(contexto, hechoPor, prueba))
  ) {
    // No se rechaza: lo de la caja nunca se queda sin subir (0157). Se vuelve a intentar solo.
    throw new FalloDeAplicacion('todavia_no', {
      porque:
        'Espera a que entre en la caja un encargado con su PIN: lo sube a nombre de quien lo hizo.',
    });
  }
  return { personaId: hechoPor, otro: true };
}

/** Con qué se sabe que quien dice el aparato lo hizo de verdad (0210): su PIN o el turno que abrió con él. */
interface LaPruebaDeQuienFue {
  readonly pinCifrado?: string | undefined;
  readonly turno?: string | undefined;
}

/** El reloj del aparato y el del servidor no van clavados. */
const RELOJES_DISTINTOS_MS = 10 * 60_000;

/**
 * **Que estuvo de verdad** (0210): el nombre lo escribe el aparato, así que abrir, cerrar o mover dinero a
 * nombre de otra persona pide el PIN que tecleó, cifrado (vale una vez, 0070), o el turno que abrió con su
 * PIN en ese aparato y que valía a esa hora, aunque ahora ya no valga.
 */
async function estuvoDeVerdad(
  contexto: Contexto,
  personaId: string,
  prueba: LaPruebaDeQuienFue,
): Promise<boolean> {
  const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
  const cuando = laHoraSinInternet(contexto);
  if (terminalId === null || cuando === null) return false;
  if (prueba.turno !== undefined) {
    const huella = await huellaDeToken(prueba.turno);
    const antes = new Date(cuando.getTime() - RELOJES_DISTINTOS_MS).toISOString();
    const despues = new Date(cuando.getTime() + RELOJES_DISTINTOS_MS).toISOString();
    const filas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ vale: boolean }[]>`
        select true as vale from estook.turno_del_operador
         where huella = ${huella} and terminal_id = ${terminalId}::uuid
           and persona_id = ${personaId}::uuid
           and desde <= ${despues}::timestamptz
           and (hasta is null or hasta >= ${antes}::timestamptz)
      `,
    );
    if (filas.length > 0) return true;
  }
  if (prueba.pinCifrado !== undefined) {
    const leido = await elPinCifrado(contexto, terminalId, prueba.pinCifrado);
    if (leido?.nuevo === true) {
      // Con los frenos de siempre: un PIN que no es de nadie cuenta como fallo del aparato.
      const quien = await quienEsElPin(contexto, leido.pin, [
        'accion.llevar_la_caja',
        'accion.tomar_nota',
      ]);
      return quien.personaId === personaId;
    }
  }
  return false;
}

/** «Espera a que suba otro aparato»: lo de este va detrás, en su orden, y se vuelve a intentar. */
function esperaAOtroAparato(porque: string): FalloDeAplicacion {
  return new FalloDeAplicacion('todavia_no', { porque });
}

/**
 * **El ticket que la caja firmó sin internet para este cobro** (0159), por el código que nació al
 * cobrar, si ya lo subió y aún no tiene cobro. Nulo si no hay.
 */
async function elTicketDeLaCajaSinInternet(
  contexto: Contexto,
  localId: string,
  codigo: string,
): Promise<{ readonly id: string; readonly numero: string } | null> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; serie: string; numero: number }[]>`
      select d.id::text as id, d.serie, d.numero
        from facturacion.ticket_sin_internet t
        join facturacion.documento d on d.id = t.documento_id
       where t.codigo = ${codigo} and d.local_id = ${localId}::uuid
         and not exists (select 1 from estook.cobro c where c.documento_id = d.id)
    `,
  );
  const fila = filas[0];
  return fila === undefined
    ? null
    : { id: fila.id, numero: elNumeroEntero(fila.serie, fila.numero) };
}

// ═══ Abrir caja ═════════════════════════════════════════════════════════════════════

/** Lo que demuestra quién fue, con `hecho_por` (0210): el PIN que tecleó, cifrado, o su turno. */
const conSuPrueba = {
  su_pin_cifrado: z.string().trim().min(20).max(2000).optional(),
  su_turno: z.string().trim().min(20).max(200).optional(),
};

export const entradaAbrirCaja = z
  .object({
    turno_id: id,
    /** Billete a billete. Sin él, «Está correcto»: lo que se dejó la última vez. */
    contado: loContado.nullable().optional(),
    /** O el total ya contado, si el local lo deja (E6, 0152). */
    contado_total: elTotalEscrito.optional(),
    pin_del_encargado: z.string().optional(),
    /** Sin internet (0157): quien la abrió, si su turno ya no vale al subir. */
    hecho_por: id.optional(),
    ...conSuPrueba,
  })
  .strict();
export type EntradaAbrirCaja = z.infer<typeof entradaAbrirCaja>;

export interface CajaAbierta {
  readonly turnoId: string;
  readonly fondo: number;
  /** Lo contado frente a lo de la última vez: «Hay 5,00 € menos». Cero sin contar o sin última vez. */
  readonly frenteALaUltimaVez: number;
  readonly yaEstaba: boolean;
  readonly cajonAbierto: boolean;
}

/**
 * **Abrir caja** (Anexo 11.6, 0144): se propone lo que se dejó la última vez; «Está correcto» abre con
 * eso y «Contar» con lo contado, que dice si hay más o menos sin parar. El primer día, o con
 * «Recuento obligatorio», se cuenta. El cajón se abre para meter el fondo.
 */
export const abrirCaja = comando<EntradaAbrirCaja, CajaAbierta>({
  nombre: 'abrir_caja',
  empiezaServicio: true,
  entrada: entradaAbrirCaja,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],
  // **Sin internet se abre igual** (0157): si el corte pilla al abrir, sin caja no se cobraría.
  sinConexion: true,
  sinConexionHastaMs: LO_COBRADO_SE_SUBE_HASTA_MS,

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const sinInternet = laHoraSinInternet(contexto);
    const quien = await quienLoHizo(contexto, localId, entrada.hecho_por, 'llevar_la_caja', {
      pinCifrado: entrada.su_pin_cifrado,
      turno: entrada.su_turno,
    });
    const personaId = quien.personaId;
    // Lo de la caja va con la hora a la que se hizo; la jornada, también.
    const enSuHora: Contexto =
      sinInternet === null ? contexto : { ...contexto, ahora: sinInternet };
    const cajon = await elCajonOFallo(contexto);

    const abierta = await laCajaAbiertaDe(contexto, cajon.id);
    if (abierta?.id === entrada.turno_id) {
      return {
        turnoId: abierta.id,
        fondo: abierta.fondo,
        frenteALaUltimaVez: 0,
        yaEstaba: true,
        cajonAbierto: false,
      };
    }
    const hoy = await laJornadaDeHoy(enSuHora, localId);
    if (abierta !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          abierta.fecha < hoy
            ? 'La caja de ayer sigue abierta: ciérrala primero, contando el cajón.'
            : `Esta caja ya está abierta: la abrió ${abierta.abiertaPorNombre}.`,
      });
    }

    // **Sin poder hacer tickets no se abre** (0275): la base no deja cobrar, y se sabría con el cliente delante.
    // Lo abierto sin internet ya ha pasado: sube igual.
    if (sinInternet === null && (await loQueFaltaParaVender(contexto, localId)) !== null) {
      throw new FalloDeAplicacion('falta_la_facturacion');
    }

    const { aprobadoPor, aprobacionId } = await quienLoAprueba(
      contexto,
      // Sin internet solo la abre quien puede llevarla (lo mira `quienLoHizo` si es otro).
      quien.otro || (await puedeLlevarLaCaja(contexto, localId)),
      {
        operacion: 'llevar_la_caja',
        sobre: entrada.turno_id,
        motivo: 'Abrir la caja',
        pin: entrada.pin_del_encargado,
      },
    );

    const ajustes = await losAjustesDeLaCaja(contexto, localId);
    const ultima = await loDeLaUltimaVez(contexto, cajon.id);
    const conto = loQueSeConto(ajustes, entrada.contado, entrada.contado_total);
    // Escribiendo el total se guarda un recuento vacío: dice «se contó», y el fondo lleva el total.
    const contado: ElRecuento | null = conto === null ? null : (conto.recuento ?? {});
    if (contado === null && ajustes.recuentoAlAbrir) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'En este local se cuenta siempre al abrir: cuenta el cajón.',
      });
    }
    if (contado === null && ultima === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Es la primera vez: cuenta con cuánto empiezas.',
      });
    }
    const fondo = conto === null ? (ultima ?? 0) : conto.total;

    await comoQuien(
      contexto,
      aprobadoPor !== null || quien.otro,
      () =>
        contexto.sql`
        insert into estook.turno_de_caja
          (id, local_id, cajon_id, fecha_operativa, abierta_en, abierta_por, abierta_desde,
           abierta_aprobada_por, fondo, contado_al_abrir, lo_de_la_ultima_vez)
        values (${entrada.turno_id}::uuid, ${localId}::uuid, ${cajon.id}::uuid, ${hoy}::date,
                ${enSuHora.ahora.toISOString()}::timestamptz, ${personaId}::uuid,
                ${contexto.sesion?.aparato?.terminalId ?? null}::uuid, ${aprobadoPor}::uuid, ${fondo},
                ${contado === null ? null : JSON.stringify(contado)}::text::jsonb, ${ultima})
      `,
    );
    if (aprobacionId !== null) await usarLaAprobacion(contexto, aprobacionId);

    // Otra caja en un día ya cerrado lo reabre, con su motivo escrito (0080).
    await reabrirElDiaSiEstabaCerrado(
      contexto,
      localId,
      hoy,
      `Se abrió ${cajon.nombre} otra vez el mismo día`,
    );

    // Al subir lo hecho sin internet el cajón no se abre: ya se abrió entonces.
    const cajonAbierto =
      sinInternet === null ? await abrirElCajonDeEsteAparato(contexto, localId) : false;
    await apuntar(contexto, 'abrir_caja', 'turno_de_caja', entrada.turno_id, localId, {
      cajon: cajon.nombre,
      fondo,
      contada: contado !== null,
      ...(aprobadoPor === null ? {} : { aprobada_por: aprobadoPor }),
      ...(sinInternet === null ? {} : { sin_internet: sinInternet.toISOString() }),
      ...(quien.otro ? { abierta_por: personaId } : {}),
    });
    await tocarElServicio(contexto, localId);
    return {
      turnoId: entrada.turno_id,
      fondo,
      frenteALaUltimaVez: contado === null || ultima === null ? 0 : fondo - ultima,
      yaEstaba: false,
      cajonAbierto,
    };
  },
});

/** Si el día estaba cerrado, se reabre con su motivo: es lo que deja volver a cerrarlo (0080). */
async function reabrirElDiaSiEstabaCerrado(
  contexto: Contexto,
  localId: string,
  fecha: string,
  motivo: string,
): Promise<void> {
  await enNombreDelSistema(contexto, async () => {
    const filas = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.cierre_de_caja
       where local_id = ${localId}::uuid and fecha_operativa = ${fecha}::date and estado = 'cerrada'
       for update
    `;
    const cierre = filas[0];
    if (cierre === undefined) return;
    await contexto.sql`
      insert into estook.reapertura_de_jornada (cierre_id, local_id, motivo, reabierta_por)
      values (${cierre.id}::uuid, ${localId}::uuid, ${motivo}, ${contexto.personaId}::uuid)
    `;
    await contexto.sql`
      update estook.cierre_de_caja set estado = 'reabierta', actualizado_en = now()
       where id = ${cierre.id}::uuid
    `;
  });
}

// ═══ Cobrar ═════════════════════════════════════════════════════════════════════════

const unPago = z
  .object({
    forma: z.enum(FORMAS_DE_PAGO),
    importe: z.number().int().min(1).max(300000),
    entregado: z.number().int().min(1).max(10000000).nullable().optional(),
  })
  .strict();

/** Lo cobrado ya en la mesa, sin cajón: tarjeta, Bizum o cheque. Nunca efectivo. */
const unPagoEnLaMesa = z
  .object({
    forma: z.enum(['tarjeta', 'bizum', 'cheque']),
    importe: z.number().int().min(1).max(300000),
  })
  .strict();

/** Lo que cubre un cobro, igual al cobrar que al dejarlo pendiente en la caja. */
const loQueCubreLaEntrada = {
  cuenta_id: id,
  /** Lo que queda de la cuenta, unos platos, una parte igual o un importe (0167). */
  que: z.enum(['toda', 'platos', 'parte', 'importe']),
  lineas: z.array(id).min(1).max(200).optional(),
  /**
   * **Por platos, cuántas unidades de cada uno** (0167): 1 de «4 Cañas». Sin él, lo que quede de cada
   * plato elegido. Un menú se cobra entero.
   */
  cantidades: z
    .record(id, z.number().int().min(1).max(999))
    .refine((c) => Object.keys(c).length <= 200)
    .optional(),
  parte: z.number().int().min(1).max(20).optional(),
  de: z.number().int().min(2).max(20).optional(),
  /** Lo que el aparato enseñó: si la cuenta cambió entre medias, no se cobra a ciegas. */
  importe: z.number().int().min(1).max(300000),
};

/**
 * **«Liberar mesa después del cobro»** (0167): sin él, como diga el local (desmarcado de fábrica desde
 * la 0170). Con `false`, la mesa sigue abierta, pagada, y se libera después. Aun con `true`, una mesa
 * con algo por cobrar, sin mandar o por servir (0170) no se libera.
 */
const liberarLaMesa = z.boolean().optional();

/**
 * **El descuento al cobrar** (R3 · 2 · 2, 0173): un % (1 a 99) o unos euros. Solo si el local lo
 * enciende (Ajustes del TPV › Formas de pago) y al cobrar lo que queda de una vez: al dividir, no.
 */
const unDescuento = z
  .discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('porcentaje'), valor: z.number().int().min(1).max(99) }).strict(),
    z
      .object({ tipo: z.literal('importe'), centimos: z.number().int().min(1).max(300000) })
      .strict(),
  ])
  .optional();

/** Lo que se quita y cómo se dice, ya comprobado; sin descuento, 0 y nulo. */
function elDescuentoDelCobro(
  conDescuentos: boolean,
  que: 'toda' | 'platos' | 'parte' | 'importe',
  importe: number,
  descuento: z.infer<typeof unDescuento>,
): { readonly quita: number; readonly como: string | null } {
  if (descuento === undefined) return { quita: 0, como: null };
  if (!conDescuentos) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Los descuentos están apagados en este local: se encienden en Ajustes del TPV.',
    });
  }
  if (que !== 'toda') {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'El descuento va al cobrar lo que queda de una vez, no al dividir.',
    });
  }
  const no = porQueNoVaElDescuento(importe, descuento);
  if (no !== null)
    throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_NO_VA_EL_DESCUENTO[no] });
  return { quita: cuantoSeDescuenta(importe, descuento), como: comoSeDiceElDescuento(descuento) };
}

export const entradaCobrar = z
  .object({
    /** Nace en el aparato: repetir no cobra dos veces (0121). */
    cobro_id: id,
    ...loQueCubreLaEntrada,
    /** Cómo se paga. Sin él, solo para cobrar un pendiente: lo ya pagado y el efectivo. */
    pagos: z.array(unPago).min(1).max(4).optional(),
    /** Desde un aparato sin cajón, si hay más de una caja abierta: en cuál va (0145). */
    turno_id: id.optional(),
    /** En la caja: el efectivo que dejó pendiente un camarero (0145)… */
    pendiente_id: id.optional(),
    /** …y lo que da el cliente. Sin él, lo que apuntó el camarero (0260) o, si no lo dijo, justo. */
    entregado: z.number().int().min(1).max(10000000).optional(),
    /**
     * **Al final no paga en efectivo** (0260): lo que esperaba en la caja se cobra con tarjeta o Bizum, y
     * queda resuelto en el mismo cobro. No toca el cajón: vale también en el comandero.
     */
    en_vez_de_efectivo: z.enum(['tarjeta', 'bizum']).optional(),
    /**
     * El PIN de quien cobra: el cobro queda a su nombre aunque la caja la tenga otro (0145). **Estook TPV lo
     * pide siempre que se abre el cajón** (0260); sin él, a nombre de quien está dentro, como antes.
     */
    pin: z.string().optional(),
    /** «Han dejado propina» (0140): todo el cambio del efectivo o una parte. Fuera del ticket. */
    propina: z.number().int().min(1).max(100000).optional(),
    /**
     * **Cobrado sin internet** (M20C · 2, 0157): el código del justificante que se le dio al cliente,
     * nacido en el aparato. Con él recoge su ticket en estook.com/factura.
     */
    justificante: z.string().regex(CON_SU_JUSTIFICANTE).optional(),
    /**
     * **El ticket que firmó la caja sin internet** (T6 · 3, 0159), «T-LUR-C-2027-000012»: en vez del
     * justificante, el cliente se llevó el ticket. Lo sube la caja; el cobro se une a él.
     */
    ticket_sin_internet: z.string().min(1).max(60).optional(),
    /** Sin internet: quien cobró, si su turno ya no vale al subir. */
    hecho_por: id.optional(),
    liberar: liberarLaMesa,
    descuento: unDescuento,
  })
  .strict();
export type EntradaCobrar = z.infer<typeof entradaCobrar>;

export interface Cobrado {
  readonly cobroId: string;
  readonly documentoId: string;
  /** «T-IKA-2026-000124». */
  readonly numero: string;
  readonly cambio: number;
  /** Lo que queda por cobrar de la cuenta después de este cobro. */
  readonly queda: number;
  /** La mesa ha quedado libre: era lo último y se quería liberar. */
  readonly liberada: boolean;
  /** **No queda nada por cobrar** (0167), aunque la mesa siga abierta. */
  readonly pagada: boolean;
  readonly cajonAbierto: boolean;
  readonly yaEstaba: boolean;
  /** Quién cobró: quien tecleó su PIN, o quien está en el aparato. */
  readonly cobradoPor: string;
  /** Su nombre de pila, si tecleó su PIN (0260): para «lo abrió Lucía» del cajón. */
  readonly cobradoPorNombre?: string | null;
  /** Lo que se quedó de propina (E5, 0152); cero sin ella. El cambio ya la descuenta. */
  readonly propina: number;
  /** A dónde fue la propina (0140): al bote, de fábrica, o al cajón si el local lo tiene así. */
  readonly propinaAlBote: boolean;
  /** Lo descontado (0173), en céntimos; cero sin descuento. El ticket ya lo lleva. */
  readonly descuento?: number;
}

type LineaViva = Awaited<ReturnType<typeof losPlatos>>[number];

/** Un plato de un cobro, con las unidades que cubre de él. */
interface LoDeUnPlato {
  readonly linea: LineaViva;
  readonly unidades: number;
}

/** Lo que dice el ticket cuando el cobro no dice platos. */
type SinPlatos = 'el_resto' | 'a_cuenta' | 'parte';

interface LoQueCubre {
  readonly cuenta: Awaited<ReturnType<typeof laCuentaAbierta>>;
  readonly importe: number;
  readonly queda: number;
  readonly lineasDelCobro: readonly LoDeUnPlato[];
  /** Cuando no dice platos, cómo se llama su línea en el ticket. */
  readonly sinPlatos: SinPlatos;
  readonly parte: { readonly parte: number; readonly de: number } | null;
  readonly titulo: string;
  readonly ronda: number;
  /** Lo que se cobra de la cuenta, y lo cubierto ya de cada plato: para saldar la ronda. */
  readonly cobrables: readonly LineaViva[];
  readonly cubiertas: ReadonlyMap<string, number>;
  /** Hay algo pedido en la mesa sin mandar: aunque quede pagada, no se libera sola. */
  readonly sinMandar: boolean;
  /**
   * **Queda algo por servir** (0170): un pase sin marchar, la cocina a medias o una bebida sin
   * llevar. Aunque quede pagada y se pida liberarla, sigue abierta: se libera con «Liberar», que
   * pregunta.
   */
  readonly porServir: boolean;
}

/** La venta rápida: la barra y para llevar, que se cobran al pedir (0186, 0187). */
function esLaRapida(tipo: string): boolean {
  return tipo === 'barra' || tipo === 'para_llevar';
}

/**
 * **Lo que cubre un cobro** (0144; la mesa que paga y se queda, 0167): lo que queda de la cuenta, unos
 * platos (o unas unidades de ellos), una parte igual o un importe, mirado con la cuenta bloqueada. Lo
 * usan cobrar y dejar un cobro pendiente en la caja (0145), para que los dos digan lo mismo. Si lo que
 * enseñó el aparato no es lo que hay, no se cobra a ciegas.
 *
 * **Nada se cobra dos veces**: solo entra lo que falta de cada plato, y nunca más de lo que queda. En
 * una mesa, solo lo mandado. Una ronda que se empezó a partes o con importes no dice platos hasta el
 * final; una por platos, no se parte.
 */
async function loQueCubre(
  contexto: Contexto,
  localId: string,
  que: {
    readonly cuenta_id: string;
    readonly que: 'toda' | 'platos' | 'parte' | 'importe';
    readonly lineas?: readonly string[] | undefined;
    readonly cantidades?: Readonly<Record<string, number>> | undefined;
    readonly parte?: number | undefined;
    readonly de?: number | undefined;
    readonly importe: number;
  },
): Promise<LoQueCubre> {
  // **La cuenta, bloqueada mientras se cobra**: la segunda caja espera y ve lo que queda.
  await contexto.sql`
    select id from estook.cuenta
     where id = ${que.cuenta_id}::uuid and local_id = ${localId}::uuid
     for update
  `;
  const cuenta = await laCuentaAbierta(contexto, localId, que.cuenta_id);
  const lineas = await losPlatos(contexto, [cuenta.id]);
  const lo = await loCobradoDeUna(contexto, cuenta.id);
  const pendiente = loQueQuedaPorServirEn(lineas, await losPases(contexto, [cuenta.id]));
  // **La venta rápida con comida, a la vista hasta entregarla** (Richi, 13-dic, 0186): cobrada al
  // pedir, se cerraba al momento y nadie la veía (o iba a «Entregados» sin hacer). Mientras la cocina
  // la tiene, sigue abierta y pagada: la de llevar, en «En curso» del tablero; la del local, en
  // «Ahora». Lo del local con la cocina solo en papel se cierra como siempre: nadie lo tacharía.
  const rapida = esLaRapida(cuenta.tipo) ? await laRapidaPorHacer(contexto, localId, cuenta) : null;
  const porServir =
    cuenta.tipo === 'mesa' ? quedaAlgoPorServir(pendiente) : (rapida?.porServir ?? false);
  const cobrables = lasQueSeCobran(cuenta.tipo, lineas, lo.cubiertas);
  const queda = loQueValen(cobrables) - lo.cobrado;
  const pendientes = cobrables.filter((l) => loQueFaltaDe(l, lo.cubiertas) > 0);
  const como = comoVaLaRonda(lo);
  const partesAnteriores = lo.enLaRonda.filter((c) => c.parte !== null);
  // En la rápida, lo pedido sin mandar es lo que se cobra antes de mandarlo (0187): sin internet
  // sube cobrado y sin mandar, y no se cierra hasta que lo mande el aparato detrás.
  const sinMandar =
    rapida?.sinMandar ??
    (cuenta.tipo === 'mesa' &&
      lineas.some(
        (l) => l.quitada_en === null && l.mandada_en === null && !lo.cubiertas.has(l.id),
      ));
  const entero = (ls: readonly LineaViva[]): LoDeUnPlato[] =>
    ls.map((l) => ({ linea: l, unidades: loQueFaltaDe(l, lo.cubiertas) }));
  const loQueValeEsto = (ds: readonly LoDeUnPlato[]) =>
    ds.reduce((s, d) => s + d.linea.precio_centimos * d.unidades, 0);

  if (queda <= 0) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque:
        cobrables.length === 0
          ? 'Aún no hay nada mandado que cobrar en esta mesa.'
          : 'Esta cuenta ya está cobrada entera.',
    });
  }

  let importe: number;
  let lineasDelCobro: LoDeUnPlato[] = [];
  let sinPlatos: SinPlatos = 'el_resto';
  let parte: { readonly parte: number; readonly de: number } | null = null;

  if (que.que === 'toda') {
    const aMedias =
      partesAnteriores.length > 0 && partesAnteriores.length < (partesAnteriores[0]?.dePartes ?? 0);
    if (aMedias) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Esta cuenta se está cobrando a partes iguales: cobra las que quedan.',
      });
    }
    importe = queda;
    // Si la ronda ya se cobró a partes o con importes, lo que queda no son platos: es el resto.
    const todo = entero(pendientes);
    if (como === 'sin_empezar' || como === 'platos') {
      if (loQueValeEsto(todo) === queda) lineasDelCobro = todo;
    }
  } else if (que.que === 'platos') {
    if (como === 'partes' || como === 'importe') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          como === 'partes'
            ? 'Esta cuenta se está cobrando a partes iguales, no por platos.'
            : 'De esta cuenta ya se ha cobrado un importe a cuenta: cobra lo que queda o otro importe.',
      });
    }
    const cuantas = que.cantidades ?? {};
    const elegidas = [...new Set(que.lineas ?? [])];
    for (const lineaId of elegidas) {
      const l = pendientes.find((p) => p.id === lineaId && p.parte_de === null);
      const falta = l === undefined ? 0 : loQueFaltaDe(l, lo.cubiertas);
      const unidades = cuantas[lineaId] ?? falta;
      if (l === undefined || unidades < 1 || unidades > falta) {
        throw new FalloDeAplicacion('lo_cambio_otra_persona', {
          porque: 'Algún plato ya no está o ya se cobró: mira la cuenta otra vez.',
        });
      }
      // Los platos de un menú van con su menú, y un menú se cobra entero.
      const deSuMenu = pendientes.filter((h) => h.parte_de === l.id);
      if (deSuMenu.length > 0 && unidades !== falta) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Un menú se cobra entero, con sus platos.',
        });
      }
      lineasDelCobro.push({ linea: l, unidades }, ...entero(deSuMenu));
    }
    importe = loQueValeEsto(lineasDelCobro);
  } else if (que.que === 'parte') {
    const de = que.de;
    const cual = que.parte;
    if (de === undefined || cual === undefined || cual > de) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Di qué parte y de cuántas.' });
    }
    if (como === 'platos' || como === 'importe') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Esta cuenta ya se ha empezado a cobrar de otra forma.',
      });
    }
    if (partesAnteriores.some((c) => c.dePartes !== de)) {
      throw new FalloDeAplicacion('lo_cambio_otra_persona', {
        porque: `Esta cuenta se está cobrando en ${String(partesAnteriores[0]?.dePartes ?? de)} partes.`,
      });
    }
    if (partesAnteriores.some((c) => c.parte === cual)) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Esa parte ya está cobrada.' });
    }
    // Las partes son de lo de esta ronda: lo de antes ya está pagado. La última se lleva lo que
    // quede: si se pidió algo entre medias, la cuenta cuadra igual.
    const deLaRonda = queda + loCobradoEnLaRonda(lo);
    const esLaUltima = partesAnteriores.length === de - 1;
    importe = esLaUltima ? queda : Math.min(queda, laParte(deLaRonda, cual, de));
    parte = { parte: cual, de };
    sinPlatos = 'parte';
  } else {
    if (como === 'partes') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Esta cuenta se está cobrando a partes iguales: cobra las que quedan.',
      });
    }
    if (que.importe > queda) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Es más de lo que queda por cobrar: mira la cuenta otra vez.',
      });
    }
    importe = que.importe;
    sinPlatos = importe === queda ? 'el_resto' : 'a_cuenta';
    // Si paga todo lo que queda de una ronda sin empezar, el ticket dice los platos.
    const todo = entero(pendientes);
    if (
      importe === queda &&
      (como === 'sin_empezar' || como === 'platos') &&
      loQueValeEsto(todo) === queda
    ) {
      lineasDelCobro = todo;
    }
  }

  if (importe !== que.importe || importe > queda) {
    throw new FalloDeAplicacion('lo_cambio_otra_persona', {
      porque: 'La cuenta ha cambiado mientras cobrabas: mírala otra vez.',
    });
  }
  return {
    cuenta,
    importe,
    queda,
    lineasDelCobro,
    sinPlatos,
    parte,
    titulo: elTituloDeLaCuenta(cuenta),
    ronda: lo.ronda,
    cobrables,
    cubiertas: lo.cubiertas,
    sinMandar,
    porServir,
  };
}

/** Un cobro pendiente que sigue esperando en la caja, como lo lee la API. */
interface FilaDelPendiente {
  readonly id: string;
  readonly cuenta_id: string;
  readonly que: 'toda' | 'platos' | 'parte' | 'importe';
  readonly lineas: string[] | null;
  readonly cantidades: Record<string, number> | null;
  readonly parte: number | null;
  readonly de_partes: number | null;
  readonly importe: number;
  readonly ya_pagado: { forma: 'tarjeta' | 'bizum' | 'cheque'; importe: number }[];
  /** Lo descontado en el comandero al dejarlo (0173), y cómo se dijo. */
  readonly descuento: number;
  readonly descuento_como: string | null;
  readonly cobro_id: string | null;
  readonly quitado_en: string | null;
  /** Si la mesa se libera al cobrarlo (0167); nulo, como diga quien lo cobra. */
  readonly liberar: boolean | null;
  /** Con cuánto paga y lo que deja de propina (0260), si lo dijo el camarero. */
  readonly entregado: number | null;
  readonly propina: number;
}

/** Si el efectivo pendiente ya está en Estook (sin internet puede no haber subido aún). */
async function existeElPendiente(
  contexto: Contexto,
  localId: string,
  pendienteId: string,
): Promise<boolean> {
  const filas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.cobro_pendiente
     where id = ${pendienteId}::uuid and local_id = ${localId}::uuid
  `;
  return filas.length > 0;
}

async function elPendiente(
  contexto: Contexto,
  localId: string,
  pendienteId: string,
): Promise<FilaDelPendiente> {
  const filas = await contexto.sql<FilaDelPendiente[]>`
    select id::text as id, cuenta_id::text as cuenta_id, que, lineas::text[] as lineas, cantidades,
           parte, de_partes, importe, ya_pagado, descuento, descuento_como, cobro_id::text as cobro_id,
           quitado_en::text as quitado_en, liberar,
           -- De la fila entera: con la API desplegada antes que la 0214, nulos (lección 225).
           (to_jsonb(c) ->> 'entregado')::integer as entregado,
           coalesce((to_jsonb(c) ->> 'propina')::integer, 0) as propina
      from estook.cobro_pendiente c
     where id = ${pendienteId}::uuid and local_id = ${localId}::uuid
     for update
  `;
  const fila = filas[0];
  if (fila === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese cobro pendiente ya no está.' });
  }
  return fila;
}

/** Un efectivo que sigue esperando en la caja. */
interface UnoQueEspera {
  readonly id: string;
  readonly parte: number | null;
  readonly que: string;
  readonly lineas: string[] | null;
  readonly importe: number;
  /** Lo que ya se cobró en la mesa con tarjeta, Bizum o cheque: está cobrado de verdad. */
  readonly ya_cobrado: boolean;
}

/** Los que siguen esperando en la caja para una cuenta. */
export async function losPendientesDeLaCuenta(
  contexto: Contexto,
  cuentaId: string,
): Promise<UnoQueEspera[]> {
  return contexto.sql<UnoQueEspera[]>`
    select id::text as id, parte, que, lineas::text[] as lineas, importe,
           ya_pagado <> '[]'::jsonb as ya_cobrado
      from estook.cobro_pendiente
     where cuenta_id = ${cuentaId}::uuid and cobro_id is null and quitado_en is null
     order by marcado_en
  `;
}

/**
 * **Si lo que se cobra ahora y lo que espera en la caja son lo mismo** (0260). Dos partes distintas, unos
 * platos y otros, o dos importes que caben en lo que queda son de dos personas: uno paga en efectivo y va
 * de camino a la caja, y al de al lado se le cobra con tarjeta en la mesa. Lo demás se pisa.
 */
function sePisan(
  p: UnoQueEspera,
  entrada: { readonly que: string; readonly lineas?: readonly string[] | undefined },
  cubre: Pick<LoQueCubre, 'parte' | 'importe' | 'queda'>,
  esperan: readonly UnoQueEspera[],
): boolean {
  if (p.que !== entrada.que) return true;
  if (p.que === 'parte') return p.parte === null || p.parte === cubre.parte?.parte;
  if (p.que === 'platos') return (p.lineas ?? []).some((l) => entrada.lineas?.includes(l) === true);
  if (p.que === 'importe') {
    return esperan.reduce((s, e) => s + e.importe, 0) + cubre.importe > cubre.queda;
  }
  return true;
}

/**
 * **Si cobrar la cuenta entera se lleva por delante lo que esperaba** (0260): el efectivo que dejó un
 * camarero es un recado, no dinero cobrado. Con la cuenta cobrada entera ya no queda nada que cobrar, así
 * que se resuelve con ese cobro. **No** si lo que espera es solo una parte (es el dinero de una persona, y
 * se cobraría dos veces), si parte ya se cobró de verdad en la mesa con el datáfono (hay que cobrar ese
 * pendiente, con su tarjeta en el mismo ticket), ni si el dinero lo trae quien reparte.
 */
async function seResuelvenSolos(
  contexto: Contexto,
  esperan: readonly UnoQueEspera[],
): Promise<boolean> {
  if (esperan.some((p) => p.ya_cobrado || p.que !== 'toda')) return false;
  const deCamino = await losQueTraeElReparto(
    contexto,
    esperan.map((p) => p.id),
  );
  return deCamino.size === 0;
}

/** Quita lo que esperaba en la caja: queda quién y cuándo. */
async function quitarLoQueEspera(
  contexto: Contexto,
  cuales: readonly string[],
  personaId: string,
): Promise<void> {
  if (cuales.length === 0) return;
  await contexto.sql`
    update estook.cobro_pendiente
       set quitado_en = ${contexto.ahora.toISOString()}::timestamptz, quitado_por = ${personaId}::uuid
     where id = any (${comoLista(cuales)}::text::uuid[]) and cobro_id is null and quitado_en is null
  `;
}

/**
 * **La caja del cobro** (0145). En la caja, la de su cajón: sin abrir, no se cobra. En un aparato sin
 * cajón (el comandero), la caja abierta del local. **Con más de una abierta no se pregunta** (Richi,
 * 19-dic, 0199: cada uno entra con su PIN, ya se sabe quién cobra): va a la caja de centro si está
 * abierta y, si no, a la que se abrió antes, siempre la misma mientras siga abierta. Es lo que no pasa
 * por el cajón (tarjeta, Bizum, cheque): el efectivo espera y entra en la caja que lo recoge.
 */
export async function laCajaDelCobro(
  contexto: Contexto,
  localId: string,
  turnoElegido?: string,
): Promise<{ readonly id: string; readonly conCajon: boolean }> {
  const cajon = await elCajonDelAparato(contexto);
  if (cajon !== null) {
    const caja = await laCajaAbiertaDe(contexto, cajon.id);
    if (caja === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Abre la caja para cobrar.',
        caja: 'cerrada',
      });
    }
    return { id: caja.id, conCajon: true };
  }
  const abiertas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select t.id::text as id
        from estook.turno_de_caja t
       where t.local_id = ${localId}::uuid and t.cerrada_en is null
       order by exists (
                  select 1 from estook.terminal a
                   where a.cajon_id = t.cajon_id and a.retirado_en is null
                     and a.centro_en is not null
                     and (to_jsonb(a) ->> 'centro_permitido_en' is not null
                          or not (to_jsonb(a) ? 'centro_permitido_en'))
                ) desc,
                t.abierta_en, t.id
    `,
  );
  // La que diga el aparato, si sigue abierta: sin internet, la caja de centro dice en cuál cobró (0157).
  const suya = abiertas.find((a) => a.id === turnoElegido) ?? abiertas[0];
  if (suya === undefined) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'La caja está cerrada: ábrela en la caja para poder cobrar.',
      caja: 'cerrada',
    });
  }
  return { id: suya.id, conCajon: false };
}

/**
 * **Lo que dice el ticket de un cobro** (0167; 0185, 1 · 2): los platos que cubre, con las unidades que
 * cubre de cada uno; o, si no dice platos, «el resto», «a cuenta» o la parte. Nunca lo de otro cobro. **Y
 * cada línea con su tipo**: en la mesa y en la barra, el del servicio; para llevar y a domicilio, el de lo
 * que es, con el menú repartido y lo que no dice platos, por tipos.
 *
 * Lo usan cobrar y el ticket que va en la bolsa antes de cobrarse (0255), para que los dos digan lo mismo.
 */
async function loQueDiceElTicket(
  contexto: Contexto,
  localId: string,
  cubre: LoQueCubre,
  elDia: FechaOperativa,
) {
  const fisco = await elRelojYElFisco(contexto, localId);
  const tipos = await losTiposParaCobrar(contexto, fisco, elDia);
  if (tipos === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Estook no sabe todavía el impuesto de tu local. Escríbenos y lo miramos.',
    });
  }
  const delTicket = await lasLineasDelTicket(contexto, localId, {
    tipoDeCuenta: cubre.cuenta.tipo,
    tipos,
    platos: cubre.lineasDelCobro,
    deLaCuenta: cubre.cobrables,
    sinPlatos:
      cubre.lineasDelCobro.length > 0
        ? null
        : {
            nombre:
              cubre.parte !== null
                ? laLineaDeUnaParte(cubre.titulo, cubre.parte.parte, cubre.parte.de)
                : laLineaSinPlatos(
                    cubre.titulo,
                    cubre.sinPlatos === 'a_cuenta' ? 'a cuenta' : 'el resto',
                  ),
            importe: cubre.importe,
          },
  });
  const camarero = cubre.cuenta.camarero === null ? null : nombreCorto(cubre.cuenta.camarero);
  return {
    fisco,
    regimen: fisco.regimen as LineaVendida['regimen'],
    delTicket,
    // Lo que va al documento no lleva la línea de la cuenta: con ella solo se sabe su sitio.
    lineasDeCarta: delTicket.lineas.map(({ lineaId: _, ...l }): LineaVendida => l),
    donde: camarero === null ? cubre.titulo : `${cubre.titulo} · ${camarero}`,
  };
}

/** Lo que queda por cobrar de una cuenta abierta, bloqueada. */
async function loQueQuedaPorCobrar(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<number> {
  const cuenta = await laCuentaAbierta(contexto, localId, cuentaId);
  return loQueQuedaDe(
    cuenta.tipo,
    await losPlatos(contexto, [cuenta.id]),
    await loCobradoDeUna(contexto, cuenta.id),
  );
}

/**
 * **El ticket que va en la bolsa** (0255; Richi, 30-dic): sale al coger el pedido, sin estar cobrado, porque
 * el cliente paga en su puerta y tiene derecho a su papel. Dice lo que vale. El cobro se le une después
 * (`cobrar`), y desde ahora el pedido no se cambia (`siYaSalioNoSeToca`).
 *
 * El segundo viaje de un pedido que volvió lleva el mismo. Lo ya pagado no lleva otro: importe cero.
 */
export async function hacerElTicketDeLaBolsa(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<{ readonly importe: number; readonly nuevo: boolean }> {
  const queda = await loQueQuedaPorCobrar(contexto, localId, cuentaId);
  if (queda <= 0) return { importe: 0, nuevo: false };
  const yaHecho = await elTicketDeLaBolsa(contexto, localId, cuentaId);
  if (yaHecho !== null) return { importe: yaHecho.total, nuevo: false };
  if ((await losPendientesDeLaCuenta(contexto, cuentaId)).length > 0) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque:
        'Este pedido tiene efectivo pendiente en la caja: cóbralo allí, o quítalo, antes de salir.',
    });
  }
  const cubre = await loQueCubre(contexto, localId, {
    cuenta_id: cuentaId,
    que: 'toda',
    importe: queda,
  });
  if (cubre.importe > TOPE_DE_UN_TICKET) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: POR_QUE_NO_SE_COBRA.ticket_demasiado_grande,
    });
  }
  const elDia = fechaEnElLocal(
    contexto.ahora,
    (await elRelojYElFisco(contexto, localId)).zonaHoraria,
  );
  const dice = await loQueDiceElTicket(contexto, localId, cubre, elDia);
  const hecho = await prepararUnDocumento(contexto, {
    localId,
    tipo: 'F2',
    descripcion: laDescripcion(dice.delTicket.paraLlevar),
    lineas: dice.lineasDeCarta,
    regimenDelLocal: dice.regimen,
    zonaHoraria: dice.fisco.zonaHoraria,
    donde: dice.donde,
    origen: 'cobro',
  });
  await contexto.sql`
    select facturacion.apuntar_el_ticket_del_reparto(
      ${hecho.id}::uuid, ${cuentaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
  `;
  return { importe: cubre.importe, nuevo: true };
}

/** Lo que ya salió con su ticket se cobra entero y por lo que dice: ni a partes, ni con descuento. */
function siElTicketYaDiceOtraCosa(
  deLaBolsa: ElTicketDeLaBolsa | null,
  cubre: LoQueCubre,
  descuento: number,
): void {
  if (deLaBolsa === null) return;
  if (cubre.importe === deLaBolsa.total && cubre.importe === cubre.queda && descuento === 0) return;
  throw new FalloDeAplicacion('faltan_datos', {
    porque: `Este pedido ya ha salido con su ticket de ${(deLaBolsa.total / 100).toFixed(2).replace('.', ',')} €: se cobra entero, sin partirlo y sin descuento.`,
  });
}

/** Lo que cobra el reparto (0255): a nombre de quién, y sin abrir el cajón en cada uno. */
export interface ComoCobraElReparto {
  readonly cobradoPor: string;
  /** Lo que ya pagó el cliente en la tienda online (0267): es tarjeta, aunque el local no la tenga encendida. */
  readonly enLaWeb?: boolean;
}

/**
 * **Cobrar** (Anexo 5.1 y 10.5, 0144 y 0145): un cobro, un ticket, con uno o varios pagos. La cuenta se
 * bloquea mientras se cobra: dos aparatos a la vez, gana uno y el otro lo ve. El ticket sale solo en
 * cuanto contesta Hacienda, por la impresora del aparato; con efectivo o cheque, en la caja, la
 * impresora abre el cajón. La mesa queda libre con lo último.
 *
 * **En el comandero** (0145) se cobra con tarjeta (el datáfono de siempre), Bizum o cheque. **El efectivo
 * no**: va al cajón, y se deja pendiente en la caja (`dejar_el_cobro_en_la_caja`). **En la caja** se
 * cobra todo, y también lo pendiente, con el PIN de quien cobra.
 */
export const cobrar = comando<EntradaCobrar, Cobrado>({
  nombre: 'cobrar',
  entrada: entradaCobrar,
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],
  // **Sin internet se cobra con justificante** (0157) y sube al volver: lo cobrado no se pierde, y
  // Hacienda no pone plazo (Anexo 4.11).
  sinConexion: true,
  sinConexionHastaMs: LO_COBRADO_SE_SUBE_HASTA_MS,

  ejecutar: (contexto, entrada) => hacerElCobro(contexto, entrada),
});

/** `cobrar`, por dentro. También lo usa el reparto (0255), para lo que se cobra en la puerta y al volver. */
export async function hacerElCobro(
  contexto: Contexto,
  entrada: EntradaCobrar,
  delReparto?: ComoCobraElReparto,
): Promise<Cobrado> {
  const localId = elLocalDelServicio(contexto);
  const enElAparato = contexto.personaId;
  if (enElAparato === null) throw new FalloDeAplicacion('sin_sesion');
  const sinInternet = laHoraSinInternet(contexto);
  // Sin internet siempre hay justificante: nunca una mesa cobrada sin ticket ni justificante. Lo del
  // reparto no lo lleva: su ticket salió con la bolsa (0255).
  if (delReparto === undefined && (sinInternet === null) !== (entrada.justificante === undefined)) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque:
        sinInternet === null
          ? 'Con internet el cobro lleva su ticket, no un justificante.'
          : 'Lo cobrado sin internet lleva su justificante.',
    });
  }
  /** La hora del cobro: la de ahora, o la de cuando se cobró sin internet. */
  const cuando = sinInternet ?? contexto.ahora;

  // El mismo cobro otra vez (la respuesta se perdió): lo de entonces, sin cobrar dos veces.
  const repetido = await contexto.sql<
    {
      documento_id: string;
      serie: string;
      numero: number;
      cuenta_id: string;
      cobrado_por: string;
    }[]
  >`
      select c.documento_id::text as documento_id, d.serie, d.numero, c.cuenta_id::text as cuenta_id,
             c.cobrado_por::text as cobrado_por
        from estook.cobro c join facturacion.documento d on d.id = c.documento_id
       where c.id = ${entrada.cobro_id}::uuid and c.local_id = ${localId}::uuid
    `;
  const yaCobrado = repetido[0];
  if (yaCobrado !== undefined) {
    // **Llegó justo antes del corte** y la pantalla dio un justificante (0157): su código se une a
    // este ticket, para que el cliente lo recoja con él.
    if (entrada.justificante !== undefined) {
      const tiene = await contexto.sql<{ codigo: string }[]>`
          select codigo from facturacion.justificante
           where documento_id = ${yaCobrado.documento_id}::uuid
        `;
      if (tiene.length === 0) {
        await contexto.sql`
            select facturacion.apuntar_el_justificante(
              ${yaCobrado.documento_id}::uuid, ${entrada.justificante},
              ${(sinInternet ?? contexto.ahora).toISOString()}::timestamptz)
          `;
      }
    }
    const ahora = await comoQuedaLaCuenta(contexto, localId, yaCobrado.cuenta_id);
    // **El cambio y la propina de entonces** (0212), de lo guardado: recalculado con lo que manda el
    // aparato, decía de más con propina, y cero en un efectivo que esperaba en la caja.
    const deEntonces = await contexto.sql<
      { cambio: number; propina: number; al_bote: boolean; descuento: number }[]
    >`
        select coalesce((select sum(greatest(p.entregado - p.importe, 0)) from estook.pago p
                          where p.cobro_id = c.id and p.forma = 'efectivo'), 0)::integer as cambio,
               coalesce((select sum(m.importe) from estook.movimiento_de_caja m
                          where m.cobro_id = c.id and m.tipo = 'propina'), 0)::integer as propina,
               exists (select 1 from estook.movimiento_de_caja m
                        where m.cobro_id = c.id and m.tipo = 'propina' and m.al_bote) as al_bote,
               c.descuento
          from estook.cobro c where c.id = ${entrada.cobro_id}::uuid
      `;
    const propina = deEntonces[0]?.propina ?? 0;
    return {
      cobroId: entrada.cobro_id,
      documentoId: yaCobrado.documento_id,
      numero: elNumeroEntero(yaCobrado.serie, yaCobrado.numero),
      cambio: (deEntonces[0]?.cambio ?? 0) - propina,
      queda: ahora.queda,
      liberada: ahora.liberada,
      pagada: ahora.queda === 0,
      cajonAbierto: false,
      yaEstaba: true,
      cobradoPor: yaCobrado.cobrado_por,
      propina,
      propinaAlBote: deEntonces[0]?.al_bote ?? false,
      descuento: deEntonces[0]?.descuento ?? 0,
    };
  }

  // **Quien cobra**: quien teclea su PIN, aunque la caja la tenga abierta otro (0145); sin internet,
  // quien cobró, aunque lo suba otro (0157).
  const conSuPin =
    delReparto === undefined && entrada.pin !== undefined
      ? await quienEsElPin(contexto, entrada.pin, 'accion.cobrar')
      : null;
  const cobradoPor =
    delReparto !== undefined
      ? delReparto.cobradoPor
      : (conSuPin?.personaId ??
        (await quienLoHizo(contexto, localId, entrada.hecho_por, 'cobrar')).personaId);

  const caja = await laCajaDelCobro(contexto, localId, entrada.turno_id);

  // ── Lo pendiente en la caja: lo cubre lo que dejó el camarero, con lo ya pagado en la mesa ──
  // Sin internet, el efectivo que dejó un comandero puede no haber subido todavía: se espera a él.
  if (
    entrada.pendiente_id !== undefined &&
    sinInternet !== null &&
    !(await existeElPendiente(contexto, localId, entrada.pendiente_id))
  ) {
    throw esperaAOtroAparato(
      'Este cobro espera a que suba el aparato que dejó el efectivo pendiente.',
    );
  }
  const pendiente =
    entrada.pendiente_id === undefined
      ? null
      : await elPendiente(contexto, localId, entrada.pendiente_id);
  if (entrada.en_vez_de_efectivo !== undefined && pendiente === null) {
    throw new FalloDeAplicacion('faltan_datos', { porque: 'Di qué cobro pendiente se cambia.' });
  }
  if (pendiente !== null) {
    if (!caja.conCajon && entrada.en_vez_de_efectivo === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El efectivo pendiente se cobra en la caja, que es donde está el cajón.',
      });
    }
    // El que trae quien reparte se recibe con lo demás que trae: no se cambia desde aquí (0255).
    if (
      entrada.en_vez_de_efectivo !== undefined &&
      (await losQueTraeElReparto(contexto, [pendiente.id])).size > 0
    ) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Ese dinero lo trae quien reparte: se recibe cuando vuelva.',
      });
    }
    if (pendiente.cobro_id !== null || pendiente.quitado_en !== null) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          pendiente.cobro_id !== null
            ? 'Este cobro ya lo ha cobrado otra persona.'
            : 'Este cobro pendiente lo han quitado.',
      });
    }
  }
  const loQue =
    pendiente === null
      ? entrada
      : {
          cuenta_id: pendiente.cuenta_id,
          que: pendiente.que,
          lineas: pendiente.lineas ?? undefined,
          cantidades: pendiente.cantidades ?? undefined,
          parte: pendiente.parte ?? undefined,
          de: pendiente.de_partes ?? undefined,
          importe: pendiente.importe,
        };
  const cubre = await loQueCubre(contexto, localId, loQue);
  // Lo que se está cobrando en la web no se cobra también aquí (0267).
  if (delReparto?.enLaWeb !== true) await siSeEstaCobrandoEnLaWeb(contexto, cubre.cuenta.id);

  // **Una cuenta con un efectivo pendiente no se cobra dos veces.** En la caja, cobrarla entera lo
  // resuelve (0260): antes se rechazaba, y desde la caja no había dónde quitarlo. En lo demás se rechaza
  // solo si se pisan (`sePisan`): ese dinero puede estar ya de camino. La parte de otra persona, sí se cobra.
  let resueltos: readonly UnoQueEspera[] = [];
  const esperan =
    pendiente === null ? await losPendientesDeLaCuenta(contexto, cubre.cuenta.id) : [];
  if (
    esperan.length > 0 &&
    caja.conCajon &&
    entrada.que === 'toda' &&
    (await seResuelvenSolos(contexto, esperan))
  ) {
    resueltos = esperan;
  } else if (pendiente === null) {
    if (esperan.some((p) => sePisan(p, entrada, cubre, esperan))) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'Esta cuenta tiene un cobro en efectivo pendiente en la caja. Cóbralo allí, o quítalo antes.',
      });
    }
  }

  let pagos: readonly z.infer<typeof unPago>[];
  if (pendiente !== null) {
    const yaPagado = pendiente.ya_pagado.reduce((s, p) => s + p.importe, 0);
    // Con el descuento que se puso al dejarlo (0173): se cobra lo que de verdad paga el cliente.
    const enEfectivo = pendiente.importe - pendiente.descuento - yaPagado;
    if (enEfectivo <= 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'No queda nada por cobrar en efectivo.',
      });
    }
    const cambiado = entrada.en_vez_de_efectivo;
    if (cambiado !== undefined) {
      if (entrada.entregado !== undefined || entrada.propina !== undefined) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Sin efectivo no hay cambio ni propina del cambio.',
        });
      }
      // Si ya había algo con esa misma forma, es un solo pago por las dos cosas: el ticket dice cada
      // forma una vez.
      const conEsa = pendiente.ya_pagado
        .filter((p) => p.forma === cambiado)
        .reduce((s, p) => s + p.importe, 0);
      pagos = [
        ...pendiente.ya_pagado
          .filter((p) => p.forma !== cambiado)
          .map((p) => ({ forma: p.forma, importe: p.importe })),
        { forma: cambiado, importe: enEfectivo + conEsa },
      ];
    } else {
      pagos = [
        ...pendiente.ya_pagado.map((p) => ({ forma: p.forma, importe: p.importe })),
        {
          forma: 'efectivo' as const,
          importe: enEfectivo,
          entregado:
            entrada.entregado ??
            (pendiente.entregado === null ? enEfectivo : Math.max(enEfectivo, pendiente.entregado)),
        },
      ];
    }
  } else {
    if (entrada.pagos === undefined) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Di cómo se paga.' });
    }
    pagos = entrada.pagos;
    // **Sin cajón, el efectivo no se cobra aquí** (0145): se deja pendiente en la caja.
    if (!caja.conCajon && pagos.some((p) => p.forma === 'efectivo')) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'El efectivo se cobra en la caja: déjalo pendiente para cobrarlo allí.',
      });
    }
  }

  const ajustes = await losAjustesDeLaCaja(contexto, localId);
  // **El descuento** (0173): el que se puso al dejar el efectivo en la caja, o el de ahora. El cobro
  // salda lo de la carta (`cubre.importe`); el cliente paga eso menos el descuento.
  if (pendiente !== null && entrada.descuento !== undefined) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'El descuento de este cobro se puso al dejarlo en la caja.',
    });
  }
  const descuento =
    pendiente !== null
      ? { quita: pendiente.descuento, como: pendiente.descuento_como }
      : elDescuentoDelCobro(ajustes.conDescuentos, loQue.que, cubre.importe, entrada.descuento);
  const no = porQueNoSeCobra({
    importe: cubre.importe - descuento.quita,
    queda: cubre.queda - descuento.quita,
    pagos,
    encendidas: delReparto?.enLaWeb === true ? ['tarjeta'] : lasFormasDelLocal(ajustes),
  });
  if (no !== null) throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_NO_SE_COBRA[no] });
  // Con descuento, lo de la carta tampoco pasa del tope de un ticket: es lo que salda el cobro.
  if (cubre.importe > TOPE_DE_UN_TICKET) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: POR_QUE_NO_SE_COBRA.ticket_demasiado_grande,
    });
  }
  // **El que ya salió en la bolsa** (0255): el cobro se une a su ticket.
  const deLaBolsa = await elTicketDeLaBolsa(contexto, localId, cubre.cuenta.id);
  siElTicketYaDiceOtraCosa(deLaBolsa, cubre, descuento.quita);

  // **La propina** (E5, 0152; 0140): solo del cambio del efectivo y en la caja. No va en el ticket
  // (Anexo 5.1). Va al bote, de fábrica, y la caja no la cuenta; con «Las propinas se quedan en el
  // cajón», sí, para que cuadre.
  const propina = entrada.propina ?? 0;
  const propinaAlBote = !ajustes.propinasEnElCajon;
  if (propina > 0) {
    const cambio = elCambio(pagos);
    if (!caja.conCajon || propina > cambio) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: !caja.conCajon
          ? 'La propina en efectivo se apunta en la caja.'
          : 'La propina sale del cambio: no puede ser más.',
      });
    }
  }

  // ── El ticket ────────────────────────────────────────────────────────────────────
  // **La fecha de la operación es la del cobro** (0157): lo cobrado sin internet ayer es una venta de
  // ayer, con el impuesto de ayer. La de expedición la pone el envío: la de hoy (Anexo 4.11).
  const elDia = fechaEnElLocal(cuando, (await elRelojYElFisco(contexto, localId)).zonaHoraria);
  const { fisco, regimen, delTicket, lineasDeCarta, donde } = await loQueDiceElTicket(
    contexto,
    localId,
    cubre,
    elDia,
  );
  // **El descuento, repartido entre las líneas** (0173; Anexo 4.9: VERI*FACTU no tiene campo de
  // descuento). Cada línea guarda su precio de carta para el papel.
  const lineas: LineaVendida[] = repartirElDescuento(lineasDeCarta, descuento.quita);
  // **El ticket que firmó la caja sin internet** (0159): ya es la factura del cliente; el cobro se
  // une a él y Estook no hace otro. Si la caja aún no lo ha subido, este cobro espera, en su orden.
  const deLaCaja =
    entrada.justificante === undefined
      ? null
      : await elTicketDeLaCajaSinInternet(contexto, localId, entrada.justificante);
  if (deLaCaja === null && entrada.ticket_sin_internet !== undefined) {
    throw esperaAOtroAparato(
      `Espera a que la caja suba el ticket ${entrada.ticket_sin_internet}, que firmó sin internet.`,
    );
  }
  const hecho =
    deLaCaja ??
    deLaBolsa ??
    (await prepararUnDocumento(contexto, {
      localId,
      tipo: 'F2',
      descripcion: laDescripcion(delTicket.paraLlevar),
      lineas,
      regimenDelLocal: regimen,
      zonaHoraria: fisco.zonaHoraria,
      donde,
      origen: 'cobro',
      ...(sinInternet === null ? {} : { fechaOperacion: elDia }),
    }));
  // **El justificante que se dio sin internet** (0157): con su código se recoge este ticket, y el
  // documento va a Hacienda con la incidencia marcada.
  if (entrada.justificante !== undefined && deLaCaja === null && deLaBolsa === null) {
    await contexto.sql`
        select facturacion.apuntar_el_justificante(
          ${hecho.id}::uuid, ${entrada.justificante}, ${cuando.toISOString()}::timestamptz)
      `;
  }

  // **Lo consumido en la mesa** (0220), si el ticket no dice platos: lo de todos, tal como está ahora, para
  // el papel, la pantalla y el PDF. No va en el documento, así que no toca el total ni lo de Hacienda.
  if (cubre.lineasDelCobro.length === 0 && deLaBolsa === null && (await hayLoConsumido(contexto))) {
    const lo = loConsumido(
      cubre.cobrables.map((l) => ({
        id: l.id,
        parteDe: l.parte_de,
        nombre: l.nombre,
        cantidad: loQueFaltaDe(l, cubre.cubiertas),
        precioCentimos: l.precio_centimos,
      })),
      {
        donde: dondeSeConsumio(cubre.cuenta.tipo),
        pagadoAparte: cubre.cobrables.some((l) => (cubre.cubiertas.get(l.id) ?? 0) > 0),
      },
    );
    if (lo !== null) {
      await contexto.sql`
          select facturacion.apuntar_lo_consumido(
            ${hecho.id}::uuid, ${JSON.stringify(lo)}::text::jsonb, ${cuando.toISOString()}::timestamptz)
        `;
    }
  }

  // ── El cobro, lo que cubre y cómo se pagó: a nombre de quien cobra ───────────────
  await comoQuien(contexto, cobradoPor !== enElAparato, async () => {
    await contexto.sql`
        insert into estook.cobro
          (id, local_id, cuenta_id, turno_id, documento_id, importe, parte, de_partes,
           cobrado_por, cobrado_desde, cobrado_en, ronda, descuento, descuento_como)
        values (${entrada.cobro_id}::uuid, ${localId}::uuid, ${cubre.cuenta.id}::uuid,
                ${caja.id}::uuid, ${hecho.id}::uuid, ${cubre.importe}, ${cubre.parte?.parte ?? null},
                ${cubre.parte?.de ?? null}, ${cobradoPor}::uuid,
                ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
                ${cuando.toISOString()}::timestamptz, ${cubre.ronda}, ${descuento.quita},
                ${descuento.como})
      `;
    // Con su sitio en el ticket (0149): las líneas del ticket son las de precio, en este orden.
    // Una devolución dice «la línea 2», y así se sabe qué plato es. Y las unidades que cubre (0167).
    // **Un menú repartido para llevar** (0185, 1 · 2) no tiene línea propia: la tienen sus platos.
    for (const d of cubre.lineasDelCobro) {
      const posicion = delTicket.lineas.findIndex((l) => l.lineaId === d.linea.id);
      await contexto.sql`
          insert into estook.cobro_de_linea (cobro_id, linea_id, posicion, cantidad)
          values (${entrada.cobro_id}::uuid, ${d.linea.id}::uuid, ${posicion < 0 ? null : posicion},
                  ${d.unidades})
        `;
    }
    // **La ronda saldada** (0167): si con este cobro no queda nada, lo que no dijo platos (las
    // partes, los importes) se apunta pagado con él, sin salir en su ticket, y la cuenta empieza otra
    // ronda. Así lo que pidan después se cobra aparte, y lo de ahora no se vuelve a cobrar nunca.
    if (cubre.queda - cubre.importe === 0) {
      const enEste = new Map(cubre.lineasDelCobro.map((d) => [d.linea.id, d.unidades]));
      for (const l of cubre.cobrables) {
        const falta = loQueFaltaDe(l, cubre.cubiertas) - (enEste.get(l.id) ?? 0);
        if (falta <= 0 || enEste.has(l.id)) continue;
        await contexto.sql`
            insert into estook.cobro_de_linea (cobro_id, linea_id, posicion, cantidad, al_saldar)
            values (${entrada.cobro_id}::uuid, ${l.id}::uuid, null, ${falta}, true)
          `;
      }
      await contexto.sql`
          update estook.cuenta set ronda = ronda + 1 where id = ${cubre.cuenta.id}::uuid
        `;
    }
    for (const p of pagos) {
      await contexto.sql`
          insert into estook.pago (cobro_id, local_id, forma, importe, entregado)
          values (${entrada.cobro_id}::uuid, ${localId}::uuid, ${p.forma}, ${p.importe},
                  ${p.forma === 'efectivo' ? (p.entregado ?? null) : null})
        `;
    }
    if (pendiente !== null) {
      await contexto.sql`
          update estook.cobro_pendiente set cobro_id = ${entrada.cobro_id}::uuid
           where id = ${pendiente.id}::uuid
        `;
    }
    // **Lo que esperaba, resuelto con este cobro** (0260): el primero queda unido a él, y si había más
    // (dos partes), se quitan: con la cuenta entera cobrada no queda nada que cobrar.
    const [primero, ...losDemas] = resueltos;
    if (primero !== undefined) {
      await contexto.sql`
          update estook.cobro_pendiente set cobro_id = ${entrada.cobro_id}::uuid
           where id = ${primero.id}::uuid
        `;
      await quitarLoQueEspera(
        contexto,
        losDemas.map((p) => p.id),
        cobradoPor,
      );
    }
    if (propina > 0) {
      await contexto.sql`
          insert into estook.movimiento_de_caja
            (id, turno_id, local_id, tipo, importe, al_bote, motivo, cobro_id, hecho_por, hecho_desde, en)
          values (gen_random_uuid(), ${caja.id}::uuid, ${localId}::uuid, 'propina', ${propina},
                  ${propinaAlBote}, ${`Propina · ${cubre.titulo}`.slice(0, 120)}, ${entrada.cobro_id}::uuid,
                  ${cobradoPor}::uuid, ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
                  ${cuando.toISOString()}::timestamptz)
        `;
    }
  });

  const quedaDespues = cubre.queda - cubre.importe;
  // **Cobrar no es liberar** (0167): la mesa queda libre si no queda nada por cobrar ni por servir
  // (0170: ni un pase sin marchar, ni la cocina a medias, ni una bebida sin llevar) y se pidió
  // («Liberar mesa después del cobro»; sin decirlo, como esté en los ajustes, desmarcada de
  // fábrica desde la 0170). Liberar no hace ningún ticket. **La barra y para llevar, como
  // siempre**: cobrada, cerrada.
  const quiereLiberar =
    cubre.cuenta.tipo !== 'mesa' ||
    (entrada.liberar ?? pendiente?.liberar ?? ajustes.liberarAlCobrar);
  // **Primero se cobra, después va a la cocina** (Richi, 14-dic, 0187): la venta rápida manda lo
  // pedido al quedar pagada, en este mismo cobro. Si el cliente no paga, la cocina no se entera.
  // Sin internet no: el aparato ya lo imprimió en la caja de centro y lo manda al subir, detrás de
  // este cobro (si se mandase aquí, la comanda saldría dos veces en papel).
  let porHacer = { sinMandar: cubre.sinMandar, porServir: cubre.porServir };
  if (esLaRapida(cubre.cuenta.tipo) && quedaDespues === 0) {
    if (sinInternet === null) await mandarLoQueFalta(contexto, localId, cubre.cuenta);
    porHacer = await laRapidaPorHacer(contexto, localId, cubre.cuenta);
  }
  // Lo que iba por la calle queda entregado, también si lo cobra la caja desde su cuenta (0255).
  if (quedaDespues === 0) {
    await apuntarQueSeCobro(contexto, {
      cuentaId: cubre.cuenta.id,
      cobroId: entrada.cobro_id,
      por: enElAparato,
      cuando,
      forma: pagos[0]?.forma ?? null,
    });
  }
  const liberada =
    quedaDespues === 0 && quiereLiberar && !porHacer.sinMandar && !porHacer.porServir;
  if (liberada) {
    await contexto.sql`
        update estook.cuenta
           set liberada_en = ${cuando.toISOString()}::timestamptz,
               liberada_por = ${enElAparato}::uuid
         where id = ${cubre.cuenta.id}::uuid
      `;
  }
  // **Lo vendido baja del almacén** (M20 · 1, 0149): a la cola con el cobro, y se resta en un punto
  // de guardado aparte. Si falla, el cobro sigue y lo intenta el siguiente. Nunca lanza.
  await ponerEnLaCola(contexto, localId, 'cobro', entrada.cobro_id);
  await bajarLoPendiente(contexto, localId);

  // **El cajón lo abre la impresora** de esta caja, con su impulso. Un comandero no tiene cajón. Lo
  // cobrado sin internet ya lo abrió entonces: al subirlo, no.
  // Lo que trae quien reparte se cobra todo de una vez: el cajón se abre una sola.
  const cajonAbierto =
    delReparto === undefined &&
    sinInternet === null &&
    caja.conCajon &&
    pagos.some((p) => abreElCajon(p.forma))
      ? await abrirElCajonDeEsteAparato(contexto, localId)
      : false;
  await apuntar(contexto, 'cobrar', 'cuenta', cubre.cuenta.id, localId, {
    cobro: entrada.cobro_id,
    ticket: hecho.numero,
    importe: cubre.importe,
    pagos: pagos.map((p) => ({ forma: p.forma, importe: p.importe })),
    ...(cubre.parte === null ? {} : { parte: cubre.parte.parte, de: cubre.parte.de }),
    ...(pendiente === null ? {} : { pendiente: pendiente.id }),
    ...(entrada.en_vez_de_efectivo === undefined
      ? {}
      : { en_vez_de_efectivo: entrada.en_vez_de_efectivo }),
    ...(resueltos.length === 0 ? {} : { resuelve: resueltos.map((p) => p.id) }),
    ...(cobradoPor === enElAparato ? {} : { cobrado_por: cobradoPor }),
    ...(propina > 0 ? { propina, al_bote: propinaAlBote } : {}),
    ...(descuento.quita > 0 ? { descuento: descuento.quita, descuento_como: descuento.como } : {}),
    ...(entrada.justificante === undefined
      ? {}
      : { justificante: entrada.justificante, cobrado_en: cuando.toISOString() }),
    liberada,
  });
  await tocarElServicio(contexto, localId);
  return {
    cobroId: entrada.cobro_id,
    documentoId: hecho.id,
    numero: hecho.numero,
    cambio: elCambio(pagos) - propina,
    queda: quedaDespues,
    liberada,
    pagada: quedaDespues === 0,
    cajonAbierto,
    yaEstaba: false,
    cobradoPor,
    cobradoPorNombre: conSuPin === null ? null : nombreCorto(conSuPin.nombre),
    propina,
    propinaAlBote: propina > 0 && propinaAlBote,
    descuento: descuento.quita,
  };
}

/** Cómo queda una cuenta ahora: lo que falta por cobrar y si ya está libre. */
async function comoQuedaLaCuenta(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<{ readonly queda: number; readonly liberada: boolean }> {
  const [cuenta] = await lasCuentas(contexto, localId, [cuentaId]);
  if (cuenta === undefined) return { queda: 0, liberada: false };
  const queda = loQueQuedaDe(
    cuenta.tipo,
    await losPlatos(contexto, [cuentaId]),
    await loCobradoDeUna(contexto, cuentaId),
  );
  return { queda: Math.max(0, queda), liberada: cuenta.liberada_en !== null };
}

// ═══ El efectivo, pendiente en la caja (0145) ═══════════════════════════════════════

export const entradaDejarElCobroEnLaCaja = z
  .object({
    /** Nace en el aparato: dejarlo dos veces desde el mismo toque no deja dos. */
    pendiente_id: id,
    ...loQueCubreLaEntrada,
    /** Lo cobrado ya en la mesa con tarjeta, Bizum o cheque: va en el mismo ticket. */
    ya_pagado: z.array(unPagoEnLaMesa).max(3).optional(),
    /** Sin internet (0157): quien lo dejó, si su turno ya no vale al subir. */
    hecho_por: id.optional(),
    /** Si la mesa se libera al cobrarlo en la caja, si con él queda pagada (0167). */
    liberar: liberarLaMesa,
    /** El descuento puesto en el comandero (0173): la caja cobra lo que queda después de él. */
    descuento: unDescuento,
    /** **Con cuánto paga** (0260): en la caja, el cambio ya sale hecho. Sin él, se pregunta allí. */
    entregado: z.number().int().min(1).max(10000000).optional(),
    /** Lo que el cliente deja de ese cambio (0260): «quédate con la vuelta». */
    propina: z.number().int().min(1).max(100000).optional(),
  })
  .strict();
export type EntradaDejarElCobroEnLaCaja = z.infer<typeof entradaDejarElCobroEnLaCaja>;

export interface CobroDejadoEnLaCaja {
  readonly pendienteId: string;
  /** Lo que se cobra en efectivo en la caja. */
  readonly enEfectivo: number;
  readonly yaEstaba: boolean;
}

/**
 * **Dejar el efectivo para la caja** (0145; Richi, 10-nov): el camarero cobra en la mesa lo que no es
 * efectivo, y el efectivo lo deja pendiente a su nombre. En la caja sale «Cobro pendiente · Mesa 4 ·
 * Ricardo», en la pantalla del PIN y en la mesa, y se cobra allí con el PIN de quien cobra. No hace falta
 * ninguna caja abierta para dejarlo: se cobra cuando se abra.
 */
export const dejarElCobroEnLaCaja = comando<EntradaDejarElCobroEnLaCaja, CobroDejadoEnLaCaja>({
  nombre: 'dejar_el_cobro_en_la_caja',
  entrada: entradaDejarElCobroEnLaCaja,
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],
  // Sin internet, el comandero lo deja a través de la caja de centro (0157), y sube al volver.
  sinConexion: true,
  sinConexionHastaMs: LO_COBRADO_SE_SUBE_HASTA_MS,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const sinInternet = laHoraSinInternet(contexto);
    const quien = await quienLoHizo(contexto, localId, entrada.hecho_por, 'cobrar');
    const personaId = quien.personaId;

    const antes = await contexto.sql<
      { importe: number; descuento: number; ya_pagado: { importe: number }[] }[]
    >`
      select importe, descuento, ya_pagado from estook.cobro_pendiente
       where id = ${entrada.pendiente_id}::uuid and local_id = ${localId}::uuid
    `;
    const yaDejado = antes[0];
    if (yaDejado !== undefined) {
      return {
        pendienteId: entrada.pendiente_id,
        enEfectivo:
          yaDejado.importe -
          yaDejado.descuento -
          yaDejado.ya_pagado.reduce((s, p) => s + p.importe, 0),
        yaEstaba: true,
      };
    }

    const cubre = await loQueCubre(contexto, localId, entrada);
    await siSeEstaCobrandoEnLaWeb(contexto, cubre.cuenta.id);
    const ajustes = await losAjustesDeLaCaja(contexto, localId);
    const descuento = elDescuentoDelCobro(
      ajustes.conDescuentos,
      entrada.que,
      cubre.importe,
      entrada.descuento,
    );
    // El que ya salió en la bolsa (0255): se cobra por lo que dice su ticket.
    const deLaBolsa = await elTicketDeLaBolsa(contexto, localId, cubre.cuenta.id);
    siElTicketYaDiceOtraCosa(deLaBolsa, cubre, descuento.quita);
    const yaPagado = entrada.ya_pagado ?? [];
    const enMesa = yaPagado.reduce((s, p) => s + p.importe, 0);
    const enEfectivo = cubre.importe - descuento.quita - enMesa;
    if (enEfectivo <= 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Así no queda nada en efectivo: cóbralo todo aquí.',
      });
    }
    const encendidas = lasFormasDelLocal(ajustes);
    if (yaPagado.some((p) => !encendidas.includes(p.forma))) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Esa forma de pago no está encendida en este local.',
      });
    }
    // **Con cuánto paga y lo que deja** (0260): nunca menos de lo que hay que cobrar, y la propina sale
    // del cambio.
    const entregado = entrada.entregado ?? null;
    const propina = entrada.propina ?? 0;
    if (entregado !== null && entregado < enEfectivo) {
      throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_NO_SE_COBRA.entregado_corto });
    }
    if (propina > 0 && propina > (entregado ?? enEfectivo) - enEfectivo) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'La propina sale del cambio: no puede ser más.',
      });
    }
    const esperan = await losPendientesDeLaCuenta(contexto, cubre.cuenta.id);
    const pisa = esperan.some((p) => sePisan(p, entrada, cubre, esperan));
    // **La cuenta cambió después de dejarlo** (0260: pidieron otra caña): lo de ahora sustituye a lo de
    // antes. Aquel ya no se podía cobrar, porque su importe no era el de la cuenta.
    const loSustituye =
      pisa &&
      entrada.que === 'toda' &&
      esperan.every((p) => p.que === 'toda' && p.importe !== cubre.importe) &&
      (await seResuelvenSolos(contexto, esperan));
    if (pisa && !loSustituye) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Esta cuenta ya tiene un cobro pendiente en la caja.',
      });
    }

    if (loSustituye) {
      await quitarLoQueEspera(
        contexto,
        esperan.map((p) => p.id),
        personaId,
      );
    }
    await comoQuien(
      contexto,
      quien.otro,
      // Por la fila entera: con la API desplegada antes que la 0214, lo que la tabla aún no tiene (con
      // cuánto paga) se deja, y el efectivo se guarda igual (lección 225).
      () => contexto.sql`
        insert into estook.cobro_pendiente
        select * from jsonb_populate_record(null::estook.cobro_pendiente, ${JSON.stringify({
          id: entrada.pendiente_id,
          local_id: localId,
          cuenta_id: cubre.cuenta.id,
          que: entrada.que,
          lineas: entrada.que === 'platos' ? (entrada.lineas ?? null) : null,
          cantidades: entrada.que === 'platos' ? (entrada.cantidades ?? null) : null,
          parte: cubre.parte?.parte ?? null,
          de_partes: cubre.parte?.de ?? null,
          importe: cubre.importe,
          ya_pagado: yaPagado,
          liberar: entrada.liberar ?? null,
          marcado_por: personaId,
          marcado_desde: contexto.sesion?.aparato?.terminalId ?? null,
          marcado_en: (sinInternet ?? contexto.ahora).toISOString(),
          descuento: descuento.quita,
          descuento_como: descuento.como,
          entregado,
          propina,
        })}::text::jsonb)
      `,
    ).catch((error: unknown) => {
      // Sin la 0214 solo cabe un efectivo esperando por cuenta: se dice, como hasta ahora.
      if ((error as { code?: string }).code !== '23505') throw error;
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Esta cuenta ya tiene un cobro pendiente en la caja.',
      });
    });
    // **La rápida, pagada al camarero** (0187): el efectivo que deja para la caja ya lo tiene en la
    // mano. Si con esto queda pagada entera, lo pedido va a la cocina ahora, como al cobrarla. Sin
    // internet lo manda el aparato al subir, detrás de esto.
    if (esLaRapida(cubre.cuenta.tipo) && cubre.importe === cubre.queda && sinInternet === null) {
      await mandarLoQueFalta(contexto, localId, cubre.cuenta);
    }
    await apuntar(contexto, 'dejar_el_cobro_en_la_caja', 'cuenta', cubre.cuenta.id, localId, {
      pendiente: entrada.pendiente_id,
      importe: cubre.importe,
      ...(descuento.quita > 0
        ? { descuento: descuento.quita, descuento_como: descuento.como }
        : {}),
      en_efectivo: enEfectivo,
      ya_pagado: yaPagado,
      ...(entregado === null ? {} : { entregado }),
      ...(propina > 0 ? { propina } : {}),
      ...(loSustituye ? { sustituye: esperan.map((p) => p.id) } : {}),
    });
    await tocarElServicio(contexto, localId);
    return { pendienteId: entrada.pendiente_id, enEfectivo, yaEstaba: false };
  },
});

/**
 * **Quitar un cobro pendiente** (0145): el cliente al final paga con tarjeta, o se dejó por error. Lo
 * puede quitar quien cobra, en la caja o en el comandero. Queda quién y cuándo.
 */
export const quitarElCobroPendiente = comando<
  { pendiente_id: string },
  { readonly quitado: boolean }
>({
  nombre: 'quitar_el_cobro_pendiente',
  entrada: z.object({ pendiente_id: id }).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const personaId = contexto.personaId;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    const pendiente = await elPendiente(contexto, localId, entrada.pendiente_id);
    if (pendiente.quitado_en !== null) return { quitado: true };
    if (pendiente.cobro_id !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ya está cobrado: no se puede quitar.' });
    }
    if ((await elRepartoDe(contexto, [pendiente.cuenta_id])).get(pendiente.cuenta_id)?.porTraer) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'Ese dinero lo trae quien reparte. Si no se ha entregado, márcalo en Para llevar: «No está entregado».',
      });
    }
    await contexto.sql`
      update estook.cobro_pendiente
         set quitado_en = ${contexto.ahora.toISOString()}::timestamptz, quitado_por = ${personaId}::uuid
       where id = ${pendiente.id}::uuid
    `;
    await apuntar(contexto, 'quitar_el_cobro_pendiente', 'cuenta', pendiente.cuenta_id, localId, {
      pendiente: pendiente.id,
    });
    await tocarElServicio(contexto, localId);
    return { quitado: true };
  },
});

/**
 * **¿De quién es este PIN?** (0145): en la caja, al tocar un cobro pendiente, se teclea el PIN de quien
 * cobra antes de escribir lo que da el cliente. Esto lo mira y dice su nombre; el cobro lo vuelve a
 * mirar. El intento se guarda, acierte o no.
 */
export const quienCobraConEstePin = comando<{ pin: string }, { readonly nombre: string }>({
  nombre: 'quien_cobra_con_este_pin',
  entrada: z.object({ pin: z.string().max(12) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const quien = await quienEsElPin(contexto, entrada.pin, 'accion.cobrar');
    return { nombre: nombreCorto(quien.nombre) };
  },
});

// ═══ Abrir el cajón: cambio, sacar o meter ═════════════════════════════════════════

export const entradaMoverDinero = z
  .object({
    movimiento_id: id,
    que: z.enum(['cambio', 'sacar', 'meter']),
    importe: z.number().int().min(1).max(10000000).optional(),
    /** De la lista de su tipo; con «Otro», la nota dice para qué. */
    motivo: z.string().trim().min(2).max(60).optional(),
    nota: z.string().trim().max(200).optional(),
    pin_del_encargado: z.string().optional(),
    /**
     * **El PIN de quien lo hace** (0179): el cajón queda a nombre de quien lo teclea, aunque dentro esté
     * otro. Estook TPV lo pide siempre; sin él, queda a nombre de quien está dentro, como antes.
     */
    pin: z.string().optional(),
    /** Sin internet (0157): quien abrió el cajón (la caja comprobó su PIN, 0124). */
    hecho_por: id.optional(),
    ...conSuPrueba,
  })
  .strict();
export type EntradaMoverDinero = z.infer<typeof entradaMoverDinero>;

/**
 * **Abrir el cajón** (Anexo 11.6, Richi 28-oct): un solo botón para todo lo que no es una venta, que
 * **siempre pregunta para qué**. Cambio (sin importe), sacar o meter dinero con su para qué. Con el
 * permiso del cajón o de llevar la caja; si no, lo aprueba un encargado con su PIN. Sale en el X y el Z.
 * **Con el PIN de quien lo hace** (0179, Richi 10-dic: «pedir código y así se sabe quién ha sido»).
 */
export const moverDinero = comando<
  EntradaMoverDinero,
  {
    readonly movimientoId: string;
    readonly cajonAbierto: boolean;
    /** A nombre de quién quedó: quien tecleó su PIN. */
    readonly quien: string | null;
  }
>({
  nombre: 'mover_dinero',
  entrada: entradaMoverDinero,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],
  // Sin internet el cajón se abre igual (0157): la caja lo apunta y lo sube al volver.
  sinConexion: true,
  sinConexionHastaMs: LO_COBRADO_SE_SUBE_HASTA_MS,

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const sinInternet = laHoraSinInternet(contexto);
    const conPin =
      entrada.pin === undefined || entrada.hecho_por !== undefined
        ? null
        : await quienEsElPin(contexto, entrada.pin, 'accion.tomar_nota');
    const quien =
      conPin === null
        ? await quienLoHizo(contexto, localId, entrada.hecho_por, 'llevar_la_caja', {
            pinCifrado: entrada.su_pin_cifrado,
            turno: entrada.su_turno,
          })
        : { personaId: conPin.personaId, otro: conPin.personaId !== contexto.personaId };
    const personaId = quien.personaId;
    const cajon = await elCajonOFallo(contexto);
    const caja = await laCajaAbiertaDe(contexto, cajon.id);
    if (caja === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Abre la caja primero: lo que se mete o se saca va a una caja abierta.',
        caja: 'cerrada',
      });
    }
    const yaHecho = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.movimiento_de_caja where id = ${entrada.movimiento_id}::uuid
    `;
    if (yaHecho.length > 0) {
      return { movimientoId: entrada.movimiento_id, cajonAbierto: false, quien: null };
    }

    let motivo: string | null = null;
    let importe = 0;
    if (entrada.que !== 'cambio') {
      const lista: readonly string[] =
        entrada.que === 'sacar' ? MOTIVOS_PARA_SACAR : MOTIVOS_PARA_METER;
      if (entrada.motivo === undefined || !lista.includes(entrada.motivo)) {
        throw new FalloDeAplicacion('faltan_datos', { porque: 'Di para qué es.' });
      }
      if (entrada.motivo === 'Otro' && (entrada.nota ?? '').length < 2) {
        throw new FalloDeAplicacion('faltan_datos', { porque: 'Escribe para qué es.' });
      }
      if (entrada.importe === undefined) {
        throw new FalloDeAplicacion('faltan_datos', { porque: 'Di cuánto.' });
      }
      motivo = entrada.motivo === 'Otro' ? (entrada.nota ?? 'Otro') : entrada.motivo;
      importe = entrada.importe;
    }

    // Puede quien tecleó su PIN, no quien está dentro (0179).
    const puede =
      conPin === null
        ? (
            await contexto.sql<{ puede: boolean }[]>`
              select estook.puede_editar('accion.abrir_el_cajon', ${localId}::uuid)
                  or estook.puede_llevar_la_caja(${localId}::uuid) as puede
            `
          )[0]?.puede
        : await puedeAbrirElCajon(contexto, localId, conPin.personaId);
    const { aprobadoPor, aprobacionId } = await quienLoAprueba(
      contexto,
      (quien.otro && conPin === null) || puede === true,
      {
        operacion: 'abrir_el_cajon',
        sobre: entrada.movimiento_id,
        motivo:
          entrada.que === 'cambio'
            ? 'Abrir el cajón para cambio'
            : `${entrada.que === 'sacar' ? 'Sacar' : 'Meter'} dinero`,
        pin: entrada.pin_del_encargado,
        ...(conPin === null ? {} : { pide: conPin.personaId, pideNombre: conPin.nombre }),
      },
    );

    const nota = entrada.motivo === 'Otro' ? null : (entrada.nota ?? null) || null;
    await comoQuien(
      contexto,
      aprobadoPor !== null || quien.otro,
      () =>
        contexto.sql`
        insert into estook.movimiento_de_caja
          (id, turno_id, local_id, tipo, importe, motivo, nota, hecho_por, aprobado_por,
           hecho_desde, en)
        values (${entrada.movimiento_id}::uuid, ${caja.id}::uuid, ${localId}::uuid, ${entrada.que},
                ${importe}, ${motivo}, ${nota}, ${personaId}::uuid, ${aprobadoPor}::uuid,
                ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
                ${(sinInternet ?? contexto.ahora).toISOString()}::timestamptz)
      `,
    );
    if (aprobacionId !== null) await usarLaAprobacion(contexto, aprobacionId);
    // Lo hecho sin internet ya abrió el cajón entonces: al subirlo, no.
    const cajonAbierto =
      sinInternet === null ? await abrirElCajonDeEsteAparato(contexto, localId) : false;
    await apuntar(contexto, 'mover_dinero', 'movimiento_de_caja', entrada.movimiento_id, localId, {
      que: entrada.que,
      importe,
      motivo,
      ...(aprobadoPor === null ? {} : { aprobado_por: aprobadoPor }),
      ...(sinInternet === null ? {} : { sin_internet: sinInternet.toISOString() }),
    });
    return { movimientoId: entrada.movimiento_id, cajonAbierto, quien: conPin?.nombre ?? null };
  },
});

/**
 * **Si esa persona puede abrir el cajón** (0179): con el permiso del cajón, con el de llevar la caja, o
 * tomando nota en un local donde la caja la abren todos, como `puede_llevar_la_caja` para quien está.
 */
async function puedeAbrirElCajon(
  contexto: Contexto,
  localId: string,
  personaId: string,
): Promise<boolean> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ puede: boolean }[]>`
      select estook.nivel_de_permiso(${personaId}::uuid, ${localId}::uuid,
                                     'accion.abrir_el_cajon')::text = 'ver_y_editar'
          or estook.nivel_de_permiso(${personaId}::uuid, ${localId}::uuid,
                                     'accion.llevar_la_caja')::text = 'ver_y_editar'
          or (estook.nivel_de_permiso(${personaId}::uuid, ${localId}::uuid,
                                      'accion.tomar_nota')::text = 'ver_y_editar'
              and exists (select 1 from estook.ajustes_del_tpv a
                           where a.local_id = ${localId}::uuid and a.caja_la_abren = 'todos'))
        as puede
    `,
  );
  return filas[0]?.puede === true;
}

// ═══ Cambiar la forma de pago ═══════════════════════════════════════════════════════

export const entradaCambiarLaFormaDePago = z
  .object({
    cambio_id: id,
    /** El ticket, como sale en Tickets (o la factura que lo canjeó). */
    documento_id: id,
    a: z.enum(FORMAS_DE_PAGO),
    motivo: z.enum(MOTIVOS_DEL_CAMBIO_DE_PAGO),
    /** Con «Otro», qué pasó. */
    nota: z.string().trim().max(200).optional(),
    pin_del_encargado: z.string().optional(),
  })
  .strict();
export type EntradaCambiarLaFormaDePago = z.infer<typeof entradaCambiarLaFormaDePago>;

export interface LaFormaCambiada {
  readonly cambioId: string;
  readonly de: FormaDePago;
  readonly a: FormaDePago;
  readonly importe: number;
}

/**
 * **Cambiar la forma de pago** (M20C · 1, decisión 0156; maqueta del 29-nov, pestaña 2): el error de
 * todos los días, se marcó efectivo y pagó con tarjeta. **Mueve la caja, nunca el ticket**: Hacienda no
 * guarda cómo se pagó. Lo pagado no se toca (solo se añade): se apunta el cambio, con quién, cuándo y
 * por qué, y la caja lee `pago_vigente`. Lo hace quien lleva la caja; si no, lo aprueba uno con su PIN.
 * Solo con la caja de ese cobro abierta, un solo pago y nada devuelto (`porQueNoSeCambiaLaForma`).
 */
export const cambiarLaFormaDePago = comando<EntradaCambiarLaFormaDePago, LaFormaCambiada>({
  nombre: 'cambiar_la_forma_de_pago',
  entrada: entradaCambiarLaFormaDePago,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const personaId = contexto.personaId;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');

    // Repetir con el mismo toque no cambia dos veces.
    const [hecho] = await contexto.sql<
      { de_forma: FormaDePago; a_forma: FormaDePago; importe: number }[]
    >`
      select de_forma, a_forma, importe from estook.cambio_de_forma_de_pago
       where id = ${entrada.cambio_id}::uuid
    `;
    if (hecho !== undefined) {
      return {
        cambioId: entrada.cambio_id,
        de: hecho.de_forma,
        a: hecho.a_forma,
        importe: hecho.importe,
      };
    }

    // El cobro del ticket (o del único ticket que canjeó esa factura, o del que rechazó Hacienda y este
    // corrige: 0212).
    const suyos = await losDocumentosDeLaVenta(contexto, entrada.documento_id);
    const cobros = await contexto.sql<
      {
        id: string;
        turno_id: string;
        cerrada: boolean;
        en_pie: boolean;
        con_devolucion: boolean;
      }[]
    >`
      select c.id::text as id, c.turno_id::text as turno_id, t.cerrada_en is not null as cerrada,
             (facturacion.sigue_en_pie(c.documento_id)
              or facturacion.sigue_en_pie(${entrada.documento_id}::uuid)) as en_pie,
             exists (
               select 1 from facturacion.rectificacion r
                where r.clase = 'devolucion'
                  and facturacion.sigue_en_pie(r.rectificativa_id)
                  and r.documento_id = any (${suyos}::uuid[])
             ) as con_devolucion
        from estook.cobro c
        join estook.turno_de_caja t on t.id = c.turno_id
       where c.local_id = ${localId}::uuid
         and c.documento_id = any (${suyos}::uuid[])
    `;
    const cobro = cobros[0];
    if (cobro === undefined || cobros.length > 1) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          cobro === undefined
            ? 'Este documento no se cobró en la caja de Estook TPV.'
            : 'Esta factura junta varios tickets: cámbialo en cada ticket.',
      });
    }
    const pagos = await contexto.sql<{ id: string; forma: FormaDePago; importe: number }[]>`
      select id::text as id, forma, importe from estook.pago_vigente
       where cobro_id = ${cobro.id}::uuid
    `;
    const porQue = porQueNoSeCambiaLaForma({
      enLaWeb: await esDeLaWeb(contexto, cobro.id),
      cajaCerrada: cobro.cerrada,
      pagos: pagos.length,
      conDevolucion: cobro.con_devolucion,
      anulado: !cobro.en_pie,
    });
    if (porQue !== null) throw new FalloDeAplicacion('faltan_datos', { porque: porQue });
    const pago = pagos[0];
    if (pago === undefined) throw new FalloDeAplicacion('faltan_datos', { porque: 'Sin pago.' });

    const encendidas = lasFormasDelLocal(await losAjustesDeLaCaja(contexto, localId));
    if (!aQueSePuedeCambiar(encendidas, pago.forma).includes(entrada.a)) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          entrada.a === pago.forma
            ? 'Ya está cobrado así.'
            : 'Esa forma de pago no está encendida en Ajustes del TPV › La caja.',
      });
    }
    const nota = (entrada.nota ?? '').trim();
    if (entrada.motivo === 'otro' && nota.length < 2) {
      throw new FalloDeAplicacion('faltan_datos', { porque: 'Escribe qué pasó.' });
    }

    const puede = await puedeLlevarLaCaja(contexto, localId);
    const { aprobadoPor, aprobacionId } = await quienLoAprueba(contexto, puede, {
      operacion: 'llevar_la_caja',
      sobre: entrada.cambio_id,
      motivo: 'Cambiar la forma de pago',
      pin: entrada.pin_del_encargado,
    });
    await comoQuien(
      contexto,
      aprobadoPor !== null,
      () =>
        contexto.sql`
        insert into estook.cambio_de_forma_de_pago
          (id, pago_id, cobro_id, local_id, turno_id, de_forma, a_forma, importe, motivo, nota,
           hecho_por, aprobado_por, hecho_desde, en)
        values (${entrada.cambio_id}::uuid, ${pago.id}::uuid, ${cobro.id}::uuid, ${localId}::uuid,
                ${cobro.turno_id}::uuid, ${pago.forma}, ${entrada.a}, ${pago.importe},
                ${entrada.motivo}, ${nota === '' ? null : nota}, ${personaId}::uuid,
                ${aprobadoPor}::uuid, ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
      `,
    );
    if (aprobacionId !== null) await usarLaAprobacion(contexto, aprobacionId);
    await apuntar(contexto, 'cambiar_la_forma_de_pago', 'turno_de_caja', cobro.turno_id, localId, {
      documento_id: entrada.documento_id,
      de: pago.forma,
      a: entrada.a,
      importe: pago.importe,
      motivo: entrada.motivo,
      ...(aprobadoPor === null ? {} : { aprobado_por: aprobadoPor }),
    });
    return { cambioId: entrada.cambio_id, de: pago.forma, a: entrada.a, importe: pago.importe };
  },
});

// ═══ Cerrar caja ════════════════════════════════════════════════════════════════════

export const entradaCerrarCaja = z
  .object({
    turno_id: id,
    /** Billete a billete… */
    contado: loContado.optional(),
    /** …o el total ya contado, si el local lo deja (E6, 0152). */
    contado_total: elTotalEscrito.optional(),
    /** El total del cierre del datáfono; nulo si hoy no se usó. */
    datafono: z.number().int().min(0).max(100000000).nullable(),
    para_manana: z.number().int().min(0).max(10000000),
    pin_del_encargado: z.string().optional(),
    /** Sin internet (0157): quien la cerró, si su turno ya no vale al subir. */
    hecho_por: id.optional(),
    ...conSuPrueba,
    /**
     * **Lo cobrado sin internet en otros aparatos** que la caja supo por el wifi (0157): el cierre
     * espera a que esté en Estook, para que el Z diga lo mismo que el cajón.
     */
    con_los_cobros: z.array(id).max(1000).optional(),
  })
  .strict();
export type EntradaCerrarCaja = z.infer<typeof entradaCerrarCaja>;

export interface LaCajaCerrada {
  readonly turnoId: string;
  readonly deberiaHaber: number;
  readonly contado: number;
  readonly diferencia: number;
  readonly tarjeta: number;
  /** Lo devuelto con tarjeta (0226): el datáfono dice la tarjeta menos esto. */
  readonly tarjetaDevuelta: number;
  /** De la tarjeta, lo pagado en la tienda online sin lo devuelto por ahí (0267): no está en el datáfono. */
  readonly enLaWeb: number;
  readonly datafono: number | null;
  /** El datáfono menos lo que debería decir; nulo sin datáfono. */
  readonly diferenciaDeTarjeta: number | null;
  readonly bizum: number;
  readonly cheque: number;
  readonly paraManana: number;
  readonly retiras: number;
  /** Era la última caja abierta de sus días: sus días quedan cerrados. */
  readonly diaCerrado: boolean;
  /** Las que siguen abiertas de sus días: «Comedor». */
  readonly quedanAbiertas: readonly string[];
  /**
   * **Sus días** (0170): uno si es de hoy; si se quedó abierta del sábado al lunes, cada uno con lo
   * que se cobró, que es lo que va a su cierre. El cajón se contó una vez.
   */
  readonly dias: readonly {
    readonly fecha: string;
    readonly cobrado: number;
    readonly tickets: number;
  }[];
  /**
   * Las propinas en efectivo del día en este cajón, las suyas y las de las cajas que se le entregaron:
   * las que se quedaron dentro (suman en lo que debería haber) y las que fueron al bote (0140).
   */
  readonly propinas: number;
  readonly propinasAlBote: number;
  /** Los descuentos de la caja (0173): cuántos, cuánto y de quién. */
  readonly descuentos?: LosDescuentosDeLaCaja;
  readonly yaEstaba: boolean;
}

/** Las propinas de una caja que se cierra: las de su cadena de entregas, del cajón y del bote. */
async function lasPropinasDeLaCaja(
  contexto: Contexto,
  turnoId: string,
): Promise<Pick<LaCajaCerrada, 'propinas' | 'propinasAlBote'>> {
  return lasPropinasDe(contexto, await laCadenaDeLaCaja(contexto, turnoId));
}

/**
 * **«¿Se llegó a hacer algo?»** (0193; Richi, 17-dic: «el gris»): de un pedido que canceló la
 * plataforma, la caja marca lo hecho (a merma, «Pedido cancelado») y lo demás vuelve al almacén. Sale
 * marcado lo que sacó la cocina. Una vez: si ya se guardó (otra caja, o el cierre), lo dice.
 */
export const guardarElCancelado = comando<
  { cuenta_id: string; hechas: string[] },
  { guardado: boolean }
>({
  nombre: 'guardar_el_pedido_cancelado',
  entrada: z.object({ cuenta_id: z.guid(), hechas: z.array(z.guid()).max(200) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const guardado = await guardarElPedidoCancelado(
      contexto,
      localId,
      entrada.cuenta_id,
      entrada.hechas,
      contexto.personaId,
    );
    if (!guardado) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Este pedido cancelado ya está guardado.',
      });
    }
    // Al momento, como un cobro: lo que no se hizo vuelve y lo hecho sale a merma. Nunca lanza.
    await bajarLoPendiente(contexto, localId);
    await tocarElServicio(contexto, localId);
    return { guardado };
  },
});

/**
 * **Cerrar caja** (Anexo 11.6, 0144): lo contado a ciegas, el datáfono y lo que se queda para mañana.
 * **La diferencia se calcula y se enseña con la caja ya cerrada**: así nadie vuelve a contar hasta
 * cuadrar. No bloquea nada y queda a nombre de quien cierra. Si era la última caja abierta del día, el
 * día se cierra solo con lo de todas sus cajas.
 */
export const cerrarCaja = comando<EntradaCerrarCaja, LaCajaCerrada>({
  nombre: 'cerrar_caja',
  entrada: entradaCerrarCaja,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],
  // **Sin internet se cierra igual** (0157): se cuenta, y Estook la cierra al volver con ese recuento.
  sinConexion: true,
  sinConexionHastaMs: LO_COBRADO_SE_SUBE_HASTA_MS,

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const sinInternet = laHoraSinInternet(contexto);
    const quien = await quienLoHizo(contexto, localId, entrada.hecho_por, 'llevar_la_caja', {
      pinCifrado: entrada.su_pin_cifrado,
      turno: entrada.su_turno,
    });
    const personaId = quien.personaId;
    const cajon = await elCajonOFallo(contexto);

    const ya = await elZ(contexto, localId, entrada.turno_id);
    if (ya !== null) {
      return {
        ...ya,
        ...(await lasPropinasDeLaCaja(contexto, entrada.turno_id)),
        yaEstaba: true,
      };
    }

    const caja = await laCajaAbiertaDe(contexto, cajon.id);
    if (caja === null || caja.id !== entrada.turno_id) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa caja no está abierta en este cajón.',
      });
    }
    // **Lo que otros aparatos cobraron sin internet**, antes de cerrar (0157): si aún no ha subido, el
    // cierre espera a él. Sin esperar, el Z diría menos de lo que se cobró.
    const conLosCobros = entrada.con_los_cobros ?? [];
    if (sinInternet !== null && conLosCobros.length > 0) {
      const llegados = await enNombreDelSistema(
        contexto,
        () => contexto.sql<{ n: number }[]>`
          select count(*)::int as n from estook.cobro
           where local_id = ${localId}::uuid and id = any (${conLosCobros}::uuid[])
        `,
      );
      const faltan = conLosCobros.length - (llegados[0]?.n ?? 0);
      if (faltan > 0) {
        throw esperaAOtroAparato(
          faltan === 1
            ? 'El cierre espera a un cobro de otro aparato que aún no ha subido.'
            : `El cierre espera a ${String(faltan)} cobros de otros aparatos que aún no han subido.`,
        );
      }
    }
    if (sinInternet === null) await siQuedaAlgoPagadoEnLaWeb(contexto, localId, caja.id);

    const { aprobadoPor, aprobacionId } = await quienLoAprueba(
      contexto,
      quien.otro || (await puedeLlevarLaCaja(contexto, localId)),
      {
        operacion: 'llevar_la_caja',
        sobre: caja.id,
        motivo: 'Cerrar la caja',
        pin: entrada.pin_del_encargado,
      },
    );

    const ajustes = await losAjustesDeLaCaja(contexto, localId);
    const conto = loQueSeConto(ajustes, entrada.contado, entrada.contado_total);
    if (conto === null) throw new FalloDeAplicacion('faltan_datos', { porque: 'Cuenta el cajón.' });
    const contado = conto.recuento;
    const contadoTotal = conto.total;
    if (entrada.para_manana > contadoTotal) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Para mañana no se puede dejar más de lo que has contado.',
      });
    }
    const lleva = await loQueLlevaLaCaja(contexto, caja.id, sinInternet ?? contexto.ahora);
    const deberia = loQueDeberiaHaberEn(caja.fondo, lleva);
    const diferencia = contadoTotal - deberia;
    await apuntarLoDevueltoConTarjeta(contexto, caja.id, lleva.tarjetaDevuelta);
    await apuntarLoDeLaWeb(contexto, caja.id, lleva.enLaWeb);

    await comoQuien(
      contexto,
      aprobadoPor !== null || quien.otro,
      () =>
        contexto.sql`
        update estook.turno_de_caja
           set cerrada_en = ${(sinInternet ?? contexto.ahora).toISOString()}::timestamptz,
               cerrada_por = ${personaId}::uuid,
               cerrada_desde = ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
               cerrada_aprobada_por = ${aprobadoPor}::uuid,
               contado = ${contado === null ? null : JSON.stringify(contado)}::text::jsonb,
               contado_total = ${contadoTotal},
               datafono = ${entrada.datafono},
               para_manana = ${entrada.para_manana},
               propinas = ${lleva.propinas},
               propinas_al_bote = ${lleva.propinasAlBote},
               efectivo_cobrado = ${lleva.efectivo},
               tarjeta_cobrada = ${lleva.tarjeta},
               bizum_cobrado = ${lleva.bizum},
               cheque_cobrado = ${lleva.cheque},
               metido = ${lleva.metido},
               sacado = ${lleva.sacado},
               devuelto = ${lleva.devuelto},
               tickets = ${lleva.tickets},
               cajon_sin_venta = ${lleva.cajonSinVenta},
               deberia_haber = ${deberia},
               diferencia = ${diferencia}
         where id = ${caja.id}::uuid and cerrada_en is null
      `,
    );
    if (aprobacionId !== null) await usarLaAprobacion(contexto, aprobacionId);

    // **Cada día por separado** (0170): lo cobrado, repartido en sus días; y cada día se cierra si ya no
    // queda abierta ninguna caja que pueda tener algo suyo.
    const dias = await losDiasDeLaCaja(contexto, localId, caja.id, caja.fecha);
    await apuntarLosDiasDeLaCaja(contexto, localId, caja.id, dias);
    const { diaCerrado, quedan } = await cerrarLosDias(
      contexto,
      localId,
      caja.fecha,
      dias.map((d) => d.fecha),
    );

    await apuntar(contexto, 'cerrar_caja', 'turno_de_caja', caja.id, localId, {
      cajon: cajon.nombre,
      contado: contadoTotal,
      escrito: contado === null,
      deberia_haber: deberia,
      diferencia,
      para_manana: entrada.para_manana,
      ...(aprobadoPor === null ? {} : { aprobada_por: aprobadoPor }),
      ...(sinInternet === null ? {} : { sin_internet: sinInternet.toISOString() }),
      ...(quien.otro ? { cerrada_por: personaId } : {}),
    });
    // **El aviso del descuadre** (E3, 0152): al gerente, si pasa de la cifra del local. Uno por caja.
    if (avisaDelDescuadre(diferencia, ajustes.avisarDesde)) {
      await avisarDelDescuadre(contexto, {
        localId,
        turnoId: caja.id,
        cajon: cajon.nombre,
        fecha: caja.fecha,
        diferencia,
        detalle: await (async () => {
          const { quien, hora } = await quienYAQueHora(contexto, localId, personaId);
          return `Cerró ${quien} a las ${hora}.`;
        })(),
      });
    }
    await tocarElServicio(contexto, localId);
    return {
      turnoId: caja.id,
      deberiaHaber: deberia,
      contado: contadoTotal,
      diferencia,
      tarjeta: lleva.tarjeta,
      tarjetaDevuelta: lleva.tarjetaDevuelta,
      enLaWeb: lleva.enLaWeb,
      datafono: entrada.datafono,
      diferenciaDeTarjeta:
        entrada.datafono === null ? null : entrada.datafono - loQueDiceElDatafono(lleva),
      bizum: lleva.bizum,
      cheque: lleva.cheque,
      paraManana: entrada.para_manana,
      retiras: contadoTotal - entrada.para_manana,
      diaCerrado,
      quedanAbiertas: quedan,
      dias: susDias(dias),
      ...(await lasPropinasDeLaCaja(contexto, caja.id)),
      ...(lleva.descuentos === undefined ? {} : { descuentos: lleva.descuentos }),
      yaEstaba: false,
    };
  },
});

/** Quién y a qué hora, en la del local: lo que dice el aviso del descuadre («Cerró Ana a las 23:58»). */
async function quienYAQueHora(
  contexto: Contexto,
  localId: string,
  personaId: string,
): Promise<{ readonly quien: string; readonly hora: string }> {
  const [local, quien] = await Promise.all([
    loDelLocalParaImprimir(contexto, localId),
    enNombreDelSistema(
      contexto,
      () => contexto.sql<{ nombre: string }[]>`
        select nombre from estook.persona where id = ${personaId}::uuid
      `,
    ),
  ]);
  const hora =
    local === null ? '' : (cuandoEnElLocal(contexto.ahora, local.zonaHoraria).split(' ')[1] ?? '');
  return { quien: nombreCorto(quien[0]?.nombre ?? ''), hora };
}

/** El Z de una caja ya cerrada de este local, como lo devolvió al cerrarla; nulo si sigue abierta. */
async function elZ(
  contexto: Contexto,
  localId: string,
  turnoId: string,
): Promise<
  (Omit<LaCajaCerrada, 'yaEstaba' | 'propinas' | 'propinasAlBote'> & { fecha: string }) | null
> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        deberia_haber: number;
        contado_total: number;
        diferencia: number;
        tarjeta_cobrada: number;
        tarjeta_devuelta: number;
        en_la_web: number;
        datafono: number | null;
        bizum_cobrado: number;
        cheque_cobrado: number;
        para_manana: number;
        fecha: string;
      }[]
    >`
      select deberia_haber, contado_total, diferencia, tarjeta_cobrada,
             coalesce((to_jsonb(t) ->> 'tarjeta_devuelta')::integer, 0) as tarjeta_devuelta,
             coalesce((to_jsonb(t) ->> 'tarjeta_en_la_web')::integer, 0) as en_la_web,
             datafono, bizum_cobrado, cheque_cobrado, para_manana, fecha_operativa::text as fecha
        from estook.turno_de_caja t
       where id = ${turnoId}::uuid and local_id = ${localId}::uuid and cerrada_en is not null
    `,
  );
  const z = filas[0];
  if (z === undefined) return null;
  const dias = await losDiasApuntadosDeLaCaja(contexto, turnoId);
  const abiertas = await lasAbiertasHasta(
    contexto,
    localId,
    dias[dias.length - 1]?.fecha ?? z.fecha,
  );
  return {
    turnoId,
    deberiaHaber: z.deberia_haber,
    contado: z.contado_total,
    diferencia: z.diferencia,
    tarjeta: z.tarjeta_cobrada,
    tarjetaDevuelta: z.tarjeta_devuelta,
    enLaWeb: z.en_la_web,
    datafono: z.datafono,
    diferenciaDeTarjeta:
      z.datafono === null
        ? null
        : z.datafono -
          loQueDiceElDatafono({
            tarjeta: z.tarjeta_cobrada,
            tarjetaDevuelta: z.tarjeta_devuelta,
            enLaWeb: z.en_la_web,
          }),
    bizum: z.bizum_cobrado,
    cheque: z.cheque_cobrado,
    paraManana: z.para_manana,
    retiras: z.contado_total - z.para_manana,
    diaCerrado: abiertas.length === 0,
    quedanAbiertas: abiertas,
    dias: susDias(dias),
    fecha: z.fecha,
  };
}

/** Los días de una caja, como los enseña el TPV al cerrarla. */
function susDias(dias: readonly UnDiaDeLaCaja[]): LaCajaCerrada['dias'] {
  return dias.map((d) => ({ fecha: d.fecha, cobrado: loCobradoDelDia(d), tickets: d.tickets }));
}

/**
 * Las cajas abiertas que pueden tener algo de un día o de antes: las abiertas ese día o antes. Una
 * caja del sábado que sigue abierta el lunes cobra en el domingo y en el lunes.
 */
async function lasAbiertasHasta(
  contexto: Contexto,
  localId: string,
  fecha: string,
): Promise<string[]> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ nombre: string }[]>`
      select c.nombre from estook.turno_de_caja t join estook.cajon c on c.id = t.cajon_id
       where t.local_id = ${localId}::uuid and t.fecha_operativa <= ${fecha}::date
         and t.cerrada_en is null
       order by c.nombre
    `,
  );
  return filas.map((f) => f.nombre);
}

/**
 * **Cerrar los días de una caja que se cierra** (0170). Cada día se cierra (con lo de todas sus
 * cajas) si ya no queda abierta ninguna caja de ese día o de antes, que podría tener algo suyo. Y
 * también los días siguientes que estaban esperando a esta caja sin cierre todavía: el domingo de otra
 * caja, que no se pudo cerrar mientras la del sábado seguía abierta. **Nunca se cierra sola una caja**:
 * solo los días, con lo que ya está contado.
 */
async function cerrarLosDias(
  contexto: Contexto,
  localId: string,
  abiertaEl: string,
  susFechas: readonly string[],
): Promise<{ readonly diaCerrado: boolean; readonly quedan: string[] }> {
  const ultimo = susFechas[susFechas.length - 1] ?? abiertaEl;
  const quedan = await lasAbiertasHasta(contexto, localId, ultimo);
  const tocan = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ fecha: string }[]>`
      select d.fecha::text as fecha
        from (
          select fecha from estook.dia_de_la_caja
           where local_id = ${localId}::uuid and fecha >= ${abiertaEl}::date
          union
          select t.fecha_operativa from estook.turno_de_caja t
           where t.local_id = ${localId}::uuid and t.fecha_operativa >= ${abiertaEl}::date
             and t.cerrada_en is not null
             and not exists (select 1 from estook.dia_de_la_caja x where x.turno_id = t.id)
        ) d
       where (d.fecha = any (${comoLista([...susFechas])}::text::date[])
              or not exists (select 1 from estook.cierre_de_caja c
                              where c.local_id = ${localId}::uuid and c.fecha_operativa = d.fecha))
         and not exists (select 1 from estook.turno_de_caja a
                          where a.local_id = ${localId}::uuid and a.cerrada_en is null
                            and a.fecha_operativa <= d.fecha)
       order by 1
    `,
  );
  for (const { fecha } of tocan) await cerrarElDia(contexto, localId, fecha);
  // **Lo que nadie dijo de un pedido cancelado** (0193), guardado como estaba marcado: lo que salió
  // de la cocina, a merma; lo demás, de vuelta al almacén. Nada para el cierre por esto.
  if (tocan.length > 0 && (await guardarLasCancelacionesPendientes(contexto, localId)) > 0) {
    await bajarLoPendiente(contexto, localId);
  }
  const cerrados = new Set(tocan.map((t) => t.fecha));
  return { diaCerrado: susFechas.every((f) => cerrados.has(f)), quedan };
}

/**
 * **Cerrar el día con lo de sus cajas** (0144): el cierre de siempre (`cierre_de_caja`, M6½), con
 * `origen = 'tpv'` y lo de todas las cajas del día. Si estaba reabierto, se corrige y queda cerrado;
 * si estaba cerrado (otra caja del día se cerró antes), se reabre con su motivo y se vuelve a cerrar.
 *
 * **Lo cobrado menos lo devuelto ese día** (la Auditoría 3, 16.2; Richi, 28-nov: «el dígito final»): el
 * total resta las devoluciones de la jornada, y cada forma de pago, las suyas (0213).
 */
async function cerrarElDia(
  contexto: Contexto,
  localId: string,
  fecha: string,
  porQue = 'Se cerró otra caja del mismo día',
): Promise<void> {
  await reabrirElDiaSiEstabaCerrado(contexto, localId, fecha, porQue);
  const sumas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      {
        efectivo: number;
        tarjeta: number;
        otros: number;
        tickets: number;
      }[]
    >`
      select coalesce(sum(t.efectivo_cobrado), 0)::integer as efectivo,
             coalesce(sum(t.tarjeta_cobrada), 0)::integer as tarjeta,
             coalesce(sum(t.bizum_cobrado + t.cheque_cobrado), 0)::integer as otros,
             coalesce(sum(t.tickets), 0)::integer as tickets
        from (
          -- **Lo de ese día de cada caja** (0170): una caja de varios días pone aquí solo lo suyo de
          -- este día. Una cerrada antes de la 0156 no tiene días: cuenta entera en el que se abrió.
          select d.efectivo as efectivo_cobrado, d.tarjeta as tarjeta_cobrada,
                 d.bizum as bizum_cobrado, d.cheque as cheque_cobrado, d.tickets
            from estook.dia_de_la_caja d
            join estook.turno_de_caja x on x.id = d.turno_id
           where d.local_id = ${localId}::uuid and d.fecha = ${fecha}::date
             and x.cerrada_en is not null
          union all
          select x.efectivo_cobrado, x.tarjeta_cobrada, x.bizum_cobrado, x.cheque_cobrado,
                 x.tickets
            from estook.turno_de_caja x
           where x.local_id = ${localId}::uuid and x.fecha_operativa = ${fecha}::date
             and x.cerrada_en is not null
             and not exists (select 1 from estook.dia_de_la_caja y where y.turno_id = x.id)
        ) t
    `,
  );
  const suma = sumas[0] ?? { efectivo: 0, tarjeta: 0, otros: 0, tickets: 0 };
  // Lo devuelto, de la forma con que se pagó (0213): las tres suman el total.
  // Y lo anulado con su caja ya cerrada (0214): lo de antes ya no está en su Z.
  const anulado = (await loAnuladoTrasCerrar(contexto, localId, fecha, fecha)).get(fecha);
  const devuelto = sumarPorForma([
    (await loDevueltoDeCadaDia(contexto, localId, fecha, fecha)).get(fecha) ?? NADA_DEVUELTO,
    anulado?.pagos ?? NADA_DEVUELTO,
  ]);
  const s = {
    ...suma,
    tickets: Math.max(0, suma.tickets - (anulado?.tickets ?? 0)),
    efectivo: Math.max(0, suma.efectivo - devuelto.efectivo),
    tarjeta: Math.max(0, suma.tarjeta - devuelto.tarjeta),
    otros: Math.max(0, suma.otros - devuelto.bizum - devuelto.cheque),
  };
  const total = Math.max(0, suma.efectivo + suma.tarjeta + suma.otros - totalDe(devuelto));
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string; corregido: boolean }[]>`
      insert into estook.cierre_de_caja (
        local_id, fecha_operativa, total_centimos, efectivo_centimos, tarjeta_centimos,
        otros_centimos, tickets, origen, cerrado_por
      )
      values (${localId}::uuid, ${fecha}::date, ${total}, ${s.efectivo}, ${s.tarjeta}, ${s.otros},
              ${s.tickets}, 'tpv', ${contexto.personaId}::uuid)
      on conflict (local_id, fecha_operativa) do update
        set total_centimos = excluded.total_centimos,
            efectivo_centimos = excluded.efectivo_centimos,
            tarjeta_centimos = excluded.tarjeta_centimos,
            otros_centimos = excluded.otros_centimos,
            tickets = excluded.tickets,
            origen = 'tpv',
            cerrado_por = excluded.cerrado_por,
            estado = 'cerrada',
            cerrado_en = now(),
            actualizado_en = now()
      returning id::text as id, (xmax <> 0) as corregido
    `,
  );
  const cierre = filas[0];
  if (cierre === undefined) return;
  // La misma cascada que el cierre a mano: las ventas del día, el ticket medio y lo que escucha.
  await publicar(contexto.sql, {
    tipo: 'caja.cerrada',
    organizacionId: laOrganizacionDeLaSesion(contexto),
    localId,
    datos: {
      cierreId: cierre.id,
      fecha,
      totalCentimos: total,
      lineas: 0,
      origen: 'tpv',
      seHaCorregido: cierre.corregido,
    },
    correlacionId: contexto.correlacionId,
  });
}

/**
 * **Lo devuelto con el día ya cerrado** (0212). El cierre se escribe al cerrar la última caja; si después
 * se devuelve un ticket esa misma jornada (desde Estook, o con la caja ya contada), el total del día se
 * quedaba sin restarlo para siempre: Negocio decía una cifra, y Tickets y Cierres de caja otra. Se vuelve
 * a escribir con lo mismo y lo devuelto, y queda dicho por qué. **Solo el que escribió la caja**: uno
 * hecho a mano es de quien lo hizo.
 */
export async function corregirElCierreDeHoy(contexto: Contexto, localId: string): Promise<void> {
  const fecha = await laJornadaDeHoy(contexto, localId);
  await corregirElCierreDe(contexto, localId, fecha, 'Se devolvió un ticket después de cerrar');
}

/** El cierre de un día que escribió la caja, otra vez, con lo que ha cambiado después (0212, 0214). */
export async function corregirElCierreDe(
  contexto: Contexto,
  localId: string,
  fecha: string,
  porQue: string,
): Promise<void> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ si: boolean }[]>`
      select exists (
        select 1 from estook.cierre_de_caja
         where local_id = ${localId}::uuid and fecha_operativa = ${fecha}::date
           and origen = 'tpv' and estado = 'cerrada'
      ) as si
    `,
  );
  if (filas[0]?.si !== true) return;
  await cerrarElDia(contexto, localId, fecha, porQue);
}

// ═══ El motivo de la diferencia ═════════════════════════════════════════════════════

export const explicarLaDiferencia = comando<
  { turno_id: string; motivo: MotivoDeLaDiferencia },
  { readonly motivo: MotivoDeLaDiferencia }
>({
  nombre: 'explicar_la_diferencia',
  entrada: z.object({ turno_id: id, motivo: z.enum(MOTIVOS_DE_LA_DIFERENCIA) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const filas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<
        { cerrada_por: string | null; diferencia: number | null; motivo: string | null }[]
      >`
        select cerrada_por::text as cerrada_por, diferencia, motivo_de_la_diferencia as motivo
          from estook.turno_de_caja where id = ${entrada.turno_id}::uuid and local_id = ${localId}::uuid
      `,
    );
    const turno = filas[0];
    if (turno?.cerrada_por == null) throw new FalloDeAplicacion('no_existe');
    if (turno.diferencia === 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Esta caja cuadra: no hay nada que explicar.',
      });
    }
    if (turno.motivo !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'El motivo ya está puesto.' });
    }
    // Lo pone quien la cerró, o quien lleva la caja.
    if (turno.cerrada_por !== contexto.personaId && !(await puedeLlevarLaCaja(contexto, localId))) {
      throw new FalloDeAplicacion('sin_permiso');
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.turno_de_caja set motivo_de_la_diferencia = ${entrada.motivo}
         where id = ${entrada.turno_id}::uuid
      `,
    );
    await apuntar(contexto, 'explicar_la_diferencia', 'turno_de_caja', entrada.turno_id, localId, {
      motivo: entrada.motivo,
    });
    return { motivo: entrada.motivo };
  },
});

// ═══ Entregar la caja a otro, sin cerrarla (E7, 0152) ═══════════════════════════════

export const entradaEntregarLaCaja = z
  .object({
    /** La caja que se entrega: la abierta de este cajón. */
    turno_id: id,
    /** La que nace para quien la recibe. Nace en el aparato: repetir no entrega dos veces. */
    nuevo_turno_id: id,
    contado: loContado.optional(),
    contado_total: elTotalEscrito.optional(),
    /** El PIN de quien la recibe: es quien se queda con ella, y tiene que poder llevarla. */
    pin: z.string().max(12),
  })
  .strict();
export type EntradaEntregarLaCaja = z.infer<typeof entradaEntregarLaCaja>;

export interface LaCajaEntregada {
  readonly turnoId: string;
  readonly nuevoTurnoId: string;
  readonly deberiaHaber: number;
  readonly contado: number;
  readonly diferencia: number;
  /** Quien la recibe: «Ana». */
  readonly recibe: string;
  readonly yaEstaba: boolean;
}

/**
 * **Entregar la caja** (E7, 0152; maqueta corregida del 23-nov): el cambio de turno sin cerrar. Quien la
 * deja cuenta **a ciegas** (billete a billete o escribiendo el total); quien la recibe teclea su PIN; la
 * caja de quien la deja se cierra con su arqueo **y el día no se cierra**; la de quien la recibe nace con
 * lo contado como fondo. La diferencia se ve después, como al cerrar, y si pasa de la cifra del local,
 * avisa al gerente. **Sin datáfono**: la tarjeta no se cuenta (Richi, 11-nov).
 */
export const entregarLaCaja = comando<EntradaEntregarLaCaja, LaCajaEntregada>({
  nombre: 'entregar_la_caja',
  entrada: entradaEntregarLaCaja,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const personaId = contexto.personaId;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    const cajon = await elCajonOFallo(contexto);

    // La misma entrega otra vez (la respuesta se perdió): lo de entonces.
    const antes = await enNombreDelSistema(
      contexto,
      () => contexto.sql<
        { deberia_haber: number; contado_total: number; diferencia: number; recibe: string }[]
      >`
        select a.deberia_haber, a.contado_total, a.diferencia, p.nombre as recibe
          from estook.turno_de_caja n
          join estook.turno_de_caja a on a.id = n.recibida_de
          join estook.persona p on p.id = n.abierta_por
         where n.id = ${entrada.nuevo_turno_id}::uuid and a.id = ${entrada.turno_id}::uuid
           and n.local_id = ${localId}::uuid
      `,
    );
    const yaEntregada = antes[0];
    if (yaEntregada !== undefined) {
      return {
        turnoId: entrada.turno_id,
        nuevoTurnoId: entrada.nuevo_turno_id,
        deberiaHaber: yaEntregada.deberia_haber,
        contado: yaEntregada.contado_total,
        diferencia: yaEntregada.diferencia,
        recibe: nombreCorto(yaEntregada.recibe),
        yaEstaba: true,
      };
    }

    const caja = await laCajaAbiertaDe(contexto, cajon.id);
    if (caja === null || caja.id !== entrada.turno_id) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa caja no está abierta en este cajón.',
      });
    }
    if (caja.fecha < (await laJornadaDeHoy(contexto, localId))) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'La caja de ayer no se entrega: se cierra, contando el cajón.',
      });
    }
    const ajustes = await losAjustesDeLaCaja(contexto, localId);
    const conto = loQueSeConto(ajustes, entrada.contado, entrada.contado_total);
    if (conto === null) throw new FalloDeAplicacion('faltan_datos', { porque: 'Cuenta el cajón.' });

    // **Quien la recibe**: su PIN, y que pueda llevar la caja (o cualquiera, con «También camareros»).
    const recibe = await quienEsElPin(
      contexto,
      entrada.pin,
      ajustes.cajaLaAbren === 'todos'
        ? ['accion.llevar_la_caja', 'accion.tomar_nota']
        : ['accion.llevar_la_caja'],
    );
    if (recibe.personaId === personaId) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'La caja ya la llevas tú: que teclee su PIN quien la recibe.',
      });
    }

    const lleva = await loQueLlevaLaCaja(contexto, caja.id);
    const deberia = loQueDeberiaHaberEn(caja.fondo, lleva);
    const diferencia = conto.total - deberia;
    await apuntarLoDevueltoConTarjeta(contexto, caja.id, lleva.tarjetaDevuelta);
    await apuntarLoDeLaWeb(contexto, caja.id, lleva.enLaWeb);
    const ahora = contexto.ahora.toISOString();
    const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
    const recuento = conto.recuento === null ? null : JSON.stringify(conto.recuento);

    // Lo hace el sistema con los dos nombres: quien la deja y quien la recibe, que es quien la abre.
    await enNombreDelSistema(contexto, async () => {
      await contexto.sql`
        update estook.turno_de_caja
           set cerrada_en = ${ahora}::timestamptz,
               cerrada_por = ${personaId}::uuid,
               cerrada_desde = ${terminalId}::uuid,
               contado = ${recuento}::text::jsonb,
               contado_total = ${conto.total},
               para_manana = ${conto.total},
               efectivo_cobrado = ${lleva.efectivo},
               tarjeta_cobrada = ${lleva.tarjeta},
               bizum_cobrado = ${lleva.bizum},
               cheque_cobrado = ${lleva.cheque},
               metido = ${lleva.metido},
               sacado = ${lleva.sacado},
               devuelto = ${lleva.devuelto},
               propinas = ${lleva.propinas},
               propinas_al_bote = ${lleva.propinasAlBote},
               tickets = ${lleva.tickets},
               cajon_sin_venta = ${lleva.cajonSinVenta},
               deberia_haber = ${deberia},
               diferencia = ${diferencia},
               entregada_a = ${recibe.personaId}::uuid
         where id = ${caja.id}::uuid and cerrada_en is null
      `;
      await contexto.sql`
        insert into estook.turno_de_caja
          (id, local_id, cajon_id, fecha_operativa, abierta_en, abierta_por, abierta_desde, fondo,
           contado_al_abrir, lo_de_la_ultima_vez, recibida_de)
        values (${entrada.nuevo_turno_id}::uuid, ${localId}::uuid, ${cajon.id}::uuid,
                ${caja.fecha}::date, ${ahora}::timestamptz, ${recibe.personaId}::uuid,
                ${terminalId}::uuid, ${conto.total}, ${recuento ?? '{}'}::text::jsonb, ${conto.total},
                ${caja.id}::uuid)
      `;
    });
    // Lo suyo de cada día, como al cerrarla (0170). Se entrega en el día: es uno.
    await apuntarLosDiasDeLaCaja(
      contexto,
      localId,
      caja.id,
      await losDiasDeLaCaja(contexto, localId, caja.id, caja.fecha),
    );

    await apuntar(contexto, 'entregar_la_caja', 'turno_de_caja', caja.id, localId, {
      cajon: cajon.nombre,
      a: recibe.personaId,
      nueva: entrada.nuevo_turno_id,
      contado: conto.total,
      escrito: conto.recuento === null,
      deberia_haber: deberia,
      diferencia,
    });
    if (avisaDelDescuadre(diferencia, ajustes.avisarDesde)) {
      await avisarDelDescuadre(contexto, {
        localId,
        turnoId: caja.id,
        cajon: cajon.nombre,
        fecha: caja.fecha,
        diferencia,
        detalle: await (async () => {
          const { quien, hora } = await quienYAQueHora(contexto, localId, personaId);
          return `${quien} la entregó a ${nombreCorto(recibe.nombre)} a las ${hora}.`;
        })(),
      });
    }
    await tocarElServicio(contexto, localId);
    return {
      turnoId: caja.id,
      nuevoTurnoId: entrada.nuevo_turno_id,
      deberiaHaber: deberia,
      contado: conto.total,
      diferencia,
      recibe: nombreCorto(recibe.nombre),
      yaEstaba: false,
    };
  },
});

// ═══ El X y el Z en papel ═══════════════════════════════════════════════════════════

export const imprimirComoVa = comando<Record<string, never>, { readonly impreso: boolean }>({
  nombre: 'imprimir_como_va',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    if (!(await puedeLlevarLaCaja(contexto, localId))) throw new FalloDeAplicacion('sin_permiso');
    const cajon = await elCajonOFallo(contexto);
    const caja = await laCajaAbiertaDe(contexto, cajon.id);
    if (caja === null)
      throw new FalloDeAplicacion('faltan_datos', { porque: 'La caja no está abierta.' });
    const local = await loDelLocalParaImprimir(contexto, localId);
    if (local === null) throw new FalloDeAplicacion('local_ajeno');
    const lleva = await loQueLlevaLaCaja(contexto, caja.id);
    const recibida = await deQuienSeRecibio(contexto, caja.id);
    const papel = laCajaEnPapel({
      local: local.nombre,
      caja: cajon.nombre,
      que: 'X',
      cuando: cuandoEnElLocal(contexto.ahora, local.zonaHoraria),
      abrio: quienYCuando(caja.abiertaPorNombre, caja.abiertaEn, local.zonaHoraria),
      cerro: null,
      fondo: caja.fondo,
      efectivo: lleva.efectivo,
      tarjeta: lleva.tarjeta,
      tarjetaDevuelta: lleva.tarjetaDevuelta,
      enLaWeb: lleva.enLaWeb,
      bizum: lleva.bizum,
      cheque: lleva.cheque,
      movimientos: losMovimientosParaElPapel(lleva.movimientos),
      deberiaHaber: loQueDeberiaHaberEn(caja.fondo, lleva),
      contado: null,
      diferencia: null,
      datafono: null,
      paraManana: null,
      tickets: lleva.tickets,
      cajonSinVenta: lleva.cajonSinVenta,
      copia: false,
      propinas: lleva.propinas,
      propinasAlBote: lleva.propinasAlBote,
      entrega: recibida === null ? null : `Recibida de ${recibida}`,
      ...(lleva.descuentos === undefined ? {} : { descuentos: lleva.descuentos }),
    });
    return { impreso: await imprimirLaCaja(contexto, localId, papel) };
  },
});

/** De quién se recibió una caja (E7): «Marcos», o nulo si se abrió contando. */
async function deQuienSeRecibio(contexto: Contexto, turnoId: string): Promise<string | null> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ nombre: string }[]>`
      select p.nombre from estook.turno_de_caja n
        join estook.turno_de_caja a on a.id = n.recibida_de
        join estook.persona p on p.id = a.cerrada_por
       where n.id = ${turnoId}::uuid
    `,
  );
  return filas[0] === undefined ? null : nombreCorto(filas[0].nombre);
}

export const imprimirElZ = comando<{ turno_id: string }, { readonly impreso: boolean }>({
  nombre: 'imprimir_el_z',
  entrada: z.object({ turno_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const filas = await enNombreDelSistema(
      contexto,
      () => contexto.sql<
        {
          cajon: string;
          abrio: string;
          abierta_en: string;
          cerro: string;
          cerrada_en: string;
          cerrada_por: string;
          fondo: number;
          efectivo_cobrado: number;
          tarjeta_cobrada: number;
          tarjeta_devuelta: number;
          en_la_web: number;
          bizum_cobrado: number;
          cheque_cobrado: number;
          deberia_haber: number;
          contado_total: number;
          diferencia: number;
          datafono: number | null;
          para_manana: number;
          tickets: number;
          cajon_sin_venta: number;
          propinas: number | null;
          propinas_al_bote: number | null;
          entregada_a: string | null;
          impreso_antes: boolean;
        }[]
      >`
        select c.nombre as cajon, pa.nombre as abrio,
               to_char(t.abierta_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as abierta_en,
               pc.nombre as cerro,
               to_char(t.cerrada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cerrada_en,
               t.cerrada_por::text as cerrada_por,
               t.fondo, t.efectivo_cobrado, t.tarjeta_cobrada, t.bizum_cobrado, t.cheque_cobrado,
               coalesce((to_jsonb(t) ->> 'tarjeta_devuelta')::integer, 0) as tarjeta_devuelta,
               coalesce((to_jsonb(t) ->> 'tarjeta_en_la_web')::integer, 0) as en_la_web,
               t.deberia_haber, t.contado_total, t.diferencia, t.datafono, t.para_manana, t.tickets,
               t.cajon_sin_venta, t.propinas, t.propinas_al_bote, pe.nombre as entregada_a,
               exists (select 1 from estook.auditoria a
                        where a.entidad = 'turno_de_caja' and a.entidad_id = t.id::text
                          and a.accion = 'imprimir_el_z') as impreso_antes
          from estook.turno_de_caja t
          join estook.cajon c on c.id = t.cajon_id
          join estook.persona pa on pa.id = t.abierta_por
          join estook.persona pc on pc.id = t.cerrada_por
          left join estook.persona pe on pe.id = t.entregada_a
         where t.id = ${entrada.turno_id}::uuid and t.local_id = ${localId}::uuid
           and t.cerrada_en is not null
      `,
    );
    const z = filas[0];
    if (z === undefined)
      throw new FalloDeAplicacion('no_existe', { porque: 'Esa caja no está cerrada.' });
    if (z.cerrada_por !== contexto.personaId && !(await puedeLlevarLaCaja(contexto, localId))) {
      throw new FalloDeAplicacion('sin_permiso');
    }
    const local = await loDelLocalParaImprimir(contexto, localId);
    if (local === null) throw new FalloDeAplicacion('local_ajeno');
    const [lleva, recibida] = await Promise.all([
      loQueLlevaLaCaja(contexto, entrada.turno_id),
      deQuienSeRecibio(contexto, entrada.turno_id),
    ]);
    const papel = laCajaEnPapel({
      local: local.nombre,
      caja: z.cajon,
      que: 'Z',
      cuando: cuandoEnElLocal(new Date(z.cerrada_en), local.zonaHoraria),
      abrio: quienYCuando(z.abrio, z.abierta_en, local.zonaHoraria),
      cerro: quienYCuando(z.cerro, z.cerrada_en, local.zonaHoraria),
      fondo: z.fondo,
      efectivo: z.efectivo_cobrado,
      tarjeta: z.tarjeta_cobrada,
      tarjetaDevuelta: z.tarjeta_devuelta,
      enLaWeb: z.en_la_web,
      bizum: z.bizum_cobrado,
      cheque: z.cheque_cobrado,
      movimientos: losMovimientosParaElPapel(lleva.movimientos),
      deberiaHaber: z.deberia_haber,
      contado: z.contado_total,
      diferencia: z.diferencia,
      datafono: z.datafono,
      paraManana: z.para_manana,
      tickets: z.tickets,
      cajonSinVenta: z.cajon_sin_venta,
      copia: z.impreso_antes,
      propinas: z.propinas ?? lleva.propinas,
      propinasAlBote: z.propinas_al_bote ?? lleva.propinasAlBote,
      ...(lleva.descuentos === undefined ? {} : { descuentos: lleva.descuentos }),
      entrega:
        z.entregada_a !== null
          ? `Entregada a ${nombreCorto(z.entregada_a)}`
          : recibida === null
            ? null
            : `Recibida de ${recibida}`,
    });
    const impreso = await imprimirLaCaja(contexto, localId, papel);
    if (impreso)
      await apuntar(contexto, 'imprimir_el_z', 'turno_de_caja', entrada.turno_id, localId, {});
    return { impreso };
  },
});

// ═══ Ajustes del TPV › La caja ══════════════════════════════════════════════════════

export const entradaAjustesDeLaCaja = z
  .object({
    caja_la_abren: z.enum(['encargados', 'todos']),
    recuento_al_abrir: z.boolean(),
    contar_a_ciegas: z.boolean(),
    fondo_de_siempre: z.number().int().min(0).max(10000000).nullable(),
    con_bizum: z.boolean(),
    con_cheque: z.boolean(),
    // R3 · 2 · 1 (0152). Sin ellos (un TPV de antes), se quedan como estaban.
    contar_escribiendo: z.boolean().optional(),
    // 0140: si las propinas se quedan en el cajón. Sin él, se queda como estaba.
    propinas_en_el_cajon: z.boolean().optional(),
    // 0167: cómo sale la casilla «Liberar mesa después del cobro». Sin él, se queda como estaba.
    liberar_al_cobrar: z.boolean().optional(),
    // 0173: los descuentos al cobrar. Sin él (un TPV de antes), se quedan como estaban.
    con_descuentos: z.boolean().optional(),
    // Los de la 0124, que la 0140 quitó: un TPV con la página de antes en la caché aún los manda. Se
    // aceptan y no hacen nada, para que no falle al guardar lo demás.
    propina_al_cobrar: z.boolean().optional(),
    repartir_propinas: z.boolean().optional(),
    retirar_desde: z.number().int().min(5000).max(10000000).optional(),
    avisar_desde: z.number().int().min(100).max(1000000).optional(),
  })
  .strict();
export type EntradaAjustesDeLaCaja = z.infer<typeof entradaAjustesDeLaCaja>;

export const guardarAjustesDeLaCaja = comando<EntradaAjustesDeLaCaja, EntradaAjustesDeLaCaja>({
  nombre: 'guardar_ajustes_de_la_caja',
  entrada: entradaAjustesDeLaCaja,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    await contexto.sql`
      insert into estook.ajustes_del_tpv
        (local_id, caja_la_abren, recuento_al_abrir, contar_a_ciegas, fondo_de_siempre, con_bizum,
         con_cheque, contar_escribiendo, propinas_en_el_cajon, retirar_desde,
         avisar_desde, liberar_al_cobrar, con_descuentos, cambiado_por, cambiado_en)
      values (${localId}::uuid, ${entrada.caja_la_abren}, ${entrada.recuento_al_abrir},
              ${entrada.contar_a_ciegas}, ${entrada.fondo_de_siempre}, ${entrada.con_bizum},
              ${entrada.con_cheque}, coalesce(${entrada.contar_escribiendo ?? null}::boolean, false),
              coalesce(${entrada.propinas_en_el_cajon ?? null}::boolean, false),
              coalesce(${entrada.retirar_desde ?? null}::integer, 80000),
              coalesce(${entrada.avisar_desde ?? null}::integer, 1000),
              coalesce(${entrada.liberar_al_cobrar ?? null}::boolean, false),
              coalesce(${entrada.con_descuentos ?? null}::boolean, false),
              ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      on conflict (local_id) do update
        set caja_la_abren = excluded.caja_la_abren,
            recuento_al_abrir = excluded.recuento_al_abrir,
            contar_a_ciegas = excluded.contar_a_ciegas,
            fondo_de_siempre = excluded.fondo_de_siempre,
            con_bizum = excluded.con_bizum,
            con_cheque = excluded.con_cheque,
            contar_escribiendo = coalesce(${entrada.contar_escribiendo ?? null}::boolean,
                                          ajustes_del_tpv.contar_escribiendo),
            propinas_en_el_cajon = coalesce(${entrada.propinas_en_el_cajon ?? null}::boolean,
                                            ajustes_del_tpv.propinas_en_el_cajon),
            retirar_desde = coalesce(${entrada.retirar_desde ?? null}::integer,
                                     ajustes_del_tpv.retirar_desde),
            avisar_desde = coalesce(${entrada.avisar_desde ?? null}::integer,
                                    ajustes_del_tpv.avisar_desde),
            liberar_al_cobrar = coalesce(${entrada.liberar_al_cobrar ?? null}::boolean,
                                         ajustes_del_tpv.liberar_al_cobrar),
            con_descuentos = coalesce(${entrada.con_descuentos ?? null}::boolean,
                                      ajustes_del_tpv.con_descuentos),
            cambiado_por = excluded.cambiado_por,
            cambiado_en = excluded.cambiado_en
    `;
    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar', 'ajustes_del_tpv', ${localId},
        ${localId}::uuid, null, ${JSON.stringify(entrada)}::text::jsonb, null
      )
    `;
    await tocarElServicio(contexto, localId);
    return entrada;
  },
});
