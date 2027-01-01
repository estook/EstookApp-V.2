import { IconoHecho } from '@estook/iconos';
import {
  laSeccion,
  loQueHay,
  type Ajuste,
  type IdDeSeccion,
} from '../pantallas/lasSeccionesDeAjustes.ts';
import { Aparato } from './Aparato.tsx';
import { Avisos } from './Avisos.tsx';
import { Canales } from './Canales.tsx';
import { CobroConTarjeta } from './CobroConTarjeta.tsx';
import { comoVaLaSeccion, type LoQueSeSabe } from './comoVanLosAjustes.ts';
import { Cuenta } from './Cuenta.tsx';
import { DelLocal } from './DelLocal.tsx';
import { Facturacion } from './Facturacion.tsx';
import type { DeLaSeccion } from './Filas.tsx';
import { Organizacion } from './Organizacion.tsx';
import { conMedida } from './medidas.ts';
import { Chip, FichaDeLaSeccion, FilasEnHueso } from './piezas.tsx';
import { Suscripcion } from './Suscripcion.tsx';

/** Una sección: su cabecera de color, con cómo va, y lo de dentro. */
export function LaSeccion({
  id,
  ajustes,
  sabe,
  soloMirar,
  llegando,
}: {
  readonly id: IdDeSeccion;
  /** Todos los que ve: aquí se queda con los suyos. */
  readonly ajustes: readonly Ajuste[];
  readonly sabe: LoQueSeSabe;
  readonly soloMirar: boolean;
  readonly llegando: boolean;
}) {
  const seccion = laSeccion(id);
  const { nombre, color } = seccion;
  const suyos = ajustes.filter((a) => a.seccion === id);
  const de: DeLaSeccion = { ajustes: suyos, sabe, soloMirar };
  return (
    <>
      <header className="aj-cabeza" style={conMedida({ color })}>
        <FichaDeLaSeccion id={id} lado={48} />
        <div className="aj-que">
          <h2>{nombre}</h2>
          <p>{loQueHay(seccion, sabe.cuenta?.conEstookTpv !== false)}</p>
        </div>
        <ComoVa ajustes={suyos} sabe={sabe} />
      </header>
      {/* En los canales, lo que hay depende de lo que se está leyendo: las filas no aparecen de golpe. */}
      {id === 'canales' && llegando ? <FilasEnHueso que={nombre} /> : lasDeDentro(id, de)}
    </>
  );
}

function lasDeDentro(id: IdDeSeccion, de: DeLaSeccion) {
  switch (id) {
    case 'cuenta':
      return <Cuenta {...de} />;
    case 'aparato':
      return <Aparato {...de} />;
    case 'avisos':
      return <Avisos {...de} />;
    case 'local':
    case 'fichajes':
    case 'costes':
      return <DelLocal seccion={id} {...de} />;
    case 'canales':
      return <Canales {...de} />;
    case 'facturacion':
      return <Facturacion {...de} />;
    case 'cobro-con-tarjeta':
      return <CobroConTarjeta {...de} />;
    case 'suscripcion':
      return <Suscripcion {...de} />;
    case 'organizacion':
      return <Organizacion {...de} />;
  }
}

/** «Falta 1», «En marcha», «Listo»: lo peor que tenga dentro. */
function ComoVa({
  ajustes,
  sabe,
}: {
  readonly ajustes: readonly Ajuste[];
  readonly sabe: LoQueSeSabe;
}) {
  const va = comoVaLaSeccion(ajustes, sabe);
  if (va === null) return null;
  switch (va.estado) {
    case 'falta':
      return (
        <span className="aj-chip falta">
          {va.cuantos === 1 ? 'Falta 1' : `Faltan ${String(va.cuantos)}`}
        </span>
      );
    case 'bien':
      return (
        <span className="aj-chip lista">
          <IconoHecho size={14} aria-hidden />
          Listo
        </span>
      );
    default:
      return <Chip estado={va.estado} />;
  }
}
