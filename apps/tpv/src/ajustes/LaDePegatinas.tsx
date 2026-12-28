import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  COMO_DE_SIEMPRE,
  cuandoCaduca,
  diaDeLaPegatina,
  fechaEnElLocal,
  laEtiquetaDePrueba,
  lasPegatinasEnPapel,
  MEDIDAS_DE_LA_PEGATINA,
  porDondeVa,
  TAMANOS_DE_PEGATINA,
  valeEseTamano,
  type ComoSeLeHabla,
  type IdiomaDeLaImpresora,
  type TamanoDePegatina,
} from '@estook/dominio';
import { losPuntosDeLaPegatina, type ImpresoraEncontrada } from '@estook/impresion';
import { ErrorEnCristiano } from '@estook/ui';
import { IconoHecho, IconoImprimir, IconoInfo } from '@estook/iconos';
import { elTamanoSeDice } from '../logica/elTamanoSeDice.ts';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { IconoEnSuColor } from '../iconos.tsx';

/**
 * **La impresora de pegatinas** (0236, lámina 5; 0238): se elige el tamaño del rollo, sale una de prueba y,
 * si está bien, se guarda. Solo imprime las etiquetas de la cocina.
 */

const elMismo = (a: TamanoDePegatina | null, b: TamanoDePegatina) =>
  a !== null && a.anchoMm === b.anchoMm && a.altoMm === b.altoMm;

const ELEGIDO = 'border-naranja bg-naranja-suave';

/** Los tres de casi siempre, u otro. Nulo mientras el otro no valga. */
export function ElTamanoDeLaPegatina({
  idioma,
  elegido,
  alElegir,
}: {
  /** Nulo si no se sabe cómo se le habla: vale cualquier medida. */
  readonly idioma: IdiomaDeLaImpresora | null;
  readonly elegido: TamanoDePegatina | null;
  readonly alElegir: (tamano: TamanoDePegatina | null) => void;
}) {
  const deSiempre = TAMANOS_DE_PEGATINA.some((t) => elMismo(elegido, t));
  const [otro, setOtro] = useState(elegido !== null && !deSiempre);
  const [ancho, setAncho] = useState(String(elegido?.anchoMm ?? 62));
  const [alto, setAlto] = useState(String(elegido?.altoMm ?? 40));
  const { ancho: deAncho, alto: deAlto } = MEDIDAS_DE_LA_PEGATINA;

  function poner(suAncho: string, suAlto: string) {
    setAncho(suAncho);
    setAlto(suAlto);
    const t = { anchoMm: Number(suAncho), altoMm: Number(suAlto) };
    alElegir(
      valeEseTamano(t) && (idioma === null || losPuntosDeLaPegatina(idioma, t) !== null) ? t : null,
    );
  }

  return (
    <fieldset className="flex flex-col gap-e2">
      <legend className="mb-e2 text-secundario font-bold text-texto-tenue">
        Tamaño de la pegatina
      </legend>
      <div className="grid grid-cols-2 gap-e2">
        {TAMANOS_DE_PEGATINA.map((t) => {
          const si = !otro && elMismo(elegido, t);
          return (
            <button
              key={elTamanoSeDice(t)}
              type="button"
              aria-pressed={si}
              onClick={() => {
                setOtro(false);
                alElegir(t);
              }}
              className={`min-h-toque rounded-grande border-2 px-e2 font-bold ${si ? ELEGIDO : 'border-borde'}`}
            >
              {elTamanoSeDice(t)}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={otro}
          onClick={() => {
            setOtro(true);
            poner(ancho, alto);
          }}
          className={`min-h-toque rounded-grande border-2 px-e2 font-bold ${otro ? ELEGIDO : 'border-borde'}`}
        >
          Otro tamaño
        </button>
      </div>
      {otro && (
        <div className="flex flex-col gap-e2">
          <div className="grid grid-cols-2 gap-e2">
            {(
              [
                [
                  'Ancho, en mm',
                  ancho,
                  (v: string) => {
                    poner(v, alto);
                  },
                ],
                [
                  'Alto, en mm',
                  alto,
                  (v: string) => {
                    poner(ancho, v);
                  },
                ],
              ] as const
            ).map(([que, valor, alCambiar]) => (
              <label key={que} className="flex flex-col gap-e1">
                <span className="text-secundario text-texto-tenue">{que}</span>
                <input
                  inputMode="numeric"
                  value={valor}
                  maxLength={3}
                  onChange={(e) => {
                    alCambiar(e.currentTarget.value.replace(/\D/g, ''));
                  }}
                  className="min-h-toque rounded-grande border border-borde bg-fondo px-e4 text-seccion font-bold"
                />
              </label>
            ))}
          </div>
          <span className="text-secundario text-texto-tenue">
            {elegido === null
              ? `De ${String(deAncho.de)} a ${String(deAncho.a)} mm de ancho y de ${String(deAlto.de)} a ${String(deAlto.a)} de alto${idioma === 'brother_ql' ? ', y de un ancho de rollo de Brother' : ''}.`
              : 'Lo pone en la caja del rollo.'}
          </span>
        </div>
      )}
    </fieldset>
  );
}

export function LaDePegatinas({
  elegida,
  idioma,
  local,
  otros,
  alGuardar,
  alAcabar,
  alAyuda,
}: {
  readonly elegida: ImpresoraEncontrada;
  readonly idioma: IdiomaDeLaImpresora;
  readonly local: string;
  /** Los nombres ya puestos: no se repiten. */
  readonly otros: readonly string[];
  readonly alGuardar: (entrada: Record<string, unknown>) => Promise<ErrorDeLaApi | null>;
  readonly alAcabar: () => void;
  readonly alAyuda: () => void;
}) {
  const [tamano, setTamano] = useState<TamanoDePegatina | null>(TAMANOS_DE_PEGATINA[0] ?? null);
  const [paso, setPaso] = useState<'elegir' | 'preguntar' | 'lista'>('elegir');
  const [ocupado, setOcupado] = useState(false);
  const [porque, setPorque] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const caduca = diaDeLaPegatina(
    fechaEnElLocal(cuandoCaduca(new Date(Date.now()), { dias: 3 }, zona), zona),
  );

  // Lo que se guarda y con lo que se prueba es lo mismo.
  const elComo = (t: TamanoDePegatina): ComoSeLeHabla => ({
    ...COMO_DE_SIEMPRE,
    idioma,
    letras: 'imagen',
    huella: elegida.huella ?? {},
    pegatina: t,
  });

  async function probar() {
    const caja = laCajaParaWindows();
    if (caja?.imprimirCon === undefined || tamano === null) return;
    setOcupado(true);
    setPorque(null);
    const salio = await caja.imprimirCon(
      { camino: elegida.camino ?? 'red', direccion: elegida.direccion, anchoMm: 80 },
      elComo(tamano),
      lasPegatinasEnPapel({
        escrita: laEtiquetaDePrueba(local, new Date(Date.now()), zona),
        ...tamano,
        cuantas: 1,
      }),
    );
    setOcupado(false);
    if (salio.salio) setPaso('preguntar');
    else setPorque(salio.porque ?? 'No responde');
  }

  async function guardar() {
    if (tamano === null) return;
    setOcupado(true);
    setError(null);
    const nombre = ['Pegatinas', 'Pegatinas 2', 'Pegatinas 3', 'Pegatinas 4'].find(
      (n) => !otros.includes(n),
    );
    const fallo = await alGuardar({
      nombre: nombre ?? 'Pegatinas de cocina',
      ...(elegida.modelo === null ? {} : { modelo: elegida.modelo }),
      direccion: elegida.direccion,
      camino: elegida.camino ?? 'red',
      clase: 'impresora',
      como: elComo(tamano),
      ancho_mm: 80,
      imprime: ['etiquetas'],
      tiene_cajon: false,
    });
    setOcupado(false);
    if (fallo === null) setPaso('lista');
    else setError(fallo);
  }

  if (paso === 'lista') {
    return (
      <div className="flex flex-col items-start gap-e3">
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-redondo bg-bien text-fondo"
        >
          <IconoHecho size={30} />
        </span>
        <h2 className="text-pantalla font-bold">Impresora de pegatinas, lista</h2>
        <p className="text-texto-suave">
          Las etiquetas salen por aquí, desde el móvil o desde la tablet de cocina.
        </p>
        <button
          type="button"
          onClick={alAcabar}
          className="boton-naranja min-h-toque-cocina self-stretch rounded-grande text-seccion font-bold"
        >
          Listo
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-e4">
      <h2 className="text-pantalla font-bold">Impresora de pegatinas</h2>
      {error !== null && <ErrorEnCristiano error={error} />}
      <div className={`flex items-center gap-e3 rounded-grande border-2 p-e3 ${ELEGIDO}`}>
        <IconoEnSuColor dibujo="producto" tono="gris" lado={42} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-bold">{elegida.modelo ?? 'Impresora de pegatinas'}</span>
          <span className="text-secundario text-texto-tenue">
            Encontrada {porDondeVa(elegida.camino ?? 'red')}
          </span>
        </span>
        <IconoHecho size={22} className="shrink-0 text-naranja" aria-hidden />
      </div>

      {paso === 'elegir' ? (
        <>
          <ElTamanoDeLaPegatina idioma={idioma} elegido={tamano} alElegir={setTamano} />
          <div className="flex flex-col items-center gap-e1 rounded-grande border border-dashed border-borde bg-white p-e4 text-center text-black">
            <span className="text-secundario">Así sale</span>
            <b className="text-seccion">Croquetas de jamón</b>
            <span>
              Caduca <b>{caduca}</b>
            </span>
          </div>
          <p className="flex items-start gap-e2 rounded-grande bg-[var(--relieve)] px-e4 py-e3 text-secundario">
            <IconoInfo size={18} className="mt-[2px] shrink-0" aria-hidden />
            Para congelar, pegatinas de congelador. Las normales se pueden despegar.
          </p>
          {porque !== null && (
            <p role="alert" className="font-semibold text-mal">
              No ha salido: {porque}.{' '}
              <button type="button" onClick={alAyuda} className="font-bold underline">
                Ayuda para conectar
              </button>
            </p>
          )}
          <button
            type="button"
            disabled={ocupado || tamano === null}
            onClick={() => void probar()}
            className="boton-naranja flex min-h-toque-cocina items-center justify-center gap-e2 rounded-grande text-seccion font-bold disabled:opacity-50"
          >
            <IconoImprimir size={22} aria-hidden />
            {ocupado ? 'Imprimiendo…' : 'Imprimir una de prueba'}
          </button>
        </>
      ) : (
        <>
          <p className="text-seccion font-bold">¿Ha salido entera y centrada?</p>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void guardar()}
            className="boton-naranja min-h-toque-cocina rounded-grande text-seccion font-bold disabled:opacity-50"
          >
            {ocupado ? 'Guardando…' : 'Sí, usarla'}
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => {
              setPorque(null);
              setPaso('elegir');
            }}
            className="relieve min-h-toque rounded-grande font-bold"
          >
            No: cambiar el tamaño
          </button>
          <p className="text-secundario text-texto-suave">
            Si sale cortada, el tamaño del rollo es otro. Si no sale nada, mira que tenga pegatinas
            y la tapa cerrada.
          </p>
        </>
      )}
    </div>
  );
}
