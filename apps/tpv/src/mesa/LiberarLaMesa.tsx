import { useState } from 'react';
import { IconoAtencion } from '@estook/iconos';
import { Boton } from '@estook/ui';
import type { LaMesa } from '../datos/tipos.ts';
import {
  loQueQuedaEnPalabras,
  loQueQuedaPorServirEnLaMesa,
  quedaAlgoPorServir,
} from '../logica/loQueQuedaPorServir.ts';
import { guardarBorrador } from '../logica/comanda.ts';

/** Lo que se le manda a la API al liberar (0170): sin nada, si no queda nada por servir. */
export interface ComoSeLibera {
  readonly ya_servido?: true;
  readonly con_lo_pendiente?: 'sigue' | 'anula';
}

/**
 * **Liberar la mesa** (0167), **preguntando si queda algo por servir** (Richi, 7-dic: «hay platos
 * pendientes, ¿seguro que desea liberar la mesa?», 0170).
 *
 * Sin nada pendiente, un toque, como siempre. Con algo pendiente, la lista (solo lo que toca: sin
 * mandar, un pase sin marchar, en cocina, bebidas sin servir) y tres salidas:
 *
 *   · **No, sigue abierta**: la principal. Mejor confundirse y no liberarla.
 *   · **Ya está servido · liberar**: si lo único pendiente es lo que la sala puede marcar servido (la
 *     bebida, y la cocina donde la sala lo marca). Se marca servido y se libera.
 *   · **Liberar igualmente**: y, si hay algo en cocina o en la barra, qué se hace con ello: que lo
 *     sigan (se lo llevan: los pases que esperan se marchan) o que lo anulen (ya no lo quieren). Lo
 *     sin mandar se quita siempre: no ha ido a ningún sitio.
 *
 * Con una API de antes, que no entiende la pregunta, se libera como hasta hoy.
 */
export function LiberarLaMesa({
  titulo,
  cuentaId,
  mesa,
  sinMandarAqui,
  laSalaMarcaLaCocina,
  conLaApiNueva,
  haciendo,
  alLiberar,
  alVolver,
}: {
  readonly titulo: string;
  readonly cuentaId: string;
  /** Sin ella (aún leyéndose), se libera como hasta hoy: la API pregunta si queda algo. */
  readonly mesa: LaMesa | undefined;
  readonly sinMandarAqui: number;
  readonly laSalaMarcaLaCocina: boolean;
  readonly conLaApiNueva: boolean;
  readonly haciendo: boolean;
  readonly alLiberar: (como: ComoSeLibera) => void;
  readonly alVolver: () => void;
}) {
  const [conLaCocina, setConLaCocina] = useState(false);
  const queda = mesa === undefined ? null : loQueQuedaPorServirEnLaMesa(mesa, sinMandarAqui);
  const liberar = (como: ComoSeLibera) => {
    // Lo apuntado en este aparato sin mandar se va con la mesa (la API lo quita de la cuenta).
    if (sinMandarAqui > 0) guardarBorrador(cuentaId, []);
    alLiberar(conLaApiNueva ? como : {});
  };

  if (queda === null || !quedaAlgoPorServir(queda)) {
    return (
      <div className="flex flex-col gap-e4">
        <p>
          La mesa queda libre en el plano. Liberarla no hace ningún ticket: cada cobro ya tiene el
          suyo.
        </p>
        <div className="flex flex-wrap justify-end gap-e2">
          <Boton tono="texto" onClick={alVolver}>
            Volver
          </Boton>
          <Boton
            tono="principal"
            cargando={haciendo}
            onClick={() => {
              liberar({});
            }}
          >
            Liberar la mesa
          </Boton>
        </div>
      </div>
    );
  }

  const enCocinaOBarra = queda.porMarchar.length > 0 || queda.enCocina > 0 || queda.bebidas > 0;
  // «Ya está servido»: nada sin mandar ni sin marchar, y la cocina solo si la sala la marca aquí.
  const sePuedeDarPorServido =
    conLaApiNueva &&
    queda.sinMandar === 0 &&
    queda.porMarchar.length === 0 &&
    (queda.enCocina === 0 || laSalaMarcaLaCocina);

  if (conLaCocina) {
    return (
      <div className="flex flex-col gap-e4">
        <p className="font-bold">¿Y lo que falta en cocina y en la barra?</p>
        <div className="flex flex-col gap-e2">
          <button
            type="button"
            disabled={haciendo}
            onClick={() => {
              liberar({ con_lo_pendiente: 'sigue' });
            }}
            className="flex min-h-toque-cocina flex-col items-start justify-center gap-[2px] rounded-grande bg-superficie px-e4 py-e3 text-left disabled:opacity-50"
          >
            <span className="font-bold">Que lo sigan haciendo</span>
            <span className="text-secundario text-texto-suave">
              Se lo llevan: lo que espera se marcha ya a la cocina.
            </span>
          </button>
          <button
            type="button"
            disabled={haciendo}
            onClick={() => {
              liberar({ con_lo_pendiente: 'anula' });
            }}
            className="flex min-h-toque-cocina flex-col items-start justify-center gap-[2px] rounded-grande bg-superficie px-e4 py-e3 text-left disabled:opacity-50"
          >
            <span className="font-bold text-mal">Que lo anulen</span>
            <span className="text-secundario text-texto-suave">
              Ya no lo quieren: sale «ANULADO · mesa liberada» en papel. Si lo pagaron, se devuelve
              desde Tickets.
            </span>
          </button>
        </div>
        <div className="flex flex-wrap justify-end gap-e2">
          <Boton
            tono="texto"
            onClick={() => {
              setConLaCocina(false);
            }}
          >
            Volver
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-e4">
      <div
        role="alert"
        className="flex flex-col gap-e2 rounded-grande bg-atencion-suave px-e4 py-e3 text-atencion"
      >
        <p className="flex items-center gap-e2 font-bold">
          <IconoAtencion size={20} aria-hidden className="shrink-0" />
          {titulo} tiene cosas por servir
        </p>
        <ul className="flex flex-col gap-[4px] pl-[28px] font-semibold">
          {loQueQuedaEnPalabras(queda).map((linea) => (
            <li key={linea} className="list-disc">
              {linea}
            </li>
          ))}
        </ul>
      </div>
      <p className="font-semibold">¿Seguro que quieres liberarla?</p>
      <div className="flex flex-wrap justify-end gap-e2">
        <Boton
          tono="texto"
          cargando={haciendo && !enCocinaOBarra}
          onClick={() => {
            if (enCocinaOBarra && conLaApiNueva) setConLaCocina(true);
            else liberar({ con_lo_pendiente: 'sigue' });
          }}
        >
          <span className="text-mal">Liberar igualmente</span>
        </Boton>
        {sePuedeDarPorServido && (
          <Boton
            cargando={haciendo}
            onClick={() => {
              liberar({ ya_servido: true });
            }}
          >
            Ya está servido · liberar
          </Boton>
        )}
        <Boton tono="principal" onClick={alVolver}>
          No, sigue abierta
        </Boton>
      </div>
    </div>
  );
}
