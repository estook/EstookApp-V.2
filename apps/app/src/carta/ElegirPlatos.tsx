import { useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoBuscar, IconoHecho } from '@estook/iconos';
import { ErrorEnCristiano, LogoDePlataforma, clases, comoEuros, SenalDeOnline } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LaCartaEnUber } from './laCartaEnUber.ts';
import type { MiTiendaOnline } from './laTiendaOnline.ts';
import { CabeceraDeDentro } from './piezasDeCartaOnline.tsx';

/**
 * **Carta online › Elegir platos** (0262, apartado 4; 0265): toda la carta en una lista y, al lado de cada
 * plato, **dónde se vende**: Pedidos online y Uber Eats, con su precio en cada sitio (en naranja, el puesto a
 * mano). «Todos» marca la sección entera de una vez. Se guarda solo, al tocar.
 *
 * Es el único sitio donde se elige: las pestañas de cada canal enseñan solo lo que se vende ahí.
 */
type Canal = 'online' | 'uber';

interface EnUnCanal {
  readonly va: boolean;
  readonly precio: number | null;
  readonly aMano: boolean;
  /** Por qué no se puede marcar: lo que se vende al peso no sale de la cocina con un precio. */
  readonly noPuede: string | null;
}
interface Fila {
  readonly id: string;
  readonly nombre: string;
  readonly miniatura: string | null;
  readonly nuevo: boolean;
  readonly precioSala: number | null;
  readonly en: Readonly<Partial<Record<Canal, EnUnCanal>>>;
}
interface Grupo {
  readonly id: string;
  readonly nombre: string;
  readonly filas: readonly Fila[];
}

const EL_CANAL = {
  online: { nombre: 'Pedidos online', corto: 'Online', color: '#ff9a3d' },
  uber: { nombre: 'Uber Eats', corto: 'Uber Eats', color: '#2fd27f' },
} as const;

/** La carta con lo que se vende en cada sitio, junta: de una lectura los nombres, de cada una sus marcas. */
function juntar(tienda: MiTiendaOnline | null, uber: LaCartaEnUber | null): readonly Grupo[] {
  const enUber = new Map(uber?.secciones.flatMap((s) => s.platos.map((p) => [p.id, p] as const)));
  const deUber = (id: string): Pick<Fila['en'], 'uber'> => {
    const p = enUber.get(id);
    if (p === undefined) return {};
    return { uber: { va: p.va, precio: p.precio, aMano: p.aMano, noPuede: null } };
  };
  if (tienda !== null) {
    return tienda.secciones.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      filas: s.platos.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        miniatura: p.miniatura,
        nuevo: p.nuevo,
        precioSala: p.precioSala,
        en: {
          online: {
            va: p.va,
            precio: p.precio,
            aMano: p.aMano,
            noPuede: p.como === 'al_peso' ? 'Se vende al peso' : null,
          },
          ...deUber(p.id),
        },
      })),
    }));
  }
  return (uber?.secciones ?? []).map((s) => ({
    id: s.id,
    nombre: s.nombre,
    filas: s.platos.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      miniatura: p.miniatura,
      nuevo: false,
      precioSala: p.precioSala,
      en: deUber(p.id),
    })),
  }));
}

const sinTildes = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function ElegirPlatos({
  tienda,
  uber,
  volverA,
  alVolver,
}: {
  /** Nula: el local no ha empezado su tienda, o no la tiene. */
  readonly tienda: MiTiendaOnline | null;
  /** Nula: Uber sin conectar, o sin empezar. */
  readonly uber: LaCartaEnUber | null;
  readonly volverA: string;
  readonly alVolver: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [busca, setBusca] = useState('');
  const [seccion, setSeccion] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** Lo que se acaba de tocar, hasta que se vuelve a leer: la marca cambia al momento. */
  const [tocado, setTocado] = useState<ReadonlyMap<string, boolean>>(new Map());

  const canales: readonly Canal[] = [
    ...(tienda === null ? [] : (['online'] as const)),
    ...(uber === null ? [] : (['uber'] as const)),
  ];
  const puede = tienda?.puedeEditar ?? true;
  const grupos = useMemo(() => juntar(tienda, uber), [tienda, uber]);
  const va = (canal: Canal, f: Fila) => tocado.get(`${canal} ${f.id}`) ?? f.en[canal]?.va ?? false;

  async function marcar(canal: Canal, filas: readonly Fila[], nuevo: boolean) {
    const cuales = filas
      .filter((f) => f.en[canal] !== undefined && f.en[canal].noPuede === null)
      .filter((f) => va(canal, f) !== nuevo);
    if (cuales.length === 0) return;
    const claves = cuales.map((f) => `${canal} ${f.id}`);
    setError(null);
    setTocado((antes) => new Map([...antes, ...claves.map((c) => [c, nuevo] as const)]));
    const respuesta = await cliente.ejecutar(
      canal === 'online' ? 'poner_platos_online' : 'poner_platos_en_uber',
      { platos: cuales.map((f) => f.id), va: nuevo },
    );
    if (!respuesta.ok) setError(respuesta.error);
    await cache.invalidateQueries({
      queryKey: [canal === 'online' ? 'mi_tienda_online' : 'la_carta_en_uber'],
    });
    // Leído ya lo de la base, lo tocado sobra; también si no se ha podido guardar.
    setTocado((antes) => new Map([...antes].filter(([c]) => !claves.includes(c))));
  }

  const buscado = sinTildes(busca.trim());
  const aLaVista = grupos
    .filter((g) => seccion === null || g.id === seccion)
    .map((g) => ({
      ...g,
      filas: g.filas.filter((f) => buscado === '' || sinTildes(f.nombre).includes(buscado)),
    }))
    .filter((g) => g.filas.length > 0);
  const todas = grupos.flatMap((g) => g.filas);
  const columnas =
    canales.length > 1
      ? 'grid-cols-[minmax(0,1fr)_52px_52px] sm:grid-cols-[minmax(0,1fr)_76px_136px_136px]'
      : 'grid-cols-[minmax(0,1fr)_64px] sm:grid-cols-[minmax(0,1fr)_76px_150px]';

  return (
    <div className="flex flex-col gap-e3">
      <CabeceraDeDentro
        titulo="Elegir platos"
        nota="Marca dónde se vende cada uno"
        volverA={volverA}
        alVolver={alVolver}
      >
        <label className="flex h-11 w-full items-center gap-e2 rounded-[14px] border border-borde bg-superficie px-e3 sm:w-[250px]">
          <IconoBuscar size={18} aria-hidden className="shrink-0 text-texto-tenue" />
          <input
            type="search"
            aria-label="Buscar un plato"
            placeholder="Buscar un plato"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
            }}
            className="w-full min-w-0 bg-transparent text-[16px] outline-none sm:text-[14px]"
          />
        </label>
      </CabeceraDeDentro>

      {grupos.length > 1 && (
        <div
          role="group"
          aria-label="Secciones de tu carta"
          className="flex gap-e2 overflow-x-auto [scrollbar-width:none]"
        >
          {[{ id: null, nombre: 'Todos' }, ...grupos].map((g) => (
            <button
              key={g.id ?? 'todos'}
              type="button"
              aria-pressed={seccion === g.id}
              onClick={() => {
                setSeccion(g.id);
              }}
              className={clases(
                'min-h-[40px] shrink-0 whitespace-nowrap rounded-redondo border border-borde px-[14px] text-[13px] font-semibold',
                seccion === g.id ? 'bg-texto text-superficie' : 'bg-superficie',
              )}
            >
              {g.nombre}
            </button>
          ))}
        </div>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}

      <section
        aria-label="Tu carta, y dónde se vende"
        className="rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]"
      >
        <div
          className={clases(
            // Debajo de la barra de arriba, que también se queda fija.
            'sticky top-[calc(var(--alto-barra-movil)+env(safe-area-inset-top))] z-[5] grid lg:top-[var(--alto-barra-escritorio)] min-h-[60px] items-center gap-x-1 rounded-t-mayor border-b border-borde bg-superficie px-e3 text-[12px] font-semibold text-texto-tenue sm:gap-x-e3 sm:px-e4',
            columnas,
          )}
        >
          <span>Plato</span>
          <span className="hidden text-right sm:block">En sala</span>
          {canales.map((c) => (
            <span
              key={c}
              className="flex flex-col items-center gap-[2px] leading-tight text-texto sm:flex-row sm:gap-e2 sm:pl-e3"
            >
              {c === 'online' ? (
                <SenalDeOnline tam={30} />
              ) : (
                <LogoDePlataforma id="uber_eats" tam={30} />
              )}
              <span>
                <b className="sr-only text-[13px] font-bold sm:not-sr-only sm:block">
                  {EL_CANAL[c].corto}
                </b>
                <small className="whitespace-nowrap text-[11.5px] font-medium text-texto-tenue">
                  {todas.filter((f) => va(c, f)).length} de {todas.length}
                </small>
              </span>
            </span>
          ))}
        </div>
        {aLaVista.map((g) => (
          <div key={g.id} role="group" aria-label={g.nombre}>
            <div
              className={clases(
                'grid min-h-[44px] items-center gap-x-1 border-t border-borde bg-fondo px-e3 text-[14px] font-bold first:border-t-0 sm:gap-x-e3 sm:px-e4',
                columnas,
              )}
            >
              <span className="min-w-0 truncate">{g.nombre}</span>
              <span className="hidden sm:block" />
              {canales.map((c) => {
                const suyas = g.filas.filter((f) => f.en[c]?.noPuede === null);
                const cuantas = suyas.filter((f) => va(c, f)).length;
                const estado =
                  cuantas === 0 ? false : cuantas === suyas.length ? true : ('mixed' as const);
                return (
                  <Marca
                    key={c}
                    etiqueta={`${g.nombre}, todos en ${EL_CANAL[c].nombre}`}
                    estado={estado}
                    color={EL_CANAL[c].color}
                    disabled={!puede || suyas.length === 0}
                    pequena
                    alTocar={() => void marcar(c, suyas, estado !== true)}
                  >
                    <span className="text-[12.5px] text-texto-suave">Todos</span>
                  </Marca>
                );
              })}
            </div>
            {g.filas.map((f) => (
              <div
                key={f.id}
                className={clases(
                  'grid min-h-[56px] items-center gap-x-1 border-t border-borde px-e3 text-[14px] sm:gap-x-e3 sm:px-e4',
                  columnas,
                )}
              >
                <div className="flex min-w-0 items-center gap-e3 py-[6px]">
                  {f.miniatura !== null && (
                    <img
                      src={f.miniatura}
                      alt=""
                      loading="lazy"
                      className="hidden size-10 shrink-0 rounded-[11px] object-cover sm:block"
                    />
                  )}
                  <div className="min-w-0">
                    <b className="line-clamp-2 font-semibold leading-tight">
                      {f.nombre}
                      {f.nuevo && (
                        <span className="ml-[6px] inline-block rounded-redondo bg-naranja-suave px-[8px] py-[2px] align-middle text-[11px] font-bold leading-none text-naranja">
                          Nuevo
                        </span>
                      )}
                    </b>
                    <small className="text-[12px] text-texto-tenue sm:hidden">
                      {f.precioSala === null ? 'Sin precio' : `${comoEuros(f.precioSala)} en sala`}
                    </small>
                  </div>
                </div>
                <span className="hidden text-right tabular-nums text-texto-suave sm:block">
                  {comoEuros(f.precioSala)}
                </span>
                {canales.map((c) => {
                  const suyo = f.en[c];
                  const puesto = va(c, f);
                  if (suyo === undefined) return <span key={c} />;
                  if (suyo.noPuede !== null) {
                    return (
                      <span
                        key={c}
                        className="text-center text-[11.5px] leading-tight text-texto-tenue sm:pl-e3 sm:text-left"
                      >
                        {suyo.noPuede}
                      </span>
                    );
                  }
                  return (
                    <Marca
                      key={c}
                      etiqueta={`${f.nombre} en ${EL_CANAL[c].nombre}`}
                      estado={puesto}
                      color={EL_CANAL[c].color}
                      disabled={!puede}
                      alTocar={() => void marcar(c, [f], !puesto)}
                    >
                      <span
                        className={clases(
                          'whitespace-nowrap font-semibold tabular-nums',
                          suyo.aMano && 'text-naranja',
                        )}
                      >
                        {puesto && (suyo.precio === null ? 'Sin precio' : comoEuros(suyo.precio))}
                      </span>
                    </Marca>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
        {aLaVista.length === 0 && (
          <p className="px-e4 py-e4 text-texto-suave">
            {todas.length === 0
              ? 'Tu carta no tiene platos todavía: los que crees en Comida y Bebidas salen aquí.'
              : 'Ningún plato con ese nombre'}
          </p>
        )}
      </section>
      <p className="px-e1 text-[12.5px] text-texto-tenue">
        Se guarda solo. El precio de cada sitio se cambia en su pestaña.
        {uber !== null && ' Lo que cambies en Uber Eats sale al subir la carta.'}
      </p>
    </div>
  );
}

/** Una casilla grande: se toca toda la celda. Con unos sí y otros no, a medias. */
function Marca({
  etiqueta,
  estado,
  color,
  disabled,
  pequena = false,
  alTocar,
  children,
}: {
  readonly etiqueta: string;
  readonly estado: boolean | 'mixed';
  readonly color: string;
  readonly disabled: boolean;
  readonly pequena?: boolean;
  readonly alTocar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={estado}
      aria-label={etiqueta}
      disabled={disabled}
      onClick={alTocar}
      className="flex min-h-[48px] w-full items-center justify-center gap-[9px] disabled:opacity-55 sm:justify-start sm:pl-e3"
    >
      <i
        aria-hidden
        className={clases(
          'grid shrink-0 place-items-center border-2 text-[#111c1f]',
          pequena ? 'size-[26px] rounded-[8px]' : 'size-[30px] rounded-[9px]',
          estado === true ? 'border-transparent' : 'border-borde-fuerte bg-superficie',
        )}
        style={estado === true ? { background: color } : undefined}
      >
        {estado === true && <IconoHecho size={18} strokeWidth={3} />}
        {estado === 'mixed' && <span className="h-[3px] w-3 rounded-full bg-texto-suave" />}
      </i>
      <span aria-hidden className="hidden min-w-0 sm:block">
        {children}
      </span>
    </button>
  );
}
