import { useRef, useState, type ReactNode } from 'react';
import {
  Aviso,
  Boton,
  Botones,
  CampoMoneda,
  ErrorEnCristiano,
  Hoja,
  Selector,
  clases,
} from '@estook/ui';
import {
  IconoAdjuntar,
  IconoAtencion,
  IconoBien,
  IconoCalendario,
  IconoCamara,
  IconoDocumento,
  IconoFlechaAbajo,
  IconoHecho,
} from '@estook/iconos';
import { elMesPasado, mesEnLetra, type Centimos } from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { CaraDe } from '../../caras/CaraDe.tsx';
import { PastillaQueSeDespliega, PastillaQueSeToca } from '../../piezas/pastillas.tsx';
import { usarSesion } from '../../sesion/Sesion.tsx';
import { NoSeHaPodidoLeer, esPdf, paginasParaGuardar } from '../../carta/paginasDeLaCarta.ts';
import { esteMes, losUltimosMeses, mesConMayuscula } from './comoSeLee.ts';
import { aBase64, pdfDeImagenes } from './pdfDeImagenes.ts';

/**
 * Subir **una** nómina (0153; con la persona dentro de la hoja desde la 0204): desde la ficha de la
 * persona, o desde Equipo › Nóminas, donde se elige de quién es.
 *
 * El PDF que manda la gestoría, tal cual; o **fotos** de una nómina en papel, que el móvil junta
 * en un PDF. El bruto y el neto, si se quieren poner, van plegados. A la persona le llega su aviso.
 * Quien lleva las nóminas puede subir también la suya: solo el documento.
 */

const TOPE = 10 * 1024 * 1024;
const PAGINAS_EN_FOTO = 4;
/** Hasta aquí se elige tocando su cara; con más gente, en un desplegable. */
const CARAS_COMO_MUCHO = 16;

/** A quién se le puede subir. */
export interface QuienParaLaNomina {
  readonly personaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
}

function enBase64(fichero: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => {
      const texto = typeof lector.result === 'string' ? lector.result : '';
      resolver(texto.slice(texto.indexOf(',') + 1));
    };
    lector.onerror = () => {
      rechazar(new NoSeHaPodidoLeer('No se ha podido leer el fichero.'));
    };
    lector.readAsDataURL(fichero);
  });
}

export function SubirUnaNomina({
  gente,
  de = null,
  mesDeEntrada,
  leFalta,
  alCerrar,
  alGuardar,
}: {
  /** Con una sola persona no se pregunta de quién es. */
  readonly gente: readonly QuienParaLaNomina[];
  readonly de?: string | null;
  /** El mes que se propone: el que se está mirando, o el que acaba de terminar. */
  readonly mesDeEntrada?: string;
  /** A quién le falta la de ese mes: lleva su señal. */
  readonly leFalta?: (personaId: string, mes: string) => boolean;
  readonly alCerrar: () => void;
  /** Ya está guardada: la hoja sigue abierta y lo dice. */
  readonly alGuardar: () => void;
}) {
  const { cliente, yo } = usarSesion();
  const meses = losUltimosMeses(esteMes(), 13);
  const propuesto = mesDeEntrada ?? elMesPasado(`${esteMes()}-15`);
  const [quien, setQuien] = useState(de ?? (gente.length === 1 ? (gente[0]?.personaId ?? '') : ''));
  const [mes, setMes] = useState(propuesto);
  const [ficheros, setFicheros] = useState<readonly File[]>([]);
  const [conImportes, setConImportes] = useState(false);
  const [bruto, setBruto] = useState<Centimos | null>(null);
  const [neto, setNeto] = useState<Centimos | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardada, setGuardada] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  const pdf = useRef<HTMLInputElement>(null);
  const fotos = useRef<HTMLInputElement>(null);

  const persona = gente.find((p) => p.personaId === quien);
  const esMia = quien !== '' && quien === yo?.personaId;
  // Los tres a mano, siempre con el que se ha elegido; el resto, en «Otro».
  const aMano = [propuesto, ...meses.filter((m) => m < propuesto)].slice(0, 3);
  const nombreDelMes = (m: string) => mesConMayuscula(m).split(' ')[0] ?? m;

  async function guardar() {
    setGuardando(true);
    setError(null);
    setProblema(null);
    try {
      const primero = ficheros[0];
      if (primero === undefined || quien === '') return;
      let base64: string;
      if (ficheros.length === 1 && esPdf(primero)) {
        if (primero.size > TOPE) {
          setProblema('Ese PDF pesa más de 10 MB. Pide a la gestoría la nómina sola.');
          return;
        }
        base64 = await enBase64(primero);
      } else {
        // Fotos de una nómina en papel: un PDF con ellas, en orden.
        base64 = aBase64(pdfDeImagenes(await paginasParaGuardar(ficheros, PAGINAS_EN_FOTO)));
      }
      const respuesta = await cliente.ejecutar('guardar_una_nomina', {
        persona_id: quien,
        mes,
        fichero: { mime: 'application/pdf', base64 },
        bruto_centimos: bruto,
        neto_centimos: neto,
      });
      if (!respuesta.ok) {
        setError(respuesta.error);
        return;
      }
      setGuardada(true);
      alGuardar();
    } catch (fallo) {
      setProblema(
        fallo instanceof NoSeHaPodidoLeer ? fallo.message : 'No se ha podido preparar la nómina.',
      );
    } finally {
      setGuardando(false);
    }
  }

  function otraMas() {
    setGuardada(false);
    setFicheros([]);
    setBruto(null);
    setNeto(null);
    setConImportes(false);
    if (gente.length > 1) setQuien('');
  }

  if (guardada && persona !== undefined) {
    return (
      <Hoja
        abierta
        ajustada
        alCerrar={alCerrar}
        titulo="Nómina guardada"
        pie={
          <Botones>
            <Boton onClick={otraMas}>Subir otra</Boton>
            <Boton tono="principal" onClick={alCerrar}>
              Hecho
            </Boton>
          </Botones>
        }
      >
        <p
          role="status"
          className="mt-e3 flex items-center gap-e3 rounded-[18px] bg-bien-suave p-e4 text-cuerpo leading-snug"
        >
          <IconoBien size={26} aria-hidden className="shrink-0 text-bien" />
          <span>
            <b>{elNombre(persona)}</b>, {mesEnLetra(mes)}.
            <br />
            {esMia ? 'La tienes en Mi ficha.' : 'Le llega el aviso y la ve en Mi ficha.'}
          </span>
        </p>
      </Hoja>
    );
  }

  return (
    <Hoja
      abierta
      ajustada
      alCerrar={alCerrar}
      titulo="Subir una nómina"
      pie={
        <Boton
          ancho
          tono="principal"
          icono={<IconoHecho size={18} />}
          disabled={ficheros.length === 0 || quien === '' || guardando}
          cargando={guardando}
          textoCargando="Guardando"
          onClick={() => {
            void guardar();
          }}
        >
          {esMia
            ? 'Guardar mi nómina'
            : persona === undefined
              ? 'Guardar la nómina'
              : `Guardar la nómina de ${persona.nombre}`}
        </Boton>
      }
    >
      <div className="flex flex-col gap-e4 pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        {problema !== null && (
          <Aviso tono="atencion" titulo="No se ha podido guardar">
            {problema}
          </Aviso>
        )}

        {gente.length === 1 && persona !== undefined ? (
          <p className="flex items-center gap-e3">
            <CaraDe nombre={elNombre(persona)} personaId={persona.personaId} tamano={36} />
            <b className="font-semibold">{elNombre(persona)}</b>
          </p>
        ) : gente.length > CARAS_COMO_MUCHO ? (
          <Selector
            etiqueta="¿De quién es?"
            opciones={[
              { valor: '', texto: 'Elige a la persona' },
              ...gente.map((p) => ({
                valor: p.personaId,
                texto: p.personaId === yo?.personaId ? 'La mía' : elNombre(p),
              })),
            ]}
            value={quien}
            onChange={(e) => {
              setQuien(e.currentTarget.value);
            }}
          />
        ) : (
          <Pregunta que="¿De quién es?">
            {gente.map((p) => (
              <PastillaQueSeToca
                key={p.personaId}
                puesta={quien === p.personaId}
                icono={<CaraDe nombre={elNombre(p)} personaId={p.personaId} tamano={28} />}
                alPulsar={() => {
                  setQuien(p.personaId);
                }}
              >
                {p.personaId === yo?.personaId ? 'La mía' : comoSeLeLlama(p, gente)}
                {leFalta?.(p.personaId, mes) === true && (
                  <IconoAtencion size={16} aria-label="Le falta" className="text-atencion" />
                )}
              </PastillaQueSeToca>
            ))}
          </Pregunta>
        )}

        <Pregunta que="¿De qué mes?">
          {aMano.map((m) => (
            <PastillaQueSeToca
              key={m}
              puesta={mes === m}
              alPulsar={() => {
                setMes(m);
              }}
            >
              {nombreDelMes(m)}
            </PastillaQueSeToca>
          ))}
          <PastillaQueSeDespliega
            etiqueta="Otro mes"
            icono={<IconoCalendario size={17} />}
            valor={aMano.includes(mes) ? '' : mes}
            opciones={[
              { valor: '', texto: 'Otro' },
              ...meses
                .filter((m) => !aMano.includes(m))
                .map((m) => ({ valor: m, texto: mesConMayuscula(m) })),
            ]}
            alElegir={(m) => {
              setMes(m === '' ? propuesto : m);
            }}
          />
        </Pregunta>

        <div className="flex flex-col gap-e2">
          <h3 className="text-secundario font-semibold text-texto-suave">El documento</h3>
          {ficheros.length === 0 ? (
            <div className="grid grid-cols-2 gap-[10px]">
              <Boton
                icono={<IconoAdjuntar size={18} />}
                onClick={() => {
                  pdf.current?.click();
                }}
              >
                PDF
              </Boton>
              <Boton
                icono={<IconoCamara size={18} />}
                onClick={() => {
                  fotos.current?.click();
                }}
              >
                Foto
              </Boton>
            </div>
          ) : (
            <div className="flex items-center gap-e3 rounded-[18px] bg-bien-suave py-e2 pl-e4 pr-e2">
              <IconoDocumento size={24} aria-hidden className="shrink-0 text-bien" />
              <b className="min-w-0 flex-1 truncate font-semibold">
                {ficheros.length === 1
                  ? (ficheros[0]?.name ?? '')
                  : `${String(ficheros.length)} fotos`}
              </b>
              <Boton
                tono="texto"
                onClick={() => {
                  setFicheros([]);
                }}
              >
                Cambiar
              </Boton>
            </div>
          )}
          <input
            ref={pdf}
            type="file"
            accept="application/pdf"
            hidden
            aria-label="El PDF de la nómina"
            onChange={(e) => {
              setFicheros([...(e.currentTarget.files ?? [])].slice(0, 1));
              e.currentTarget.value = '';
            }}
          />
          <input
            ref={fotos}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            hidden
            aria-label="Fotos de la nómina"
            onChange={(e) => {
              setFicheros([...(e.currentTarget.files ?? [])].slice(0, PAGINAS_EN_FOTO));
              e.currentTarget.value = '';
            }}
          />
        </div>

        <div className="flex flex-col gap-e3">
          <button
            type="button"
            aria-expanded={conImportes}
            onClick={() => {
              setConImportes(!conImportes);
            }}
            className="flex min-h-toque items-center justify-center gap-e2 text-secundario font-semibold text-texto-suave hover:text-texto"
          >
            Añadir el bruto y el neto
            <IconoFlechaAbajo
              size={18}
              aria-hidden
              className={clases(conImportes && 'rotate-180')}
            />
          </button>
          {conImportes && (
            <div className="grid grid-cols-2 gap-e3">
              <CampoMoneda etiqueta="Bruto" valor={bruto} alCambiar={setBruto} />
              <CampoMoneda etiqueta="Neto" valor={neto} alCambiar={setNeto} />
            </div>
          )}
        </div>
      </div>
    </Hoja>
  );
}

function Pregunta({ que, children }: { readonly que: string; readonly children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-e2">
      <legend className="mb-e2 text-secundario font-semibold text-texto-suave">{que}</legend>
      <div className="flex flex-wrap gap-e2">{children}</div>
    </fieldset>
  );
}

function elNombre(p: QuienParaLaNomina): string {
  return `${p.nombre} ${p.apellidos ?? ''}`.trim();
}

/** Por su nombre de pila; con el apellido, si hay dos que se llaman igual. */
function comoSeLeLlama(p: QuienParaLaNomina, gente: readonly QuienParaLaNomina[]): string {
  return gente.filter((o) => o.nombre === p.nombre).length > 1 ? elNombre(p) : p.nombre;
}
