import { useRef, type ReactNode } from 'react';

/** Un botón que abre la cámara (o la galería, en el ordenador) y da la foto del cierre. */
export function FotoDelCierre({
  className,
  children,
  alElegir,
}: {
  readonly className: string;
  readonly children: ReactNode;
  readonly alElegir: (foto: File) => void;
}) {
  const fichero = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={fichero}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Foto del cierre"
        className="hidden"
        onChange={(e) => {
          const elegida = e.currentTarget.files?.[0];
          // Se vacía: elegir la misma foto otra vez tiene que volver a leerla.
          e.currentTarget.value = '';
          if (elegida !== undefined) alElegir(elegida);
        }}
      />
      <button
        type="button"
        className={className}
        onClick={() => {
          fichero.current?.click();
        }}
      >
        {children}
      </button>
    </>
  );
}
