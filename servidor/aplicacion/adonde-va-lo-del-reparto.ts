import { elDestinoDeLaLinea } from '@estook/dominio';
import { loQueValeParaElPlato } from './botonera.ts';
import type { Contexto } from './contrato.ts';
import { comoReconocer, laCartaParaReconocer } from './que-plato-es.ts';

/**
 * **A dónde va cada producto de un pedido de Uber Eats o de Glovo** (0217; Richi, 24-dic: «las bebidas
 * no entran en cocina»): a donde ya va ese plato en la sala, la barra, la cocina o nadie. Se reconoce por
 * su identificador de la carta y, si la plataforma no lo dice, por su nombre. **Lo que no se reconoce, a
 * la cocina**: nada se queda sin que alguien lo prepare.
 */
export async function adondeVaLoDelReparto(
  contexto: Contexto,
  localId: string,
  productos: readonly { readonly id?: string | null; readonly nombre: string }[],
): Promise<readonly ('cocina' | 'barra' | 'ninguno')[]> {
  if (productos.length === 0) return [];
  const quienEs = comoReconocer(await laCartaParaReconocer(contexto, localId));
  const deCadaPlato = new Map<string, 'cocina' | 'barra' | 'ninguno'>();
  const destinos: ('cocina' | 'barra' | 'ninguno')[] = [];
  for (const producto of productos) {
    const plato = quienEs(producto.id ?? null, producto.nombre);
    if (plato === null) {
      destinos.push('cocina');
      continue;
    }
    const destino =
      deCadaPlato.get(plato.id) ??
      elDestinoDeLaLinea((await loQueValeParaElPlato(contexto, localId, plato.id)).quienLoPrepara);
    deCadaPlato.set(plato.id, destino);
    destinos.push(destino);
  }
  return destinos;
}
