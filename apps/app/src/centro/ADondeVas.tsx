import { useState } from 'react';
import { sinAcentos } from '@estook/dominio';
import { IconoBuscar, IconoHecho } from '@estook/iconos';
import { CAJA, Hoja, IconoDelCentro, MarcaDelRestaurante, clases } from '@estook/ui';

export interface UnSitio {
  readonly id: string;
  readonly nombre: string;
  readonly color: string;
  readonly avisos: number;
}

/** Desde cuántos se busca en vez de mirar la lista. */
const CUANTOS_SE_MIRAN = 7;

/** «¿A dónde vas?» (lámina 3): en la tablet y el móvil, al tocar el nombre de arriba o la lupa. */
export function ADondeVas({
  abierta,
  alCerrar,
  nombre,
  sitios,
  alEntrar,
  alIrAlCentro,
  buscando,
}: {
  readonly abierta: boolean;
  readonly alCerrar: () => void;
  readonly nombre: string;
  readonly sitios: readonly UnSitio[];
  readonly alEntrar: (id: string) => void;
  readonly alIrAlCentro: () => void;
  /** Se ha abierto con la lupa: el campo sale siempre y listo para escribir. */
  readonly buscando: boolean;
}) {
  const [texto, setTexto] = useState('');
  const buscado = sinAcentos(texto.trim());
  const seVen = sitios.filter((s) => buscado === '' || sinAcentos(s.nombre).includes(buscado));
  const cerrar = () => {
    setTexto('');
    alCerrar();
  };
  const conCampo = buscando || sitios.length > CUANTOS_SE_MIRAN;
  return (
    <Hoja abierta={abierta} alCerrar={cerrar} titulo="¿A dónde vas?" ajustada>
      <div className="cc !gap-0">
        {conCampo && (
          <form
            className="mb-e2"
            onSubmit={(e) => {
              e.preventDefault();
              const primero = seVen[0];
              if (primero === undefined) return;
              cerrar();
              alEntrar(primero.id);
            }}
          >
            <label className="relative block">
              <span className="sr-only">Buscar un restaurante</span>
              <span
                aria-hidden
                className="absolute left-e3 top-1/2 -translate-y-1/2 text-texto-tenue"
              >
                <IconoBuscar size={18} />
              </span>
              <input
                type="search"
                // Quien ha tocado la lupa quiere escribir.
                autoFocus={buscando}
                className={clases(CAJA, 'pl-[calc(var(--spacing-e3)+26px)]')}
                placeholder="Buscar un restaurante"
                value={texto}
                onChange={(e) => {
                  setTexto(e.currentTarget.value);
                }}
              />
            </label>
          </form>
        )}
        {buscado === '' && (
          <button
            type="button"
            className="cc-fila !px-0"
            onClick={() => {
              cerrar();
              alIrAlCentro();
            }}
          >
            <IconoDelCentro tamano={38} />
            <span className="cuerpo">
              <span className="nombre">{nombre}</span>
              <span className="de">Estás aquí</span>
            </span>
            <IconoHecho size={18} className="!text-bien" />
          </button>
        )}
        {seVen.map((s) => (
          <button
            key={s.id}
            type="button"
            className="cc-fila !px-0"
            onClick={() => {
              cerrar();
              alEntrar(s.id);
            }}
          >
            <MarcaDelRestaurante nombre={s.nombre} color={s.color} tamano={38} />
            <span className="cuerpo">
              <span className="nombre">{s.nombre}</span>
            </span>
            {s.avisos > 0 && (
              <span className="cc-numero !bg-[#c4372b] !text-white">
                {s.avisos}
                <span className="sr-only"> avisos sin leer</span>
              </span>
            )}
          </button>
        ))}
        {seVen.length === 0 && (
          <p className="py-e3 text-secundario text-texto-suave">Ninguno se llama así.</p>
        )}
      </div>
    </Hoja>
  );
}
