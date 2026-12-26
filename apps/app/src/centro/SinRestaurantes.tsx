import { fechaEnElLocal } from '@estook/dominio';
import { usarElReloj } from '@estook/ui';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { elDiaEnLetra } from './comoSeDice.ts';
import { Cabeza } from './Piezas.tsx';

/** Quien todavía no tiene restaurantes sabe qué falta y a quién pedírselo (lámina 7). */
export function SinRestaurantes({
  quien,
}: {
  readonly quien: { readonly nombre: string; readonly correo: string } | null;
}) {
  const hoy = fechaEnElLocal(new Date(usarElReloj(60_000)), 'Europe/Madrid');
  return (
    <div className="cc">
      <Cabeza
        titulo="Centro de control"
        frase={elDiaEnLetra(hoy)}
        soloParaLeer={usarElAncho() === 'movil'}
      />
      <section className="cc-tarjeta max-w-[640px] px-[18px] py-e5 md:px-[40px] md:py-[44px]">
        <h2 className="text-[calc(20px*var(--e))] font-bold leading-[1.45]">
          Todavía no llevas ningún restaurante
        </h2>
        <p className="mt-e2 text-[calc(15px*var(--e))] leading-[1.45] text-texto-suave">
          En cuanto te asignen uno, sale aquí con sus cifras y sus avisos. Te lo asigna quien lleva
          la cuenta{quien === null ? '' : `: ${quien.nombre}`}.
        </p>
        {quien !== null && (
          <a
            className="cc-boton principal mt-e4"
            href={`mailto:${quien.correo}?subject=${encodeURIComponent('Mi restaurante en Estook')}`}
          >
            Escribir a {quien.nombre}
          </a>
        )}
      </section>
    </div>
  );
}
