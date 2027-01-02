import { seAceptaLoHecho, type CodigoDeError } from '@estook/dominio';
import type { Permiso } from '@estook/permisos';
import type { SesionViva } from '../infraestructura/postgres.ts';
import { FalloDeAplicacion, type Contexto, type Puertas } from './contrato.ts';
import { catalogo } from './catalogo.ts';
import { reaccionar } from './reacciones.ts';
import { laFirmaEsDeStripe } from '../infraestructura/stripe.ts';
import {
  cerrarLosQueTocan,
  porQueNoPasaElLocalCerrado,
  siEsDeCuandoEstabaAbierto,
} from './cerrar-un-local.ts';
import { aplicarElAviso } from './el-aviso-de-stripe.ts';
import { enNombreDelSistema, porQueNoPasaElPago } from './pago.ts';
import { atenderElPago } from './cobrar-lo-online.ts';
import { losPagosPorAtender } from './pagos-online.ts';
import {
  comoVaElReloj,
  esElReloj,
  latidoDelMovil,
  latir,
  type ComoVaEstook,
  type LoQueHizoElReloj,
} from './reloj.ts';
import { dejoCorreos, dejoMoviles, mandarLosCorreosDeLosAvisos } from './avisos.ts';
import { losDeDespues } from './las-condiciones.ts';
import { mandarLoDelMovil, type LoQueHizoElMovil } from './al-movil.ts';
import { darLosToques } from './al-segundo.ts';
import { mirandoLoQueCambia, tocarLoQueCambia } from './la-carta-avisa.ts';
import { dejoAlgoPorDecir } from './por-decir-a-las-plataformas.ts';
import { apuntarUnFallo } from '../infraestructura/fallos.ts';
import { laBaseNoContesta } from '../infraestructura/la-base-no-contesta.ts';
import {
  aplicarElAvisoDeVerifacti,
  elSecretoDeLosAvisos,
  laFirmaEsDeVerifacti,
  ESPERA_DEL_PAPEL_MS,
  loQueHayQueMandar,
  mandarLosDocumentos,
  oTarde,
  repasarLosDocumentos,
  type EnUnaTransaccion,
} from './emitir.ts';
import { mandarLoPedido } from './pide-tu-factura.ts';
import {
  aplicarElAvisoDeTapaya,
  esDeTapaya,
  leerElAvisoDeTapaya,
  type LoQueHizoElAviso,
} from './cobro-con-tarjeta.ts';

import { leerElAviso as leerElAvisoDeGlovo } from '../infraestructura/glovo.ts';
import {
  apuntarElAvisoDeGlovo,
  apuntarElFalloDelAvisoDeGlovo,
  atenderElAvisoDeGlovo,
  decirloAGlovo,
  hayGlovoEnLaBase,
  losAvisosDeGlovoSinAtender,
  type TipoDeAvisoDeGlovo,
} from './glovo.ts';
import { leerElAvisoDeUber } from '../infraestructura/uber.ts';
import {
  apuntarElAvisoDeUber,
  apuntarElFalloDelAviso,
  atenderElAvisoDeUber,
  decirLosListos,
  hayUberEnLaBase,
  laVueltaDeUber,
  losAvisosSinAtender,
} from './uber-eats.ts';
import { ponerAlDiaLoAgotadoEnUber } from './la-carta-en-uber.ts';

export type { LoQueHizoElMovil } from './al-movil.ts';

/**
 * El despachador (M2, con las puertas de M4).
 *
 * Aquí vive la orquestación: abrir la transacción, mirar la idempotencia,
 * ejecutar el caso de uso y anotar el resultado. Es el corazón de M2.
 *
 * **No conoce Postgres.** Recibe sus puertos desde fuera, así que la capa de
 * aplicación habla con contratos y no con una base de datos concreta, tal como
 * pide la regla A4. Quien los enchufa es `servidor/index.ts`, que es el único
 * sitio del servidor donde se juntan las capas.
 *
 * Y **no conoce HTTP**: devuelve un resultado, no una respuesta. Traducirlo a
 * códigos y cabeceras es cosa de `servidor/api`.
 *
 * ── Lo que M4 añade, y por qué está aquí y no en cada operación ──────────────
 *
 * Tres estados en los que dejar pasar sería un fallo: sin sesión, con la sesión
 * a medias esperando el segundo factor, y con una contraseña que puso otra
 * persona. Se comprueban **en un solo sitio, antes de ejecutar nada**, y la
 * excepción se declara en la operación.
 *
 * Es la misma idea que las políticas de M1: la regla no se cumple porque quien
 * escribe se acuerde de comprobarla, se cumple porque no hay camino que la
 * rodee. Si mañana alguien añade la operación número cuarenta y se olvida de
 * mirar la sesión, el despachador la mira por él.
 */

export interface QuienLlama {
  /**
   * El token de sesión que trajo la petición, o nulo. **Ya no es la persona**:
   * desde M4 quien llama no dice quién es, lo demuestra (regla 4).
   *
   * Viaja como texto y no se registra en ningún sitio. Convertirlo en la huella
   * que guarda la base de datos es cosa de la infraestructura.
   */
  readonly tokenDeSesion: string | null;
  readonly correlacionId: string;
  /** La dirección de la petición, para la auditoría del admin (0041). */
  readonly desde?: string | null;
}

/** Los puertos. La implementación de verdad se inyecta. */
export interface Puertos {
  /** Abre una transacción como `estook_api`, resolviendo antes la sesión. */
  enTransaccion<T>(quien: QuienLlama, hacer: (contexto: Contexto) => Promise<T>): Promise<T>;

  /** Mira si esa clave ya se usó. */
  recordar(
    contexto: Contexto,
    clave: string,
    comando: string,
    entrada: unknown,
  ): Promise<
    | { estado: 'nueva' }
    | { estado: 'repetida'; respuesta: unknown }
    | { estado: 'clave_reutilizada' }
  >;

  /** Guarda el resultado, en la misma transacción que el comando. */
  anotar(
    contexto: Contexto,
    clave: string,
    comando: string,
    entrada: unknown,
    respuesta: unknown,
  ): Promise<void>;

  /**
   * **Lo que sigue por detrás con la respuesta ya dada** (0214): mandar el ticket a Verifacti y
   * sacarlo por la impresora. Devuelve lo que hay que esperar antes de contestar: en Supabase, nada
   * (`EdgeRuntime.waitUntil` lo deja acabar). Sin este puerto, se espera a que acabe.
   */
  porDetras?(trabajo: Promise<void>): Promise<void>;

  /** Si las claves de los avisos al móvil están puestas (0070). Sin decirlo, no. */
  readonly movilEncendido?: boolean;
}

export type Resultado =
  | { readonly estado: 'ok'; readonly datos: unknown }
  /** Ya se había hecho. No se ha ejecutado nada. */
  | { readonly estado: 'repetida'; readonly datos: unknown }
  | {
      readonly estado: 'fallo';
      readonly codigo: CodigoDeError;
      readonly detalle?: Record<string, unknown>;
    };

/** Una consulta dentro de un lote (`consultarVarias`): su nombre y lo que pregunta. */
export interface ConsultaDelLote {
  readonly nombre: string;
  readonly entrada: unknown;
}

/**
 * Cuántas consultas caben en un lote (vive en `@estook/utiles`, con el cliente). El
 * Panel más cargado, con la campana y el chat, pide unas dieciocho; el tope está para
 * que nadie convierta una petición en mil.
 */
export { CONSULTAS_POR_LOTE } from '@estook/utiles';

/**
 * **Cuántas del lote a la vez**: seis, como hacía el navegador con las sueltas (seis
 * peticiones a la vez por sitio). Todas a la vez cogían todas las conexiones a la base
 * de su servidor y dejaban esperando a lo demás que llegara; en la batería de pantalla
 * se vio como entradas que tardaban más de cinco segundos (0085).
 */
export const A_LA_VEZ_EN_UN_LOTE = 6;

export interface Despachador {
  consultar(quien: QuienLlama, nombre: string, entrada: unknown): Promise<Resultado>;
  /**
   * **Varias consultas en una sola petición** (0085): el Panel pedía unas diez, y con
   * mala cobertura cada una es una espera. Cada consulta pasa **por las mismas
   * puertas y el mismo permiso** que si llegara sola, en su propia transacción, y lo
   * que falle en una no toca a las demás. Devuelve un resultado por consulta, en el
   * mismo orden.
   */
  consultarVarias(
    quien: QuienLlama,
    consultas: readonly ConsultaDelLote[],
  ): Promise<readonly Resultado[]>;
  ejecutar(
    quien: QuienLlama,
    nombre: string,
    entrada: unknown,
    claveDeIdempotencia: string,
    /**
     * Lo hecho sin conexión (0070): cuántos milisegundos hace, según el móvil; y si ya llegó
     * a la cocina por la caja de centro (0123).
     */
    opciones?: { readonly hechoHaceMs?: number | null; readonly porLaCaja?: boolean },
  ): Promise<Resultado>;
  /**
   * Un aviso de Stripe, tal como llega: el cuerpo sin tocar (la firma es del cuerpo
   * exacto) y su cabecera `Stripe-Signature` (0048). Sin persona: lo hace el sistema.
   */
  avisoDeStripe(quien: QuienLlama, cuerpo: string, firma: string | null): Promise<AvisoRecibido>;
  /**
   * Un aviso de Verifacti (T6 · 2 · 1, 0136): el estado de unos registros ante Hacienda,
   * firmado con el secreto y con su id, que no cambia en los reintentos.
   */
  avisoDeVerifacti(
    quien: QuienLlama,
    cuerpo: string,
    firma: string | null,
    id: string | null,
  ): Promise<{ readonly firmaValida: boolean; readonly apuntados?: number }>;
  /**
   * Un aviso de Tapaya (Estook Pay · 2 · 1, 0161): el cuerpo sin tocar y su cabecera
   * `X-Tapaya-Signature`. Solo dice «mira este comercio»: manda lo que conteste su API.
   */
  avisoDeTapaya(quien: QuienLlama, cuerpo: string, firma: string | null): Promise<LoQueHizoElAviso>;
  /**
   * Un aviso de Uber Eats (M29 · 1 · 2, 0183): el cuerpo sin tocar y su `X-Uber-Signature`. Solo se
   * apunta, para contestar a Uber al momento; lo atiende `atenderElAvisoDeUber` justo después.
   * Devuelve el aviso que hay que atender, o nulo si no hay nada que hacer.
   */
  avisoDeUber(
    quien: QuienLlama,
    cuerpo: string,
    firma: string | null,
  ): Promise<{ readonly firmaValida: boolean; readonly porAtender: string | null }>;
  /** Atiende un aviso de Uber ya apuntado: trae el pedido. Nunca lanza: lo que falla, al reloj. */
  atenderElAvisoDeUber(quien: QuienLlama, avisoId: string): Promise<void>;
  /**
   * El reloj de Uber (0183): `pg_cron` lo llama cada minuto que hay avisos sin atender o «listos» sin
   * decir. Nulo si el secreto no vale.
   */
  repasarUber(
    quien: QuienLlama,
    secreto: string | null,
  ): Promise<{ readonly atendidos: number; readonly listos: number } | null>;
  /**
   * Un aviso de Glovo (M29 · Glovo · 1, 0184): su tipo, el cuerpo sin tocar y su `Authorization`, que
   * trae la clave de Estook. Solo se apunta, para contestar a Glovo al momento; lo atiende
   * `atenderElAvisoDeGlovo` justo después. Devuelve el aviso que hay que atender, o nulo.
   */
  avisoDeGlovo(
    quien: QuienLlama,
    tipo: TipoDeAvisoDeGlovo,
    cuerpo: string,
    clave: string | null,
  ): Promise<{ readonly claveValida: boolean; readonly porAtender: string | null }>;
  /** Atiende un aviso de Glovo ya apuntado. Nunca lanza: lo que falla, al reloj. */
  atenderElAvisoDeGlovo(quien: QuienLlama, avisoId: string): Promise<void>;
  /**
   * El reloj de Glovo (0184): `pg_cron` lo llama cada minuto que hay avisos sin atender o algo que
   * Glovo aún no sabe. Nulo si el secreto no vale.
   */
  repasarGlovo(
    quien: QuienLlama,
    secreto: string | null,
  ): Promise<{ readonly atendidos: number; readonly dichos: number } | null>;
  /** La vuelta de Uber al conectar (`GET /uber/vuelta`): adónde se vuelve, o nulo. */
  vueltaDeUber(
    quien: QuienLlama,
    codigo: string | null,
    estado: string | null,
    fallo: string | null,
  ): Promise<string | null>;
  /** El latido del reloj (0016, 0048), con el secreto que manda `pg_cron`. */
  latir(quien: QuienLlama, secreto: string | null): Promise<LoQueHizoElReloj | null>;
  /**
   * El latido del móvil (0070): `pg_cron` lo llama, con el mismo secreto, el minuto
   * en que hay algo que mandar al móvil.
   */
  alMovil(quien: QuienLlama, secreto: string | null): Promise<LoQueHizoElMovil | null>;
  /**
   * El reloj de los documentos (0138): `pg_cron` lo llama, con el mismo secreto, el minuto en que
   * hay algo en `facturacion.por_repasar`. Cuántos ha mirado; nulo si el secreto no vale.
   */
  repasarDocumentos(
    quien: QuienLlama,
    secreto: string | null,
  ): Promise<{ readonly repasados: number } | null>;
  /**
   * Si las claves de los avisos al móvil están puestas (0070). Lo dice `/salud` para
   * que `bd:comprobar-api` salga en rojo si se olvidaron: no enseña ninguna clave.
   */
  readonly movilEncendido: boolean;
  /** Si la base contesta y el reloj de cada hora ha latido (0219). Nunca lanza. */
  comoVaEstook(quien: QuienLlama): Promise<ComoVaEstook>;
}

/** Lo que se hizo con un aviso de Stripe. Nulo si la firma no era de Stripe. */
export type AvisoRecibido =
  { readonly firmaValida: false } | { readonly firmaValida: true; readonly resultado: string };

/**
 * Las tres puertas, en orden.
 *
 * Devuelve el código de error si no se pasa, y nulo si se pasa. Se llama **dentro
 * de la transacción**, porque hasta entonces no se sabe si el token valía.
 */
function porQueNoPasa(puertas: Puertas, sesion: SesionViva | null): CodigoDeError | null {
  if (sesion === null) {
    return puertas.sinSesion ? null : 'sin_sesion';
  }

  // Una sesión abierta pero sin superar el segundo factor no vale para nada más
  // que superarlo o irse. Si valiera, exigir doble factor sería decorativo.
  if (!sesion.dobleFactorSuperado && !puertas.aunSinDobleFactor) {
    return 'falta_doble_factor';
  }

  // La contraseña que te dio otra persona la sabe otra persona. Se puede mirar,
  // pero no cambiar nada hasta ponerse una propia.
  if (sesion.debeCambiarClave && !puertas.aunConClavePorCambiar) {
    return 'clave_por_cambiar';
  }

  // Y la cuarta, de M5: una visita de demostración mira todo y no escribe nada.
  // Es lo que hace verdad «se entra y se sale sin dejar rastro» sin necesitar un
  // proceso que limpie después: no hay nada que limpiar.
  if (sesion.esDemostracion && !puertas.enDemostracion) {
    return 'solo_lectura';
  }

  return null;
}

/**
 * Ejecuta el comando, y si falla **conservando lo hecho**, lo convierte en un
 * resultado en vez de dejar que el fallo deshaga la transacción.
 *
 * Es lo que hace que un intento de contraseña que no cuadra quede contado: hasta
 * el repaso de la 0042, el fallo se llevaba por delante el apunte y el bloqueo a
 * los cinco intentos no bloqueaba nunca. Los demás fallos siguen deshaciéndolo
 * todo, que es lo correcto.
 */
async function ejecutarGuardandoLoQueFalla(
  hacer: () => Promise<unknown>,
): Promise<
  | { readonly datos: unknown; readonly fallo: null }
  | { readonly datos: null; readonly fallo: Resultado }
> {
  try {
    return { datos: await hacer(), fallo: null };
  } catch (fallo) {
    if (fallo instanceof FalloDeAplicacion && fallo.conservarLoHecho) {
      return {
        datos: null,
        fallo: {
          estado: 'fallo',
          codigo: fallo.codigo,
          ...(fallo.detalle ? { detalle: fallo.detalle } : {}),
        },
      };
    }
    throw fallo;
  }
}

/**
 * La puerta del admin (0041), que va detrás de las otras cuatro.
 *
 * Separa **dos mundos que no se tocan**: una sesión del admin solo vale para lo
 * que se declara del admin (o para lo que es de la persona en cualquier sitio:
 * salir, su contraseña, su segundo factor), y lo del admin solo acepta sesiones
 * del admin. Así un token de la app olvidado en una tablet no abre el admin, y
 * uno del admin no sirve para apuntar una merma en nombre de nadie.
 *
 * Y dentro del admin, tres cosas que se miran **en la base y en cada petición**:
 * que el acceso siga vivo —quitárselo a alguien le cierra la puerta en la
 * siguiente petición, sin esperar a que caduque—, el nivel, y que tenga el
 * segundo factor montado. Sin segundo factor solo se puede montarlo.
 *
 * **Y con la contraseña por cambiar, en el admin no se lee nada.** En la app una
 * consulta sí pasa con ella —quien acaba de ser invitado tiene que ver su
 * pantalla—, pero en el admin la contraseña de un solo uso la ha visto quien la
 * dio, y con ella se leería quién administra Estook y lo que se ha hecho. Lo cazó
 * el repaso de A1: la pantalla no lo dejaba, y la API a pelo sí (regla 4).
 */
async function porQueNoPasaElAdmin(
  contexto: Contexto,
  puertas: Puertas,
): Promise<CodigoDeError | null> {
  const { sesion } = contexto;
  // Sin sesión decide la primera puerta, que ya ha pasado.
  if (sesion === null) return null;

  if (!puertas.soloAdmin) {
    return sesion.paraAdmin && !puertas.tambienEnElAdmin ? 'sin_permiso' : null;
  }

  if (!sesion.paraAdmin) return 'sin_permiso';
  if (sesion.debeCambiarClave && !puertas.aunConClavePorCambiar) return 'clave_por_cambiar';

  const filas = await contexto.sql<{ nivel: string | null; con_doble_factor: boolean }[]>`
    select plataforma.nivel_de(${sesion.personaId}::uuid)::text as nivel,
           exists (
             select 1 from estook.doble_factor d
              where d.persona_id = ${sesion.personaId}::uuid and d.confirmado_en is not null
           ) as con_doble_factor
  `;
  const fila = filas[0];
  if (fila?.nivel === undefined || fila.nivel === null) return 'sin_permiso';
  if (puertas.nivelDeAdmin === 'total' && fila.nivel !== 'total') return 'sin_permiso';
  if (!fila.con_doble_factor && !puertas.aunSinDobleFactor) return 'falta_activar_doble_factor';

  return null;
}

/**
 * La puerta de Estook TPV (T1 · 0107), detrás de la del admin y por lo mismo: **dos
 * mundos que no se tocan**. Desde un aparato vinculado solo pasa lo que declara
 * `enElTpv`, y en los aparatos que diga `enLosAparatos`; lo que declara `'solo'` no
 * pasa con la sesión de una persona. Así un aparato vinculado no es una puerta a la
 * gestión, y Estook TPV no se abre con la sesión de Estook.
 */
export function porQueNoPasaElAparato(
  puertas: Puertas,
  sesion: SesionViva | null,
): CodigoDeError | null {
  if (sesion === null) return null;
  const aparato = sesion.aparato ?? null;
  if (aparato === null) return puertas.enElTpv === 'solo' ? 'sin_permiso' : null;
  if (puertas.enElTpv === undefined) return 'sin_permiso';
  // La llave del reparto no es el PIN: solo abre las entregas de quien la lleva (0255).
  if (aparato.soloReparto && puertas.enElReparto !== true) return 'sin_permiso';
  if (puertas.enLosAparatos !== undefined && !puertas.enLosAparatos.includes(aparato.funcion)) {
    return 'sin_permiso';
  }
  return null;
}

/** Lo que dura como mucho atender los pagos online de una vuelta del reloj (0267). */
const LO_QUE_DURA_EL_REPASO_MS = 60_000;

export function crearDespachador(puertos: Puertos): Despachador {
  const despachador: Despachador = {
    movilEncendido: puertos.movilEncendido === true,

    async consultarVarias(quien, consultas) {
      // **Cada una por su camino de siempre**, seis a la vez: así no hay una puerta ni un
      // permiso que se pueda saltar por venir en lote. Un fallo no previsto en una se
      // apunta y sale como «se nos ha roto algo» solo en esa; las demás llegan.
      const una = async ({ nombre, entrada }: ConsultaDelLote): Promise<Resultado> => {
        try {
          return await despachador.consultar(quien, nombre, entrada);
        } catch (fallo) {
          await apuntarUnFallo(fallo, {
            mensaje: `fallo no previsto en ${nombre}, dentro de un lote`,
            correlacionId: quien.correlacionId,
          });
          return {
            estado: 'fallo',
            codigo: laBaseNoContesta(fallo) ? 'sin_conexion' : 'fallo_nuestro',
          };
        }
      };
      const resultados: Resultado[] = new Array<Resultado>(consultas.length);
      let siguiente = 0;
      const turno = async (): Promise<void> => {
        while (siguiente < consultas.length) {
          const cual = siguiente;
          siguiente += 1;
          const consulta = consultas[cual];
          if (consulta !== undefined) resultados[cual] = await una(consulta);
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(A_LA_VEZ_EN_UN_LOTE, consultas.length) }, turno),
      );
      return resultados;
    },

    async consultar(quien, nombre, entrada) {
      const laConsulta = catalogo.consultas[nombre];
      if (!laConsulta) return { estado: 'fallo', codigo: 'no_existe' };

      const validada = laConsulta.entrada.safeParse(entrada);
      if (!validada.success) {
        return {
          estado: 'fallo',
          codigo: 'faltan_datos',
          detalle: { campos: validada.error.issues.map((i) => i.path.join('.')) },
        };
      }

      return conFallosTraducidos(async () =>
        puertos.enTransaccion(quien, async (contexto): Promise<Resultado> => {
          // Dos puertas no aplican a las consultas, y por la misma razón: lo que
          // cierran es **escribir**.
          //
          //   · Con la contraseña por cambiar se puede mirar; bloquear también la
          //     lectura dejaría a quien acaba de ser invitado ante una pantalla
          //     vacía sin entender qué ha hecho mal.
          //   · Y una visita de demostración **ha venido justamente a mirar**: si
          //     esta puerta le cerrara las consultas, el modo demostración no
          //     enseñaría nada. Lo cazó esta prueba, no la pantalla.
          const cerrada = porQueNoPasa(
            { ...laConsulta, aunConClavePorCambiar: true, enDemostracion: true },
            contexto.sesion,
          );
          if (cerrada) return { estado: 'fallo', codigo: cerrada };

          const delAdmin = await porQueNoPasaElAdmin(contexto, laConsulta);
          if (delAdmin) return { estado: 'fallo', codigo: delAdmin };

          const delAparato = porQueNoPasaElAparato(laConsulta, contexto.sesion);
          if (delAparato) return { estado: 'fallo', codigo: delAparato };

          // La quinta, la del pago (0048): sin pagar no se mira nada.
          const delPago = await porQueNoPasaElPago(contexto, laConsulta, 'consultar');
          if (delPago) return { estado: 'fallo', codigo: delPago };

          // Y la sexta, la del local cerrado (0234): se mira y no se toca.
          const delCierre = porQueNoPasaElLocalCerrado(contexto, laConsulta, 'consultar');
          if (delCierre) return { estado: 'fallo', codigo: delCierre };
          // Que «Tickets y facturas» diga lo que de verdad se puede hacer en uno cerrado.
          await siEsDeCuandoEstabaAbierto(contexto, laConsulta);

          // Leer pide poder **ver**, no poder cambiar (M7). Hasta M7 esto pedía
          // «ver y editar», y a quien la matriz le da algo solo para mirar —el
          // jefe de cocina con Equipo, el jefe de sala con las ventas, el cocinero
          // con el Calendario— se le cerraba la puerta hasta para mirar.
          if (!(await tienePermiso(contexto, laConsulta.exige, 'ver'))) {
            return { estado: 'fallo', codigo: 'sin_permiso' };
          }

          return { estado: 'ok', datos: await laConsulta.ejecutar(contexto, validada.data) };
        }),
      );
    },

    async ejecutar(quien, nombre, entrada, claveDeIdempotencia, opciones = {}) {
      const elComando = catalogo.comandos[nombre];
      if (!elComando) return { estado: 'fallo', codigo: 'no_existe' };

      if (!claveDeIdempotencia) {
        return {
          estado: 'fallo',
          codigo: 'faltan_datos',
          detalle: {
            porque:
              'Todo comando necesita su clave de idempotencia, para que reintentarlo no lo haga dos veces.',
          },
        };
      }

      // **Lo hecho sin conexión** (0070): solo lo que lo declara, y de hace una semana
      // como mucho. Lo demás que llegue diciendo «hecho hace» no se acepta: un pedido
      // mandado ayer no es un pedido de ayer.
      const hechoHaceMs = opciones.hechoHaceMs ?? null;
      if (hechoHaceMs !== null) {
        if (!elComando.sinConexion) {
          return {
            estado: 'fallo',
            codigo: 'faltan_datos',
            detalle: { porque: 'Esto no se puede hacer sin conexión: hazlo cuando tengas señal.' },
          };
        }
        if (!seAceptaLoHecho(hechoHaceMs, elComando.sinConexionHastaMs))
          return { estado: 'fallo', codigo: 'hecho_hace_demasiado' };
      }
      // **Por la caja** (0123): solo lo hecho sin conexión puede haber pasado por ella.
      const porLaCaja = opciones.porLaCaja === true && hechoHaceMs !== null;

      const validada = elComando.entrada.safeParse(entrada);
      if (!validada.success) {
        return {
          estado: 'fallo',
          codigo: 'faltan_datos',
          detalle: { campos: validada.error.issues.map((i) => i.path.join('.')) },
        };
      }

      const resultado = await conFallosTraducidos(async () =>
        puertos.enTransaccion(quien, async (laDeEntrada): Promise<Resultado> => {
          // **Si este comando toca la carta o la caja, el TPV la vuelve a leer** (0197, 0225): lo dicen
          // las tablas que escribe, no que el comando se acuerde de avisar.
          const mirado = mirandoLoQueCambia(laDeEntrada.sql);
          const laDeVerdad: Contexto = { ...laDeEntrada, sql: mirado.sql };
          const avisarDeLoQueCambia = async (): Promise<void> => {
            const localId = laDeEntrada.sesion?.localId ?? null;
            if (localId !== null) await tocarLoQueCambia(laDeEntrada, localId, mirado.tocado());
            // En un local que está terminando, lo que se acaba de hacer puede ser lo último (0234).
            if (localId !== null && laDeEntrada.sesion?.cierre?.cerrado === false) {
              await cerrarLosQueTocan(laDeEntrada, localId);
            }
          };
          // Lo que llegó a la cocina por la caja lleva la hora a la que llegó, no la de subir.
          const contexto: Contexto =
            hechoHaceMs === null
              ? laDeVerdad
              : porLaCaja
                ? {
                    ...laDeVerdad,
                    hechoHaceMs,
                    porLaCaja: true,
                    ahora: new Date(laDeVerdad.ahora.getTime() - hechoHaceMs),
                  }
                : { ...laDeVerdad, hechoHaceMs };
          const cerrada = porQueNoPasa(elComando, contexto.sesion);
          if (cerrada) return { estado: 'fallo', codigo: cerrada };

          const delAdmin = await porQueNoPasaElAdmin(contexto, elComando);
          if (delAdmin) return { estado: 'fallo', codigo: delAdmin };

          const delAparato = porQueNoPasaElAparato(elComando, contexto.sesion);
          if (delAparato) return { estado: 'fallo', codigo: delAparato };

          // Y la del pago: en solo lectura, tampoco se escribe.
          const delPago = await porQueNoPasaElPago(contexto, elComando, 'ejecutar');
          if (delPago) return { estado: 'fallo', codigo: delPago };

          // Y la del local cerrado (0234). Lo cobrado antes sin internet sí entra.
          const delCierre = porQueNoPasaElLocalCerrado(contexto, elComando, 'ejecutar');
          if (delCierre) return { estado: 'fallo', codigo: delCierre };
          await siEsDeCuandoEstabaAbierto(contexto, elComando);

          if (!(await tienePermiso(contexto, elComando.exige, 'editar'))) {
            return { estado: 'fallo', codigo: 'sin_permiso' };
          }

          // Un comando que devuelve un secreto no se recuerda: guardar la
          // respuesta seria guardar el token, o el PIN, en una tabla. Está
          // razonado en `conSecreto`, en el contrato. Y uno que se repite sin
          // efecto, como el «sigo aquí», tampoco (`sinRecordar`).
          if (elComando.conSecreto || elComando.sinRecordar) {
            const salida = await ejecutarGuardandoLoQueFalla(() =>
              elComando.ejecutar(contexto, validada.data),
            );
            if (salida.fallo !== null) return salida.fallo;
            const datos = salida.datos;
            // También aquí, y no solo en el camino de abajo: un comando que
            // devuelve un secreto no se recuerda, pero eso no lo exime de que
            // otros módulos tengan que enterarse de lo que ha hecho.
            await reaccionar(contexto);
            await avisarDeLoQueCambia();
            return { estado: 'ok', datos };
          }

          const recuerdo = await puertos.recordar(
            contexto,
            claveDeIdempotencia,
            nombre,
            validada.data,
          );

          // Ni se ejecuta: se devuelve lo de la primera vez, tal cual.
          if (recuerdo.estado === 'repetida') {
            return { estado: 'repetida', datos: recuerdo.respuesta };
          }

          if (recuerdo.estado === 'clave_reutilizada') {
            return {
              estado: 'fallo',
              codigo: 'faltan_datos',
              detalle: {
                porque:
                  'Esa clave ya se usó para otra cosa distinta. Una clave no puede significar dos cosas.',
              },
            };
          }

          const salida = await ejecutarGuardandoLoQueFalla(() =>
            elComando.ejecutar(contexto, validada.data),
          );
          if (salida.fallo !== null) return salida.fallo;
          const datos = salida.datos;

          // Y lo que otros módulos tengan que hacer por haber pasado esto (M6).
          // Va aquí, en la misma transacción, y no dentro del comando: quien
          // publica un evento no tiene por qué saber quién lo escucha. Está
          // razonado entero en `reacciones.ts`.
          await reaccionar(contexto);

          // En la MISMA transacción que el comando: si el comando se cae, la
          // clave queda libre para el reintento.
          await puertos.anotar(contexto, claveDeIdempotencia, nombre, validada.data, datos);
          await avisarDeLoQueCambia();

          return { estado: 'ok', datos };
        }),
      );

      // El toque al segundo del chat (0073), **con el comando ya guardado**: avisar antes
      // sería avisar de algo que todavía no se puede leer. Nunca lanza.
      await darLosToques(quien.correlacionId);

      // Lo que va después de guardar y no puede deshacerlo: los avisos al móvil y los correos.
      const correos = losDeDespues(quien.correlacionId);
      const avisarAFuera = async (): Promise<void> => {
        // La bienvenida de una cuenta recién creada (0278), o que hay otro propietario (0284).
        for (const correo of resultado.estado === 'ok' ? correos : []) {
          try {
            await puertos.enTransaccion(
              { tokenDeSesion: null, correlacionId: quien.correlacionId },
              async (contexto) => {
                await contexto.correo?.mandar(correo);
              },
            );
          } catch (fallo) {
            await apuntarUnFallo(fallo, {
              mensaje: 'un correo de después de guardar no ha salido',
              correlacionId: quien.correlacionId,
            });
          }
        }

        // Lo del móvil (0070), igual que el correo: **con el comando ya guardado**, y
        // antes que los correos, porque lo que el móvil no recibe sale por correo.
        let correoDeRepuesto = false;
        if (dejoMoviles(quien.correlacionId) && resultado.estado === 'ok') {
          try {
            const hecho = await puertos.enTransaccion(
              { tokenDeSesion: null, correlacionId: quien.correlacionId },
              (contexto) => enNombreDelSistema(contexto, () => mandarLoDelMovil(contexto)),
            );
            correoDeRepuesto = hecho.alCorreo > 0;
          } catch (fallo) {
            await apuntarUnFallo(fallo, {
              mensaje: 'los avisos al móvil no han salido',
              correlacionId: quien.correlacionId,
            });
          }
        }

        // Los correos de los avisos que lo piden (0052), **con el comando ya guardado**:
        // un correo que no sale no puede deshacer el pedido que lo provocó. Si falla,
        // se queda pendiente y lo reintenta el reloj.
        const conCorreos = dejoCorreos(quien.correlacionId);
        if ((conCorreos || correoDeRepuesto) && resultado.estado === 'ok') {
          try {
            await puertos.enTransaccion(
              { tokenDeSesion: null, correlacionId: quien.correlacionId },
              (contexto) => mandarLosCorreosDeLosAvisos(contexto),
            );
          } catch (fallo) {
            await apuntarUnFallo(fallo, {
              mensaje: 'los correos de los avisos no han salido',
              correlacionId: quien.correlacionId,
            });
          }
        }
      };

      // Los documentos fiscales que ha preparado (T6 · 2 · 1, 0136), **con el comando ya
      // guardado y fuera de su transacción** (Anexo 4.9): cada uno se lee y se apunta en una
      // corta, y la llamada a Verifacti va entre las dos, sin ninguna abierta. Nunca lanza.
      const documentos = loQueHayQueMandar(quien.correlacionId);
      // Los «listo» de Uber Eats y de Glovo que dejó la cocina (Richi, 18-dic), **con el comando ya
      // guardado y fuera de su transacción**: la cocina no espera a la plataforma, y la plataforma
      // no espera al reloj. Lo que no conteste, lo vuelve a intentar el reloj. Nunca lanza.
      const aLasPlataformas = dejoAlgoPorDecir(quien.correlacionId) && resultado.estado === 'ok';
      const mandarlos = async (): Promise<void> => {
        // Con la sesión de quien lo pidió: el papel sale por la impresora de **su** local.
        // **Lo cobrado sin internet no se imprime al subir** (0157): el cliente se fue con su
        // justificante, y su ticket lo recoge con el código. Se manda igual, al momento.
        if (documentos.length > 0 && resultado.estado === 'ok')
          await mandarLosDocumentos(
            (hacer) => puertos.enTransaccion(quien, hacer),
            documentos.map((d) => d.id),
            {
              alMomento: true,
              imprimir: (opciones.hechoHaceMs ?? null) === null,
              alDejarElPapel: () => darLosToques(quien.correlacionId),
            },
          );
        if (aLasPlataformas) await decirloALasPlataformas(quien.correlacionId);
        // El dinero de los pedidos online (0267): nadie espera a Tapaya, y menos la cocina.
        if (resultado.estado === 'ok') await atenderLosPagos(quien);
        await avisarAFuera();
        // Lo que haya dejado para la campana, al momento también.
        await darLosToques(quien.correlacionId);
      };
      // **Nadie espera a un servicio de fuera** (0214): la pantalla contesta en cuanto lo suyo está
      // guardado. Ni quien cobra espera a Verifacti, ni la cocina a Uber y a Glovo, ni nadie a que
      // salgan un aviso al móvil o un correo: todo eso sigue por detrás. Una factura, que se mira o se imprime justo después, lo
      // espera un momento y nunca más que el papel.
      const trabajo = mandarlos();
      const porDetras = puertos.porDetras?.(trabajo) ?? trabajo;
      if (!documentos.every((d) => d.deUnCobro)) await oTarde(trabajo, ESPERA_DEL_PAPEL_MS);
      await porDetras;
      return resultado;
    },

    async avisoDeStripe(quien, cuerpo, firma) {
      return conLosToques(quien, async () => {
        const recibido = await puertos.enTransaccion(
          quien,
          async (contexto): Promise<AvisoRecibido> => {
            if (contexto.pagos === null) return { firmaValida: false };
            const pagos = contexto.pagos;
            // El secreto con el que firma Stripe: solo lo lee el sistema (0047).
            const secreto = await enNombreDelSistema(contexto, async () => {
              const filas = await contexto.sql<{ aviso_secreto: string | null }[]>`
              select aviso_secreto from plataforma.stripe where modo = ${pagos.modo}
            `;
              return filas[0]?.aviso_secreto ?? '';
            });
            const deStripe = await laFirmaEsDeStripe(
              cuerpo,
              firma,
              secreto,
              Math.floor(contexto.ahora.getTime() / 1000),
            );
            if (!deStripe) return { firmaValida: false };

            const evento = JSON.parse(cuerpo) as Parameters<typeof aplicarElAviso>[1];
            return { firmaValida: true, resultado: await aplicarElAviso(contexto, evento) };
          },
        );
        if (!recibido.firmaValida) return recibido;
        // Un local que se dejaba de pagar hoy, y que no tiene nada abierto, se cierra ya (0234). Aparte y
        // con lo de Stripe guardado: si no sale, lo hace el reloj, y a Stripe se le contesta igual.
        try {
          await puertos.enTransaccion(quien, (contexto) => cerrarLosQueTocan(contexto));
        } catch (fallo) {
          await apuntarUnFallo(fallo, {
            mensaje: 'no se han podido cerrar los locales que tocan: lo vuelve a intentar el reloj',
            correlacionId: quien.correlacionId,
          });
        }
        return recibido;
      });
    },

    // El reloj crea avisos de la campana: sus toques, con lo suyo ya guardado.
    async comoVaEstook(quien) {
      try {
        return await puertos.enTransaccion(quien, (contexto) => comoVaElReloj(contexto));
      } catch (fallo) {
        await apuntarUnFallo(fallo, {
          mensaje: 'Estook no va entero: la base no contesta',
          correlacionId: quien.correlacionId,
        });
        return { base: false, reloj: false };
      }
    },

    async latir(quien, secreto) {
      return conLosToques(quien, () =>
        puertos.enTransaccion(quien, (contexto) => latir(contexto, secreto)),
      );
    },

    async alMovil(quien, secreto): Promise<LoQueHizoElMovil | null> {
      return conLosToques(quien, async () => {
        const hecho = await puertos.enTransaccion(quien, (contexto) =>
          latidoDelMovil(contexto, secreto),
        );
        // El repaso de los pagos online que se quedaron a medias (0267), cada uno en lo suyo.
        await atenderLosPagos(quien);
        return hecho;
      });
    },

    // Lo fiscal que se quedó a medias (0138; Anexo 4.9, paso 7): con el secreto del reloj ya
    // comprobado, y fuera de su transacción. Lo apunta aparte: un móvil sin claves no lo para.
    async repasarDocumentos(quien, secreto) {
      return conLosToques(quien, async () => {
        if (!(await puertos.enTransaccion(quien, (contexto) => esElReloj(contexto, secreto)))) {
          return null;
        }
        try {
          const enTransaccion: EnUnaTransaccion = (hacer) => puertos.enTransaccion(quien, hacer);
          const hechos = await repasarLosDocumentos(enTransaccion);
          // Lo que pidió el cliente, en cuanto Hacienda lo tiene (0141). Nunca lanza.
          await mandarLoPedido(enTransaccion);
          return { repasados: hechos.length };
        } catch (fallo) {
          await apuntarUnFallo(fallo, {
            mensaje: 'el repaso de los documentos fiscales ha fallado',
            correlacionId: quien.correlacionId,
          });
          return { repasados: 0 };
        }
      });
    },

    async avisoDeVerifacti(quien, cuerpo, firma, id) {
      return conLosToques(quien, async () => {
        const secreto = elSecretoDeLosAvisos();
        if (!(await laFirmaEsDeVerifacti(cuerpo, firma, secreto))) return { firmaValida: false };
        let leido: unknown;
        try {
          leido = JSON.parse(cuerpo);
        } catch {
          return { firmaValida: true, apuntados: 0 };
        }
        // Sin su id, la firma: es de este cuerpo. Con «» el segundo aviso se daría por repetido.
        const apuntados = await puertos.enTransaccion(quien, (contexto) =>
          aplicarElAvisoDeVerifacti(contexto, id ?? firma ?? '', leido),
        );
        return { firmaValida: true, apuntados };
      });
    },

    async avisoDeUber(quien, cuerpo, firma) {
      return puertos.enTransaccion(quien, async (contexto) => {
        const uber = contexto.uber ?? null;
        if (uber === null || !(await uber.laFirmaEsSuya(cuerpo, firma))) {
          return { firmaValida: false, porAtender: null };
        }
        const aviso = leerElAvisoDeUber(cuerpo);
        // Firmado pero sin id, o la API desplegada antes de migrar: nada que hacer, y que Uber no
        // lo repita.
        if (aviso === null || !(await hayUberEnLaBase(contexto))) {
          return { firmaValida: true, porAtender: null };
        }
        const nuevo = await apuntarElAvisoDeUber(contexto, aviso);
        return { firmaValida: true, porAtender: nuevo && aviso.seAtiende ? aviso.id : null };
      });
    },

    // **El pedido que llega toca la caja al momento** (Richi, 18-dic): sin el toque, la caja no se
    // enteraba hasta su repaso de cada minuto, y Uber da 90 segundos para aceptar.
    async atenderElAvisoDeUber(quien, avisoId) {
      await conLosToques(quien, () => atenderUnAvisoDeUber(quien, avisoId));
    },

    async repasarUber(quien, secreto) {
      return conLosToques(quien, () => repasarLoDeUber(quien, secreto));
    },

    async repasarGlovo(quien, secreto) {
      return conLosToques(quien, () => repasarLoDeGlovo(quien, secreto));
    },

    async avisoDeGlovo(quien, tipo, cuerpo, clave) {
      return puertos.enTransaccion(quien, async (contexto) => {
        const glovo = contexto.glovo ?? null;
        if (glovo === null || !glovo.laClaveEsSuya(clave)) {
          return { claveValida: false, porAtender: null };
        }
        // Con la API desplegada antes de migrar: nada que hacer, y que Glovo no lo repita.
        if (!(await hayGlovoEnLaBase(contexto))) return { claveValida: true, porAtender: null };
        const porAtender = await apuntarElAvisoDeGlovo(contexto, tipo, leerElAvisoDeGlovo(cuerpo));
        return { claveValida: true, porAtender };
      });
    },

    async atenderElAvisoDeGlovo(quien, avisoId) {
      await conLosToques(quien, () => atenderUnAvisoDeGlovo(quien, avisoId));
    },

    async vueltaDeUber(quien, codigo, estado, fallo) {
      return conLosToques(quien, async () => {
        return puertos.enTransaccion(quien, (contexto) =>
          laVueltaDeUber(contexto, codigo, estado, fallo),
        );
      });
    },

    async avisoDeTapaya(quien, cuerpo, firma) {
      return conLosToques(quien, async () => {
        if (!(await esDeTapaya(cuerpo, firma, new Date(Date.now())))) return { firmaValida: false };
        const aviso = leerElAvisoDeTapaya(cuerpo);
        // Firmado pero sin id ni tipo: no hay nada que hacer, y reintentarlo no lo arregla.
        if (aviso === null) return { firmaValida: true, nuevo: false, cambiado: false };
        const hecho = await puertos.enTransaccion(quien, (contexto) =>
          aplicarElAvisoDeTapaya(contexto, aviso),
        );
        // A Tapaya se le contesta ya: tiene diez segundos, y mirar el pago puede tardar más.
        const trabajo = atenderLosPagos(quien);
        await (puertos.porDetras?.(trabajo) ?? trabajo);
        return { firmaValida: true, ...hecho };
      });
    },
  };
  return despachador;

  /** Lo que hizo una puerta de fuera (un aviso o el reloj), y sus toques al segundo al terminar. */
  async function conLosToques<T>(quien: QuienLlama, hacer: () => Promise<T>): Promise<T> {
    try {
      return await hacer();
    } finally {
      await darLosToques(quien.correlacionId);
    }
  }

  /**
   * El dinero de los pedidos online que ha dejado esta petición (0267): cobrarlo, soltarlo o devolverlo, y el
   * ticket del que se cobre. Con lo de la petición ya guardado, y sin lanzar nunca.
   */
  async function atenderLosPagos(quien: QuienLlama): Promise<void> {
    const pedidos = losPagosPorAtender(quien.correlacionId);
    if (pedidos.length === 0) return;
    const enTransaccion: EnUnaTransaccion = (hacer) => puertos.enTransaccion(quien, hacer);
    // Con Tapaya sin contestar, cada uno son varios segundos: los que no quepan los recoge la vuelta siguiente.
    const hasta = Date.now() + LO_QUE_DURA_EL_REPASO_MS;
    for (const pedido of pedidos) {
      if (Date.now() > hasta) break;
      await atenderElPago(enTransaccion, pedido, quien.correlacionId);
    }
    const documentos = loQueHayQueMandar(quien.correlacionId);
    if (documentos.length > 0) {
      await mandarLosDocumentos(
        enTransaccion,
        documentos.map((d) => d.id),
        {
          alMomento: true,
          // Al aceptarlo, su ticket sale por la impresora de esa caja. El reloj no tiene ninguna.
          imprimir: quien.tokenDeSesion !== null,
          alDejarElPapel: () => darLosToques(quien.correlacionId),
        },
      );
    }
    await darLosToques(quien.correlacionId);
  }

  /** Los «listo» que dejó la cocina, a Uber Eats y a Glovo, cada una en su transacción. */
  async function decirloALasPlataformas(correlacionId: string): Promise<void> {
    const sistema = { tokenDeSesion: null, correlacionId };
    try {
      await puertos.enTransaccion(sistema, (contexto) => decirLosListos(contexto));
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'los «listo» de Uber no han salido: los vuelve a intentar el reloj',
        correlacionId,
      });
    }
    try {
      await puertos.enTransaccion(sistema, (contexto) => decirloAGlovo(contexto));
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'lo pendiente de Glovo no ha salido: lo vuelve a intentar el reloj',
        correlacionId,
      });
    }
  }

  /** El repaso de Uber del reloj de cada minuto (0183). */
  async function repasarLoDeUber(
    quien: QuienLlama,
    secreto: string | null,
  ): Promise<{ atendidos: number; listos: number } | null> {
    if (!(await puertos.enTransaccion(quien, (contexto) => esElReloj(contexto, secreto)))) {
      return null;
    }
    const avisos = await puertos.enTransaccion(quien, (contexto) => losAvisosSinAtender(contexto));
    let atendidos = 0;
    for (const avisoId of avisos) {
      if (await atenderUnAvisoDeUber(quien, avisoId)) atendidos += 1;
    }
    let listos = 0;
    try {
      listos = await puertos.enTransaccion(quien, (contexto) => decirLosListos(contexto));
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'los «listo» de Uber no han salido',
        correlacionId: quien.correlacionId,
      });
    }
    // Lo agotado que no llegó a Uber, o que ya ha caducado (M29 · 2).
    try {
      await puertos.enTransaccion(quien, (contexto) => ponerAlDiaLoAgotadoEnUber(contexto));
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'lo agotado no ha llegado a Uber',
        correlacionId: quien.correlacionId,
      });
    }
    return { atendidos, listos };
  }

  /** El repaso de Glovo del reloj de cada minuto (0184). */
  async function repasarLoDeGlovo(
    quien: QuienLlama,
    secreto: string | null,
  ): Promise<{ atendidos: number; dichos: number } | null> {
    if (!(await puertos.enTransaccion(quien, (contexto) => esElReloj(contexto, secreto)))) {
      return null;
    }
    const avisos = await puertos.enTransaccion(quien, (contexto) =>
      losAvisosDeGlovoSinAtender(contexto),
    );
    let atendidos = 0;
    for (const avisoId of avisos) {
      if (await atenderUnAvisoDeGlovo(quien, avisoId)) atendidos += 1;
    }
    let dichos = 0;
    try {
      dichos = await puertos.enTransaccion(quien, (contexto) => decirloAGlovo(contexto));
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'lo pendiente de Glovo no ha salido',
        correlacionId: quien.correlacionId,
      });
    }
    return { atendidos, dichos };
  }

  /** Un aviso de Glovo, atendido en su transacción; si falla, se apunta para el reloj. */
  async function atenderUnAvisoDeGlovo(quien: QuienLlama, avisoId: string): Promise<boolean> {
    try {
      await puertos.enTransaccion(quien, (contexto) => atenderElAvisoDeGlovo(contexto, avisoId));
      return true;
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'un aviso de Glovo no se ha podido atender: lo vuelve a intentar el reloj',
        correlacionId: quien.correlacionId,
      });
      try {
        await puertos.enTransaccion(quien, (contexto) =>
          apuntarElFalloDelAvisoDeGlovo(
            contexto,
            avisoId,
            fallo instanceof Error ? fallo.message : String(fallo),
          ),
        );
      } catch {
        // Sin base no hay nada que apuntar: el reloj lo verá igual sin atender.
      }
      return false;
    }
  }

  /**
   * Un aviso de Uber, atendido en su transacción: si falla, se deshace lo suyo y se apunta el porqué
   * en otra, para que el reloj lo vuelva a intentar. Si se atendió.
   */
  async function atenderUnAvisoDeUber(quien: QuienLlama, avisoId: string): Promise<boolean> {
    try {
      await puertos.enTransaccion(quien, (contexto) => atenderElAvisoDeUber(contexto, avisoId));
      return true;
    } catch (fallo) {
      await apuntarUnFallo(fallo, {
        mensaje: 'un aviso de Uber no se ha podido atender: lo vuelve a intentar el reloj',
        correlacionId: quien.correlacionId,
      });
      try {
        await puertos.enTransaccion(quien, (contexto) =>
          apuntarElFalloDelAviso(
            contexto,
            avisoId,
            fallo instanceof Error ? fallo.message : String(fallo),
          ),
        );
      } catch {
        // Sin base no hay nada que apuntar: el reloj lo verá igual sin atender.
      }
      return false;
    }
  }
}

/**
 * El permiso que la operación declara, comprobado **antes de ejecutar nada**.
 *
 * ── Por qué esto no estaba y hacía falta ─────────────────────────────────────
 *
 * `exige` existía en el contrato desde M2 y **no lo miraba nadie**. Las
 * operaciones quedaban protegidas igualmente, porque las políticas de M1 no
 * dejan escribir sin permiso, pero la protección llegaba **en forma de error de
 * Postgres**: un cocinero que intentaba invitar a alguien recibía un `500` y un
 * «se nos ha roto algo por dentro», que además de feo es mentira. No se había
 * roto nada: es que no puede.
 *
 * Ahora se comprueba aquí, una vez, para todas. Y las políticas siguen debajo,
 * que es lo que de verdad protege: esto sirve para **decirlo bien**, no para
 * proteger (principio 7).
 *
 * El permiso se resuelve sobre el local de la sesión. Los de ámbito de
 * organización —plan, facturación, catálogo maestro— se resuelven sobre ella.
 *
 * **Y el nivel depende de lo que se haga** (M7): una consulta pide poder ver, un
 * comando pide poder editar. Es lo que dice la matriz de M1 con sus tres estados
 * —sin acceso, ver, y ver y editar—, y lo que el despachador no distinguía.
 *
 * ── Y la organización, solo para lo que es de la organización ────────────────
 *
 * Hasta M7, si el nivel del local no llegaba, se preguntaba **además** por el de
 * toda la organización. Ese no mira los recortes de cada local, así que **un
 * recorte no llegaba a esta puerta**: a quien el gerente le había dejado un
 * permiso solo para ver en su local, el despachador le dejaba pasar a editar con
 * el nivel de su rol. Lo paraba la política de la base, más abajo, con un error
 * que no decía la verdad.
 *
 * Ahora: con un local en la sesión manda el nivel **de ese local**, que es el que
 * miran las políticas; la organización se pregunta solo para los permisos que son
 * suyos —plan, facturación, locales, catálogo maestro— o cuando la sesión no está
 * en ningún local, como la vista consolidada de una cadena.
 */
async function tienePermiso(
  contexto: Contexto,
  exige: Permiso | undefined,
  para: 'ver' | 'editar',
): Promise<boolean> {
  if (exige === undefined) return true;
  if (contexto.sesion === null) return false;

  const { localId, organizacionId } = contexto.sesion;
  const alcanza = (nivel: string | null | undefined) =>
    para === 'editar' ? nivel === 'ver_y_editar' : nivel === 'ver' || nivel === 'ver_y_editar';

  const filas = await contexto.sql<
    { ambito: string; en_el_local: string | null; en_la_organizacion: string | null }[]
  >`
    select p.ambito::text as ambito,
           case when ${localId}::uuid is null then null
                else estook.nivel_de_permiso(${contexto.personaId}::uuid, ${localId}::uuid, ${exige})::text
           end as en_el_local,
           case when ${organizacionId}::uuid is null then null
                else estook.nivel_de_permiso_en_organizacion(
                       ${contexto.personaId}::uuid, ${organizacionId}::uuid, ${exige}
                     )::text
           end as en_la_organizacion
      from estook.permiso p
     where p.codigo = ${exige}
  `;

  const fila = filas[0];
  if (fila === undefined) return false;

  if (fila.ambito === 'organizacion') {
    return alcanza(fila.en_la_organizacion) || alcanza(fila.en_el_local);
  }
  return localId !== null ? alcanza(fila.en_el_local) : alcanza(fila.en_la_organizacion);
}

/**
 * Un fallo previsto es un resultado, no una excepción. Lo que no está previsto
 * se convierte en «se nos ha roto algo por dentro» y se registra por dentro,
 * pero nunca sale una traza ni un nombre de tabla.
 */
async function conFallosTraducidos(hacer: () => Promise<Resultado>): Promise<Resultado> {
  try {
    return await hacer();
  } catch (fallo) {
    if (fallo instanceof FalloDeAplicacion) {
      return {
        estado: 'fallo',
        codigo: fallo.codigo,
        ...(fallo.detalle ? { detalle: fallo.detalle } : {}),
      };
    }

    // Una política de M1 que dice que no **no es un fallo nuestro**: es la
    // seguridad haciendo su trabajo. Postgres lo cuenta con el código `42501`, y
    // sin traducirlo salía «se nos ha roto algo por dentro», que es mentira y
    // además manda a la persona a reintentar algo que nunca va a poder hacer.
    if (esFaltaDePermiso(fallo)) return { estado: 'fallo', codigo: 'sin_permiso' };

    throw fallo;
  }
}

function esFaltaDePermiso(fallo: unknown): boolean {
  return (
    typeof fallo === 'object' &&
    fallo !== null &&
    'code' in fallo &&
    (fallo as { code?: unknown }).code === '42501'
  );
}
