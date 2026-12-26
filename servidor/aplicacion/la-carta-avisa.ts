import type { Contexto } from './contrato.ts';
import { apuntarLosToques } from './al-segundo.ts';
import { enNombreDelSistema } from './pago.ts';

/**
 * **Lo que cambia la carta avisa a Estook TPV** (0197; Richi, 18-dic: «cambié el nombre de una
 * categoría y en el TPV sigue el de antes»).
 *
 * Ningún comando de la carta avisaba al TPV, que la volvía a leer cada dos minutos: mientras tanto
 * enseñaba el precio de antes, lo agotado como si quedara o una sección con otro nombre. Son más de
 * cincuenta comandos en diez ficheros, y pedirle a cada uno que se acuerde es como se llegó aquí.
 * Así que **no avisa el comando: avisa lo que escribe**. El despachador mira qué tablas toca cada
 * comando y, si alguna es de la carta, da el toque con el comando ya guardado. Un comando nuevo
 * queda cubierto sin que nadie haga nada.
 *
 * **Va aparte del toque de la sala** (`servicio:`), que sale con cada plato que se tacha: releer la
 * carta entera en cada uno costaría mucho para algo que cambia poco (0111, punto 14). Solo lo reciben
 * la caja y los comanderos, que son los que la enseñan.
 */

/** Las tablas de las que sale lo que enseña el TPV al pedir (`la_carta_de_la_sala`). */
export const TABLAS_DE_LA_CARTA: ReadonlySet<string> = new Set([
  'seccion_de_carta',
  'plato',
  'plato_agotado',
  // La botonera: las páginas, los botones y, en el local, cómo se montó y si sirve menús.
  'pagina_del_tpv',
  'boton_del_tpv',
  'local',
  'menu',
  'seccion_de_menu',
  'dia_de_menu',
  'plato_de_menu',
  'grupo_de_opciones',
  'opcion_de_grupo',
  'grupo_del_plato',
  // Los alérgenos que trae la receta y los de lo que añade una opción.
  'receta',
  'linea_de_receta',
  'elaboracion',
  'producto',
  'categoria_de_producto',
]);

/**
 * Lo que también lee esa consulta y **no** hace falta avisar, con su porqué. Una tabla nueva en la
 * carta del TPV va a una lista o a la otra: si no está en ninguna, una prueba se pone en rojo.
 */
export const LO_QUE_NO_MIRA_EL_TPV: Readonly<Record<string, string>> = {
  precio_de_plato:
    'el precio de cada canal: en el TPV se cobra el de la carta, que está en el plato',
  regla_fiscal: 'los tipos de la ley, que cambian con una migración y no desde una pantalla',
  organizacion: 'de quién es el local, para saber su plan',
  suscripcion: 'el plan, que se mira en cada petición',
  permiso: 'lo que puede cada rol',
  persona: 'el nombre de quien marcó lo agotado, que el TPV no enseña en la carta',
};

/** Lo que se cambia con una función de la base, que no dice la tabla en la consulta. */
const FUNCIONES_QUE_LA_CAMBIAN = /\bestook\.cambiar_lo_del_tpv_del_local\s*\(/i;
const LO_QUE_ESCRIBE =
  /\b(?:insert\s+into|update|delete\s+from)\s+(?:only\s+)?estook\.([a-z_0-9]+)/gi;

/**
 * **Lo que cambia la caja** (0225): abrirla, cerrarla, entregarla, meter y sacar dinero, devolver, una
 * forma de pago que se corrige y sus ajustes. Antes la enseñaba al día cada aparato preguntando dos veces
 * por minuto. **Los cobros no están**: salen con cada mesa, y la caja se comprueba al cobrar.
 */
export const TABLAS_DE_LA_CAJA: ReadonlySet<string> = new Set([
  'turno_de_caja',
  'movimiento_de_caja',
  'cambio_de_forma_de_pago',
  'cajon',
  'ajustes_del_tpv',
]);

export interface LoQueCambia {
  readonly carta: boolean;
  readonly caja: boolean;
}

/** Qué cambia esta consulta de lo que enseña el TPV: la carta, la caja o nada de eso. */
export function loQueCambia(texto: string): LoQueCambia {
  let carta = FUNCIONES_QUE_LA_CAMBIAN.test(texto);
  let caja = false;
  for (const [, tabla] of texto.matchAll(LO_QUE_ESCRIBE)) {
    const cual = tabla?.toLowerCase() ?? '';
    carta ||= TABLAS_DE_LA_CARTA.has(cual);
    caja ||= TABLAS_DE_LA_CAJA.has(cual);
  }
  return { carta, caja };
}

type Sql = Contexto['sql'];

/**
 * El mismo `sql`, que además apunta si se ha tocado la carta o la caja. **No cambia nada de lo que
 * hace**: mira el texto y se lo pasa al de verdad, también dentro de un punto de guardado.
 */
export function mirandoLoQueCambia(sql: Sql): {
  readonly sql: Sql;
  readonly tocado: () => LoQueCambia;
} {
  let tocado: LoQueCambia = { carta: false, caja: false };
  const mirar = (trozos: unknown) => {
    if ((tocado.carta && tocado.caja) || !Array.isArray(trozos)) return;
    const esta = loQueCambia(trozos.join('?'));
    tocado = { carta: tocado.carta || esta.carta, caja: tocado.caja || esta.caja };
  };
  const envolver = (deVerdad: Sql): Sql =>
    new Proxy(deVerdad, {
      apply(destino, este, argumentos: unknown[]) {
        mirar(argumentos[0]);
        return Reflect.apply(destino as unknown as (...a: unknown[]) => unknown, este, argumentos);
      },
      get(destino, cual) {
        const valor: unknown = Reflect.get(destino, cual);
        if (cual !== 'savepoint' || typeof valor !== 'function') return valor;
        return (...argumentos: unknown[]): unknown =>
          Reflect.apply(
            valor as (...a: unknown[]) => unknown,
            destino,
            argumentos.map((a) =>
              typeof a === 'function'
                ? (dentro: Sql) => (a as (sql: Sql) => unknown)(envolver(dentro))
                : a,
            ),
          );
      },
    });
  return { sql: envolver(sql), tocado: () => tocado };
}

/** «La carta (o la caja) ha cambiado», a la caja y a los comanderos del local: la vuelven a leer. */
export async function tocarLoQueCambia(
  contexto: Contexto,
  localId: string,
  { carta, caja }: LoQueCambia,
): Promise<void> {
  if ((contexto.alSegundo ?? null) === null || (!carta && !caja)) return;
  const temas = (
    await enNombreDelSistema(
      contexto,
      () =>
        contexto.sql<{ tema: string }[]>`
        select a.tema_al_segundo as tema
          from estook.terminal a
         where a.local_id = ${localId}::uuid and a.retirado_en is null
           and a.funcion in ('caja', 'comandero') and a.tema_al_segundo is not null
      `,
    )
  ).map((t) => t.tema);
  if (carta) apuntarLosToques(contexto, temas, `carta:${localId}`);
  if (caja) apuntarLosToques(contexto, temas, `caja:${localId}`);
}
