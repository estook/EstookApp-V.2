import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconoUbicacion } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Boton } from '@estook/ui';
import { Pastillas } from '../ajustes/Opciones.tsx';
import { Que } from '../ajustes/piezas.tsx';
import type { MiFichaje } from '../equipo/contrato.ts';
import { preguntarDondeEstoy } from '../ganchos/usarFichar.ts';
import { CLAVE_DE_COMO_VAN } from '../ganchos/usarLosAjustes.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Dónde está el local · para que un fichaje diga si se hizo en el local.
 *
 * ── Por qué con un botón y no con la dirección ──────────────────────────────
 *
 * Porque sale mejor: quien lo pone está **en el local**, y el móvil sabe dónde está
 * con más precisión que cualquier dirección. Desde M7 la ubicación también puede
 * salir de la ficha de Google (decisión 0040), y **la marcada aquí manda** sobre la de
 * Google. Está en Ajustes › Fichajes desde la 0272: es para fichar, no para el cliente.
 *
 * Sin esto, los fichajes guardan su posición igual y no se comparan con nada. Se
 * puede poner cualquier día sin perder lo de antes.
 */
export function DondeSeFicha({
  posicionDe,
}: {
  /** De dónde sale la de ahora. Nulo sin ninguna, o si no se sabe todavía. */
  readonly posicionDe: 'a_mano' | 'google' | null;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [noLaDio, setNoLaDio] = useState(false);
  /** Con cuánta precisión se marcó la última vez, en metros. Solo en esta visita. */
  const [precision, setPrecision] = useState<number | null>(null);

  const consulta = useQuery({
    queryKey: ['mi_fichaje'],
    retry: 1,
    queryFn: async (): Promise<MiFichaje> => {
      const respuesta = await cliente.consultar<MiFichaje>('mi_fichaje');
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });

  const puesto = consulta.data?.elLocalSabeDondeEsta === true;
  const radio = consulta.data?.radioMetros ?? 100;

  async function guardar(cuerpo: Record<string, unknown>) {
    setError(null);
    const respuesta = await cliente.ejecutar('poner_donde_esta_el_local', cuerpo);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await cache.invalidateQueries({ queryKey: [CLAVE_DE_COMO_VAN] });
    await cache.invalidateQueries({ queryKey: ['mi_fichaje'] });
    await cache.invalidateQueries({ queryKey: ['fichajes_de_hoy'] });
  }

  async function aqui() {
    setNoLaDio(false);
    setPrecision(null);
    setBuscando(true);
    const donde = await preguntarDondeEstoy();
    setBuscando(false);
    if (!('donde' in donde)) {
      setNoLaDio(true);
      return;
    }
    setPrecision(donde.donde.precision ?? null);
    await guardar({
      latitud: donde.donde.latitud,
      longitud: donde.donde.longitud,
      radio_metros: radio,
    });
  }

  /**
   * Más de cien metros de error es marcar la manzana, no el local. Pasa en un
   * ordenador o un TPV, que no tienen GPS y se sitúan por la wifi o por la
   * conexión: se marca igual —algo es mejor que nada— y se dice cómo mejorarlo.
   */
  const pocoPreciso = precision !== null && precision > 100;

  if (consulta.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer desde dónde se ficha">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }

  return (
    <div className="flex flex-col gap-e4">
      {error !== null && (
        <Aviso tono="mal" titulo={error.quePasa}>
          {error.queSePuedeHacer}
        </Aviso>
      )}
      {noLaDio && (
        <Aviso tono="atencion" titulo="El móvil no ha dado la ubicación">
          Activa la ubicación y dale permiso a Estook, y vuelve a probar.
        </Aviso>
      )}
      {pocoPreciso && (
        <Aviso tono="atencion" titulo={`Marcado, pero con ±${String(precision)} m de error`}>
          Este aparato se sitúa por la conexión, no por GPS. Márcalo desde un móvil, dentro del
          local y con la ubicación exacta activada.
        </Aviso>
      )}

      {puesto ? (
        <Aviso
          tono="bien"
          titulo={
            precision !== null && !pocoPreciso
              ? `El punto que has marcado, con ±${String(precision)} m de error`
              : posicionDe === 'google'
                ? 'La ubicación de tu ficha de Google'
                : 'El punto que marcasteis en el local'
          }
        >
          Cada fichaje dice a cuántos metros del local se hizo.
        </Aviso>
      ) : (
        <Aviso tono="info" titulo="Sin marcar">
          Los fichajes se guardan igual, pero no se sabe si se hicieron en el local.
        </Aviso>
      )}

      <ul className="aj-enlista">
        <li className="flex-wrap">
          <Que
            titulo="El punto exacto, marcado a mano"
            debajo="Estando dentro del local suele ser más exacto que el de Google, y es el que manda"
          />
          <Boton
            tono={puesto ? 'secundario' : 'principal'}
            icono={<IconoUbicacion size={18} />}
            cargando={buscando}
            textoCargando="Buscando dónde estás"
            onClick={() => {
              void aqui();
            }}
          >
            {puesto ? 'Volver a marcarlo desde aquí' : 'Estoy en el local: márcalo'}
          </Boton>
        </li>
      </ul>

      {puesto && (
        <div className="flex flex-col gap-e2">
          <p className="text-cuerpo font-semibold">Cuenta como en el local hasta</p>
          <Pastillas
            etiqueta="Cuenta como en el local hasta"
            opciones={[...new Set([50, 100, 200, 500, radio])]
              .sort((a, b) => a - b)
              .map((metros) => ({ valor: metros, nombre: `${String(metros)} m` }))}
            valor={radio}
            alElegir={(metros) => {
              // Solo el radio: sin coordenadas en el cuerpo, el comando deja
              // las que hay. Mandarlas a nulo las borraría.
              void guardar({ radio_metros: metros });
            }}
          />
        </div>
      )}
    </div>
  );
}
