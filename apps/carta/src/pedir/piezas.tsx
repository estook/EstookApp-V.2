import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import {
  NOMBRE_CORTO_DEL_ALERGENO,
  NOMBRE_DEL_ALERGENO_EN_INGLES,
  centimos,
  conSimbolo,
  laFrase,
  type Alergeno,
  type FraseDeLaTienda,
  type LenguaDeLaCarta,
} from '@estook/dominio';
import { ICONO_DEL_ALERGENO, IconoCerrar } from '@estook/iconos';
import type { PlatoEnLaTienda, SeccionEnLaTienda } from './laTienda.ts';

export type Decir = (
  frase: FraseDeLaTienda,
  datos?: Readonly<Record<string, string | number>>,
) => string;

/** El idioma en que se lee la tienda, y cómo se dice cada cosa en él. */
export interface ElHabla {
  readonly lengua: LenguaDeLaCarta;
  readonly di: Decir;
}
export function elHabla(lengua: LenguaDeLaCarta, local: string): ElHabla {
  return { lengua, di: (frase, datos) => laFrase(lengua, frase, { local, ...datos }) };
}
export const Habla = createContext<ElHabla>(elHabla('es', ''));
export const usarElHabla = () => useContext(Habla);

export const euros = (n: number): string => conSimbolo(centimos(n));

export function elNombre(p: PlatoEnLaTienda, lengua: LenguaDeLaCarta): string {
  return lengua === 'en' ? (p.en?.nombre ?? p.nombre) : p.nombre;
}
export function laDescripcion(p: PlatoEnLaTienda, lengua: LenguaDeLaCarta): string | null {
  return lengua === 'en' ? (p.en?.descripcion ?? p.descripcion) : p.descripcion;
}
export function laSeccion(s: SeccionEnLaTienda, lengua: LenguaDeLaCarta): string {
  return lengua === 'en' ? (s.en ?? s.nombre) : s.nombre;
}

export function losAlergenosEnLetra(
  alergenos: readonly Alergeno[],
  lengua: LenguaDeLaCarta,
): string {
  const nombres = lengua === 'en' ? NOMBRE_DEL_ALERGENO_EN_INGLES : NOMBRE_CORTO_DEL_ALERGENO;
  return alergenos.map((a) => nombres[a].toLowerCase()).join(', ');
}

/** Sus alérgenos en la lista, con su dibujo y su nombre para quien usa un lector. */
export function LosAlergenos({ alergenos }: { readonly alergenos: readonly Alergeno[] }) {
  const { lengua } = usarElHabla();
  if (alergenos.length === 0) return null;
  return (
    <span className="to-alg">
      {alergenos.map((a) => {
        const Icono = ICONO_DEL_ALERGENO[a];
        return Icono === undefined ? null : (
          <Icono key={a} size={14} titulo={losAlergenosEnLetra([a], lengua)} />
        );
      })}
    </span>
  );
}

/** Una hoja que sube desde abajo. Se cierra con su cruz, tocando fuera o con Escape. */
export function LaHoja({
  titulo,
  cerrar,
  children,
}: {
  readonly titulo: string;
  readonly cerrar: () => void;
  readonly children: ReactNode;
}) {
  const { di } = usarElHabla();
  const caja = useRef<HTMLDivElement>(null);
  const alCerrar = useRef(cerrar);
  alCerrar.current = cerrar;
  useEffect(() => {
    const antes = document.activeElement;
    caja.current?.focus();
    const desborde = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar.current();
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
      document.body.style.overflow = desborde;
      if (antes instanceof HTMLElement) antes.focus();
    };
  }, []);
  return (
    <div className="to-velo" onClick={cerrar}>
      <div
        ref={caja}
        tabIndex={-1}
        className="to-hoja"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <button type="button" className="to-cruz" onClick={cerrar} aria-label={di('cerrar')}>
          <IconoCerrar size={18} />
        </button>
        {children}
      </div>
    </div>
  );
}
