import { useState } from 'react';
import type { LoDeLlevar } from '../datos/tipos.ts';
import {
  acomodarLaMitad,
  AL_EMPEZAR,
  comoVaElReparto,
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
  const enLaCalle = esperan.filter((p) => comoVaElReparto(p) === 'en_la_calle');
  // Lo que ha vuelto sin entregar va lo primero (0255): alguien tiene que decidir.
  const noEntregados = esperan.filter((p) => comoVaElReparto(p) === 'ha_vuelto');
  const de = (m: Mitad) => {
    const suyos = esperan.filter((p) => suMitad(p) === m && comoVaElReparto(p) === 'en_el_local');
    // Lo del local primero: lo de una plataforma solo espera a su repartidor.
    return [
      ...noEntregados.filter((p) => suMitad(p) === m),
      ...suyos.filter((p) => (p.plataforma ?? null) === null),
      ...suyos.filter((p) => (p.plataforma ?? null) !== null),
    ];
  };
  const porAceptar =
    (lo.uber?.tienda == null ? 0 : lo.uber.nuevos.length) +
    (lo.glovo?.tienda == null ? 0 : lo.glovo.nuevos.length) +
    (lo.online?.nuevos.length ?? 0);
  return {
    programados,
    enCurso,
    /** Lo que hay que hacer en cada mitad. Lo que va por la calle, aparte: ya no hay nada que hacer. */
    recoger: de('recoger'),
    repartir: de('repartir'),
    noEntregados,
    enLaCalle: enLaCalle.sort((a, b) =>
      (a.llegaALas ?? a.saleALas).localeCompare(b.llegaALas ?? b.saleALas),
    ),
    porAceptar,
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
    // Con algo por la calle sigue teniendo su sitio, aunque no quede nada por sacar.
    repartir: (listas?.repartir.length ?? 0) + (listas?.enLaCalle.length ?? 0),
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
