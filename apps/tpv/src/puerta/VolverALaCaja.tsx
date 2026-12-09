import { useEffect } from 'react';

/**
 * **De vuelta de Google, en el navegador de Windows** (0171). La caja para Windows abrió Google en el
 * navegador porque Google no deja entrar dentro de un programa; Google vuelve aquí, y esta página le
 * devuelve la vuelta a la caja con su enlace (`estook-tpv://google?…`). El navegador pregunta si se
 * abre Estook TPV: con «Abrir», la caja sigue sola y esta pestaña ya se puede cerrar.
 *
 * El código que lleva el enlace no sirve sin el verificador, que no ha salido de la caja.
 */
export function VolverALaCaja({ enlace }: { readonly enlace: string }) {
  useEffect(() => {
    window.location.href = enlace;
  }, [enlace]);

  return (
    <main className="flex min-h-pantalla items-center justify-center bg-fondo p-e5 text-texto">
      <section className="flex w-full max-w-[30rem] flex-col gap-e4 rounded-grande bg-superficie p-e6 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-grande bg-naranja text-pantalla font-bold text-sobre-naranja">
          E
        </span>
        <h1 className="text-pantalla font-bold">Volviendo a Estook TPV</h1>
        <p className="text-cuerpo text-texto-suave">
          Si el navegador pregunta si quieres abrir <b className="text-texto">Estook TPV</b>, pulsa{' '}
          <b className="text-texto">Abrir</b>. La caja sigue sola y ya puedes cerrar esta pestaña.
        </p>
        <a
          href={enlace}
          className="flex min-h-toque-cocina items-center justify-center rounded-grande bg-naranja text-seccion font-bold text-sobre-naranja"
        >
          Abrir Estook TPV
        </a>
        <p className="text-secundario text-texto-tenue">
          Si no se abre, comprueba que la caja para Windows está abierta y vuelve a pulsar
          «Continuar con Google» en ella.
        </p>
      </section>
    </main>
  );
}
