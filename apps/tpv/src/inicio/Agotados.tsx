import { useMemo, useState, type CSSProperties } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { comoSeVeElNombre, type ColorDeLaBotonera, type IconoDeLaSeccion } from '@estook/dominio';
import {
  Cargando,
  EL_ICONO,
  ErrorEnCristiano,
  elAcentoDelColor,
  filtrarPorParecido,
  laBaldosa,
} from '@estook/ui';
import { IconoAgotado, IconoBuscar, IconoCerrar } from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FalloDeLaSala, usarLaCarta } from '../ganchos/usarLaSala.ts';
import { LaBarraDeArriba } from './LaBarraDeArriba.tsx';

/**
 * **Agotados** (Anexo 3.1 y 11.5): marcar lo que se ha acabado, hasta el final de la
 * jornada, y desmarcarlo. Es lo mismo que en Estook (M10 · 1): el plato se apaga en la
 * sala al momento y vuelve solo al día siguiente.
 *
 * **Rehecha el 6-dic** (Richi: «mira qué mal se ve… pon símbolos y colores al título de su
 * categoría para ubicarlos más rápido»): cada sección con su icono y su color, los de la
 * botonera; los platos en baldosas cortas con su foto, no en tiras de lado a lado; un buscador; y
 * arriba, lo agotado hoy, que se devuelve de un toque.
 */

interface PlatoParaAgotar {
  readonly id: string;
  readonly nombre: string;
  readonly seccion: string | null;
  readonly agotado: { readonly hasta: string | null } | null;
}

interface ComoSeVeLaSeccion {
  readonly icono: IconoDeLaSeccion;
  readonly color: ColorDeLaBotonera | null;
}

export function Agotados() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const carta = usarLaCarta();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [buscando, setBuscando] = useState('');
  const platos = useQuery({
    queryKey: ['sala', 'los_agotados'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<{ platos: readonly PlatoParaAgotar[] }>(
        'los_agotados',
      );
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos.platos;
    },
  });

  async function cambiar(plato: PlatoParaAgotar) {
    setOcupado(plato.id);
    setError(null);
    const respuesta =
      plato.agotado === null
        ? await cliente.ejecutar('marcar_agotado', { plato_id: plato.id, hasta: 'jornada' })
        : await cliente.ejecutar('quitar_agotado', { plato_id: plato.id });
    setOcupado(null);
    if (!respuesta.ok) setError(respuesta.error);
    await cache.invalidateQueries({ queryKey: ['sala'] });
    await cache.invalidateQueries({ queryKey: ['carta_de_la_sala'] });
  }

  // Cómo se ve cada sección y la foto de cada plato, de la botonera; si no está, lo que propone su
  // nombre (el mismo icono que en la sala).
  const { comoSeVe, laFoto } = useMemo(() => {
    const secciones = new Map<string, ComoSeVeLaSeccion>();
    const fotos = new Map<string, string>();
    for (const p of carta.data?.paginas ?? []) {
      if (!secciones.has(p.nombre)) {
        secciones.set(p.nombre, {
          icono: p.icono ?? comoSeVeElNombre(p.nombre).icono,
          color: p.color,
        });
      }
      for (const plato of p.platos) {
        if (plato.miniatura !== null) fotos.set(plato.id, plato.miniatura);
      }
    }
    return {
      comoSeVe: (nombre: string): ComoSeVeLaSeccion =>
        secciones.get(nombre) ?? comoSeVeElNombre(nombre),
      laFoto: (id: string) => fotos.get(id) ?? null,
    };
  }, [carta.data]);

  const todos = platos.data ?? [];
  const texto = buscando.trim();
  const vistos = texto === '' ? todos : filtrarPorParecido(todos, texto, (p) => p.nombre);
  const agotados = todos.filter((p) => p.agotado !== null);
  const secciones = new Map<string, PlatoParaAgotar[]>();
  for (const plato of vistos) {
    const clave = plato.seccion ?? 'Sin sección';
    secciones.set(clave, [...(secciones.get(clave) ?? []), plato]);
  }

  const baldosa = (plato: PlatoParaAgotar, color: ColorDeLaBotonera | null) => (
    <Baldosa
      key={plato.id}
      plato={plato}
      foto={laFoto(plato.id)}
      color={color}
      ocupado={ocupado}
      alTocar={() => void cambiar(plato)}
    />
  );

  return (
    <div className="flex min-h-pantalla flex-col bg-fondo text-texto">
      <LaBarraDeArriba titulo="Agotados" />
      <main className="mx-auto flex w-full max-w-[76rem] flex-col gap-e5 p-e4 md:px-e6 md:py-e5">
        <div className="flex flex-wrap items-center justify-between gap-e3">
          <p className="min-w-0 flex-1 basis-[18rem] letra-[14px] font-semibold text-texto-suave">
            Toca lo que se acaba: deja de salir en la sala hasta que acabe la jornada. Otro toque, y
            vuelve.
          </p>
          <label className="relieve flex h-11 w-full items-center gap-2 rounded-[14px] px-3 sm:w-[18rem]">
            <IconoBuscar size={19} aria-hidden className="shrink-0 text-texto-suave" />
            <input
              type="search"
              aria-label="Buscar un plato"
              placeholder="Buscar un plato"
              autoComplete="off"
              value={buscando}
              onChange={(e) => {
                setBuscando(e.target.value);
              }}
              className="min-w-0 flex-1 bg-transparent letra-[15px] outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {buscando !== '' && (
              <button
                type="button"
                aria-label="Borrar lo buscado"
                onClick={() => {
                  setBuscando('');
                }}
                className="grid size-7 shrink-0 place-items-center rounded-lg text-texto-suave"
              >
                <IconoCerrar size={16} />
              </button>
            )}
          </label>
        </div>
        {error !== null && <ErrorEnCristiano error={error} />}
        {platos.isLoading ? (
          <Cargando que="la carta" />
        ) : platos.error instanceof FalloDeLaSala ? (
          <ErrorEnCristiano error={platos.error.error} />
        ) : (
          <>
            {/* Lo agotado hoy, junto: lo primero que se mira, y se devuelve de un toque. */}
            {agotados.length > 0 && texto === '' && (
              <section
                aria-label="Agotados hoy"
                className="vidrio flex flex-col gap-e3 rounded-[22px] p-e4"
              >
                <h2 className="flex items-center gap-e2 letra-[16px] font-extrabold text-mal">
                  <IconoAgotado size={19} aria-hidden />
                  Agotados hoy · {agotados.length}
                  <span className="letra-[13px] font-semibold text-texto-tenue">
                    toca uno si vuelve a haber
                  </span>
                </h2>
                <div className={REJILLA}>
                  {agotados.map((p) => baldosa(p, comoSeVe(p.seccion ?? '').color))}
                </div>
              </section>
            )}
            {texto !== '' && vistos.length === 0 && (
              <p className="py-e5 text-center text-texto-suave">Nada se parece a «{texto}».</p>
            )}
            {[...secciones].map(([seccion, deLaSeccion]) => {
              const como = comoSeVe(seccion);
              const ElIcono = EL_ICONO[como.icono];
              const cuantosAgotados = deLaSeccion.filter((p) => p.agotado !== null).length;
              return (
                <section key={seccion} aria-label={seccion} className="flex flex-col gap-e3">
                  <h2 className="flex items-center gap-[10px] letra-[17px] font-extrabold">
                    <span
                      aria-hidden
                      className={`grid size-9 shrink-0 place-items-center rounded-[11px] ${laBaldosa(como.color)}`}
                    >
                      <ElIcono size={19} strokeWidth={2.2} />
                    </span>
                    {seccion}
                    <span className="letra-[13px] font-bold text-texto-tenue">
                      {deLaSeccion.length}
                    </span>
                    {cuantosAgotados > 0 && (
                      <span className="rounded-redondo bg-mal-suave px-[9px] py-[1px] letra-[12px] font-bold text-mal">
                        {cuantosAgotados} {cuantosAgotados === 1 ? 'agotado' : 'agotados'}
                      </span>
                    )}
                  </h2>
                  <div className={REJILLA}>{deLaSeccion.map((p) => baldosa(p, como.color))}</div>
                </section>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}

/** Baldosas cortas: dos en el móvil, las que quepan en la caja. */
const REJILLA =
  'grid grid-cols-[repeat(auto-fill,minmax(min(100%,10.5rem),1fr))] gap-2 md:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] md:gap-[10px]';

/** Un plato: su foto (o su inicial, del color de su sección) y su nombre; agotado, en rojo. */
function Baldosa({
  plato,
  foto,
  color,
  ocupado,
  alTocar,
}: {
  readonly plato: PlatoParaAgotar;
  readonly foto: string | null;
  readonly color: ColorDeLaBotonera | null;
  readonly ocupado: string | null;
  readonly alTocar: () => void;
}) {
  const agotado = plato.agotado !== null;
  return (
    <button
      type="button"
      aria-pressed={agotado}
      aria-label={`${plato.nombre}${agotado ? ', agotado' : ''}`}
      disabled={ocupado !== null}
      onClick={alTocar}
      style={{ '--sc': elAcentoDelColor(color) } as CSSProperties}
      className={[
        'flex min-h-[58px] items-center gap-[10px] rounded-[16px] p-[6px] pr-3 text-left transition-transform active:scale-[0.98] disabled:cursor-wait',
        agotado ? 'border-2 border-mal bg-mal-suave text-mal' : 'relieve',
        ocupado === plato.id ? 'opacity-60' : '',
      ].join(' ')}
    >
      {foto !== null ? (
        <img
          src={foto}
          alt=""
          className={[
            'size-[44px] shrink-0 rounded-[11px] object-cover',
            agotado ? 'opacity-50 grayscale' : '',
          ].join(' ')}
        />
      ) : (
        <span
          aria-hidden
          className={`grid size-[44px] shrink-0 place-items-center rounded-[11px] letra-[17px] font-extrabold ${laBaldosa(color)}`}
        >
          {plato.nombre.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={[
            'line-clamp-2 [overflow-wrap:break-word] letra-[14px] font-bold leading-tight',
            agotado ? 'line-through decoration-2' : '',
          ].join(' ')}
        >
          {plato.nombre}
        </span>
        {agotado && (
          <span className="mt-[2px] flex items-center gap-1 letra-[12px] font-bold">
            <IconoAgotado size={13} aria-hidden />
            Agotado hoy
          </span>
        )}
      </span>
    </button>
  );
}
