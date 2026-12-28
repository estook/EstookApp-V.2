import { createContext, useContext, useState, type ComponentType } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';

/**
 * **La puerta** (0238): lo que cada sitio le presta a las pantallas del APPCC.
 *
 * Son las mismas en el móvil, en el ordenador y en la tablet de cocina, y no saben dónde están: en Gestión hay
 * alguien dentro con su sesión; en la tablet, una llave y la cara de quien la toca.
 */
export type ResultadoDeApuntar<T> =
  | { readonly tipo: 'hecho'; readonly datos: T }
  | { readonly tipo: 'guardado' }
  | { readonly tipo: 'error'; readonly error: ErrorDeLaApi };

export interface CaraDeProps {
  readonly nombre: string;
  readonly personaId?: string | null;
  readonly tamano?: number;
}

export interface LaPuertaDelAppcc {
  readonly yo: { readonly personaId: string; readonly nombre: string } | null;
  readonly CaraDe: ComponentType<CaraDeProps>;
  /** Lee una consulta. Si no sale, falla con el código del error. */
  readonly leer: <T>(nombre: string, parametros: Readonly<Record<string, string>>) => Promise<T>;
  /** Apunta, con señal o sin ella. `tocaElAlmacen`: hay que volver a leer también el Almacén. */
  readonly apuntar: <T>(
    comando: string,
    entrada: unknown,
    que: string,
    tocaElAlmacen?: boolean,
  ) => Promise<ResultadoDeApuntar<T>>;
}

/**
 * Lo que se hace viéndolo al día, y no se guarda para luego: lo que decide quien lleva el APPCC sobre el día
 * entero, sacar una etiqueta otra vez, y la foto (lo apuntado ya está, suba o no).
 */
export const SOLO_CON_INTERNET: ReadonlySet<string> = new Set([
  'cerrar_el_appcc',
  'resolver_el_problema',
  'corregir_en_el_appcc',
  'aprobar_el_appcc',
  'revisar_los_alergenos',
  'volver_a_imprimir_la_etiqueta',
  'poner_foto_del_appcc',
  // Para Sanidad (0239): se decide viéndolo al día.
  'guardar_papel_del_appcc',
  'quitar_papel_del_appcc',
  'leer_papel_del_appcc_con_fogon',
  'aprobar_los_cambios_del_appcc',
  'repasar_el_mes_del_appcc',
  'retirar_un_producto',
  'paso_de_la_retirada',
]);

const LaPuerta = createContext<LaPuertaDelAppcc | null>(null);
export const ProveedorDeLaPuerta = LaPuerta.Provider;

export function usarLaPuerta(): LaPuertaDelAppcc {
  const puerta = useContext(LaPuerta);
  if (puerta === null) throw new Error('El APPCC necesita su puerta alrededor.');
  return puerta;
}

/** Quién está leyendo o apuntando, con su foto si la tiene. */
export function CaraDe(props: CaraDeProps) {
  const { CaraDe: Suya } = usarLaPuerta();
  return <Suya {...props} />;
}

/** La misma clave de caché que `usarLectura` en Gestión: invalidar por el nombre las refresca todas. */
export function usarLeer<T>(
  nombre: string,
  parametros: Readonly<Record<string, string>> = {},
  activa = true,
) {
  const { leer } = usarLaPuerta();
  return useQuery({
    queryKey: [nombre, parametros],
    enabled: activa,
    queryFn: () => leer<T>(nombre, parametros),
  });
}

/** Apuntar algo con su «cargando» y su error. Devuelve nulo si no ha salido. */
export function usarHacerEnElAppcc() {
  const { apuntar } = usarLaPuerta();
  const [haciendo, setHaciendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- la forma de lo que vuelve la afirma quien llama, como en `cliente.ejecutar<T>`
  async function hacer<T>(
    comando: string,
    entrada: unknown,
    que: string,
    tocaElAlmacen = false,
  ): Promise<{ readonly datos: T | null } | null> {
    setError(null);
    setHaciendo(true);
    const resultado = await apuntar<T>(comando, entrada, que, tocaElAlmacen);
    setHaciendo(false);
    if (resultado.tipo === 'error') {
      setError(resultado.error);
      return null;
    }
    return { datos: resultado.tipo === 'hecho' ? resultado.datos : null };
  }
  return { hacer, haciendo, error, setError };
}
