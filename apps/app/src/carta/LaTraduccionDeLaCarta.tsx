import { useMemo, useState } from 'react';
import {
  LA_LENGUA_EN_CASTELLANO,
  NOMBRE_DE_LA_LENGUA,
  claveDelTexto,
  type LenguaTraducida,
} from '@estook/dominio';
import { IconoFogon } from '@estook/iconos';
import { Boton, Botones, ErrorEnCristiano, Hoja, clases } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LaTraduccion, TextoTraducido } from './laCartaOnline.ts';

/**
 * **La carta en inglés, en catalán…** (la 0194; la escena «Revisar el inglés» de su maqueta; en las demás
 * lenguas, la 0266): a la izquierda lo que
 * pone en español, a la derecha lo que tradujo Fogón, y se corrige escribiendo encima. **Guardar da por
 * bueno lo que se ve**: lo cambiado queda como tuyo (Fogón ya no lo toca, sale «Corregida») y lo demás,
 * revisado. Cancelar no cambia nada.
 */
interface Fila {
  readonly clave: string;
  readonly nombre: TextoTraducido;
  readonly descripcion: TextoTraducido | null;
}

export function LaTraduccionDeLaCarta({
  lengua,
  traduccion,
  fogon,
  puede,
  alCerrar,
  alGuardar,
}: {
  readonly lengua: LenguaTraducida;
  readonly traduccion: LaTraduccion;
  /** Si Fogón puede traducir ahora en este local. */
  readonly fogon: boolean;
  readonly puede: boolean;
  readonly alCerrar: () => void;
  readonly alGuardar: () => void;
}) {
  const { cliente } = usarSesion();
  const suNombre = LA_LENGUA_EN_CASTELLANO[lengua].toLowerCase();
  const [cuales, setCuales] = useState<'todos' | 'sin_revisar'>('todos');
  const [escrito, setEscrito] = useState<Readonly<Record<string, string>>>({});
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // Cada plato (o sección) en una fila: su nombre y, debajo, su descripción.
  const filas = useMemo(() => {
    const porCosa = new Map<string, { nombre?: TextoTraducido; descripcion?: TextoTraducido }>();
    for (const t of traduccion.textos) {
      const clave = `${t.entidad}:${t.entidadId}`;
      porCosa.set(clave, { ...porCosa.get(clave), [t.campo]: t });
    }
    const salida: Fila[] = [];
    for (const [clave, f] of porCosa) {
      if (f.nombre !== undefined) {
        salida.push({ clave, nombre: f.nombre, descripcion: f.descripcion ?? null });
      }
    }
    return salida;
  }, [traduccion.textos]);

  const sinRevisar = filas.filter(
    (f) => !f.nombre.revisada || (f.descripcion !== null && !f.descripcion.revisada),
  );
  const lasQueSeVen = cuales === 'todos' ? filas : sinRevisar;
  const loQueDice = (t: TextoTraducido) => escrito[claveDelTexto(t)] ?? t.en ?? '';

  async function guardar() {
    const textos = lasQueSeVen
      .flatMap((f) => (f.descripcion === null ? [f.nombre] : [f.nombre, f.descripcion]))
      .map((t) => ({
        entidad: t.entidad,
        entidad_id: t.entidadId,
        campo: t.campo,
        en: loQueDice(t).trim(),
      }))
      .filter((t) => t.en !== '')
      .slice(0, 400);
    if (textos.length === 0) {
      alCerrar();
      return;
    }
    setGuardando(true);
    setError(null);
    const hecho = await cliente.ejecutar('corregir_el_ingles', {
      // El inglés va sin decirlo: así lo entiende también una API de antes.
      ...(lengua === 'en' ? {} : { lengua }),
      textos,
    });
    setGuardando(false);
    if (!hecho.ok) {
      setError(hecho.error);
      return;
    }
    alGuardar();
  }

  return (
    <Hoja
      abierta
      amplia
      titulo={`La carta en ${suNombre}`}
      alCerrar={alCerrar}
      pie={
        puede ? (
          <Botones>
            <Boton tono="texto" onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton
              tono="principal"
              cargando={guardando}
              textoCargando="Guardando…"
              onClick={() => {
                void guardar();
              }}
            >
              Guardar
            </Boton>
          </Botones>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-e3 pt-[6px]">
        <p className="flex items-center gap-[10px] text-[13.5px] text-texto-suave">
          <span
            aria-hidden
            className="grid size-[30px] shrink-0 place-items-center rounded-[10px] text-white"
            style={{ background: 'linear-gradient(145deg, #ff9a3d, #e2457a)' }}
          >
            <IconoFogon size={17} />
          </span>
          Fogón traduce cada plato al crearlo o cambiarlo. Lo que corriges tú, no lo vuelve a tocar.
        </p>
        {traduccion.faltan > 0 && (
          <p className="text-etiqueta text-texto-tenue">
            {fogon
              ? `Fogón está traduciendo ${String(traduccion.faltan)} textos: salen aquí en un rato.`
              : `Faltan ${String(traduccion.faltan)} textos por traducir: sin Fogón, escríbelos tú.`}
          </p>
        )}
        {error !== null && <ErrorEnCristiano error={error} />}

        <div role="radiogroup" aria-label="Qué textos" className="flex gap-[6px]">
          {(
            [
              ['todos', `Todos · ${String(filas.length)}`],
              ['sin_revisar', `Sin revisar · ${String(sinRevisar.length)}`],
            ] as const
          ).map(([valor, texto]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={cuales === valor}
              onClick={() => {
                setCuales(valor);
              }}
              className={clases(
                'inline-flex h-[34px] items-center rounded-[10px] border px-[11px] text-[12.5px] font-bold',
                cuales === valor
                  ? 'border-naranja bg-naranja text-[#111c1f]'
                  : 'border-borde-fuerte bg-superficie text-texto',
              )}
            >
              {texto}
            </button>
          ))}
        </div>

        {lasQueSeVen.length === 0 ? (
          <p className="text-secundario text-texto-suave">
            {cuales === 'todos'
              ? 'Todavía no hay nada que traducir: pon platos en tu carta.'
              : 'Todo revisado.'}
          </p>
        ) : (
          <div>
            <div className="grid grid-cols-2 gap-[14px] text-[11.5px] font-extrabold tracking-[0.08em] text-texto-tenue">
              <span>ESPAÑOL</span>
              <span>{NOMBRE_DE_LA_LENGUA[lengua].toUpperCase()}</span>
            </div>
            {lasQueSeVen.map((f) => {
              const corregida = f.nombre.corregida || f.descripcion?.corregida === true;
              return (
                <div
                  key={f.clave}
                  className="grid grid-cols-2 items-center gap-[14px] border-t border-borde py-[10px]"
                >
                  <div className="min-w-0">
                    <b className="block text-[14.5px]">{f.nombre.es}</b>
                    {f.descripcion !== null && (
                      <small className="block text-[12.5px] text-texto-tenue">
                        {f.descripcion.es}
                      </small>
                    )}
                  </div>
                  <div
                    className={clases(
                      'relative min-w-0 rounded-[12px] border px-[12px] py-[7px]',
                      corregida ? 'border-bien bg-bien-suave' : 'border-borde-fuerte',
                    )}
                  >
                    {corregida && (
                      <em className="absolute -top-[9px] right-[10px] rounded-redondo border border-bien bg-superficie px-[7px] py-[1px] text-[10.5px] font-extrabold not-italic text-bien">
                        Corregida
                      </em>
                    )}
                    <input
                      aria-label={`${f.nombre.es}, en ${suNombre}`}
                      value={loQueDice(f.nombre)}
                      disabled={!puede}
                      placeholder="Sin traducir"
                      onChange={(e) => {
                        setEscrito((antes) => ({
                          ...antes,
                          [claveDelTexto(f.nombre)]: e.target.value,
                        }));
                      }}
                      className="block w-full bg-transparent text-[14.5px] font-bold outline-none"
                    />
                    {f.descripcion !== null && (
                      <input
                        aria-label={`${f.descripcion.es}, en ${suNombre}`}
                        value={loQueDice(f.descripcion)}
                        disabled={!puede}
                        placeholder="Sin traducir"
                        onChange={(e) => {
                          const d = f.descripcion;
                          if (d === null) return;
                          setEscrito((antes) => ({ ...antes, [claveDelTexto(d)]: e.target.value }));
                        }}
                        className="block w-full bg-transparent text-[12.5px] text-texto-suave outline-none"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Hoja>
  );
}
