import type { CSSProperties } from 'react';
import type { FormaDeMesa } from '@estook/dominio';
import type { CosaDibujada } from '../datos/tipos.ts';
import { usarElSitio } from '../ganchos/usarElSitio.ts';
import { usarElTextoQueCabe } from '../ganchos/usarElTextoQueCabe.ts';

/**
 * **Cómo se pinta lo dibujado** (T2, Anexo 11.9): lo mismo en el plano del servicio y en
 * el editor, para que una mesa no salga en otro sitio del que se puso. Todo en tanto por
 * ciento del plano (16:10), así que se ve igual en la caja, en la tablet y en una pantalla
 * de cocina; y el giro, alrededor de su centro. El sitio, en `elLienzo.ts`; en el plano del
 * servicio, repartido para llenar la pantalla (`ganchos/usarElSitio.ts`).
 */

/** Lo de dentro, derecho aunque la mesa esté girada: el número se lee siempre. */
export function enderezar(giro: number): CSSProperties | undefined {
  return giro === 0 ? undefined : { transform: `rotate(${String(-giro)}deg)` };
}

/** Redonda, ovalada y el taburete, con su curva; las demás, rectas con la esquina suave. */
export function redondeoDeLaForma(forma: FormaDeMesa): string {
  return forma === 'redonda' || forma === 'ovalada' || forma === 'taburete'
    ? 'rounded-redondo'
    : 'rounded-mayor';
}

/** Lo que hay en la sala y no se abre, pintado (sin tocarse en el plano del servicio). */
export function CosaEnElPlano({
  cosa,
  marcada = false,
}: {
  readonly cosa: CosaDibujada;
  readonly marcada?: boolean;
}) {
  const sitio = usarElSitio(cosa);
  return (
    <div
      aria-hidden="true"
      style={sitio}
      className={[
        'pointer-events-none absolute flex items-center justify-center overflow-hidden',
        COMO_SE_VE_LA_COSA[cosa.tipo],
        marcada ? 'outline outline-[3px] outline-naranja' : '',
      ].join(' ')}
    >
      {(cosa.tipo === 'barra' || cosa.tipo === 'texto') && (
        <LoQuePone texto={loQuePoneLaCosa(cosa)} giro={cosa.giro} />
      )}
    </div>
  );
}

/** «BARRA», o lo que pone el texto. */
export function loQuePoneLaCosa(cosa: Pick<CosaDibujada, 'tipo' | 'texto'>): string {
  return cosa.tipo === 'barra' ? 'Barra' : (cosa.texto ?? 'Texto');
}

/**
 * **Lo que pone, siempre dentro** (Richi, 6-dic: «mira el texto, se sale»): derecho aunque la cosa
 * esté girada, y encogido lo justo para caber en su caja, sin «…» ni salirse. El mismo en el plano
 * del servicio y en el editor.
 */
export function LoQuePone({ texto, giro }: { readonly texto: string; readonly giro: number }) {
  const { caja, texto: elTexto } = usarElTextoQueCabe(`${texto}|${String(giro)}`);
  return (
    <div
      ref={caja}
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
    >
      <span
        ref={elTexto}
        style={enderezar(giro)}
        className="whitespace-nowrap text-etiqueta font-bold uppercase tracking-[0.12em] text-texto-tenue"
      >
        {texto}
      </span>
    </div>
  );
}

/** Cómo se ve cada cosa de la sala: lo mismo en el plano del servicio y en el editor. */
export const COMO_SE_VE_LA_COSA: Readonly<Record<CosaDibujada['tipo'], string>> = {
  // La barra y la columna, de cristal como las mesas (el repaso del 6-dic): se ven, sin pesar.
  barra:
    'rounded-[10px] border-[1.5px] border-[var(--linea-vidrio-fuerte)] bg-[var(--relieve-fuerte)]',
  pared: 'rounded-[2px] bg-borde-fuerte',
  columna:
    'rounded-[5px] border-[1.5px] border-[var(--linea-vidrio-fuerte)] bg-[var(--relieve-fuerte)]',
  puerta: 'rounded-t-redondo border-2 border-dashed border-borde-fuerte',
  planta: 'rounded-redondo bg-bien-suave border-2 border-bien',
  texto: 'bg-transparent',
};
