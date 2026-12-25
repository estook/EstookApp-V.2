import * as Sentry from '@sentry/browser';
import type { Entorno } from './entorno.ts';
import { nuevaSesionId } from './correlacion.ts';
import { sinDatosPersonales } from './sin-datos-personales.ts';

/**
 * Sentry (M0), detras de nuestra propia puerta.
 *
 * Se importa por `@estook/utiles/observabilidad`, nunca desde el indice: asi el
 * servidor y las pruebas no arrastran una libreria de navegador que no necesitan.
 *
 * Sin DSN no se enciende. Es lo normal en desarrollo y en pruebas: no queremos
 * ruido de nuestra propia maquina en el panel de errores.
 */
export interface OpcionesDeObservabilidad {
  readonly dsn: string | undefined;
  readonly entorno: Entorno;
  readonly aplicacion: 'web' | 'app' | 'carta' | 'admin' | 'tpv';
  readonly version: string;
  /** El hilo de esta visita. Si no se pasa, se crea uno. */
  readonly sesion_id?: string;
}

/** Lo que se mira de un error antes de mandarlo. */
interface LoQueSeManda {
  message?: string;
  user?: { id?: string | number };
  request?: { url?: string };
  exception?: { values?: { value?: string }[] };
  breadcrumbs?: { message?: string; data?: Record<string, unknown> }[];
}

/** Una dirección sin lo que va detrás de la «?»: ahí viaja lo que alguien busca. */
const sinLaPregunta = (direccion: string) => direccion.replace(/[?#].*$/, '');

/**
 * **El error, sin nada de nadie** (0219): sin la dirección IP, sin correos, teléfonos ni documentos en
 * los textos, y las direcciones sin lo que se buscaba. De quién era, solo su identificador.
 */
export function sinLoDeNadie<T extends LoQueSeManda>(evento: T): T {
  const id = evento.user?.id;
  return {
    ...evento,
    user: { ...(id === undefined ? {} : { id }), ip_address: null },
    ...(evento.message === undefined ? {} : { message: sinDatosPersonales(evento.message) }),
    ...(evento.request?.url === undefined
      ? {}
      : { request: { url: sinLaPregunta(evento.request.url) } }),
    ...(evento.exception?.values === undefined
      ? {}
      : {
          exception: {
            ...evento.exception,
            values: evento.exception.values.map((v) =>
              v.value === undefined ? v : { ...v, value: sinDatosPersonales(v.value) },
            ),
          },
        }),
    ...(evento.breadcrumbs === undefined
      ? {}
      : {
          breadcrumbs: evento.breadcrumbs.map((miga) => ({
            ...miga,
            ...(miga.message === undefined ? {} : { message: sinDatosPersonales(miga.message) }),
            ...(miga.data === undefined
              ? {}
              : {
                  data: Object.fromEntries(
                    Object.entries(miga.data).map(([clave, valor]) => [
                      clave,
                      typeof valor === 'string' ? sinDatosPersonales(sinLaPregunta(valor)) : valor,
                    ]),
                  ),
                }),
          })),
        }),
  };
}

export function arrancarObservabilidad(opciones: OpcionesDeObservabilidad): string {
  const sesion_id = opciones.sesion_id ?? nuevaSesionId();

  if (!opciones.dsn) return sesion_id;

  Sentry.init({
    dsn: opciones.dsn,
    environment: opciones.entorno,
    // La version es el commit exacto que se publico, para que Sentry pueda
    // senalar que cambio provoco el fallo.
    release: `${opciones.aplicacion}@${opciones.version}`,
    // Nada de grabar sesiones ni capturar el contenido de la pantalla: hay datos
    // de personas y de facturacion en cada vista. En el proyecto de Sentry estan
    // apagados «Session replay» y «Tracing» a proposito, y aqui no se enciende
    // nada que ellos no tengan encendido: si algun dia hace falta medir tiempos,
    // se enciende alli y se anade aqui `tracesSampleRate`.
    sendDefaultPii: false,
    // Y ni la dirección IP ni lo que alguien haya escrito (0219): esta versión de Sentry apunta la IP
    // aunque lo de arriba esté apagado, si no se le dice que no.
    beforeSend: (evento) => sinLoDeNadie(evento),
  });

  Sentry.setTags({
    aplicacion: opciones.aplicacion,
    sesion_id,
  });

  return sesion_id;
}

/** Marca quien esta dentro, sin datos personales: solo los identificadores. */
export function identificarSesion(datos: {
  usuario_id: string;
  organizacion_id?: string;
  local_id?: string;
}): void {
  Sentry.setUser({ id: datos.usuario_id });
  Sentry.setTags({
    organizacion_id: datos.organizacion_id ?? 'sin-organizacion',
    local_id: datos.local_id ?? 'sin-local',
  });
}

/**
 * Avisar de un fallo que la pantalla ha recogido (entrega V).
 *
 * Los que nadie recoge ya le llegan a Sentry solos. Los que recoge la red de debajo
 * de cada pantalla (`SiAlgoFalla`) no, porque dejan de ser «sin recoger»: por eso se
 * mandan aquí. Sin Sentry arrancado —en local o sin clave— no hace nada.
 */
export function avisarDelFallo(fallo: unknown, donde: string): void {
  Sentry.captureException(fallo, { tags: { donde } });
}
