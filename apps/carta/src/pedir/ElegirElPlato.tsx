import { useState } from 'react';
import {
  UNIDADES_DE_UN_PLATO_ONLINE,
  loQueFaltaPorElegir,
  losAlergenosJuntos,
} from '@estook/dominio';
import { IconoAnadir, IconoHecho, IconoQuitar } from '@estook/iconos';
import type { GrupoEnLaTienda, PlatoEnLaTienda } from './laTienda.ts';
import { elPrecioDe, lasElegidas } from './elCarrito.ts';
import { usarElHabla } from './ganchos/usarElHabla.ts';
import {
  LaHoja,
  elNombre,
  euros,
  laDescripcion,
  loQuePone,
  losAlergenosEnLetra,
} from './piezas.tsx';

/** **Un plato abierto**: su foto, lo que lleva, sus alérgenos, sus opciones y cuántos. */
export function ElegirElPlato({
  plato,
  sePuede,
  cerrar,
  alAnadir,
}: {
  readonly plato: PlatoEnLaTienda;
  /** Con la tienda cerrada o el plato agotado se lee, y no se añade. */
  readonly sePuede: boolean;
  readonly cerrar: () => void;
  readonly alAnadir: (opciones: readonly string[], cantidad: number) => void;
}) {
  const { lengua, di } = usarElHabla();
  const [elegidas, setElegidas] = useState<readonly string[]>([]);
  const [cantidad, setCantidad] = useState(1);
  // Con el nombre en su idioma: es lo que dice el botón cuando falta por elegir.
  const falta = loQueFaltaPorElegir(
    plato.grupos.map((g) => ({ ...g, nombre: loQuePone(g, lengua) })),
    elegidas,
  );
  const opciones = lasElegidas(plato, elegidas);
  const alergenos = losAlergenosJuntos(plato.alergenos, ...opciones.map((o) => o.alergenos));
  const nombre = elNombre(plato, lengua);
  const descripcion = laDescripcion(plato, lengua);

  function tocar(grupo: GrupoEnLaTienda, opcionId: string) {
    setElegidas((antes) => {
      if (antes.includes(opcionId)) {
        // La única que hay que elegir no se quita: se cambia por otra.
        return grupo.minimo === 1 && grupo.maximo === 1
          ? antes
          : antes.filter((o) => o !== opcionId);
      }
      const delGrupo = new Set(grupo.opciones.map((o) => o.id));
      if (grupo.maximo === 1) return [...antes.filter((o) => !delGrupo.has(o)), opcionId];
      if (antes.filter((o) => delGrupo.has(o)).length >= grupo.maximo) return antes;
      return [...antes, opcionId];
    });
  }

  return (
    <LaHoja titulo={nombre} cerrar={cerrar}>
      <div className="to-hoja-lee">
        {plato.foto !== null && <img className="to-foto-g" src={plato.foto} alt="" />}
        <h2>{nombre}</h2>
        {descripcion !== null && <p className="to-suave">{descripcion}</p>}
        <p className="to-contiene">
          {alergenos.length === 0
            ? di('sin_alergenos')
            : di('contiene', { alergenos: losAlergenosEnLetra(alergenos, lengua) })}
        </p>
        {plato.grupos.map((g) => {
          const tiene = g.opciones.filter((o) => elegidas.includes(o.id)).length;
          return (
            <fieldset key={g.id}>
              <legend>
                {loQuePone(g, lengua)}
                <small className={tiene < g.minimo ? 'falta' : ''}>
                  {g.minimo > 0
                    ? di('elige', { cuantas: g.minimo })
                    : di('elige_hasta', { cuantas: g.maximo })}
                </small>
              </legend>
              {g.opciones.map((o) => (
                <label key={o.id} className="to-opcion">
                  <input
                    type={g.maximo === 1 && g.minimo === 1 ? 'radio' : 'checkbox'}
                    name={g.id}
                    checked={elegidas.includes(o.id)}
                    disabled={!sePuede}
                    onChange={() => {
                      tocar(g, o.id);
                    }}
                  />
                  <i aria-hidden>{elegidas.includes(o.id) && <IconoHecho size={14} />}</i>
                  <span>{loQuePone(o, lengua)}</span>
                  {o.precioCentimos !== 0 && (
                    <b>
                      {o.precioCentimos > 0 ? '+' : ''}
                      {euros(o.precioCentimos)}
                    </b>
                  )}
                </label>
              ))}
            </fieldset>
          );
        })}
      </div>
      {sePuede && (
        <div className="to-hoja-pie">
          <div className="to-cuantos">
            <button
              type="button"
              aria-label={di('quitar_este', { plato: nombre })}
              disabled={cantidad <= 1}
              onClick={() => {
                setCantidad((n) => Math.max(1, n - 1));
              }}
            >
              <IconoQuitar size={18} />
            </button>
            <output>{cantidad}</output>
            <button
              type="button"
              aria-label={di('anadir_este', { plato: nombre })}
              disabled={cantidad >= UNIDADES_DE_UN_PLATO_ONLINE}
              onClick={() => {
                setCantidad((n) => Math.min(UNIDADES_DE_UN_PLATO_ONLINE, n + 1));
              }}
            >
              <IconoAnadir size={18} />
            </button>
          </div>
          <button
            type="button"
            className="to-principal"
            disabled={falta !== null}
            onClick={() => {
              alAnadir(elegidas, cantidad);
            }}
          >
            {falta !== null && falta.grupo !== ''
              ? di('falta', { campo: falta.grupo })
              : di('anadir_por', { importe: euros(elPrecioDe(plato, opciones) * cantidad) })}
          </button>
        </div>
      )}
    </LaHoja>
  );
}
