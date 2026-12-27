import { useState } from 'react';
import { IconoBien, IconoFlechaAbajo, IconoFlechaDerecha } from '@estook/iconos';
import { clases } from '@estook/ui';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn } from '../ganchos/usarElCentro.ts';
import type { MisRestaurantes } from './contrato.ts';
import { MUCHOS, Marca, TarjetaDelCentro } from './Piezas.tsx';

const A_LA_VISTA = 3;

/** A cuál hay que ir y por qué, dicho con palabras. Lo decide `porQueNecesitaAtencion`, en el dominio. */
export function NecesitanAtencion({ datos }: { readonly datos: MisRestaurantes }) {
  const ancho = usarElAncho();
  const entrarEn = usarEntrarEn();
  const [todos, setTodos] = useState(false);
  const suyos = datos.restaurantes.flatMap((r) => {
    const [primero, ...mas] = r.atencion;
    return primero === undefined ? [] : [{ r, primero, mas }];
  });

  if (suyos.length === 0) {
    return (
      <p className="cc-tarjeta flex items-center gap-e3 px-[14px] py-[13px] text-[calc(15px*var(--e))] font-semibold md:px-[22px]">
        <IconoBien size={20} className="shrink-0 text-bien" />
        Ninguno necesita atención ahora
      </p>
    );
  }
  const seVen = todos ? suyos : suyos.slice(0, A_LA_VISTA);
  const quedan = suyos.length - seVen.length;
  const muchos = datos.restaurantes.length >= MUCHOS;

  return (
    <TarjetaDelCentro
      titulo={suyos.length === 1 ? 'Necesita atención' : 'Necesitan atención'}
      cuantos={suyos.length}
    >
      <ul>
        {seVen.map(({ r, primero, mas }, i) => {
          const texto = (
            <span className="cuerpo">
              <span className="de">{r.nombre}</span>
              <span className="que">{primero.que}</span>
              {ancho === 'ordenador' && !(muchos && primero.motivo === 'total') && (
                <span className="porque">
                  {primero.porque}
                  {mas.map((m) => ` Y además: ${m.que.charAt(0).toLowerCase()}${m.que.slice(1)}.`)}
                </span>
              )}
            </span>
          );
          const elPrincipal = (clase: string) => (
            <button
              type="button"
              className={clases('cc-boton', clase, i === 0 && 'principal')}
              aria-label={`${primero.boton}: ${primero.que}, ${r.nombre}`}
              onClick={() => {
                void entrarEn(r.id, primero.ir);
              }}
            >
              {primero.boton}
            </button>
          );
          // El total que falta se pone: es lo único que hay que hacer, y su botón lo dice (0232, lámina 12).
          const ponerlo = primero.motivo === 'total';
          if (ancho === 'movil' && ponerlo) {
            return (
              <li key={r.id} className="cc-fila flex-wrap">
                <Marca id={r.id} nombre={r.nombre} tamano={38} />
                {texto}
                {elPrincipal('ancho')}
              </li>
            );
          }
          if (ancho === 'movil') {
            return (
              <li key={r.id}>
                <button
                  type="button"
                  className="cc-fila"
                  onClick={() => {
                    void entrarEn(r.id, primero.ir);
                  }}
                >
                  <span className="self-start">
                    <Marca id={r.id} nombre={r.nombre} tamano={38} />
                  </span>
                  {texto}
                  <IconoFlechaDerecha size={17} />
                </button>
              </li>
            );
          }
          return (
            <li key={r.id} className="cc-fila">
              <Marca id={r.id} nombre={r.nombre} tamano={42} />
              {texto}
              {ponerlo && elPrincipal('')}
              {!ponerlo && ancho === 'ordenador' && (
                <button
                  type="button"
                  className="cc-boton suelto"
                  aria-label={`${primero.boton} de ${r.nombre}`}
                  onClick={() => {
                    void entrarEn(r.id, primero.ir);
                  }}
                >
                  {primero.boton}
                </button>
              )}
              {!ponerlo && (
                <button
                  type="button"
                  className={clases('cc-boton', i === 0 && 'principal')}
                  aria-label={`Entrar en ${r.nombre}`}
                  onClick={() => {
                    void entrarEn(r.id);
                  }}
                >
                  Entrar
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {(quedan > 0 || todos) && suyos.length > A_LA_VISTA && (
        <button
          type="button"
          aria-expanded={todos}
          className="flex min-h-[50px] w-full items-center justify-center gap-e3 border-t border-borde text-[calc(14.5px*var(--e))] font-semibold text-texto-suave hover:text-texto"
          onClick={() => {
            setTodos((antes) => !antes);
          }}
        >
          {todos
            ? 'Ver solo los primeros'
            : quedan === 1
              ? 'Ver el otro'
              : `Ver los otros ${String(quedan)}`}
          <IconoFlechaAbajo size={16} className={clases(todos && 'rotate-180')} />
        </button>
      )}
    </TarjetaDelCentro>
  );
}
