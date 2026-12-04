import { useState } from 'react';
import { elDestinoDeLaLinea, esElPan } from '@estook/dominio';
import type { LaMesa, PaginaDeLaSala, PlatoDeLaSala } from '../datos/tipos.ts';
import {
  anadirConLoElegido,
  anadirConNota,
  anadirPlato,
  type Borrador,
} from '../logica/comanda.ts';
import { elPaseDeFabrica } from '../logica/laCuenta.ts';
import { elNumeroDelPase, laPestanaDelPase, type PestanaDelPase } from '../logica/losPases.ts';
import { usarElAvisoDeAlergia } from './usarElAvisoDeAlergia.tsx';
import { LoQueSeElige } from '../mesa/LoQueSeElige.tsx';
import { LoDelProducto } from '../mesa/LoDelProducto.tsx';

/**
 * **Pedir un plato**, lo mismo en la mesa de cristal (0162) y en la venta rápida:
 *
 * - **Lo que se toca va al pase marcado**, y el pase lo elige el camarero (Richi, 28-oct). Con
 *   «Bebidas» marcada, la comida va al pase que toca y se marca ese pase (0163).
 * - **Con alergia en la mesa** (0117), la sala avisa antes de pedir lo que la lleva.
 * - Lo que pregunta algo (sus opciones, o cuánto pesa) abre su hoja; lo demás, un toque.
 * - **Mantener pulsado** abre «Se ha agotado» y pedirlo con una nota.
 * - **«¿Pan para la mesa?»** (0112): uno por comensal, mientras la mesa no tiene pan.
 *
 * Devuelve lo que hace falta para pintar la carta, y `lasHojas`, que se ponen una vez.
 */
export function usarLoQueSePide({
  paginas,
  mesa,
  borrador,
  alCambiarElBorrador,
  marcada,
  alMarcar,
}: {
  readonly paginas: readonly PaginaDeLaSala[];
  readonly mesa: LaMesa;
  readonly borrador: Borrador;
  readonly alCambiarElBorrador: (b: Borrador) => void;
  readonly marcada: PestanaDelPase;
  readonly alMarcar: (p: PestanaDelPase) => void;
}) {
  const [eligiendo, setEligiendo] = useState<PlatoDeLaSala | null>(null);
  const [pulsado, setPulsado] = useState<PlatoDeLaSala | null>(null);
  const alergias = mesa.alergias ?? [];
  const { avisar, elAviso } = usarElAvisoDeAlergia(alergias);

  function comoVa(plato: PlatoDeLaSala) {
    const destino = elDestinoDeLaLinea(plato.quienLoPrepara);
    // Lo de la cocina, al pase marcado; con «Bebidas» marcada, al que toca: el último abierto con
    // algo, o P1 (0163).
    const pase =
      destino !== 'cocina'
        ? null
        : !mesa.porPases
          ? 1
          : (elNumeroDelPase(marcada) ?? elPaseDeFabrica(mesa, borrador));
    return { destino, pase };
  }

  /**
   * Lo añade, y si estaba marcada «Bebidas» y era comida, **marca el pase al que ha ido**: el
   * camarero ve dónde está y, si no es ese, toca otra pestaña.
   */
  function anadir(como: ReturnType<typeof comoVa>, nuevo: Borrador) {
    alCambiarElBorrador(nuevo);
    if (mesa.porPases && marcada === 'bebidas' && como.pase !== null) {
      alMarcar(laPestanaDelPase(como.pase));
    }
  }

  function pedir(plato: PlatoDeLaSala) {
    avisar(plato.nombre, plato.alergenos, () => {
      if ((plato.grupos ?? []).length > 0 || plato.aPeso === true) {
        setEligiendo(plato);
        return;
      }
      const como = comoVa(plato);
      anadir(como, anadirPlato(borrador, plato, como));
    });
  }

  const cuantos = (p: PlatoDeLaSala) =>
    borrador
      .filter((l) => l.platoId === p.id && l.parteDe === null)
      .reduce((n, l) => n + l.cantidad, 0);

  const elPan = paginas.flatMap((g) => g.platos).find((p) => esElPan(p.nombre) && !p.agotado);
  const yaTienePan =
    elPan !== undefined &&
    (borrador.some((l) => l.platoId === elPan.id) ||
      mesa.platos.some((l) => l.platoId === elPan.id && l.estado !== 'quitado'));
  const comensales = mesa.personas ?? 0;
  /** El pan que se ofrece, si la mesa aún no tiene y se sabe cuántos son. */
  const panQueSeOfrece = elPan !== undefined && !yaTienePan && comensales > 0 ? elPan : null;
  function ponerElPan() {
    if (elPan === undefined) return;
    let nuevo = borrador;
    const destino = elDestinoDeLaLinea(elPan.quienLoPrepara);
    for (let i = 0; i < comensales; i += 1) {
      nuevo = anadirPlato(nuevo, elPan, { destino, pase: destino === 'cocina' ? 1 : null });
    }
    alCambiarElBorrador(nuevo);
  }

  const lasHojas = (
    <>
      {eligiendo !== null && (
        <LoQueSeElige
          plato={eligiendo}
          alCerrar={() => {
            setEligiendo(null);
          }}
          alElegir={(elegido) => {
            const plato = eligiendo;
            setEligiendo(null);
            // Lo del plato ya se avisó al tocarlo: aquí, solo lo que añaden sus opciones.
            const deLasOpciones = new Set(elegido.opciones.map((o) => o.id));
            const anaden = (plato.grupos ?? [])
              .flatMap((g) => g.opciones)
              .filter((o) => deLasOpciones.has(o.id))
              .flatMap((o) => o.alergenos ?? [])
              .filter((a) => !plato.alergenos.includes(a));
            avisar(plato.nombre, anaden, () => {
              const como = comoVa(plato);
              anadir(como, anadirConLoElegido(borrador, plato, como, elegido));
            });
          }}
        />
      )}
      {pulsado !== null && (
        <LoDelProducto
          plato={pulsado}
          alCerrar={() => {
            setPulsado(null);
          }}
          alPedirConNota={(nota) => {
            const plato = pulsado;
            avisar(plato.nombre, plato.alergenos, () => {
              const como = comoVa(plato);
              anadir(como, anadirConNota(borrador, plato, como, nota));
            });
          }}
        />
      )}
      {elAviso}
    </>
  );

  return {
    alergias,
    avisar,
    pedir,
    mantener: setPulsado,
    cuantos,
    panQueSeOfrece,
    comensales,
    ponerElPan,
    lasHojas,
  };
}
