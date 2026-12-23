import { useEffect, useState } from 'react';
import { laClaveConLaCaja, laHuellaDeLaLlave } from '@estook/dominio';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import type { ElAparatoPorDentro } from '../datos/tipos.ts';
import { laCajaConLaQueHabla } from '../logica/quienLlegaALaCaja.ts';
import {
  conocerLaCaja,
  elPermisoDeChrome,
  probarLaCaja,
  type LaCajaDelAparato,
} from '../sinInternet/laCaja.ts';

/**
 * **La caja de centro, desde cada aparato** (T5 · 2 · 2, decisión 0123): con lo que dice el
 * latido (o lo guardado, sin internet), el aparato sabe dónde está la caja; y cada minuto mira
 * si llega a ella, para que Aparatos lo enseñe antes de que falte internet.
 *
 * Si Chrome aún no ha dado el permiso de red local, no se prueba: probar es lo que hace que
 * Chrome pregunte, y eso lo decide quien toca «Seguir» en el plano (`LaFranjaDeLaCaja`).
 */
const CADA = 60_000;

/**
 * **Dentro de la propia caja** (M20C · 2, 0157): su pantalla le habla por dentro, y la clave sale de
 * su propia llave. Así cobra sin internet aunque la caja aún no escuche en el wifi del local, **y aunque
 * la caja de centro sea otra** (0211): con la clave de la otra no se abriría lo suyo, y no cobraría.
 */
function usarLaCajaPorDentro(aparato: ElAparatoPorDentro | undefined, llave: string) {
  const [porDentro, setPorDentro] = useState<LaCajaDelAparato | null>(null);
  const terminalId = aparato?.terminalId ?? null;
  const esLaCaja = aparato?.funcion === 'caja' && laCajaParaWindows() !== null;
  useEffect(() => {
    if (!esLaCaja || terminalId === null) {
      setPorDentro(null);
      return undefined;
    }
    let vigente = true;
    void laHuellaDeLaLlave(llave)
      .then((huella) => laClaveConLaCaja(huella, terminalId))
      .then((clave) => {
        if (vigente) setPorDentro({ direcciones: [], clave });
      });
    return () => {
      vigente = false;
    };
  }, [esLaCaja, terminalId, llave]);
  return porDentro;
}

export function usarLaCajaDeCentro(aparato: ElAparatoPorDentro | undefined, llave: string): void {
  const terminalId = aparato?.terminalId ?? null;
  const porDentro = usarLaCajaPorDentro(aparato, llave);
  // En texto: así un latido que dice lo mismo no vuelve a empezar nada.
  const elCentro = laCajaConLaQueHabla<LaCajaDelAparato>(porDentro, aparato?.elCentro);
  const clave = elCentro === null ? null : JSON.stringify(elCentro);

  useEffect(() => {
    if (terminalId === null) return undefined;
    conocerLaCaja(clave === null ? null : (JSON.parse(clave) as LaCajaDelAparato), terminalId);
    if (clave === null) return undefined;
    const mirar = () => {
      void elPermisoDeChrome().then((permiso) => {
        if (permiso === 'concedido' || permiso === 'no_hay') void probarLaCaja();
      });
    };
    mirar();
    const reloj = window.setInterval(mirar, CADA);
    return () => {
      window.clearInterval(reloj);
    };
  }, [clave, terminalId]);
}
