import { puedeVer } from '@estook/permisos';
import { BebidasPorTipos as LaLista, type TipoEnHoja } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarRefrescarLaCarta } from '../ganchos/usarRefrescarLaCarta.ts';
import type { PlatoEnLaLista } from '../escandallos/contrato.ts';
import { LasFotosDeTusBebidas } from './LasFotosDeTusBebidas.tsx';
import type { MiCarta } from './contrato.ts';

type ElCoste = NonNullable<PlatoEnLaLista['coste']>;

/**
 * **Carta › Bebidas, por tipos** (0185, maqueta 2; 0190, las partes 2 y 3): la de `@estook/ui`, la
 * misma que Estook TPV enseña en Ajustes › Productos › Bebidas, con la sesión de Estook. Aquí, además,
 * cada bebida se cambia de tipo con la flecha de su fila, y cada tipo se edita con su lápiz.
 */
export function BebidasPorTipos({
  datos,
  costeDe,
  alAbrir,
  alAnadir,
  alEditarTipo,
}: {
  readonly datos: MiCarta;
  readonly costeDe: ReadonlyMap<string, ElCoste>;
  readonly alAbrir: (id: string) => void;
  readonly alAnadir: (seccionId: string | null) => void;
  readonly alEditarTipo: (tipo: TipoEnHoja) => void;
}) {
  const { cliente, permisos } = usarSesion();
  const refrescar = usarRefrescarLaCarta();
  return (
    <LaLista
      datos={datos}
      costeDe={costeDe}
      veCostes={puedeVer(permisos, 'app.escandallos')}
      alAbrir={(b) => {
        alAbrir(b.id);
      }}
      alAnadir={alAnadir}
      alEditarTipo={alEditarTipo}
      cambiarDeTipo={{ cliente, alCambiado: refrescar }}
      aviso={<LasFotosDeTusBebidas datos={datos} />}
    />
  );
}
