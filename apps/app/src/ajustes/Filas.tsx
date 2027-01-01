import type { ReactNode } from 'react';
import { usarIrAUnAjuste } from '../ganchos/usarIrAUnAjuste.ts';
import { rutaDelAjuste, type Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { comoVa, type Estado, type LoQueSeSabe } from './comoVanLosAjustes.ts';
import { Caja, FilaDeAjuste } from './piezas.tsx';

/** Lo que recibe cada sección: sus ajustes, los que esa persona ve, y cómo está cada uno. */
export interface DeLaSeccion {
  readonly ajustes: readonly Ajuste[];
  readonly sabe: LoQueSeSabe;
  /** En Pausa o en solo lectura: se mira y no se cambia. */
  readonly soloMirar: boolean;
}

/** Las filas de una caja. Cada una dice cómo está; `pone` cambia lo que dice la suya. */
export function Filas({
  ajustes,
  sabe,
  pone = {},
  estados = {},
  rojas = [],
  children,
}: {
  readonly ajustes: readonly Ajuste[];
  readonly sabe: LoQueSeSabe;
  readonly pone?: Readonly<Record<string, string | undefined>>;
  /** Cómo está la suya, si la sección lo sabe mejor que el resumen. */
  readonly estados?: Readonly<Record<string, Estado | undefined>>;
  readonly rojas?: readonly string[];
  /** Una fila más, de las que se tocan ahí mismo. */
  readonly children?: ReactNode;
}) {
  const ir = usarIrAUnAjuste();
  if (ajustes.length === 0 && children === undefined) return null;
  return (
    <Caja>
      {ajustes.map((ajuste) => {
        const va = comoVa(ajuste.id, sabe);
        return (
          <FilaDeAjuste
            key={ajuste.id}
            ajuste={ajuste}
            pone={pone[ajuste.id] ?? va.pone}
            estado={estados[ajuste.id] ?? va.estado}
            rojo={rojas.includes(ajuste.id)}
            alAbrir={() => {
              ir(ajuste.va?.ruta ?? rutaDelAjuste(ajuste));
            }}
          />
        );
      })}
      {children}
    </Caja>
  );
}
