import { type CSSProperties, type ReactNode } from 'react';
import { IconoCerrar } from '@estook/iconos';
import { elAcentoDelColor } from '@estook/ui';
import type { ComoSeVe } from '../logica/comoSeVeElPlato.ts';
import { lasInicialesDelPlato } from '../logica/elCatalogo.ts';

/**
 * **El plato, arriba y grande** (0199, 27; maqueta aprobada el 22-dic): su foto, cuántos son y cómo va, para
 * saber cuál es sin leer. Es la cabecera de la ventana del plato, en la nota, al cambiarlo, al devolverlo y
 * al quitarlo. Sin foto, el color de su sección con sus iniciales.
 */
export function LaCabeceraDelPlato({
  nombre,
  cantidad,
  seVe,
  estado,
  alCerrar,
}: {
  readonly nombre: string;
  readonly cantidad: number;
  readonly seVe: ComoSeVe;
  /** «En cocina», «Salió a las 14:53»: con su icono y su color. */
  readonly estado: ReactNode;
  readonly alCerrar: () => void;
}) {
  return (
    <header className="cara-de-la-hoja">
      <span
        aria-hidden="true"
        className="cara-fondo"
        style={{ '--sc': elAcentoDelColor(seVe.color) } as CSSProperties}
      >
        {seVe.foto === null ? (
          <span className="iniciales-del-plato absolute inset-0 letra-[54px] opacity-90">
            {lasInicialesDelPlato(nombre)}
          </span>
        ) : (
          <LaFoto foto={seVe.foto} miniatura={seVe.miniatura} />
        )}
      </span>
      <span className="cara-numero">{cantidad}</span>
      <div className="min-w-0 flex-1 pr-[52px]">
        <h2 className="line-clamp-2 [overflow-wrap:anywhere] letra-[24px] font-extrabold leading-[1.12]">
          {nombre}
        </h2>
        <p className="cara-estado">{estado}</p>
      </div>
      <CerrarLaCara alCerrar={alCerrar} />
    </header>
  );
}

/** La grande encima de la pequeña: sin internet, o mientras llega, se ve la que ya estaba en la carta. */
function LaFoto({ foto, miniatura }: { readonly foto: string; readonly miniatura: string | null }) {
  return (
    <>
      {miniatura !== null && (
        <img src={miniatura} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      {foto !== miniatura && (
        <img
          src={foto}
          alt=""
          className="absolute inset-0 size-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
    </>
  );
}

export function CerrarLaCara({ alCerrar }: { readonly alCerrar: () => void }) {
  return (
    <button type="button" aria-label="Cerrar" onClick={alCerrar} className="cara-cerrar">
      <IconoCerrar size={20} aria-hidden />
    </button>
  );
}

/** La foto pequeña de una lista, con cuántos son encima si es más de uno. */
export function ElPlatoEnPequeno({
  nombre,
  cantidad,
  seVe,
}: {
  readonly nombre: string;
  readonly cantidad: number;
  readonly seVe: ComoSeVe;
}) {
  return (
    <span aria-hidden="true" className="relative size-[50px] shrink-0">
      {seVe.miniatura === null ? (
        <span
          className="iniciales-del-plato size-full rounded-[13px] letra-[17px]"
          style={{ '--sc': elAcentoDelColor(seVe.color) } as CSSProperties}
        >
          {lasInicialesDelPlato(nombre)}
        </span>
      ) : (
        <img src={seVe.miniatura} alt="" className="size-full rounded-[13px] object-cover" />
      )}
      {cantidad > 1 && <b className="cuantos-son">{cantidad}</b>}
    </span>
  );
}
