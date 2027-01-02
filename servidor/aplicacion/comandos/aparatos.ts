import { z } from 'zod';
import {
  BLOQUEO_DE_FABRICA,
  CAMINOS_AL_CENTRO,
  CODIGO_PARA_VINCULAR,
  FUNCIONES_QUE_SE_ELIGEN,
  LIMITES_DEL_BLOQUEO,
  dondeCae,
  esCodigoConForma,
  cuantoPideLaSala,
  esDeEstookTpv,
  esDireccionDelLocal,
  hablaConLaCaja,
  horaDeCorte,
  inicialesDe,
  jornadaDe,
  laClaveConLaCaja,
  laHoraDeLoHecho,
  puedeSerDeAlguien,
  SISTEMAS_DEL_APARATO,
  type AjustesDelBloqueo,
  type CaminoAlCentro,
  type FuncionDelAparato,
  type LosPinDelCentro,
  type SistemaDelAparato,
} from '@estook/dominio';
import { esPermiso } from '@estook/permisos';
import type { PermisosResueltos } from '@estook/permisos';
import { huellaDeToken, pinNuevo, tokenNuevo } from '../../dominio/secretos.ts';
import {
  comando,
  consulta,
  FalloDeAplicacion,
  falloQueSeGuarda,
  type Contexto,
} from '../contrato.ts';
import { deUnoEnUno } from '../los-intentos.ts';
import { losQueTraeElReparto } from '../el-reparto.ts';
import { cerrarLosQueTocan, subeLoDelCerrado } from '../cerrar-un-local.ts';
import { enNombreDelSistema, queLleveEstookTpv, seHizoAntesDe } from '../pago.ts';
import { leerPermisos } from '../consultas/quien-soy.ts';
import { lasCuentasAbiertasEnElPlano } from '../consultas/sala.ts';
import { enUnPuntoDeGuardado } from '../punto-de-guardado.ts';
import { hoyEnElLocal, laZonaHoraria, losAjustesDeReservas } from '../reservas.ts';
import { comoLista } from '../listas.ts';
import { ponerPinNuevo } from '../pines.ts';
import { cerrarLaSesion } from './salir.ts';
import {
  comoEsta,
  elPinCifrado,
  ficharEnElAparato,
  laClavePublicaDe,
  loQueSeFichoSinConexion,
  quienEsElPin,
  type ElAparato,
  type FichajeSinConexion,
  type QuienFichaAqui,
} from './aparato-para-fichar.ts';
import { pasarAOtroCamarero } from './sala.ts';
import { elTituloDeLaCuenta } from '../sala.ts';

/**
 * Los aparatos de Estook TPV y quién los usa (T1 · La puerta, decisión 0107; Anexo
 * 11.3, 11.4 y 11.13).
 *
 * ── Vincular ─────────────────────────────────────────────────────────────────
 *
 *   donde_puedo_vincular        con el correo, en el primer aparato: dónde y con qué
 *   vincular_el_primer_aparato  el primero, con el correo. **Cierra esa sesión**: el
 *                               aparato se queda con su propia llave, no con la persona
 *   sacar_codigo_para_vincular  los demás, desde un aparato ya vinculado: la función y el
 *                               nombre primero, y sale el código de 6 cifras (10 minutos)
 *   vincular_con_codigo         en el aparato nuevo, sin nadie dentro todavía
 *   sacar_codigo_para_pasar_a_la_app   «Pasar a la app» (T5 · 1, 0119): la misma caja, a la
 *                               caja para Windows; al usarlo, cambia de llave y la de antes
 *                               deja de valer
 *   sacar_codigo_para_volver_a_vincular   «Volver a vincular» (28-oct): lo mismo para
 *                               cualquier aparato del local (el móvil que borró la app). Y
 *                               con el correo, `vuelve_terminal_id` en el primero
 *
 * **Volver a vincular no crea otro aparato** (Richi, 28-oct: «me dice Caja 2 y se duplica»):
 * es el mismo —su nombre, su función, su cajón, sus impresoras, su historia— con **otra
 * llave**, y la de antes deja de valer en su petición siguiente. Un aparato no se reconoce
 * por nada suyo (Arquitectura, capítulo 6: nada de huellas del hardware, y borrar la app
 * borra la llave): lo reconoce **quien puede vincular**, eligiéndolo en la lista.
 *   latir_el_aparato            cada minuto: «en línea», su versión, y lo que enseña su
 *                               pantalla del PIN (fichados, el bloqueo)
 *   los_aparatos · cambiar_aparato · desvincular_aparato   Ajustes del TPV › Aparatos
 *   permitir_la_caja_de_centro · quitar_la_caja_de_centro  cuál guarda los PIN (0211)
 *
 * ── Quién lo usa ─────────────────────────────────────────────────────────────
 *
 *   entrar_con_pin   solo el PIN, sin elegir la cara antes: abre **el turno del operador**
 *   yo_en_el_tpv     quién está, su fichaje, sus permisos y sus mesas abiertas
 *   fichar_en_el_tpv la entrada, la pausa y la salida, con el mismo PIN (0057)
 *   bloquear         y el siguiente entra con el suyo
 *   guardar_pin_y_bloqueo   Ajustes del TPV › PIN y bloqueo
 *
 * El token de Estook TPV es `tpv.<turno>.<llave>` (`tokenDelAparato`), y la API mira los
 * dos en cada petición (`quien-llama.ts`). Lo que no declara `enElTpv` no pasa desde un
 * aparato: un aparato vinculado no es una puerta a la gestión.
 */

const llave = z.string().trim().min(20).max(200);
const id = z.guid();
const version = z.string().trim().max(40).optional();

/** Las que se eligen hoy (`FUNCIONES_QUE_SE_ELIGEN`): la cocina desde T4 · 1; la barra, con T4 · 2. */
const funcion = z.enum(FUNCIONES_QUE_SE_ELIGEN);

// ═══ El aparato por dentro ════════════════════════════════════════════════════

interface FilaDelAparato {
  terminal_id: string;
  local_id: string;
  organizacion_id: string;
  nombre: string;
  funcion: FuncionDelAparato;
  persona_id: string | null;
  nombre_del_dueno: string | null;
  cajon_id: string | null;
  nombre_del_cajon: string | null;
  sal_del_pin: string;
  parado: boolean;
  nombre_del_local: string;
  pausas_en_uso: boolean;
  tema_al_segundo: string | null;
  /** De la 0199: la base de antes no los trae. */
  local_cerrado?: boolean;
  local_sirve_hasta?: Date | string | null;
}

export interface AparatoDelTpv extends ElAparato {
  readonly funcion: FuncionDelAparato;
  readonly duenoId: string | null;
  readonly nombreDelDueno: string | null;
  readonly nombreDelCajon: string | null;
  readonly cajonId: string | null;
  readonly temaAlSegundo: string | null;
}

function comoAparato(fila: FilaDelAparato): AparatoDelTpv {
  return {
    terminalId: fila.terminal_id,
    localId: fila.local_id,
    organizacionId: fila.organizacion_id,
    nombre: fila.nombre,
    salDelPin: fila.sal_del_pin,
    nombreDelLocal: fila.nombre_del_local,
    pausasEnUso: fila.pausas_en_uso,
    funcion: fila.funcion,
    duenoId: fila.persona_id,
    nombreDelDueno: fila.nombre_del_dueno,
    nombreDelCajon: fila.nombre_del_cajon,
    cajonId: fila.cajon_id,
    temaAlSegundo: fila.tema_al_segundo,
  };
}

/** El aparato de una llave, vivo. Si no, «ya no está vinculado». */
export async function elAparatoDeLaLlave(
  contexto: Contexto,
  laLlave: string,
  /** Firmar lo que falta (0158) se puede con el local ya cerrado: un ticket sin firma no vale. */
  paraFirmar = false,
  /** La tablet del APPCC solo abre el APPCC (0238): su llave no vale para nada más. */
  paraElAppcc = false,
): Promise<AparatoDelTpv> {
  const filas = await contexto.sql<FilaDelAparato[]>`
    select * from estook.aparato_por_llave(${await huellaDeToken(laLlave)})
  `;
  const fila = filas[0];
  if (fila === undefined) throw new FalloDeAplicacion('aparato_retirado');
  if (fila.funcion === 'appcc' && !paraElAppcc) throw new FalloDeAplicacion('sin_permiso');
  if (fila.parado) throw new FalloDeAplicacion('aparato_parado');
  if (fila.local_cerrado === true) {
    if (paraFirmar) await subeLoDelCerrado(contexto, fila.local_id);
    else await soloLoDeAntesDelCierre(contexto, fila);
  }
  await queLleveEstookTpv(
    contexto,
    { organizacionId: fila.organizacion_id, localId: fila.local_id },
    fila.funcion,
  );
  return comoAparato(fila);
}

/**
 * Un local cerrado no desvincula sus aparatos (0234): dicen que está cerrado y, si se vuelve a abrir, siguen
 * como estaban. Lo que hicieron antes sin internet sí sube.
 */
async function soloLoDeAntesDelCierre(contexto: Contexto, fila: FilaDelAparato): Promise<void> {
  const hasta = fila.local_sirve_hasta ?? null;
  if ((contexto.hechoHaceMs ?? null) === null || hasta === null) {
    throw new FalloDeAplicacion('local_cerrado');
  }
  if (!seHizoAntesDe(contexto, new Date(hasta))) throw new FalloDeAplicacion('local_cerrado');
  await subeLoDelCerrado(contexto, fila.local_id);
}

/** El aparato desde el que opera quien tecleó su PIN (la sesión de Estook TPV). */
async function elAparatoDeLaSesion(contexto: Contexto): Promise<AparatoDelTpv> {
  const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
  if (terminalId === null) throw new FalloDeAplicacion('sin_permiso');
  const filas = await enNombreDelSistema(
    contexto,
    () =>
      contexto.sql<FilaDelAparato[]>`
      select t.id as terminal_id, t.local_id, l.organizacion_id, t.nombre, t.funcion,
             t.persona_id, d.nombre as nombre_del_dueno, t.cajon_id, c.nombre as nombre_del_cajon,
             l.sal_del_pin, coalesce(t.parado_hasta > now(), false) as parado,
             l.nombre as nombre_del_local, l.pausas_en_uso,
             t.tema_al_segundo
        from estook.terminal t
        join estook.local l on l.id = t.local_id
        left join estook.persona d on d.id = t.persona_id
        left join estook.cajon c on c.id = t.cajon_id
       where t.id = ${terminalId}::uuid and t.retirado_en is null
    `,
  );
  const fila = filas[0];
  if (fila === undefined) throw new FalloDeAplicacion('aparato_retirado');
  return comoAparato(fila);
}

/**
 * **Los Ajustes del TPV son de la caja** (0115; Richi, 25-oct: los comanderos «solo pedir»).
 * Antes también de la tablet de la sala; ahora un comandero, de todos o de alguien, solo
 * pide y cobra.
 */
export function soloEnLaCaja(contexto: Contexto): void {
  const aparato = contexto.sesion?.aparato ?? null;
  if (aparato !== null && aparato.funcion !== 'caja') {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Los ajustes del TPV se tocan en la caja.',
    });
  }
}

/** Los minutos del bloqueo de un local (los de fábrica si nadie los ha tocado). */
async function losAjustesDelBloqueo(
  contexto: Contexto,
  localId: string,
): Promise<AjustesDelBloqueo> {
  const filas = await enNombreDelSistema(
    contexto,
    () =>
      contexto.sql<
        {
          bloqueo_minutos: number;
          bloqueo_al_cobrar: boolean;
          bloqueo_personal_minutos: number;
          solo_entra_quien_ficha: boolean;
        }[]
      >`
      select bloqueo_minutos, bloqueo_al_cobrar, bloqueo_personal_minutos, solo_entra_quien_ficha
        from estook.ajustes_del_tpv where local_id = ${localId}::uuid
    `,
  );
  const fila = filas[0];
  if (fila === undefined) return BLOQUEO_DE_FABRICA;
  return {
    minutos: fila.bloqueo_minutos,
    alCobrar: fila.bloqueo_al_cobrar,
    personalMinutos: fila.bloqueo_personal_minutos,
    soloEntraQuienFicha: fila.solo_entra_quien_ficha,
  };
}

export type ComoSaleLaCocina = 'preguntar' | 'pases' | 'junto';

/** **Cómo sale la cocina al abrir una mesa** (la Ampliación, 0153); sin fila, preguntar. */
export async function comoSaleLaCocina(
  contexto: Contexto,
  localId: string,
): Promise<ComoSaleLaCocina> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ como_sale_la_cocina: ComoSaleLaCocina }[]>`
      select como_sale_la_cocina from estook.ajustes_del_tpv where local_id = ${localId}::uuid
    `,
  );
  return filas[0]?.como_sale_la_cocina ?? 'preguntar';
}

/** Lo que enseña el aparato antes de que nadie entre, y lo que necesita para trabajar. */
export interface ElAparatoPorDentro {
  readonly terminalId: string;
  readonly nombre: string;
  readonly funcion: FuncionDelAparato;
  readonly esPersonal: boolean;
  readonly dueno: { readonly id: string; readonly nombre: string } | null;
  readonly cajon: string | null;
  readonly local: { readonly id: string; readonly nombre: string };
  readonly bloqueo: AjustesDelBloqueo;
  /** Al abrir una mesa (0153): preguntar, o siempre por pases, o siempre todo junto. */
  readonly comoSaleLaCocina: ComoSaleLaCocina;
  /** «Fichados ahora: Sara · Rosa», en la pantalla del PIN. */
  readonly fichados: readonly {
    readonly nombre: string;
    readonly iniciales: string;
    readonly desde: string;
  }[];
  /** El toque «algo ha cambiado en la sala» le llega al aparato, no a quien lo usa. */
  readonly temaAlSegundo: string | null;
  /** Sin mesas dibujadas, tras el bloqueo se cae en el inicio. */
  readonly hayMesas: boolean;
  /**
   * **Para entrar sin internet** (T5 · 2 · 1): con ella cifra el aparato el PIN que se teclea
   * sin conexión, y Estook lo comprueba al volver (0070). Solo la caja y el comandero.
   */
  readonly clavePublica: string | null;
  /**
   * **La caja de centro** (T5 · 2 · 2, 0123): dónde escucha la caja del local en el wifi y la
   * clave para hablarle, para que sin internet la cocina siga recibiendo. Nula si el local no
   * tiene la caja para Windows encendida, o si es una pantalla de fichar.
   */
  readonly elCentro?: ElCentroParaElAparato | null;
  /**
   * **Si su caja está abierta** (R3 · 1, 0144): para el botón de la pantalla del PIN, verde «Abrir
   * caja» o ámbar «Cerrar caja», antes de que nadie entre. Nula si el aparato no tiene cajón.
   */
  readonly cajaAbierta: boolean | null;
  /**
   * **Los cobros en efectivo que esperan en la caja** (0145): «Cobro pendiente · Mesa 4 · Ricardo», a la
   * izquierda de la pantalla del PIN. Solo en la caja; vacío en los demás aparatos.
   */
  readonly cobrosPendientes: readonly {
    readonly id: string;
    readonly cuentaId: string;
    readonly titulo: string;
    readonly enEfectivo: number;
    readonly por: string;
    readonly desde: string;
  }[];
  /**
   * **De un vistazo, en la entrada** (el rediseño del TPV, 0162, entrega 4): lo que enseña la
   * pantalla del PIN para no dejarla vacía. Solo lo da el latido, y solo a la caja y al comandero.
   * Nulo si no se pudo leer: la entrada sale igual, sin esas tarjetas.
   */
  readonly deUnVistazo?: DeUnVistazo | null;
}

/**
 * Lo de la entrada (0162, entrega 4). Cada cosa se cuenta como ya la cuenta su pantalla: la sala
 * como «Ahora», la caja como su botón, los aparatos como Ajustes y las reservas como Reservas.
 */
export interface DeUnVistazo {
  /**
   * «10 mesas abiertas · 5 cosas por hacer». Las cosas, con la misma función que «Ahora»
   * (`cuantoPideLaSala`, 0169): una por cuenta que pide algo (con retraso, marchar, sin mandar, sin
   * pedir, cobro, «A revisar» o, en la caja, el efectivo que trae un camarero).
   */
  readonly sala: {
    readonly mesas: number;
    readonly comensales: number;
    readonly porHacer: number;
  };
  /**
   * «Abierta · desde las 12:02 · Ricardo». Nula si el aparato no tiene cajón o está cerrada. Con
   * `deOtroDia`, el día del restaurante en que se abrió, si no es hoy (0170): «Del domingo 6».
   */
  readonly caja: {
    readonly desde: string;
    readonly por: string;
    readonly deOtroDia?: string | null;
  } | null;
  /**
   * «Conectados 8 de 9»: los aparatos que han latido en los últimos dos minutos (como Ajustes ›
   * Aparatos) y las impresoras que responden. El aviso, la primera impresora que no.
   */
  readonly conectados: {
    readonly estan: number;
    readonly de: number;
    readonly aviso: string | null;
  };
  /** «Reservas hoy: 3 · la próxima, 14:30 · 4 personas». Nula si el local no tiene reservas. */
  readonly reservas: {
    readonly hoy: number;
    readonly proxima: { readonly hora: string; readonly personas: number } | null;
  } | null;
}

export interface ElCentroParaElAparato {
  /** «192.168.1.20:47100»: la primera que conteste. */
  readonly direcciones: readonly string[];
  readonly clave: string;
}

/** La caja deja de ser el centro si lleva un día sin decir dónde escucha. */
const EL_CENTRO_SE_OLVIDA_MS = 24 * 60 * 60 * 1000;

/**
 * Dónde escucha la caja del local, y la clave de este aparato con ella (0123): de la huella de
 * la llave de la caja, que solo tienen Estook y la caja. Sale en el latido, con internet.
 *
 * **La que ha permitido un encargado** (0211), no la que lo diga. Con `to_jsonb`, porque la API puede
 * desplegarse antes que la 0183: sin esa columna, sigue siendo la última que dijo dónde escucha.
 */
async function elCentroPara(
  contexto: Contexto,
  aparato: AparatoDelTpv,
): Promise<ElCentroParaElAparato | null> {
  if (!hablaConLaCaja(aparato.funcion)) return null;
  const filas = await enNombreDelSistema(
    contexto,
    () =>
      contexto.sql<{ huella: string; centro_en: string[] }[]>`
      select t.huella, t.centro_en from estook.terminal t
       where t.local_id = ${aparato.localId}::uuid and t.funcion = 'caja' and t.retirado_en is null
         and t.centro_en is not null
         and (to_jsonb(t) ->> 'centro_permitido_en' is not null
              or not (to_jsonb(t) ? 'centro_permitido_en'))
         and t.centro_visto_en > ${new Date(contexto.ahora.getTime() - EL_CENTRO_SE_OLVIDA_MS).toISOString()}::timestamptz
       order by t.centro_visto_en desc
       limit 1
    `,
  );
  const caja = filas[0];
  if (caja === undefined) return null;
  return {
    direcciones: caja.centro_en.filter(esDireccionDelLocal),
    clave: await laClaveConLaCaja(caja.huella, aparato.terminalId),
  };
}

async function elAparatoPorDentro(
  contexto: Contexto,
  aparato: AparatoDelTpv,
  laLlave: string,
): Promise<ElAparatoPorDentro> {
  const [fichados, bloqueo, mesas, caja, pendientes, comoSale] = await Promise.all([
    contexto.sql<{ nombre: string; desde: Date }[]>`
      select nombre, desde from estook.fichados_en_el_aparato(${await huellaDeToken(laLlave)})
       order by desde
    `,
    losAjustesDelBloqueo(contexto, aparato.localId),
    enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<{ hay: boolean }[]>`
        select exists (
          select 1 from estook.mesa where local_id = ${aparato.localId}::uuid and archivada_en is null
        ) as hay
      `,
    ),
    enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<{ abierta: boolean }[]>`
        select exists (
          select 1 from estook.turno_de_caja c join estook.terminal t on t.cajon_id = c.cajon_id
           where t.id = ${aparato.terminalId}::uuid and c.cerrada_en is null
        ) as abierta
      `,
    ),
    aparato.nombreDelCajon === null
      ? Promise.resolve([])
      : enNombreDelSistema(
          contexto,
          () =>
            contexto.sql<
              {
                id: string;
                cuenta_id: string;
                tipo: string;
                mesa: string | null;
                nombre: string | null;
                en_efectivo: number;
                por: string;
                desde: string;
              }[]
            >`
            select id::text as id, cuenta_id::text as cuenta_id, tipo, mesa, nombre, en_efectivo, por,
                   to_char(desde at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as desde
              from estook.los_cobros_pendientes_de_la_caja(${aparato.localId}::uuid)
          `,
        ),
    comoSaleLaCocina(contexto, aparato.localId),
  ]);
  // El efectivo de quien reparte (0255) no espera en la caja: viene de camino.
  const deCamino = await losQueTraeElReparto(
    contexto,
    pendientes.map((p) => p.id),
  );
  // El número de la venta rápida (0260), para que en la puerta se llame como en la sala. De la fila
  // entera, y solo si hay algo esperando.
  const numeros = new Map(
    pendientes.length === 0
      ? []
      : (
          await enNombreDelSistema(
            contexto,
            () => contexto.sql<{ id: string; numero: number | null }[]>`
              select c.id::text as id, (to_jsonb(c) ->> 'numero_de_llevar')::integer as numero
                from estook.cuenta c
               where c.local_id = ${aparato.localId}::uuid
                 and c.id = any (${comoLista(pendientes.map((p) => p.cuenta_id))}::text::uuid[])
            `,
          )
        ).map((f) => [f.id, f.numero] as const),
  );
  return {
    terminalId: aparato.terminalId,
    nombre: aparato.nombre,
    funcion: aparato.funcion,
    esPersonal: aparato.duenoId !== null,
    dueno:
      aparato.duenoId === null
        ? null
        : { id: aparato.duenoId, nombre: aparato.nombreDelDueno ?? '' },
    cajon: aparato.nombreDelCajon,
    local: { id: aparato.localId, nombre: aparato.nombreDelLocal },
    bloqueo,
    comoSaleLaCocina: comoSale,
    // El móvil de reparto sale a la calle: no lleva quién está trabajando (0256).
    fichados:
      aparato.funcion === 'reparto'
        ? []
        : fichados.map((f) => ({
            nombre: f.nombre,
            iniciales: inicialesDe(f.nombre),
            desde: new Date(f.desde).toISOString(),
          })),
    temaAlSegundo: aparato.temaAlSegundo,
    hayMesas: mesas[0]?.hay === true,
    // La pone el latido, que es lo primero que hace el aparato al encenderse.
    clavePublica: null,
    cajaAbierta: aparato.nombreDelCajon === null ? null : caja[0]?.abierta === true,
    cobrosPendientes: pendientes
      .filter((p) => !deCamino.has(p.id))
      .map((p) => ({
        id: p.id,
        cuentaId: p.cuenta_id,
        titulo: elTituloDeLaCuenta({
          tipo: p.tipo,
          mesa: p.mesa,
          nombre: p.nombre,
          numero_de_llevar: numeros.get(p.cuenta_id) ?? null,
        }),
        enEfectivo: p.en_efectivo,
        por: p.por.trim().split(' ')[0] ?? p.por,
        desde: p.desde,
      })),
  };
}

/** Un aparato está conectado si ha latido en estos minutos: los mismos que Ajustes › Aparatos. */
const CONECTADO_SI_LATIO_HACE_MS = 2 * 60_000;

/**
 * **De un vistazo** (0162, entrega 4): lo de la entrada, antes del PIN. Se lee en nombre del
 * sistema, porque aún no ha entrado nadie, y **en su propio punto de guardado**: si algo falla, la
 * entrada sale sin las tarjetas, pero el latido no se cae (lección 225).
 */
async function deUnVistazo(
  contexto: Contexto,
  aparato: AparatoDelTpv,
  /** Los cobros en efectivo que esperan en la caja: los de la pantalla del PIN. */
  pendientes: readonly { readonly cuentaId: string; readonly enEfectivo: number }[],
): Promise<DeUnVistazo | null> {
  if (aparato.funcion !== 'caja' && aparato.funcion !== 'comandero') return null;
  const enLaCaja = aparato.funcion === 'caja';
  const localId = aparato.localId;
  const haceUnRato = new Date(contexto.ahora.getTime() - CONECTADO_SI_LATIO_HACE_MS).toISOString();
  try {
    return await enUnPuntoDeGuardado(contexto, (aparte) =>
      enNombreDelSistema(aparte, async () => {
        const { enPlano, minutos } = await lasCuentasAbiertasEnElPlano(aparte, localId);
        const conMesa = enPlano.filter((c) => c.fila.mesa_id !== null).map((c) => c.cuenta);
        // El efectivo que espera, el de la pantalla del PIN: el sistema no lee los nombres de las
        // personas, y el plano, sin ellos, no ve los pendientes de cada mesa.
        const porHacer = cuantoPideLaSala(
          enPlano.map(({ cuenta: c }) => ({
            comoVa: c.comoVa,
            retraso: c.retraso,
            retrasoPor: c.retrasoPor,
            minutos: c.minutos,
            tipo: c.tipo,
            pagada: c.pagada,
            deOtroDia: c.deOtroDia !== null,
            efectivo: pendientes.filter((p) => p.cuentaId === c.cuentaId).length,
            vaALaCaja:
              pendientes
                .filter((p) => p.cuentaId === c.cuentaId)
                .reduce((s, p) => s + p.enEfectivo, 0) >= Math.max(1, c.pendienteCentimos),
          })),
          enLaCaja,
          minutos.revisar,
        );
        // La hora y el nombre de pila, sin abrir la tabla de personas al sistema (0153). Aparte: con
        // la API desplegada antes de migrar, falta esa línea y no las demás tarjetas.
        const caja =
          aparato.nombreDelCajon === null
            ? []
            : await enUnPuntoDeGuardado(
                aparte,
                (solo) => solo.sql<{ desde: string; por: string }[]>`
                  select to_char(desde at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as desde, por
                    from estook.quien_abrio_la_caja(${aparato.terminalId}::uuid)
                `,
              ).catch(() => []);
        // **La caja de otro día** (0170): el día del restaurante en que se abrió, si no es hoy. Aparte,
        // para que un fallo aquí no quite la tarjeta.
        const desdeLaCaja = caja[0]?.desde ?? null;
        const deOtroDia =
          desdeLaCaja === null
            ? null
            : await enUnPuntoDeGuardado(
                aparte,
                (solo) => solo.sql<{ dia: string | null }[]>`
                  select case
                           when ((${desdeLaCaja}::timestamptz at time zone l.zona_horaria)
                                  - l.hora_de_corte::interval)::date
                              < ((${contexto.ahora.toISOString()}::timestamptz at time zone l.zona_horaria)
                                  - l.hora_de_corte::interval)::date
                           then (((${desdeLaCaja}::timestamptz at time zone l.zona_horaria)
                                  - l.hora_de_corte::interval)::date)::text
                         end as dia
                    from estook.local l where l.id = ${localId}::uuid
                `,
              )
                .then((f) => f[0]?.dia ?? null)
                .catch(() => null);
        const aparatos = await aparte.sql<{ estan: number; de: number }[]>`
          select count(*) filter (where ultimo_latido_en > ${haceUnRato}::timestamptz)::int as estan,
                 count(*)::int as de
            from estook.terminal
           where local_id = ${localId}::uuid and retirado_en is null
             -- El de reparto es el móvil de alguien, y está en la calle o en su casa: no falta (0256).
             and funcion not in ('appcc', 'reparto')
        `;
        const impresoras = await aparte.sql<{ nombre: string; estado: string }[]>`
          select nombre, estado from estook.impresora
           where local_id = ${localId}::uuid and retirada_en is null
           order by creada_en
        `;
        const sinResponder = impresoras.filter(
          (i) => i.estado === 'no_responde' || i.estado === 'sin_papel',
        );
        const primera = sinResponder[0];
        const deReservas = await losAjustesDeReservas(aparte, localId);
        let reservas: DeUnVistazo['reservas'] = null;
        if (deReservas.encendidas) {
          const hoy = hoyEnElLocal(aparte, await laZonaHoraria(aparte, localId));
          const filas = await aparte.sql<
            { hoy: number; hora: string | null; personas: number | null }[]
          >`
            select count(*)::int as hoy,
                   (select to_char(r.hora, 'HH24:MI') from estook.reserva r
                     where r.local_id = ${localId}::uuid and r.dia = ${hoy}::date
                       and r.estado = 'reservada' and r.empieza >= ${contexto.ahora.toISOString()}::timestamptz
                     order by r.empieza limit 1) as hora,
                   (select r.comensales::int from estook.reserva r
                     where r.local_id = ${localId}::uuid and r.dia = ${hoy}::date
                       and r.estado = 'reservada' and r.empieza >= ${contexto.ahora.toISOString()}::timestamptz
                     order by r.empieza limit 1) as personas
              from estook.reserva
             where local_id = ${localId}::uuid and dia = ${hoy}::date
               and estado in ('reservada', 'sentada')
          `;
          const fila = filas[0];
          reservas = {
            hoy: fila?.hoy ?? 0,
            proxima:
              fila?.hora == null || fila.personas == null
                ? null
                : { hora: fila.hora, personas: fila.personas },
          };
        }
        const abierta = caja[0];
        return {
          sala: {
            mesas: conMesa.length,
            comensales: conMesa.reduce((n, c) => n + (c.personas ?? 0), 0),
            porHacer,
          },
          caja:
            abierta === undefined ? null : { desde: abierta.desde, por: abierta.por, deOtroDia },
          conectados: {
            estan: (aparatos[0]?.estan ?? 0) + impresoras.length - sinResponder.length,
            de: (aparatos[0]?.de ?? 0) + impresoras.length,
            aviso:
              primera === undefined
                ? null
                : primera.estado === 'sin_papel'
                  ? `${primera.nombre}: sin papel`
                  : `${primera.nombre}: no responde`,
          },
          reservas,
        };
      }),
    );
  } catch {
    return null;
  }
}

/** Quién toma nota en el local: los que pueden tener su móvil como comandero. */
async function quienesTomanNota(
  contexto: Contexto,
  localId: string,
): Promise<{ id: string; nombre: string }[]> {
  return contexto.sql<{ id: string; nombre: string }[]>`
    select p.id::text as id, p.nombre
      from estook.persona p
     where p.id in (select estook.quien_lleva_el_servicio(${localId}::uuid))
       and p.activa
       and estook.nivel_de_permiso(p.id, ${localId}::uuid, 'accion.tomar_nota') = 'ver_y_editar'
     order by p.nombre
  `;
}

/**
 * **De quién puede ser un móvil de reparto** (0256): quien puede cobrar, que es lo que hace en la puerta.
 * Nulo si la base aún no conoce ese aparato: la API puede desplegarse antes que la 0213, y entonces la
 * pantalla no lo ofrece (lección 225).
 */
async function quienesReparten(
  contexto: Contexto,
  localId: string,
): Promise<{ id: string; nombre: string }[] | null> {
  const conoce = await contexto.sql<{ si: boolean }[]>`
    select exists (
      select 1 from pg_catalog.pg_constraint
       where conrelid = 'estook.terminal'::regclass and conname = 'terminal_el_de_reparto_es_de_alguien'
    ) as si
  `;
  if (conoce[0]?.si !== true) return null;
  return contexto.sql<{ id: string; nombre: string }[]>`
    select p.id::text as id, p.nombre
      from estook.persona p
     where p.id in (select estook.quien_lleva_el_servicio(${localId}::uuid))
       and p.activa
       and estook.nivel_de_permiso(p.id, ${localId}::uuid, 'accion.cobrar') = 'ver_y_editar'
     order by p.nombre
  `;
}

// ═══ Lo que será el aparato: la función, el nombre, de quién y su cajón ═══════

const queSera = {
  funcion,
  nombre: z.string().trim().min(1).max(60),
  /** De quién es, si es el móvil de un camarero (comandero personal) o el de quien reparte. */
  persona_id: id.optional(),
  /** El cajón de una caja: uno que ya hay, o uno nuevo con este nombre. */
  cajon_id: id.optional(),
  cajon_nuevo: z.string().trim().min(1).max(40).optional(),
};

interface QueSera {
  readonly funcion: FuncionDelAparato;
  readonly nombre: string;
  readonly persona_id?: string | undefined;
  readonly cajon_id?: string | undefined;
  readonly cajon_nuevo?: string | undefined;
}

/**
 * Comprueba lo elegido y deja el cajón hecho: **una caja siempre tiene el suyo** y un
 * comandero nunca; el móvil personal es de alguien que toma nota en ese local; y **el de reparto es siempre
 * de alguien**, que puede cobrar (0256).
 */
async function prepararLoQueSera(
  contexto: Contexto,
  localId: string,
  que: QueSera,
): Promise<{ personaId: string | null; cajonId: string | null }> {
  if (!puedeSerDeAlguien(que.funcion) && que.persona_id !== undefined) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Solo un comandero o un móvil de reparto puede ser de alguien.',
    });
  }
  let personaId: string | null = null;
  if (que.funcion === 'reparto') {
    const reparten = await quienesReparten(contexto, localId);
    if (reparten === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Estook se está actualizando: el móvil de reparto se podrá añadir en un rato.',
      });
    }
    if (que.persona_id === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Elige de quién es: en un móvil de reparto solo entra su dueño.',
      });
    }
    if (!reparten.some((p) => p.id === que.persona_id)) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa persona no puede cobrar en este local, y quien reparte cobra en la puerta.',
      });
    }
    personaId = que.persona_id;
  } else if (que.persona_id !== undefined) {
    const toman = await quienesTomanNota(contexto, localId);
    if (!toman.some((p) => p.id === que.persona_id)) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa persona no toma nota en este local: su móvil no puede ser un comandero.',
      });
    }
    personaId = que.persona_id;
  }

  if (que.funcion !== 'caja') {
    if (que.cajon_id !== undefined || que.cajon_nuevo !== undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo una caja tiene cajón: los demás nunca lo abren.',
      });
    }
    return { personaId, cajonId: null };
  }

  if (que.cajon_id !== undefined) {
    const cajones = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.cajon
       where id = ${que.cajon_id}::uuid and local_id = ${localId}::uuid and retirado_en is null
    `;
    if (cajones[0] === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese cajón no es de este local.' });
    }
    return { personaId, cajonId: que.cajon_id };
  }
  const nombre = que.cajon_nuevo ?? 'Cajón 1';
  const repetido = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.cajon
     where local_id = ${localId}::uuid and retirado_en is null
       and lower(btrim(nombre)) = lower(btrim(${nombre}))
  `;
  if (repetido[0] !== undefined) return { personaId, cajonId: repetido[0].id };
  const nuevos = await contexto.sql<{ id: string }[]>`
    insert into estook.cajon (local_id, nombre, creado_por)
    values (${localId}::uuid, ${nombre}, ${contexto.personaId}::uuid)
    returning id::text as id
  `;
  const cajonId = nuevos[0]?.id;
  if (cajonId === undefined) throw new FalloDeAplicacion('sin_permiso');
  return { personaId, cajonId };
}

/** Lo que se apunta en la auditoría de cada aparato: vincular, cambiar, desvincular. */
async function apuntar(
  contexto: Contexto,
  organizacionId: string,
  accion: string,
  terminalId: string,
  localId: string,
  despues: Record<string, unknown> | null,
): Promise<void> {
  await contexto.sql`
    select estook.anotar(
      ${organizacionId}::uuid, ${accion}, 'terminal', ${terminalId}, ${localId}::uuid,
      null, ${despues === null ? null : JSON.stringify(despues)}::text::jsonb, null
    )
  `;
}

/** Un aparato nuevo, con su llave. Lo inserta quien vincula (o quien sacó el código). */
async function crearElAparato(
  contexto: Contexto,
  localId: string,
  que: QueSera,
  loPreparado: { personaId: string | null; cajonId: string | null },
  laVersion: string | null,
): Promise<{ terminalId: string; llave: string }> {
  const laLlave = tokenNuevo();
  const filas = await contexto.sql<{ id: string }[]>`
    insert into estook.terminal
      (local_id, nombre, funcion, persona_id, cajon_id, huella, creado_por,
       version_de_la_app, ultimo_latido_en, tema_al_segundo)
    values (${localId}::uuid, ${que.nombre}, ${que.funcion}, ${loPreparado.personaId}::uuid,
            ${loPreparado.cajonId}::uuid, ${await huellaDeToken(laLlave)}, ${contexto.personaId}::uuid,
            ${laVersion}, ${contexto.ahora.toISOString()}::timestamptz, ${tokenNuevo()})
    returning id::text as id
  `;
  const terminalId = filas[0]?.id;
  if (terminalId === undefined) throw new FalloDeAplicacion('sin_permiso');
  return { terminalId, llave: laLlave };
}

/**
 * **«Pasar a la app»** (T5 · 1, 0119): la misma caja —su nombre, su función, su cajón, sus
 * impresoras— con **otra llave**. La de antes deja de valer en su petición siguiente (la
 * caja del navegador ve «Este aparato ya no está vinculado»), y quien estaba dentro sale.
 */
async function pasarElAparato(
  contexto: Contexto,
  terminalId: string,
  laVersion: string | null,
): Promise<{ terminalId: string; llave: string }> {
  const laLlave = tokenNuevo();
  const filas = await contexto.sql<{ id: string }[]>`
    update estook.terminal
       set huella = ${await huellaDeToken(laLlave)}, version_de_la_app = ${laVersion},
           ultimo_latido_en = ${contexto.ahora.toISOString()}::timestamptz
     where id = ${terminalId}::uuid and retirado_en is null
    returning id::text as id
  `;
  if (filas[0] === undefined) throw new FalloDeAplicacion('aparato_retirado');
  await enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      update estook.turno_del_operador
         set hasta = ${contexto.ahora.toISOString()}::timestamptz, por_que_acabo = 'otro_operador'
       where terminal_id = ${terminalId}::uuid and hasta is null
    `;
  });
  return { terminalId, llave: laLlave };
}

/** Un aparato de este local que sigue vinculado, para volver a vincularlo (28-oct). */
async function elAparatoDelLocal(
  contexto: Contexto,
  localId: string,
  terminalId: string,
): Promise<{ id: string; nombre: string; funcion: FuncionDelAparato }> {
  const filas = await contexto.sql<{ id: string; nombre: string; funcion: FuncionDelAparato }[]>`
    select id::text as id, nombre, funcion from estook.terminal
     where id = ${terminalId}::uuid and local_id = ${localId}::uuid and retirado_en is null
  `;
  const fila = filas[0];
  if (fila === undefined) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Ese aparato ya no está vinculado a este local: vincula uno nuevo.',
    });
  }
  if (fila.funcion === 'appcc') {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'La tablet de cocina se pone desde Estook: APPCC › Apuntar › Tablet de cocina.',
    });
  }
  if (fila.funcion === 'fichar') {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Los aparatos para fichar ya no se vinculan: se ficha en la caja (0115).',
    });
  }
  return fila;
}

// ═══ Vincular el primero, con el correo ═══════════════════════════════════════

export interface AparatoDeAntes {
  readonly id: string;
  readonly nombre: string;
  readonly funcion: FuncionDelAparato;
  /** La última vez que latió o se usó; nulo si nunca. */
  readonly vistoEn: string | null;
}

export interface DondeSePuedeVincular {
  readonly locales: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly cajones: readonly { readonly id: string; readonly nombre: string }[];
    readonly aparatos: readonly string[];
    /** Los que ya hay, para «Es uno que ya tenía» (28-oct): volver a vincularlo, sin duplicarlo. */
    readonly deAntes: readonly AparatoDeAntes[];
    readonly personas: readonly { readonly id: string; readonly nombre: string }[];
    /** De quién puede ser un móvil de reparto (0256). Nulo: todavía no se puede. */
    readonly reparten: readonly { readonly id: string; readonly nombre: string }[] | null;
  }[];
}

export const dondePuedoVincular = consulta<Record<string, never>, DondeSePuedeVincular>({
  nombre: 'donde_puedo_vincular',
  entrada: z.object({}).strict(),

  async ejecutar(contexto) {
    const locales = await contexto.sql<{ id: string; nombre: string }[]>`
      select l.id::text as id, l.nombre
        from estook.local l
       where l.id in (select local_id from estook.locales_visibles())
         and l.activo
         and estook.puede_editar('accion.vincular_aparatos', l.id)
       order by l.nombre
    `;
    return {
      locales: await Promise.all(
        locales.map(async (l) => {
          const [cajones, aparatos, personas, reparten] = await Promise.all([
            contexto.sql<{ id: string; nombre: string }[]>`
              select id::text as id, nombre from estook.cajon
               where local_id = ${l.id}::uuid and retirado_en is null order by nombre
            `,
            contexto.sql<AparatoDeAntes[]>`
              select id::text as id, nombre, funcion,
                     to_char(coalesce(ultimo_latido_en, ultimo_uso_en) at time zone 'UTC',
                             'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "vistoEn"
                from estook.terminal
               where local_id = ${l.id}::uuid and retirado_en is null order by nombre
            `,
            quienesTomanNota(contexto, l.id),
            quienesReparten(contexto, l.id),
          ]);
          return {
            ...l,
            cajones,
            aparatos: aparatos.map((a) => a.nombre),
            // Los de fichar de antes (0115) ya no se vinculan, y la tablet del APPCC se pone desde Estook.
            deAntes: aparatos.filter((a) => esDeEstookTpv(a.funcion)),
            personas,
            reparten,
          };
        }),
      ),
    };
  },
});

export const entradaVincularElPrimero = z
  .object({
    local_id: id,
    ...queSera,
    version,
    /** «No recuerdo mi PIN»: quien vincula, que ya ha entrado con su correo, saca uno nuevo. */
    pin_nuevo: z.boolean().optional(),
    /**
     * «Es uno que ya tenía» (28-oct): vuelve a vincular ese aparato aquí, con otra llave, en
     * lugar de crear otro. Lo de `queSera` no cambia nada: se queda con lo suyo.
     */
    vuelve_terminal_id: id.optional(),
  })
  .strict();

export interface AparatoVinculado {
  /** **Una sola vez**: se guarda en el aparato y no se puede volver a pedir. */
  readonly llave: string;
  readonly aparato: ElAparatoPorDentro;
  /**
   * El PIN de quien vinculó el primer aparato, **una sola vez**, si no tenía en ese local
   * o pidió uno nuevo (0109). Sin él, quien crea el restaurante no podía entrar en su
   * propio TPV. Nulo en los demás casos.
   */
  readonly tuPinNuevo: string | null;
}

export const vincularElPrimerAparato = comando<
  z.infer<typeof entradaVincularElPrimero>,
  AparatoVinculado
>({
  nombre: 'vincular_el_primer_aparato',
  entrada: entradaVincularElPrimero,
  // Devuelve la llave: no se recuerda.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    const puede = await contexto.sql<{ puede: boolean; organizacion_id: string | null }[]>`
      select estook.puede_editar('accion.vincular_aparatos', l.id) as puede,
             l.organizacion_id::text as organizacion_id
        from estook.local l
       where l.id = ${entrada.local_id}::uuid
         and l.id in (select local_id from estook.locales_visibles())
         and l.activo
    `;
    const fila = puede[0];
    if (fila?.puede !== true || fila.organizacion_id === null) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Vincula aparatos quien lleva el local. Pídeselo a tu gerente.',
      });
    }
    let terminalId: string;
    let laLlave: string;
    if (entrada.vuelve_terminal_id === undefined) {
      // Sin Pro no se vincula (0120): lo dice antes de crear nada.
      await queLleveEstookTpv(
        contexto,
        { organizacionId: fila.organizacion_id, localId: entrada.local_id },
        entrada.funcion,
      );
      const preparado = await prepararLoQueSera(contexto, entrada.local_id, entrada);
      ({ terminalId, llave: laLlave } = await crearElAparato(
        contexto,
        entrada.local_id,
        entrada,
        preparado,
        entrada.version ?? null,
      ));
      await apuntar(contexto, fila.organizacion_id, 'vincular', terminalId, entrada.local_id, {
        nombre: entrada.nombre,
        funcion: entrada.funcion,
        como: 'con el correo',
      });
    } else {
      // **El mismo aparato, otra llave** (28-oct): uno de este local que siga vinculado.
      const elDeAntes = await elAparatoDelLocal(
        contexto,
        entrada.local_id,
        entrada.vuelve_terminal_id,
      );
      await queLleveEstookTpv(
        contexto,
        { organizacionId: fila.organizacion_id, localId: entrada.local_id },
        elDeAntes.funcion,
      );
      ({ terminalId, llave: laLlave } = await pasarElAparato(
        contexto,
        elDeAntes.id,
        entrada.version ?? null,
      ));
      await apuntar(contexto, fila.organizacion_id, 'vincular', terminalId, entrada.local_id, {
        nombre: elDeAntes.nombre,
        funcion: elDeAntes.funcion,
        como: 'vuelto a vincular con el correo',
      });
    }

    // **Su PIN, si no tiene en este local** (0109): quien crea el restaurante entraba con su
    // correo y no tenía ninguno, así que no podía entrar en su propio TPV. Ya ha
    // demostrado quién es con el correo (y su segundo factor), así que se le da aquí.
    const tuPinNuevo = await suPinSiHaceFalta(
      contexto,
      fila.organizacion_id,
      entrada.local_id,
      entrada.pin_nuevo === true,
    );

    // **La sesión personal no se queda en el aparato** (Anexo 11.3): lo que se queda es
    // su llave. Lo que viene después lo hace cada uno con su PIN.
    await cerrarLaSesion(contexto);

    const aparato = await elAparatoDeLaLlave(contexto, laLlave);
    return {
      llave: laLlave,
      aparato: await elAparatoPorDentro(contexto, aparato, laLlave),
      tuPinNuevo,
    };
  },
});

/** Un PIN para quien vincula, si no tiene en el local o lo pide. Nulo si no hace falta. */
async function suPinSiHaceFalta(
  contexto: Contexto,
  organizacionId: string,
  localId: string,
  loPide: boolean,
): Promise<string | null> {
  const personaId = contexto.sesion?.personaId;
  if (personaId === undefined) return null;
  const tiene = await contexto.sql<{ hay: boolean }[]>`
    select true as hay from estook.pin where persona_id = ${personaId}::uuid and local_id = ${localId}::uuid
  `;
  if (tiene.length > 0 && !loPide) return null;
  const pin = await ponerPinNuevo(contexto.sql, personaId, localId);
  await contexto.sql`
    select estook.anotar(
      ${organizacionId}::uuid, 'regenerar_pin', 'pin', ${personaId}, ${localId}::uuid,
      null, null, 'Al vincular el primer aparato'
    )
  `;
  return pin;
}

// ═══ Los demás, con el código ═════════════════════════════════════════════════

export const entradaSacarCodigo = z.object(queSera).strict();

export interface CodigoParaVincular {
  /** Las seis cifras, **una sola vez**: aquí y en el QR. Se guarda su huella. */
  readonly codigo: string;
  readonly caducaEn: string;
}

export const sacarCodigoParaVincular = comando<
  z.infer<typeof entradaSacarCodigo>,
  CodigoParaVincular
>({
  nombre: 'sacar_codigo_para_vincular',
  entrada: entradaSacarCodigo,
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    const preparado = await prepararLoQueSera(contexto, aparato.localId, entrada);
    const caducaEn = new Date(contexto.ahora.getTime() + CODIGO_PARA_VINCULAR.minutos * 60_000);

    // Seis cifras al azar, y que no coincidan con otro código vivo (uno entre un millón).
    for (let intento = 0; intento < 10; intento++) {
      const codigo = pinNuevo(CODIGO_PARA_VINCULAR.cifras);
      const huella = await huellaDeToken(codigo);
      const vivo = await contexto.sql<{ codigo_id: string }[]>`
        select codigo_id from estook.codigo_vivo_por_huella(${huella}, ${contexto.ahora.toISOString()}::timestamptz)
      `;
      if (vivo.length > 0) continue;
      await contexto.sql`
        insert into estook.codigo_para_vincular
          (local_id, funcion, nombre, persona_id, cajon_id, huella, creado_por, creado_desde,
           creado_en, caduca_en)
        values (${aparato.localId}::uuid, ${entrada.funcion}, ${entrada.nombre},
                ${preparado.personaId}::uuid, ${preparado.cajonId}::uuid, ${huella},
                ${contexto.personaId}::uuid, ${aparato.terminalId}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz, ${caducaEn.toISOString()}::timestamptz)
      `;
      return { codigo, caducaEn: caducaEn.toISOString() };
    }
    throw new FalloDeAplicacion('fallo_nuestro');
  },
});

/**
 * **El código, sacado desde Estook** (la pausa del 8-nov, 0142): el mismo de siempre (6 cifras,
 * 10 minutos, un uso), pero desde el móvil de quien lleva el local, con su sesión de Estook.
 *
 * Es para quien entra con Google y quiere vincular **la caja para Windows**: Google no deja
 * entrar desde dentro de un programa, y sin contraseña no había forma de vincular el primero.
 * También vale para cualquier aparato, sin tener otro vinculado. Lo mismo que en el TPV: con
 * Pro, con el permiso de vincular en ese local, y queda a su nombre.
 */
export const sacarCodigoDesdeEstook = comando<
  z.infer<typeof entradaSacarCodigo>,
  CodigoParaVincular
>({
  nombre: 'sacar_codigo_desde_estook',
  entrada: entradaSacarCodigo,
  exige: 'accion.vincular_aparatos',
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    const localId = contexto.sesion?.localId;
    const personaId = contexto.personaId;
    if (!localId || !personaId) throw new FalloDeAplicacion('sin_sesion');
    const local = await contexto.sql<{ organizacion_id: string; puede: boolean }[]>`
      select l.organizacion_id::text as organizacion_id,
             estook.puede_editar('accion.vincular_aparatos', l.id) as puede
        from estook.local l
       where l.id = ${localId}::uuid
         and l.id in (select local_id from estook.locales_visibles())
         and l.activo
    `;
    const fila = local[0];
    if (fila?.puede !== true) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Vincula aparatos quien lleva el local. Pídeselo a tu gerente.',
      });
    }
    // Sin Pro no se vincula (0120): lo dice antes de crear nada.
    await queLleveEstookTpv(
      contexto,
      { organizacionId: fila.organizacion_id, localId },
      entrada.funcion,
    );
    const preparado = await prepararLoQueSera(contexto, localId, entrada);
    const caducaEn = new Date(contexto.ahora.getTime() + CODIGO_PARA_VINCULAR.minutos * 60_000);

    for (let intento = 0; intento < 10; intento++) {
      const codigo = pinNuevo(CODIGO_PARA_VINCULAR.cifras);
      const huella = await huellaDeToken(codigo);
      const vivo = await contexto.sql<{ codigo_id: string }[]>`
        select codigo_id from estook.codigo_vivo_por_huella(${huella}, ${contexto.ahora.toISOString()}::timestamptz)
      `;
      if (vivo.length > 0) continue;
      await contexto.sql`
        insert into estook.codigo_para_vincular
          (local_id, funcion, nombre, persona_id, cajon_id, huella, creado_por, creado_desde,
           creado_en, caduca_en)
        values (${localId}::uuid, ${entrada.funcion}, ${entrada.nombre},
                ${preparado.personaId}::uuid, ${preparado.cajonId}::uuid, ${huella},
                ${personaId}::uuid, null,
                ${contexto.ahora.toISOString()}::timestamptz, ${caducaEn.toISOString()}::timestamptz)
      `;
      // El rastro es la fila del código: quién lo sacó (creado_por) y cuándo.
      return { codigo, caducaEn: caducaEn.toISOString() };
    }
    throw new FalloDeAplicacion('fallo_nuestro');
  },
});

/**
 * **El código de «Pasar a la app»** (T5 · 1, 0119), en la caja del navegador: el mismo de
 * siempre (6 cifras, 10 minutos, un uso), para **esta** caja. Se teclea en la caja para
 * Windows, que llega con todo lo de esta.
 */
export const sacarCodigoParaPasarALaApp = comando<Record<string, never>, CodigoParaVincular>({
  nombre: 'sacar_codigo_para_pasar_a_la_app',
  entrada: z.object({}).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],
  conSecreto: true,

  async ejecutar(contexto) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    return codigoParaPasar(contexto, aparato.terminalId, aparato.terminalId);
  },
});

/**
 * **«Volver a vincular»** (Ajustes del TPV › Aparatos, 28-oct): el código de siempre (6
 * cifras, 10 minutos, un uso) para **ese** aparato. Quien lo teclea en el móvil que borró la
 * app recupera su Comandero 1 —su nombre, de quién es—, y la llave de antes deja de valer.
 */
export const sacarCodigoParaVolverAVincular = comando<{ terminal_id: string }, CodigoParaVincular>({
  nombre: 'sacar_codigo_para_volver_a_vincular',
  entrada: z.object({ terminal_id: id }).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const desde = await elAparatoDeLaSesion(contexto);
    const elDeAntes = await elAparatoDelLocal(contexto, desde.localId, entrada.terminal_id);
    return codigoParaPasar(contexto, elDeAntes.id, desde.terminalId);
  },
});

/**
 * El código que lleva un aparato que ya existe a otro sitio, con otra llave: el de «Pasar a
 * la app» y el de «Volver a vincular». Lo que será es lo del aparato tal cual está.
 */
async function codigoParaPasar(
  contexto: Contexto,
  terminalId: string,
  sacadoDesde: string,
): Promise<CodigoParaVincular> {
  const caducaEn = new Date(contexto.ahora.getTime() + CODIGO_PARA_VINCULAR.minutos * 60_000);
  for (let intento = 0; intento < 10; intento++) {
    const codigo = pinNuevo(CODIGO_PARA_VINCULAR.cifras);
    const huella = await huellaDeToken(codigo);
    const vivo = await contexto.sql<{ codigo_id: string }[]>`
      select codigo_id from estook.codigo_vivo_por_huella(${huella}, ${contexto.ahora.toISOString()}::timestamptz)
    `;
    if (vivo.length > 0) continue;
    const filas = await contexto.sql<{ id: string }[]>`
      insert into estook.codigo_para_vincular
        (local_id, funcion, nombre, persona_id, cajon_id, huella, creado_por, creado_desde,
         creado_en, caduca_en, pasa_terminal_id)
      select t.local_id, t.funcion, t.nombre, t.persona_id, t.cajon_id, ${huella},
             ${contexto.personaId}::uuid, ${sacadoDesde}::uuid,
             ${contexto.ahora.toISOString()}::timestamptz, ${caducaEn.toISOString()}::timestamptz,
             t.id
        from estook.terminal t
       where t.id = ${terminalId}::uuid and t.retirado_en is null
      returning id::text as id
    `;
    if (filas[0] === undefined) throw new FalloDeAplicacion('aparato_retirado');
    return { codigo, caducaEn: caducaEn.toISOString() };
  }
  throw new FalloDeAplicacion('fallo_nuestro');
}

export const entradaVincularConCodigo = z
  .object({ codigo: z.string().trim().min(1).max(12), version })
  .strict();

export const vincularConCodigo = comando<
  z.infer<typeof entradaVincularConCodigo>,
  AparatoVinculado
>({
  nombre: 'vincular_con_codigo',
  entrada: entradaVincularConCodigo,
  // En el aparato nuevo todavía no hay nadie: el código dice el local y quién lo sacó.
  sinSesion: true,
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    // **Veinte por hora desde una dirección** (Anexo 11.3, punto 2): con un millón de
    // códigos y diez minutos de vida, probar a ciegas no sale nunca.
    // Y de uno en uno (0208): los topes cuentan bien, y un código vincula un aparato, no dos.
    await deUnoEnUno(contexto, 'vincular', 'todos');
    const desde = await huellaDeToken(contexto.desde ?? 'sin-direccion');
    const unaHoraAntes = new Date(contexto.ahora.getTime() - 60 * 60_000).toISOString();
    const probados = await enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<{ cuantos: number }[]>`
        select count(*)::int as cuantos from estook.intento_de_vincular
         where desde = ${desde} and en > ${unaHoraAntes}::timestamptz
      `,
    );
    if ((probados[0]?.cuantos ?? 0) >= CODIGO_PARA_VINCULAR.porHora) {
      throw new FalloDeAplicacion('demasiados_codigos');
    }
    // **El tope de toda Estook** (la Auditoría 3, M1): no depende de la dirección, que se inventa.
    const haceUnRato = new Date(
      contexto.ahora.getTime() - CODIGO_PARA_VINCULAR.minutosDeTodos * 60_000,
    ).toISOString();
    const fallidos = await enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<{ cuantos: number }[]>`
        select count(*)::int as cuantos from estook.intento_de_vincular
         where not acerto and en > ${haceUnRato}::timestamptz
      `,
    );
    if ((fallidos[0]?.cuantos ?? 0) >= CODIGO_PARA_VINCULAR.fallosDeTodos) {
      throw new FalloDeAplicacion('demasiados_codigos');
    }

    const apuntarIntento = (acerto: boolean) =>
      enNombreDelSistema(contexto, async () => {
        await contexto.sql`
          insert into estook.intento_de_vincular (desde, en, acerto)
          values (${desde}, ${contexto.ahora.toISOString()}::timestamptz, ${acerto})
        `;
        // Lo de más de un día ya no cuenta para nada.
        await contexto.sql`
          delete from estook.intento_de_vincular
           where en < ${new Date(contexto.ahora.getTime() - 24 * 60 * 60_000).toISOString()}::timestamptz
        `;
      });

    const filas = esCodigoConForma(entrada.codigo)
      ? await contexto.sql<
          {
            codigo_id: string;
            local_id: string;
            organizacion_id: string;
            funcion: FuncionDelAparato;
            nombre: string;
            persona_id: string | null;
            cajon_id: string | null;
            creado_por: string;
            pasa_terminal_id: string | null;
          }[]
        >`select * from estook.codigo_vivo_por_huella(
          ${await huellaDeToken(entrada.codigo)}, ${contexto.ahora.toISOString()}::timestamptz
        )`
      : [];
    const elCodigo = filas[0];
    if (elCodigo === undefined) {
      // **Se guarda aunque falle**: si no, el tope por dirección no contaría nunca.
      await apuntarIntento(false);
      throw falloQueSeGuarda('codigo_no_vale');
    }
    await apuntarIntento(true);
    // Un código sacado antes de dejar Pro no vincula después (0120).
    await queLleveEstookTpv(
      contexto,
      { organizacionId: elCodigo.organizacion_id, localId: elCodigo.local_id },
      elCodigo.funcion,
    );

    // Lo vincula quien sacó el código: con su identidad, y con su permiso de ahora.
    await contexto.sql`select set_config('estook.persona_id', ${elCodigo.creado_por}, true)`;
    const ctx: Contexto = { ...contexto, personaId: elCodigo.creado_por };
    const { terminalId, llave: laLlave } =
      elCodigo.pasa_terminal_id === null
        ? await crearElAparato(
            ctx,
            elCodigo.local_id,
            {
              funcion: elCodigo.funcion,
              nombre: elCodigo.nombre,
              ...(elCodigo.persona_id === null ? {} : { persona_id: elCodigo.persona_id }),
            },
            { personaId: elCodigo.persona_id, cajonId: elCodigo.cajon_id },
            entrada.version ?? null,
          )
        : await pasarElAparato(ctx, elCodigo.pasa_terminal_id, entrada.version ?? null);
    await contexto.sql`
      update estook.codigo_para_vincular
         set usado_en = ${contexto.ahora.toISOString()}::timestamptz, terminal_id = ${terminalId}::uuid
       where id = ${elCodigo.codigo_id}::uuid
    `;
    await apuntar(ctx, elCodigo.organizacion_id, 'vincular', terminalId, elCodigo.local_id, {
      nombre: elCodigo.nombre,
      funcion: elCodigo.funcion,
      como: elCodigo.pasa_terminal_id === null ? 'con un código' : 'pasado a la app',
    });
    // Y el aparato nuevo empieza sin nadie dentro.
    await contexto.sql`select set_config('estook.persona_id', '', true)`;

    const aparato = await elAparatoDeLaLlave(contexto, laLlave);
    return {
      llave: laLlave,
      aparato: await elAparatoPorDentro(contexto, aparato, laLlave),
      tuPinNuevo: null,
    };
  },
});

// ═══ El latido ════════════════════════════════════════════════════════════════

export const entradaLatir = z
  .object({
    llave,
    version,
    /** Solo la caja (0123): dónde escucha en la red del local. */
    centro: z.array(z.string().refine(esDireccionDelLocal)).min(1).max(4).optional(),
    /** Si este aparato llega a la caja por el wifi del local (0123). */
    llega_al_centro: z.boolean().optional(),
    /** Qué es el aparato, para Aparatos (0124). */
    sistema: z.enum(SISTEMAS_DEL_APARATO).optional(),
    /** Cómo llega a la caja de centro, según él mismo (0124). Sin poner, no se sabe. */
    camino_al_centro: z.enum(CAMINOS_AL_CENTRO).optional(),
    /** Solo la caja de centro (0124): si va por wifi o por cable al router. */
    centro_por: z.enum(['wifi', 'cable']).optional(),
  })
  .strict();

export const latirElAparato = comando<z.infer<typeof entradaLatir>, ElAparatoPorDentro>({
  nombre: 'latir_el_aparato',
  entrada: entradaLatir,
  sinSesion: true,
  // Uno por minuto y aparato, todo el día: repetirlo ya es lo mismo (`sinRecordar`).
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const aparato = await elAparatoDeLaLlave(contexto, entrada.llave);
    const tema = aparato.temaAlSegundo ?? tokenNuevo();
    const centro = aparato.funcion === 'caja' ? (entrada.centro ?? null) : null;
    const ahora = contexto.ahora.toISOString();
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.terminal
           set ultimo_latido_en = ${contexto.ahora.toISOString()}::timestamptz,
               version_de_la_app = coalesce(${entrada.version ?? null}, version_de_la_app),
               tema_al_segundo = ${tema},
               centro_en = case when funcion = 'caja' and ${centro !== null}
                                then ${comoLista(centro ?? [])}::text::text[] else centro_en end,
               centro_visto_en = case when funcion = 'caja' and ${centro !== null}
                                      then ${ahora}::timestamptz else centro_visto_en end,
               llega_al_centro_en = case when ${entrada.llega_al_centro === true}
                                         then ${ahora}::timestamptz else llega_al_centro_en end,
               sistema = coalesce(${entrada.sistema ?? null}, sistema),
               camino_al_centro = ${aparato.funcion === 'caja' || !hablaConLaCaja(aparato.funcion) ? null : (entrada.camino_al_centro ?? null)},
               centro_por = case when funcion = 'caja' and ${centro !== null}
                                 then ${entrada.centro_por ?? null} else centro_por end
         where id = ${aparato.terminalId}::uuid
      `,
    );
    const dentro = await elAparatoPorDentro(
      contexto,
      { ...aparato, temaAlSegundo: tema },
      entrada.llave,
    );
    const conPin = aparato.funcion === 'caja' || aparato.funcion === 'comandero';
    return {
      ...dentro,
      clavePublica: conPin ? await laClavePublicaDe(contexto, aparato.terminalId) : null,
      elCentro: await elCentroPara(contexto, aparato),
      deUnVistazo: await deUnVistazo(contexto, aparato, dentro.cobrosPendientes),
    };
  },
});

// ═══ Entrar con el PIN ════════════════════════════════════════════════════════

export const entradaEntrarConPin = z
  .object({
    llave,
    pin: z.string().trim().min(1).max(12).optional(),
    /**
     * **Lo que se tecleó sin internet** (T5 · 2 · 1): el PIN cifrado con la pública del
     * aparato (0070), que llega al volver con lo que esa persona hizo mientras.
     */
    pin_cifrado: z.string().trim().min(20).max(2000).optional(),
    /** «Fichar la entrada y entrar», en un local donde solo entra quien ha fichado. */
    fichar_la_entrada: z.boolean().optional(),
  })
  .strict()
  .refine((e) => (e.pin === undefined) !== (e.pin_cifrado === undefined), {
    message: 'El PIN, o el PIN cifrado: uno de los dos.',
  });

/** Lo tecleado sin internet sube con su turno, que no pasa de un servicio largo. */
const SIN_INTERNET_COMO_MUCHO_MS = 16 * 60 * 60 * 1000;

export interface DentroDelTpv {
  /** **Solo en la memoria del aparato**: al recargar, se bloquea (Anexo 3.4). */
  readonly turno: string;
  readonly persona: { readonly id: string; readonly nombre: string; readonly iniciales: string };
  readonly fichaje: QuienFichaAqui['estado'];
  readonly caeEn: 'inicio' | 'mesas';
}

export const entrarConPin = comando<z.infer<typeof entradaEntrarConPin>, DentroDelTpv>({
  nombre: 'entrar_con_pin',
  entrada: entradaEntrarConPin,
  sinSesion: true,
  // Devuelve el turno: no se recuerda.
  conSecreto: true,
  // **Sin internet** (T5 · 2 · 1): quien ya entró hoy en el aparato entra con su PIN, que se
  // guarda cifrado y llega aquí al volver, delante de lo que hizo.
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await elAparatoDeLaLlave(contexto, entrada.llave);
    // **En el móvil que solo reparte** (0256), el PIN da la llave del reparto y ninguna otra.
    const soloReparte = aparato.funcion === 'reparto';
    if (aparato.funcion !== 'caja' && aparato.funcion !== 'comandero' && !soloReparte) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'En este aparato no se entra con el PIN: es para fichar o una pantalla.',
      });
    }
    if (entrada.pin_cifrado !== undefined && soloReparte) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'En el móvil de reparto se entra con cobertura: sin ella no hay pedidos que ver.',
      });
    }
    if (entrada.pin_cifrado !== undefined) {
      return entrarConLoTecleadoSinInternet(contexto, aparato, entrada.pin_cifrado);
    }
    if (contexto.hechoHaceMs !== undefined && contexto.hechoHaceMs !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Sin internet, el PIN se guarda cifrado: un PIN tal cual se teclea ahora.',
      });
    }
    // Los fallos se cuentan aquí, por persona y por aparato (0018, 0068).
    const personaId = await quienEsElPin(contexto, aparato, entrada.pin ?? '');

    // **El móvil de Sara solo lo abre Sara** (Anexo 11.3).
    if (aparato.duenoId !== null && aparato.duenoId !== personaId) {
      throw new FalloDeAplicacion('aparato_de_otra_persona', {
        porque: `Este móvil es de ${aparato.nombreDelDueno ?? 'otra persona'}: solo entra su PIN.`,
      });
    }

    const bloqueo = await losAjustesDelBloqueo(contexto, aparato.localId);
    const enLaCaja = aparato.funcion === 'caja';
    let estado = await comoEsta(contexto, personaId, aparato.localId);
    // **Se ficha en la caja, no en el comandero** (0115): allí, «Fichar la entrada y
    // entrar»; en un comandero no se entra sin haber fichado antes, en la caja o en Estook.
    if (estado.estado === 'fuera' && entrada.fichar_la_entrada === true && enLaCaja) {
      await ficharEnElAparato(contexto, aparato, personaId, 'entrada');
      estado = await comoEsta(contexto, personaId, aparato.localId);
    }
    if (estado.estado === 'fuera' && (!enLaCaja || bloqueo.soloEntraQuienFicha)) {
      throw new FalloDeAplicacion('falta_fichar', { nombre: estado.nombre, enLaCaja });
    }

    // ¿Es el primero del día en este aparato? Cae en el inicio; si no, en las mesas. El
    // turno lleva la hora de la base (la que mira `turno_activo`), así que se compara
    // con la de la base.
    const relojes = await enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<
          { zona: string; corte: string; ultimo: Date | null; ahora: Date; hay_mesas: boolean }[]
        >`
        select l.zona_horaria as zona, to_char(l.hora_de_corte, 'HH24:MI') as corte,
               (select max(o.desde) from estook.turno_del_operador o
                 where o.terminal_id = ${aparato.terminalId}::uuid) as ultimo,
               now() as ahora,
               exists (select 1 from estook.mesa m
                        where m.local_id = l.id and m.archivada_en is null) as hay_mesas
          from estook.local l where l.id = ${aparato.localId}::uuid
      `,
    );
    const reloj = relojes[0];
    if (reloj === undefined) throw new FalloDeAplicacion('local_ajeno');
    const corte = horaDeCorte(reloj.corte);
    const primeroDelDia =
      reloj.ultimo === null ||
      jornadaDe(new Date(reloj.ultimo), reloj.zona, corte) !==
        jornadaDe(new Date(reloj.ahora), reloj.zona, corte);

    const turno = tokenNuevo();
    await enNombreDelSistema(contexto, async () => {
      // Quien estaba deja de estar: lo que haga el siguiente es suyo.
      await contexto.sql`
        update estook.turno_del_operador
           set hasta = now(), por_que_acabo = 'otro_operador'
         where terminal_id = ${aparato.terminalId}::uuid and hasta is null
           -- Quien está repartiendo con este comandero sigue con sus entregas (0255). En el móvil que solo
           -- reparte no hay otra llave: la nueva deja sin valer la de antes (0256).
           and (${soloReparte}::boolean
                or coalesce(to_jsonb(turno_del_operador) ->> 'solo_reparto', 'false') <> 'true')
      `;
      if (soloReparte) {
        await contexto.sql`
          insert into estook.turno_del_operador (terminal_id, persona_id, local_id, huella, solo_reparto)
          values (${aparato.terminalId}::uuid, ${personaId}::uuid, ${aparato.localId}::uuid,
                  ${await huellaDeToken(turno)}, true)
        `;
        return;
      }
      await contexto.sql`
        insert into estook.turno_del_operador (terminal_id, persona_id, local_id, huella)
        values (${aparato.terminalId}::uuid, ${personaId}::uuid, ${aparato.localId}::uuid,
                ${await huellaDeToken(turno)})
      `;
    });
    await apuntar(contexto, aparato.organizacionId, 'entrar', aparato.terminalId, aparato.localId, {
      aparato: aparato.nombre,
    });

    const nombres = await contexto.sql<{ nombre: string }[]>`
      select nombre from estook.persona where id = ${personaId}::uuid
    `;
    const nombre = nombres[0]?.nombre ?? estado.nombre;
    return {
      turno,
      persona: { id: personaId, nombre, iniciales: inicialesDe(nombre) },
      fichaje: estado.estado,
      caeEn: dondeCae(aparato.funcion, primeroDelDia, reloj.hay_mesas),
    };
  },
});

/**
 * **Quien entró sin internet** (T5 · 2 · 1), al volver: su PIN, cifrado en el aparato con su
 * pública, se comprueba ahora con los frenos de siempre, y se le abre un turno **desde la hora
 * en que entró**, para subir lo que hizo. Tres diferencias con entrar ahora:
 *
 *   · **No echa a quien está dentro**: el aparato ya va por otra cosa; este turno es para
 *     subir, y el aparato lo cierra al acabar (o se queda con él, si esa persona sigue).
 *   · **No mira si ha fichado**: entró cuando entró, y ahora puede haberse ido.
 *   · **Un cifrado vale una vez** (0070): repetirlo no abre otro turno.
 */
async function entrarConLoTecleadoSinInternet(
  contexto: Contexto,
  aparato: AparatoDelTpv,
  cifrado: string,
): Promise<DentroDelTpv> {
  const hace = contexto.hechoHaceMs ?? null;
  if (hace === null || hace > SIN_INTERNET_COMO_MUCHO_MS) {
    throw new FalloDeAplicacion('hecho_hace_demasiado', {
      porque: 'Lo tecleado sin internet sube el mismo día: pasado un servicio, ya no vale.',
    });
  }
  const leido = await elPinCifrado(contexto, aparato.terminalId, cifrado);
  if (leido === null) throw new FalloDeAplicacion('pin_desconocido');
  if (!leido.nuevo) {
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Esta entrada sin internet ya se subió.' });
  }
  const personaId = await quienEsElPin(contexto, aparato, leido.pin);
  if (aparato.duenoId !== null && aparato.duenoId !== personaId) {
    throw new FalloDeAplicacion('aparato_de_otra_persona', {
      porque: `Este móvil es de ${aparato.nombreDelDueno ?? 'otra persona'}: solo entra su PIN.`,
    });
  }

  const desde = laHoraDeLoHecho(contexto.ahora, hace);
  const turno = tokenNuevo();
  await enNombreDelSistema(
    contexto,
    async () => contexto.sql`
      insert into estook.turno_del_operador (terminal_id, persona_id, local_id, huella, desde)
      values (${aparato.terminalId}::uuid, ${personaId}::uuid, ${aparato.localId}::uuid,
              ${await huellaDeToken(turno)}, ${desde.toISOString()}::timestamptz)
    `,
  );
  await apuntar(contexto, aparato.organizacionId, 'entrar', aparato.terminalId, aparato.localId, {
    aparato: aparato.nombre,
    sinInternet: true,
    desde: desde.toISOString(),
  });

  const filas = await contexto.sql<{ nombre: string }[]>`
    select nombre from estook.persona where id = ${personaId}::uuid
  `;
  const nombre = filas[0]?.nombre ?? '';
  const estado = await comoEsta(contexto, personaId, aparato.localId);
  return {
    turno,
    persona: { id: personaId, nombre, iniciales: inicialesDe(nombre) },
    fichaje: estado.estado,
    caeEn: 'mesas',
  };
}

// ═══ Quién está, bloquear y fichar ════════════════════════════════════════════

export interface YoEnElTpv {
  readonly persona: { readonly id: string; readonly nombre: string; readonly iniciales: string };
  readonly local: { readonly id: string; readonly nombre: string };
  readonly permisos: PermisosResueltos;
  readonly aparato: {
    readonly terminalId: string;
    readonly nombre: string;
    readonly funcion: FuncionDelAparato;
    readonly esPersonal: boolean;
  };
  readonly fichaje: QuienFichaAqui;
  /** Las mesas abiertas a su nombre: al fichar la salida, se pasan a otro. */
  readonly misMesas: readonly { readonly cuentaId: string; readonly titulo: string }[];
  /** Quién toma nota y está fichado: a quién se le pueden pasar. */
  readonly companeros: readonly { readonly id: string; readonly nombre: string }[];
}

export const yoEnElTpv = consulta<Record<string, never>, YoEnElTpv>({
  nombre: 'yo_en_el_tpv',
  entrada: z.object({}).strict(),
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const personaId = contexto.personaId;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    const aparato = await elAparatoDeLaSesion(contexto);
    const [personas, permisos, fichaje, mesas, companeros] = await Promise.all([
      contexto.sql<
        { nombre: string }[]
      >`select nombre from estook.persona where id = ${personaId}::uuid`,
      leerPermisos(contexto.sql, personaId, aparato.localId),
      comoEsta(contexto, personaId, aparato.localId),
      contexto.sql<
        {
          cuenta_id: string;
          tipo: string;
          mesa: string | null;
          nombre: string | null;
          numero_de_llevar: number | null;
        }[]
      >`
        select c.id::text as cuenta_id, c.tipo, m.nombre as mesa, c.nombre,
               (to_jsonb(c) ->> 'numero_de_llevar')::integer as numero_de_llevar
          from estook.cuenta c
          left join estook.mesa m on m.id = c.mesa_id
         where c.local_id = ${aparato.localId}::uuid and c.camarero_id = ${personaId}::uuid
           and c.liberada_en is null and c.anulada_en is null
         order by c.abierta_en
      `,
      contexto.sql<{ id: string; nombre: string }[]>`
        select distinct p.id::text as id, p.nombre
          from estook.fichaje f
          join estook.persona p on p.id = f.persona_id and p.activa
         where f.local_id = ${aparato.localId}::uuid and f.salio_en is null
           and f.persona_id <> ${personaId}::uuid
           and p.id in (select estook.quien_lleva_el_servicio(${aparato.localId}::uuid))
           and estook.nivel_de_permiso(p.id, ${aparato.localId}::uuid, 'accion.tomar_nota') = 'ver_y_editar'
         order by p.nombre
      `,
    ]);
    const nombre = personas[0]?.nombre ?? fichaje.nombre;
    return {
      persona: { id: personaId, nombre, iniciales: inicialesDe(nombre) },
      local: { id: aparato.localId, nombre: aparato.nombreDelLocal },
      permisos,
      aparato: {
        terminalId: aparato.terminalId,
        nombre: aparato.nombre,
        funcion: aparato.funcion,
        esPersonal: aparato.duenoId !== null,
      },
      fichaje,
      // La mesa, por su nombre a secas; lo demás, por su título (0260: «Rápida 23», y no «Barra»).
      misMesas: mesas.map((m) => ({
        cuentaId: m.cuenta_id,
        titulo: m.mesa ?? elTituloDeLaCuenta(m),
      })),
      companeros,
    };
  },
});

/** Acaba el turno de quien está: lo siguiente lo hará quien teclee su PIN. */
async function acabarElTurno(contexto: Contexto, porQue: 'bloqueo' | 'salir'): Promise<void> {
  const turnoId = contexto.sesion?.id ?? null;
  if (turnoId === null || (contexto.sesion?.aparato ?? null) === null) {
    throw new FalloDeAplicacion('sin_sesion');
  }
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.turno_del_operador
         set hasta = now(), por_que_acabo = ${porQue}
       where id = ${turnoId}::uuid and hasta is null
    `,
  );
}

export const bloquear = comando<Record<string, never>, { bloqueado: true }>({
  nombre: 'bloquear',
  entrada: z.object({}).strict(),
  enElTpv: 'solo',
  sinRecordar: true,
  // Bloqueado sin internet, se cierra el turno al volver, detrás de lo que hizo (T5 · 2 · 1).
  sinConexion: true,

  async ejecutar(contexto) {
    await acabarElTurno(contexto, 'bloqueo');
    return { bloqueado: true };
  },
});

export const entradaFicharEnElTpv = z
  .object({
    que: z.enum(['entrada', 'pausa', 'vuelta', 'salida']),
    /** Al fichar la salida con mesas abiertas: a quién se le pasan. */
    pasar_mesas_a: id.optional(),
  })
  .strict();

export const ficharEnElTpv = comando<
  z.infer<typeof entradaFicharEnElTpv>,
  { fichaje: QuienFichaAqui; turnoAcabado: boolean }
>({
  nombre: 'fichar_en_el_tpv',
  entrada: entradaFicharEnElTpv,
  enElTpv: 'solo',
  // Repetirlo dice «ya estás fichado» o «no estás fichado»: el estado protege.
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const personaId = contexto.personaId;
    if (personaId === null) throw new FalloDeAplicacion('sin_sesion');
    const aparato = await elAparatoDeLaSesion(contexto);

    if (entrada.que === 'salida') {
      const abiertas = await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.cuenta
         where local_id = ${aparato.localId}::uuid and camarero_id = ${personaId}::uuid
           and liberada_en is null and anulada_en is null
      `;
      if (abiertas.length > 0) {
        if (entrada.pasar_mesas_a === undefined) {
          throw new FalloDeAplicacion('faltan_datos', {
            porque: `Tienes ${String(abiertas.length)} ${abiertas.length === 1 ? 'mesa abierta' : 'mesas abiertas'}: di a quién se las pasas antes de fichar la salida.`,
          });
        }
        await pasarAOtroCamarero.ejecutar(contexto, {
          cuenta_ids: abiertas.map((c) => c.id),
          camarero_id: entrada.pasar_mesas_a,
        });
      }
    }

    await ficharEnElAparato(contexto, aparato, personaId, entrada.que);
    // Quien ficha la salida se va: el aparato vuelve al PIN.
    const turnoAcabado = entrada.que === 'salida';
    if (turnoAcabado) await acabarElTurno(contexto, 'salir');
    return { fichaje: await comoEsta(contexto, personaId, aparato.localId), turnoAcabado };
  },
});

// ═══ Fichar en la caja, sin entrar ═════════════════════════════════════════════

/**
 * **El botón naranja «Fichar» de la caja** (0115; Richi, 25-oct: «la caja la abre siempre
 * un gerente y ahí fichas y sales»): cada uno teclea su PIN y ficha, **sin entrar en la
 * caja**, como en el aparato de fichar de antes (0068). Primero quién es y cómo está, para
 * enseñarle solo lo que toca; después, lo que elige. Son comandos porque apuntan los fallos
 * del PIN, y no se recuerdan: guardarían un PIN acertado.
 */
async function laCajaQueFicha(contexto: Contexto, laLlave: string): Promise<AparatoDelTpv> {
  const aparato = await elAparatoDeLaLlave(contexto, laLlave);
  if (aparato.funcion !== 'caja') {
    throw new FalloDeAplicacion('sin_permiso', {
      porque: 'Se ficha en la caja, o en Estook con el móvil.',
    });
  }
  return aparato;
}

export const quienFichaEnLaCaja = comando<{ llave: string; pin: string }, QuienFichaAqui>({
  nombre: 'quien_ficha_en_la_caja',
  entrada: z.object({ llave, pin: z.string().trim().min(1).max(12) }).strict(),
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCajaQueFicha(contexto, entrada.llave);
    const personaId = await quienEsElPin(contexto, aparato, entrada.pin);
    return comoEsta(contexto, personaId, aparato.localId);
  },
});

export const entradaFicharEnLaCaja = z
  .object({
    llave,
    pin: z.string().trim().min(1).max(12).optional(),
    /**
     * **Fichado sin internet** (T5 · 2 · 2 · 2, 0124): la caja de centro comprobó el PIN al
     * momento, y llega aquí cifrado con la pública de la caja (0070), con cuánto hace.
     */
    pin_cifrado: z
      .string()
      .regex(/^[A-Za-z0-9_-]{300,400}$/, 'No tiene la forma de un PIN cifrado.')
      .optional(),
    que: z.enum(['entrada', 'pausa', 'vuelta', 'salida']),
  })
  .strict()
  .refine((e) => (e.pin === undefined) !== (e.pin_cifrado === undefined), {
    message: 'El PIN, o el PIN cifrado: uno de los dos.',
  });

export const ficharEnLaCaja = comando<
  z.infer<typeof entradaFicharEnLaCaja>,
  QuienFichaAqui | FichajeSinConexion
>({
  nombre: 'fichar_en_la_caja',
  entrada: entradaFicharEnLaCaja,
  sinSesion: true,
  // Repetirlo dice «ya estás fichado» o «no estás fichado»: el estado protege.
  sinRecordar: true,
  // Sin internet ficha la caja de centro, y sube al volver con el PIN cifrado (0124).
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const aparato = await laCajaQueFicha(contexto, entrada.llave);
    // **Lo fichado sin internet**, como en el aparato de fichar (0070): un cifrado vale una
    // vez, se apunta a la hora en que se hizo, y lo que no se pueda apuntar le llega a quien
    // lleva el equipo. Lo de las mesas abiertas ya no se puede mirar: se fichó cuando se fichó.
    if (entrada.pin_cifrado !== undefined) {
      if (contexto.hechoHaceMs === undefined || contexto.hechoHaceMs === null) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Un PIN cifrado es de algo que se fichó sin internet, y eso dice cuánto hace.',
        });
      }
      return loQueSeFichoSinConexion(contexto, aparato, entrada.pin_cifrado, entrada.que);
    }
    if (contexto.hechoHaceMs !== undefined && contexto.hechoHaceMs !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Sin internet, el PIN se guarda cifrado: un PIN tal cual se teclea ahora.',
      });
    }
    const personaId = await quienEsElPin(contexto, aparato, entrada.pin ?? '');
    // Quien se va con mesas abiertas las pasa antes, dentro, a quien se quede.
    if (entrada.que === 'salida') {
      const abiertas = await contexto.sql<{ cuantas: number }[]>`
        select count(*)::int as cuantas from estook.cuenta
         where local_id = ${aparato.localId}::uuid and camarero_id = ${personaId}::uuid
           and liberada_en is null and anulada_en is null
      `;
      const cuantas = abiertas[0]?.cuantas ?? 0;
      if (cuantas > 0) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: `Tienes ${cuantas === 1 ? 'una mesa abierta' : `${String(cuantas)} mesas abiertas`}: entra con tu PIN, pásalas a quien se queda y ficha la salida.`,
        });
      }
    }
    await ficharEnElAparato(contexto, aparato, personaId, entrada.que);
    const suyo = await comoEsta(contexto, personaId, aparato.localId);
    // El último en salir de un local que se cierra ese día (0234): aquí no hay sesión, y no lo ve el
    // despachador.
    if (entrada.que === 'salida') await cerrarLosQueTocan(contexto, aparato.localId);
    return suyo;
  },
});

// ═══ Los PIN del local, para la caja de centro ════════════════════════════════

/**
 * **Los PIN y Aparatos** (T5 · 2 · 2 · 2, decisión 0124; Anexo 3.4): con internet, la caja para
 * Windows recoge quién es cada persona del local —la huella de su PIN, lo que puede hacer y si
 * está fichada— para comprobar sin internet el PIN de cualquiera y dejarle fichar o entrar. Lo
 * guarda en su disco cifrado con la cuenta de Windows.
 *
 * **Solo a la caja de centro que ha permitido un encargado** (0211): que una caja diga en su latido
 * que lo es no basta, porque eso lo puede decir quien tenga la llave de cualquier caja. Las huellas son
 * las de Estook, nunca el PIN; y quien mira el permiso es la función que las lee
 * (`los_pin_del_centro`, en la 0183).
 */
export const losPinDelCentro = comando<{ llave: string }, LosPinDelCentro>({
  nombre: 'los_pin_del_centro',
  entrada: z.object({ llave }).strict(),
  sinSesion: true,
  // Lleva las huellas de los PIN: no se guarda en ninguna tabla, se pide otra vez.
  conSecreto: true,

  async ejecutar(contexto, entrada) {
    const caja = await elAparatoDeLaLlave(contexto, entrada.llave);
    if (caja.funcion !== 'caja') {
      throw new FalloDeAplicacion('sin_permiso', { porque: 'Hace de centro la caja.' });
    }
    return enNombreDelSistema(contexto, async () => {
      // Lo fichado lo da la función, que lo ve: los fichajes son de su dueño.
      const pines = await contexto.sql<
        {
          persona_id: string;
          nombre: string;
          apellidos: string | null;
          huella: string;
          bloqueado_hasta: Date | null;
          dentro_desde: Date | null;
          pausa_desde: Date | null;
        }[]
      >`select persona_id::text as persona_id, nombre, apellidos, huella, bloqueado_hasta,
               dentro_desde, pausa_desde
          from estook.los_pin_del_centro(${caja.terminalId}::uuid)`;
      const niveles = await contexto.sql<{ persona_id: string; codigo: string; nivel: string }[]>`
        select x.persona_id::text as persona_id, p.codigo,
               estook.nivel_de_permiso(x.persona_id, ${caja.localId}::uuid, p.codigo)::text as nivel
          from unnest(${comoLista(pines.map((p) => p.persona_id))}::text::uuid[]) as x(persona_id)
         cross join estook.permiso p
      `;
      const permisos = new Map<string, Record<string, 'ver' | 'ver_y_editar'>>();
      for (const n of niveles) {
        // Los de `sin_acceso` no se envían: lo que no está, no se tiene.
        if (n.nivel === 'sin_acceso' || !esPermiso(n.codigo)) continue;
        permisos.set(n.persona_id, {
          ...(permisos.get(n.persona_id) ?? {}),
          [n.codigo]: n.nivel as 'ver' | 'ver_y_editar',
        });
      }
      return {
        pausasEnUso: caja.pausasEnUso,
        personas: pines.map((p) => {
          const pausa = p.pausa_desde === null ? null : new Date(p.pausa_desde).toISOString();
          const dentro = p.dentro_desde === null ? null : new Date(p.dentro_desde).toISOString();
          return {
            id: p.persona_id,
            nombre: p.apellidos === null ? p.nombre : `${p.nombre} ${p.apellidos.charAt(0)}.`,
            iniciales: inicialesDe(p.nombre),
            huella: p.huella,
            paradoHasta: p.bloqueado_hasta === null ? null : p.bloqueado_hasta.toISOString(),
            permisos: permisos.get(p.persona_id) ?? {},
            fichaje: pausa !== null ? 'en_pausa' : dentro !== null ? 'dentro' : 'fuera',
            desde: pausa ?? dentro,
          };
        }),
      };
    });
  },
});

// ═══ Ajustes del TPV › Aparatos ═══════════════════════════════════════════════

export interface UnAparato {
  readonly id: string;
  readonly nombre: string;
  readonly funcion: FuncionDelAparato;
  readonly dueno: { readonly id: string; readonly nombre: string } | null;
  readonly cajon: { readonly id: string; readonly nombre: string } | null;
  /** Ha latido en los últimos dos minutos. */
  readonly enLinea: boolean;
  readonly vistoEn: string | null;
  readonly version: string | null;
  /** El móvil de alguien que ya no toma nota en el local ya no vale. */
  readonly vale: boolean;
  /** Qué es, según su latido (0124); nulo si una versión de antes no lo dice. */
  readonly sistema: SistemaDelAparato | null;
  /** Cómo llega a la caja de centro, según su último latido (0124). */
  readonly camino: CaminoAlCentro | null;
  /** La caja que hace de centro en el local (la de `elCentroPara`). */
  readonly esElCentro: boolean;
  /** Solo el centro: si va por wifi o por cable. */
  readonly centroPor: 'wifi' | 'cable' | null;
  /** Dice que hace de centro y nadie se lo ha permitido (0211): sale arriba, con «Revisar». */
  readonly pideSerElCentro: boolean;
  /** Quién le permitió ser la caja de centro y cuándo (0211). Sin nombre, ya lo era de antes. */
  readonly permisoDelCentro: { readonly por: string | null; readonly en: string } | null;
  /** La impresora donde saca sus tickets (0145); nula, la de la caja. */
  readonly imprimeEn: string | null;
}

export interface LosAparatos {
  readonly este: string;
  readonly aparatos: readonly UnAparato[];
  readonly cajones: readonly { readonly id: string; readonly nombre: string }[];
  readonly personas: readonly { readonly id: string; readonly nombre: string }[];
  /** De quién puede ser un móvil de reparto (0256). Nulo: todavía no se puede. */
  readonly reparten: readonly { readonly id: string; readonly nombre: string }[] | null;
  /** Las impresoras del local, para elegir dónde saca sus tickets cada aparato (0145). */
  readonly impresoras: readonly { readonly id: string; readonly nombre: string }[];
}

export const losAparatos = consulta<Record<string, never>, LosAparatos>({
  nombre: 'los_aparatos',
  entrada: z.object({}).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  // Los Ajustes del TPV, en la caja (0115).
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    const aparato = await elAparatoDeLaSesion(contexto);
    const hace2 = new Date(contexto.ahora.getTime() - 2 * 60_000).toISOString();
    const seOlvida = new Date(contexto.ahora.getTime() - EL_CENTRO_SE_OLVIDA_MS).toISOString();
    const [filas, cajones, personas, reparten, impresoras] = await Promise.all([
      contexto.sql<
        {
          id: string;
          nombre: string;
          funcion: FuncionDelAparato;
          dueno_id: string | null;
          dueno: string | null;
          cajon_id: string | null;
          cajon: string | null;
          latido: Date | null;
          version: string | null;
          en_linea: boolean;
          vale: boolean;
          sistema: SistemaDelAparato | null;
          camino: CaminoAlCentro | null;
          es_el_centro: boolean;
          centro_por: 'wifi' | 'cable' | null;
          pide_ser_el_centro: boolean;
          permitido_en: string | null;
          permitido_por: string | null;
          imprime_en: string | null;
        }[]
      >`
        with el_centro as (
          select c.id from estook.terminal c
           where c.local_id = ${aparato.localId}::uuid and c.funcion = 'caja' and c.retirado_en is null
             and c.centro_en is not null
             and (to_jsonb(c) ->> 'centro_permitido_en' is not null
                  or not (to_jsonb(c) ? 'centro_permitido_en'))
             and c.centro_visto_en > ${seOlvida}::timestamptz
           order by c.centro_visto_en desc
           limit 1
        )
        select t.id::text as id, t.nombre, t.funcion,
               t.persona_id::text as dueno_id, d.nombre as dueno,
               t.cajon_id::text as cajon_id, c.nombre as cajon,
               coalesce(t.ultimo_latido_en, t.ultimo_uso_en) as latido,
               t.version_de_la_app as version,
               coalesce(t.ultimo_latido_en > ${hace2}::timestamptz, false) as en_linea,
               (t.persona_id is null
                -- Lo mismo que mira su llave (aparato_por_llave).
                or (d.activa and estook.nivel_de_permiso(
                      t.persona_id, t.local_id,
                      case when t.funcion = 'reparto' then 'accion.cobrar' else 'accion.tomar_nota' end
                    ) <> 'sin_acceso')
               ) as vale,
               t.sistema, t.camino_al_centro as camino,
               exists (select 1 from el_centro e where e.id = t.id) as es_el_centro,
               t.centro_por, t.imprime_en::text as imprime_en,
               (t.funcion = 'caja' and t.centro_en is not null
                and t.centro_visto_en > ${seOlvida}::timestamptz
                and to_jsonb(t) ? 'centro_permitido_en'
                and to_jsonb(t) ->> 'centro_permitido_en' is null) as pide_ser_el_centro,
               to_jsonb(t) ->> 'centro_permitido_en' as permitido_en,
               q.nombre as permitido_por
          from estook.terminal t
          -- Se saca del texto antes de buscar por él (lección 366): si no, se lee a las personas de todos los
          -- restaurantes (0225). Del texto, para que la API valga también sin la 0183.
          left join lateral (
            select (to_jsonb(t) ->> 'centro_permitido_por')::uuid as id offset 0
          ) permitio on true
          left join estook.persona q on q.id = permitio.id
          left join estook.persona d on d.id = t.persona_id
          left join estook.cajon c on c.id = t.cajon_id
         where t.local_id = ${aparato.localId}::uuid and t.retirado_en is null
         order by (t.id = ${aparato.terminalId}::uuid) desc,
                  array_position(array['caja', 'comandero', 'cocina', 'barra', 'reparto', 'fichar', 'appcc'], t.funcion),
                  t.nombre
      `,
      contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.cajon
         where local_id = ${aparato.localId}::uuid and retirado_en is null order by nombre
      `,
      quienesTomanNota(contexto, aparato.localId),
      quienesReparten(contexto, aparato.localId),
      contexto.sql<{ id: string; nombre: string }[]>`
        select id::text as id, nombre from estook.impresora
         where local_id = ${aparato.localId}::uuid and retirada_en is null order by nombre
      `,
    ]);
    return {
      este: aparato.terminalId,
      aparatos: filas.map((f) => ({
        id: f.id,
        nombre: f.nombre,
        funcion: f.funcion,
        dueno: f.dueno_id === null ? null : { id: f.dueno_id, nombre: f.dueno ?? '' },
        cajon: f.cajon_id === null ? null : { id: f.cajon_id, nombre: f.cajon ?? '' },
        enLinea: f.en_linea,
        vistoEn: f.latido === null ? null : new Date(f.latido).toISOString(),
        version: f.version,
        vale: f.vale,
        sistema: f.sistema,
        camino: f.camino,
        esElCentro: f.es_el_centro,
        centroPor: f.es_el_centro ? f.centro_por : null,
        pideSerElCentro: f.pide_ser_el_centro,
        permisoDelCentro:
          f.permitido_en === null
            ? null
            : { por: f.permitido_por, en: new Date(f.permitido_en).toISOString() },
        imprimeEn: f.imprime_en,
      })),
      cajones,
      personas,
      reparten,
      impresoras,
    };
  },
});

export const entradaCambiarAparato = z.object({ terminal_id: id, ...queSera }).strict();

export const cambiarAparato = comando<
  z.infer<typeof entradaCambiarAparato>,
  { terminalId: string }
>({
  nombre: 'cambiar_aparato',
  entrada: entradaCambiarAparato,
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    const preparado = await prepararLoQueSera(contexto, aparato.localId, entrada);
    const deAntes = await contexto.sql<{ funcion: string; persona_id: string | null }[]>`
      select funcion, persona_id::text as persona_id from estook.terminal
       where id = ${entrada.terminal_id}::uuid and local_id = ${aparato.localId}::uuid
         and retirado_en is null for update
    `;
    // **Cambiarle el nombre no acaba el reparto de quien está en la calle** (0256): su llave sigue si el
    // aparato es lo mismo y de la misma persona.
    const sigueSiendoLoMismo =
      deAntes[0]?.funcion === entrada.funcion && deAntes[0].persona_id === preparado.personaId;
    const filas = await contexto.sql<{ id: string }[]>`
      update estook.terminal
         set nombre = ${entrada.nombre}, funcion = ${entrada.funcion},
             persona_id = ${preparado.personaId}::uuid, cajon_id = ${preparado.cajonId}::uuid
       where id = ${entrada.terminal_id}::uuid and local_id = ${aparato.localId}::uuid
         and retirado_en is null
      returning id::text as id
    `;
    if (filas.length === 0) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese aparato ya no está vinculado.' });
    }
    // Si deja de ser una caja, deja de ser la de centro: si vuelve a serlo, lo pide otra vez (0211).
    if (entrada.funcion !== 'caja' && (await elCentroPidePermiso(contexto))) {
      await yaNoEsElCentro(contexto, aparato.localId, entrada.terminal_id);
    }
    // Si cambia lo que es, quien estaba dentro vuelve a teclear su PIN.
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.turno_del_operador
           set hasta = now(), por_que_acabo = 'otro_operador'
         where terminal_id = ${entrada.terminal_id}::uuid and hasta is null
           and id <> ${contexto.sesion?.id ?? null}::uuid
           -- Con to_jsonb: la API puede desplegarse antes que la 0212.
           and not (${sigueSiendoLoMismo}::boolean
                    and coalesce(to_jsonb(turno_del_operador) ->> 'solo_reparto', 'false') = 'true')
      `,
    );
    await apuntar(
      contexto,
      aparato.organizacionId,
      'cambiar',
      entrada.terminal_id,
      aparato.localId,
      {
        nombre: entrada.nombre,
        funcion: entrada.funcion,
      },
    );
    return { terminalId: entrada.terminal_id };
  },
});

/**
 * **Dónde saca sus tickets un aparato** (0145; Richi, 11-nov): un comandero con impresora propia, o una
 * en la sala, saca allí los tickets de lo que cobra en la mesa. Sin elegir, la de la caja.
 */
export const elegirDondeImprime = comando<
  { terminal_id: string; impresora_id: string | null },
  { readonly terminalId: string }
>({
  nombre: 'elegir_donde_imprime',
  entrada: z.object({ terminal_id: id, impresora_id: id.nullable() }).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    if (entrada.impresora_id !== null) {
      const hay = await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.impresora
         where id = ${entrada.impresora_id}::uuid and local_id = ${aparato.localId}::uuid
           and retirada_en is null
      `;
      if (hay.length === 0) {
        throw new FalloDeAplicacion('no_existe', { porque: 'Esa impresora ya no está.' });
      }
    }
    const filas = await contexto.sql<{ id: string }[]>`
      update estook.terminal set imprime_en = ${entrada.impresora_id}::uuid
       where id = ${entrada.terminal_id}::uuid and local_id = ${aparato.localId}::uuid
         and retirado_en is null
      returning id::text as id
    `;
    if (filas.length === 0) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese aparato ya no está vinculado.' });
    }
    await apuntar(
      contexto,
      aparato.organizacionId,
      'cambiar',
      entrada.terminal_id,
      aparato.localId,
      {
        imprime_en: entrada.impresora_id,
      },
    );
    return { terminalId: entrada.terminal_id };
  },
});

/** Si la 0183 ya está puesta: la API puede desplegarse antes que la migración (lección 225). */
async function elCentroPidePermiso(contexto: Contexto): Promise<boolean> {
  const filas = await contexto.sql<{ si: boolean }[]>`
    select exists (
      select 1 from pg_catalog.pg_attribute
       where attrelid = 'estook.terminal'::regclass and attname = 'centro_permitido_en'
         and not attisdropped
    ) as si
  `;
  return filas[0]?.si === true;
}

/** Le quita el permiso a ese aparato o, sin decir cuál, a la que lo tuviera en el local. */
async function yaNoEsElCentro(
  contexto: Contexto,
  localId: string,
  terminalId: string | null,
): Promise<number> {
  const filas = await contexto.sql<{ id: string }[]>`
    update estook.terminal set centro_permitido_en = null, centro_permitido_por = null
     where local_id = ${localId}::uuid and centro_permitido_en is not null
       and (${terminalId}::uuid is null or id = ${terminalId}::uuid)
    returning id::text as id
  `;
  return filas.length;
}

/** El aparato, vivo y de este local. Si no, «ya no está vinculado». */
async function elDeEsteLocal(contexto: Contexto, localId: string, terminalId: string) {
  const filas = await contexto.sql<{ funcion: FuncionDelAparato; lo_dice: boolean }[]>`
    select funcion, centro_en is not null as lo_dice from estook.terminal
     where id = ${terminalId}::uuid and local_id = ${localId}::uuid and retirado_en is null
  `;
  const fila = filas[0];
  if (fila === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Ese aparato ya no está vinculado.' });
  }
  return fila;
}

/**
 * **Permitir que una caja sea la de centro** (0211; maqueta aprobada el 23-dic): guarda los PIN del
 * equipo, cifrados, y los demás aparatos se conectan a ella. Una sola vez, y solo hay una: la que lo
 * fuera deja de serlo. Se permite a la que lo pide, que es la que ha dicho dónde escucha.
 */
export const permitirLaCajaDeCentro = comando<
  { terminal_id: string },
  { readonly terminalId: string }
>({
  nombre: 'permitir_la_caja_de_centro',
  entrada: z.object({ terminal_id: id }).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    const cual = await elDeEsteLocal(contexto, aparato.localId, entrada.terminal_id);
    if (cual.funcion !== 'caja' || !cual.lo_dice || !(await elCentroPidePermiso(contexto))) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Ese aparato no pide ser la caja de centro.',
      });
    }
    // Dos encargados a la vez: de uno en uno, y se queda la del último.
    await deUnoEnUno(contexto, 'centro', aparato.localId);
    await yaNoEsElCentro(contexto, aparato.localId, null);
    await contexto.sql`
      update estook.terminal
         set centro_permitido_en = ${contexto.ahora.toISOString()}::timestamptz,
             centro_permitido_por = ${contexto.personaId}::uuid
       where id = ${entrada.terminal_id}::uuid and local_id = ${aparato.localId}::uuid
         and retirado_en is null
    `;
    await apuntar(
      contexto,
      aparato.organizacionId,
      'cambiar',
      entrada.terminal_id,
      aparato.localId,
      { caja_de_centro: true },
    );
    return { terminalId: entrada.terminal_id };
  },
});

/** **Quitarle a una caja ser la de centro** (0211): deja de recibir los PIN y los demás no van a ella. */
export const quitarLaCajaDeCentro = comando<
  { terminal_id: string },
  { readonly terminalId: string }
>({
  nombre: 'quitar_la_caja_de_centro',
  entrada: z.object({ terminal_id: id }).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    await elDeEsteLocal(contexto, aparato.localId, entrada.terminal_id);
    const quitada =
      (await elCentroPidePermiso(contexto)) &&
      (await yaNoEsElCentro(contexto, aparato.localId, entrada.terminal_id)) > 0;
    if (quitada) {
      await apuntar(
        contexto,
        aparato.organizacionId,
        'cambiar',
        entrada.terminal_id,
        aparato.localId,
        { caja_de_centro: false },
      );
    }
    return { terminalId: entrada.terminal_id };
  },
});

export const desvincularAparato = comando<
  { terminal_id: string },
  { terminalId: string; eraEste: boolean }
>({
  nombre: 'desvincular_aparato',
  entrada: z.object({ terminal_id: id }).strict(),
  exige: 'accion.vincular_aparatos',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    const filas = await contexto.sql<{ id: string }[]>`
      update estook.terminal
         set retirado_en = ${contexto.ahora.toISOString()}::timestamptz,
             retirado_por = ${contexto.personaId}::uuid
       where id = ${entrada.terminal_id}::uuid and local_id = ${aparato.localId}::uuid
         and retirado_en is null
      returning id::text as id
    `;
    if (filas.length === 0) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Ese aparato ya no estaba vinculado.' });
    }
    // **Deja de valer en la petición siguiente**: su llave ya no resuelve, y su turno se cierra.
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.turno_del_operador
           set hasta = now(), por_que_acabo = 'desvinculado'
         where terminal_id = ${entrada.terminal_id}::uuid and hasta is null
      `,
    );
    await apuntar(
      contexto,
      aparato.organizacionId,
      'desvincular',
      entrada.terminal_id,
      aparato.localId,
      null,
    );
    return { terminalId: entrada.terminal_id, eraEste: entrada.terminal_id === aparato.terminalId };
  },
});

// ═══ Ajustes del TPV › PIN y bloqueo ══════════════════════════════════════════

export const entradaPinYBloqueo = z
  .object({
    minutos: z
      .number()
      .int()
      .min(LIMITES_DEL_BLOQUEO.minutos.desde)
      .max(LIMITES_DEL_BLOQUEO.minutos.hasta),
    al_cobrar: z.boolean(),
    personal_minutos: z
      .number()
      .int()
      .min(LIMITES_DEL_BLOQUEO.personalMinutos.desde)
      .max(LIMITES_DEL_BLOQUEO.personalMinutos.hasta),
    solo_entra_quien_ficha: z.boolean(),
  })
  .strict();

export const guardarPinYBloqueo = comando<z.infer<typeof entradaPinYBloqueo>, AjustesDelBloqueo>({
  nombre: 'guardar_pin_y_bloqueo',
  entrada: entradaPinYBloqueo,
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const aparato = await elAparatoDeLaSesion(contexto);
    await contexto.sql`
      insert into estook.ajustes_del_tpv
        (local_id, bloqueo_minutos, bloqueo_al_cobrar, bloqueo_personal_minutos,
         solo_entra_quien_ficha, cambiado_por, cambiado_en)
      values (${aparato.localId}::uuid, ${entrada.minutos}, ${entrada.al_cobrar},
              ${entrada.personal_minutos}, ${entrada.solo_entra_quien_ficha},
              ${contexto.personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      on conflict (local_id) do update
        set bloqueo_minutos = excluded.bloqueo_minutos,
            bloqueo_al_cobrar = excluded.bloqueo_al_cobrar,
            bloqueo_personal_minutos = excluded.bloqueo_personal_minutos,
            solo_entra_quien_ficha = excluded.solo_entra_quien_ficha,
            cambiado_por = excluded.cambiado_por,
            cambiado_en = excluded.cambiado_en
    `;
    await contexto.sql`
      select estook.anotar(
        ${aparato.organizacionId}::uuid, 'cambiar', 'ajustes_del_tpv', ${aparato.localId},
        ${aparato.localId}::uuid, null, ${JSON.stringify(entrada)}::text::jsonb, null
      )
    `;
    return losAjustesDelBloqueo(contexto, aparato.localId);
  },
});
