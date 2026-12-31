import {
  IconoUbicacion,
  IconoCalendario,
  IconoAgotado,
  IconoAjustes,
  IconoCoctel,
  IconoColor,
  IconoAparatos,
  IconoAyuda,
  IconoEnchufe,
  IconoBluetooth,
  IconoCaja,
  IconoCajon,
  IconoCandado,
  IconoCobrar,
  IconoDeclaracion,
  IconoDocumento,
  IconoEtiqueta,
  IconoFogon,
  IconoImprimir,
  IconoMoto,
  IconoMovil,
  IconoMover,
  IconoParaLlevar,
  IconoPersona,
  IconoRejilla,
  IconoReloj,
  IconoSalir,
  IconoSol,
  IconoTableta,
  IconoUsb,
  IconoWifi,
  type Icono as IconoDeLucide,
} from '@estook/iconos';

/**
 * **Los dibujos de Estook TPV**: el engranaje de los Ajustes y el de cada cosa que se ajusta o
 * se vincula, a trazo, del color del texto. Cada uno va **además** de su nombre, nunca en su
 * lugar (B8).
 *
 * **Desde R3 (0133), todos de Lucide**, los de la maqueta aprobada de los Ajustes: eran
 * trazos dibujados a mano, y Richi pidió el 5-nov que ningún icono lo fuera.
 */

export type Dibujo =
  | 'ajustes'
  | 'sala'
  | 'agotado'
  | 'producto'
  | 'cocina'
  // La pantalla de la barra (0256).
  | 'barra'
  | 'aparatos'
  | 'candado'
  | 'caja'
  | 'cobros'
  | 'movil'
  | 'pantalla'
  | 'reloj'
  | 'impresora'
  | 'documento'
  | 'declaracion'
  | 'persona'
  | 'tema'
  | 'salir'
  | 'reservas'
  | 'colores'
  // La caja 1.10.0 (0179): el cajón, y por dónde va cada impresora.
  | 'cajon'
  | 'red'
  | 'usb'
  | 'bluetooth'
  | 'ayuda'
  // La caja de centro, con permiso (0211): una deja de serlo y pasa a otra.
  | 'cambio'
  // Para llevar (M29 · 1 · 1, 0181): Ajustes › Integraciones.
  | 'integraciones'
  // El reparto del local (0253): Ajustes › Reparto. Y el pedido mínimo (0257).
  | 'reparto'
  | 'bolsa'
  // Hasta dónde se reparte lo que se pide online (0265).
  | 'ubicacion';

const DE_LUCIDE: Readonly<Record<Dibujo, IconoDeLucide>> = {
  ajustes: IconoAjustes,
  colores: IconoColor,
  sala: IconoRejilla,
  agotado: IconoAgotado,
  producto: IconoEtiqueta,
  cocina: IconoFogon,
  barra: IconoCoctel,
  aparatos: IconoAparatos,
  candado: IconoCandado,
  caja: IconoCaja,
  cobros: IconoCobrar,
  movil: IconoMovil,
  pantalla: IconoTableta,
  reloj: IconoReloj,
  impresora: IconoImprimir,
  documento: IconoDocumento,
  declaracion: IconoDeclaracion,
  persona: IconoPersona,
  tema: IconoSol,
  salir: IconoSalir,
  reservas: IconoCalendario,
  cajon: IconoCajon,
  red: IconoWifi,
  usb: IconoUsb,
  bluetooth: IconoBluetooth,
  ayuda: IconoAyuda,
  cambio: IconoMover,
  integraciones: IconoEnchufe,
  reparto: IconoMoto,
  bolsa: IconoParaLlevar,
  ubicacion: IconoUbicacion,
};

export function Icono({ dibujo, lado = 24 }: { readonly dibujo: Dibujo; readonly lado?: number }) {
  const ElIcono = DE_LUCIDE[dibujo];
  return <ElIcono size={lado} strokeWidth={2} />;
}

/** Los colores de cada cosa: el fondo suave y el trazo, de las fichas del TPV. */
export type Tono = 'rojo' | 'verde' | 'naranja' | 'ambar' | 'azul' | 'gris';

const DEL_TONO: Readonly<Record<Tono, string>> = {
  rojo: 'bg-mal-suave text-mal',
  verde: 'bg-bien-suave text-bien',
  naranja: 'bg-naranja-suave text-naranja',
  ambar: 'bg-atencion-suave text-atencion',
  azul: 'bg-info-suave text-info',
  gris: 'bg-charcoal text-texto-suave',
};

/** El dibujo en su cuadro de color: el de cada fila de Ajustes y de cada aparato. */
export function IconoEnSuColor({
  dibujo,
  tono,
  lado = 46,
}: {
  readonly dibujo: Dibujo;
  readonly tono: Tono;
  readonly lado?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center ${lado >= 40 ? 'rounded-grande' : 'rounded-medio'} ${DEL_TONO[tono]}`}
      style={{ width: lado, height: lado }}
    >
      <Icono dibujo={dibujo} lado={Math.floor(lado * 0.55)} />
    </span>
  );
}

/** Qué es cada aparato, de un vistazo: su dibujo en blanco sobre su color (0256). */
export function IconoDelAparato({
  dibujo,
  color,
}: {
  readonly dibujo: Dibujo;
  readonly color: string;
}) {
  return (
    <span aria-hidden="true" className={`icono-de-color ${color}`}>
      <Icono dibujo={dibujo} lado={20} />
    </span>
  );
}

/**
 * **El símbolo de Estook** (el rediseño, 0148: «en vez de la E, el logo de la marca»): el del
 * favicon, con las barras del color del texto (`currentColor`) y la del medio en naranja. Va en
 * su cuadro, que pone el color: claro en el oscuro y oscuro en el claro.
 */
export function ElSimbolo({ lado = 28 }: { readonly lado?: number }) {
  return (
    <svg viewBox="0 0 1024 1024" width={lado} height={lado} aria-hidden="true">
      <g transform="translate(184.5 156) scale(0.66)" fill="currentColor">
        <rect x="0" y="0" width="855" height="150" rx="22" />
        <rect x="0" y="0" width="160" height="460" rx="22" />
        <rect x="0" y="310" width="855" height="150" rx="22" />
        <rect x="0" y="815" width="855" height="155" rx="22" />
        <path d="M322 940 H533 L427.5 1075 Z" />
      </g>
      <rect x="184.5" y="532.2" width="564.3" height="102.3" rx="14.5" fill="#FF7A00" />
    </svg>
  );
}

/**
 * **El símbolo original de Estook, sin fondo** (el rediseño del TPV, 0162; Richi, 4-dic: «el logo
 * original, sin el cuadrado»): el de `packages/ui/marca/estook-simbolo.svg`, con lo negro en
 * `currentColor`, así sale negro en claro y blanco en oscuro sin pedir otra imagen. La barra, siempre
 * naranja. Se dibuja por su alto.
 */
export function ElSimboloDeLaMarca({ alto = 36 }: { readonly alto?: number }) {
  return (
    <svg
      viewBox="0 0 113.11285 139.82874"
      height={alto}
      width={(alto * 113.11285) / 139.82874}
      fill="currentColor"
      aria-hidden="true"
      className="block shrink-0"
    >
      <path d="M113.11285,17.06433V1.51623c0-.83739-.67884-1.51623-1.51623-1.51623H1.56457C.72718,0,.04834.67884.04834,1.51623H.04834v55.01599c0,.83739.67884,1.51623,1.51623,1.51623h110.03205c.83739,0,1.51623-.67884,1.51623-1.51623v-15.54822c0-.83739-.67884-1.51623-1.51623-1.51623H21.14526c-.83739,0-1.51623-.67884-1.51623-1.51623v-17.85474c0-.83739.67884-1.51623,1.51623-1.51623h90.45136c.83739,0,1.51623-.67884,1.51623-1.51623Z" />
      <path
        d="M1.67386,72.496h109.39937c1.1257,0,2.03962.91392,2.03962,2.03962v17.17086c0,1.1257-.91392,2.03962-2.03962,2.03962H2.08796c-1.1257,0-2.03962-.91392-2.03962-2.03962v-17.58495c0-.89715.72837-1.62552,1.62552-1.62552Z"
        fill="#FF7A00"
      />
      <path d="M111.15729,108.34686H1.51996c-.83948,0-1.51996.68054-1.51996,1.52002v15.15344c0,.52667.2135,1.00348.55859,1.34857.5459.5459,1.22156.55859,1.34857.55859h41.70569l11.95166,12.12091c.96771,1.06451,2.08063,1.01611,2.9516,0l11.61292-12.12091h41.02826c1.05328,0,1.90723-.85388,1.90723-1.90717v-14.76624c0-1.05334-.85394-1.90723-1.90723-1.90723Z" />
    </svg>
  );
}
