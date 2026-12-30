import { useState } from 'react';
import type { LoDeLlevar } from '../datos/tipos.ts';
import {
  acomodarLaMitad,
  AL_EMPEZAR,
  lasMitades,
  suMitad,
  type LaMitadALaVista,
  type Mitad,
} from '../llevar/lasFases.ts';
import { lasColumnasDeLlevar } from '../llevar/logica.ts';

/** En el móvil, qué se está mirando. */
export type Pestana = 'nuevos' | 'curso' | 'acabados';

function lasListas(lo: LoDeLlevar | undefined, ahora: number) {
  if (lo === undefined) return null;
  const { programados, enCurso, esperan } = lasColumnasDeLlevar(lo, ahora);
  const de = (m: Mitad) => {
    const suyos = esperan.filter((p) => suMitad(p) === m);
    // Lo del local primero: lo de una plataforma solo espera a su repartidor.
    return [
      ...suyos.filter((p) => (p.plataforma ?? null) === null),
      ...suyos.filter((p) => (p.plataforma ?? null) !== null),
    ];
  };
  const porAceptar =
    (lo.uber?.tienda == null ? 0 : lo.uber.nuevos.length) +
    (lo.glovo?.tienda == null ? 0 : lo.glovo.nuevos.length);
  return {
    programados,
    enCurso,
    recoger: de('recoger'),
    repartir: de('repartir'),
    porAceptar,
    esperan,
  };
}

/** Las listas de cada fase y qué mitad de «Acabados» se ve: lo comparten las pestañas y las columnas. */
export function usarLasFases(
  lo: LoDeLlevar | undefined,
  ahora: number,
  pestana: Pestana,
  tresColumnas: boolean,
) {
  const listas = lasListas(lo, ahora);
  const cuantos = {
    recoger: listas?.recoger.length ?? 0,
    repartir: listas?.repartir.length ?? 0,
  };
  const [antes, setMitad] = useState<LaMitadALaVista>(AL_EMPEZAR);
  const mitad =
    listas === null
      ? antes
      : acomodarLaMitad(antes, cuantos, tresColumnas || pestana === 'acabados');
  // Derivado de lo que se lee: se pone al pintar, sin una vuelta de más (y sin que baile).
  if (mitad !== antes) setMitad(mitad);
  return {
    listas,
    fin: mitad.fin,
    mitades: lasMitades(cuantos, mitad.queda),
    /** Tocar una mitad: la que se había quedado vacía, si se deja, se va. */
    ponerLaMitad: (m: Mitad) => {
      setMitad({ fin: m, queda: mitad.queda === m ? m : null, viendo: cuantos[m] > 0 ? m : null });
    },
  };
}

export type LasFasesDeAhora = ReturnType<typeof usarLasFases>;
