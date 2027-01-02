import {
  CREDITOS_DE_FOGON,
  CUPO_DE_GESTION,
  PARTE_DEL_MES_AL_DIA,
  POR_QUE_NO_HABLA,
  cabeEnGestion,
  cabeEnLosTopes,
  costeEnMicroEuros,
  creditosDelPlan,
  esDeGestion,
  fechaEnElLocal,
  fechaEnLetra,
  masMeses,
  queGastaEnGestion,
  fechaOperativa,
  type CodigoDePlan,
  type LoGastado,
  type LoGastadoEnGestion,
  type QueSeLePide,
} from '@estook/dominio';
import { FogonNoContesta, type ModeloDeFogon, type PeticionAFogon } from '../ia/modelo.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { elPlanDelLocal } from './pago.ts';
import { FalloDeAplicacion, falloQueSeGuarda, type Contexto } from './contrato.ts';

/**
 * El motor de Fogón (Fogón 1 · 1, decisión 0097).
 *
 * Todo lo que pide algo al modelo pasa por aquí, y aquí se cumplen las reglas que
 * Richi puso el 18-oct y las que ya estaban escritas:
 *
 *   1. **Si está encendido**: el interruptor general y el del cliente (los dos del
 *      admin), y la clave del servidor. Si no, se dice por qué, y no se gasta nada.
 *   2. **Si cabe en los topes**: créditos del día y del mes, y euros del día y del
 *      mes, **de todo el local**. Se mira antes de llamar: lo que no cabe no se gasta.
 *      Y se mira con el local bloqueado, para que dos pestañas a la vez no se pasen
 *      del tope entre las dos (como el contador de Google).
 *   3. **Cada llamada se apunta** con sus tokens y lo que costó, en la misma
 *      transacción. Si el modelo falla, se deshace todo y no cuenta: no se cobra.
 *
 * El resumen que lee el modelo lo arma `fogon-resumen.ts`, en el servidor (0023).
 */

export interface FogonDeLaSesion {
  readonly modelo: ModeloDeFogon;
  readonly organizacionId: string;
  readonly localId: string;
  readonly creditosDelMes: number;
  /** El plan de gestión cuenta fotos y preguntas, y no créditos (0231). */
  readonly enGestion: boolean;
}

export type ComoEstaFogon =
  | { readonly habla: true; readonly creditosDelMes: number; readonly enGestion: boolean }
  | {
      readonly habla: false;
      readonly porque: 'sin_clave' | 'apagado_general' | 'apagado_cliente' | 'sin_local';
    };

/** Lo que se le dice a la persona cuando Fogón no habla, por cada motivo. */
export const POR_QUE_ESTA_APAGADO = {
  sin_clave: 'Fogón todavía no está conectado: falta su clave en el servidor.',
  apagado_general: 'Fogón está apagado ahora mismo. Vuelve en un rato.',
  apagado_cliente: 'Fogón todavía no está encendido en tu negocio.',
  sin_local: 'Elige un local para hablar con Fogón.',
} as const;

/** Si Fogón habla aquí, y con cuántos créditos al mes. Sin gastar nada. */
export async function comoEstaFogon(contexto: Contexto): Promise<ComoEstaFogon> {
  const { sesion } = contexto;
  if (sesion?.localId == null || sesion.organizacionId == null) {
    return { habla: false, porque: 'sin_local' };
  }
  const filas = await contexto.sql<{ como: string; plan: string | null; de_la_casa: boolean }[]>`
    select como, plan, de_la_casa from estook.como_esta_fogon(${sesion.organizacionId}::uuid)
  `;
  const fila = filas[0];
  if (fila === undefined) return { habla: false, porque: 'apagado_cliente' };
  if (fila.como === 'apagado_general') return { habla: false, porque: 'apagado_general' };
  if (fila.como !== 'encendido') return { habla: false, porque: 'apagado_cliente' };
  // Los créditos son los del plan de este local (0286).
  const suyo = await elPlanDelLocal(contexto, {
    organizacionId: sesion.organizacionId,
    localId: sesion.localId,
  });
  const plan = suyo === null ? fila.plan : suyo.plan;
  // La clave, lo último: con Fogón encendido y sin clave es cosa nuestra, y se dice.
  if (contexto.fogon == null) return { habla: false, porque: 'sin_clave' };
  return {
    habla: true,
    creditosDelMes: creditosDelPlan(plan, fila.de_la_casa),
    enGestion: esDeGestion({
      plan: plan as CodigoDePlan | null,
      deLaCasa: fila.de_la_casa,
      esEjemplo: false,
    }),
  };
}

/** Lo gastado en el local hoy y este mes. Ceros si todavía no hay nada. */
export async function loGastadoEnElLocal(contexto: Contexto, localId: string): Promise<LoGastado> {
  const filas = await contexto.sql<
    {
      creditos_hoy: number;
      creditos_mes: number;
      micro_euros_hoy: string | number;
      micro_euros_mes: string | number;
    }[]
  >`
    select creditos_hoy, creditos_mes, micro_euros_hoy, micro_euros_mes
      from estook.lo_gastado_en_fogon(${localId}::uuid)
  `;
  const fila = filas[0];
  return {
    creditosHoy: fila?.creditos_hoy ?? 0,
    creditosMes: fila?.creditos_mes ?? 0,
    microEurosHoy: Number(fila?.micro_euros_hoy ?? 0),
    microEurosMes: Number(fila?.micro_euros_mes ?? 0),
  };
}

/** Lo que le queda a un local, para enseñarlo en Fogón. */
export interface LoQueQueda {
  readonly hoy: number;
  readonly mes: number;
  readonly delMes: number;
  /** En el plan de gestión, lo que manda: lo usado este mes y lo que hay (0231). */
  readonly gestion?: {
    readonly fotos: { readonly usadas: number; readonly de: number };
    readonly preguntas: { readonly usadas: number; readonly de: number };
  };
}

/** Lo gastado este mes en un local con el plan de gestión. */
async function loGastadoEnGestion(
  contexto: Contexto,
  localId: string,
): Promise<LoGastadoEnGestion> {
  const [fila] = await contexto.sql<
    { fotos: number; preguntas: number; micro_euros: string | number }[]
  >`select fotos, preguntas, micro_euros from estook.lo_gastado_en_gestion(${localId}::uuid)`;
  return {
    fotos: fila?.fotos ?? 0,
    preguntas: fila?.preguntas ?? 0,
    microEuros: Number(fila?.micro_euros ?? 0),
  };
}

function loQueQuedaEnGestion(gastado: LoGastadoEnGestion): LoQueQueda {
  const { fotos, preguntas } = CUPO_DE_GESTION;
  const quedan = Math.max(0, preguntas - gastado.preguntas);
  return {
    hoy: quedan,
    mes: quedan,
    delMes: preguntas,
    gestion: {
      fotos: { usadas: gastado.fotos, de: fotos },
      preguntas: { usadas: gastado.preguntas, de: preguntas },
    },
  };
}

/** Lo que le queda al local, según cómo cuente su plan. Sin gastar nada. */
export async function loQueLeQueda(
  contexto: Contexto,
  localId: string,
  como: { readonly creditosDelMes: number; readonly enGestion: boolean },
): Promise<LoQueQueda> {
  return como.enGestion
    ? loQueQuedaEnGestion(await loGastadoEnGestion(contexto, localId))
    : loQueQueda(await loGastadoEnElLocal(contexto, localId), como.creditosDelMes);
}

/** Por qué no cabe, con el día en que vuelven y qué hacer mientras. */
async function noCabeEnGestion(
  contexto: Contexto,
  localId: string,
  porque: NonNullable<ReturnType<typeof cabeEnGestion>>,
): Promise<FalloDeAplicacion> {
  const [local] = await contexto.sql<{ zona_horaria: string }[]>`
    select zona_horaria from estook.local where id = ${localId}::uuid
  `;
  const hoy = fechaEnElLocal(contexto.ahora, local?.zona_horaria ?? 'Europe/Madrid');
  const vuelve = fechaEnLetra(masMeses(fechaOperativa(`${hoy.slice(0, 7)}-01`), 1)).replace(
    / de \d+$/,
    '',
  );
  const que = {
    sin_fotos: `Ya has hecho las ${String(CUPO_DE_GESTION.fotos)} fotos de este mes. Vuelven el ${vuelve}. Mientras, todo se puede apuntar a mano, sin límite.`,
    sin_preguntas: `Ya has hecho las ${String(CUPO_DE_GESTION.preguntas)} preguntas de este mes. Vuelven el ${vuelve}.`,
    tope_de_euros_mes: `Fogón ha llegado a su tope de este mes en este local. Vuelve el ${vuelve}. Mientras, todo se puede apuntar a mano, sin límite.`,
  }[porque];
  return new FalloDeAplicacion('faltan_datos', { porque: que, motivo: porque });
}

export function loQueQueda(gastado: LoGastado, creditosDelMes: number): LoQueQueda {
  const alDia = Math.floor(creditosDelMes / PARTE_DEL_MES_AL_DIA);
  return {
    hoy: Math.max(0, alDia - gastado.creditosHoy),
    mes: Math.max(0, creditosDelMes - gastado.creditosMes),
    delMes: creditosDelMes,
  };
}

/** Fogón, o el motivo por el que no habla, dicho para una persona. */
export async function elFogonDeLaSesion(contexto: Contexto): Promise<FogonDeLaSesion> {
  const como = await comoEstaFogon(contexto);
  if (!como.habla) {
    throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_ESTA_APAGADO[como.porque] });
  }
  const { sesion } = contexto;
  const modelo = contexto.fogon;
  if (sesion?.localId == null || sesion.organizacionId == null || modelo == null) {
    throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_ESTA_APAGADO.sin_local });
  }
  return {
    modelo,
    organizacionId: sesion.organizacionId,
    localId: sesion.localId,
    creditosDelMes: como.creditosDelMes,
    enGestion: como.enGestion,
  };
}

/** Lo que se apunta de una llamada, además de lo que dice el modelo. */
export interface LoQueSeApunta {
  readonly donde: string | null;
  readonly pregunta: string | null;
  /** El sello del resumen (0023): de qué local, a qué hora y cuántas letras. */
  readonly sello: Record<string, unknown>;
  /** La revisión de noche (0098): la lanza el reloj, y no se apunta a nadie. */
  readonly sinPersona?: boolean;
  /** Si se ha podido leer. En el plan de gestión, una foto que no se lee no se cuenta (0231). */
  readonly seLee?: (texto: string) => boolean;
}

export interface LoQueContesta {
  readonly texto: string;
  readonly queda: LoQueQueda;
  /** Lo que de verdad vio al buscar en internet (0104): un enlace que no esté, inventado. */
  readonly enlacesVistos?: readonly string[];
}

/**
 * Pedirle algo a Fogón: comprueba, llama, apunta. Lo que gasta sale de lo que se pide
 * (`CREDITOS_DE_FOGON`), nunca de lo que diga el cliente.
 */
export async function pedirAFogon(
  contexto: Contexto,
  fogon: FogonDeLaSesion,
  que: QueSeLePide,
  peticion: PeticionAFogon,
  apunte: LoQueSeApunta,
): Promise<LoQueContesta> {
  const creditos = CREDITOS_DE_FOGON[que];

  // 0023, regla uno: el resumen es del local de la sesión, o no se manda.
  if (apunte.sello['localId'] !== fogon.localId) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque: 'Has cambiado de local mientras preguntabas. Vuelve a preguntar.',
    });
  }

  // De una en una por local, hasta acabar la transacción: así el tope no se pasa.
  await contexto.sql`select pg_advisory_xact_lock(hashtext(${`fogon:${fogon.localId}`}))`;
  const gastado = await loGastadoEnElLocal(contexto, fogon.localId);
  const enGestion = fogon.enGestion ? await loGastadoEnGestion(contexto, fogon.localId) : null;
  const gasta = queGastaEnGestion(que, peticion.fotos?.length ?? 1);
  if (enGestion !== null) {
    const noCabe = cabeEnGestion(enGestion, gasta);
    if (noCabe !== null) throw await noCabeEnGestion(contexto, fogon.localId, noCabe);
  } else {
    const noCabe = cabeEnLosTopes(gastado, fogon.creditosDelMes, creditos);
    if (noCabe !== null) {
      throw new FalloDeAplicacion('faltan_datos', { porque: POR_QUE_NO_HABLA[noCabe] });
    }
  }

  let respuesta;
  try {
    respuesta = await fogon.modelo.pedir(peticion);
  } catch (fallo) {
    if (fallo instanceof FogonNoContesta) {
      // El motivo de verdad, a los registros y a Sentry: a la persona, una frase.
      await apuntarUnFallo(fallo, {
        mensaje: 'Fogón no ha contestado',
        correlacionId: contexto.correlacionId,
        extra: { estado: fallo.estado, tipo: fallo.tipo, que },
      });
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          fallo.estado === 429 || fallo.estado === 529
            ? 'Fogón está muy ocupado ahora mismo. Prueba otra vez en un minuto.'
            : 'Fogón no ha podido contestar. No se ha gastado nada: prueba otra vez en un rato.',
      });
    }
    throw fallo;
  }
  const coste = costeEnMicroEuros(respuesta.modelo, respuesta.tokens);
  const seLee =
    !respuesta.rechazada && respuesta.texto !== '' && (apunte.seLee?.(respuesta.texto) ?? true);
  const contadas = { fotos: seLee ? gasta.fotos : 0, preguntas: gasta.preguntas };
  const fila = {
    id: crypto.randomUUID(),
    organizacion_id: fogon.organizacionId,
    local_id: fogon.localId,
    persona_id: apunte.sinPersona === true ? null : contexto.personaId,
    que,
    donde: apunte.donde,
    pregunta: apunte.pregunta,
    sello: apunte.sello,
    modelo: respuesta.modelo,
    tokens_entrada: respuesta.tokens.entrada,
    tokens_cache_leidos: respuesta.tokens.cacheLeidos,
    tokens_cache_escritos: respuesta.tokens.cacheEscritos,
    tokens_salida: respuesta.tokens.salida,
    busquedas_en_internet: respuesta.tokens.busquedas ?? 0,
    coste_micro_euros: coste,
    creditos,
    hecha_en: contexto.ahora.toISOString(),
    // Sin la 0197 no están esas columnas, y no estorban: se apunta lo demás.
    ...(enGestion === null ? {} : contadas),
  };
  await contexto.sql`
    insert into estook.llamada_a_fogon
    select f.* from jsonb_populate_record(
      null::estook.llamada_a_fogon, ${JSON.stringify(fila)}::text::jsonb) f
  `;

  // **Lo contestado se cuenta aunque no sirva** (auditoría del 20-oct): Anthropic lo
  // cobra igual. Antes, un rechazo o una respuesta que no se entendía deshacía la
  // transacción con el apunte dentro, y no contaba para el tope del local.
  if (respuesta.rechazada || respuesta.texto === '') {
    throw falloQueSeGuarda('faltan_datos', {
      porque: 'Fogón no ha sabido contestar a eso. Prueba a decirlo de otra forma.',
    });
  }
  // Si no le ha cabido todo, lo ordenado está a medias: no se rellena nada con eso (0199).
  if (respuesta.cortada && peticion.forma !== undefined) {
    throw falloQueSeGuarda('faltan_datos', {
      porque: 'Es demasiado largo para leerlo de una vez. Prueba por partes.',
    });
  }

  const despues: LoGastado = {
    creditosHoy: gastado.creditosHoy + creditos,
    creditosMes: gastado.creditosMes + creditos,
    microEurosHoy: gastado.microEurosHoy + coste,
    microEurosMes: gastado.microEurosMes + coste,
  };
  return {
    texto: respuesta.texto,
    queda:
      enGestion === null
        ? loQueQueda(despues, fogon.creditosDelMes)
        : loQueQuedaEnGestion({
            fotos: enGestion.fotos + contadas.fotos,
            preguntas: enGestion.preguntas + contadas.preguntas,
            microEuros: enGestion.microEuros + coste,
          }),
    ...(respuesta.enlacesVistos === undefined ? {} : { enlacesVistos: respuesta.enlacesVistos }),
  };
}

/** El JSON de un texto, o nada si no lo es. */
export function enJson(texto: string): unknown {
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Lo que contesta el modelo cuando se le pide un JSON (salida estructurada). Si no se
 * deja leer, se dice: no se rellena nada a medias.
 */
export function leerElJson(texto: string): unknown {
  const leido = enJson(texto);
  if (leido === undefined) {
    // Con lo gastado apuntado: la llamada ya está hecha (auditoría del 20-oct).
    throw falloQueSeGuarda('faltan_datos', {
      porque:
        'Fogón ha contestado algo que no se entiende. No se ha rellenado nada: prueba otra vez.',
    });
  }
  return leido;
}

/**
 * Por qué no contesta el modelo, dicho para Richi (0097): lo que enseña «Probar la
 * conexión» en el admin. Sale del código y del tipo de error que da Anthropic.
 */
export function porQueNoContesta(fallo: FogonNoContesta): string {
  const dice = fallo.detalle.toLowerCase();
  if (fallo.estado === 401 || fallo.tipo === 'authentication_error') {
    return 'La clave no vale. Cópiala otra vez de Anthropic y ponla en Supabase como AI_API_KEY, sin espacios.';
  }
  if (dice.includes('credit balance') || dice.includes('billing')) {
    return 'La cuenta de Anthropic no tiene saldo disponible. Mira en su web, en facturación, que el pago esté hecho y en la misma organización que la clave.';
  }
  if (fallo.estado === 403 || fallo.tipo === 'permission_error') {
    return 'La clave no tiene permiso para usar el modelo. Mira en Anthropic que la clave sea de la organización con saldo.';
  }
  if (fallo.estado === 404 || fallo.tipo === 'not_found_error') {
    return 'El modelo no existe con ese nombre. Quita AI_MODELO_RAPIDO de Supabase (sin él, usa claude-haiku-5-5).';
  }
  if (fallo.estado === 429 || fallo.tipo === 'rate_limit_error') {
    return 'Anthropic frena: o se ha llegado al límite de gasto del mes, o a su límite de peticiones. Mira los límites en su web.';
  }
  if (fallo.estado === 529 || fallo.tipo === 'overloaded_error' || (fallo.estado ?? 0) >= 500) {
    return 'Anthropic está saturado ahora mismo. Prueba otra vez en unos minutos.';
  }
  if (fallo.estado === 400 || fallo.tipo === 'invalid_request_error') {
    return 'Anthropic no acepta la petición tal como va: es cosa nuestra. Pásale el detalle de abajo a la IA.';
  }
  return 'No se ha podido llegar a Anthropic desde el servidor. Pásale el detalle de abajo a la IA.';
}
