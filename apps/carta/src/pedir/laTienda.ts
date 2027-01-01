import type {
  Alergeno,
  ComoSeCobraElEnvase,
  DisenoDeLaCarta,
  Distintivo,
  EnOtraLengua,
  FormaEnLaPuerta,
  FraseDeLaTienda,
  LenguaDeLaCarta,
  PorQueNoSePide,
  Traducido,
} from '@estook/dominio';

/**
 * **Lo que devuelve el servidor de la tienda online** (0265): las mismas formas que
 * `servidor/aplicacion/comandos/pedir-online.ts` y `servidor/aplicacion/la-tienda-online.ts`.
 */
export interface OpcionEnLaTienda extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number;
  readonly alergenos: readonly Alergeno[];
}

export interface GrupoEnLaTienda extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly opciones: readonly OpcionEnLaTienda[];
}

export interface PlatoEnLaTienda extends Traducido<EnOtraLengua> {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precioCentimos: number;
  readonly foto: string | null;
  readonly miniatura: string | null;
  readonly alergenos: readonly Alergeno[];
  readonly distintivos: readonly Distintivo[];
  readonly picante: number;
  readonly agotado: boolean;
  readonly deBeber: boolean;
  readonly alcohol: boolean;
  readonly grupos: readonly GrupoEnLaTienda[];
}

export interface SeccionEnLaTienda extends Traducido<string> {
  readonly id: string;
  readonly nombre: string;
  readonly platos: readonly PlatoEnLaTienda[];
}

export interface UnaHora {
  readonly hora: string;
  readonly instante: string;
}

export interface LaTiendaAhora {
  readonly abierta: boolean;
  readonly porque: PorQueNoSePide | null;
  readonly abreALas: string | null;
  /** El reparto en pausa: se sigue pidiendo para recoger. */
  readonly sinDomicilio: boolean;
  readonly listoEn: number;
  readonly llegaEn: number;
  readonly horasDeRecoger: readonly UnaHora[];
  readonly horasDeLlegar: readonly UnaHora[];
  readonly agotados: readonly string[];
}

export interface LaTienda {
  readonly direccion: string;
  readonly nombre: string;
  readonly telefono: string | null;
  readonly mapa: string | null;
  readonly web: string | null;
  readonly logo: string | null;
  readonly color: string;
  readonly diseno: DisenoDeLaCarta;
  readonly portada: string | null;
  readonly frase: string | null;
  readonly lenguas: readonly LenguaDeLaCarta[];
  readonly secciones: readonly SeccionEnLaTienda[];
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly formasEnLaPuerta: readonly FormaEnLaPuerta[];
  /** Al recogerlo o en la puerta, y con tarjeta al pedir (0267). Una API de antes no lo dice. */
  readonly pagaAqui?: boolean;
  readonly pagaOnline?: boolean;
  readonly codigosPostales: readonly string[];
  readonly envase: { readonly como: ComoSeCobraElEnvase; readonly centimos: number };
  readonly envioCentimos: number | null;
  readonly envioGratisDesde: number | null;
  readonly pedidoMinimoCentimos: number | null;
  readonly vende: {
    readonly nombre: string;
    readonly nif: string | null;
    readonly direccion: string | null;
    readonly telefono: string | null;
    /** Una API de antes no lo dice (0275). */
    readonly correo?: string | null;
  };
  readonly ahora: LaTiendaAhora;
}

export type PasoDelPedido =
  | 'sin_pagar'
  | 'no_pagado'
  | 'recibido'
  | 'en_la_cocina'
  | 'listo'
  | 'en_camino'
  | 'entregado'
  | 'no'
  | 'cancelado'
  | 'anulado';

/** De aquí ya no se mueve: no hay nada que esperar. */
export const SE_ACABO: readonly PasoDelPedido[] = [
  'entregado',
  'no',
  'cancelado',
  'anulado',
  'no_pagado',
];

export interface MiPedido {
  readonly id: string;
  readonly direccion: string | null;
  readonly paso: PasoDelPedido;
  readonly porque: FraseDeLaTienda | null;
  readonly numero: number | null;
  readonly como: 'recoge' | 'domicilio';
  readonly nombre: string | null;
  readonly calle: string | null;
  readonly forma: FormaEnLaPuerta | null;
  /** Si paga con tarjeta al pedir (0267), en qué va. Una API de antes no lo dice. */
  readonly pago?: 'abierto' | 'retenido' | 'cobrado' | 'soltado' | 'devuelto' | null;
  /** Su página de pago, mientras se puede pagar. */
  readonly pagar?: string | null;
  readonly hora: string | null;
  readonly llegoEn: string;
  readonly caducaEn: string;
  readonly platos: readonly {
    readonly nombre: string;
    readonly enSuIdioma: string | null;
    readonly cantidad: number;
    readonly opciones: readonly string[];
    /** Una API de antes de la 0266 no lo manda. */
    readonly opcionesEnSuIdioma?: readonly string[];
    readonly importeCentimos: number;
  }[];
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
}

/** Con lo que se abre un pedido: nace en el móvil y solo la tiene quien lo hizo. */
export interface LaLlave {
  readonly id: string;
  readonly clave: string;
}

/** `#/mi-pedido?p=<id>&c=<llave>`: tras la almohadilla no viaja a ningún registro. */
export function laLlaveDelEnlace(almohadilla: string): LaLlave | null {
  const encontrado = /^#\/mi-pedido\?(.*)$/.exec(almohadilla);
  if (encontrado === null) return null;
  const datos = new URLSearchParams(encontrado[1] ?? '');
  const id = datos.get('p') ?? '';
  const clave = datos.get('c') ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[A-Za-z0-9_-]{22,64}$/.test(clave)) return null;
  return { id, clave };
}

/** Con `pagar`, al abrirlo se va derecho a la página de pago (0267): es el botón de dentro de otra web. */
export function elEnlaceDeMiPedido(l: LaLlave, pagar = false): string {
  return `#/mi-pedido?p=${l.id}&c=${l.clave}${pagar ? '&pagar=1' : ''}`;
}

export const vaAPagar = (almohadilla: string): boolean =>
  laLlaveDelEnlace(almohadilla) !== null && /[?&]pagar=1(&|$)/.test(almohadilla);

/** Con lo que vuelve de la página de pago (0267): `?pago=hecho&p=<id>`, sin la llave. */
export function comoVuelveDePagar(
  busqueda: string,
): { readonly id: string; readonly pago: 'hecho' | 'no' } | null {
  const datos = new URLSearchParams(busqueda);
  const pago = datos.get('pago');
  const id = datos.get('p') ?? '';
  return (pago === 'hecho' || pago === 'no') && /^[0-9a-f-]{36}$/i.test(id) ? { id, pago } : null;
}

/** Una llave nueva: 24 bytes al azar, que no se adivinan. */
export function unaLlaveNueva(): LaLlave {
  const al_azar = crypto.getRandomValues(new Uint8Array(24));
  const clave = btoa(String.fromCharCode(...al_azar))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  // `randomUUID` no está en un móvil viejo ni en una web sin candado.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
  const id = `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
  return { id, clave };
}
