import { comoSeDiceElTipo, type LosTiposDelLocal } from '@estook/dominio';
import { IconoFlechaArriba } from '@estook/iconos';
import { elColorDelTipo, type ElIvaPlegado as ElIva } from '../logica/elIva.ts';
import { eurosConSimbolo } from '../logica/texto.ts';

const EL_IMPUESTO = { iva: 'IVA', igic: 'IGIC', ipsi: 'IPSI' } as const;

/** La letra de un tipo, sobre su color suave: la misma del ticket. */
export function LaLetra({ letra, color }: { readonly letra: string; readonly color: string }) {
  return (
    <span
      aria-hidden
      className="grid size-[18px] shrink-0 place-items-center rounded-[6px] letra-[11px] font-extrabold"
      style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}
    >
      {letra}
    </span>
  );
}

/**
 * **El IVA, plegado** (maqueta 1 de la 0185): la base sin IVA y lo de cada tipo, con su letra, «IVA 10 %
 * de 4,64 €» y su cuota. Encima del total, y solo cuando se abre: la comanda sigue limpia.
 */
export function ElIvaPlegado({
  iva,
  tipos,
}: {
  readonly iva: ElIva;
  readonly tipos: LosTiposDelLocal;
}) {
  const impuesto = EL_IMPUESTO[tipos.regimen];
  return (
    <div
      role="group"
      aria-label={`El ${impuesto} del pedido`}
      className="grid gap-[3px] rounded-[14px] border border-[var(--linea-vidrio)] bg-[var(--relieve)] px-3 py-2 letra-[12.5px] font-semibold text-texto-suave tabular-nums"
    >
      <div className="flex items-center gap-2 border-b border-[var(--linea-vidrio)] pb-[5px] font-bold text-texto">
        <span>Base, sin {impuesto}</span>
        <b className="ml-auto">{eurosConSimbolo(iva.base)}</b>
      </div>
      {iva.tipos.map((t) => (
        <div key={t.tipo} className="flex items-center gap-2">
          {t.letra !== null && <LaLetra letra={t.letra} color={elColorDelTipo(t.tipo, tipos)} />}
          <span className="min-w-0 truncate">
            {impuesto} {comoSeDiceElTipo(t.tipo)} de {eurosConSimbolo(t.base)}
          </span>
          <b className="ml-auto text-texto">{eurosConSimbolo(t.cuota)}</b>
        </div>
      ))}
    </div>
  );
}

/** **«Ver el IVA»**, con su flecha: abre y cierra el IVA plegado. */
export function VerElIva({
  abierto,
  alCambiar,
  texto = 'Ver el IVA',
}: {
  readonly abierto: boolean;
  readonly alCambiar: (abierto: boolean) => void;
  readonly texto?: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={abierto}
      onClick={() => {
        alCambiar(!abierto);
      }}
      className={[
        'inline-flex h-[26px] items-center gap-[5px] rounded-full border pl-3 pr-[10px] letra-[12.5px] font-bold',
        abierto
          ? 'border-transparent bg-[var(--naranja-tinte)] text-[var(--naranja-letra)]'
          : 'border-[var(--linea-vidrio)] bg-[var(--relieve)] text-texto-suave',
      ].join(' ')}
    >
      {texto}
      <IconoFlechaArriba
        size={15}
        aria-hidden
        className={`transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`}
      />
    </button>
  );
}

/** **El IVA de una línea** (maqueta 1 de la 0185): «10 %», en el color de lo que es. */
export function ElIvaDeLaLinea({ tipo, color }: { readonly tipo: number; readonly color: string }) {
  return (
    <span
      className="inline-flex h-[22px] shrink-0 items-center rounded-full px-2 letra-[12px] font-bold tabular-nums"
      style={{ color, background: `color-mix(in srgb, ${color} 15%, transparent)` }}
    >
      {comoSeDiceElTipo(tipo)}
    </span>
  );
}
