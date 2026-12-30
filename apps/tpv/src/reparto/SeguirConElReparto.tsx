import { IconoFlechaDerecha, IconoMoto } from '@estook/iconos';

/** En la pantalla del PIN: quien estaba repartiendo con este aparato sigue sin teclear nada (0255). */
export function SeguirConElReparto({
  nombre,
  alSeguir,
}: {
  readonly nombre: string;
  readonly alSeguir: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alSeguir}
      className="fila-que-se-elige !bg-[var(--menu-opaco)] text-texto shadow-s3"
    >
      <span className="icono-de-color naranja">
        <IconoMoto size={20} aria-hidden />
      </span>
      <span className="de-que">
        Reparto de {nombre}
        <small>Seguir con el reparto</small>
      </span>
      <IconoFlechaDerecha size={18} aria-hidden />
    </button>
  );
}
