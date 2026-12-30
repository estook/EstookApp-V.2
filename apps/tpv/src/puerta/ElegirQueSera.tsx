import { useState, type ReactNode } from 'react';
import {
  FUNCIONES_QUE_SE_ELIGEN,
  nombrePropuesto,
  puedeSerDeAlguien,
  type FuncionDelAparato,
} from '@estook/dominio';
import type { QueSera } from '../datos/tipos.ts';
import { Avatar } from '../inicio/Avatar.tsx';
import { IconoDelAparato } from '../iconos.tsx';
import { COMO_SE_VE_LA_FUNCION } from '../logica/comoSeVeElAparato.ts';
import { BotonDelReparto } from '../reparto/piezas.tsx';

/**
 * **Qué es este aparato** (maquetas 2 y 16; Anexo 11.3): la función se elige, **no se
 * adivina nunca**. Caja, comandero, pantalla de cocina o de barra (T4), o el móvil que solo reparte (0256).
 * Si es una caja, su cajón; si es un comandero, para todos o el móvil de alguien; y el de reparto, siempre de
 * alguien. El nombre se propone solo. **Los cinco en fila, y debajo qué hace el elegido** (la maqueta del
 * reparto).
 *
 * La usan el primer aparato (con el correo) y «Añadir aparato» en Ajustes del TPV, que
 * es lo mismo dicho antes de sacar el código; y la ficha de cada aparato, para cambiar lo
 * que es sin volver a vincularlo (Anexo 11.3), con lo que ya es marcado (`yaEs`).
 */

/** Lo que ya es un aparato, para cambiarlo. */
export interface LoQueYaEs {
  readonly funcion: FuncionDelAparato;
  readonly nombre: string;
  readonly personaId: string | null;
  readonly cajonId: string | null;
}

/** Cómo se dice al elegirlo: corto, como en la maqueta. El nombre que se propone sigue siendo el entero. */
const EN_CORTO: Record<LaQueSeElige, string> = {
  caja: 'Caja',
  comandero: 'Comandero',
  cocina: 'Cocina',
  barra: 'Barra',
  reparto: 'Reparto',
};

const QUE_HACE: Record<LaQueSeElige, string> = {
  caja: 'El mostrador: mesas, barra, para llevar y cobrar. Tiene el cajón del dinero.',
  comandero:
    'La tablet de la sala, para todos, o el móvil de un camarero, solo suyo: mesas, pedir y cobrar.',
  cocina:
    'Una tablet grande o una tele en la cocina. Sin PIN, siempre encendida: los tickets, tachar lo que sale y llamar al camarero.',
  barra: 'Lo mismo que la cocina, en la barra: bebidas, cafés y copas. Sin PIN, siempre encendida.',
  reparto:
    'Para quien solo reparte: sus pedidos, la calle y lo que cobra. Un camarero no lo necesita, reparte con su comandero.',
};

type LaQueSeElige = (typeof FUNCIONES_QUE_SE_ELIGEN)[number];
interface UnaPersona {
  readonly id: string;
  readonly nombre: string;
}

export function ElegirQueSera({
  cajones,
  personas,
  reparten = null,
  conMovilDeReparto,
  losQueHay,
  textoDelBoton,
  ocupado,
  alElegir,
  yaEs,
  empiezaEn = 'caja',
  funciones = FUNCIONES_QUE_SE_ELIGEN,
  envolver,
}: {
  readonly cajones: readonly { readonly id: string; readonly nombre: string }[];
  readonly personas: readonly UnaPersona[];
  /** De quién puede ser un móvil de reparto (0256). Sin decirlo, ese aparato no se ofrece. */
  readonly reparten?: readonly UnaPersona[] | null | undefined;
  /** Quién tiene ya el suyo. */
  readonly conMovilDeReparto?: ReadonlySet<string>;
  /** Los nombres de los aparatos que ya hay, para proponer el siguiente. */
  readonly losQueHay: readonly string[];
  readonly textoDelBoton: string;
  readonly ocupado: boolean;
  readonly alElegir: (que: QueSera) => void;
  /** Al cambiar un aparato: lo que ya es, marcado de entrada. */
  readonly yaEs?: LoQueYaEs;
  readonly empiezaEn?: LaQueSeElige;
  readonly funciones?: readonly LaQueSeElige[];
  /** Dentro de una hoja: lo que se elige va en medio y el botón, abajo con los suyos. */
  readonly envolver?: (cuerpo: ReactNode, boton: ReactNode) => ReactNode;
}) {
  const seEligen = funciones.filter((f) => f !== 'reparto' || reparten !== null);
  const [funcion, setFuncion] = useState<FuncionDelAparato>(yaEs?.funcion ?? empiezaEn);
  const [deQuien, setDeQuien] = useState<string | null>(yaEs?.personaId ?? null);
  // Una caja por cajón (0107): lo de fábrica es uno nuevo; compartir se elige.
  const [cajon, setCajon] = useState<string | null>(yaEs?.cajonId ?? null);
  const [nombreEscrito, setNombreEscrito] = useState<string | null>(yaEs?.nombre ?? null);

  const dueno = (funcion === 'reparto' ? (reparten ?? []) : personas).find((p) => p.id === deQuien);
  const propuesto = nombrePropuesto(funcion, losQueHay, dueno?.nombre);
  const nombre = nombreEscrito ?? propuesto;
  const cajonNuevo = `Cajón ${String(cajones.length + 1)}`;
  const listo =
    nombre.trim() !== '' &&
    (funcion !== 'comandero' || deQuien !== 'elegir') &&
    // El de reparto siempre es de alguien (0256).
    (funcion !== 'reparto' || dueno !== undefined);
  // Al cambiar un aparato, el botón no hace nada hasta que algo cambia.
  const cambiaAlgo =
    yaEs === undefined ||
    funcion !== yaEs.funcion ||
    nombre.trim() !== yaEs.nombre ||
    (funcion === 'comandero' && deQuien !== yaEs.personaId) ||
    (funcion === 'caja' && cajon !== yaEs.cajonId);

  function elegir() {
    if (!listo || !cambiaAlgo) return;
    alElegir({
      funcion,
      nombre: nombre.trim(),
      ...(puedeSerDeAlguien(funcion) && dueno !== undefined ? { persona_id: dueno.id } : {}),
      ...(funcion === 'caja'
        ? cajon === null
          ? { cajon_nuevo: cajonNuevo }
          : { cajon_id: cajon }
        : {}),
    });
  }

  const queHace = seEligen.find((f) => f === funcion);
  const elNombre = (
    <label className="flex min-w-[16rem] flex-1 flex-col gap-e2">
      <span className="text-secundario font-semibold text-texto-tenue">Cómo se llama</span>
      <input
        value={nombre}
        maxLength={60}
        onChange={(e) => {
          setNombreEscrito(e.target.value);
        }}
        className="min-h-toque-cocina rounded-grande border-2 border-borde bg-superficie px-e4 text-seccion font-semibold text-texto"
      />
    </label>
  );
  const cuerpo = (
    <>
      <div className="flex flex-col gap-e3">
        <div role="radiogroup" aria-label="Qué es" className="los-cinco">
          {seEligen.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={funcion === f}
              onClick={() => {
                if (f === funcion) return;
                setFuncion(f);
                // Volver a lo que ya era lo deja como estaba; otra cosa propone su nombre.
                const vuelve = yaEs?.funcion === f;
                setNombreEscrito(vuelve ? yaEs.nombre : null);
                setDeQuien(vuelve ? yaEs.personaId : null);
                setCajon(vuelve ? yaEs.cajonId : null);
              }}
              className="fila-que-se-elige"
            >
              {/* Cada uno con su dibujo y su color, el mismo que en la lista. */}
              <IconoDelAparato {...COMO_SE_VE_LA_FUNCION[f]} />
              {EN_CORTO[f]}
            </button>
          ))}
        </div>
        {queHace !== undefined && <p className="lo-que-hace">{QUE_HACE[queHace]}</p>}
      </div>

      {funcion === 'reparto' && (
        <div className="flex flex-col gap-e3">
          <b className="font-bold">¿De quién es?</b>
          {(reparten ?? []).length === 0 ? (
            <p className="text-secundario text-texto-suave">
              Nadie puede cobrar en este local todavía. Se cambia en Estook › Equipo.
            </p>
          ) : (
            <div role="radiogroup" aria-label="De quién es" className="de-dos-en-dos">
              {(reparten ?? []).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={deQuien === p.id}
                  onClick={() => {
                    setDeQuien(p.id);
                    setNombreEscrito(null);
                  }}
                  className="fila-que-se-elige"
                >
                  <Avatar nombre={p.nombre} lado={38} />
                  <span className="de-que">
                    {p.nombre}
                    <small>
                      {conMovilDeReparto?.has(p.id) === true
                        ? 'Ya tiene su móvil'
                        : 'Solo entra con su PIN'}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {funcion === 'comandero' && (
        <div className="flex flex-col gap-e3">
          <span className="text-secundario font-semibold text-texto-tenue">¿Para quién?</span>
          <div role="radiogroup" aria-label="Para quién" className="grid gap-e3 sm:grid-cols-2">
            <Opcion
              puesta={deQuien === null}
              titulo="Para todos"
              frase="La tablet de la sala. Entra cualquiera con su PIN."
              alElegir={() => {
                setDeQuien(null);
                setNombreEscrito(null);
              }}
            />
            <Opcion
              puesta={deQuien !== null}
              titulo="El móvil de una persona"
              frase="Solo entra su PIN. Si deja el local, deja de valer."
              alElegir={() => {
                setDeQuien(personas[0]?.id ?? 'elegir');
                setNombreEscrito(null);
              }}
            />
          </div>
          {deQuien !== null && (
            <div role="radiogroup" aria-label="De quién es" className="flex flex-wrap gap-e2">
              {personas.length === 0 ? (
                <span className="text-secundario text-texto-suave">
                  Nadie toma nota en este local todavía.
                </span>
              ) : (
                personas.map((p) => (
                  <Pastilla
                    key={p.id}
                    puesta={deQuien === p.id}
                    alElegir={() => {
                      setDeQuien(p.id);
                      setNombreEscrito(null);
                    }}
                  >
                    {p.nombre}
                  </Pastilla>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {funcion === 'caja' && (
        <div className="flex flex-col gap-e3">
          <span className="text-secundario font-semibold text-texto-tenue">
            Su cajón del dinero (una caja siempre tiene uno)
          </span>
          <div role="radiogroup" aria-label="Su cajón" className="flex flex-wrap gap-e2">
            {cajones.map((c) => (
              <Pastilla
                key={c.id}
                puesta={cajon === c.id}
                alElegir={() => {
                  setCajon(c.id);
                }}
              >
                {c.id === yaEs?.cajonId ? c.nombre : `Compartir ${c.nombre}`}
              </Pastilla>
            ))}
            <Pastilla
              puesta={cajon === null}
              alElegir={() => {
                setCajon(null);
              }}
            >
              {cajonNuevo} · nuevo
            </Pastilla>
          </div>
        </div>
      )}

      {envolver !== undefined && elNombre}
    </>
  );
  if (envolver !== undefined) {
    return envolver(
      cuerpo,
      <BotonDelReparto tono="naranja" apagado={!listo || !cambiaAlgo || ocupado} alPulsar={elegir}>
        {ocupado ? 'Un momento…' : textoDelBoton}
      </BotonDelReparto>,
    );
  }
  return (
    <div className="flex flex-col gap-e5">
      {cuerpo}
      <div className="flex flex-wrap items-end gap-e4">
        {elNombre}
        <button
          type="button"
          disabled={!listo || !cambiaAlgo || ocupado}
          onClick={elegir}
          className="min-h-toque-cocina rounded-grande bg-naranja px-e6 text-seccion font-bold text-sobre-naranja disabled:opacity-60"
        >
          {ocupado ? 'Un momento…' : textoDelBoton}
        </button>
      </div>
    </div>
  );
}

function Opcion({
  puesta,
  titulo,
  frase,
  alElegir,
}: {
  readonly puesta: boolean;
  readonly titulo: string;
  readonly frase: string;
  readonly alElegir: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={puesta}
      onClick={alElegir}
      className={[
        'flex flex-col gap-e1 rounded-mayor p-e4 text-left',
        puesta ? 'border-[3px] border-naranja bg-charcoal' : 'border-2 border-borde bg-superficie',
      ].join(' ')}
    >
      <span className="text-seccion font-bold">{titulo}</span>
      <span className="text-secundario text-texto-suave">{frase}</span>
    </button>
  );
}

export function Pastilla({
  puesta,
  alElegir,
  children,
}: {
  readonly puesta: boolean;
  readonly alElegir: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={puesta}
      onClick={alElegir}
      className={[
        'min-h-toque rounded-redondo px-e4 font-semibold',
        puesta ? 'bg-texto text-fondo' : 'border-2 border-borde text-texto-suave',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
