import { IconoParaLlevar, IconoPrisa, type Icono } from '@estook/iconos';
import type { CuentaEnElPlano } from '../datos/tipos.ts';

/**
 * **La ficha de una cuenta** (0260; la maqueta del 30-dic): de un vistazo, si es una mesa o una venta
 * rápida. **La mesa**, cuadrada, con su número y el color de cómo va. **La rápida**, violeta, con otra
 * forma, su número del día y el rayo. Va con su nombre al lado: el color nunca lo dice solo (B1).
 */
export function LaFicha({
  cuenta,
  fondo,
  letra,
  icono: Dibujo,
}: {
  readonly cuenta: Pick<CuentaEnElPlano, 'tipo' | 'titulo' | 'numero' | 'deOtroDia'>;
  /** El color de cómo va, para una mesa. */
  readonly fondo: string;
  readonly letra: string;
  /** Lo que se dibuja si el nombre de la mesa no cabe en la ficha («Terraza 4»). */
  readonly icono: Icono;
}) {
  if (cuenta.tipo === 'barra') {
    const numero = cuenta.numero ?? null;
    return (
      <span
        aria-hidden
        className={[
          'relative grid size-[50px] shrink-0 place-items-center rounded-[25px_14px_25px_14px] font-extrabold leading-none tracking-[-0.02em] text-white',
          numero !== null && numero > 99 ? 'letra-[17px]' : 'letra-[21px]',
          (cuenta.deOtroDia ?? null) === null ? 'ficha-rapida' : 'ficha-de-otro-dia',
        ].join(' ')}
      >
        {numero === null ? (
          <IconoPrisa size={23} />
        ) : (
          <>
            {numero}
            <span
              className={[
                'absolute -right-[5px] -top-[5px] grid size-[21px] place-items-center rounded-redondo bg-white shadow-[0_2px_6px_rgba(0,0,0,0.3)]',
                (cuenta.deOtroDia ?? null) === null ? 'text-[#5f3dcb]' : 'text-[#4c5a60]',
              ].join(' ')}
            >
              <IconoPrisa size={14} />
            </span>
          </>
        )}
      </span>
    );
  }
  const nombre = cuenta.titulo.replace(/^Mesa /, '');
  const Otro = cuenta.tipo === 'mesa' ? Dibujo : IconoParaLlevar;
  return (
    <span
      aria-hidden
      className="grid size-[50px] shrink-0 place-items-center rounded-[14px] letra-[21px] font-extrabold leading-none tracking-[-0.02em]"
      style={{
        backgroundColor: fondo,
        backgroundImage: 'linear-gradient(150deg, rgba(255,255,255,0.16), rgba(0,0,0,0.2))',
        color: letra,
      }}
    >
      {cuenta.tipo === 'mesa' && nombre.length <= 3 ? nombre : <Otro size={23} />}
    </span>
  );
}

/** «Rápida 23», sin el nombre, que va debajo; lo demás, su título entero. */
export function elNombreCorto(cuenta: CuentaEnElPlano): string {
  const numero = cuenta.numero ?? null;
  return cuenta.tipo === 'barra' && numero !== null ? `Rápida ${String(numero)}` : cuenta.titulo;
}
