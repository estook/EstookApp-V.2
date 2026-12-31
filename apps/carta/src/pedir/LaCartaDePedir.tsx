import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NOMBRE_DE_LA_LENGUA, type LenguaDeLaCarta } from '@estook/dominio';
import { IconoAnadir, IconoIdioma, IconoTelefono } from '@estook/iconos';
import { cuantasUnidades, type ElCarrito } from './elCarrito.ts';
import type { LaTienda, LaTiendaAhora, PlatoEnLaTienda } from './laTienda.ts';
import { usarElHabla } from './ganchos/usarElHabla.ts';
import { LosAlergenos, elNombre, euros, laDescripcion, loQuePone } from './piezas.tsx';

/** **Elige**: la portada con el nombre del local, cómo se lo lleva, las secciones y los platos. */
export function LaCartaDePedir({
  tienda,
  ahora,
  agotados,
  carrito,
  como,
  aviso,
  enMarcha,
  alElegirComo,
  alAbrir,
  alAnadir,
  alCambiarLaLengua,
}: {
  readonly tienda: LaTienda;
  readonly ahora: LaTiendaAhora;
  readonly agotados: ReadonlySet<string>;
  readonly carrito: ElCarrito;
  readonly como: 'recoge' | 'domicilio';
  readonly aviso: string | null;
  /** Su pedido en marcha, si tiene uno. */
  readonly enMarcha: ReactNode;
  readonly alElegirComo: (como: 'recoge' | 'domicilio') => void;
  readonly alAbrir: (plato: PlatoEnLaTienda) => void;
  readonly alAnadir: (plato: PlatoEnLaTienda) => void;
  readonly alCambiarLaLengua: (lengua: LenguaDeLaCarta) => void;
}) {
  const { lengua, di } = usarElHabla();
  const [enVista, setEnVista] = useState(tienda.secciones[0]?.id ?? '');
  const chips = useRef<HTMLElement>(null);

  // La sección que se está leyendo, encendida arriba.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observador = new IntersectionObserver(
      (vistas) => {
        const primera = vistas.find((v) => v.isIntersecting);
        if (primera !== undefined) setEnVista(primera.target.id.replace('seccion-', ''));
      },
      { rootMargin: '-90px 0px -70% 0px' },
    );
    document.querySelectorAll('.to-seccion').forEach((s) => {
      observador.observe(s);
    });
    return () => {
      observador.disconnect();
    };
  }, [tienda.secciones]);
  useEffect(() => {
    const barra = chips.current;
    const suyo = barra?.querySelector<HTMLElement>('[aria-current="true"]');
    if (barra == null || suyo == null) return;
    barra.scrollTo({ left: suyo.offsetLeft - 60, behavior: 'smooth' });
  }, [enVista]);

  return (
    <>
      <LaPortada
        tienda={tienda}
        nombre={<h1>{tienda.nombre}</h1>}
        debajo={
          ahora.abierta
            ? (tienda.frase ??
              di('abierto', { minutos: como === 'domicilio' ? ahora.llegaEn : ahora.listoEn }))
            : di('cerrado')
        }
      >
        {tienda.lenguas.length > 1 && (
          <label className="to-idioma">
            <IconoIdioma size={15} aria-hidden />
            <span aria-hidden>{lengua.toUpperCase()}</span>
            <select
              aria-label={di('idioma')}
              value={lengua}
              onChange={(e) => {
                const nueva = tienda.lenguas.find((l) => l === e.target.value);
                if (nueva !== undefined) alCambiarLaLengua(nueva);
              }}
            >
              {tienda.lenguas.map((l) => (
                <option key={l} value={l}>
                  {NOMBRE_DE_LA_LENGUA[l]}
                </option>
              ))}
            </select>
          </label>
        )}
      </LaPortada>

      {enMarcha}

      {!ahora.abierta && <EstaCerrada tienda={tienda} ahora={ahora} />}

      {aviso !== null && (
        <p className="to-aviso" role="status">
          {aviso}
        </p>
      )}

      {ahora.abierta && ahora.sinDomicilio && aviso === null && (
        <p className="to-aviso" role="status">
          {di('sin_domicilio')}
        </p>
      )}

      {tienda.recoger && tienda.aDomicilio && (
        <div className="to-seg" role="radiogroup" aria-label={di('tu_pedido')}>
          {(['recoge', 'domicilio'] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={como === c}
              onClick={() => {
                alElegirComo(c);
              }}
            >
              {di(c === 'recoge' ? 'recoger' : 'a_domicilio')}
            </button>
          ))}
        </div>
      )}

      {tienda.secciones.length > 1 && (
        <nav ref={chips} className="to-chips">
          {tienda.secciones.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={enVista === s.id}
              onClick={() => {
                setEnVista(s.id);
                document
                  .getElementById(`seccion-${s.id}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              {loQuePone(s, lengua)}
            </button>
          ))}
        </nav>
      )}

      {tienda.secciones.map((s) => (
        <section key={s.id} id={`seccion-${s.id}`} className="to-seccion">
          <h2>{loQuePone(s, lengua)}</h2>
          <ul>
            {s.platos.map((p) => {
              const nombre = elNombre(p, lengua);
              const agotado = agotados.has(p.id);
              const lleva = cuantasUnidades(carrito, p.id);
              const foto = p.miniatura ?? p.foto;
              return (
                <li key={p.id} className={agotado ? 'agotado' : ''}>
                  <button
                    type="button"
                    className="to-plato"
                    onClick={() => {
                      alAbrir(p);
                    }}
                  >
                    {foto !== null && <img src={foto} alt="" loading="lazy" />}
                    <span>
                      <b>{nombre}</b>
                      {laDescripcion(p, lengua) !== null && (
                        <small className="to-suave">{laDescripcion(p, lengua)}</small>
                      )}
                      <em>
                        {agotado ? di('agotado') : euros(p.precioCentimos)}
                        <LosAlergenos alergenos={p.alergenos} />
                      </em>
                    </span>
                  </button>
                  {!agotado && ahora.abierta && (
                    <button
                      type="button"
                      className="to-mas"
                      aria-label={
                        di('anadir_este', { plato: nombre }) +
                        (lleva > 0 ? ` (${String(lleva)})` : '')
                      }
                      onClick={() => {
                        alAnadir(p);
                      }}
                    >
                      {lleva > 0 ? lleva : <IconoAnadir size={18} aria-hidden />}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="to-nota">{di('alergia')}</p>
    </>
  );
}

/** Su foto, su logo y su nombre: arriba de la carta y de «cómo va». */
export function LaPortada({
  tienda,
  nombre,
  debajo,
  children,
}: {
  readonly tienda: LaTienda;
  readonly nombre: ReactNode;
  readonly debajo?: string;
  readonly children?: ReactNode;
}) {
  return (
    <header
      className={`to-portada ${debajo === undefined ? 'to-baja' : ''}`}
      style={
        tienda.portada === null
          ? undefined
          : { backgroundImage: `url("${tienda.portada.replace(/"/g, '%22')}")` }
      }
    >
      {tienda.logo !== null && <img className="to-logo" src={tienda.logo} alt="" />}
      <div>
        {nombre}
        {debajo !== undefined && <p>{debajo}</p>}
      </div>
      {children}
    </header>
  );
}

/** Con la tienda cerrada: la carta igual, cuándo abre y el teléfono. No se puede pedir. */
export function EstaCerrada({
  tienda,
  ahora,
}: {
  readonly tienda: LaTienda;
  readonly ahora: LaTiendaAhora;
}) {
  const { di } = usarElHabla();
  return (
    <section className="to-cerrada" role="status">
      <div>
        <b>{ahora.abreALas === null ? di('no_se_puede') : di('abre', { hora: ahora.abreALas })}</b>
        {ahora.abreALas === null && tienda.telefono !== null && (
          <small>{di('prueba_o_llama')}</small>
        )}
      </div>
      {tienda.telefono !== null && (
        <a href={`tel:${tienda.telefono.replace(/[^0-9+]/g, '')}`}>
          <IconoTelefono size={17} aria-hidden />
          {di('llamar')}
        </a>
      )}
    </section>
  );
}
