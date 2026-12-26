import type { ReactNode } from 'react';
import { deUnVistazo, frenteASuObjetivo } from '@estook/dominio';
import { IconoFlechaDerecha } from '@estook/iconos';
import { clases } from '@estook/ui';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import { porCiento } from '../panel/elPanel/piezas.tsx';
import type { MisRestaurantes, UnRestaurante } from './contrato.ts';
import { FilaDeRestaurante, MUCHOS, Marca, TarjetaDelCentro } from './Piezas.tsx';

const EN_QUE = { hoy: 'Ayer', semana: 'Esta semana', mes: 'Este mes' } as const;

/**
 * **Los restaurantes, con alguno en el plan de gestión** (0232, láminas 12 y 13): el total de ayer en vez de
 * lo de ahora, y el plan de cada uno. El que no lo ha puesto lo dice, y no estropea la cuenta de los demás.
 */
export function LosDeGestion({ datos }: { readonly datos: MisRestaurantes }) {
  const ancho = usarElAncho();
  return ancho === 'movil' ? <EnElMovil datos={datos} /> : <EnTabla datos={datos} />;
}

function EnTabla({ datos }: { readonly datos: MisRestaurantes }) {
  const entrarEn = usarEntrarEn();
  const { restaurantes } = datos;
  const muchos = restaurantes.length >= MUCHOS;
  const conGenero = restaurantes.some((r) => r.ve.genero);
  const conPersonal = restaurantes.some((r) => r.ve.personal);
  const deCuando = {
    esta_semana: 'semana',
    la_semana_pasada: 'semana pasada',
    este_mes: 'mes',
  }[datos.grupo.de];
  return (
    <section id="todos-los-restaurantes" aria-label="Todos los restaurantes" className="cc-tarjeta">
      <table className={clases('cc-tabla', muchos && 'apretada')}>
        <thead>
          <tr>
            <th scope="col">Restaurante</th>
            <th scope="col">Plan</th>
            <th scope="col" className="num">
              {EN_QUE[datos.periodo]}
            </th>
            {conGenero && (
              <th scope="col" className="num">
                Género, {deCuando}
              </th>
            )}
            {conPersonal && (
              <th scope="col" className="num">
                Personal, {deCuando}
              </th>
            )}
            <th scope="col">
              <span className="sr-only">Entrar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {restaurantes.map((r) => {
            const entrar = () => {
              void entrarEn(r.id);
            };
            const vendido = loVendido(r);
            return (
              <tr key={r.id} className="se-toca" onClick={entrar}>
                <td>
                  <span className="quien">
                    <Marca id={r.id} nombre={r.nombre} tamano={muchos ? 26 : 34} />
                    {r.nombre}
                  </span>
                </td>
                <td className="suave">{r.plan ?? '—'}</td>
                <td className={clases('num', vendido.sabido ? 'font-bold' : 'suave')}>
                  {vendido.texto}
                </td>
                {conGenero && (
                  <Parte r={r} valor={r.genero} objetivo={r.objetivoDeGenero} corto={muchos} />
                )}
                {conPersonal && (
                  <Parte r={r} valor={r.personal} objetivo={r.objetivoDePersonal} corto={muchos} />
                )}
                <td className="num">
                  <button
                    type="button"
                    aria-label={`Entrar en ${r.nombre}`}
                    className={clases('cc-boton chico', muchos && 'suelto !px-0 !text-texto')}
                    onClick={(e) => {
                      e.stopPropagation();
                      entrar();
                    }}
                  >
                    Entrar
                    {muchos && <IconoFlechaDerecha size={16} />}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function EnElMovil({ datos }: { readonly datos: MisRestaurantes }) {
  const entrarEn = usarEntrarEn();
  return (
    <div id="todos-los-restaurantes">
      <TarjetaDelCentro titulo={EN_QUE[datos.periodo]}>
        {datos.restaurantes.map((r) => {
          const vendido = loVendido(r);
          return (
            <FilaDeRestaurante
              key={r.id}
              id={r.id}
              nombre={r.nombre}
              detalle={lasPartes(r)}
              sinFlecha
              cifra={
                <span className="cifra">
                  <b>{vendido.sabido ? vendido.texto : '—'}</b>
                </span>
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

/** Lo vendido, «Cerrado» si se marcó que no se abrió, o que nadie ha puesto su total. */
function loVendido(r: UnRestaurante): { readonly texto: string; readonly sabido: boolean } {
  if (r.ventas === null) return { texto: '—', sabido: false };
  const { valor } = r.ventas;
  if (valor === null) return { texto: r.enGestion === true ? 'Sin poner' : '—', sabido: false };
  if (valor === 0) return { texto: 'Cerrado', sabido: false };
  return { texto: deUnVistazo(valor), sabido: true };
}

const faltaElTotal = (r: UnRestaurante) => r.enGestion === true && (r.totalesQueFaltan ?? 0) > 0;

/** «Género 33 % · Personal 30 %», o que falta el total. */
function lasPartes(r: UnRestaurante): string | null {
  const partes = [
    r.genero === null ? null : `Género ${porCiento(r.genero, 0)}`,
    r.personal === null ? null : `Personal ${porCiento(r.personal, 0)}`,
  ].filter((p): p is string => p !== null);
  if (partes.length > 0) return partes.join(' · ');
  return faltaElTotal(r) ? 'Falta el total' : null;
}

function Parte({
  r,
  valor,
  objetivo,
  corto,
}: {
  readonly r: UnRestaurante;
  readonly valor: number | null;
  readonly objetivo: number | null;
  readonly corto: boolean;
}) {
  const seVe = (contenido: ReactNode, mal = false) => (
    <td className={clases('num', mal && 'mal')}>{contenido}</td>
  );
  if (valor === null) {
    return seVe(
      <span className="suave">{faltaElTotal(r) && !corto ? 'Falta el total' : '—'}</span>,
    );
  }
  return seVe(porCiento(valor, 0), frenteASuObjetivo(valor, objetivo)?.como === 'mal');
}
