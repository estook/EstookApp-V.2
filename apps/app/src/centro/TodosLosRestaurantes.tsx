import { useMemo, useState } from 'react';
import { comoEstaAhoraEnTexto, comoCambiaEnPorcentaje, deUnVistazo } from '@estook/dominio';
import { IconoBuscar, IconoFlechaAbajo, IconoFlechaDerecha } from '@estook/iconos';
import { clases } from '@estook/ui';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import {
  elTonoDelCambio,
  enPorcentaje,
  frenteASu,
  porQueNoSeCompara,
  seHaPasado,
  vendidoEn,
} from './comoSeDice.ts';
import type { MisRestaurantes, UnRestaurante } from './contrato.ts';
import { ORDENES, losQueSeVen, lasZonas, type Orden } from './losQueSeVen.ts';
import { FilaDeRestaurante, Frente, Marca, TarjetaDelCentro } from './Piezas.tsx';

/** Desde cuántos se compacta la lista, y se busca y se filtra por zona (lámina 5). */
const MUCHOS = 9;

/** Todos en una tabla: en el ordenador, entera; en la tablet, con dos columnas menos (láminas 1, 2 y 5). */
export function TodosLosRestaurantes({ datos }: { readonly datos: MisRestaurantes }) {
  const ancho = usarElAncho();
  const entrarEn = usarEntrarEn();
  const [orden, setOrden] = useState<Orden>('atencion');
  const [zona, setZona] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const { restaurantes } = datos;
  const muchos = restaurantes.length >= MUCHOS;
  const zonas = useMemo(() => lasZonas(restaurantes), [restaurantes]);
  const seVen = losQueSeVen(restaurantes, { orden, zona, texto });

  const entero = ancho === 'ordenador';
  const conGenero = restaurantes.some((r) => r.ve.genero);
  const conPersonal = restaurantes.some((r) => r.ve.personal);
  const deCuando = datos.periodo === 'mes' ? 'mes' : 'semana';

  const elOrden = (
    <label className="cc-elegir">
      <span className="sr-only">En qué orden</span>
      <select
        value={orden}
        onChange={(e) => {
          setOrden(e.currentTarget.value as Orden);
        }}
      >
        {ORDENES.map(([valor, nombre]) => (
          <option key={valor} value={valor}>
            {nombre}
          </option>
        ))}
      </select>
      <span aria-hidden>{ORDENES.find(([valor]) => valor === orden)?.[1]}</span>
      <IconoFlechaAbajo size={15} />
    </label>
  );

  return (
    <section id="todos-los-restaurantes" aria-label="Todos los restaurantes" className="cc-tarjeta">
      <header>
        {muchos ? (
          <>
            <h2 className="sr-only">Todos los restaurantes</h2>
            {zonas.length > 1 && (
              <div className="cc-filtros" role="group" aria-label="Por zona">
                <Filtro
                  puesto={zona === null}
                  alPulsar={() => {
                    setZona(null);
                  }}
                >
                  Todos · {restaurantes.length}
                </Filtro>
                {zonas.map(([nombre, cuantos]) => (
                  <Filtro
                    key={nombre}
                    puesto={zona === nombre}
                    alPulsar={() => {
                      setZona(nombre);
                    }}
                  >
                    {nombre} · {cuantos}
                  </Filtro>
                ))}
              </div>
            )}
            <div className="ml-auto flex items-center gap-e3">
              <label className="cc-elegir">
                <IconoBuscar size={17} />
                <span className="sr-only">Buscar en la lista</span>
                <input
                  type="search"
                  placeholder="Buscar"
                  value={texto}
                  onChange={(e) => {
                    setTexto(e.currentTarget.value);
                  }}
                />
              </label>
              {elOrden}
            </div>
          </>
        ) : (
          <>
            <h2>Todos los restaurantes</h2>
            <span className="ml-auto">{elOrden}</span>
          </>
        )}
      </header>
      <table className={clases('cc-tabla', muchos && 'apretada')}>
        <thead>
          <tr>
            <th scope="col">Restaurante</th>
            {entero && <th scope="col">Ahora</th>}
            <th scope="col" className="num">
              {vendidoEn(datos.periodo)}
            </th>
            <th scope="col">{frenteASu(datos.periodo, datos.hoy)}</th>
            {conGenero && (
              <th scope="col" className="num">
                {entero ? `Género, ${deCuando}` : 'Género'}
              </th>
            )}
            {conPersonal && (
              <th scope="col" className="num">
                {entero ? `Personal, ${deCuando}` : 'Personal'}
              </th>
            )}
            {entero && (
              <th scope="col" className="num">
                Avisos
              </th>
            )}
            <th scope="col">
              <span className="sr-only">Entrar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {seVen.map((r) => {
            const entrar = () => {
              void entrarEn(r.id);
            };
            return (
              <tr key={r.id} className="se-toca" onClick={entrar}>
                <td>
                  <span className="quien">
                    <Marca id={r.id} nombre={r.nombre} tamano={muchos ? 26 : 34} />
                    {r.nombre}
                  </span>
                </td>
                {entero && <td className="suave">{comoEstaAhoraEnTexto(r.ahora)}</td>}
                <td className="num font-bold">{loVendido(r)}</td>
                <td className="suave">
                  <FrenteALoSuyo r={r} corto={!entero} />
                </td>
                {conGenero && <Porcentaje valor={r.genero} objetivo={r.objetivoDeGenero} />}
                {conPersonal && <Porcentaje valor={r.personal} objetivo={r.objetivoDePersonal} />}
                {entero && (
                  <td className="num">
                    {r.avisos === 0 ? (
                      <span className="suave">—</span>
                    ) : (
                      <span className="cc-numero">{r.avisos}</span>
                    )}
                  </td>
                )}
                <td className="num">
                  <button
                    type="button"
                    aria-label={`Entrar en ${r.nombre}`}
                    className={clases(
                      'cc-boton chico',
                      (muchos || !entero) && 'suelto !px-0 !text-texto',
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      entrar();
                    }}
                  >
                    {entero && 'Entrar'}
                    {(muchos || !entero) && <IconoFlechaDerecha size={16} />}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {seVen.length === 0 && (
        <p className="border-t border-borde px-[22px] py-e4 text-secundario text-texto-suave">
          Ningún restaurante con «{texto}».
        </p>
      )}
    </section>
  );
}

function Filtro({
  puesto,
  alPulsar,
  children,
}: {
  readonly puesto: boolean;
  readonly alPulsar: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button type="button" className="cc-filtro" aria-pressed={puesto} onClick={alPulsar}>
      {children}
    </button>
  );
}

function loVendido(r: UnRestaurante): string {
  return r.ventas === null || r.ventas.valor === null ? '—' : deUnVistazo(r.ventas.valor);
}

function FrenteALoSuyo({ r, corto }: { readonly r: UnRestaurante; readonly corto: boolean }) {
  const cambio = r.ventas?.cambio ?? null;
  if (cambio !== null) return <Frente cambio={cambio} />;
  // En la tablet no está la columna de «Ahora»: aquí se dice a qué hora abre.
  if (corto && r.ventas?.sinAbrir === true && r.ahora.abreALas !== null) {
    return <>{comoEstaAhoraEnTexto(r.ahora)}</>;
  }
  return <>{r.ventas === null ? '—' : porQueNoSeCompara(r)}</>;
}

function Porcentaje({
  valor,
  objetivo,
}: {
  readonly valor: number | null;
  readonly objetivo: number | null;
}) {
  return (
    <td className={clases('num', seHaPasado(valor, objetivo) && 'mal')}>
      {valor === null ? <span className="suave">—</span> : enPorcentaje(valor)}
    </td>
  );
}

/** En el móvil, una fila por restaurante que se toca entera (láminas 3 y 5). */
export function ListaDeRestaurantes({
  datos,
  titulo,
}: {
  readonly datos: MisRestaurantes;
  /** Nulo, el de siempre: «Todos los restaurantes», o «Los 20» con muchos. */
  readonly titulo: string | null;
}) {
  const entrarEn = usarEntrarEn();
  const [zona, setZona] = useState<string | null>(null);
  const { restaurantes } = datos;
  const zonas = useMemo(() => lasZonas(restaurantes), [restaurantes]);
  const muchos = restaurantes.length >= MUCHOS;
  const seVen = losQueSeVen(restaurantes, { orden: 'atencion', zona, texto: '' });
  return (
    <div id="todos-los-restaurantes">
      <TarjetaDelCentro
        titulo={
          titulo ?? (muchos ? `Los ${String(restaurantes.length)}` : 'Todos los restaurantes')
        }
        {...(muchos && zonas.length > 1
          ? {
              derecha: (
                <label className="cc-elegir">
                  <span className="sr-only">De qué zona</span>
                  <select
                    value={zona ?? ''}
                    onChange={(e) => {
                      setZona(e.currentTarget.value === '' ? null : e.currentTarget.value);
                    }}
                  >
                    <option value="">Todas las zonas</option>
                    {zonas.map(([nombre]) => (
                      <option key={nombre} value={nombre}>
                        {nombre}
                      </option>
                    ))}
                  </select>
                  <span aria-hidden>{zona ?? 'Todas las zonas'}</span>
                  <IconoFlechaAbajo size={15} />
                </label>
              ),
            }
          : {})}
      >
        {seVen.map((r) => {
          const cambio = r.ventas?.cambio ?? null;
          return (
            <FilaDeRestaurante
              key={r.id}
              id={r.id}
              nombre={r.nombre}
              detalle={comoEstaAhoraEnTexto(r.ahora) === '—' ? null : comoEstaAhoraEnTexto(r.ahora)}
              cifra={
                r.ventas === null ? undefined : (
                  <span className="cifra">
                    <b>{loVendido(r)}</b>
                    {cambio !== null && (
                      <span className={clases(elTonoDelCambio(cambio) ?? 'text-texto-suave')}>
                        {comoCambiaEnPorcentaje(cambio)}
                      </span>
                    )}
                  </span>
                )
              }
              alPulsar={() => {
                void entrarEn(r.id);
              }}
            />
          );
        })}
      </TarjetaDelCentro>
    </div>
  );
}
