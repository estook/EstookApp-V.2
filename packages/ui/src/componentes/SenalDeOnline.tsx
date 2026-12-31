import { IconoParaLlevar } from '@estook/iconos';

/**
 * **La señal de los pedidos online** (0262): la bolsa naranja, la misma en Estook y en Estook TPV. Va donde
 * Uber Eats y Glovo llevan su logo. No dice nada a quien no ve: el nombre va siempre al lado.
 */
export function SenalDeOnline({ tam }: { readonly tam: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center bg-[linear-gradient(145deg,#ff9a3d,#f06a00)] text-[#1d0c00]"
      style={{ width: tam, height: tam, borderRadius: tam * 0.3 }}
    >
      <IconoParaLlevar size={tam * 0.62} />
    </span>
  );
}
