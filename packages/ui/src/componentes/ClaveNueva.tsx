import { useEffect, useId, useRef } from 'react';
import { REQUISITOS_DE_LA_CLAVE } from '@estook/dominio';
import { IconoHecho } from '@estook/iconos';
import { clases } from '../clases.ts';
import { Campo, type CampoProps } from './Campo.tsx';

/**
 * Lo que se le pide a una contraseña nueva, y lo que ya cumple (0227). **Una sola pieza** para
 * todos los sitios donde se pone una: crear la cuenta, cambiarla, el enlace del correo, la que
 * dio otra persona y el admin.
 *
 * Antes de escribir es una frase; al empezar, la lista, que se va marcando. Las dos ocupan el
 * mismo hueco, así que al escribir no se mueve nada de sitio. Lo cumplido lleva su marca, no
 * solo su color, y el lector de pantalla dice cuántas van.
 */
export function RequisitosDeLaClave({
  id,
  clave,
  falta = null,
}: {
  /** Para atarlo a su casilla con `aria-describedby`. */
  readonly id: string;
  readonly clave: string;
  /** Lo que se dice al querer guardar una que no vale. */
  readonly falta?: string | null;
}) {
  const vacia = clave === '';
  // En un móvil la casilla queda abajo del todo y la lista, fuera de la vista: se acerca al empezar a
  // escribir. Si ya se ve, no se mueve nada.
  const sitio = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!vacia) sitio.current?.scrollIntoView({ block: 'nearest' });
  }, [vacia]);
  const cumplidos = REQUISITOS_DE_LA_CLAVE.filter((r) => r.cumple(clave)).length;
  return (
    <div ref={sitio} className="flex scroll-my-e4 flex-col gap-e1 text-secundario text-texto-suave">
      <div id={id} className="grid">
        <p className={clases('[grid-area:1/1]', !vacia && 'invisible')}>
          Más de 10 caracteres, con una mayúscula, un número y un símbolo.
        </p>
        <ul
          aria-label="Lo que tiene que llevar"
          className={clases(
            'grid grid-cols-[auto_auto] content-start justify-start gap-x-e4 gap-y-e1 [grid-area:1/1]',
            vacia && 'invisible',
          )}
        >
          {REQUISITOS_DE_LA_CLAVE.map((requisito) => {
            const bien = requisito.cumple(clave);
            return (
              <li
                key={requisito.codigo}
                className={clases('flex min-w-0 items-center gap-e1', bien && 'text-texto')}
              >
                <span
                  aria-hidden
                  className={clases(
                    'grid size-4 shrink-0 place-items-center rounded-redondo border',
                    bien ? 'border-bien text-bien' : 'border-borde-fuerte text-transparent',
                  )}
                >
                  <IconoHecho size={11} />
                </span>
                <span className="min-w-0">
                  {requisito.texto}
                  <span className="sr-only">{bien ? ': cumplido' : ': falta'}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <span aria-live="polite" className="sr-only">
        {vacia
          ? ''
          : `Cumple ${String(cumplidos)} de ${String(REQUISITOS_DE_LA_CLAVE.length)} requisitos`}
      </span>
      {falta !== null && (
        <p role="alert" className="text-mal">
          {falta}
        </p>
      )}
    </div>
  );
}

/** La casilla de una contraseña nueva, con su lista debajo. */
export function CampoDeClaveNueva({
  value,
  falta = null,
  ...resto
}: Omit<CampoProps, 'tipo' | 'ayuda' | 'error' | 'value' | 'autoComplete'> & {
  readonly value: string;
  readonly falta?: string | null;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-e1">
      <Campo
        {...resto}
        tipo="contrasena"
        autoComplete="new-password"
        value={value}
        aria-describedby={id}
        aria-invalid={falta !== null || undefined}
      />
      <RequisitosDeLaClave id={id} clave={value} falta={falta} />
    </div>
  );
}
