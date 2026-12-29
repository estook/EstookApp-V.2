import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Cargando,
  Deshacer,
  DONDE_SE_GUARDA_EL_DEL_ADMIN,
  ProveedorDeDeshacer,
  usarTema,
  type Tema,
} from '@estook/ui';
import type { Entorno } from '@estook/utiles';
import { Armazon } from './armazon/Armazon.tsx';
import type { Seccion } from './armazon/secciones.ts';
import { Catalogo } from './catalogo/Catalogo.tsx';
import { Administradores } from './pantallas/Administradores.tsx';
import { Auditoria } from './pantallas/Auditoria.tsx';
import { OfertaGeneral } from './pantallas/Oferta.tsx';
import { FogonEnElAdmin } from './pantallas/Fogon.tsx';
import { FacturacionEnElAdmin } from './pantallas/Facturacion.tsx';
import { Clientes, type Origen } from './pantallas/Clientes.tsx';
import { Rentabilidad } from './pantallas/Rentabilidad.tsx';
import { Vendedores } from './pantallas/Vendedores.tsx';
import { Ventas, type PestanaQueSeAbre } from './pantallas/Ventas.tsx';
import {
  Entrar,
  EscribirElCodigo,
  MontarElSegundoFactor,
  PonerMiContrasena,
} from './sesion/Puerta.tsx';
import { ProveedorDeSesion } from './sesion/ProveedorDeSesion.tsx';
import { usarSesion } from './sesion/Sesion.tsx';

/**
 * El admin de Estook (M3, con su puerta desde la 0041).
 *
 * Hasta la 0041 esto era el catálogo del sistema de diseño, suelto y a la vista de
 * cualquiera. Ahora **todo va detrás de la puerta**: el catálogo es una sección
 * más, al lado de quién tiene acceso y de lo que se ha hecho. Los clientes llegaron
 * con A2 y son lo primero que se ve; los vendedores, con A3 (0076); las ventas, con A4
 * (0077), al lado de los clientes. El menú y el aspecto de hoy, de la 0245 (`armazon/`).
 *
 * El proveedor de deshacer está aquí y no dentro de una pantalla porque la barra
 * vive en la raíz: si estuviera dentro, navegar se la llevaría.
 */
export interface AplicacionProps {
  readonly entorno: Entorno;
  readonly sesionId: string;
}

const cache = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true } },
});

export function Aplicacion(props: AplicacionProps) {
  return (
    <QueryClientProvider client={cache}>
      <ProveedorDeDeshacer>
        <ProveedorDeSesion>
          <LaPuerta {...props} />
        </ProveedorDeSesion>
        <Deshacer />
      </ProveedorDeDeshacer>
    </QueryClientProvider>
  );
}

/**
 * Qué pantalla toca. **El orden importa**: el código va antes que la contraseña,
 * porque cambiarla exige haber pasado ya el segundo factor; y montarlo va después
 * de la contraseña, porque montarlo con la que salió por pantalla sería montarlo
 * sobre una cuenta que otra persona ha podido ver.
 */
function LaPuerta(props: AplicacionProps) {
  const { yo, cargando } = usarSesion();
  // Aquí, y no dentro: también la puerta va en el tema elegido.
  const { tema, poner } = usarTema(DONDE_SE_GUARDA_EL_DEL_ADMIN);

  if (cargando) {
    return (
      <main className="zona-admin flex min-h-dvh items-center justify-center">
        <Cargando que="Comprobando quién eres" />
      </main>
    );
  }
  if (yo === null) return <Entrar />;
  if (yo.faltaElCodigo) return <EscribirElCodigo />;
  if (yo.debeCambiarClave) return <PonerMiContrasena />;
  if (!yo.conDobleFactor) return <MontarElSegundoFactor />;
  return <Dentro {...props} tema={tema} alCambiarTema={poner} />;
}

function Dentro({
  entorno,
  sesionId,
  tema,
  alCambiarTema,
}: AplicacionProps & {
  readonly tema: Tema;
  readonly alCambiarTema: (tema: Tema) => void;
}) {
  const [seccion, setSeccion] = useState<Seccion>('clientes');
  // Tocar «Vendedores» en el menú estando en la ficha de uno vuelve a la lista.
  const [vueltas, setVueltas] = useState(0);
  // La pestaña con que se abre Clientes, y una vuelta para que se abra de nuevo con
  // ella aunque ya estuviera montada (A4: tocar una cifra de Ventas).
  const [deClientes, setDeClientes] = useState<{
    pestana: PestanaQueSeAbre | 'todos';
    origen: Origen;
    vez: number;
  }>({ pestana: 'todos', origen: 'todos', vez: 0 });

  return (
    <Armazon
      seccion={seccion}
      alIr={(a) => {
        setSeccion(a);
        setVueltas((n) => n + 1);
      }}
      tema={tema}
      alCambiarTema={alCambiarTema}
    >
      {seccion === 'diseno' ? (
        <Catalogo key={tema} entorno={entorno} sesionId={sesionId} enOscuro={tema === 'oscuro'} />
      ) : (
        <div className="zona-admin">
          {seccion === 'clientes' ? (
            <Clientes
              key={deClientes.vez}
              pestanaInicial={deClientes.pestana}
              origenInicial={deClientes.origen}
            />
          ) : seccion === 'ventas' ? (
            <Ventas
              alVerClientes={(pestana) => {
                setDeClientes((antes) => ({ pestana, origen: 'todos', vez: antes.vez + 1 }));
                setSeccion('clientes');
              }}
            />
          ) : seccion === 'rentabilidad' ? (
            <Rentabilidad
              alVerClientes={() => {
                setDeClientes((antes) => ({
                  pestana: 'todos',
                  origen: 'todos',
                  vez: antes.vez + 1,
                }));
                setSeccion('clientes');
              }}
            />
          ) : seccion === 'vendedores' ? (
            <Vendedores
              key={vueltas}
              alVerLosDeLaWeb={() => {
                setDeClientes((antes) => ({
                  pestana: 'todos',
                  origen: 'web',
                  vez: antes.vez + 1,
                }));
                setSeccion('clientes');
              }}
            />
          ) : seccion === 'administradores' ? (
            <Administradores />
          ) : seccion === 'oferta' ? (
            <OfertaGeneral />
          ) : seccion === 'fogon' ? (
            <FogonEnElAdmin />
          ) : seccion === 'facturacion' ? (
            <FacturacionEnElAdmin />
          ) : (
            <Auditoria />
          )}
        </div>
      )}
    </Armazon>
  );
}
