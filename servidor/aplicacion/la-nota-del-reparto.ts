import type { Contexto } from './contrato.ts';

/**
 * **Lo que la cocina lee de un pedido de Uber Eats o de Glovo** (0216): lo que lleva cada plato, lo que
 * escribió el cliente y su alergia, en la nota del plato; y lo que pidió para todo el pedido, en la nota
 * para la cocina.
 *
 * La nota se cortaba a 200 letras **con la alergia al final**: con muchos extras, la cocina no la veía. Desde
 * la 0186 caben mil; y si aun así no cabe todo, se corta lo demás, se dice con «…», y la alergia sale entera.
 */
const DE_ANTES = 200;
const TOPE = 1000;

/** Cuánto cabe en una nota: antes de migrar la 0186, lo de siempre (lección 225). */
export async function loQueCabeEnUnaNota(contexto: Contexto): Promise<number> {
  const [fila] = await contexto.sql<{ si: boolean }[]>`
    select count(*) = 2 as si from pg_catalog.pg_constraint
     where conname in ('linea_nota_de_mil', 'cuenta_nota_de_mil')
       and conrelid in ('estook.linea_de_cuenta'::regclass, 'estook.cuenta'::regclass)
  `;
  return fila?.si === true ? TOPE : DE_ANTES;
}

function recortar(texto: string, cabe: number): string {
  return texto.length <= cabe ? texto : `${texto.slice(0, Math.max(0, cabe - 1)).trimEnd()}…`;
}

/** La nota de un plato: lo que lleva y lo que pide, y su alergia, que nunca se queda fuera. */
export function laNotaConSuAlergia(
  partes: readonly string[],
  alergia: string | null,
  cabe: number,
): string | null {
  const lleva = partes.join(' · ');
  if (alergia === null) return lleva === '' ? null : recortar(lleva, cabe);
  const laAlergia = recortar(`ALERGIA: ${alergia}`, cabe);
  const queda = cabe - laAlergia.length - 3;
  return lleva === '' || queda < 2 ? laAlergia : `${recortar(lleva, queda)} · ${laAlergia}`;
}

/** Lo que pide el cliente para todo el pedido, para la nota de la cocina. */
export function laNotaDelPedido(notas: string | null, cabe: number): string | null {
  const nota = notas?.trim() ?? '';
  return nota === '' ? null : recortar(nota, cabe);
}
