import type { ReactNode } from 'react';
import { TusPreciosDeCompra } from '../almacen/TusPreciosDeCompra.tsx';
import { TuMarca } from '../marca/TuMarca.tsx';
import { CuandoEsLlegarTarde } from '../pantallas/CuandoEsLlegarTarde.tsx';
import { DatosDelLocal } from '../pantallas/DatosDelLocal.tsx';
import { DondeSeFicha } from '../pantallas/DondeSeFicha.tsx';
import { LasPausas } from '../pantallas/LasPausas.tsx';
import { TuLocalEnGoogle } from '../pantallas/TuLocalEnGoogle.tsx';
import { TusObjetivos } from '../pantallas/TusObjetivos.tsx';
import type { LoQueSeSabe } from './comoVanLosAjustes.ts';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste, type PieDeLaHoja } from './HojaDelAjuste.tsx';
import { LaHojaDelLogoEnElTicket } from './LogoEnElTicket.tsx';
import { LaSubidaQueAvisa } from './LaSubidaQueAvisa.tsx';

interface LoDeDentro {
  readonly pie: PieDeLaHoja;
  readonly amplia?: boolean;
  readonly contenido: (sabe: LoQueSeSabe) => ReactNode;
}

/** Cada hoja de las tres secciones cortas del local: qué lleva dentro, y cómo se guarda. */
const LO_DE_DENTRO: Readonly<Record<string, LoDeDentro>> = {
  'datos-del-local': { pie: 'guardar', contenido: () => <DatosDelLocal /> },
  google: { pie: 'nada', contenido: () => <TuLocalEnGoogle /> },
  'tu-marca': { pie: 'listo', contenido: () => <TuMarca /> },
  'donde-esta-el-local': {
    pie: 'listo',
    contenido: (sabe) => <DondeSeFicha posicionDe={sabe.van?.local?.posicionDe ?? null} />,
  },
  'llegar-tarde': { pie: 'listo', contenido: () => <CuandoEsLlegarTarde /> },
  pausas: { pie: 'listo', contenido: () => <LasPausas /> },
  // Dos columnas, y el semáforo de esta semana.
  objetivos: { pie: 'guardar', amplia: true, contenido: () => <TusObjetivos /> },
  'precios-de-compra': { pie: 'listo', contenido: () => <TusPreciosDeCompra /> },
  'subida-de-precio': { pie: 'listo', contenido: () => <LaSubidaQueAvisa /> },
};

/** **Datos y marca, Fichajes, y Costes y objetivos** (0272): una fila por ajuste, y su hoja. */
export function DelLocal({
  seccion,
  ajustes,
  sabe,
  soloMirar,
}: DeLaSeccion & { readonly seccion: 'local' | 'fichajes' | 'costes' }) {
  const { abierto, cerrar } = usarLaHojaAbierta(seccion, ajustes);
  const dentro = abierto === null ? undefined : LO_DE_DENTRO[abierto.id];
  return (
    <>
      <Filas ajustes={ajustes} sabe={sabe} />
      {abierto?.id === 'logo-en-el-ticket' && (
        <LaHojaDelLogoEnElTicket ajuste={abierto} soloMirar={soloMirar} alCerrar={cerrar} />
      )}
      {abierto !== null && dentro !== undefined && (
        <HojaDelAjuste
          ajuste={abierto}
          pie={dentro.pie}
          amplia={dentro.amplia === true}
          soloMirar={soloMirar}
          alCerrar={cerrar}
        >
          {dentro.contenido(sabe)}
        </HojaDelAjuste>
      )}
    </>
  );
}
