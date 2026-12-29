import { useEffect, useId, useState, type ReactNode } from 'react';
import { clases } from '@estook/ui';
import { IconoFlechaDerecha, IconoFlechaIzquierda } from '@estook/iconos';

/**
 * Las piezas de las pantallas nuevas del admin, como en la maqueta de la 0245: la carta, las pestañas, los
 * botones de elegir, el interruptor y la casilla donde se escribe un número.
 */

const CARTA =
  'min-w-0 rounded-mayor border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)]';

/** Una carta. Con `campos`, para rellenar; sin él, su contenido llega a los bordes. */
export function Carta({
  titulo,
  nota,
  accion,
  campos = false,
  children,
}: {
  readonly titulo?: string;
  readonly nota?: ReactNode;
  readonly accion?: ReactNode;
  readonly campos?: boolean;
  readonly children?: ReactNode;
}) {
  const cabecera = titulo !== undefined && (
    <header
      className={clases(
        'flex flex-wrap items-center gap-x-e3 gap-y-e2',
        !campos && 'px-[18px] pt-[20px] pb-e3 min-[861px]:px-e5',
      )}
    >
      <div className="min-w-0 flex-1 basis-[220px]">
        <h2 className="text-seccion font-semibold tracking-[-0.01em]">{titulo}</h2>
        {nota !== undefined && <p className="text-secundario text-texto-suave">{nota}</p>}
      </div>
      {accion}
    </header>
  );
  return (
    <section
      className={clases(
        CARTA,
        campos && 'flex flex-col gap-[22px] px-[18px] py-[22px] min-[861px]:px-e5',
      )}
    >
      {cabecera}
      {children}
    </section>
  );
}

/** Las pestañas de una pantalla, con su raya naranja. */
export function Pestanas<Id extends string>({
  de,
  pestanas,
  activa,
  alElegir,
}: {
  readonly de: string;
  readonly pestanas: readonly { readonly id: Id; readonly nombre: string }[];
  readonly activa: Id;
  readonly alElegir: (id: Id) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={de}
      className="flex gap-e1 overflow-x-auto border-b border-borde [scrollbar-width:none]"
    >
      {pestanas.map(({ id, nombre }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === activa}
          onClick={() => {
            alElegir(id);
          }}
          className={clases(
            'min-h-toque border-b-[3px] px-e2 py-e3 font-semibold whitespace-nowrap min-[861px]:px-e4',
            id === activa
              ? 'border-naranja text-texto'
              : 'border-transparent text-texto-suave hover:text-texto',
          )}
        >
          {nombre}
        </button>
      ))}
    </div>
  );
}

/** Varias opciones a la vista: una elegida, o varias. */
export function Elegir<Valor extends string>({
  de,
  opciones,
  elegidas,
  alElegir,
  apagado = false,
}: {
  readonly de: string;
  readonly opciones: readonly {
    readonly valor: Valor;
    readonly texto: string;
    readonly cuantos?: number | undefined;
  }[];
  readonly elegidas: readonly Valor[];
  readonly alElegir: (valor: Valor) => void;
  readonly apagado?: boolean;
}) {
  return (
    <div role="group" aria-label={de} className="flex flex-wrap gap-e2">
      {opciones.map((o) => {
        const suya = elegidas.includes(o.valor);
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={suya}
            disabled={apagado}
            onClick={() => {
              alElegir(o.valor);
            }}
            className={clases(
              'min-h-toque rounded-redondo border px-e4 font-semibold disabled:cursor-default',
              suya
                ? 'border-texto bg-texto text-superficie'
                : 'border-borde-fuerte bg-superficie enabled:hover:border-texto',
            )}
          >
            {o.texto}
            {o.cuantos !== undefined && (
              <span className="font-medium opacity-80"> {o.cuantos}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Un título y, a la derecha, su interruptor. */
export function ConInterruptor({
  titulo,
  nota,
  puesto,
  alCambiar,
  grande = false,
  apagado = false,
}: {
  readonly titulo: string;
  readonly nota?: string;
  readonly puesto: boolean;
  readonly alCambiar: (puesto: boolean) => void;
  readonly grande?: boolean;
  readonly apagado?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-e4">
      <div className="min-w-0">
        {grande ? (
          <h2 className="text-seccion font-semibold tracking-[-0.01em]">{titulo}</h2>
        ) : (
          <p className="font-semibold">{titulo}</p>
        )}
        {nota !== undefined && <p className="text-secundario text-texto-suave">{nota}</p>}
      </div>
      <Interruptor nombre={titulo} puesto={puesto} alCambiar={alCambiar} apagado={apagado} />
    </div>
  );
}

export function Interruptor({
  nombre,
  puesto,
  alCambiar,
  apagado = false,
}: {
  readonly nombre: string;
  readonly puesto: boolean;
  readonly alCambiar: (puesto: boolean) => void;
  readonly apagado?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={puesto}
      aria-label={nombre}
      disabled={apagado}
      onClick={() => {
        alCambiar(!puesto);
      }}
      // El blanco de toque llega a los 44 px aunque lo pintado sea más bajo.
      className="grid h-toque w-[56px] shrink-0 place-items-center disabled:opacity-60"
    >
      <span
        aria-hidden
        className={clases(
          'relative h-[32px] w-[56px] rounded-redondo transition-colors',
          puesto ? 'bg-[var(--relleno-bien)]' : 'bg-borde-fuerte',
        )}
      >
        <span
          className={clases(
            'absolute top-[3px] left-[3px] size-[26px] rounded-redondo bg-white transition-transform',
            puesto && 'translate-x-[24px]',
          )}
        />
      </span>
    </button>
  );
}

/** Un grupo de una carta: qué se elige y, debajo, dónde. */
export function Grupo({
  titulo,
  nota,
  children,
}: {
  readonly titulo: string;
  readonly nota?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-e2">
      <p className="font-semibold">{titulo}</p>
      {children}
      {nota !== undefined && <p className="text-secundario text-texto-suave">{nota}</p>}
    </div>
  );
}

/**
 * Una casilla para escribir un número, con lo que se cuenta al lado: «12 meses», «20 %». Mientras se escribe
 * manda lo último que vale, y al salir se queda dentro de lo que cabe.
 */
export function Casilla({
  nombre,
  valor,
  alCambiar,
  minimo = 0,
  maximo,
  salto = 1,
  unidad,
  estrecha = false,
  apagada = false,
}: {
  readonly nombre: string;
  /** Nulo: vacía, porque se ha elegido no poner límite. */
  readonly valor: number | null;
  readonly alCambiar: (valor: number) => void;
  readonly minimo?: number;
  readonly maximo: number;
  readonly salto?: number;
  /** «%», o en singular y en plural: `['mes', 'meses']`. */
  readonly unidad: string | readonly [string, string];
  readonly estrecha?: boolean;
  readonly apagada?: boolean;
}) {
  const id = useId();
  const comoSeVe = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));
  const [escrito, setEscrito] = useState(comoSeVe(valor));
  // Si cambia desde fuera —«Siempre», «igual en todos los planes»—, se ve lo nuevo.
  useEffect(() => {
    setEscrito((antes) => (Number(antes.replace(',', '.')) === valor ? antes : comoSeVe(valor)));
  }, [valor]);

  const dentro = (n: number) => Math.min(maximo, Math.max(minimo, Math.trunc(n / salto) * salto));
  return (
    <span className="inline-flex items-center gap-[6px] font-semibold whitespace-nowrap">
      <input
        id={id}
        aria-label={nombre}
        inputMode={salto === 1 ? 'numeric' : 'decimal'}
        autoComplete="off"
        placeholder="—"
        value={escrito}
        disabled={apagada}
        onFocus={(e) => {
          e.target.select();
        }}
        onChange={(e) => {
          const texto = e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5);
          setEscrito(texto);
          const n = Number(texto.replace(',', '.'));
          if (texto !== '' && !Number.isNaN(n)) alCambiar(dentro(n));
        }}
        onBlur={() => {
          setEscrito(comoSeVe(valor));
        }}
        className={clases(
          'min-h-[46px] rounded-medio border border-borde-fuerte bg-superficie px-e1 text-center font-bold',
          'placeholder:text-texto-suave disabled:opacity-60',
          estrecha ? 'w-[44px] min-[861px]:w-[60px]' : 'w-[72px]',
        )}
      />
      <span aria-hidden>
        {typeof unidad === 'string' ? unidad : valor === 1 ? unidad[0] : unidad[1]}
      </span>
    </span>
  );
}

/** La punta de flecha de una fila que se abre. */
export function Flecha() {
  return <IconoFlechaDerecha size={20} aria-hidden />;
}

/** Volver a la pantalla de antes. */
export function Volver({ a, alVolver }: { readonly a: string; readonly alVolver: () => void }) {
  return (
    <button
      type="button"
      onClick={alVolver}
      className="-mt-e2 -ml-e2 mb-[6px] inline-flex min-h-toque items-center gap-e2 self-start px-e2 font-semibold text-[var(--tinta-naranja)] hover:underline"
    >
      <IconoFlechaIzquierda size={20} />
      {a}
    </button>
  );
}
