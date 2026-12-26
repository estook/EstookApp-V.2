import { useRef, useState } from 'react';
import { HOJAS_POR_LECTURA, LADO_DE_LA_FOTO_PARA_FOGON } from '@estook/dominio';
import { Aviso } from '@estook/ui';
import {
  IconoCamara,
  IconoCerrar,
  IconoDocumento,
  IconoEnviar,
  IconoHecho,
  IconoInfo,
} from '@estook/iconos';
import { usarLoQueGasta } from '../ganchos/usarLoQueGasta.ts';
import { reducirParaLeer, type FotoParaLeer } from '../almacen/reducirFoto.ts';
import { cuantasPaginas, esPdf, paginasParaFogon } from '../carta/paginasDeLaCarta.ts';
import type { Original } from './papelDeFactura.ts';
import { BotonRedondo, MosaicoDe, Opcion, Pagina, PieDeLaPagina } from './piezas.tsx';

/** Una hoja del papel, lista para leer, y de dónde ha salido. */
export interface HojaDelPapel {
  readonly clave: string;
  readonly foto: FotoParaLeer;
  /** El nombre del PDF, o nulo si es una foto. */
  readonly pdf: string | null;
  /** De qué fichero es: si el papel resulta ser la factura, se guarda tal como llegó (0199, 25). */
  readonly original: Original;
}

let contador = 0;
const otraClave = () => {
  contador += 1;
  return `hoja-${String(contador)}`;
};

/** Las fotos y los PDF elegidos, en hojas. Si no caben todas, no se añade ninguna. */
async function enHojas(
  ficheros: readonly File[],
  caben: number,
  camara: boolean,
): Promise<HojaDelPapel[]> {
  let cuantas = 0;
  for (const f of ficheros) cuantas += esPdf(f) ? await cuantasPaginas(f) : 1;
  if (cuantas > caben) {
    throw new Error(
      caben === 0
        ? `Ya hay ${String(HOJAS_POR_LECTURA)} hojas: quita alguna para añadir otra.`
        : `Son ${String(cuantas)} hojas y solo caben ${String(caben)} más: un albarán lleva ${String(HOJAS_POR_LECTURA)} como mucho. Sube solo las que llevan productos.`,
    );
  }
  const hojas: HojaDelPapel[] = [];
  for (const f of ficheros) {
    const original = { fichero: f, camara };
    if (esPdf(f)) {
      const paginas = await paginasParaFogon([f], caben, LADO_DE_LA_FOTO_PARA_FOGON);
      for (const p of paginas) hojas.push({ clave: otraClave(), foto: p, pdf: f.name, original });
    } else {
      const foto = await reducirParaLeer(f, LADO_DE_LA_FOTO_PARA_FOGON);
      hojas.push({ clave: otraClave(), foto, pdf: null, original });
    }
  }
  return hojas;
}

/**
 * «Las hojas del albarán» (0199, apartado 21; la maqueta aprobada `compras-revisar-fila-a-fila`):
 * se añaden las fotos y los PDF que hagan falta, se ven, se quita la que sobra y **nada se lee
 * hasta «Enviar»**. Caben 6 hojas, que es una lectura y no gasta más.
 */
export function LasHojas({
  hojas,
  alCambiar,
  alEnviar,
  alVolver,
  yaLeido,
  alSeguirRevisando,
}: {
  readonly hojas: readonly HojaDelPapel[];
  readonly alCambiar: (hojas: readonly HojaDelPapel[]) => void;
  readonly alEnviar: () => void;
  readonly alVolver: () => void;
  /** Ya se leyeron estas hojas: se sigue revisando sin gastar otra vez. */
  readonly yaLeido: boolean;
  readonly alSeguirRevisando: () => void;
}) {
  const foto = useRef<HTMLInputElement>(null);
  const gasta = usarLoQueGasta();
  const documento = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const [noSeAbre, setNoSeAbre] = useState<string | null>(null);
  const llenas = hojas.length >= HOJAS_POR_LECTURA;
  const pdfs = new Set(hojas.flatMap((h) => (h.pdf === null ? [] : [h.pdf]))).size;

  async function anadir(ficheros: readonly File[], camara: boolean) {
    if (ficheros.length === 0) return;
    setNoSeAbre(null);
    setPreparando(true);
    try {
      const nuevas = await enHojas(ficheros, HOJAS_POR_LECTURA - hojas.length, camara);
      alCambiar([...hojas, ...nuevas]);
    } catch (fallo) {
      setNoSeAbre(fallo instanceof Error ? fallo.message : 'No se ha podido abrir ese fichero.');
    } finally {
      setPreparando(false);
    }
  }

  return (
    <Pagina
      donde="Registrar compra"
      alVolver={alVolver}
      titulo="Las hojas del albarán"
      guia="Añade todas, de fotos o de PDF, y después envíalo."
      pie={
        <PieDeLaPagina
          titulo={hojas.length === 1 ? '1 hoja' : `${String(hojas.length)} hojas`}
          debajo={`${pdfs > 0 ? `${String(pdfs)} PDF · ` : ''}${gasta('leer_albaran', hojas.length)}`}
        >
          <BotonRedondo
            tono="principal"
            disabled={hojas.length === 0 || preparando}
            icono={<IconoEnviar size={18} />}
            onClick={alEnviar}
          >
            Enviar
          </BotonRedondo>
        </PieDeLaPagina>
      }
    >
      {yaLeido && (
        <Opcion
          principal
          mosaico={
            <MosaicoDe color="verde">
              <IconoHecho size={20} />
            </MosaicoDe>
          }
          titulo="Ya está leído"
          debajo="Sigue revisándolo, sin gastar otra vez."
          alPulsar={alSeguirRevisando}
        />
      )}
      <div className="rounded-[22px] border border-borde bg-superficie p-e4 [box-shadow:var(--sombra-tarjeta)]">
        {hojas.length === 0 ? (
          <p className="py-e4 text-center text-cuerpo text-texto-tenue">Aún no hay ninguna hoja.</p>
        ) : (
          <ul aria-label="Las hojas" className="grid grid-cols-2 gap-[14px] sm:grid-cols-4">
            {hojas.map((h, i) => (
              <li key={h.clave} className="relative min-w-0">
                <img
                  src={`data:${h.foto.tipo};base64,${h.foto.base64}`}
                  alt={`Hoja ${String(i + 1)}`}
                  className="aspect-[3/4] w-full rounded-[14px] border border-borde bg-fondo object-cover object-top"
                />
                <button
                  type="button"
                  aria-label={`Quitar la hoja ${String(i + 1)}`}
                  onClick={() => {
                    alCambiar(hojas.filter((x) => x.clave !== h.clave));
                  }}
                  className="absolute right-[6px] top-[6px] grid size-[34px] place-items-center rounded-redondo bg-superficie text-texto [box-shadow:var(--sombra-tarjeta)] hover:bg-fondo"
                >
                  <IconoCerrar size={17} />
                </button>
                <small className="mt-[7px] flex items-center justify-center gap-[6px] text-[0.78125rem] font-semibold text-texto-suave">
                  <span aria-hidden className="shrink-0">
                    {h.pdf === null ? <IconoCamara size={15} /> : <IconoDocumento size={15} />}
                  </span>
                  <span className="min-w-0 text-left leading-[1.3]">
                    <b className="block text-[0.84375rem] text-texto">Hoja {i + 1}</b>
                    <span className="block truncate">{h.pdf ?? 'Foto'}</span>
                  </span>
                </small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {llenas && (
        <Aviso tono="info" titulo={`Ya hay ${String(HOJAS_POR_LECTURA)} hojas`}>
          <span className="inline-flex items-center gap-e1">
            <IconoInfo size={16} aria-hidden />
            Es lo que cabe en un albarán. Quita alguna para añadir otra.
          </span>
        </Aviso>
      )}
      {noSeAbre !== null && <p className="text-secundario text-mal">{noSeAbre}</p>}
      <input
        ref={foto}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Foto del albarán"
        className="hidden"
        onChange={(e) => {
          const elegidos = Array.from(e.currentTarget.files ?? []);
          // Se vacía: elegir la misma foto otra vez tiene que volver a añadirla.
          e.currentTarget.value = '';
          void anadir(elegidos, true);
        }}
      />
      <input
        ref={documento}
        type="file"
        accept="image/*,application/pdf"
        multiple
        aria-label="PDF o fotos del albarán"
        className="hidden"
        onChange={(e) => {
          const elegidos = Array.from(e.currentTarget.files ?? []);
          e.currentTarget.value = '';
          void anadir(elegidos, false);
        }}
      />
      {/* En un móvil de 320 px los dos no caben juntos: uno encima del otro (nada se sale). */}
      <div className="grid grid-cols-1 gap-[10px] min-[360px]:grid-cols-2">
        <BotonRedondo
          ancho
          icono={<IconoCamara size={20} />}
          disabled={llenas || preparando}
          onClick={() => {
            foto.current?.click();
          }}
        >
          {hojas.length === 0 ? 'Una foto' : 'Otra foto'}
        </BotonRedondo>
        <BotonRedondo
          ancho
          icono={<IconoDocumento size={20} />}
          disabled={llenas}
          cargando={preparando}
          onClick={() => {
            documento.current?.click();
          }}
        >
          {hojas.length === 0 ? 'Un PDF o fotos' : 'Otro PDF o fotos'}
        </BotonRedondo>
      </div>
    </Pagina>
  );
}
