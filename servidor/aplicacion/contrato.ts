import type { z } from 'zod';
import type { CodigoDeError, FuncionDelAparato } from '@estook/dominio';
import type { Permiso } from '@estook/permisos';
import type { AlmacenDeFicheros } from '../infraestructura/almacen.ts';
import type { CorreoSaliente } from '../infraestructura/correo.ts';
import type { Callejero } from '../infraestructura/cartociudad.ts';
import type { LugaresDeGoogle } from '../infraestructura/google.ts';
import type { IdentidadDeGoogle } from '../infraestructura/identidad-de-google.ts';
import type { MovilSaliente } from '../infraestructura/movil.ts';
import type { AlSegundo } from '../infraestructura/al-segundo.ts';
import type { MotorDePdf } from '../infraestructura/pdf.ts';
import type { Pagos } from '../infraestructura/stripe.ts';
import type { Tapaya } from '../infraestructura/tapaya.ts';
import type { Glovo } from '../infraestructura/glovo.ts';
import type { Uber } from '../infraestructura/uber.ts';
import type { SesionViva, Sql } from '../infraestructura/postgres.ts';
import type { ModeloDeFogon } from '../ia/modelo.ts';
import type { Verifacti } from '../facturacion/verifacti.ts';

/**
 * El contrato de la capa de aplicacion (M2).
 *
 * Dos cosas, y solo dos:
 *
 *   CONSULTA  lee. No cambia nada, no deja evento, no necesita clave.
 *   COMANDO   cambia algo. Es idempotente, deja auditoria y puede publicar
 *             eventos.
 *
 * Es la regla 3 del Plan puesta en tipos: **el cliente llama comandos y lee
 * vistas**. Nunca escribe en una tabla de dominio.
 */

export interface Contexto {
  readonly sql: Sql;
  /**
   * Quien pregunta. Desde M4 **no lo dice el cliente**: sale de resolver el
   * token de sesion contra la base de datos.
   */
  readonly personaId: string | null;
  readonly correlacionId: string;
  /** El instante que decide el servidor. Nunca se lee un reloj aqui (regla 10). */
  readonly ahora: Date;
  /**
   * La sesion viva, con su contexto (M4).
   *
   * De aqui sale el local que se esta mirando, y no de lo que mande el cliente:
   * fiarse del identificador que llega en la peticion es el error tipico que M1
   * avisa de no cometer. Cambiar de local cambia esta fila, no abre sesion nueva.
   */
  readonly sesion: SesionViva | null;
  /**
   * Donde acaban los ficheros (M5). Nulo cuando no hay ninguno enchufado, y
   * entonces subir un logo **dice que no se puede** en vez de romperse.
   *
   * Es un puerto, como `sql`: la capa de aplicacion no sabe si detras hay
   * Supabase Storage o un mapa en memoria.
   */
  readonly almacen: AlmacenDeFicheros | null;
  /**
   * Google Places (M7, entrega 5). Nulo sin clave, y entonces buscar el local
   * **dice que Google no está conectado** en vez de romperse (0022, 0040).
   */
  readonly google: LugaresDeGoogle | null;
  /**
   * El callejero oficial, para proponer la calle en lo de llevar (0257). Opcional: sin él, se escribe a mano
   * como siempre.
   */
  readonly callejero?: Callejero | null;
  /**
   * El correo que sale (0042). Nulo sin `RESEND_API_KEY`, y entonces crear cuenta
   * con correo **dice que todavía no se puede** en vez de romperse.
   */
  readonly correo: CorreoSaliente | null;
  /** Entrar con Google (0042). Nulo sin el cliente de OAuth y su secreto. */
  readonly identidadDeGoogle: IdentidadDeGoogle | null;
  /**
   * El pago, con Stripe (0048). Nulo sin `STRIPE_SECRET_KEY`, y entonces pagar
   * **dice que el pago no está abierto** en vez de romperse.
   */
  readonly pagos: Pagos | null;
  /**
   * El motor de los PDF (0068). Nulo sin las claves de Cloudflare, y entonces pedir
   * un PDF **dice que todavía no están encendidos** en vez de romperse.
   */
  readonly pdf: MotorDePdf | null;
  /**
   * Los avisos al móvil (0070). Nulo sin las claves VAPID, y entonces Ajustes dice que
   * todavía no están encendidos: todo sigue llegando a la campana y al correo.
   */
  readonly movil: MovilSaliente | null;
  /**
   * El toque «hay algo nuevo» del chat, al segundo (C1 · 0073). Nulo sin las
   * credenciales de Supabase, y entonces la app pregunta cada poco: nada se pierde.
   * Opcional para que lo que no es el chat no tenga que saber que existe.
   */
  readonly alSegundo?: AlSegundo | null;
  /**
   * El modelo de Fogón (Fogón 1 · 1, 0097). Nulo sin `AI_API_KEY`, y entonces Fogón
   * **dice que no está conectado** en vez de romperse. Opcional para que lo que no es
   * Fogón no tenga que saber que existe.
   */
  readonly fogon?: ModeloDeFogon | null;
  /**
   * Verifacti, la facturación (T6 · 1, 0126). Nulo sin `VERIFACTI_CLAVE_DE_CUENTA`, y entonces
   * el alta de facturación **dice que todavía no está conectada** en vez de romperse.
   * Opcional para que lo que no es la facturación no tenga que saber que existe.
   */
  readonly facturacion?: Verifacti | null;
  /**
   * El cobro con tarjeta, con Tapaya (Estook Pay · 2, 0161). Nulo sin `TAPAYA_CLAVE_SECRETA`,
   * y entonces activarlo **dice que todavía no está abierto** en vez de romperse. Opcional
   * para que lo que no es el cobro con tarjeta no tenga que saber que existe.
   */
  readonly cobroConTarjeta?: Tapaya | null;
  /**
   * Uber Eats (M29 · 1 · 2, 0183). Nulo sin `UBER_CLIENT_ID` o sin `UBER_CLIENT_SECRET`, y entonces
   * Integraciones **dice que todavía no está abierto** en vez de romperse. Opcional para que lo que no
   * es Uber no tenga que saber que existe.
   */
  readonly uber?: Uber | null;
  /**
   * Glovo (M29 · Glovo · 1, 0184). Nulo sin `GLOVO_TOKEN`, y entonces Integraciones **dice que todavía
   * no está abierto** en vez de romperse.
   */
  readonly glovo?: Glovo | null;
  /**
   * **Lo hecho sin conexión** (0070): cuántos milisegundos hace que se hizo, según el
   * móvil, que lo ha tenido guardado hasta volver la señal. Nulo, o sin poner, si se
   * hace ahora. Solo llega a los comandos que lo declaran (`sinConexion`), y la hora
   * la cuenta el servidor con su reloj (`laHoraDeLoHecho`): el móvil no dice qué hora
   * es, dice cuánto hace.
   */
  readonly hechoHaceMs?: number | null;
  /**
   * **Ya llegó a la cocina por la caja de centro** (T5 · 2 · 2, 0123): sin internet, la caja
   * lo imprimió y lo enseñó a la pantalla de cocina. No se vuelve a mandar al papel, y `ahora`
   * es la hora a la que llegó a la cocina. Solo con `hechoHaceMs`.
   */
  readonly porLaCaja?: boolean;
  /**
   * Desde qué dirección llega la petición, tal como la ve la API, o nulo (0041).
   *
   * **Solo para la auditoría del admin.** No decide nada: una dirección se puede
   * falsear y cambia en cada red móvil. Sirve para leer después «desde dónde se
   * hizo», que es lo que se pregunta cuando algo no cuadra.
   */
  readonly desde: string | null;
}

/**
 * Lo que puede salir mal, dicho con el catalogo de errores en cristiano.
 *
 * Escrito sin propiedades de constructor a proposito: asi el fichero se puede
 * ejecutar tal cual en cualquier sitio que solo sepa quitar los tipos, sin
 * compilar. Es lo que permite arrancar la API contra Supabase sin construir nada.
 */
export class FalloDeAplicacion extends Error {
  readonly codigo: CodigoDeError;
  readonly detalle: Record<string, unknown> | undefined;
  /**
   * **Lo escrito antes de fallar se guarda** (repaso de la 0042).
   *
   * Un fallo normal deshace la transacción entera, y es lo que se quiere casi
   * siempre. Pero hay fallos que **son** el dato: el intento de contraseña que
   * no cuadra tiene que quedar contado, o el bloqueo a los cinco intentos no
   * bloquea nunca. Y eso es exactamente lo que pasaba desde M4: `entrar` apuntaba
   * el intento, fallaba, y el fallo se llevaba el apunte por delante.
   *
   * Solo se usa donde se ha escrito a propósito lo que hay que conservar.
   */
  readonly conservarLoHecho: boolean;

  constructor(
    codigo: CodigoDeError,
    detalle?: Record<string, unknown>,
    opciones?: { readonly conservarLoHecho?: true },
  ) {
    super(codigo);
    this.name = 'FalloDeAplicacion';
    this.codigo = codigo;
    this.detalle = detalle;
    this.conservarLoHecho = opciones?.conservarLoHecho === true;
  }
}

/** Un fallo que no deshace lo escrito antes de él. Ver `conservarLoHecho`. */
export function falloQueSeGuarda(
  codigo: CodigoDeError,
  detalle?: Record<string, unknown>,
): FalloDeAplicacion {
  return new FalloDeAplicacion(codigo, detalle, { conservarLoHecho: true });
}

/**
 * Las tres puertas que M4 pone delante de cada operacion.
 *
 * Ninguna es opcional por comodidad: cada una existe porque hay un estado en el
 * que dejar pasar seria un fallo de seguridad, y **la excepcion se declara en la
 * operacion**, no se comprueba a mano dentro de ella. Lo que se comprueba a mano
 * se olvida en la operacion numero cuarenta.
 */
export interface Puertas {
  /**
   * Se puede llamar sin haber entrado. Solo `entrar`, y las publicas del dia que
   * exista la carta digital (M11).
   */
  readonly sinSesion?: true;
  /**
   * **Lo que devuelve lleva un secreto**, asi que no se guarda para repetirlo.
   *
   * La idempotencia de M2 guarda la respuesta de la primera vez en
   * `estook.clave_de_idempotencia` y la devuelve tal cual en los reintentos. Eso
   * esta bien para «se ha apuntado la merma»; para un token de sesion, un PIN o
   * el secreto del segundo factor **es guardar la credencial en una tabla**,
   * durante veinticuatro horas, y en claro.
   *
   * Y seria absurdo: la sesion guarda solo la huella del token justamente para
   * que quien se lleve la base de datos no se lleve ninguna sesion. Guardar el
   * token al lado tiraria esa decision a la basura.
   *
   * Asi que estos comandos **no se recuerdan**. Un reintento vuelve a
   * ejecutarlos y genera otro secreto: otra sesion, otro PIN. Es lo correcto:
   * los dos son baratos, el viejo deja de valer, y nadie se queda con una
   * credencial en un sitio donde no tiene que estar.
   */
  readonly conSecreto?: true;
  /**
   * **Se repite cada poco y da igual cuántas veces llegue**, así que tampoco se
   * recuerda (23-sep-2026).
   *
   * Es el «sigo aquí» de la app abierta: uno por minuto y aparato, todo el día.
   * Guardarlos en `estook.clave_de_idempotencia` sería llenar esa tabla de avisos
   * que no hay que repetir nunca, porque repetirlo ya es lo mismo: «se le vio ahora».
   * Solo lo declara lo que es así de verdad; lo que suma, resta o crea algo se
   * recuerda siempre.
   */
  readonly sinRecordar?: true;
  /**
   * **Se puede haber hecho sin conexión** (I · 0070): el móvil lo guardó sin señal y
   * lo manda al volver, diciendo cuánto hace. Solo fichar, la pausa y apuntar una
   * merma (mejora 15). Lo que no lo declara y llega con «hecho hace» se rechaza: un
   * pedido mandado ayer a las nueve no es un pedido de ayer a las nueve.
   */
  readonly sinConexion?: true;
  /**
   * **Hasta cuándo** se acepta lo hecho sin conexión, si no es la semana de siempre: lo cobrado sin
   * internet, un mes (0157), para que nada cobrado se quede sin su ticket.
   */
  readonly sinConexionHastaMs?: number;
  /**
   * Se puede llamar con la sesion a medias, esperando el segundo factor. Solo lo
   * que hace falta para terminarlo o para irse.
   */
  readonly aunSinDobleFactor?: true;
  /**
   * Se puede llamar cuando hay que cambiar la contrasena antes de nada. Solo
   * cambiarla y salir.
   */
  readonly aunConClavePorCambiar?: true;
  /**
   * Se puede llamar desde una visita de demostracion (M5).
   *
   * «Modo demostracion aparte, con un restaurante ficticio entero. Se entra y se
   *  sale **sin dejar rastro**» (Manifiesto 8).
   *
   * Y la forma de que no quede rastro no es limpiar despues —eso necesitaria un
   * proceso de fondo que todavia no existe, y un fallo a mitad dejaria datos de
   * mentira dentro del restaurante de ejemplo—, sino **no dejar escribir**.
   *
   * Asi que una visita de demostracion puede consultar todo lo que quiera y no
   * puede ejecutar ningun comando, salvo los que declaren esto: salir, y poco
   * mas. Se comprueba en el despachador, en el mismo sitio que las tres puertas
   * de M4, porque lo que se comprueba a mano se olvida en la operacion numero
   * cuarenta.
   */
  readonly enDemostracion?: true;
  /**
   * **Se puede aunque la cuenta no esté pagada** (0048).
   *
   * «Sin pago no hay app» (Richi, 25-sep): con la cuenta sin pagar no pasa nada,
   * y en solo lectura no pasa ningún comando. Lo que sí tiene que pasar para poder
   * pagar o irse —quién soy, la suscripción, pagar, el portal, salir, la
   * contraseña— lo declara aquí. **Lo que no dice nada queda cerrado**, así que una
   * operación nueva no abre un agujero por olvidarse de esto. Lo cumple el
   * despachador, que es la quinta puerta.
   */
  readonly sinPagar?: true;
  /**
   * **Se puede hacer desde un local cerrado** (0234). En uno cerrado se mira y no se toca: no pasa ningún
   * comando que no lo declare, salvo los de `sinPagar`, que son los de la persona y los de pagar.
   */
  readonly enUnLocalCerrado?: true;
  /**
   * **Es de una venta que ya se hizo** (0234): corregir o devolver un ticket o una factura, hacer la factura
   * que pide un cliente, mandarla. La ley obliga a hacerlo hasta cuatro años después (RD 1619/2012, art. 15.3),
   * así que se puede también con el local cerrado, sin volver a abrirlo.
   */
  readonly deUnaVentaHecha?: true;
  /**
   * **Empieza algo nuevo en el servicio** (0234): abrir la caja o una mesa. En un local al que ya le ha
   * llegado su día, deja de poderse al acabar ese día de servicio; terminar lo abierto se puede siempre.
   */
  readonly empiezaServicio?: true;
  /**
   * **Solo para el admin** (0041). La operación exige una sesión abierta desde el
   * admin, de una persona con acceso vivo y **con el segundo factor montado**.
   *
   * Lo comprueba el despachador antes de ejecutar nada, igual que las otras
   * puertas. Y al revés también: una sesión del admin no vale para ninguna
   * operación que no lo declare, así que un token del admin robado no abre la
   * app de nadie, y uno de la app no abre el admin.
   */
  readonly soloAdmin?: true;
  /** Además de admin, con este nivel. Hoy solo existe la exigencia de «total». */
  readonly nivelDeAdmin?: 'total';
  /**
   * Una operación de la app que también se usa desde el admin: salir, cambiar la
   * contraseña y montar el segundo factor. Son de la persona, no del sitio.
   */
  readonly tambienEnElAdmin?: true;
  /**
   * **Desde Estook TPV** (T1 · 0107). Un aparato vinculado, con quien tecleó su PIN,
   * **no es una puerta a la gestión** (Anexo 3.4 y 11.3): solo pasa lo que lo declara.
   *
   *   · `'tambien'`  desde la app y desde un aparato (marcar un agotado)
   *   · `'solo'`     solo desde un aparato vinculado: la sala, y lo del propio TPV. Así
   *                  Estook TPV no se abre con la sesión de Estook en ningún aparato
   *
   * Lo que no dice nada **no pasa desde un aparato**, así que una operación nueva no
   * abre la gestión por olvidarse de esto. Lo cumple el despachador, como el admin.
   */
  readonly enElTpv?: 'tambien' | 'solo';
  /**
   * **Es de Estook TPV, y Estook TPV es de Pro** (0120; S1 · Cada plan, lo suyo, 0147). Lo que
   * se hace en un aparato ya lo cierra la puerta del pago; esto es para lo de Estook TPV que se
   * hace **desde Estook, con la sesión de una persona**: el alta de facturación, la factura a mano
   * y la de una señal, el ticket de prueba y la pantalla de cocina. Sin Pro, `estook_tpv_es_de_pro`.
   *
   * Lo que **no** lo declara a propósito, porque un local que deja Pro no pierde lo suyo: ver y
   * descargar sus tickets, facturas y cierres de caja, y lo que la ley pide sobre lo ya cobrado
   * (la factura de un ticket, devolver, corregir y anular). Una prueba clasifica cada operación
   * de Estook TPV en uno de los dos lados, para que una nueva no se quede sin decidir.
   */
  readonly deEstookTpv?: true;
  /**
   * **El plan de gestión no la lleva** (0231): Jornadas, los informes de Negocio, el análisis de la carta y
   * de la zona, y las apps de reparto. Con ese plan, `gestion_no_lo_lleva`; los demás no lo notan. Lo de
   * Estook TPV ya lo cierran las dos puertas de arriba. Una prueba obliga a decidir cada operación nueva.
   */
  readonly noEnGestion?: true;
  /**
   * **En qué aparatos**, si no vale en todos: lo que separa la caja del comandero es el
   * cajón, y un comandero no lo abre aunque teclee el gerente (Anexo 11.3, punto 5).
   */
  readonly enLosAparatos?: readonly FuncionDelAparato[];
  /**
   * **También con la llave del reparto** (0255): el turno que se da al móvil al salir a repartir, que
   * aguanta recargar y no pide el PIN. **Solo pasa lo que lo declara**, así que una operación nueva no se
   * abre por olvido; y lo que lo declara mira que el pedido lo lleve esa persona.
   */
  readonly enElReparto?: true;
}

export interface Consulta<Entrada, Salida> extends Puertas {
  readonly nombre: string;
  readonly entrada: z.ZodType<Entrada>;
  /** Que hace falta para poder preguntarlo. Vacio = con estar dentro basta. */
  readonly exige?: Permiso;
  ejecutar(contexto: Contexto, entrada: Entrada): Promise<Salida>;
}

export interface Comando<Entrada, Salida> extends Puertas {
  readonly nombre: string;
  readonly entrada: z.ZodType<Entrada>;
  readonly exige?: Permiso;
  ejecutar(contexto: Contexto, entrada: Entrada): Promise<Salida>;
}

/** Azucar para declararlos sin repetir el tipo. */
export function consulta<Entrada, Salida>(c: Consulta<Entrada, Salida>): Consulta<Entrada, Salida> {
  return c;
}

export function comando<Entrada, Salida>(c: Comando<Entrada, Salida>): Comando<Entrada, Salida> {
  return c;
}
