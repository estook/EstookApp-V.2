import { useSyncExternalStore, type ReactNode } from 'react';
import { IconoAjustes, IconoCandado, IconoCuenta, IconoReloj } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { escucharLaDireccion, irA, irAlPlano, laDireccion } from '../navegar.ts';
import { ElSimboloDeLaMarca } from '../iconos.tsx';
import { BotonDeLaCaja } from '../caja/BotonDeLaCaja.tsx';
import { BotonDelCajon } from '../caja/BotonDelCajon.tsx';
import { BotonDeLaCampana } from '../avisos/LosAvisos.tsx';
import { elAvisoDelNumero, usarLosSitios, type UnSitio } from '../ganchos/usarLosSitios.ts';
import { abrirTu, LaHojaDeTu } from './LaBarraDeAbajo.tsx';
import { Avatar } from './Avatar.tsx';
import { usarLaBarraQueCabe } from '../ganchos/usarLaBarraQueCabe.ts';
import { LasFranjasDelAparato } from './LasFranjasDelAparato.tsx';

/**
 * **Arriba, siempre** (el rediseño del TPV de cristal, decisión 0162; maqueta aprobada el 4-dic):
 * una barra de cristal que flota sobre la luz del local.
 *
 *   · a la izquierda, **el símbolo original de Estook, sin fondo** (negro en claro, blanco en
 *     oscuro), con el local y el aparato: devuelven a la sala desde cualquier sitio
 *   · **los cinco sitios** (`ganchos/usarLosSitios.ts`), con lo elegido en naranja y el rayo de Rápida en amarillo
 *   · a la derecha, **«Caja abierta», el cajón (0179) y «Fichar»** solo en la caja (0115, 0144); **la campana**, **el
 *     engranaje**, quién está y **el candado**, en todos
 *
 * **En todos los aparatos**, también en la caja, los sitios van **a la misma distancia del símbolo
 * que de los botones de la derecha** (Richi, 4-dic: «que haya armonía y sea simétrico»; y otra vez
 * al ver la caja: «igual de distancia del logo de la izquierda que de la derecha»), no al centro de
 * la pantalla. En la tablet de pie no caben en una fila y bajan a la suya.
 *
 * **En el móvil**, arriba solo el símbolo, el título, la campana, **Tickets** (Richi, 6-dic) y quién
 * está (que abre «Tú»); los sitios del servicio van abajo, donde llega el pulgar (`LaBarraDeAbajo`).
 *
 * **Con cualquier letra, en una fila** (la entrega 4, 0162): la barra mide si cabe y, si no, quita
 * por orden lo que ya se ve de otra forma —el nombre junto a las iniciales, el título junto al
 * símbolo, los dibujos de los sitios y la palabra «Fichar» junto a su reloj—, nunca un botón.
 */
export function LaBarraDeArriba({
  titulo,
  conBarraDeAbajo: _conBarraDeAbajo = false,
  sinTituloEnElMovil = false,
  children,
}: {
  readonly titulo?: string;
  /** Desde el rediseño (0162) el móvil lleva los sitios abajo en todas: se acepta y no cambia nada. */
  readonly conBarraDeAbajo?: boolean;
  /** En Para llevar, el sitio del título es de «+ Pedido» (0253): dónde se está lo dice la barra de abajo. */
  readonly sinTituloEnElMovil?: boolean;
  readonly children?: ReactNode;
}) {
  const { yo, aparato, bloquear } = usarSesion();
  const direccion = useSyncExternalStore(escucharLaDireccion, laDireccion);
  const enLaCaja = aparato.funcion === 'caja';
  const tomaNota = puedeEditar(yo.permisos, 'accion.tomar_nota');
  const sitios = usarLosSitios(titulo);
  const ticketsEnElMovil = sitios.find((s) => s.id === 'tickets');
  const enElMovil = sitios.find((s) => s.puesto)?.texto ?? titulo ?? aparato.local.nombre;
  const cabecera = usarLaBarraQueCabe();
  return (
    <>
      <header
        ref={cabecera}
        className="group/barra vidrio relative z-20 mx-e2 mt-e2 flex min-h-16 shrink-0 flex-wrap items-center gap-x-e3 gap-y-e2 rounded-[20px] py-e2 pl-e4 pr-e3 max-md:flex-nowrap max-md:gap-x-e2 md:mx-e3 md:mt-e3 lg:flex-nowrap"
      >
        <button
          type="button"
          aria-label="La sala"
          onClick={irAlPlano}
          className="flex min-w-0 items-center gap-e3 rounded-grande pr-e1 text-left max-md:min-w-[2.375rem] max-md:flex-1 max-md:group-data-[sin-simbolo]/barra:hidden md:shrink-0"
        >
          <span className="shrink-0 text-texto">
            <ElSimboloDeLaMarca alto={34} />
          </span>
          {/* Entre 1024 y 1280 (la tablet tumbada), solo el símbolo, como en la maqueta: los sitios caben
              con aire a los dos lados. */}
          <span className="flex min-w-0 flex-col lg:max-xl:hidden md:group-data-[sin-titulo]/barra:hidden">
            <span className="truncate text-cuerpo font-extrabold leading-tight max-md:hidden">
              {titulo ?? aparato.local.nombre}
            </span>
            {/* En el móvil, el sitio en el que se está, corto: «Tickets», «Rápida». */}
            <span
              data-titulo-del-movil
              hidden={sinTituloEnElMovil}
              className="overflow-hidden whitespace-nowrap letra-[22px] font-extrabold leading-tight tracking-[-0.015em] group-data-[titulo-en-dos]/barra:whitespace-normal group-data-[titulo-pequeno]/barra:letra-[18px] group-data-[titulo-en-dos]/barra:leading-[1.05] group-data-[titulo-menor]/barra:letra-[15px] group-data-[titulo-fuera]/barra:hidden md:hidden"
            >
              {enElMovil}
            </span>
            <span className="truncate text-etiqueta font-semibold text-texto-tenue max-md:hidden">
              {titulo === undefined
                ? aparato.nombre
                : `${aparato.local.nombre} · ${aparato.nombre}`}
            </span>
          </span>
        </button>

        {/* Un hueco a cada lado, iguales: los sitios, a la misma distancia de los dos. */}
        {sitios.length > 0 && <span aria-hidden className="hidden flex-1 lg:block" />}
        {sitios.length > 0 && (
          <div className="order-last flex w-full justify-center max-md:hidden lg:order-none lg:w-auto">
            <nav aria-label="Estook TPV" className="relieve flex gap-1 rounded-[15px] p-1">
              {sitios.map((s) => (
                <DondeIr key={s.id} sitio={s} />
              ))}
            </nav>
          </div>
        )}
        <span aria-hidden className="flex-1 max-md:hidden" />

        {children}

        <div className="flex shrink-0 items-center gap-e2">
          {enLaCaja && <BotonDeLaCaja />}
          {/* El cajón, con su dibujo, junto a «Caja abierta» (0179). */}
          {enLaCaja && <BotonDelCajon />}
          {enLaCaja && (
            <button
              type="button"
              aria-label="Fichar"
              onClick={() => {
                irA('fichar');
              }}
              className="flex h-10 items-center gap-e2 rounded-[12px] px-e3 font-bold boton-naranja max-md:hidden"
            >
              <IconoReloj size={18} aria-hidden />
              <span className="max-lg:hidden group-data-[sin-fichar]/barra:hidden">Fichar</span>
            </button>
          )}
          {enLaCaja && (
            <span
              aria-hidden
              className="mx-e1 h-7 w-px bg-[var(--linea-vidrio-fuerte)] max-md:hidden"
            />
          )}
          {tomaNota && <BotonDeLaCampana />}
          {/* **Tickets, arriba en el móvil** (Richi, 6-dic): entre la campana y quién está; abajo
              quedan los sitios del servicio, con más sitio cada uno. */}
          {ticketsEnElMovil !== undefined && (
            <button
              type="button"
              aria-label={ticketsEnElMovil.etiqueta}
              aria-current={ticketsEnElMovil.puesto ? 'page' : undefined}
              onClick={ticketsEnElMovil.ir}
              className={[
                'flex size-10 shrink-0 items-center justify-center rounded-[12px] md:hidden',
                ticketsEnElMovil.puesto ? 'elegido-naranja' : 'relieve',
              ].join(' ')}
            >
              <IconoCuenta size={20} aria-hidden />
            </button>
          )}
          <button
            type="button"
            aria-label="Ajustes"
            title="Ajustes"
            onClick={() => {
              irA('ajustes');
            }}
            className={[
              'relieve flex size-10 shrink-0 items-center justify-center rounded-[12px] max-md:hidden',
              direccion.startsWith('ajustes') ? 'elegido-naranja' : '',
            ].join(' ')}
          >
            <IconoAjustes size={20} aria-hidden />
          </button>
          {/* Quién está. En el móvil abre «Tú»; en la tablet y el PC, su nombre, y al lado el candado. */}
          <button
            type="button"
            onClick={abrirTu}
            aria-label={`${yo.nombre}: tú`}
            className="relieve flex h-11 items-center gap-e2 rounded-[14px] pl-[5px] pr-[5px] md:hidden"
          >
            <Avatar nombre={yo.nombre} />
          </button>
          {/* Con su nombre desde 1280: a 1024 la caja no cabe en una fila con él (se salía el candado). */}
          <div className="relieve flex h-11 items-center gap-e2 rounded-[14px] pl-[5px] pr-[5px] max-md:hidden xl:pr-e3 xl:group-data-[sin-nombre]/barra:pr-[5px]">
            <Avatar nombre={yo.nombre} />
            <span className="max-w-[9rem] truncate text-secundario font-bold max-xl:hidden group-data-[sin-nombre]/barra:hidden">
              {yo.nombre}
            </span>
          </div>
          <button
            type="button"
            onClick={bloquear}
            aria-label={`${yo.nombre}: bloquear`}
            title="Bloquear"
            className="relieve flex size-10 shrink-0 items-center justify-center rounded-[12px] max-md:hidden"
          >
            <IconoCandado size={19} aria-hidden />
          </button>
        </div>
      </header>
      <LasFranjasDelAparato />
      <LaHojaDeTu />
    </>
  );
}

/** Un sitio de la barra: su icono y su nombre al lado; lo elegido, en naranja. */
function DondeIr({ sitio: s }: { readonly sitio: UnSitio }) {
  const Dibujo = s.icono;
  return (
    <button
      type="button"
      aria-current={s.puesto ? 'page' : undefined}
      aria-label={s.cuantos === null ? s.etiqueta : `${s.etiqueta}: ${String(s.cuantos)}`}
      onClick={s.ir}
      className={[
        'flex h-[2.625rem] items-center gap-e2 whitespace-nowrap rounded-[11px] px-e3 text-secundario font-semibold lg:px-[15px]',
        s.puesto ? 'elegido-naranja' : 'text-texto-suave hover:bg-[var(--relieve)]',
      ].join(' ')}
    >
      <Dibujo
        size={19}
        aria-hidden
        className={[
          'shrink-0 group-data-[sin-iconos]/barra:hidden',
          s.amarillo ? 'text-[var(--rayo)]' : '',
        ].join(' ')}
      />
      <span>{s.texto}</span>
      {s.cuantos !== null && (
        <span
          className={`${elAvisoDelNumero(s)}relative grid h-5 min-w-5 place-items-center rounded-[10px] bg-[var(--relieve-fuerte)] px-[6px] text-etiqueta font-extrabold text-texto-suave max-lg:hidden`}
        >
          {s.cuantos}
        </span>
      )}
    </button>
  );
}
