/**
 * La dirección de la carta de un local (entrega O, punto 20 · decisión 0047).
 *
 * **La del QR, siempre la de producción**, aunque se esté probando en otra
 * máquina: un QR impreso con `localhost` no lo abre nadie. Y sin almohadilla
 * (`/carta/ikatz`, no `/carta/#/ikatz`): es una dirección que se imprime una vez y
 * no cambia, y la almohadilla es un detalle de cómo se publica hoy la app (0008)
 * que no tiene por qué quedar grabado en cuatrocientas mesas.
 */
export const DIRECCION_DE_ESTOOK = 'https://estook.com';

export function direccionDeLaCarta(direccion: string): string {
  return `${DIRECCION_DE_ESTOOK}/carta/${direccion}`;
}

/** De una dirección de la barra del navegador, la de la carta: `/carta/ikatz/` → `ikatz`. */
export function laCartaDeLaDireccion(camino: string): string | null {
  const encontrada = /^\/carta\/([a-z0-9]([a-z0-9-]{0,78}[a-z0-9])?)\/?$/i.exec(camino);
  return encontrada?.[1]?.toLowerCase() ?? null;
}

// ═══ Tu enlace: el que elige el local (0196) ═══════════════════════════════════

/** Lo más corto y lo más largo de un enlace que elige el local. */
export const LARGO_DEL_ENLACE = { minimo: 3, maximo: 40 } as const;

/**
 * Lo que no puede ser el enlace de nadie: el nombre de Estook (nadie se hace pasar por Estook) y las
 * palabras de sus propias páginas.
 */
export const ENLACES_RESERVADOS: readonly string[] = [
  'estook',
  'admin',
  'administrador',
  'soporte',
  'ayuda',
  'api',
  'app',
  'www',
  'carta',
  'factura',
  'reservar',
];

/**
 * **Lo escrito, como enlace**: «Casa Pepe Sevilla» → `casa-pepe-sevilla`; sin tildes ni eñes
 * («Cañas» → `canas`), en minúsculas, con guiones entre palabras y sin guiones de más.
 */
export function comoEnlace(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .replace(/-{2,}/g, '-');
}

export type ProblemaDelEnlace = 'corto' | 'largo' | 'forma' | 'reservado';

/** Qué le pasa al enlace, o nulo si vale (lo libre lo dice la base: lo mira en todo Estook). */
export function loQueLePasaAlEnlace(enlace: string): ProblemaDelEnlace | null {
  if (enlace.length < LARGO_DEL_ENLACE.minimo) return 'corto';
  if (enlace.length > LARGO_DEL_ENLACE.maximo) return 'largo';
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(enlace) || enlace.includes('--')) return 'forma';
  if (ENLACES_RESERVADOS.includes(enlace)) return 'reservado';
  return null;
}

export const LO_QUE_LE_PASA_AL_ENLACE: Readonly<Record<ProblemaDelEnlace, string>> = {
  corto: `Tiene que tener al menos ${String(LARGO_DEL_ENLACE.minimo)} letras.`,
  largo: `Como mucho, ${String(LARGO_DEL_ENLACE.maximo)} letras.`,
  forma: 'Solo letras, números y guiones, sin guion al principio ni al final.',
  reservado: 'Ese enlace no se puede usar.',
};
