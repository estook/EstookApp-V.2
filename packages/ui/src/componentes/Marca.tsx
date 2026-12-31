import { clases } from '../clases.ts';
import { usarSeVeOscuro } from '../ganchos/usarTema.ts';

/**
 * La marca · el logo y Fogón.
 *
 * ── De dónde salen las imágenes ──────────────────────────────────────────────
 *
 * De `public/marca/` de cada aplicación, no de un `import`. Es a propósito:
 * empaquetadas irían dentro del JavaScript inicial y contarían para el
 * presupuesto de B7, cuando lo que son es **dos sellos que se pintan después de
 * que la pantalla ya esté**. Como imagen suelta, el navegador las pide en
 * paralelo y no retrasan nada.
 *
 * **El logo es el SVG original de Richi** (3-dic-2026): el horizontal, sin «tu cocina,
 * bajo control» debajo, que se queda para el marketing. Hay dos, porque el negro
 * desaparece sobre un fondo oscuro: `estook-logo.svg` y `estook-logo-oscuro.svg`, con
 * las letras en blanco. Los reparte `herramientas/iconos-de-marca.mjs`. Fogón sigue en
 * PNG, que es su ilustración: lo reduce `herramientas/reducir-marca.mjs`.
 */
const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export const IMAGENES_DE_MARCA = {
  logo: `${BASE}marca/estook-logo.svg`,
  /** El mismo logo con las letras en blanco y el naranja intacto, para fondos oscuros. */
  logoOscuro: `${BASE}marca/estook-logo-oscuro.svg`,
  fogon: `${BASE}marca/fogon.png`,
  simbolo: `${BASE}marca/favicon.svg`,
  /** Los de las plataformas (0264): los reparte `herramientas/logos-de-las-plataformas.mjs`. */
  uberEats: `${BASE}marca/uber-eats.webp`,
  glovo: `${BASE}marca/glovo.webp`,
} as const;

export interface LogoProps {
  /** El alto en píxeles. El ancho lo pone la proporción. */
  readonly alto?: number;
  readonly className?: string;
  /** Siempre el de fondo oscuro: dentro del menú lateral, que es oscuro en los dos temas. */
  readonly enOscuro?: boolean;
}

export function Logo({ alto = 26, className, enOscuro: siempre = false }: LogoProps) {
  // El logo es negro: sobre el tema oscuro va el de letras blancas, o no se ve.
  const enOscuro = usarSeVeOscuro() || siempre;

  return (
    <img
      src={enOscuro ? IMAGENES_DE_MARCA.logoOscuro : IMAGENES_DE_MARCA.logo}
      // El nombre ya está en la imagen; para quien no la ve, aquí.
      alt="Estook"
      height={alto}
      style={{ height: alto }}
      className={clases('w-auto', className)}
      // La marca está arriba del todo: se pide con prioridad y sin esperar a que
      // aparezca en pantalla, porque ya lo está.
      loading="eager"
      decoding="async"
      draggable={false}
    />
  );
}

export interface IconoDeFogonProps {
  readonly size?: number;
  /** Qué dice, para quien no lo ve. Sin esto es decoración. */
  readonly titulo?: string;
}

/**
 * El símbolo de Fogón.
 *
 * No es un icono de Lucide: es la mascota, y tiene su propio dibujo. B3 asigna a
 * Fogón el icono `flame` para **los sectores y las listas**, donde todo va con el
 * mismo trazo; aquí, en la cabecera, va la mascota, que es lo que la hace
 * reconocible.
 */
export function IconoDeFogon({ size = 22, titulo }: IconoDeFogonProps) {
  return (
    <img
      src={IMAGENES_DE_MARCA.fogon}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="rounded-chico"
      decoding="async"
      draggable={false}
      {...(titulo === undefined ? { alt: '', 'aria-hidden': true } : { alt: titulo })}
    />
  );
}
