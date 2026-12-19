import { lasSeccionesDeBebidas, soloLoDeLaCarta, type CartaDeBebidas } from '@estook/ui';
import type { PaginaDeLaBotonera } from '../datos/tipos.ts';

/**
 * **Qué secciones del TPV son de bebidas** (0199, parte 2, punto 11), y de qué tipo es cada una en
 * «Bebidas». Sus productos se cambian allí: en «Secciones» salen atenuadas, se ordenan, y al tocarlas
 * se abre ese tipo.
 *
 *   · La que viene de una sección de la carta, lo que sea esa sección (la mayoría manda, 0190).
 *   · La que no (los cafés de siempre, o una hecha aquí), por lo que lleva: si la mitad o más de sus
 *     productos no son de beber, es de comida.
 *   · «Pan y agua» no: la sirve el camarero y lleva también el pan.
 */
export function lasSeccionesQueSonDeBebidas(
  paginas: readonly Pick<PaginaDeLaBotonera, 'id' | 'deLaSeccion' | 'deSiempre' | 'botones'>[],
  laCarta: CartaDeBebidas | undefined,
): ReadonlyMap<string, string> {
  const deBebidas = new Map<string, string>();
  if (laCarta === undefined) return deBebidas;
  const carta = soloLoDeLaCarta(laCarta);
  const tipos = lasSeccionesDeBebidas(carta);
  const seccionDe = new Map(carta.platos.map((p) => [p.id, p.seccionId]));

  for (const pagina of paginas) {
    if (pagina.deSiempre === 'pan') continue;
    const suya = carta.secciones.find((s) => s.nombre === pagina.deLaSeccion);
    if (suya !== undefined) {
      if (tipos.has(suya.id)) deBebidas.set(pagina.id, suya.id);
      continue;
    }
    const cuentas = new Map<string, number>();
    for (const boton of pagina.botones) {
      const seccion = seccionDe.get(boton.platoId) ?? null;
      if (seccion !== null && tipos.has(seccion)) {
        cuentas.set(seccion, (cuentas.get(seccion) ?? 0) + 1);
      }
    }
    const cuantas = [...cuentas.values()].reduce((a, b) => a + b, 0);
    if (cuantas * 2 <= pagina.botones.length) continue;
    const [laQueMas] = [...cuentas].sort((a, b) => b[1] - a[1]);
    if (laQueMas !== undefined) deBebidas.set(pagina.id, laQueMas[0]);
  }
  return deBebidas;
}
