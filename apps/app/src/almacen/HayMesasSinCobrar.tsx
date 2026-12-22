import { Hoja } from '@estook/ui';
import { IconoCubiertos, IconoHecho, IconoLuna } from '@estook/iconos';
import { MosaicoDe, Opcion } from '../compras/piezas.tsx';
import { OpcionDeColor } from './OpcionDeColor.tsx';

/** Más no se leen de un vistazo. */
const A_LA_VISTA = 8;

/**
 * Antes de contar, con mesas abiertas (0199, 27): lo que están tomando ya no está en la cámara, y se
 * restará otra vez al cobrar. **Avisa y no para**: se puede contar igual.
 */
export function HayMesasSinCobrar({
  mesas,
  alCerrar,
  alContar,
}: {
  readonly mesas: readonly string[];
  readonly alCerrar: () => void;
  readonly alContar: () => void;
}) {
  return (
    <Hoja
      abierta
      ajustada
      estrecha
      alCerrar={alCerrar}
      titulo={
        mesas.length === 1
          ? 'Hay 1 mesa sin cobrar'
          : `Hay ${String(mesas.length)} mesas sin cobrar`
      }
    >
      <div className="flex flex-col gap-e3 pt-e3 pb-[env(safe-area-inset-bottom)]">
        <ul className="flex flex-wrap gap-e2">
          {mesas.slice(0, A_LA_VISTA).map((mesa, i) => (
            <li
              key={`${mesa}-${String(i)}`}
              className="inline-flex max-w-full items-center gap-e2 rounded-redondo bg-info-suave px-[14px] py-[9px] text-[0.90625rem] font-bold text-info"
            >
              <IconoCubiertos size={16} aria-hidden className="shrink-0" />
              <span className="truncate">{mesa}</span>
            </li>
          ))}
          {mesas.length > A_LA_VISTA && (
            <li className="self-center text-secundario text-texto-suave">
              y {String(mesas.length - A_LA_VISTA)} más
            </li>
          )}
        </ul>
        <p className="text-cuerpo text-texto-suave">
          Lo que están tomando ya no está en la cámara, pero se restará al cobrar.
        </p>
        <OpcionDeColor
          degradado="historial"
          icono={<IconoLuna size={20} />}
          titulo="Mejor al cerrar"
          debajo="Con todo cobrado, cuadra"
          alPulsar={alCerrar}
        />
        <Opcion
          mosaico={
            <MosaicoDe color="naranja">
              <IconoHecho size={20} />
            </MosaicoDe>
          }
          titulo="Contar ahora"
          debajo="Si es de algo que no están tomando"
          alPulsar={alContar}
        />
      </div>
    </Hoja>
  );
}
