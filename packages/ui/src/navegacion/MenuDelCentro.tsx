import { useEffect, useRef, useState } from 'react';
import {
  IconoAjustes,
  IconoCambiar,
  IconoDesplegar,
  IconoPlegar,
  IconoRejilla,
  type Icono,
} from '@estook/iconos';
import { clases } from '../clases.ts';
import { Logo } from '../componentes/Marca.tsx';
import { MarcaDelRestaurante } from '../componentes/MarcaDelRestaurante.tsx';
import { Avatar } from '../componentes/Tarjeta.tsx';
import { Apartado, Bocadillo, BotonDelMenu, CajaDelMenu, Fila } from './piezasDelMenu.tsx';

/** Los que caben en el menú sin desplazar; con más, el resto está en «Ver los 20». */
const LOS_QUE_SE_VEN = 5;

export interface SitioDelCentro {
  readonly id: string;
  readonly nombre: string;
  readonly icono: Icono;
  readonly cuantos: number;
}

export interface RestauranteDelMenu {
  readonly id: string;
  readonly nombre: string;
  readonly color: string;
  /** Si necesita atención: un punto ámbar a la derecha. */
  readonly necesitaAtencion: boolean;
}

/**
 * El menú de la izquierda del Centro de control (0230): lo del grupo arriba y sus restaurantes debajo. La
 * misma caja y las mismas filas que el de un restaurante: al entrar en uno, nada cambia de sitio.
 */
export function MenuDelCentro({
  nombre,
  sitios,
  donde,
  alIr,
  restaurantes,
  alEntrar,
  alVerTodos,
  enAjustes,
  alIrAAjustes,
  abierto,
  alCambiarAbierto,
  persona,
  fotoDeLaPersona,
  alAbrirMiCuenta,
}: {
  /** «Centro de control», o «Tus restaurantes» para quien no lleva cifras. */
  readonly nombre: string;
  readonly sitios: readonly SitioDelCentro[];
  readonly donde: string | null;
  readonly alIr: (id: string) => void;
  /** En el orden en que se enseñan: primero, los que necesitan atención. */
  readonly restaurantes: readonly RestauranteDelMenu[];
  readonly alEntrar: (id: string) => void;
  readonly alVerTodos: () => void;
  readonly enAjustes: boolean;
  readonly alIrAAjustes: () => void;
  readonly abierto: boolean;
  readonly alCambiarAbierto: (abierto: boolean) => void;
  readonly persona: string;
  readonly fotoDeLaPersona: string | null;
  readonly alAbrirMiCuenta: () => void;
}) {
  const aLaVista = restaurantes.slice(0, LOS_QUE_SE_VEN);
  return (
    <CajaDelMenu abierto={abierto}>
      <div
        className={clases(
          'flex h-16 shrink-0 items-center',
          abierto ? 'justify-between px-e4' : 'justify-center',
        )}
      >
        {abierto ? (
          <>
            <button
              type="button"
              onClick={() => {
                alIr(sitios[0]?.id ?? '');
              }}
              aria-label={`Ir a ${nombre}`}
              className="rounded-chico"
            >
              <Logo alto={24} enOscuro />
            </button>
            <BotonDelMenu
              etiqueta="Plegar el menú"
              alPulsar={() => {
                alCambiarAbierto(false);
              }}
            >
              <IconoPlegar size={18} />
            </BotonDelMenu>
          </>
        ) : (
          <BotonDelMenu
            etiqueta="Desplegar el menú"
            alPulsar={() => {
              alCambiarAbierto(true);
            }}
          >
            <IconoDesplegar size={20} />
          </BotonDelMenu>
        )}
      </div>

      {abierto && <ElSelector nombre={nombre} restaurantes={restaurantes} alEntrar={alEntrar} />}

      <nav
        aria-label={nombre}
        className={clases(
          'flex min-h-0 flex-1 flex-col gap-[4px] py-e2',
          abierto
            ? 'overflow-y-auto overflow-x-hidden px-e3 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.12)_transparent]'
            : 'items-center overflow-visible px-e2',
        )}
      >
        {sitios.map((sitio) => (
          <Fila
            key={sitio.id}
            abierto={abierto}
            etiqueta={sitio.nombre}
            activa={sitio.id === donde}
            icono={<sitio.icono size={18} />}
            acento={sitio.id === donde ? 'var(--color-naranja)' : 'var(--color-texto-suave)'}
            cuantos={sitio.cuantos}
            alPulsar={() => {
              alIr(sitio.id);
            }}
          />
        ))}

        {abierto && aLaVista.length > 0 && <Apartado>Restaurantes</Apartado>}
        {aLaVista.map((r) =>
          abierto ? (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                alEntrar(r.id);
              }}
              aria-label={`Entrar en ${r.nombre}${r.necesitaAtencion ? '. Necesita atención' : ''}`}
              className="flex min-h-[42px] w-full items-center gap-e3 rounded-grande px-e2 text-left text-texto-suave transition-colors duration-[--rapido] hover:bg-white/[0.04] hover:text-texto"
            >
              <MarcaDelRestaurante nombre={r.nombre} color={r.color} tamano={32} />
              <span className="min-w-0 flex-1 truncate text-secundario font-medium">
                {r.nombre}
              </span>
              {r.necesitaAtencion && (
                <span
                  aria-hidden
                  className="mr-[5px] size-2 shrink-0 rounded-redondo bg-[#f0a53a]"
                />
              )}
            </button>
          ) : (
            <div key={r.id} className="group relative">
              <button
                type="button"
                onClick={() => {
                  alEntrar(r.id);
                }}
                aria-label={`Entrar en ${r.nombre}`}
                className="grid size-12 place-items-center rounded-grande hover:bg-white/[0.05]"
              >
                <MarcaDelRestaurante nombre={r.nombre} color={r.color} tamano={32} />
              </button>
              <Bocadillo>{r.nombre}</Bocadillo>
            </div>
          ),
        )}
        {abierto && restaurantes.length > LOS_QUE_SE_VEN && (
          <button
            type="button"
            onClick={alVerTodos}
            className="flex min-h-toque items-center rounded-grande px-e2 text-left text-secundario font-semibold text-[#ffb066] hover:bg-white/[0.04]"
          >
            Ver los {restaurantes.length}
          </button>
        )}
      </nav>

      <div
        className={clases(
          'flex shrink-0 flex-col gap-[2px] border-t border-white/[0.06] py-e3',
          abierto ? 'px-e3' : 'items-center px-e2',
        )}
      >
        <Fila
          abierto={abierto}
          etiqueta="Ajustes"
          activa={enAjustes}
          icono={<IconoAjustes size={18} />}
          acento="var(--color-texto-suave)"
          alPulsar={alIrAAjustes}
        />
        <button
          type="button"
          onClick={alAbrirMiCuenta}
          aria-label={`Tu cuenta · ${persona}`}
          title={abierto ? undefined : persona}
          className={clases(
            'mt-e1 flex min-h-toque items-center gap-e3 rounded-grande text-left hover:bg-white/[0.06]',
            abierto ? 'w-full px-e2 py-e1' : 'size-12 justify-center',
          )}
        >
          <Avatar nombre={persona} tamano={32} foto={fotoDeLaPersona} />
          {abierto && (
            <span className="min-w-0 flex-1 truncate text-secundario font-medium text-texto">
              {persona}
            </span>
          )}
        </button>
      </div>
    </CajaDelMenu>
  );
}

/** Dónde estás y a dónde puedes ir: en el sitio en que, dentro de un restaurante, está su nombre. */
function ElSelector({
  nombre,
  restaurantes,
  alEntrar,
}: {
  readonly nombre: string;
  readonly restaurantes: readonly RestauranteDelMenu[];
  readonly alEntrar: (id: string) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (evento: MouseEvent) => {
      if (!caja.current?.contains(evento.target as Node)) setAbierta(false);
    };
    const escapar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAbierta(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', escapar);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', escapar);
    };
  }, [abierta]);

  return (
    <div ref={caja} className="relative mx-e3 mb-e2 shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierta}
        aria-label={`${nombre}. Ir a un restaurante`}
        onClick={() => {
          setAbierta((antes) => !antes);
        }}
        className="flex w-full items-center gap-e3 rounded-grande border border-white/[0.07] bg-white/[0.04] px-e3 py-e2 text-left hover:bg-white/[0.07]"
      >
        <IconoDelCentro />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-secundario font-semibold text-texto">{nombre}</span>
          <span className="block truncate text-etiqueta text-texto-tenue">
            {restaurantes.length === 0
              ? 'Sin restaurantes'
              : restaurantes.length === 1
                ? '1 restaurante'
                : `${String(restaurantes.length)} restaurantes`}
          </span>
        </span>
        <span className="shrink-0 text-texto-tenue">
          <IconoCambiar size={16} />
        </span>
      </button>
      {abierta && restaurantes.length > 0 && (
        <div
          role="menu"
          aria-label="Ir a un restaurante"
          className="absolute inset-x-0 top-full z-50 mt-e1 max-h-96 overflow-y-auto rounded-grande border border-white/[0.08] bg-[#1a1e22] p-e1 shadow-s3 anima-aparece"
        >
          {restaurantes.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setAbierta(false);
                alEntrar(r.id);
              }}
              className="flex min-h-toque w-full items-center gap-e3 rounded-medio px-e2 text-left text-secundario text-texto-suave hover:bg-white/[0.05] hover:text-texto"
            >
              <MarcaDelRestaurante nombre={r.nombre} color={r.color} tamano={28} />
              <span className="min-w-0 flex-1 truncate">{r.nombre}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** El cuadrado naranja del Centro: el mismo en el menú, en la barra del móvil y en la hoja. */
export function IconoDelCentro({ tamano = 34 }: { readonly tamano?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-medio bg-naranja text-sobre-naranja"
      style={{ width: tamano, height: tamano }}
    >
      <IconoRejilla size={Math.trunc(tamano * 0.52)} />
    </span>
  );
}
