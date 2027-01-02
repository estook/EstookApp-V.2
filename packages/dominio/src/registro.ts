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

import { centimos, entreFactor } from './dinero.ts';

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

// ── Las condiciones ──────────────────────────────────────────────────────────

/**
 * **La versión de las condiciones, la privacidad y el contrato de datos** (0235, 0274): la enseña la web y la guarda el servidor, con su
 * día, al crear cada cuenta, al unirse al equipo y al volver a aceptarlas (0278). Se cambia cada vez que cambie el
 * texto: así se sabe qué aceptó cada uno, y a quien lleva la cuenta se le dice en su Panel. Si cambia dos veces el
 * mismo día, la segunda lo dice.
 */
export const VERSION_DE_LAS_CONDICIONES = '2 de enero de 2027 (2.ª)';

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
  /** Qué suma este plan, en dos o tres palabras: va encima del nombre (0235). */
  readonly enCorto: string;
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
  /** El plan que va dentro de este: «Todo lo de Gestión, y además». */
  readonly todoLoDe?: string;
  /** Lo que lleva. **Solo lo que hace hoy** (0235): lo que aún no existe va en `prontoLleva`. */
  readonly loQueLleva: readonly string[];
  /** Lo que llevará y todavía no está: sale con «Próximamente». */
  readonly prontoLleva?: readonly string[];
  /**
   * **Con qué se cobra al cliente del restaurante** (0235). Estook no cobra: lo apunta. Sin nombrar aquí
   * comisiones de nadie, que van en las condiciones (Richi, 27-dic).
   */
  readonly comoSeCobra?: string;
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
/**
 * **Lo que se ofrece, dicho corto** (Richi, 30-dic; 0252): quien lo lee no conoce la app. Ni cómo funciona por
 * dentro, ni frases de charla.
 */
const EL_ALMACEN_DESCUENTA = 'El almacén se actualiza solo con cada venta';
/** En los planes con Estook TPV. */
const COMPATIBLE = 'Compatible con Windows y Android';
const LOS_PLATOS_QUE_DEJAN_MAS = 'Tus platos más vendidos y más rentables';
/** Va en las fichas de los planes (Richi, 28-dic; 0239), menos en la de Pay, que es Pro con los pagos (0252). */
const EL_APPCC = 'APPCC digital: registros, trazabilidad e informe para Sanidad';
const CADA_VENTA_AL_MOMENTO = 'Ventas de sala, barra y para llevar, al momento';

/** Lo primero que nota quien pasa de Gestión a Pro: las mismas frases que se leen al elegir plan. */
export const LO_QUE_GANAS_CON_PRO: readonly string[] = [
  CADA_VENTA_AL_MOMENTO,
  EL_ALMACEN_DESCUENTA,
  LOS_PLATOS_QUE_DEJAN_MAS,
];

export const PLANES: readonly Plan[] = [
  {
    // Gestión (0224, 0227 y 0231): sin Estook TPV, sin Pausa y sin límite de personas.
    codigo: 'gestion',
    nombre: 'Gestión',
    enCorto: 'Controlas',
    paraQuien: 'Las compras, los costes y el equipo, en un solo sitio.',
    alMesPorLocal: 1_499,
    alAnoPorLocal: 16_489,
    // Encendido desde la 0232. **La última palabra la tiene el servidor** (`seContratan`): la app y la web
    // se publican solas al fusionar, antes de que la API y la base estén listas para cobrarlo.
    proximamente: false,
    loQueLleva: [
      'Registro de compras con una foto del albarán',
      'El coste y el margen de cada plato',
      'Carta digital con QR, fotos y alérgenos',
      'Turnos, fichajes y chat del equipo',
      EL_APPCC,
      'Las ventas del día, a mano o con una foto',
      'Fogón, la IA: 120 fotos y 30 preguntas al mes',
    ],
    comoSeCobra: 'Con tu caja de siempre. No incluye TPV.',
  },
  {
    codigo: 'esencial',
    nombre: 'Esencial',
    enCorto: 'Conectas tu TPV',
    paraQuien: 'Para seguir con el TPV que ya tienes. Primero, con Ágora.',
    alMesPorLocal: 3_900,
    alAnoPorLocal: 42_900,
    // Richi, 2-dic: «esta versión se va a quedar aún parada hasta que metamos los conectores».
    proximamente: true,
    todoLoDe: 'Gestión',
    loQueLleva: [
      // Los conectores de otro TPV son de Esencial (0120). El primero, Ágora (0160).
      'Conexión con tu TPV: las ventas llegan solas',
      EL_ALMACEN_DESCUENTA,
      LOS_PLATOS_QUE_DEJAN_MAS,
      EL_APPCC,
      'Fogón, la IA: 100 créditos al mes',
    ],
    comoSeCobra: 'Con el TPV que ya tienes. No incluye Estook TPV.',
  },
  {
    codigo: 'pro',
    nombre: 'Pro',
    enCorto: 'Versión TPV',
    paraQuien: 'La gestión y el TPV, juntos: la sala, la cocina y la caja.',
    alMesPorLocal: 6_900,
    alAnoPorLocal: 75_900,
    proximamente: false,
    todoLoDe: 'Gestión',
    loQueLleva: [
      // Estook TPV es de Pro (0120): la sala, la cocina y la caja, unidas a Estook.
      'Comandas desde la mesa, directas a cocina',
      CADA_VENTA_AL_MOMENTO,
      EL_ALMACEN_DESCUENTA,
      LOS_PLATOS_QUE_DEJAN_MAS,
      'Tickets y facturas como pide Hacienda',
      COMPATIBLE,
      EL_APPCC,
      'Fogón, la IA: 500 créditos al mes',
      'Te ayudamos a ponerlo en marcha',
    ],
    prontoLleva: ['Uber Eats y Glovo'],
    comoSeCobra:
      'En efectivo. Las tarjetas, con el datáfono que tengas contratado fuera de Estook. Estook lo registra todo.',
  },
  {
    codigo: 'pay',
    nombre: 'Pay',
    enCorto: 'Pagos integrados',
    paraQuien: 'El plan Pro, con los pagos con tarjeta integrados en Estook.',
    alMesPorLocal: 7_900,
    alAnoPorLocal: 86_900,
    // Se enciende cuando el cobro con Tapaya esté hecho (Estook Pay · 2, 0160).
    proximamente: true,
    todoLoDe: 'Pro',
    loQueLleva: [
      // Pay es Pro con el cobro dentro, y nada más (Richi, 29-dic; 0252): aquí no se repite lo que ya lleva Pro.
      'Puedes cobrar con tu teléfono Android',
      'Tap to Pay: tu cliente acerca la tarjeta al teléfono para pagar',
      COMPATIBLE,
    ],
    comoSeCobra: 'En efectivo y con tarjeta, en el mismo TPV.',
  },
  {
    codigo: 'pausa',
    nombre: 'Pausa',
    enCorto: 'Cerrado por temporada',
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

/** Una fila de «Qué cambia de un plan a otro» (0235): sí, no, o cómo es en cada plan. */
export interface UnaDiferencia {
  readonly que: string;
  readonly nota?: string;
  readonly en: Readonly<Record<Exclude<CodigoDePlan, 'pausa'>, boolean | string>>;
}

/** Lo que se enseña y todavía no se puede contratar o usar. */
export const PRONTO = 'Próximamente';

/** Solo lo que distingue a unos de otros: lo demás ya está en `loQueLleva`. */
export const LO_QUE_CAMBIA: readonly UnaDiferencia[] = [
  {
    que: 'Compras, costes, carta con QR y equipo',
    en: { gestion: true, esencial: true, pro: true, pay: true },
  },
  {
    que: 'Las ventas del día',
    nota: 'Cómo llegan a Estook',
    en: {
      gestion: 'Pones el total',
      esencial: 'Desde tu TPV',
      pro: 'Con cada cuenta',
      pay: 'Con cada cuenta',
    },
  },
  {
    que: 'El almacén descuenta lo vendido',
    en: { gestion: false, esencial: true, pro: true, pay: true },
  },
  {
    que: 'Qué platos te dejan más dinero',
    en: { gestion: false, esencial: true, pro: true, pay: true },
  },
  {
    que: 'Estook TPV: sala, cocina y caja',
    nota: COMPATIBLE,
    en: { gestion: false, esencial: false, pro: true, pay: true },
  },
  {
    que: 'Tickets y facturas para Hacienda',
    en: { gestion: false, esencial: false, pro: true, pay: true },
  },
  {
    que: 'Pagos con tarjeta',
    nota: 'Dónde paga tu cliente',
    en: {
      gestion: 'Tu datáfono',
      esencial: 'Tu datáfono',
      pro: 'Tu datáfono',
      pay: 'Tu móvil',
    },
  },
  {
    que: 'Uber Eats y Glovo',
    en: { gestion: false, esencial: false, pro: 'Pronto', pay: 'Pronto' },
  },
  {
    que: 'Fogón, la IA, cada mes',
    nota: 'Una pregunta gasta 1 crédito; leer un albarán, 3',
    en: {
      gestion: '120 fotos y 30 preguntas',
      esencial: '100 créditos',
      pro: '500 créditos',
      pay: '500 créditos',
    },
  },
  {
    que: 'Pausa si cierras una temporada',
    nota: '9 € al mes',
    en: { gestion: false, esencial: true, pro: true, pay: true },
  },
  {
    que: 'Ayuda para ponerlo en marcha',
    en: { gestion: false, esencial: false, pro: true, pay: true },
  },
];

/** A cuánto sale el mes pagando el año, para enseñarlo: se cobra el año entero. */
export function loQueSaleAlMes(alAno: number): number {
  return entreFactor(centimos(alAno), 12);
}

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
