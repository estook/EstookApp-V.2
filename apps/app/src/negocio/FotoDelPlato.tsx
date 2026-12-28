import { IconoCubiertos } from '@estook/iconos';

/** La foto de un plato o, si no tiene, unos cubiertos en su sitio: todos miden lo mismo. */
export function FotoDelPlato({ foto }: { readonly foto: string | null }) {
  return foto === null ? (
    <span className="foto sin-foto" aria-hidden>
      <IconoCubiertos size={18} />
    </span>
  ) : (
    <img className="foto" src={foto} alt="" loading="lazy" />
  );
}
