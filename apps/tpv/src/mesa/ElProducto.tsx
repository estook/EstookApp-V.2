import type { CSSProperties } from 'react';
import type { ColorDeLaBotonera } from '@estook/dominio';
import { elAcentoDelColor } from '@estook/ui';
import type { PlatoDeLaSala } from '../datos/tipos.ts';
import { usarPulsacionLarga } from '../ganchos/usarPulsacionLarga.ts';
import { lasInicialesDelPlato, type ElTamano } from '../logica/elCatalogo.ts';
import { elAlergeno, eurosConSimbolo } from '../logica/texto.ts';

/**
 * **Un plato en la mesa** (el rediseño de cristal, 0162, entrega 2 · 2), en uno de los tres tamaños
 * de su sección:
 *
 * - **Normal y Grande**: la foto lo llena entero, con el nombre y el precio encima sobre una sombra;
 *   sin foto, **sus iniciales** sobre el color de su sección («Carrillera al vino» → CV).
 * - **Lista**: una fila con la foto (o las iniciales) pequeña, el nombre y el precio.
 *
 * Lo que ya va en la comanda, su número en naranja arriba; **agotado**, en gris y sin tocar; con
 * alergia en la mesa (0117), un aro rojo y lo que lleva. **Mantenerlo pulsado** abre «Se ha
 * agotado» y pedirlo con una nota; lo agotado, al mantenerlo, vuelve.
 */
export function ElProducto({
  plato,
  tamano,
  enMovil,
  color,
  cuantos,
  alergias,
  alPedir,
  alMantener,
}: {
  readonly plato: PlatoDeLaSala;
  readonly tamano: ElTamano;
  /** En el móvil, la rejilla Normal va a tres columnas y todo es un punto más pequeño. */
  readonly enMovil: boolean;
  /** El color de su sección, para las iniciales. */
  readonly color: ColorDeLaBotonera | null;
  readonly cuantos: number;
  readonly alergias: readonly string[];
  readonly alPedir: () => void;
  readonly alMantener: () => void;
}) {
  // Lo agotado no se pide con un toque, pero se mantiene pulsado para que vuelva: por eso no va
  // desactivado, y su nombre dice «agotado».
  const pulsar = usarPulsacionLarga(alMantener, () => {
    if (!plato.agotado) alPedir();
  });
  const deLaMesa = new Set(alergias);
  const lleva = plato.alergenos.filter((a) => deLaMesa.has(a));
  const precio = `${eurosConSimbolo(plato.precioCentimos)}${plato.aPeso === true ? '/kg' : ''}`;
  const seccion = { '--sc': elAcentoDelColor(plato.color ?? color) } as CSSProperties;
  const etiqueta = [
    plato.nombre,
    precio,
    plato.agotado ? 'agotado' : null,
    lleva.length > 0 ? `lleva ${lleva.map(elAlergeno).join(', ').toLowerCase()}` : null,
    cuantos > 0 ? `${String(cuantos)} en la comanda` : null,
  ]
    .filter((x) => x !== null)
    .join(', ');

  const foto = (claseDeLasIniciales: string) =>
    plato.miniatura !== null ? (
      <img
        src={plato.miniatura}
        alt=""
        loading="lazy"
        className={[
          'absolute inset-0 size-full object-cover',
          plato.agotado ? 'brightness-[0.55] grayscale' : '',
        ].join(' ')}
      />
    ) : (
      <span
        aria-hidden="true"
        style={seccion}
        className={[
          'iniciales-del-plato absolute inset-0',
          claseDeLasIniciales,
          plato.agotado ? 'brightness-[0.55] grayscale' : '',
        ].join(' ')}
      >
        {lasInicialesDelPlato(plato.nombre)}
      </span>
    );

  if (tamano === 'lista') {
    return (
      <button
        type="button"
        {...pulsar}
        aria-label={etiqueta}
        className={[
          'relative grid h-16 grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 rounded-[15px] py-2 pl-2 pr-3 text-left relieve',
          plato.agotado ? 'opacity-50' : 'active:scale-[0.98]',
          lleva.length > 0 ? 'ring-2 ring-mal' : '',
        ].join(' ')}
      >
        <span className="plato-de-cristal relative size-12 overflow-hidden rounded-xl">
          {foto('letra-[17px]')}
        </span>
        <span className="flex min-w-0 flex-col">
          {/* Siempre en dos líneas como mucho (Richi, 7-dic: «Barril de cerveza sin filtrar» salía en
              tres y se bajaba de la fila); un nombre largo, un poco más pequeño, para que se lea
              entero. Entero siempre en `aria-label` y al pasar el ratón. */}
          <b
            title={plato.nombre}
            className={[
              'line-clamp-2 font-bold leading-[1.15] [overflow-wrap:anywhere]',
              plato.nombre.length > 18 ? 'letra-[13px]' : 'letra-[15px]',
            ].join(' ')}
          >
            {plato.nombre}
          </b>
          {lleva.length > 0 && (
            <span className="line-clamp-1 [overflow-wrap:anywhere] letra-[12px] font-bold text-mal">
              ⚠ {lleva.map(elAlergeno).join(', ')}
            </span>
          )}
        </span>
        {plato.agotado ? (
          <span className="whitespace-nowrap letra-[13px] font-extrabold text-mal">Agotado</span>
        ) : (
          <span className="whitespace-nowrap letra-[15px] font-extrabold">{precio}</span>
        )}
        {cuantos > 0 && (
          <span className="absolute -top-1.5 left-10 grid h-[22px] min-w-[22px] place-items-center rounded-lg bg-[#ff7a00] px-[5px] letra-[12px] font-extrabold text-[#1a0d00]">
            {cuantos}
          </span>
        )}
      </button>
    );
  }

  const grande = tamano === 'grande';
  const pequeno = enMovil && !grande;
  return (
    <button
      type="button"
      {...pulsar}
      aria-label={etiqueta}
      className={[
        // La baldosa crece si el nombre entero no cabe (letra grande, nombres largos): el nombre
        // va debajo de las iniciales, nunca encima ni cortado. «clip» y no «hidden»: con «hidden»
        // la proporción no deja crecer la baldosa.
        'plato-de-cristal relative flex w-full min-w-0 flex-col self-stretch overflow-clip text-left transition-transform',
        grande
          ? enMovil
            ? 'aspect-[1/1.05] rounded-[18px]'
            : 'aspect-[4/3.4] rounded-[18px]'
          : pequeno
            ? 'aspect-[1/1.02] rounded-[14px]'
            : 'aspect-[1/1.02] rounded-[18px]',
        plato.agotado ? 'cursor-not-allowed' : 'active:scale-[0.97]',
        lleva.length > 0 ? 'ring-2 ring-inset ring-mal' : '',
      ].join(' ')}
    >
      {plato.miniatura !== null ? (
        foto('')
      ) : (
        <span
          aria-hidden="true"
          style={seccion}
          className={[
            'iniciales-del-plato absolute inset-0',
            plato.agotado ? 'brightness-[0.55] grayscale' : '',
          ].join(' ')}
        />
      )}
      {/* Las iniciales, en el sitio que deja el nombre; con foto, ese sitio va vacío. */}
      <span
        aria-hidden="true"
        style={{ backgroundImage: 'none' }}
        className={[
          'relative flex-1',
          plato.miniatura !== null ? '' : 'iniciales-del-plato pt-[6%] leading-none',
          plato.agotado ? 'brightness-[0.55] grayscale' : '',
          grande
            ? enMovil
              ? 'letra-[42px]'
              : 'letra-[60px]'
            : pequeno
              ? 'letra-[28px]'
              : 'letra-[44px]',
        ].join(' ')}
      >
        {plato.miniatura !== null ? null : lasInicialesDelPlato(plato.nombre)}
      </span>
      {(plato.agotado || lleva.length > 0) && (
        <span
          className={[
            'absolute z-[1] max-w-[calc(100%-18px)] rounded-lg bg-[rgba(10,14,16,0.78)] font-extrabold leading-tight text-[#f0796c] [overflow-wrap:break-word]',
            pequeno
              ? 'left-[5px] top-[5px] px-[6px] py-[2px] letra-[10.5px]'
              : 'left-[9px] top-[9px] px-[9px] py-1 letra-[12px]',
          ].join(' ')}
        >
          {plato.agotado ? 'Agotado' : `⚠ ${lleva.map(elAlergeno).join(', ')}`}
        </span>
      )}
      {cuantos > 0 && (
        <span
          className={[
            'absolute z-[1] grid place-items-center bg-[#ff7a00] font-extrabold text-[#1a0d00] shadow-[0_4px_12px_-2px_rgba(0,0,0,0.45)]',
            pequeno
              ? 'right-[5px] top-[5px] h-[22px] min-w-[22px] rounded-lg px-[5px] letra-[12px]'
              : 'right-[9px] top-[9px] h-7 min-w-7 rounded-[10px] px-[7px] letra-[14px]',
          ].join(' ')}
        >
          {cuantos}
        </span>
      )}
      <span
        className={[
          'etiqueta-del-plato relative flex flex-col',
          grande
            ? 'px-[14px] pb-[13px] pt-[34px]'
            : pequeno
              ? 'px-[7px] pb-[7px] pt-[18px]'
              : 'px-[11px] pb-[10px] pt-[26px]',
        ].join(' ')}
      >
        <b
          className={[
            'line-clamp-4 font-bold leading-[1.2] [overflow-wrap:anywhere]',
            grande
              ? enMovil
                ? 'letra-[14px]'
                : 'letra-[16px]'
              : pequeno
                ? 'letra-[11.5px]'
                : 'letra-[14px]',
          ].join(' ')}
        >
          {plato.nombre}
        </b>
        <span
          className={[
            'mt-[3px] font-extrabold text-[#ffd9b3]',
            grande ? 'letra-[17px]' : pequeno ? 'letra-[12.5px]' : 'letra-[15px]',
          ].join(' ')}
        >
          {precio}
        </span>
      </span>
    </button>
  );
}
