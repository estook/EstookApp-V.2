import type { ReactNode } from 'react';

/**
 * El teclado de cifras de Estook TPV: el del PIN, el del código para vincular y el del
 * encargado que aprueba. Grande, para el dedo con prisa (toques de 48 px o más en la caja,
 * Anexo 11.12), y también con el teclado de un ordenador.
 */
export function Teclado({
  alTeclear,
  alBorrar,
  extra,
  ocupado = false,
}: {
  readonly alTeclear: (cifra: string) => void;
  readonly alBorrar: () => void;
  /** Lo que va a la izquierda del 0: escanear el QR, o nada. */
  readonly extra?: ReactNode;
  readonly ocupado?: boolean;
  readonly redondo?: boolean;
}) {
  // El cristal (0162, entrega 4): teclas de relieve, la cifra grande y fina, y el naranja al tocar.
  // Con `redondo` o sin él, la misma forma: la de la maqueta.
  const tecla = (cifra: string) => (
    <button
      key={cifra}
      type="button"
      disabled={ocupado}
      onClick={() => {
        alTeclear(cifra);
      }}
      className="relieve h-[62px] rounded-[18px] letra-[26px] font-semibold tabular-nums text-texto active:bg-[var(--naranja-tinte)] disabled:opacity-60 md:h-[70px]"
    >
      {cifra}
    </button>
  );
  return (
    <div className="mx-auto grid w-full max-w-[max(25rem,calc(25rem*var(--escala)))] grid-cols-3 gap-[10px]">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(tecla)}
      {extra ?? <span />}
      {tecla('0')}
      <button
        type="button"
        aria-label="Borrar"
        disabled={ocupado}
        onClick={alBorrar}
        className="flex h-[62px] items-center justify-center rounded-[18px] text-texto-tenue active:bg-[var(--naranja-tinte)] disabled:opacity-60 md:h-[70px]"
      >
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 5H9l-6 7 6 7h12V5z" />
          <path d="M17 9l-6 6M11 9l6 6" />
        </svg>
      </button>
    </div>
  );
}

/** Los puntos de lo tecleado: «2 de 6 cifras», sin enseñar ninguna. */
export function Puntos({ tecleadas, de }: { readonly tecleadas: number; readonly de: number }) {
  return (
    <div
      className="flex justify-center gap-[14px]"
      role="img"
      aria-label={`${String(tecleadas)} de ${String(de)} cifras`}
    >
      {Array.from({ length: de }, (_, i) => (
        <span
          key={i}
          className={[
            'size-4 rounded-redondo',
            i < tecleadas
              ? 'bg-naranja shadow-[0_0_12px_rgba(255,122,0,0.6)]'
              : 'border-2 border-[var(--linea-vidrio-fuerte)]',
          ].join(' ')}
        />
      ))}
    </div>
  );
}
