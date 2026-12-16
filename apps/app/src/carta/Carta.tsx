import { useNavigate, useSearchParams } from 'react-router-dom';
import { Boton, Segmentado } from '@estook/ui';
import { IconoAtras } from '@estook/iconos';
import { puedeEditar, puedeVer } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLasVistasConAlgo } from '../ganchos/usarLasVistasConAlgo.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import type { LosAgotados } from './contrato.ts';
import type { MisFichas } from '../escandallos/contrato.ts';
import { BebidasDeLaCarta } from './BebidasDeLaCarta.tsx';
import { Agotados } from './Agotados.tsx';
import { Canales } from './Canales.tsx';
import { Equilibrio } from './Equilibrio.tsx';
import { LaCarta } from './LaCarta.tsx';
import { Menus } from './Menus.tsx';
import { TuZona } from './TuZona.tsx';
import type { LoQueSeAnaliza } from './comidaYBebidas.ts';

/**
 * La app Carta (M9 · 1, decisión 0086): la carta, por secciones o entera, y los
 * canales. M10 · 1 (0102): los agotados, como vista de la carta, y el equilibrio, en
 * Análisis. M10 · 2 (0104): los menús, y tu zona en Análisis. Lo que deja cada plato
 * (con Estook TPV) cae a su cartel en `PantallaDeApp`.
 *
 * **La Carta en cuatro** (0190): Comida (`/carta/carta`), Bebidas, Menús y Carta online. Análisis
 * sale de la barra: se abre con su botón, en Comida y en Bebidas, mirando la parte de la que se viene.
 */
export function Carta({ destino, vista }: { readonly destino: string; readonly vista: string }) {
  // **«Agotados» solo sale si hay alguno, y en rojo** (Richi, 11-nov; 0146, 1.5). Lo dice esta
  // pantalla, que no se desmonta al cambiar de vista; y solo a quien puede marcarlos, que es quien
  // tiene algo que hacer ahí (los demás lo ven marcado en la carta).
  const { permisos } = usarSesion();
  const puedeAgotar = puedeEditar(permisos, 'accion.marcar_agotado');
  const agotados = usarLectura<LosAgotados>('los_agotados', {}, puedeAgotar && destino === 'carta');
  // «Lo que deja» de las bebidas (0153; antes Carta › Bebidas): solo a quien ve costes, y si hay
  // algo que se monte solo.
  const veCostes = puedeVer(permisos, 'app.escandallos');
  const fichas = usarLectura<MisFichas>('mis_fichas', {}, veCostes && destino === 'bebidas');
  const conAgotados =
    !puedeAgotar || agotados.data === undefined
      ? []
      : agotados.data.platos.some((p) => p.agotado !== null)
        ? ['agotados']
        : [];
  const conLoQueDeja =
    fichas.data?.conImportes === true && fichas.data.platos.some((p) => p.seMontaSolo === true)
      ? ['lo-que-deja']
      : [];
  usarLasVistasConAlgo(
    destino === 'carta'
      ? puedeAgotar && agotados.data === undefined
        ? null
        : conAgotados
      : destino === 'bebidas'
        ? veCostes && fichas.data === undefined
          ? null
          : conLoQueDeja
        : [],
  );
  if (destino === 'canales') return <Canales />;
  if (destino === 'menus') return <Menus />;
  if (destino === 'analisis') return <ElAnalisis vista={vista} />;
  if (destino === 'bebidas') {
    return vista === 'lo-que-deja' ? <BebidasDeLaCarta /> : <LaCarta parte="bebidas" />;
  }
  if (vista === 'agotados') return <Agotados />;
  return <LaCarta parte="comida" />;
}

const LO_QUE_SE_ANALIZA: readonly { readonly valor: LoQueSeAnaliza; readonly texto: string }[] = [
  { valor: 'comida', texto: 'Comida' },
  { valor: 'bebidas', texto: 'Bebidas' },
  { valor: 'todo', texto: 'Todo' },
];

/** Lo que se mira: lo de la dirección; sin ella (desde el buscador o un enlace de antes), todo. */
function loQueSeAnaliza(de: string | null): LoQueSeAnaliza {
  return de === 'comida' || de === 'bebidas' ? de : 'todo';
}

/**
 * **Análisis, una página para toda la carta** (0190, apartado 3): lo de siempre —Equilibrio y Tu
 * zona— mirando Comida, Bebidas o Todo, y «‹ Comida» para volver a donde se estaba. Lo que se mira
 * va en la dirección (`?mirar=`), para que cambiar de Equilibrio a Tu zona no lo pierda.
 */
function ElAnalisis({ vista }: { readonly vista: string }) {
  const navegar = useNavigate();
  const [buscar, setBuscar] = useSearchParams();
  const que = loQueSeAnaliza(buscar.get('mirar'));
  const volverA = que === 'bebidas' ? 'bebidas' : 'comida';
  return (
    <div className="flex flex-col gap-e4">
      <div className="flex flex-wrap items-center justify-between gap-e2">
        <Boton
          tono="texto"
          icono={<IconoAtras size={18} />}
          onClick={() => {
            navegar(volverA === 'bebidas' ? '/carta/bebidas' : '/carta/carta');
          }}
        >
          {volverA === 'bebidas' ? 'Bebidas' : 'Comida'}
        </Boton>
        <Segmentado
          etiqueta="Qué se mira"
          valor={que}
          opciones={LO_QUE_SE_ANALIZA}
          alElegir={(valor) => {
            setBuscar({ mirar: valor }, { replace: true });
          }}
        />
      </div>
      {vista === 'tu-zona' ? <TuZona que={que} /> : <Equilibrio que={que} />}
    </div>
  );
}
