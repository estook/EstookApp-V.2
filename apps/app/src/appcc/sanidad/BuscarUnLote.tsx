import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BotonDelAppcc,
  FilaDelControl,
  FlechaDeSeguir,
  MosaicoDelControl,
  Nota,
  PastillaDelAppcc,
  TarjetaDeFilas,
  type TipoDeControl,
} from '@estook/appcc';
import { cantidad, conUnidad, enGrados } from '@estook/dominio';
import { IconoAtencion, IconoAtras, IconoBuscar, IconoDescargar, IconoInfo } from '@estook/iconos';
import { Aviso, Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import { usarBajar } from '../../ganchos/usarBajar.ts';
import type { ElLoteEntero, UnLote } from './contrato.ts';
import { diaCorto, entreDias } from './losDias.ts';
import { EmpezarLaRetirada, LaRetiradaEntera } from './Retirada.tsx';

/** De un lote al plato (0236, lámina 9): de dónde vino, qué se hizo con él y en qué platos salió. */
export function BuscarUnLote({
  hoy,
  puedeRetirar,
}: {
  readonly hoy: string;
  readonly puedeRetirar: boolean;
}) {
  const [parametros, setParametros] = useSearchParams();
  const buscado = parametros.get('buscar') ?? '';
  const elegidos = parametros.get('lote');
  const [escrito, setEscrito] = useState(buscado);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(espera.current);
    },
    [],
  );
  const { bajar, bajando, bajado, error } = usarBajar();
  const [retirando, setRetirando] = useState<ElLoteEntero | null>(null);
  const [retirada, setRetirada] = useState<string | null>(null);

  const texto = buscado.trim();
  const busqueda = usarLectura<{ readonly lotes: readonly UnLote[] }>(
    'appcc_buscar_un_lote',
    { texto },
    texto.length >= 2 && elegidos === null,
    true,
  );
  const lote = usarLectura<ElLoteEntero>(
    'appcc_el_lote',
    { lotes: elegidos ?? '' },
    elegidos !== null,
  );

  const buscar = (que: string) => {
    setEscrito(que);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      setParametros({ buscar: que }, { replace: true });
    }, 250);
  };

  return (
    <div className="flex flex-col gap-[14px] lg:gap-e4">
      <button
        type="button"
        onClick={() => {
          setParametros(elegidos === null ? {} : { buscar: buscado });
        }}
        className="inline-flex min-h-toque items-center gap-[7px] self-start font-bold"
      >
        <IconoAtras size={19} /> {elegidos === null ? 'Historial' : 'Buscar otro'}
      </button>

      <div className="flex flex-wrap items-center gap-[12px]">
        <label className="relative min-w-0 flex-1 max-md:basis-full lg:max-w-[23rem]">
          <IconoBuscar
            size={20}
            className="pointer-events-none absolute left-[16px] top-1/2 -translate-y-1/2 text-texto-suave"
          />
          <input
            type="search"
            aria-label="Buscar un lote"
            placeholder="Lote, producto o proveedor"
            autoFocus={elegidos === null && buscado === ''}
            value={escrito}
            onChange={(e) => {
              buscar(e.currentTarget.value);
            }}
            className="min-h-[52px] w-full rounded-redondo border border-borde-fuerte/60 bg-superficie pl-[46px] pr-[16px] text-cuerpo font-semibold"
          />
        </label>
        {elegidos !== null && lote.data !== undefined && (
          <span className="flex gap-[10px] max-md:w-full md:ml-auto [&>button]:max-md:flex-1">
            <BotonDelAppcc
              tono="blanco"
              icono={<IconoDescargar size={20} />}
              cargando={bajando !== null}
              onClick={() => {
                void bajar('appcc_hoja_en_pdf', { lotes: elegidos });
              }}
            >
              Hoja en PDF
            </BotonDelAppcc>
            {lote.data.retirada !== null ? (
              <BotonDelAppcc
                tono="rojo"
                icono={<IconoAtencion size={20} />}
                onClick={() => {
                  setRetirada(lote.data.retirada);
                }}
              >
                Seguir retirándolo
              </BotonDelAppcc>
            ) : (
              puedeRetirar && (
                <BotonDelAppcc
                  tono="rojo"
                  aria-label="Retirar este lote"
                  icono={<IconoAtencion size={20} />}
                  onClick={() => {
                    setRetirando(lote.data);
                  }}
                >
                  Retirar<span className="-ml-[4px] max-md:hidden">este lote</span>
                </BotonDelAppcc>
              )
            )}
          </span>
        )}
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      {bajado !== null && <Nota>Descargado: {bajado}</Nota>}

      {elegidos !== null ? (
        lote.isError ? (
          <Aviso tono="mal" titulo="No se ha podido leer ese lote">
            Prueba otra vez dentro de un momento.
          </Aviso>
        ) : lote.data === undefined ? (
          <Cargando que="el lote" lineas={5} />
        ) : (
          <ElLote lote={lote.data} hoy={hoy} />
        )
      ) : texto.length < 2 ? (
        <Nota>
          Vale el lote del albarán, el nombre del producto, el proveedor o el código de una etiqueta
          de Estook.
        </Nota>
      ) : busqueda.isError ? (
        <Aviso tono="mal" titulo="No se ha podido buscar">
          Prueba otra vez dentro de un momento.
        </Aviso>
      ) : busqueda.data === undefined ? (
        <Cargando que="los lotes" lineas={4} />
      ) : (
        <LosEncontrados
          lotes={busqueda.data.lotes}
          texto={texto}
          hoy={hoy}
          alElegir={(ids) => {
            setParametros({ buscar: buscado, lote: ids.join(',') });
          }}
        />
      )}

      {retirando !== null && (
        <EmpezarLaRetirada
          lote={retirando}
          alCerrar={() => {
            setRetirando(null);
          }}
          alEmpezar={(id) => {
            setRetirando(null);
            setRetirada(id);
          }}
        />
      )}
      {retirada !== null && (
        <LaRetiradaEntera
          id={retirada}
          hoy={hoy}
          alCerrar={() => {
            setRetirada(null);
          }}
        />
      )}
    </div>
  );
}

/** El mismo lote en dos albaranes es uno: el que lo retira habla del código, no del papel. */
function juntos(lotes: readonly UnLote[]) {
  const grupos = new Map<string, UnLote[]>();
  for (const l of lotes) {
    const clave = l.codigo === null ? l.id : `${l.productoId}·${l.codigo.toLocaleUpperCase('es')}`;
    const suyos = grupos.get(clave);
    if (suyos === undefined) grupos.set(clave, [l]);
    else suyos.push(l);
  }
  return [...grupos.values()];
}

function LosEncontrados({
  lotes,
  texto,
  hoy,
  alElegir,
}: {
  readonly lotes: readonly UnLote[];
  readonly texto: string;
  readonly hoy: string;
  readonly alElegir: (ids: readonly string[]) => void;
}) {
  if (lotes.length === 0) {
    return (
      <Nota>
        No hay ningún lote con «{texto}». Los lotes salen al registrar una compra con su caducidad o
        su número de lote.
      </Nota>
    );
  }
  return (
    <TarjetaDeFilas>
      {juntos(lotes).map((suyos) => {
        const [l] = suyos;
        if (l === undefined) return null;
        const queda = suyos.some((x) => x.queda === null)
          ? null
          : suyos.reduce((s, x) => s + (x.queda ?? 0), 0);
        return (
          <FilaDelControl
            key={l.id}
            tipo="lote"
            titulo={l.codigo === null ? l.producto : `${l.producto} · lote ${l.codigo}`}
            debajo={[l.proveedor, `llegó el ${diaCorto(l.recibidoEl, hoy)}`]
              .filter((t) => t !== null)
              .join(' · ')}
            aLaDerecha={
              <span className="flex shrink-0 items-center gap-[6px]">
                {queda !== null && (
                  <PastillaDelAppcc tono={queda > 0 ? 'teal' : 'nada'}>
                    {queda > 0 ? conUnidad(cantidad(queda), l.unidad) : 'Gastado'}
                  </PastillaDelAppcc>
                )}
                <FlechaDeSeguir />
              </span>
            }
            alPulsar={() => {
              alElegir(suyos.map((x) => x.id));
            }}
          />
        );
      })}
    </TarjetaDeFilas>
  );
}

function ElLote({ lote: l, hoy }: { readonly lote: ElLoteEntero; readonly hoy: string }) {
  const deUnidad = (cuanto: number) => conUnidad(cantidad(cuanto), l.unidad);
  const conServidos = l.platos.filter((p) => (p.servidos ?? 0) > 0).length;
  const nombres = [...new Set(l.hecho.map((h) => h.nombre))];
  const diasDeHacer = [...new Set(l.hecho.map((h) => h.dia))].sort();
  const pasos: readonly {
    readonly tipo: TipoDeControl;
    readonly titulo: string;
    readonly debajo: string;
    readonly pastilla: string | null;
  }[] = [
    {
      tipo: 'genero',
      titulo: l.proveedor ?? 'Sin proveedor',
      debajo: l.albaran === null ? 'Sin albarán' : `Albarán ${l.albaran}`,
      pastilla: 'Proveedor',
    },
    {
      tipo: 'frio',
      titulo: `Llegó el ${diaCorto(l.llegada.dia, hoy)}`,
      debajo:
        [l.llegada.hora, l.llegada.grados === null ? null : enGrados(l.llegada.grados)]
          .filter((t) => t !== null)
          .join(' · ') || 'Sin hora',
      pastilla: l.llegada.cantidad === null ? null : deUnidad(l.llegada.cantidad),
    },
    ...(nombres.length === 0
      ? []
      : [
          {
            tipo: 'calor' as const,
            titulo:
              nombres.length === 1 ? (nombres[0] ?? '') : `${String(nombres.length)} elaboraciones`,
            debajo:
              diasDeHacer.length === 1
                ? `El ${diaCorto(diasDeHacer[0] ?? hoy, hoy)}`
                : `${String(diasDeHacer.length)} días`,
            pastilla: `${String(l.hecho.length)} ${l.hecho.length === 1 ? 'etiqueta' : 'etiquetas'}`,
          },
        ]),
    {
      tipo: 'plato',
      titulo:
        l.sinVentas || conServidos === 0
          ? `${String(l.platos.length)} ${l.platos.length === 1 ? 'plato' : 'platos'}`
          : `${String(conServidos)} ${conServidos === 1 ? 'plato' : 'platos'}`,
      debajo:
        l.desde === null || l.hasta === null
          ? l.sinVentas
            ? 'Los que lo llevan en su receta'
            : 'Ninguno servido'
          : entreDias(l.desde, l.hasta, hoy),
      pastilla: l.servidos === null ? null : `${String(l.servidos)} servidos`,
    },
  ];
  const maximo = Math.max(1, ...l.platos.map((p) => p.servidos ?? 0));
  const porUsar = l.hecho.filter((h) => h.vale);

  return (
    <>
      <section className="rounded-[20px] border border-borde bg-superficie p-[16px] [box-shadow:var(--sombra-tarjeta)] lg:p-[22px]">
        <header className="mb-[18px] flex flex-wrap items-center gap-[12px]">
          <h2 className="text-[1.25rem] font-extrabold tracking-[-0.01em]">
            {l.codigo === null ? l.producto : `${l.producto} · lote ${l.codigo}`}
          </h2>
          {l.queda !== null && (
            <PastillaDelAppcc tono={l.queda > 0 ? 'teal' : 'nada'}>
              {l.queda <= 0
                ? 'No queda nada'
                : l.llegada.cantidad === null
                  ? `Quedan ${deUnidad(l.queda)}`
                  : `Quedan ${cantidadSola(l.queda)} de ${deUnidad(l.llegada.cantidad)}`}
            </PastillaDelAppcc>
          )}
        </header>
        {/* En el móvil, de arriba abajo; en lo ancho, unidos por su línea. */}
        <ol className="flex flex-col gap-[14px] md:flex-row md:gap-0">
          {pasos.map((p, i) => (
            <li
              key={p.tipo}
              className="relative flex items-center gap-[14px] md:flex-1 md:flex-col md:gap-[6px] md:text-center"
            >
              {i > 0 && (
                <span
                  aria-hidden
                  className="absolute bg-[linear-gradient(90deg,#14a0a2,#dd9010)] opacity-60 max-md:-top-[16px] max-md:left-[29px] max-md:h-[18px] max-md:w-[3px] md:left-[calc(-50%+31px)] md:right-[calc(50%+31px)] md:top-[29px] md:h-[4px]"
                />
              )}
              <MosaicoDelControl tipo={p.tipo} tamano={62} />
              <span className="min-w-0 flex-1 md:mt-[4px]">
                <b className="block text-[0.96875rem] font-bold leading-tight">{p.titulo}</b>
                <small className="mt-[2px] block text-[0.8125rem] text-texto-suave">
                  {p.debajo}
                </small>
              </span>
              {p.pastilla !== null && <PastillaDelAppcc tono="nada">{p.pastilla}</PastillaDelAppcc>}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-[14px] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start lg:gap-e4">
        <TarjetaDeFilas>
          <h3 className="px-[15px] py-[13px] text-[1.0625rem] font-extrabold">
            Platos que lo llevan
          </h3>
          {l.platos.length === 0 ? (
            <p className="px-[15px] py-[14px] text-secundario text-texto-suave">
              Ninguno: no está en ninguna receta ni se ha vendido.
            </p>
          ) : (
            l.platos.map((p) => (
              <div
                key={p.platoId ?? p.nombre}
                className="flex items-center gap-[16px] px-[15px] py-[12px]"
              >
                <span className="min-w-0 flex-1">
                  <b className="block text-[0.96875rem] font-semibold leading-tight">{p.nombre}</b>
                  {p.servidos !== null && (
                    <span className="mt-[7px] block h-[8px] overflow-hidden rounded-redondo bg-borde/70">
                      <span
                        className="block h-full rounded-redondo bg-[linear-gradient(90deg,#14a0a2,#3cc985)]"
                        style={{ width: `${String((p.servidos / maximo) * 100)}%` }}
                      />
                    </span>
                  )}
                </span>
                {p.servidos !== null ? (
                  <b className="shrink-0 text-[0.90625rem] font-bold tabular-nums">
                    {String(p.servidos)} {p.servidos === 1 ? 'servido' : 'servidos'}
                  </b>
                ) : (
                  p.agotado && <PastillaDelAppcc tono="nada">Agotado</PastillaDelAppcc>
                )}
              </div>
            ))
          )}
        </TarjetaDeFilas>

        <TarjetaDeFilas>
          <h3 className="px-[15px] py-[13px] text-[1.0625rem] font-extrabold">Lo que queda</h3>
          {l.queda !== null && l.queda > 0 && (
            <FilaDelControl tipo="frio" titulo={deUnidad(l.queda)} debajo="Sin preparar" />
          )}
          {porUsar.map((h) => (
            <FilaDelControl
              key={h.id}
              tipo="etiqueta"
              titulo={h.cantidad === null ? h.nombre : `${h.cantidad} de ${h.nombre}`}
              debajo={`Hecho el ${diaCorto(h.dia, hoy)} · etiqueta ${h.codigo}. Mira si queda`}
            />
          ))}
          {(l.queda ?? 0) <= 0 && porUsar.length === 0 && (
            <p className="px-[15px] py-[14px] text-secundario text-texto-suave">
              {l.queda === null ? 'No se sabe: míralo en la cámara.' : 'Nada, según el Almacén.'}
            </p>
          )}
          <p className="flex items-start gap-[9px] bg-info-suave px-[15px] py-[12px] text-[0.84375rem] font-semibold text-info">
            <IconoInfo size={18} className="mt-[1px] shrink-0" />
            {l.sinVentas
              ? 'Con Estook TPV se sabe, además, cuántos platos se sirvieron.'
              : 'Los platos se calculan gastando antes lo que antes caduca. Pueden variar.'}
          </p>
        </TarjetaDeFilas>
      </div>
    </>
  );
}

const cantidadSola = (n: number) =>
  n.toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: false });
