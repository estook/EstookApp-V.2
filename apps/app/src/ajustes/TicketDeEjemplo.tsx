import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  deBase64,
  elTicketEnPapel,
  type LaEmpresaEnElPapel,
  type PapelConLogo,
  type PiezaDelPapel,
  type PuntosDelLogo,
  type SitioDelLogo,
} from '@estook/dominio';
import { clases } from '@estook/ui';
import { laMatriz, type MatrizDelQr } from '@estook/ui/qr';

/** Lo que imprime de ancho cada papel, en milímetros, y cuántas letras le caben. */
const DEL_PAPEL: Readonly<Record<PapelConLogo, { readonly mm: number; readonly letras: number }>> =
  {
    80: { mm: 72, letras: 48 },
    58: { mm: 48, letras: 32 },
  };
const PUNTOS_POR_MM = 8;

/** Lo vendido en el ejemplo. Los QR no llevan a ningún sitio. */
const DE_EJEMPLO = {
  numero: 'T-MAR-2027-000128',
  cuando: '02/01/2027 14:31',
  donde: 'Mesa 4 · Sara',
  lineas: [
    { cantidad: 2, nombre: 'Caña', importeCentimos: 500 },
    { cantidad: 1, nombre: 'Croquetas de jamón', importeCentimos: 900 },
    { cantidad: 1, nombre: 'Hamburguesa', importeCentimos: 1250 },
    { cantidad: 2, nombre: 'Café', importeCentimos: 300 },
  ],
  impuestos: [{ nombre: 'IVA 10 %', baseCentimos: 2682, cuotaCentimos: 268 }],
  totalCentimos: 2950,
  qr: 'https://estook.com/ejemplo/el-qr-de-hacienda-va-aqui-con-su-nif-su-numero-su-fecha-y-su-importe',
  pruebas: false,
  copia: false,
  pideTuFactura: { direccion: 'https://estook.com/factura/?c=ejemplo', codigo: 'K7M4-QX29' },
} as const;

/** Los puntos, tal cual: uno negro por cada uno que quema la impresora. */
function Puntos({
  ancho,
  alto,
  esNegro,
  mm,
  papel,
  clase,
}: {
  readonly ancho: number;
  readonly alto: number;
  readonly esNegro: (x: number, y: number) => boolean;
  readonly mm: number;
  readonly papel: PapelConLogo;
  readonly clase?: string;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = lienzo.current;
    const pincel = el?.getContext('2d');
    if (!el || !pincel) return;
    el.width = ancho;
    el.height = alto;
    pincel.fillStyle = '#000';
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) if (esNegro(x, y)) pincel.fillRect(x, y, 1, 1);
    }
  }, [ancho, alto, esNegro]);
  const { mm: util, letras } = DEL_PAPEL[papel];
  return (
    <canvas
      ref={lienzo}
      className={clase}
      data-logo={clase === 'logo' ? '' : undefined}
      style={{ width: `${((mm / util) * letras).toFixed(2)}ch`, aspectRatio: `${ancho} / ${alto}` }}
    />
  );
}

function ElQr({
  contenido,
  mm,
  papel,
}: {
  readonly contenido: string;
  readonly mm: number;
  readonly papel: PapelConLogo;
}) {
  const [matriz, setMatriz] = useState<MatrizDelQr | null>(null);
  const [esNegro, setEsNegro] = useState<(x: number, y: number) => boolean>(() => () => false);
  useEffect(() => {
    let vivo = true;
    void laMatriz(contenido, 'M').then((m) => {
      if (!vivo) return;
      setMatriz(m);
      setEsNegro(() => (x: number, y: number) => m[y]?.[x] === true);
    });
    return () => {
      vivo = false;
    };
  }, [contenido]);
  const lado = matriz?.length ?? 1;
  return <Puntos ancho={lado} alto={lado} esNegro={esNegro} mm={mm} papel={papel} clase="qr" />;
}

function ElLogo({ logo, papel }: { readonly logo: PuntosDelLogo; readonly papel: PapelConLogo }) {
  const [esNegro, setEsNegro] = useState<(x: number, y: number) => boolean>(() => () => false);
  useEffect(() => {
    const bytes = deBase64(logo.filas);
    setEsNegro(
      () => (x: number, y: number) =>
        ((bytes[y * logo.anchoEnBytes + (x >> 3)] ?? 0) & (0x80 >> (x & 7))) !== 0,
    );
  }, [logo]);
  const ancho = logo.anchoEnBytes * 8;
  return (
    <Puntos
      ancho={ancho}
      alto={logo.alto}
      esNegro={esNegro}
      mm={ancho / PUNTOS_POR_MM}
      papel={papel}
      clase="logo"
    />
  );
}

function Pieza({ pieza, papel }: { readonly pieza: PiezaDelPapel; readonly papel: PapelConLogo }) {
  switch (pieza.tipo) {
    case 'texto':
      return (
        <p
          className={clases(
            pieza.tamano === 'doble' && 'grande',
            pieza.negrita === true && 'negrita',
          )}
        >
          {pieza.texto}
        </p>
      );
    case 'dos_columnas':
      return (
        <div className={clases('fila', pieza.negrita === true && 'negrita')}>
          <span>{pieza.izquierda}</span>
          <span>{pieza.derecha}</span>
        </div>
      );
    case 'raya':
      return <div className="raya" />;
    case 'qr':
      return <ElQr contenido={pieza.contenido} mm={pieza.milimetros} papel={papel} />;
    default:
      return null;
  }
}

/**
 * **El ticket de ejemplo, con el logo en su sitio** (0280). Lo compone `elTicketEnPapel`, el mismo de los de verdad:
 * lo que se ve aquí es lo que sale por la impresora.
 */
export function TicketDeEjemplo({
  empresa,
  logo,
  sitio,
  papel,
}: {
  readonly empresa: LaEmpresaEnElPapel;
  /** Nulo: el ticket sin logo. */
  readonly logo: PuntosDelLogo | null;
  readonly sitio: SitioDelLogo;
  readonly papel: PapelConLogo;
}) {
  const caja = useRef<HTMLDivElement>(null);
  // Al cambiar algo, el logo a la vista: en el móvil el hueco es pequeño, y al final no se vería.
  useEffect(() => {
    const el = caja.current;
    if (el === null) return;
    const suyo = el.querySelector<HTMLElement>('[data-logo]');
    el.scrollTop =
      suyo === null
        ? 0
        : suyo.offsetTop - (el.clientHeight - suyo.offsetHeight) / (sitio === 'arriba' ? 2.4 : 1.3);
  }, [logo, sitio, papel]);

  const { piezas } = elTicketEnPapel({ ...DE_EJEMPLO, empresa });
  return (
    <div className="aj-ve-el-ticket">
      {/* Se desliza también con el teclado. */}
      <div ref={caja} role="img" aria-label="Un ticket de ejemplo" tabIndex={0}>
        <div className="aj-ticket" style={{ '--letras': DEL_PAPEL[papel].letras } as CSSProperties}>
          {piezas.map((pieza, i) => {
            const aqui =
              logo !== null &&
              (pieza.tipo === 'texto' || pieza.tipo === 'cortar') &&
              pieza.logoEncima === sitio;
            return (
              <div key={i}>
                {aqui && <ElLogo logo={logo} papel={papel} />}
                <Pieza pieza={pieza} papel={papel} />
              </div>
            );
          })}
        </div>
      </div>
      <small>Un ticket de ejemplo, como sale de la impresora</small>
    </div>
  );
}
