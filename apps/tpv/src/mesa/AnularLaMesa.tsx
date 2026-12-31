import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { esUnSuplementoDelPedido } from '@estook/dominio';
import { IconoAgotado, IconoEquipo } from '@estook/iconos';
import { ErrorEnCristiano, Hoja } from '@estook/ui';
import type { LaCartaDeLaSala, LaMesa } from '../datos/tipos.ts';
import { comoSeVenLosPlatos } from '../logica/comoSeVeElPlato.ts';
import {
  comoSeManda,
  cuantasHechas,
  elMotivoDicho,
  lasQueVienenHechas,
  losMotivosDeAnular,
  losQuePudieronHacerse,
  type LoHechoQueSeManda,
  SE_FUERON_SIN_PAGAR,
} from '../logica/loHecho.ts';
import { comensales, eurosConSimbolo } from '../logica/texto.ts';
import { CerrarLaCara } from './LaCabeceraDelPlato.tsx';
import { ElBotonQueQuita, LaListaDeLoHecho, PorQue } from './LoHecho.tsx';

/** Las fotos de la cabecera: las primeras, que más no se distinguen. */
const FOTOS_EN_LA_CABECERA = 5;

/**
 * **Anular la mesa** (0199, 27; maqueta aprobada el 22-dic): por qué, en un botón, y se tocan las fotos de lo
 * que estaba hecho. Lo que ya salió viene encendido; «Se fueron sin pagar» lo enciende todo. Lo hecho va a
 * merma, «Hecho y no cobrado»; sin nada mandado no se pregunta. La anula un jefe, como siempre.
 */
export function AnularLaMesa({
  titulo,
  personas,
  totalCentimos,
  mesa,
  carta,
  motivoPuesto = '',
  haciendo,
  fallo,
  alAnular,
  alCerrar,
}: {
  readonly titulo: string;
  readonly personas: number | null;
  readonly totalCentimos: number;
  readonly mesa: LaMesa | undefined;
  readonly carta: LaCartaDeLaSala | undefined;
  /** Se llega desde «Se fueron sin pagar»: ya puesto. */
  readonly motivoPuesto?: string;
  readonly haciendo: boolean;
  readonly fallo: ErrorDeLaApi | null;
  readonly alAnular: (motivo: string, loHecho: LoHechoQueSeManda) => void;
  readonly alCerrar: () => void;
}) {
  const platos = losQuePudieronHacerse(mesa);
  const [motivo, setMotivo] = useState(motivoPuesto);
  const [escrito, setEscrito] = useState('');
  // Solo lo tocado: lo demás sigue como va la cocina, que puede sacar algo mientras se decide.
  const [tocadas, setTocadas] = useState<ReadonlyMap<string, number>>(new Map());
  const hechas = new Map(
    platos.map((p) => [
      p.id,
      Math.min(
        p.cantidad,
        tocadas.get(p.id) ??
          (motivo === SE_FUERON_SIN_PAGAR ? p.cantidad : (lasQueVienenHechas(p, false) ?? 0)),
      ),
    ]),
  );
  const comoSeVen = comoSeVenLosPlatos(carta);
  const fotos = platos
    .flatMap((p) => comoSeVen.get(p.platoId ?? '')?.miniatura ?? [])
    .slice(0, FOTOS_EN_LA_CABECERA);
  const dicho = elMotivoDicho(motivo, escrito);
  const esMesa = titulo.startsWith('Mesa ');
  const nombre = `Anular ${esMesa ? `la mesa ${titulo.slice(5)}` : titulo}`;
  const hayAlgoMandado = (mesa?.platos ?? []).some(
    (p) => p.estado !== 'sin_mandar' && p.estado !== 'quitado' && !esUnSuplementoDelPedido(p),
  );

  return (
    <Hoja
      abierta
      ajustada
      alCerrar={alCerrar}
      titulo={nombre}
      cabecera={
        <header className="cara-de-la-hoja de-anular">
          <span aria-hidden="true" className="cara-fondo flex">
            {fotos.map((foto) => (
              <img key={foto} src={foto} alt="" className="h-full min-w-0 flex-1 object-cover" />
            ))}
          </span>
          <span className="cara-numero de-anular">
            <IconoAgotado size={24} aria-hidden />
          </span>
          <div className="min-w-0 flex-1 pr-[52px]">
            <h2 className="line-clamp-2 [overflow-wrap:anywhere] letra-[24px] font-extrabold leading-[1.12]">
              {nombre}
            </h2>
            <p className="cara-estado">
              {personas !== null && (
                <>
                  <IconoEquipo size={16} aria-hidden />
                  {comensales(personas)} ·{' '}
                </>
              )}
              {eurosConSimbolo(totalCentimos)}
            </p>
          </div>
          <CerrarLaCara alCerrar={alCerrar} />
        </header>
      }
      pie={
        <ElBotonQueQuita
          texto={esMesa ? 'Anular la mesa' : 'Anular el pedido'}
          aMerma={cuantasHechas(hechas)}
          // Sin saber qué hay en la mesa no se anula: no se sabría qué estaba hecho.
          apagado={dicho === null || mesa === undefined}
          haciendo={haciendo}
          alPulsar={() => {
            if (dicho !== null) alAnular(dicho, comoSeManda(hechas));
          }}
        />
      }
    >
      <div className="flex flex-col gap-[18px] pt-e4">
        <PorQue
          motivos={losMotivosDeAnular(hayAlgoMandado)}
          elegido={motivo}
          escrito={escrito}
          alElegir={(m) => {
            setMotivo(m);
            if (m === SE_FUERON_SIN_PAGAR) setTocadas(new Map());
          }}
          alEscribir={setEscrito}
        />
        {platos.length > 0 && (
          <LaListaDeLoHecho
            platos={platos}
            hechas={hechas}
            comoSeVen={comoSeVen}
            alCambiar={setTocadas}
          />
        )}
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
      </div>
    </Hoja>
  );
}
