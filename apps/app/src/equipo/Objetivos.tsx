import { useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { ObjetivoDeVenta, PeriodoDelObjetivo } from '@estook/dominio';
import { IconoAnadir, IconoCerrar, IconoCubiertos } from '@estook/iconos';
import {
  Aviso,
  Avatar,
  Boton,
  Botones,
  Cargando,
  ErrorEnCristiano,
  Hoja,
  Selector,
} from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { elPeriodoEnCorto } from '../negocio/elPeriodo.ts';
import { LoQueLleva } from '../negocio/LoQueLleva.tsx';
import { Carril } from '../negocio/piezas.tsx';
import { euros } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **La ventana de Objetivos** (0240 y 0241, con su maqueta aprobada el 28-dic), en Equipo › Personas: lo que
 * lleva alguien, el objetivo de todos o uno suyo con tres propuestas sacadas de lo que vendió, y unos platos si
 * se quiere. Cada uno ve en su móvil solo lo suyo.
 */
export interface ElDeTodos extends ObjetivoDeVenta {
  readonly cadaUnoLoVe: boolean;
}

interface UnPeriodo {
  readonly desde: string;
  readonly hasta: string;
  readonly lleva: number;
  readonly antesDesde: string;
  readonly antes: number | null;
}

interface LoDeLaVentana {
  readonly hoy: string;
  readonly deTodos: ElDeTodos | null;
  readonly suyo: ObjetivoDeVenta | null;
  readonly loVe: boolean;
  readonly mes: UnPeriodo;
  readonly semana: UnPeriodo;
  readonly platos: {
    readonly platoId: string | null;
    readonly seccionId: string | null;
    readonly nombre: string;
    readonly foto: string | null;
    readonly unidades: number;
    readonly periodo: PeriodoDelObjetivo;
    readonly lleva: number;
  } | null;
  readonly carta: {
    readonly secciones: readonly { readonly id: string; readonly nombre: string }[];
    readonly platos: readonly { readonly id: string; readonly nombre: string }[];
  };
}

export interface DeQuien {
  readonly personaId: string;
  readonly nombre: string;
  readonly puesto: string;
  readonly foto: string | null;
}

export const alMesOALaSemana = (periodo: PeriodoDelObjetivo) =>
  periodo === 'mes' ? 'al mes' : 'a la semana';

/** Sin nadie, el objetivo de todos. */
export function Objetivos({
  de,
  alCerrar: alSalir,
}: {
  readonly de: DeQuien | null;
  readonly alCerrar: () => void;
}) {
  const cache = useQueryClient();
  // Al abrirla se lee siempre de nuevo: con lo guardado de antes, quien acababa de poner un objetivo y
  // volvía a entrar seguía viendo «El de todos», como si no se hubiera guardado.
  const alCerrar = () => {
    cache.removeQueries({ queryKey: ['el_objetivo_de_alguien'] });
    alSalir();
  };
  const lectura = usarLectura<LoDeLaVentana>(
    'el_objetivo_de_alguien',
    de === null ? {} : { persona_id: de.personaId },
  );
  if (lectura.data !== undefined) {
    return <LaVentana de={de} lo={lectura.data} alCerrar={alCerrar} />;
  }
  return (
    <Hoja
      abierta
      ajustada
      estrecha
      titulo={elTitulo(de)}
      alCerrar={alCerrar}
      cabecera={<LaCabecera de={de} alCerrar={alCerrar} />}
    >
      <div className="py-e4">
        {lectura.isError ? (
          <Aviso tono="mal" titulo="No se han podido leer los objetivos">
            Cierra y vuelve a intentarlo en un momento.
          </Aviso>
        ) : (
          <Cargando que="los objetivos" lineas={4} />
        )}
      </div>
    </Hoja>
  );
}

const elTitulo = (de: DeQuien | null) =>
  de === null ? 'El objetivo de todos' : `Objetivos de ${de.nombre.split(' ')[0] ?? de.nombre}`;

function LaCabecera({
  de,
  alCerrar,
}: {
  readonly de: DeQuien | null;
  readonly alCerrar: () => void;
}) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-e3 border-b border-borde py-e4 pr-e3 pl-e4">
      <span className="flex min-w-0 items-center gap-e3">
        {de !== null && <Avatar nombre={de.nombre} tamano={44} foto={de.foto} />}
        <span className="min-w-0">
          <h2 className="truncate text-[1.0625rem] font-semibold">{elTitulo(de)}</h2>
          <small className="block truncate text-secundario text-texto-suave">
            {de === null ? 'Para quien no tenga uno suyo' : de.puesto}
          </small>
        </span>
      </span>
      <button
        type="button"
        onClick={alCerrar}
        aria-label="Cerrar"
        className="grid size-toque shrink-0 place-items-center rounded-redondo text-texto-suave hover:bg-fondo hover:text-texto"
      >
        <IconoCerrar size={20} />
      </button>
    </header>
  );
}

/** De céntimos a lo que se escribe, «12.000», y al revés. Sin decimales: es un objetivo. */
const seEscribe = (centimos: number | null) =>
  centimos === null
    ? ''
    : Math.trunc(centimos / 100).toLocaleString('es-ES', { useGrouping: 'always' });
const seLee = (texto: string): number | null => {
  const cifras = texto.replace(/\D/g, '').slice(0, 7);
  return cifras === '' ? null : Number(cifras) * 100;
};

/** Redondeado a los 100 € o, si vende poco, a los 10. */
function redondo(centimos: number): number {
  const paso = centimos >= 100_000 ? 10_000 : 1000;
  return Math.max(paso, Math.trunc(centimos / paso + 0.5) * paso);
}

interface UnosPlatos {
  /** «seccion:…» o «plato:…». */
  readonly que: string;
  readonly unidades: string;
  readonly periodo: PeriodoDelObjetivo;
}

function LaVentana({
  de,
  lo,
  alCerrar,
}: {
  readonly de: DeQuien | null;
  readonly lo: LoDeLaVentana;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const elImporte = useId();
  const cuantasUnidades = useId();
  const todos = de === null;
  const deAntes = todos ? lo.deTodos : (lo.suyo ?? lo.deTodos);
  const [conSuyo, setConSuyo] = useState(todos || lo.suyo !== null || lo.deTodos === null);
  const [periodo, setPeriodo] = useState<PeriodoDelObjetivo>(deAntes?.periodo ?? 'mes');
  const [importe, setImporte] = useState<number | null>(
    deAntes?.centimos ?? (lo.mes.antes === null ? null : redondo(lo.mes.antes)),
  );
  const [loVe, setLoVe] = useState(todos ? (lo.deTodos?.cadaUnoLoVe ?? true) : lo.loVe);
  const [platos, setPlatos] = useState<UnosPlatos | null>(
    lo.platos === null
      ? null
      : {
          que:
            lo.platos.seccionId === null
              ? `plato:${lo.platos.platoId ?? ''}`
              : `seccion:${lo.platos.seccionId}`,
          unidades: String(lo.platos.unidades),
          periodo: lo.platos.periodo,
        },
  );
  const [cambiandoPlatos, setCambiandoPlatos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const meta: ObjetivoDeVenta | null = conSuyo
    ? importe === null
      ? null
      : { periodo, centimos: importe }
    : lo.deTodos;
  const unidades = Number(platos?.unidades ?? '');
  const platosBien = platos === null || (platos.que !== '' && unidades >= 1 && unidades <= 100_000);
  const sePuede = platosBien && (!conSuyo || (importe !== null && importe >= 100));
  const hayCarta = lo.carta.secciones.length > 0 || lo.carta.platos.length > 0;

  async function guardar() {
    if (!sePuede) return;
    setGuardando(true);
    setError(null);
    const [clase, id] = (platos?.que ?? '').split(':');
    const respuesta =
      de === null
        ? await cliente.ejecutar('poner_el_objetivo_de_todos', {
            periodo,
            centimos: importe,
            cada_uno_lo_ve: loVe,
          })
        : await cliente.ejecutar('poner_el_objetivo_de_alguien', {
            persona_id: de.personaId,
            suyo: conSuyo ? { periodo, centimos: importe } : null,
            lo_ve: loVe,
            platos:
              platos === null
                ? null
                : {
                    plato_id: clase === 'plato' ? id : null,
                    seccion_id: clase === 'seccion' ? id : null,
                    unidades,
                    periodo: platos.periodo,
                  },
          });
    setGuardando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    for (const cual of ['los_objetivos_del_equipo', 'el_personal', 'mi_objetivo']) {
      void cache.invalidateQueries({ queryKey: [cual] });
    }
    alCerrar();
  }

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      titulo={elTitulo(de)}
      alCerrar={alCerrar}
      cabecera={<LaCabecera de={de} alCerrar={alCerrar} />}
      pie={
        <Botones>
          <Boton tono="secundario" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            tono="principal"
            cargando={guardando}
            disabled={!sePuede}
            onClick={() => {
              void guardar();
            }}
          >
            Guardar
          </Boton>
        </Botones>
      }
    >
      <div className="syn">
        <div className="cuerpo-v">
          {error !== null && <ErrorEnCristiano error={error} />}
          {!todos && <LoQueLleva hoy={lo.hoy} de={lo[meta?.periodo ?? 'mes']} meta={meta} />}
          {!todos && lo.deTodos !== null && (
            <fieldset className="campo">
              <legend>Qué objetivo tiene</legend>
              <Carril
                etiqueta="Qué objetivo tiene"
                opciones={[
                  { valor: 'todos' as const, texto: `El de todos: ${euros(lo.deTodos.centimos)}` },
                  { valor: 'suyo' as const, texto: 'Uno suyo' },
                ]}
                valor={conSuyo ? 'suyo' : 'todos'}
                alElegir={(cual) => {
                  setConSuyo(cual === 'suyo');
                }}
              />
            </fieldset>
          )}
          {conSuyo && (
            <>
              <div className="campo">
                <label htmlFor={elImporte}>Ventas {alMesOALaSemana(periodo)}, sin IVA</label>
                <div className="importe">
                  <input
                    id={elImporte}
                    inputMode="numeric"
                    autoComplete="off"
                    value={seEscribe(importe)}
                    onChange={(e) => {
                      setImporte(seLee(e.target.value));
                    }}
                  />
                  <span>€ {alMesOALaSemana(periodo)}</span>
                </div>
                <LasPropuestas
                  de={lo[periodo]}
                  periodo={periodo}
                  hoy={lo.hoy}
                  alElegir={setImporte}
                />
              </div>
              <CadaCuanto
                valor={periodo}
                alElegir={(cual) => {
                  setPeriodo(cual);
                  // Al cambiar, la cifra de ese periodo: 12.000 € a la semana no es lo que se quería poner.
                  const antes = lo[cual].antes;
                  setImporte(
                    deAntes?.periodo === cual
                      ? deAntes.centimos
                      : antes === null
                        ? null
                        : redondo(antes),
                  );
                }}
              />
            </>
          )}
          {!todos && hayCarta && platos === null && (
            <button
              type="button"
              className="enlace"
              style={{ justifySelf: 'start' }}
              onClick={() => {
                setCambiandoPlatos(true);
                setPlatos({ que: '', unidades: '', periodo: 'mes' });
              }}
            >
              <IconoAnadir size={17} />
              Añadir un objetivo de platos
            </button>
          )}
          {platos !== null && !cambiandoPlatos && lo.platos !== null && (
            <div className="campo">
              <span className="de-que">Vender también</span>
              <div className="en-tarjeta">
                <span className="plato">
                  {lo.platos.foto === null ? (
                    <span className="foto sin-foto" aria-hidden>
                      <IconoCubiertos size={18} />
                    </span>
                  ) : (
                    <img className="foto" src={lo.platos.foto} alt="" />
                  )}
                  <span>
                    <b>
                      {lo.platos.unidades.toLocaleString('es-ES')} de {lo.platos.nombre}
                    </b>
                    <small>
                      {lo.platos.periodo === 'mes' ? 'Al mes' : 'A la semana'}. Lleva{' '}
                      {lo.platos.lleva.toLocaleString('es-ES')}.
                    </small>
                  </span>
                </span>
                <span style={{ display: 'flex', gap: 14 }}>
                  <button
                    type="button"
                    className="enlace"
                    onClick={() => {
                      setCambiandoPlatos(true);
                    }}
                  >
                    Cambiar
                  </button>
                  <button
                    type="button"
                    className="enlace"
                    onClick={() => {
                      setPlatos(null);
                    }}
                  >
                    Quitar
                  </button>
                </span>
              </div>
            </div>
          )}
          {platos !== null && cambiandoPlatos && (
            <div className="campo" style={{ display: 'grid', gap: 12 }}>
              <Selector
                etiqueta="Vender también"
                sinElegir="Elige una sección o un plato"
                opciones={[
                  ...lo.carta.secciones.map((x) => ({
                    valor: `seccion:${x.id}`,
                    texto: `${x.nombre}, toda la sección`,
                  })),
                  ...lo.carta.platos.map((x) => ({ valor: `plato:${x.id}`, texto: x.nombre })),
                ]}
                value={platos.que}
                onChange={(e) => {
                  setPlatos({ ...platos, que: e.target.value });
                }}
              />
              <div>
                <label htmlFor={cuantasUnidades}>Cuántos {alMesOALaSemana(platos.periodo)}</label>
                <div className="importe">
                  <input
                    id={cuantasUnidades}
                    inputMode="numeric"
                    autoComplete="off"
                    value={platos.unidades}
                    onChange={(e) => {
                      setPlatos({
                        ...platos,
                        unidades: e.target.value.replace(/\D/g, '').slice(0, 6),
                      });
                    }}
                  />
                  <span>{alMesOALaSemana(platos.periodo)}</span>
                </div>
              </div>
              <CadaCuanto
                valor={platos.periodo}
                alElegir={(cual) => {
                  setPlatos({ ...platos, periodo: cual });
                }}
              />
              <button
                type="button"
                className="enlace"
                style={{ justifySelf: 'start' }}
                onClick={() => {
                  setPlatos(null);
                  setCambiandoPlatos(false);
                }}
              >
                Sin objetivo de platos
              </button>
            </div>
          )}
          <button
            type="button"
            className="interruptor"
            role="switch"
            aria-checked={loVe}
            onClick={() => {
              setLoVe(!loVe);
            }}
          >
            <span>
              {todos ? 'Cada uno lo ve en su móvil' : 'Lo ve en su móvil'}
              <small>Solo lo suyo, nunca lo de los demás</small>
            </span>
            <i aria-hidden />
          </button>
        </div>
      </div>
    </Hoja>
  );
}

function CadaCuanto({
  valor,
  alElegir,
}: {
  readonly valor: PeriodoDelObjetivo;
  readonly alElegir: (cual: PeriodoDelObjetivo) => void;
}) {
  return (
    <div className="campo">
      <Carril
        etiqueta="Cada cuánto"
        opciones={[
          { valor: 'mes' as const, texto: 'Al mes' },
          { valor: 'semana' as const, texto: 'A la semana' },
        ]}
        valor={valor}
        alElegir={alElegir}
      />
    </div>
  );
}

/** Lo de antes, un 5 % más y un 10 % más. */
function LasPropuestas({
  de,
  periodo,
  hoy,
  alElegir,
}: {
  readonly de: UnPeriodo;
  readonly periodo: PeriodoDelObjetivo;
  readonly hoy: string;
  readonly alElegir: (centimos: number) => void;
}) {
  if (de.antes === null) return null;
  const antes = de.antes;
  const cual =
    periodo === 'semana'
      ? 'Lo de la semana pasada'
      : `Lo de ${elPeriodoEnCorto({ periodo: 'mes', desde: de.antesDesde, hasta: de.antesDesde, hoy }).toLowerCase()}`;
  return (
    <div className="propuestas">
      {(
        [
          [antes, cual],
          [antes * 1.05, 'Un 5 % más'],
          [antes * 1.1, 'Un 10 % más'],
        ] as const
      ).map(([cuanto, que]) => (
        <button
          key={que}
          type="button"
          onClick={() => {
            alElegir(redondo(cuanto));
          }}
        >
          {euros(redondo(cuanto))}
          <small>{que}</small>
        </button>
      ))}
    </div>
  );
}
