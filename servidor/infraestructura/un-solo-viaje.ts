import type postgres from 'postgres';

/**
 * **Cada consulta, en un solo viaje a la base** (la auditoría a fondo, parte 1; decisión 0205).
 *
 * El agrupador de Supabase en modo transacción no admite consultas preparadas, y sin ellas
 * `postgres.js` hace **dos idas y vueltas por cada consulta con parámetros**: en la primera pregunta de
 * qué tipo es cada uno y en la segunda la ejecuta. Además, mientras espera la primera no deja salir a la
 * siguiente, así que un `Promise.all` de cinco consultas iba en fila. Medido: pintar la sala eran 157
 * viajes; cobrar una mesa, 254.
 *
 * Aquí se le dice que no pregunte: la consulta y sus valores salen juntos, y las que se piden a la vez
 * salen a la vez. **Lo que se ejecuta es lo mismo**, y los valores siguen viajando aparte del texto, como
 * parámetros. Es seguro porque en este proyecto todo parámetro lleva su tipo escrito (`${x}::uuid`) o lo
 * dice la columna, que es lo que mira Postgres.
 *
 * ── Lo que hacía esa pregunta y ahora se hace aquí ───────────────────────────
 *
 * Con la respuesta, la librería sabía escribir **las listas** (`${ids}::uuid[]`). El resto —fechas,
 * verdadero o falso, ficheros, números y textos— ya lo sabe por el valor. Así que las listas se escriben
 * aquí, igual que las escribe ella. Un objeto suelto no se adivina: falla a las claras.
 *
 * **Si una versión nueva de la librería cambia por dentro**, esto deja de hacer efecto y vuelven los dos
 * viajes: más lento, nunca distinto. Lo vigila `un-solo-viaje.prueba.ts`, que mira lo que sale por el cable.
 */
export function enUnSoloViaje(sql: postgres.TransactionSql): postgres.TransactionSql {
  return new Proxy(sql, {
    apply(destino, este, [trozos, ...valores]: [unknown, ...unknown[]]) {
      const llamar = destino as unknown as (...a: unknown[]) => unknown;
      const esPlantilla = Array.isArray((trozos as { raw?: unknown } | null)?.raw);
      if (!esPlantilla) return Reflect.apply(llamar, este, [trozos, ...valores]);
      return sinPreguntar(Reflect.apply(llamar, este, [trozos, ...valores.map(comoSeManda)]));
    },
    get(destino, cual) {
      const valor: unknown = Reflect.get(destino, cual);
      if (typeof valor !== 'function') return valor;
      if (cual === 'unsafe') {
        return (texto: string, valores?: unknown[], ...mas: unknown[]): unknown => {
          const consulta: unknown = Reflect.apply(
            valor as (...a: unknown[]) => unknown,
            destino,
            valores === undefined ? [texto] : [texto, valores.map(comoSeManda), ...mas],
          );
          return valores === undefined ? consulta : sinPreguntar(consulta);
        };
      }
      if (cual !== 'savepoint') return valor;
      // Lo de dentro de un punto de guardado va con su propio `sql`: también en un viaje.
      return (...argumentos: unknown[]): unknown =>
        Reflect.apply(
          valor as (...a: unknown[]) => unknown,
          destino,
          argumentos.map((a) =>
            typeof a === 'function'
              ? (dentro: postgres.TransactionSql) =>
                  (a as (sql: postgres.TransactionSql) => unknown)(enUnSoloViaje(dentro))
              : a,
          ),
        );
    },
  });
}

/** `describeFirst` es lo que mira `postgres.js` para preguntar antes: aquí es siempre que no. */
function sinPreguntar(consulta: unknown): unknown {
  Object.defineProperty(consulta, 'describeFirst', { get: () => false, set: () => undefined });
  return consulta;
}

/** Lo que la librería no sabría escribir sin preguntar: las listas. Lo demás pasa tal cual. */
export function comoSeManda(valor: unknown): unknown {
  if (Array.isArray(valor)) return laLista(valor);
  if (
    typeof valor === 'object' &&
    valor !== null &&
    !(valor instanceof Date) &&
    !(valor instanceof Uint8Array) &&
    // Un trozo de consulta (`sql` dentro de `sql`) o un valor con su tipo: los entiende ella.
    Object.getPrototypeOf(valor) === Object.prototype
  ) {
    throw new Error(
      'Un objeto no se manda suelto a la base: conviértelo antes con JSON.stringify.',
    );
  }
  return valor;
}

/** Lo que se puede poner en una lista, además de una fecha. */
type LoQueCabeEnUnaLista = string | number | boolean | bigint;

/** Una lista como la escribe `postgres.js`: `{"uno","dos",null}`. */
function laLista(valores: readonly unknown[]): string {
  return `{${valores
    .map((v) => {
      if (Array.isArray(v)) return laLista(v);
      if (v === undefined) throw new Error('En una lista para la base hay un valor sin definir.');
      if (v === null) return 'null';
      const suelto = v as LoQueCabeEnUnaLista | Date;
      const texto = suelto instanceof Date ? suelto.toISOString() : String(suelto);
      return `"${texto.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    })
    .join(',')}}`;
}
