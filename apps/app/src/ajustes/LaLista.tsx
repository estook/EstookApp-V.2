import { useNavigate } from 'react-router-dom';
import type { LosAjustes } from '../ganchos/usarLosAjustes.ts';
import {
  loQueHay,
  type GrupoDeAjustes,
  type IdDeSeccion,
  type Seccion,
} from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoVaLaSeccion, type LoQueSeSabe } from './comoVanLosAjustes.ts';
import { PUESTA_EN_MARCHA, RUTA_DE_LA_PUESTA } from './laPuesta.ts';
import { BotonDeLaPuesta } from './PuestaEnMarcha.tsx';
import { Chip, FichaDeLaSeccion } from './piezas.tsx';

const GRUPOS: readonly GrupoDeAjustes[] = ['tu', 'local', 'empresa'];

/** La lista de secciones, en tres grupos: tú, tu local y tu empresa. Arriba, la Puesta en marcha. */
export function LaLista({
  los,
  secciones,
  abierta,
}: {
  readonly los: LosAjustes;
  readonly secciones: readonly Seccion[];
  readonly abierta: IdDeSeccion | typeof PUESTA_EN_MARCHA | null;
}) {
  const { yo } = usarSesion();
  const navegar = useNavigate();
  const nombre: Readonly<Record<GrupoDeAjustes, string>> = {
    tu: 'Tú',
    local: yo?.local?.nombre ?? 'Tu local',
    empresa: 'Tu empresa',
  };
  const grupos = GRUPOS.map((grupo) => ({
    grupo,
    suyas: secciones.filter((s) => s.grupo === grupo),
  })).filter((g) => g.suyas.length > 0);

  return (
    <nav className="aj-lista" aria-label="Secciones de Ajustes">
      {los.conPuesta && (
        <BotonDeLaPuesta
          cuenta={los.cuenta}
          abierta={abierta === PUESTA_EN_MARCHA}
          alAbrir={() => {
            void navegar(RUTA_DE_LA_PUESTA);
          }}
        />
      )}
      {grupos.map(({ grupo, suyas }) => (
        <div key={grupo} className="contents">
          {/* A un empleado le sale solo lo suyo: no hace falta decir de quién es. */}
          {grupos.length > 1 && <h2>{nombre[grupo]}</h2>}
          <div className="aj-grupo">
            {suyas.map((seccion) => (
              <button
                key={seccion.id}
                type="button"
                className="aj-seccion"
                aria-current={abierta === seccion.id ? 'page' : undefined}
                onClick={() => {
                  void navegar(`/ajustes/${seccion.id}`);
                }}
              >
                <FichaDeLaSeccion id={seccion.id} />
                <span className="aj-que">
                  {seccion.nombre}
                  <small>{loQueHay(seccion, los.quien.conEstookTpv !== false)}</small>
                </span>
                <ComoVa
                  ajustes={los.ajustes.filter((a) => a.seccion === seccion.id)}
                  sabe={los.sabe}
                />
              </button>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

function ComoVa({
  ajustes,
  sabe,
}: {
  readonly ajustes: LosAjustes['ajustes'];
  readonly sabe: LoQueSeSabe;
}) {
  const va = comoVaLaSeccion(ajustes, sabe);
  if (va === null) return null;
  if (va.estado !== 'falta') return <Chip estado={va.estado} />;
  return (
    <span className="aj-chip falta">
      <span className="aj-largo">{va.cuantos === 1 ? 'Falta ' : 'Faltan '}</span>
      {va.cuantos}
    </span>
  );
}
