/**
 * La cola de la API de pruebas: las transacciones, de una en una.
 *
 * **PGlite es una sola conexion**, y Postgres no anida transacciones: si dos
 * peticiones se solapan, la segunda hace `begin` dentro de la primera y las dos
 * acaban compartiendo el `set local estook.persona_id`. Es decir, una peticion de
 * Rosa contestada con la identidad de Nuria.
 *
 * Lo encontro una prueba de extremo a extremo, y de la peor manera posible: en
 * serie funcionaba todo, y en paralelo la camarera veia «tu cuenta no esta
 * asociada a ningun negocio». Contra Supabase esto no pasa —hay un agrupador con
 * muchas conexiones— asi que es una limitacion de las pruebas y no del producto,
 * pero **habia que arreglarla aqui o las pruebas mentirian**.
 *
 * ── Lo que ya no espera nadie, no se hace (21-dic, 0011) ──────────────
 *
 * Al abrir otra pantalla, el navegador corta lo que estaba pidiendo, y el Panel pide
 * un lote de diez consultas. Con una sola conexión se seguían contestando una detrás de
 * otra, para nadie, y lo de la pantalla nueva esperaba detrás: con seis navegadores a la
 * vez, dos peticiones seguidas pasaban de los cinco segundos y caía una prueba
 * distinta cada vez. En producción no pasa, porque cada petición tiene su conexión.
 *
 * Así que **una lectura** cuyo navegador se ha ido se quita de la cola. Un comando no:
 * en producción se haría igual, y quitarlo escondería que se ha guardado.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export function crearLaCola() {
  /** Quién ha pedido lo que se está haciendo: sigue a la petición por sus `await`. */
  const quienLoPide = new AsyncLocalStorage();
  let laCola = Promise.resolve();

  return {
    /** Atiende una lectura; `seHaIdo` dice si su navegador ya no la espera. */
    paraQuienLee(seHaIdo, hacer) {
      return quienLoPide.run(seHaIdo, hacer);
    },

    /**
     * Cada transacción espera a la anterior. La de una lectura abandonada no se hace ni
     * contesta, ni bien ni mal: no hay a quién, y un fallo ensuciaría el registro.
     */
    deUnaEnUna(hacer) {
      const seHaIdo = quienLoPide.getStore();
      return new Promise((bien, mal) => {
        laCola = laCola.then(async () => {
          if (seHaIdo?.() === true) return;
          // La cola no se rompe si una peticion falla: la siguiente entra igual.
          try {
            bien(await hacer());
          } catch (fallo) {
            mal(fallo);
          }
        });
      });
    },
  };
}
