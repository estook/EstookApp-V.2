import { IconoInicio } from '@estook/iconos';
import { clases } from '../clases.ts';
import { IMAGENES_DE_MARCA } from './Marca.tsx';

/** Las plataformas de reparto que tienen sitio en Estook. */
export type PlataformaDeReparto = 'uber_eats' | 'glovo' | 'just_eat';

export interface LogoDePlataformaProps {
  readonly id: PlataformaDeReparto;
  /** El lado, en píxeles. */
  readonly tam?: number;
  /** Más flojo: la que todavía no se puede usar. */
  readonly apagado?: boolean;
  readonly className?: string;
}

/** El fondo de cada logo, que se ve mientras llega la imagen: así no parpadea en blanco. */
const EL_FONDO = { uber_eats: 'bg-black', glovo: 'bg-[#ffce14]' } as const;
const LA_IMAGEN = {
  uber_eats: IMAGENES_DE_MARCA.uberEats,
  glovo: IMAGENES_DE_MARCA.glovo,
} as const;

/**
 * **El logo de cada plataforma**, el mismo en la app y en la caja (0264). El de Uber Eats y el de
 * Glovo son los suyos de verdad, los que dio Richi el 31-dic; antes eran letras que se les parecían,
 * escritas en tres sitios. El de Just Eat sigue dibujado: sale solo en «Próximamente» y no hay
 * original. Va siempre al lado de su nombre, así que no se lee dos veces.
 */
export function LogoDePlataforma({
  id,
  tam = 34,
  apagado = false,
  className,
}: LogoDePlataformaProps) {
  const lado = { width: tam, height: tam, borderRadius: tam * 0.3 };
  const base = clases(
    'shrink-0 shadow-[0_0_0_1px_rgba(255,255,255,0.08)]',
    apagado && 'opacity-70 saturate-[0.55]',
    className,
  );
  if (id === 'just_eat') {
    return (
      <span
        aria-hidden
        className={clases(
          'grid place-items-center content-center bg-[#ff8000] text-center font-extrabold leading-[0.95] tracking-[-0.03em] text-white',
          base,
        )}
        style={{ ...lado, fontSize: tam * 0.22 }}
      >
        <IconoInicio size={tam * 0.4} aria-hidden className="mb-[2px]" />
        Just Eat
      </span>
    );
  }
  return (
    <img
      src={LA_IMAGEN[id]}
      alt=""
      aria-hidden
      width={tam}
      height={tam}
      decoding="async"
      draggable={false}
      className={clases('block object-cover', EL_FONDO[id], base)}
      style={lado}
    />
  );
}
