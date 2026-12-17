import { useState, type ReactNode } from 'react';
import { aCentimos, type Centimos } from '@estook/dominio';
import { IconoBuscar, IconoHecho } from '@estook/iconos';
import { Boton } from '../Boton.tsx';
import { CAJA, CampoMoneda } from '../Campo.tsx';
import { clases } from '../../clases.ts';
import { comoEuros } from './laCartaDeBebidas.ts';
import { elAnchoEnLaBarra, type LaCuenta, type LasBebidasParaAnadir } from './paraAnadir.ts';

/**
 * **Las piezas de «Añadir bebida»** (0190, la parte 3), con las medidas de la maqueta «Las bebidas en
 * su sitio»: la etiqueta, el producto elegido, las pastillas, el segmentado y la cuenta del coste.
 */

/** La etiqueta de cada bloque (la maqueta: `.etq`, 13 px en negrita). */
export function Etiqueta({
  children,
  htmlFor,
}: {
  readonly children: ReactNode;
  readonly htmlFor?: string;
}) {
  const clase = 'mb-[7px] block text-[13px] font-bold text-texto-suave';
  return htmlFor === undefined ? (
    <p className={clase}>{children}</p>
  ) : (
    <label htmlFor={htmlFor} className={clase}>
      {children}
    </label>
  );
}

/** Lo elegido, con «Cambiar» (la maqueta: `.elegido`). */
export function Elegido({
  icono,
  color,
  nombre,
  debajo,
  alCambiar,
}: {
  readonly icono: ReactNode;
  readonly color: string;
  readonly nombre: string;
  readonly debajo: string;
  readonly alCambiar: () => void;
}) {
  return (
    <div className="flex items-center gap-e3 rounded-[15px] border border-borde-fuerte px-e3 py-[10px]">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-[12px]"
        style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
      >
        {icono}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block truncate text-[15px]">{nombre}</b>
        <small className="block truncate text-[12.5px] text-texto-tenue">{debajo}</small>
      </div>
      <button
        type="button"
        onClick={alCambiar}
        className="flex min-h-toque shrink-0 items-center px-e1 text-[14px] font-bold text-naranja-en-oscuro"
      >
        Cambiar
      </button>
    </div>
  );
}

/** Una pastilla que se elige (la maqueta: `.chip`, en naranja la puesta). */
export function Pastilla({
  puesta,
  conMarca = false,
  alPulsar,
  children,
  disabled,
}: {
  readonly puesta: boolean;
  /** Con la marca de «hecho» cuando está puesta: las que se eligen varias. */
  readonly conMarca?: boolean;
  readonly alPulsar: () => void;
  readonly children: ReactNode;
  readonly disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesta}
      disabled={disabled}
      onClick={alPulsar}
      className={clases(
        'inline-flex min-h-toque items-center gap-[7px] rounded-redondo border px-[14px] text-[14px] font-semibold whitespace-nowrap',
        'disabled:cursor-not-allowed disabled:opacity-50',
        puesta
          ? 'border-naranja bg-naranja text-sobre-naranja'
          : 'border-borde-fuerte bg-superficie text-texto',
      )}
    >
      {puesta && conMarca && <IconoHecho size={16} aria-hidden />}
      {children}
    </button>
  );
}

/** Dos o tres opciones juntas (la maqueta: `.seg`). */
export function Segmentado<T extends string>({
  etiqueta,
  valor,
  opciones,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly valor: T;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly alElegir: (valor: T) => void;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-[6px]">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          onClick={() => {
            alElegir(o.valor);
          }}
          className={clases(
            'inline-flex min-h-toque items-center rounded-[10px] border px-[11px] text-[12.5px] font-bold',
            o.valor === valor
              ? 'border-naranja bg-naranja text-sobre-naranja'
              : 'border-borde-fuerte bg-superficie text-texto',
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Una línea de la cuenta del coste. */
export interface LineaDeLaCuenta {
  readonly texto: string;
  readonly milesimas: number;
}

/**
 * **La cuenta del coste** (la maqueta: `.coste`): lo que cuesta cada parte, el precio sin IVA, la
 * barra y lo que te deja. Sin la cuenta (falta el precio, el coste o el IVA), lo que se sabe.
 */
export function LaCuentaDelCoste({
  lineas,
  suma,
  cuenta,
  aproximado = false,
}: {
  readonly lineas: readonly LineaDeLaCuenta[];
  /** «Coste de la copa»: la suma, cuando son varias partes. */
  readonly suma?: string;
  readonly cuenta: LaCuenta | null;
  readonly aproximado?: boolean;
}) {
  const total = lineas.reduce((n, l) => n + l.milesimas, 0);
  const euros = (milesimas: number) =>
    `${aproximado ? '≈ ' : ''}${comoEuros(aCentimos(milesimas))}`;
  return (
    <div
      aria-label="Lo que cuesta y lo que te deja"
      className="grid gap-e2 rounded-[18px] border border-borde bg-fondo px-e4 py-[14px] text-[14px]"
    >
      {lineas.map((l) => (
        <Linea key={l.texto} texto={l.texto} valor={euros(l.milesimas)} />
      ))}
      {suma !== undefined && (
        <Linea texto={suma} valor={euros(total)} clase="border-t border-borde-fuerte pt-e2" />
      )}
      {cuenta !== null && (
        <>
          <Linea texto="Precio sin IVA" valor={comoEuros(cuenta.sinIvaCentimos)} />
          <div aria-hidden className="flex h-[10px] overflow-hidden rounded-redondo bg-bien-suave">
            {lineas.map((l, i) => (
              <i
                key={l.texto}
                className="opacity-75"
                style={{
                  width: `${String(elAnchoEnLaBarra(l.milesimas, cuenta.sinIvaCentimos))}%`,
                  background: i === 0 ? 'var(--color-app-equipo)' : 'var(--color-mal)',
                }}
              />
            ))}
            <em className="flex-1 bg-bien" />
          </div>
          <div className="flex justify-between gap-e3 text-texto-suave tabular-nums">
            <span>Te deja</span>
            <b
              className={clases('text-[18px]', cuenta.dejaCentimos < 0 ? 'text-mal' : 'text-bien')}
            >
              {comoEuros(cuenta.dejaCentimos)} · {cuenta.porciento} %
            </b>
          </div>
        </>
      )}
    </div>
  );
}

function Linea({
  texto,
  valor,
  clase,
}: {
  readonly texto: string;
  readonly valor: string;
  readonly clase?: string;
}) {
  return (
    <div className={clases('flex justify-between gap-e3 text-texto-suave tabular-nums', clase)}>
      <span className="min-w-0">{texto}</span>
      <b className="shrink-0 text-texto">{valor}</b>
    </div>
  );
}

/** Una cosa del almacén para elegir. */
export interface ParaElegir {
  readonly id: string;
  readonly nombre: string;
  readonly debajo: string | null;
}

/**
 * **¿De qué producto?** Un buscador con lo del almacén. Si no está, y quien añade puede, **se da de
 * alta en el mismo paso** (la maqueta: «¿No está en el almacén?»).
 */
export function ElegirDelAlmacen({
  etiqueta,
  cosas,
  alElegir,
  alDarDeAlta,
  vacio,
}: {
  readonly etiqueta: string;
  readonly cosas: readonly ParaElegir[];
  readonly alElegir: (id: string) => void;
  /** Con lo escrito. Sin él, no se ofrece. */
  readonly alDarDeAlta?: (nombre: string) => void;
  /** Lo que se dice si el almacén no tiene nada de esto. */
  readonly vacio: string;
}) {
  const [buscando, setBuscando] = useState('');
  const limpio = buscando.trim();
  const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es');
  const hallados =
    limpio === '' ? cosas : cosas.filter((c) => sinAcentos(c.nombre).includes(sinAcentos(limpio)));
  return (
    <div className="flex flex-col gap-e2">
      <div className="relative">
        <IconoBuscar
          size={18}
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-e3 -translate-y-1/2 text-texto-tenue"
        />
        <input
          aria-label={etiqueta}
          placeholder="Buscar en el almacén"
          value={buscando}
          className={clases(CAJA, 'pl-[2.4rem]')}
          onChange={(e) => {
            setBuscando(e.target.value);
          }}
        />
      </div>
      {cosas.length === 0 && limpio === '' ? (
        <p className="text-secundario text-texto-suave">{vacio}</p>
      ) : (
        <ul className="flex max-h-[16rem] flex-col overflow-y-auto rounded-[15px] border border-borde">
          {hallados.slice(0, 40).map((c) => (
            <li key={c.id} className="border-t border-borde first:border-t-0">
              <button
                type="button"
                onClick={() => {
                  alElegir(c.id);
                }}
                className="flex min-h-toque w-full flex-col justify-center px-e3 py-e1 text-left hover:bg-fondo"
              >
                <span className="text-[15px] font-semibold">{c.nombre}</span>
                {c.debajo !== null && (
                  <span className="text-[12.5px] text-texto-tenue">{c.debajo}</span>
                )}
              </button>
            </li>
          ))}
          {hallados.length === 0 && (
            <li className="px-e3 py-e2 text-secundario text-texto-suave">No está en el almacén.</li>
          )}
        </ul>
      )}
      {alDarDeAlta !== undefined && limpio !== '' && hallados.length === 0 && (
        <button
          type="button"
          onClick={() => {
            alDarDeAlta(limpio);
          }}
          className="flex min-h-toque items-center rounded-[15px] border border-dashed border-naranja px-e3 text-left text-[14px] font-bold text-naranja-en-oscuro"
        >
          Darlo de alta: «{limpio}»
        </button>
      )}
    </div>
  );
}

/**
 * **Precio en cada canal** (la maqueta: el botón del pie). Vacío, el de sala: el canal lo sube con su
 * regla, como siempre (0153).
 */
export function PrecioEnCadaCanal({
  canales,
  precios,
  enSala,
  alCambiar,
}: {
  readonly canales: readonly { readonly canal: string; readonly nombre: string }[];
  readonly precios: Readonly<Record<string, Centimos | null>>;
  readonly enSala: Centimos | null;
  readonly alCambiar: (canal: string, precio: Centimos | null) => void;
}) {
  return (
    <section
      aria-label="Precio en cada canal"
      className="grid gap-e2 rounded-[18px] border border-borde px-e4 py-e3"
    >
      <p className="text-[13px] font-bold text-texto-suave">
        Precio en cada canal · vacío, el de sala{enSala === null ? '' : ` (${comoEuros(enSala)})`}
      </p>
      {canales.map((c) => (
        <CampoMoneda
          key={c.canal}
          etiqueta={c.nombre}
          valor={precios[c.canal] ?? null}
          alCambiar={(valor) => {
            alCambiar(c.canal, valor);
          }}
        />
      ))}
    </section>
  );
}

/** Los precios de los canales que se escribieron, como los espera el servidor. */
export function losPreciosEscritos(
  precios: Readonly<Record<string, Centimos | null>>,
): Record<string, number> | undefined {
  const escritos = Object.entries(precios).flatMap(([canal, precio]) =>
    precio === null ? [] : [[canal, Number(precio)] as const],
  );
  return escritos.length === 0 ? undefined : Object.fromEntries(escritos);
}

/** Un número escrito («7», «7,5»), o nulo si no lo es. */
export function elNumero(escrito: string): number | null {
  const n = Number(escrito.replace(',', '.').trim());
  return escrito.trim() === '' || !Number.isFinite(n) ? null : n;
}

export type CaminoDeLaBebida = 'caminos' | 'almacen' | 'combinado' | 'cafes' | 'tuya';

/** Lo que cada camino pone en la hoja: su título, lo de dentro y su pie. */
export interface VistaDelCamino {
  readonly titulo: string;
  readonly contenido: ReactNode;
  readonly pie: ReactNode;
}

/** Lo que comparten los caminos: los datos, la sección de partida y cómo se guarda. */
export interface ParaLosCaminos {
  readonly datos: LasBebidasParaAnadir | undefined;
  readonly seccion: { readonly id: string; readonly saleAlFinal: boolean } | null;
  readonly guardando: boolean;
  readonly guardar: (comando: string, entrada: Record<string, unknown>) => Promise<void>;
  readonly irA: (camino: CaminoDeLaBebida) => void;
}

/** El pie de la maqueta: «Precio en cada canal» y el botón de guardar. */
export function ElPie({
  canales,
  verCanales,
  alVerCanales,
  children,
}: {
  readonly canales: boolean;
  readonly verCanales: boolean;
  readonly alVerCanales: () => void;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-[10px]">
      {canales && (
        <Boton tono="secundario" aria-expanded={verCanales} onClick={alVerCanales}>
          Precio en cada canal
        </Boton>
      )}
      {children}
    </div>
  );
}
