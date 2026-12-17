import { useState } from 'react';
import { TOPES_DE_LA_DOSIS } from '@estook/dominio';
import { ErrorEnCristiano, type ErrorDeLaApi } from '../Aviso.tsx';
import { Boton } from '../Boton.tsx';
import { CAJA } from '../Campo.tsx';
import { Cargando } from '../Cargando.tsx';
import { Hoja } from '../Hoja.tsx';
import { clases } from '../../clases.ts';
import { usarLectura, type ClienteDeFacturas } from '../../ganchos/usarLectura.ts';
import { Etiqueta, elNumero } from './piezas.tsx';

export interface LasDosisDeLaCasa {
  readonly copaMl: number;
  readonly copaDeVinoMl: number;
  readonly cafeG: number;
}

/** Leer las dosis de la casa, para el botón «Dosis de las copas · 50 ml». */
export function usarLasDosisDeLaCasa(cliente: ClienteDeFacturas) {
  return usarLectura(
    () => cliente.consultar<LasDosisDeLaCasa>('las_dosis_de_la_casa'),
    'las_dosis_de_la_casa',
  );
}

/** «Dosis de las copas · 50 ml»: el texto del botón, con la de la casa si ya se sabe. */
export function elTextoDeLasDosis(dosis: LasDosisDeLaCasa | undefined): string {
  return dosis === undefined
    ? 'Dosis de las copas'
    : `Dosis de las copas · ${String(dosis.copaMl)} ml`;
}

/**
 * **Dosis de las copas** (0190, la parte 3; la maqueta, el pie de «Tipos de bebida»): lo que lleva la
 * copa de la casa y la copa de vino. Cambiarla cambia lo que cuesta y lo que baja del almacén **en
 * todas las copas que usan la de la casa** (las que tienen la suya, no).
 */
export function DosisDeLasCopas({
  cliente,
  alCerrar,
  alCambiadas,
}: {
  readonly cliente: ClienteDeFacturas;
  readonly alCerrar: () => void;
  readonly alCambiadas?: () => Promise<void> | void;
}) {
  const lectura = usarLasDosisDeLaCasa(cliente);
  const [copa, setCopa] = useState<string | null>(null);
  const [vino, setVino] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const dosis = lectura.datos;

  const valida = (escrito: string | null, deAntes: number | undefined) => {
    const n = escrito === null ? (deAntes ?? null) : elNumero(escrito);
    return n !== null &&
      Number.isInteger(n) &&
      n >= TOPES_DE_LA_DOSIS.minimoMl &&
      n <= TOPES_DE_LA_DOSIS.maximoMl
      ? n
      : null;
  };
  const copaMl = valida(copa, dosis?.copaMl);
  const vinoMl = valida(vino, dosis?.copaDeVinoMl);
  const cambia =
    dosis !== undefined &&
    copaMl !== null &&
    vinoMl !== null &&
    (copaMl !== dosis.copaMl || vinoMl !== dosis.copaDeVinoMl);

  async function guardar() {
    if (!cambia) return;
    setGuardando(true);
    setError(null);
    const respuesta = await cliente.ejecutar('cambiar_las_dosis', {
      copa_ml: copaMl,
      copa_de_vino_ml: vinoMl,
    });
    setGuardando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await alCambiadas?.();
    alCerrar();
  }

  return (
    <Hoja
      abierta
      ajustada
      alCerrar={alCerrar}
      titulo="Dosis de las copas"
      pie={
        <Boton
          tono="principal"
          ancho
          disabled={!cambia}
          cargando={guardando}
          textoCargando="Guardando"
          onClick={() => void guardar()}
        >
          Guardar las dosis
        </Boton>
      }
    >
      <div className="flex flex-col gap-e4 pt-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        {dosis === undefined ? (
          lectura.error === null ? (
            <Cargando que="las dosis" />
          ) : (
            <ErrorEnCristiano error={lectura.error} />
          )
        ) : (
          <>
            <Dosis
              id="dosis-de-la-copa"
              etiqueta="La copa de la casa"
              valor={copa ?? String(dosis.copaMl)}
              mal={copaMl === null}
              alCambiar={setCopa}
            />
            <Dosis
              id="dosis-de-la-copa-de-vino"
              etiqueta="La copa de vino"
              valor={vino ?? String(dosis.copaDeVinoMl)}
              mal={vinoMl === null}
              alCambiar={setVino}
            />
            <p className="m-0 text-secundario text-texto-suave">
              Cambia lo que cuesta y lo que baja del almacén en las copas con la de la casa. La del
              café se cambia en tus cafés.
            </p>
          </>
        )}
      </div>
    </Hoja>
  );
}

function Dosis({
  id,
  etiqueta,
  valor,
  mal,
  alCambiar,
}: {
  readonly id: string;
  readonly etiqueta: string;
  readonly valor: string;
  readonly mal: boolean;
  readonly alCambiar: (valor: string) => void;
}) {
  return (
    <div>
      <Etiqueta htmlFor={id}>{etiqueta}</Etiqueta>
      <div className="flex items-center gap-e2">
        <input
          id={id}
          inputMode="numeric"
          value={valor}
          aria-invalid={mal || undefined}
          className={clases(CAJA, 'max-w-[8rem]', mal && 'border-mal')}
          onChange={(e) => {
            alCambiar(e.target.value);
          }}
        />
        <span className="text-secundario font-semibold text-texto-suave">ml</span>
      </div>
      {mal && (
        <p className="mt-e1 text-secundario text-mal">
          De {TOPES_DE_LA_DOSIS.minimoMl} a {TOPES_DE_LA_DOSIS.maximoMl} ml, sin decimales.
        </p>
      )}
    </div>
  );
}
