import { useEffect, useState, type ReactNode } from 'react';
import { IconoLuna, IconoMenu, IconoSalir, IconoSol } from '@estook/iconos';
import { clases, Hoja, Logo, type Tema } from '@estook/ui';
import { soloLaHora } from '../datos/cliente.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { EN_LA_BARRA, GRUPOS, type Seccion, type SeccionDelMenu } from './secciones.ts';

/**
 * El armazón del admin (0245, la maqueta que aprobó Richi el 29-dic).
 *
 * Hasta entonces las nueve secciones iban en una tira arriba, que se deslizaba y escondía la
 * mitad, y el contenido en una columna de 1.024 px: en la pantalla de Richi, más de media página
 * vacía. Ahora el menú va **a la izquierda y por grupos**, y el contenido usa el ancho que hay.
 *
 * En el móvil, arriba la marca y abajo las tres que más se usan, con «Más» para el resto.
 */
export function Armazon({
  seccion,
  alIr,
  tema,
  alCambiarTema,
  children,
}: {
  readonly seccion: Seccion;
  readonly alIr: (seccion: Seccion) => void;
  readonly tema: Tema;
  readonly alCambiarTema: (tema: Tema) => void;
  readonly children: ReactNode;
}) {
  const { yo, salir } = usarSesion();
  const [conMas, setConMas] = useState(false);

  // Cada sección se abre por arriba, no a la altura en la que se quedó la de antes.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [seccion]);

  const elTema = (
    <BotonDeIcono
      nombre={tema === 'oscuro' ? 'Ver en claro' : 'Ver en oscuro'}
      alPulsar={() => {
        alCambiarTema(tema === 'oscuro' ? 'claro' : 'oscuro');
      }}
    >
      {tema === 'oscuro' ? <IconoSol size={20} /> : <IconoLuna size={20} />}
    </BotonDeIcono>
  );
  const elDeSalir = (
    <button
      type="button"
      onClick={() => {
        void salir();
      }}
      className="flex min-h-toque items-center gap-e3 rounded-medio px-e3 hover:bg-[color-mix(in_srgb,currentColor_9%,transparent)]"
    >
      <IconoSalir size={20} />
      Salir
    </button>
  );
  const quien =
    yo === null ? null : (
      <p className="min-w-0 text-secundario">
        <span className="block truncate font-semibold">{yo.nombre}</span>
        <span className="block opacity-80">Sesión hasta las {soloLaHora(yo.caducaEn)}</span>
      </p>
    );

  return (
    <div className="min-h-dvh min-[861px]:grid min-[861px]:grid-cols-[256px_minmax(0,1fr)]">
      {/* ── El ordenador: el menú, oscuro en los dos temas ─────────────────── */}
      <aside className="zona-admin zona-oscura sticky top-0 hidden h-dvh flex-col gap-e5 overflow-y-auto bg-transparent px-[14px] py-e5 text-[#dfe6e8] [background-image:var(--barra-del-admin)] [scrollbar-width:thin] min-[861px]:flex">
        <div className="flex items-center gap-[10px] px-[10px]">
          <Logo alto={24} enOscuro />
          <span className="rounded-[6px] bg-white/[0.13] px-[7px] py-[2px] text-[12px] font-semibold">
            Admin
          </span>
        </div>
        <nav aria-label="Secciones del admin" className="flex flex-col gap-e4">
          {GRUPOS.map((grupo) => (
            <div key={grupo.nombre}>
              <h2 className="px-e3 pb-[6px] text-etiqueta font-semibold text-[#9fb0b4]">
                {grupo.nombre}
              </h2>
              {grupo.secciones.map((s) => (
                <EnElMenu key={s.id} de={s} activa={s.id === seccion} alIr={alIr} />
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/[0.12] pt-e4">
          <div className="px-e3">{quien}</div>
          <div className="mt-e2 flex items-center justify-between">
            {elDeSalir}
            {elTema}
          </div>
        </div>
      </aside>

      {/* ── El móvil: la marca arriba y la barra abajo ─────────────────────── */}
      <div className="zona-admin sticky top-0 z-20 flex items-center justify-between border-b border-borde bg-superficie px-e4 pt-[env(safe-area-inset-top)] min-[861px]:hidden">
        <Logo alto={22} />
        <div className="py-[6px]">{elTema}</div>
      </div>

      <main
        className={clases(
          'mx-auto w-full max-w-[1480px] px-[clamp(16px,3vw,48px)] pt-e5 min-[861px]:pt-e6',
          'pb-[calc(110px+env(safe-area-inset-bottom))] min-[861px]:pb-[72px]',
        )}
      >
        {children}
      </main>

      <nav
        aria-label="Secciones del admin"
        className="zona-admin fixed inset-x-0 bottom-[calc(0px-var(--desfase-abajo,0px))] z-20 grid grid-cols-4 border-t border-borde bg-superficie px-e1 pt-[6px] pb-[max(6px,env(safe-area-inset-bottom))] min-[861px]:hidden [[data-teclado]_&]:hidden"
      >
        {EN_LA_BARRA.map((s) => (
          <EnLaBarra
            key={s.id}
            nombre={s.nombre}
            activa={s.id === seccion}
            alPulsar={() => {
              alIr(s.id);
            }}
          >
            <s.Icono size={20} />
          </EnLaBarra>
        ))}
        <EnLaBarra
          nombre="Más"
          activa={!EN_LA_BARRA.some((s) => s.id === seccion)}
          alPulsar={() => {
            setConMas(true);
          }}
        >
          <IconoMenu size={20} />
        </EnLaBarra>
      </nav>

      {conMas && (
        <div className="zona-admin">
          <Hoja
            abierta
            ajustada
            titulo="Más"
            alCerrar={() => {
              setConMas(false);
            }}
          >
            <div className="-mx-e2 flex flex-col pt-e2">
              {GRUPOS.flatMap((g) => g.secciones).map((s) => (
                <EnElMenu
                  key={s.id}
                  de={s}
                  activa={s.id === seccion}
                  alIr={(id) => {
                    setConMas(false);
                    alIr(id);
                  }}
                />
              ))}
            </div>
            <div className="mt-e3 flex items-center justify-between gap-e3 border-t border-borde pt-e3">
              {quien}
              {elDeSalir}
            </div>
          </Hoja>
        </div>
      )}
    </div>
  );
}

function EnElMenu({
  de,
  activa,
  alIr,
}: {
  readonly de: SeccionDelMenu;
  readonly activa: boolean;
  readonly alIr: (seccion: Seccion) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        alIr(de.id);
      }}
      aria-current={activa ? 'page' : undefined}
      className={clases(
        'flex min-h-toque w-full items-center gap-e3 rounded-medio px-e3 text-left',
        activa
          ? 'font-semibold text-[#111c1f] [background-image:linear-gradient(100deg,#ff8a1e,#ff7a00)] [box-shadow:0_10px_22px_-12px_rgba(255,122,0,0.9)]'
          : 'hover:bg-[color-mix(in_srgb,currentColor_9%,transparent)]',
      )}
    >
      <de.Icono size={20} />
      {de.nombre}
    </button>
  );
}

function EnLaBarra({
  nombre,
  activa,
  alPulsar,
  children,
}: {
  readonly nombre: string;
  readonly activa: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-current={activa ? 'page' : undefined}
      className={clases(
        'grid min-w-0 justify-items-center gap-[2px] rounded-medio py-[7px] text-etiqueta font-semibold',
        activa ? 'bg-naranja-suave text-[var(--tinta-naranja)]' : 'text-texto-suave',
      )}
    >
      {children}
      <span className="max-w-full truncate">{nombre}</span>
    </button>
  );
}

function BotonDeIcono({
  nombre,
  alPulsar,
  children,
}: {
  readonly nombre: string;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-label={nombre}
      title={nombre}
      className="grid size-toque shrink-0 place-items-center rounded-medio hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]"
    >
      {children}
    </button>
  );
}
