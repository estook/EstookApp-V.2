import { crearApi } from './api/index.ts';
import { crearDespachador, type Puertos } from './aplicacion/index.ts';
import { almacenDeSupabase } from './infraestructura/almacen.ts';
import { correoDeResend } from './infraestructura/correo.ts';
import { callejeroDeCartoCiudad } from './infraestructura/cartociudad.ts';
import { lugaresDeGoogle } from './infraestructura/google.ts';
import { identidadDeGoogle } from './infraestructura/identidad-de-google.ts';
import { anotar, recordar } from './infraestructura/idempotencia.ts';
import { enTransaccion } from './infraestructura/postgres.ts';
import { movilConVapid } from './infraestructura/movil.ts';
import { alSegundoDeSupabase } from './infraestructura/al-segundo.ts';
import { pdfDeCloudflare } from './infraestructura/pdf.ts';
import { pagosDeStripe } from './infraestructura/stripe.ts';
import { modeloDeAnthropic } from './ia/modelo.ts';
import { verifactiDeVerdad } from './facturacion/verifacti.ts';
import { tapayaDeVerdad } from './infraestructura/tapaya.ts';
import { glovoDeVerdad } from './infraestructura/glovo.ts';
import { uberDeVerdad } from './infraestructura/uber.ts';

/**
 * El punto donde se juntan las capas (M2).
 *
 * **Este es el unico fichero del servidor que conoce a las tres a la vez.** La
 * API no sabe que hay Postgres detras, y la capa de aplicacion habla con puertos.
 * Aqui se enchufa lo de verdad, y solo aqui.
 *
 * Es lo que permite que la regla de dependencias de A4 se cumpla de verdad en vez
 * de ser un comentario: `api -> aplicacion -> dominio`, con la infraestructura
 * implementando puertos y sin que nadie la importe desde arriba.
 *
 * En M2 la API todavia no se despliega: no hay a quien servir hasta que M3 haga
 * las pantallas y M4 el login. Lo que hay aqui esta montado, probado y listo para
 * arrancar el dia que haga falta.
 */

/**
 * Donde acaban los ficheros (M5).
 *
 * Se resuelve **una vez**, al arrancar la funcion, y no en cada peticion: firmar
 * un enlace no necesita estado y crear el cliente en cada llamada seria trabajo
 * para nada.
 *
 * Nulo si no hay credenciales de Supabase. Entonces subir un logo contesta «no
 * hay donde guardarlo», que es la verdad, en vez de romperse a mitad.
 */
const almacen = almacenDeSupabase();

/** Google Places, si está su clave (`GOOGLE_MAPS_KEY`). Nulo si no: se dice, no se rompe. */
const google = lugaresDeGoogle();

/** El callejero oficial (0257), sin clave: propone la calle al apuntar un pedido a domicilio. */
const callejero = callejeroDeCartoCiudad();

/** El correo (`RESEND_API_KEY`) y entrar con Google (su cliente de OAuth). Nulos sin clave. */
const correo = correoDeResend();
const identidad = identidadDeGoogle();

/*
  El pago (0048). Nulo sin `STRIPE_SECRET_KEY`: pagar dice que no está abierto, la
  puerta del pago sigue cumpliéndose igual y los avisos de Stripe se rechazan.
*/
const pagos = pagosDeStripe();

/** Los PDF (0068): Cloudflare con sus dos claves. Nulo sin ellas: se dice, no se rompe. */
const pdf = pdfDeCloudflare();

/** Los avisos al móvil (0070): con sus dos claves VAPID. Nulo sin ellas: se dice, no se rompe. */
const movil = movilConVapid();

/** Lo que llega al segundo en el chat (0073), con las credenciales del almacén. Nulo sin ellas. */
const alSegundo = alSegundoDeSupabase();

/** Fogón (0097): Claude con `AI_API_KEY`. Nulo sin ella: se dice, no se rompe. */
const fogon = modeloDeAnthropic();

/** La facturación (0126): Verifacti con `VERIFACTI_CLAVE_DE_CUENTA`. Nulo sin ella: se dice. */
const facturacion = verifactiDeVerdad();

/** El cobro con tarjeta (0161): Tapaya con `TAPAYA_CLAVE_SECRETA`. Nulo sin ella: se dice. */
const cobroConTarjeta = tapayaDeVerdad();

/** Uber Eats (0183): con `UBER_CLIENT_ID` y `UBER_CLIENT_SECRET`. Nulo sin ellas: se dice. */
const uber = uberDeVerdad();

/** Glovo (0184): con `GLOVO_TOKEN`. Nulo sin ella: se dice, no se rompe. */
const glovo = glovoDeVerdad();

/** Supabase deja acabar lo que se le da aquí después de contestar. Fuera de Supabase no existe. */
const enSupabase = (globalThis as { EdgeRuntime?: { waitUntil(promesa: Promise<unknown>): void } })
  .EdgeRuntime;

const puertos: Puertos = {
  porDetras: (trabajo) => {
    if (enSupabase === undefined) return trabajo;
    enSupabase.waitUntil(trabajo);
    return Promise.resolve();
  },
  movilEncendido: movil !== null,
  enTransaccion: (quien, hacer) =>
    enTransaccion(quien, (sql, sesion) =>
      hacer({
        sql,
        // Desde M4 no lo dice el cliente: sale de resolver el token de sesion
        // dentro de la transaccion, con el disfraz de `estook_api` ya puesto.
        personaId: sesion?.personaId ?? null,
        sesion,
        almacen,
        google,
        callejero,
        correo,
        identidadDeGoogle: identidad,
        pagos,
        pdf,
        movil,
        alSegundo,
        fogon,
        facturacion,
        cobroConTarjeta,
        uber,
        glovo,
        correlacionId: quien.correlacionId,
        desde: quien.desde ?? null,
        // El instante lo pone el servidor, nunca el navegador (regla 10).
        ahora: new Date(Date.now()),
      }),
    ),

  recordar: async (contexto, clave, comando, entrada) => {
    const recuerdo = await recordar(contexto.sql, clave, comando, entrada);
    return recuerdo.estado === 'repetida'
      ? { estado: 'repetida' as const, respuesta: recuerdo.respuesta }
      : { estado: recuerdo.estado };
  },

  anotar: async (contexto, clave, comando, entrada, respuesta) => {
    // La organizacion sale de quien pregunta, nunca de lo que manda el cliente.
    const organizaciones = await contexto.sql<{ organizacion_id: string }[]>`
      select organizacion_id from estook.organizaciones_visibles() limit 1
    `;
    const laOrganizacion = organizaciones[0]?.organizacion_id;
    if (!laOrganizacion) return;

    await anotar(
      contexto.sql,
      clave,
      comando,
      entrada,
      laOrganizacion,
      contexto.personaId,
      respuesta,
      200,
    );
  },
};

export const despachador = crearDespachador(puertos);
export const api = crearApi(despachador);

export { crearApi } from './api/index.ts';
export { crearDespachador } from './aplicacion/index.ts';
export type { Puertos, Despachador, Resultado } from './aplicacion/index.ts';
