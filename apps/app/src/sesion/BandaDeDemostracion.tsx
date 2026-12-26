import { usarSesion } from './Sesion.tsx';

/**
 * La barra de la demostración (M5). «Modo demostración aparte, con un restaurante ficticio entero. **Se entra
 * y se sale sin dejar rastro**» (Manifiesto 8).
 *
 * Tiene que verse: el servidor para las escrituras, y sin esta barra quien pulsaba «Guardar» se llevaba un
 * error sin que nadie le hubiera avisado. Va arriba del todo y en toda la pantalla porque es una condición de
 * la sesión entera, y lleva su propia salida.
 */
export function BandaDeDemostracion() {
  const { yo, salir } = usarSesion();
  if (yo?.esDemostracion !== true) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-e2 bg-texto px-e3 py-e2 text-center">
      <span className="text-secundario font-medium text-superficie">
        Estás viendo una demostración. Puedes trastear: no se guarda nada.
      </span>
      <button
        type="button"
        onClick={() => {
          void salir();
        }}
        className="min-h-toque rounded-medio bg-superficie px-e3 text-secundario font-semibold text-texto"
      >
        Salir de la demostración
      </button>
    </div>
  );
}
