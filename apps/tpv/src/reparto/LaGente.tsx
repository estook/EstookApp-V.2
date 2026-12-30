import { IconoCajon, IconoFlechaDerecha, IconoMoto } from '@estook/iconos';
import type { LoQueLlevaUnaPersona } from '../datos/tipos.ts';
import { Avatar } from '../inicio/Avatar.tsx';
import { eurosConSimbolo } from '../logica/texto.ts';

/** Lo que se hace al tocar a alguien. */
export interface LoQueSeHaceConLaGente {
  /** «Dale 20,00 € de cambio»: abre el cajón. */
  readonly alDarleElCambio: (g: LoQueLlevaUnaPersona) => void;
  /** Lo demás: sus pedidos y su dinero. */
  readonly alVerlo: (g: LoQueLlevaUnaPersona) => void;
}

/** Lo que dice de cada uno, lo que apremia primero: darle el cambio, recibir lo que trae, o dónde está. */
export function loQueDiceDe(g: LoQueLlevaUnaPersona): {
  readonly texto: string;
  /** Lo que se quita si no cabe. */
  readonly sobra: string;
  /** Hay algo que hacer con él. */
  readonly apremia: boolean;
} {
  if (g.porDar > 0) {
    return { texto: `Dale ${eurosConSimbolo(g.porDar)}`, sobra: ' de cambio', apremia: true };
  }
  if (g.enLaCalle > 0) {
    return { texto: `${String(g.enLaCalle)} en la calle`, sobra: '', apremia: false };
  }
  return g.cobrado.length > 0
    ? { texto: `Trae ${eurosConSimbolo(g.tieneQueEntregar)}`, sobra: '', apremia: true }
    : { texto: `Lleva ${eurosConSimbolo(g.tieneQueEntregar)}`, sobra: '', apremia: false };
}

/**
 * **Quien lleva algo, en la cabecera de «Acabados»** (0255; maqueta aprobada el 30-dic): solo quien tiene
 * pedidos en la calle o dinero de la caja. En ámbar, cuando hay algo que hacer con él.
 */
export function LaGente({
  gente,
  hacer,
}: {
  readonly gente: readonly LoQueLlevaUnaPersona[];
  readonly hacer: LoQueSeHaceConLaGente;
}) {
  return (
    <span role="group" aria-label="Quién reparte" className="la-gente">
      {gente.map((g) => {
        const { texto, sobra, apremia } = loQueDiceDe(g);
        return (
          <button
            key={g.salidaId}
            type="button"
            aria-label={`${g.nombre}: ${texto}${sobra}`}
            onClick={() => {
              if (g.porDar > 0) hacer.alDarleElCambio(g);
              else hacer.alVerlo(g);
            }}
            className={apremia ? 'trae' : undefined}
          >
            <Avatar nombre={g.nombre} lado={32} />
            <span className="lo-que-dice">
              <span className="quien-es">{g.nombre}</span>
              <small>
                {texto}
                {sobra !== '' && <span className="de-cambio">{sobra}</span>}
              </small>
            </span>
          </button>
        );
      })}
    </span>
  );
}

/** En el comandero, encima de la lista: lo que lleva quien está dentro. */
export function LoQueLlevoYo({
  mio,
  alSeguir,
}: {
  readonly mio: LoQueLlevaUnaPersona;
  readonly alSeguir: () => void;
}) {
  const conPedidos = mio.enLaCalle > 0;
  return (
    <button
      type="button"
      aria-pressed={conPedidos}
      onClick={alSeguir}
      className="fila-que-se-elige mb-2 shrink-0"
    >
      <span className={`icono-de-color ${conPedidos ? 'naranja' : 'verde'}`}>
        {conPedidos ? <IconoMoto size={20} aria-hidden /> : <IconoCajon size={20} aria-hidden />}
      </span>
      <span className="de-que">
        {conPedidos
          ? `Llevas ${mio.enLaCalle === 1 ? '1 pedido' : `${String(mio.enLaCalle)} pedidos`}`
          : `Llevas ${eurosConSimbolo(mio.tieneQueEntregar)} de la caja`}
        <small>{conPedidos ? 'Seguir con el reparto' : 'Entrégalo cuando acabes'}</small>
      </span>
      <IconoFlechaDerecha size={18} aria-hidden />
    </button>
  );
}
