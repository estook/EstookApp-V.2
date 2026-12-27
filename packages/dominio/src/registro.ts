/**
 * Crear cuenta, la oferta de prueba y los planes (0042).
 *
 * Hasta la 0042 no había registro abierto: las cuentas se creaban con un comando
 * (`bd:cuenta-de-verdad` y `bd:mi-negocio`). Richi lo abrió el 16 de septiembre de
 * 2026: desde la web, con correo y un código, o con Google; y quien crea su cuenta
 * **paga al empezar**, salvo cuando está encendida la oferta de prueba, que se
 * enciende y se apaga desde el admin.
 *
 * Aquí viven los números y las reglas que comparten el servidor, la app y la web.
 * Un número, un dueño (regla 6).
 */

// ── El código que llega por correo ───────────────────────────────────────────

/** Cuánto vale el código antes de caducar. */
export const MINUTOS_DEL_CODIGO_DE_REGISTRO = 30;

/** Fallos antes de tirar el código: seis cifras con cinco intentos no se adivinan. */
export const INTENTOS_DEL_CODIGO_DE_REGISTRO = 5;

/** Lo que hay que esperar para pedir otro código al mismo correo. */
export const SEGUNDOS_ENTRE_CODIGOS = 60;

/**
 * Cuántas cuentas se pueden empezar desde la misma dirección en una hora.
 *
 * Un restaurante no crea diez cuentas en una hora; quien lo hace está llenando la
 * base de basura o mandando correos a gente que no los ha pedido desde nuestro
 * dominio, que es lo que hace que el correo de Estook acabe en spam para todos.
 */
export const CUENTAS_POR_DIRECCION_A_LA_HORA = 10;

/**
 * Seis cifras al azar, con `crypto.getRandomValues`.
 *
 * Sin sesgo: se descartan los números que no caben enteros en el millón, porque
 * `n % 1_000_000` sobre un número de 32 bits haría algunos códigos más probables
 * que otros. Es poco, y es gratis hacerlo bien.
 */
export function codigoDeRegistro(): string {
  const tope = Math.floor(0x1_0000_0000 / 1_000_000) * 1_000_000;
  const azar = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(azar);
    const numero = azar[0] ?? 0;
    if (numero < tope) return String(numero % 1_000_000).padStart(6, '0');
  }
}

/** Si un texto tiene forma de código de registro. */
export function esCodigoDeRegistro(texto: string): boolean {
  return /^\d{6}$/.test(texto);
}

// ── La oferta de prueba ──────────────────────────────────────────────────────

/** Los días de prueba cuando se enciende la oferta sin decir cuántos. */
export const DIAS_DE_OFERTA_POR_DEFECTO = 12;
export const DIAS_DE_OFERTA_MINIMOS = 1;
export const DIAS_DE_OFERTA_MAXIMOS = 90;

export interface OfertaDePrueba {
  readonly activa: boolean;
  readonly dias: number;
}

// ── Los planes ───────────────────────────────────────────────────────────────

/**
 * Los planes que se cobran. **Cadena ya no es un plan** (0160; Richi, 2-dic-2026): los grupos
 * tienen un descuento por local. Las suscripciones que eran de Cadena pasaron a Pro (migración
 * 0149).
 */
export type CodigoDePlan = 'gestion' | 'esencial' | 'pro' | 'pay' | 'pausa';

export interface Plan {
  readonly codigo: CodigoDePlan;
  readonly nombre: string;
  /** En una frase, para quién es. */
  readonly paraQuien: string;
  /** Céntimos por local y mes, **sin IVA**: el IVA va aparte (Richi, 6-nov-2026, 0135). */
  readonly alMesPorLocal: number;
  /** Céntimos por local y año, sin IVA. Nulo si no hay pago anual. */
  readonly alAnoPorLocal: number | null;
  /**
   * **Próximamente** (0160): se enseña, pero todavía no se puede contratar. Quien ya lo tenía
   * sigue con él. Esencial espera a los conectores; Pay, a que el cobro con Tapaya esté hecho.
   */
  readonly proximamente: boolean;
  /** Lo que se cuenta en la pantalla de elegir plan. */
  readonly loQueLleva: readonly string[];
  /** Lo que se dice antes de pagar que **no** lleva (0231). */
  readonly loQueNoLleva?: readonly string[];
}

/**
 * **El descuento de los grupos** (0160; Richi, 2-dic-2026: «cadenas a partir de 3 restaurantes
 * descuento del 5 %»): desde tres locales, cada uno paga un 5 % menos, en cualquier plan. Con
 * dos, el precio normal.
 */
export const LOCALES_PARA_EL_DESCUENTO = 3;
export const DESCUENTO_DE_GRUPO = 5;

/**
 * Hasta cuántos locales se contratan solos, desde la pantalla. Con más, se habla con nosotros
 * (Manifiesto 32).
 */
export const LOCALES_SIN_HABLAR_CON_NOSOTROS = 10;

/**
 * **El correo de Estook para los clientes** (Richi, 2-dic): la ayuda, las dudas, lo que quieran
 * contarnos. Lo enseñan Ajustes, la web, los mensajes que dicen «escríbenos» y la respuesta de
 * los correos que manda Estook. El de entrar en el admin es otro, y no se enseña.
 */
export const CORREO_DE_AYUDA = 'info@estook.com';

/**
 * **El teléfono de Estook para los clientes** (Richi, 3-dic): el «¿Te has atascado?» de lo que
 * no se puede acabar solo, como el alta del cobro con tarjeta. Escrito para leerlo; para
 * llamar, `TELEFONO_DE_AYUDA_PARA_LLAMAR`.
 */
export const TELEFONO_DE_AYUDA = '672 29 62 26';
export const TELEFONO_DE_AYUDA_PARA_LLAMAR = 'tel:+34672296226';
/** Cuándo se atiende, por teléfono y por correo y **en todos los planes** (Richi, 25-dic; 0223). */
export const HORARIO_DE_AYUDA = 'de 9:00 a 22:00, de lunes a domingo';

/**
 * Los planes del Manifiesto (32), **sin IVA**: el IVA se suma aparte en cada cobro.
 *
 * **Los precios de verdad los cobra Stripe**: estos son los que se enseñan, y una prueba
 * comprueba que el anual sea **once meses: uno gratis** (Richi, 2-dic: «dos es demasiado»). Si un día cambian, se cambian aquí y se sube la versión
 * de su precio en `suscripcion.ts`, con su decisión. Los de hoy son los del 2-dic-2026 (0160):
 * **Esencial 39 €, Pro 69 € y Pay 79 €** por local, y Pausa 9 €, todos más IVA; desde tres
 * locales, un 5 % menos cada uno.
 */
export const PLANES: readonly Plan[] = [
  {
    // Gestión (0224, 0227 y 0231): sin Estook TPV, sin Pausa y sin límite de personas.
    codigo: 'gestion',
    nombre: 'Gestión',
    paraQuien: 'Lleva las compras, los costes y el equipo. Sigues cobrando con tu caja de siempre.',
    alMesPorLocal: 1_499,
    alAnoPorLocal: 16_489,
    // Encendido desde la 0232. **La última palabra la tiene el servidor** (`seContratan`): la app y la web
    // se publican solas al fusionar, antes de que la API y la base estén listas para cobrarlo.
    proximamente: false,
    loQueLleva: [
      'Almacén, compras y precios, con una foto',
      'Lo que cuesta cada plato',
      'Carta con QR y alérgenos',
      'Turnos, fichajes y chat del equipo',
      'El total del día, a mano o con foto',
      '120 fotos y 30 preguntas a Fogón al mes',
    ],
    loQueNoLleva: ['Sin TPV, cocina ni caja', 'Sin informes de lo que vende cada plato'],
  },
  {
    codigo: 'esencial',
    nombre: 'Esencial',
    paraQuien: 'Con el TPV que ya tienes: sus ventas entran solas en Estook. El primero, Ágora.',
    alMesPorLocal: 3_900,
    alAnoPorLocal: 42_900,
    // Richi, 2-dic: «esta versión se va a quedar aún parada hasta que metamos los conectores».
    proximamente: true,
    loQueLleva: [
      'Las ocho apps completas',
      'Carta digital con QR',
      'Documentos sin límite',
      'Acceso para tu gestoría',
      // Los conectores de otro TPV son de Esencial (0120). El primero, Ágora (0160).
      'Las ventas de tu TPV, conectadas (primero Ágora)',
    ],
  },
  {
    codigo: 'pro',
    nombre: 'Pro',
    paraQuien: 'Todo lo de Gestión, y además cobras con Estook TPV y tu datáfono.',
    alMesPorLocal: 6_900,
    alAnoPorLocal: 75_900,
    proximamente: false,
    loQueLleva: [
      // Estook TPV es de Pro (0120): la sala, la cocina y la caja, unidas a Estook.
      'Estook TPV: la sala, la cocina y la caja',
      'Tickets y facturas como pide Hacienda',
      'Las ventas entran solas',
      'El almacén baja solo con cada venta',
      'Con qué platos ganas más',
      'Uber Eats y para llevar',
      '500 créditos de Fogón al mes',
      'Te ayudamos a ponerlo en marcha',
    ],
  },
  {
    codigo: 'pay',
    nombre: 'Pay',
    paraQuien: 'Todo lo de Pro, y cobras con tarjeta en el móvil, sin datáfono.',
    alMesPorLocal: 7_900,
    alAnoPorLocal: 86_900,
    // Se enciende cuando el cobro con Tapaya esté hecho (Estook Pay · 2, 0160).
    proximamente: true,
    loQueLleva: [
      'Todo lo de Pro',
      'Cobra con tarjeta en el móvil y en los TPV Android',
      'Cobra desde la caja de Windows en el aparato vinculado',
      'Sin datáfono y sin comisión de Estook',
    ],
  },
  {
    codigo: 'pausa',
    nombre: 'Pausa',
    paraQuien: 'Para cierres de temporada o reformas: tus datos, guardados.',
    alMesPorLocal: 900,
    alAnoPorLocal: null,
    proximamente: false,
    loQueLleva: [
      'Solo lectura, con tus datos guardados y exportables',
      'Hasta seis meses, una vez al año',
      'Vuelves cuando quieras, sin penalización',
    ],
  },
];

/** Los planes que se pueden contratar hoy, sin la Pausa. */
export function losPlanesQueSeContratan(): readonly Plan[] {
  return PLANES.filter((p) => p.codigo !== 'pausa' && !p.proximamente);
}

export function planPorCodigo(codigo: string): Plan | undefined {
  return PLANES.find((p) => p.codigo === codigo);
}

// ── Google ───────────────────────────────────────────────────────────────────

/**
 * A dónde puede volver Google después de entrar (0042).
 *
 * Google solo vuelve a las direcciones apuntadas en el cliente de OAuth, y aquí
 * se repite la lista para que la API **no canjee un código** que diga venir de
 * otro sitio. Las de `localhost` son las de desarrollo y las pruebas: Google no
 * entrega códigos a una dirección que no esté apuntada en su consola, así que en
 * producción no abren nada.
 */
export const VUELTAS_DE_GOOGLE = [
  'https://estook.com/app/',
  'https://www.estook.com/app/',
  'http://localhost:5174/',
  // Estook TPV, para vincular el primer aparato con Google (la pausa del 8-nov, 0142). Hay que
  // apuntarlas también en el cliente de OAuth de Google, o Google no vuelve a ellas.
  'https://estook.com/tpv/',
  'https://www.estook.com/tpv/',
  'http://localhost:5178/',
] as const;

export type VueltaDeGoogle = (typeof VUELTAS_DE_GOOGLE)[number];
