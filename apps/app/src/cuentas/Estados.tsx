import { IconoSinConexion } from '@estook/iconos';
import { usarHayRed } from '../ganchos/usarLaRed.ts';

/** Cargando y sin poder leerlas (0232, lámina 8): los mismos huecos que luego se llenan. */

export function CargandoLasCuentas({ filas = 3 }: { readonly filas?: number }) {
  return (
    <>
      <p role="status" className="sr-only">
        Cargando las cuentas
      </p>
      <div aria-hidden className="cc-tarjeta ct-reparto flex flex-col gap-[14px]">
        <span className="cc-hueco" style={{ width: 150, height: 18 }} />
        <span className="cc-hueco" style={{ width: '100%', height: 27, borderRadius: 9 }} />
        {[0, 1, 2].map((i) => (
          <span key={i} className="cc-hueco" style={{ width: '100%', height: 14 }} />
        ))}
      </div>
      <div aria-hidden className="cc-tarjeta">
        <header>
          <span className="cc-hueco" style={{ width: 130, height: 17 }} />
        </header>
        {Array.from({ length: filas }, (_, i) => (
          <div key={i} className="cc-fila">
            <span className="cuerpo flex flex-col gap-[9px]">
              <span className="cc-hueco" style={{ width: '64%', height: 14 }} />
              <span className="cc-hueco" style={{ width: '82%', height: 12 }} />
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

export function NoSeHanLeido({ alReintentar }: { readonly alReintentar: () => void }) {
  const hayRed = usarHayRed();
  return (
    <div className="cc-aviso rojo" role="alert">
      <IconoSinConexion size={20} />
      <div className="cuerpo">
        <strong>{hayRed ? 'No se han podido leer las cuentas' : 'Sin conexión'}</strong>
        <span>
          {hayRed ? 'Lo guardado no se ha perdido.' : 'Las cuentas salen en cuanto vuelva.'}
        </span>
      </div>
      <button type="button" className="cc-boton chico" onClick={alReintentar}>
        Reintentar
      </button>
    </div>
  );
}
