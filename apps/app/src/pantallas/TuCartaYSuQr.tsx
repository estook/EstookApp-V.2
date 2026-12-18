import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { direccionDeLaCarta } from '@estook/dominio';
import { IconoDescargar } from '@estook/iconos';
import { Boton, Cargando, Logo } from '@estook/ui';
import {
  MARGEN,
  bajar,
  elCaminoDelQr,
  elPngDelQr,
  elSvgDelQr,
  laMatriz,
  type MatrizDelQr,
} from '@estook/ui/qr';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { CambiarElEnlace } from './CambiarElEnlace.tsx';

/**
 * **Tu enlace y tu QR** (entrega O, punto 20 · decisión 0047; en Carta › Carta online desde la 0190, y
 * con el aspecto de su maqueta desde la 0194).
 *
 * **El QR definitivo**: se imprime una vez y no cambia al renombrar el local. Desde la 0196, el local
 * puede elegir otro enlace («Cambiar el enlace»), y el de antes sigue llevando a su carta: los QR
 * impresos siguen valiendo. Enseña la carta que haya subido el local (repaso del 25-sep, 0049), su
 * dirección, su teléfono y su horario de Google; el día que haya platos, **el mismo
 * QR ya impreso los enseña**.
 *
 * En tres formas, como se piden en una imprenta y en un bar: SVG (se amplía sin
 * perder nada, para la imprenta), PNG (para quien no sepa abrir un SVG) y el cartel
 * para imprimir en casa, con el nombre del local y lo que hay que hacer.
 */
function comoNombreDeFichero(texto: string): string {
  return texto.replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
}

export function TuCartaYSuQr() {
  const { yo, permisos } = usarSesion();
  const local = yo?.local ?? null;
  const [matriz, setMatriz] = useState<MatrizDelQr | null>(null);
  const [fallo, setFallo] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [cambiando, setCambiando] = useState(false);

  const direccion = local === null ? null : direccionDeLaCarta(local.direccionDeLaCarta);

  useEffect(() => {
    if (direccion === null) return;
    let vigente = true;
    laMatriz(direccion)
      .then((leida) => {
        if (vigente) setMatriz(leida);
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
    };
  }, [direccion]);

  if (local === null || direccion === null) return null;
  const nombre = `qr-${comoNombreDeFichero(local.direccionDeLaCarta)}`;

  const imprimir = () => {
    document.body.classList.add('imprimiendo-el-cartel');
    const quitar = () => {
      document.body.classList.remove('imprimiendo-el-cartel');
      window.removeEventListener('afterprint', quitar);
    };
    window.addEventListener('afterprint', quitar);
    window.print();
  };

  // Como su maqueta (la 0194): el QR pequeño, la dirección, «Copiar» y «QR». Lo de imprimir y bajar
  // el QR (el cartel, el SVG para la imprenta y el PNG) va dentro de «QR», plegado.
  return (
    <section
      aria-label="Tu enlace y tu QR"
      className="rounded-mayor border border-borde bg-superficie px-e4 py-e3 [background-image:var(--relleno-tarjeta)] [box-shadow:var(--sombra-tarjeta)]"
    >
      <h2 className="mb-e2 text-cuerpo font-semibold">Tu enlace y tu QR</h2>
      <div className="flex flex-wrap items-center gap-[10px]">
        <span className="size-[42px] shrink-0 overflow-hidden rounded-[10px] border-[3px] border-white bg-white shadow-[0_0_0_1px_var(--color-borde-fuerte)]">
          {matriz !== null && (
            <DibujoDelQr matriz={matriz} etiqueta={`QR de la carta de ${local.nombre}`} />
          )}
        </span>
        <span className="flex h-[42px] min-w-0 flex-1 basis-[calc(100%-52px)] items-center rounded-[12px] sm:basis-0 border border-borde bg-fondo px-[12px] text-[14px] font-semibold">
          <span className="truncate">{direccion.replace('https://', '')}</span>
        </span>
        <div className="grid w-full grid-cols-2 gap-[10px] sm:w-auto">
          <Boton
            ancho
            tono="secundario"
            onClick={() => {
              void navigator.clipboard
                .writeText(direccion)
                .then(() => {
                  setCopiada(true);
                })
                .catch(() => {
                  setCopiada(false);
                });
            }}
          >
            {copiada ? 'Copiada' : 'Copiar'}
          </Boton>
          <Boton
            ancho
            tono="secundario"
            icono={<IconoDescargar size={18} />}
            aria-expanded={abierto}
            onClick={() => {
              setAbierto((a) => !a);
            }}
          >
            QR
          </Boton>
        </div>
      </div>

      {abierto && (
        <div className="mt-e3 flex flex-col gap-e3 border-t border-borde pt-e3 sm:flex-row sm:items-start">
          <div className="mx-auto w-[150px] shrink-0 rounded-medio border border-borde bg-white p-e2 sm:mx-0">
            {matriz === null ? (
              fallo ? (
                <p className="text-secundario text-texto-suave">No se ha podido hacer el QR.</p>
              ) : (
                <Cargando que="tu QR" lineas={2} />
              )
            ) : (
              <DibujoDelQr matriz={matriz} etiqueta={`El QR de ${local.nombre}, en grande`} />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-e3">
            <p className="text-secundario text-texto-suave">
              Imprímelo una vez: si cambias la carta, este mismo QR enseña la nueva.
            </p>
            <div className="flex flex-wrap gap-e2">
              <Boton tono="principal" disabled={matriz === null} onClick={imprimir}>
                Imprimir el cartel
              </Boton>
              <Boton
                icono={<IconoDescargar size={18} />}
                disabled={matriz === null}
                onClick={() => {
                  if (matriz !== null) {
                    bajar(
                      new Blob([elSvgDelQr(matriz)], { type: 'image/svg+xml' }),
                      `${nombre}.svg`,
                    );
                  }
                }}
              >
                SVG para la imprenta
              </Boton>
              <Boton
                icono={<IconoDescargar size={18} />}
                disabled={matriz === null}
                onClick={() => {
                  if (matriz === null) return;
                  void elPngDelQr(matriz).then((png) => {
                    bajar(png, `${nombre}.png`);
                  });
                }}
              >
                PNG
              </Boton>
            </div>
            {puedeEditar(permisos, 'app.ajustes') && (
              <div>
                <Boton
                  tono="texto"
                  onClick={() => {
                    setCambiando(true);
                  }}
                >
                  Cambiar el enlace
                </Boton>
              </div>
            )}
          </div>
        </div>
      )}

      {cambiando && (
        <CambiarElEnlace
          ahora={local.direccionDeLaCarta}
          alCerrar={() => {
            setCambiando(false);
          }}
        />
      )}

      {matriz !== null &&
        createPortal(
          <div
            data-cartel
            className="min-h-[95vh] flex-col items-center justify-center gap-[10mm] bg-white p-[15mm] text-center text-black"
          >
            <Logo alto={40} />
            <p className="text-[32pt] font-semibold leading-tight">{local.nombre}</p>
            <div className="w-[110mm]">
              <DibujoDelQr matriz={matriz} etiqueta={`QR de la carta de ${local.nombre}`} />
            </div>
            <p className="text-[20pt]">Escanea con la cámara del móvil</p>
            <p className="text-[12pt] text-[#555]">{direccion.replace('https://', '')}</p>
          </div>,
          document.body,
        )}
    </section>
  );
}

function DibujoDelQr({
  matriz,
  etiqueta,
}: {
  readonly matriz: MatrizDelQr;
  readonly etiqueta: string;
}) {
  const lado = matriz.length + MARGEN * 2;
  return (
    <svg
      role="img"
      aria-label={etiqueta}
      viewBox={`0 0 ${String(lado)} ${String(lado)}`}
      shapeRendering="crispEdges"
      className="block h-auto w-full"
    >
      <rect width={lado} height={lado} fill="#fff" />
      <path fill="#000" d={elCaminoDelQr(matriz, MARGEN)} />
    </svg>
  );
}
