import { inicialesDe } from '@estook/dominio';

/** Los colores de las iniciales: cada persona el suyo, siempre el mismo (maqueta del 4-dic). */
const LOS_DEGRADADOS = [
  'linear-gradient(135deg, #ff9a3d, #e0620a)',
  'linear-gradient(135deg, #9a7cf0, #6a4bc4)',
  'linear-gradient(135deg, #3ec6c8, #0f7a94)',
  'linear-gradient(135deg, #f6c453, #c98a12)',
  'linear-gradient(135deg, #5fd39a, #17864c)',
  'linear-gradient(135deg, #f58bb0, #d0346c)',
] as const;

/** Sus iniciales en su círculo de color, el mismo en la barra, en «Tú» y en la entrada. */
export function Avatar({
  nombre,
  iniciales,
  lado = 30,
}: {
  readonly nombre: string;
  /** Las que ya trae la API («AB»); sin ellas, las del nombre. */
  readonly iniciales?: string;
  readonly lado?: number;
}) {
  let suma = 0;
  for (const letra of nombre) suma = (suma * 31 + letra.charCodeAt(0)) % 997;
  const degradado = LOS_DEGRADADOS[suma % LOS_DEGRADADOS.length] ?? LOS_DEGRADADOS[0];
  // El dorado lleva la letra oscura, como en la maqueta; los demás, blanca.
  const oscura = degradado === LOS_DEGRADADOS[3];
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-redondo font-extrabold tracking-[0.02em]"
      style={{
        width: lado,
        height: lado,
        fontSize: lado * 0.37,
        backgroundImage: degradado,
        color: oscura ? '#2a1a00' : '#ffffff',
      }}
    >
      {iniciales ?? inicialesDe(nombre)}
    </span>
  );
}
