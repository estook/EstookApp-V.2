import { TuCobroConTarjeta } from '../tarjeta/TuCobroConTarjeta.tsx';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { Que } from './piezas.tsx';

/** **Ajustes › Cobro con tarjeta** (0161; con su estado en la fila desde la 0272). */
export function CobroConTarjeta({ ajustes, sabe }: DeLaSeccion) {
  const { abierto, cerrar } = usarLaHojaAbierta('cobro-con-tarjeta', ajustes);
  const conAlta = (sabe.van?.cobro?.estado ?? 'sin_empezar') !== 'sin_empezar';
  return (
    <>
      <Filas ajustes={ajustes} sabe={sabe} />
      {abierto !== null && (
        <HojaDelAjuste ajuste={abierto} pie="nada" amplia alCerrar={cerrar}>
          <div className="flex flex-col gap-e4">
            <TuCobroConTarjeta />
            {conAlta && (
              <ul className="aj-enlista">
                <li>
                  <Que titulo="Cobrar en el móvil" debajo="Con la app de Estook TPV para Android" />
                  <span className="aj-chip pronto">Próximamente</span>
                </li>
              </ul>
            )}
          </div>
        </HojaDelAjuste>
      )}
    </>
  );
}
