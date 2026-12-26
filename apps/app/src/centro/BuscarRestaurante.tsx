import { useEffect, useId, useRef, useState } from 'react';
import { sinAcentos } from '@estook/dominio';
import { IconoBuscar } from '@estook/iconos';
import { MarcaDelRestaurante, clases } from '@estook/ui';
import type { UnSitio } from './ADondeVas.tsx';

/** «Buscar un restaurante», arriba en el ordenador: se escribe, se elige con las flechas y se entra. */
export function BuscarRestaurante({
  sitios,
  alEntrar,
}: {
  readonly sitios: readonly UnSitio[];
  readonly alEntrar: (id: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [cual, setCual] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const lista = useId();
  const buscado = sinAcentos(texto.trim());
  const seVen = sitios
    .filter((s) => buscado === '' || sinAcentos(s.nombre).includes(buscado))
    .slice(0, 8);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    return () => {
      document.removeEventListener('mousedown', fuera);
    };
  }, [abierto]);

  function elegir(id: string | undefined) {
    if (id === undefined) return;
    setAbierto(false);
    setTexto('');
    alEntrar(id);
  }

  return (
    <div ref={caja} className="relative w-[300px] shrink">
      <span aria-hidden className="absolute left-e4 top-1/2 -translate-y-1/2 text-texto-suave">
        <IconoBuscar size={17} />
      </span>
      <input
        type="search"
        role="combobox"
        aria-label="Buscar un restaurante"
        aria-expanded={abierto}
        aria-controls={lista}
        aria-autocomplete="list"
        {...(abierto && seVen[cual] !== undefined
          ? { 'aria-activedescendant': `${lista}-${String(cual)}` }
          : {})}
        placeholder="Buscar un restaurante"
        value={texto}
        onFocus={() => {
          setAbierto(true);
        }}
        onChange={(e) => {
          setTexto(e.currentTarget.value);
          setCual(0);
          setAbierto(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const paso = e.key === 'ArrowDown' ? 1 : -1;
            setCual((antes) => (antes + paso + seVen.length) % Math.max(1, seVen.length));
          } else if (e.key === 'Enter') {
            elegir(seVen[cual]?.id);
          } else if (e.key === 'Escape') {
            setAbierto(false);
          }
        }}
        className="h-10 w-full rounded-redondo border border-borde bg-superficie pl-[42px] pr-e4 text-secundario text-texto placeholder:text-texto-suave hover:border-borde-fuerte"
      />
      {abierto && (
        <ul
          id={lista}
          role="listbox"
          aria-label="Restaurantes"
          className="absolute inset-x-0 top-full z-50 mt-e2 overflow-hidden rounded-grande border border-borde bg-superficie p-e1 shadow-s3 anima-aparece"
        >
          {seVen.map((s, i) => (
            <li
              key={s.id}
              id={`${lista}-${String(i)}`}
              role="option"
              aria-selected={i === cual}
              onMouseEnter={() => {
                setCual(i);
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(s.id);
              }}
              className={clases(
                'flex min-h-toque cursor-pointer items-center gap-e3 rounded-medio px-e2 text-secundario font-medium',
                i === cual && 'bg-fondo',
              )}
            >
              <MarcaDelRestaurante nombre={s.nombre} color={s.color} tamano={28} />
              <span className="min-w-0 truncate">{s.nombre}</span>
            </li>
          ))}
          {seVen.length === 0 && (
            <li className="px-e3 py-e3 text-secundario text-texto-suave">Ninguno se llama así.</li>
          )}
        </ul>
      )}
    </div>
  );
}
