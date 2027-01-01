import type { ReactNode } from 'react';
import { IconoAparatos, IconoLuna, IconoSol, IconoTamanoDeLetra, IconoVer } from '@estook/iconos';
import {
  COMO_SE_LLAMA,
  COMO_SE_LLAMA_EL_TEMA,
  CUANTO_MULTIPLICA,
  TAMANOS,
  TEMAS,
  usarDeshacer,
  usarModoCocina,
  usarTamanoDeLetra,
  usarTema,
  type TamanoDeLetra,
} from '@estook/ui';
import type { DeLaSeccion } from './Filas.tsx';
import { Pastillas } from './Opciones.tsx';
import { Caja, FilaConInterruptor } from './piezas.tsx';

const ICONO_DEL_TEMA = {
  claro: <IconoSol size={18} />,
  oscuro: <IconoLuna size={18} />,
  sistema: <IconoAparatos size={18} />,
} as const;

/**
 * **Ajustes › Pantalla** (0272): la letra, el tema y el modo cocina. Se tocan aquí mismo, sin hoja: son cómo se
 * ve **este aparato** y el cambio se ve al momento. Lo que hace el modo cocina, en `estilos/cocina.css`.
 */
export function Aparato({ ajustes }: DeLaSeccion) {
  const { tamano, poner } = usarTamanoDeLetra();
  const { tema, poner: ponerTema } = usarTema();
  const cocina = usarModoCocina();
  const { sePuedeDeshacer } = usarDeshacer();
  const elModoCocina = ajustes.find((a) => a.id === 'modo-cocina');

  const cambiarTamano = (nuevo: TamanoDeLetra) => {
    const antes = tamano;
    poner(nuevo);
    if (antes === nuevo) return;
    sePuedeDeshacer({
      que: `Letra ${COMO_SE_LLAMA[nuevo].toLowerCase()}`,
      deshacer: () => {
        poner(antes);
      },
    });
  };

  return (
    <Caja>
      <Trozo id="tamano-de-letra" titulo="Tamaño de letra">
        <Pastillas
          etiqueta="Tamaño de letra"
          opciones={TAMANOS.map((cual) => ({
            valor: cual,
            icono: <IconoTamanoDeLetra size={18} />,
            nombre: (
              <span style={{ fontSize: `${String(15 * CUANTO_MULTIPLICA[cual])}px` }}>
                {COMO_SE_LLAMA[cual]}
              </span>
            ),
          }))}
          valor={tamano}
          alElegir={cambiarTamano}
        />
      </Trozo>
      <Trozo id="tema" titulo="Elige tu tema">
        <Pastillas
          etiqueta="Elige tu tema"
          opciones={TEMAS.map((cual) => ({
            valor: cual,
            nombre: COMO_SE_LLAMA_EL_TEMA[cual],
            icono: ICONO_DEL_TEMA[cual],
          }))}
          valor={tema}
          alElegir={ponerTema}
        />
      </Trozo>
      {elModoCocina !== undefined && (
        <FilaConInterruptor
          ajuste={elModoCocina}
          pone="Botones y letra grandes, más contraste y todo con un toque, para tocar con guantes"
          puesto={cocina.puesto}
          alCambiar={(nuevo) => {
            cocina.poner(nuevo);
            sePuedeDeshacer({
              que: nuevo ? 'Modo cocina puesto' : 'Modo cocina quitado',
              deshacer: () => {
                cocina.poner(!nuevo);
              },
            });
          }}
        >
          {cocina.puesto && (
            <p className="flex items-start gap-e2 px-e4 pb-e4 text-secundario text-texto-suave">
              <IconoVer size={18} className="mt-[2px] shrink-0" />
              Los botones no bajan de 64 píxeles y el texto se lee a más de dos metros. Si has
              elegido letra grande, sigue siendo más grande que la normal.
            </p>
          )}
        </FilaConInterruptor>
      )}
    </Caja>
  );
}

function Trozo({
  id,
  titulo,
  children,
}: {
  readonly id: string;
  readonly titulo: string;
  readonly children: ReactNode;
}) {
  return (
    <section id={id} className="aj-trozo">
      <h3>{titulo}</h3>
      {children}
    </section>
  );
}
