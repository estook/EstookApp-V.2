import { z } from 'zod';
import {
  LETRAS_PARA_BUSCAR,
  HORA_DE_CORTE_DE_FABRICA,
  partirLaDireccion,
  type DireccionPartida,
} from '@estook/dominio';
import { publicar } from '../../eventos/bandeja.ts';
import type { FichaDeGoogle, LugaresDeGoogle } from '../../infraestructura/google.ts';
import { elLocalDeLaSesion, laOrganizacionDeLaSesion } from '../alta.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  HORAS_PARA_MIRARLA_OTRA_VEZ,
  apuntarLaNota,
  contar,
  ponerAlDiaLaNota,
  ponerLaFicha,
  preguntarA,
  quitarLaFicha,
} from '../nota-de-google.ts';

/**
 * El local en Google (M7, entrega 5 · decisiones 0030 y 0040).
 *
 * «Ahora preguntas dónde está el local, pero eso se verá cuando se conecte con
 * Google Business y Places. Y servirá para fichar y ubicar el restaurante.»
 *
 *   buscar_mi_local_en_google     lo escrito → sugerencias de Google
 *   elegir_mi_local_de_google     una sugerencia → su ficha, guardada con su fecha
 *   actualizar_mi_ficha_de_google la ficha otra vez, como mucho una vez al día
 *   mirar_mi_nota_de_google       la nota, al abrir Reseñas, si tiene más de un día (R2)
 *   soltar_mi_local_de_google     «No es este local»: se quita el enlace (0283)
 *
 * ── El tope, antes de llamar ─────────────────────────────────────────────────
 *
 * El contador vive en `nota-de-google.ts` desde R2, porque también lo usa el reloj.
 * Cada llamada **cuenta primero y llama después**, y la cuenta es una sola orden
 * que suma solo si queda sitio (`on conflict … where cuantas < tope`). Dos
 * pestañas a la vez no pueden pasarse del tope entre las dos. Si Google falla, la
 * transacción se deshace y esa llamada no cuenta: Google no cobra las que fallan.
 *
 * ── Solo por la API, nunca desde el navegador ───────────────────────────────
 *
 * La clave vive en los secretos de Supabase y no sale del servidor (0030). Sin
 * ella, estos comandos dicen que Google no está conectado: no se rompe nada.
 */

function google(contexto: Contexto): LugaresDeGoogle {
  if (contexto.google === null) {
    throw new FalloDeAplicacion('faltan_datos', {
      porque:
        'Google todavía no está conectado: falta su clave en el servidor. Mientras, marca el local desde el propio local.',
    });
  }
  return contexto.google;
}

// ── Buscar ───────────────────────────────────────────────────────────────────

export const entradaBuscarMiLocalEnGoogle = z
  .object({
    texto: z.string().trim().min(LETRAS_PARA_BUSCAR).max(120),
    /** Agrupa las letras de una búsqueda con la ficha que se elija: se cobra una vez. */
    sesion: z.guid(),
  })
  .strict();

export type EntradaBuscarMiLocalEnGoogle = z.infer<typeof entradaBuscarMiLocalEnGoogle>;

export const buscarMiLocalEnGoogle = comando<
  EntradaBuscarMiLocalEnGoogle,
  { sugerencias: readonly { id: string; nombre: string; direccion: string }[] }
>({
  nombre: 'buscar_mi_local_en_google',
  entrada: entradaBuscarMiLocalEnGoogle,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const lugares = google(contexto);
    await contar(contexto, localId, 'busqueda');
    const sugerencias = await preguntarA(() => lugares.buscar(entrada.texto, entrada.sesion));
    return { sugerencias: sugerencias.slice(0, 5) };
  },
});

// ── Guardar una ficha ────────────────────────────────────────────────────────

/** El punto que puso Google se va con su ficha. El marcado a mano, desde el local, no se toca. */
async function quitarElPuntoDeGoogle(contexto: Contexto, localId: string): Promise<void> {
  await contexto.sql`
    update estook.local set latitud = null, longitud = null, posicion_de = null
     where id = ${localId} and posicion_de = 'google'
  `;
}

async function guardarLaFicha(
  contexto: Contexto,
  localId: string,
  ficha: FichaDeGoogle,
  usarSuPosicion: boolean,
  /** «Usar lo de Google» (la Auditoría 3, M3): su teléfono y su dirección pasan a ser los del local. */
  usarSusDatos = false,
): Promise<{ posicionPuesta: boolean }> {
  const organizacionId = laOrganizacionDeLaSesion(contexto);
  const conPosicion = usarSuPosicion && ficha.latitud !== null && ficha.longitud !== null;

  const antes = await contexto.sql<
    {
      google_id: string | null;
      posicion_de: string | null;
      valoracion: string | null;
      resenas: number | null;
    }[]
  >`
    select google_id, posicion_de, google_valoracion::text as valoracion,
           google_resenas as resenas
      from estook.local where id = ${localId}
  `;

  // Las columnas de Google, las mismas que pone el reloj (R2 · `ponerLaFicha`). Si
  // la política no deja escribir, se dice: guardar en silencio es peor (regla 34).
  if (!(await ponerLaFicha(contexto, localId, ficha))) throw new FalloDeAplicacion('sin_permiso');
  await contexto.sql`
    update estook.local
       set -- **Nada de Google pasa a ser del local sin pulsar «Usar lo de Google»** (la Auditoría 3,
           -- M3; Richi, 28-nov): antes, un teléfono o una dirección vacíos se rellenaban solos, y la
           -- ficha de IKATZ está unida a un Burger King.
           direccion = case when ${usarSusDatos} then coalesce(${ficha.direccion}, direccion)
                            else direccion end,
           telefono = case when ${usarSusDatos} then coalesce(${ficha.telefono}, telefono)
                           else telefono end,
           latitud = case when ${conPosicion} then ${ficha.latitud}::numeric else latitud end,
           longitud = case when ${conPosicion} then ${ficha.longitud}::numeric else longitud end,
           posicion_de = case when ${conPosicion} then 'google' else posicion_de end
     where id = ${localId}
  `;
  // Otra ficha que no trae su punto: el que había puesto la de antes es de otro sitio (0283).
  if (usarSuPosicion && !conPosicion && antes[0]?.google_id !== ficha.id) {
    await quitarElPuntoDeGoogle(contexto, localId);
  }

  // La nota del día, y el aviso si ha bajado (R2 · 0053).
  const deAntes = antes[0];
  await apuntarLaNota(contexto, organizacionId, localId, ficha, {
    googleId: deAntes?.google_id ?? null,
    valoracion: deAntes?.valoracion == null ? null : Number(deAntes.valoracion),
    resenas: deAntes?.resenas ?? null,
  });

  await contexto.sql`
    select estook.anotar(
      ${organizacionId}::uuid, 'cambiar', 'local', ${localId},
      ${localId}::uuid,
      ${JSON.stringify({ google_id: antes[0]?.google_id ?? null, posicion_de: antes[0]?.posicion_de ?? null })}::text::jsonb,
      ${JSON.stringify({ google_id: ficha.id, posicion_de: conPosicion ? 'google' : (antes[0]?.posicion_de ?? null) })}::text::jsonb,
      null
    )
  `;

  await publicar(contexto.sql, {
    tipo: 'local.ficha_cambiada',
    organizacionId,
    localId,
    datos: { que: 'google', conPosicion },
    correlacionId: contexto.correlacionId,
  });

  return { posicionPuesta: conPosicion };
}

// ── Elegir ───────────────────────────────────────────────────────────────────

export const entradaElegirMiLocalDeGoogle = z
  .object({
    id: z.string().trim().min(1).max(300),
    sesion: z.guid().nullable(),
    /**
     * Si la posición del fichaje sale de Google. La pantalla lo propone encendido
     * cuando el local no tiene posición, o cuando la que tiene ya era de Google; si
     * se marcó a mano desde el local, lo propone apagado: **la de a mano manda**,
     * porque en un centro comercial el punto de Google cae en el aparcamiento.
     */
    usar_su_posicion: z.boolean(),
    /**
     * **«Usar lo de Google» o «Dejar lo mío»** (la Auditoría 3, M3; Richi, 28-nov): con sí, su
     * teléfono, su dirección y su posición pasan a ser los del local; con no, ninguno. Sin decirlo
     * (el alta, que rellena las casillas y guarda lo que se ve), solo la posición, si se pide.
     */
    usar_lo_de_google: z.boolean().optional(),
  })
  .strict();

export type EntradaElegirMiLocalDeGoogle = z.infer<typeof entradaElegirMiLocalDeGoogle>;

/**
 * Lo que la pantalla pone en sus casillas (la pausa del 8-nov, 0142): el alta y Ajustes ›
 * Datos del local se rellenan con esto, y quien mira lo cambia antes de guardar. **No se
 * guarda aquí**: lo guarda `guardar_donde_esta`, como siempre, con lo que se ve en pantalla.
 */
export interface FichaParaLasCasillas extends DireccionPartida {
  readonly nombre: string | null;
  readonly telefono: string | null;
  readonly horario: readonly string[] | null;
  /** Siempre «05:00» (0171: la misma para todos). Va para la app de antes, que la lee. */
  readonly horaDeCorte: string;
}

function paraLasCasillas(ficha: FichaDeGoogle): FichaParaLasCasillas {
  return {
    nombre: ficha.nombre,
    telefono: ficha.telefono,
    horario: ficha.horario,
    ...partirLaDireccion(ficha.partes ?? []),
    horaDeCorte: HORA_DE_CORTE_DE_FABRICA,
  };
}

export const elegirMiLocalDeGoogle = comando<
  EntradaElegirMiLocalDeGoogle,
  { nombre: string | null; posicionPuesta: boolean; casillas: FichaParaLasCasillas }
>({
  nombre: 'elegir_mi_local_de_google',
  entrada: entradaElegirMiLocalDeGoogle,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const lugares = google(contexto);
    await contar(contexto, localId, 'ficha');
    const ficha = await preguntarA(() => lugares.ficha(entrada.id, entrada.sesion));
    const { posicionPuesta } = await guardarLaFicha(
      contexto,
      localId,
      ficha,
      entrada.usar_lo_de_google ?? entrada.usar_su_posicion,
      entrada.usar_lo_de_google === true,
    );
    return { nombre: ficha.nombre, posicionPuesta, casillas: paraLasCasillas(ficha) };
  },
});

// ── Soltar ───────────────────────────────────────────────────────────────────

/**
 * **«No es este local»** (0283): quien se equivoca al enlazarlo lo deshace. Hasta aquí solo se podía cambiar por
 * otro, así que un local que no está en Google se quedaba con la nota, las reseñas y el punto para fichar de otro
 * restaurante. Se quita la ficha y el punto que puso ella; lo escrito a mano no se toca. No llama a Google, así que
 * vale también sin su clave y con el tope del mes lleno.
 */
export const soltarMiLocalDeGoogle = comando<Record<string, never>, { soltado: boolean }>({
  nombre: 'soltar_mi_local_de_google',
  entrada: z.object({}).strict(),
  exige: 'app.ajustes',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const [antes] = await contexto.sql<{ google_id: string | null; posicion_de: string | null }[]>`
      select google_id, posicion_de from estook.local where id = ${localId}
    `;
    if (antes === undefined) throw new FalloDeAplicacion('local_ajeno');
    if (antes.google_id === null) return { soltado: false };

    if (!(await quitarLaFicha(contexto, localId))) throw new FalloDeAplicacion('sin_permiso');
    await quitarElPuntoDeGoogle(contexto, localId);

    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'cambiar', 'local', ${localId},
        ${localId}::uuid,
        ${JSON.stringify(antes)}::text::jsonb,
        ${JSON.stringify({ google_id: null, posicion_de: antes.posicion_de === 'google' ? null : antes.posicion_de })}::text::jsonb,
        null
      )
    `;
    await publicar(contexto.sql, {
      tipo: 'local.ficha_cambiada',
      organizacionId,
      localId,
      datos: { que: 'google', conPosicion: false },
      correlacionId: contexto.correlacionId,
    });
    return { soltado: true };
  },
});

// ── Actualizar ───────────────────────────────────────────────────────────────

/**
 * Traer la ficha otra vez: el horario, la valoración o el teléfono cambian.
 *
 * **Como mucho una vez al día por local.** Si ya se trajo hoy, contesta sin llamar
 * a Google. Desde R2 el reloj la pone al día cada tres días (0053); el botón
 * sigue, para quien la quiera ya, con el mismo límite.
 */
export const actualizarMiFichaDeGoogle = comando<Record<string, never>, { actualizada: boolean }>({
  nombre: 'actualizar_mi_ficha_de_google',
  entrada: z.object({}).strict(),
  exige: 'app.ajustes',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const filas = await contexto.sql<
      { google_id: string | null; hoy: boolean; posicion_de: string | null }[]
    >`
      select google_id, posicion_de,
             coalesce(google_leido_en > ${contexto.ahora.toISOString()}::timestamptz - interval '1 day', false) as hoy
        from estook.local where id = ${localId}
    `;
    const fila = filas[0];
    if (!fila) throw new FalloDeAplicacion('local_ajeno');
    if (fila.google_id === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Este local todavía no está enlazado con Google. Búscalo primero.',
      });
    }
    if (fila.hoy) return { actualizada: false };

    const lugares = google(contexto);
    await contar(contexto, localId, 'ficha');
    const googleId = fila.google_id;
    const ficha = await preguntarA(() => lugares.ficha(googleId, null));
    // La posición sigue a Google solo si ya venía de Google.
    await guardarLaFicha(contexto, localId, ficha, fila.posicion_de === 'google');
    return { actualizada: true };
  },
});

// ── Mirar la nota (R2 · 0053) ────────────────────────────────────────────────

/**
 * Al abrir Negocio → Reseñas: **si la nota lleva más de un día sin mirarse**, se
 * trae otra vez. Es la mitad del punto medio que pidió Richi; la otra mitad es el
 * reloj, cada tres días.
 *
 * Lo pide quien ve Negocio, que no tiene por qué poder cambiar la ficha del local:
 * por eso la ficha la pone el sistema (`ponerAlDiaLaNota`). Solo las cuentas que
 * pagan o están en prueba: las demás no llegan hasta aquí, porque sin pagar no se
 * entra (0048). Si no toca, o no hay sitio en el tope, contesta sin llamar.
 */
export const mirarMiNotaDeGoogle = comando<Record<string, never>, { actualizada: boolean }>({
  nombre: 'mirar_mi_nota_de_google',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'app.negocio',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const filas = await contexto.sql<{ google_id: string | null; reciente: boolean }[]>`
      select google_id,
             coalesce(google_leido_en > ${contexto.ahora.toISOString()}::timestamptz
                                        - make_interval(hours => ${HORAS_PARA_MIRARLA_OTRA_VEZ}), false) as reciente
        from estook.local where id = ${localId}
    `;
    const fila = filas[0];
    if (fila === undefined || fila.google_id === null || fila.reciente) {
      return { actualizada: false };
    }
    return { actualizada: await ponerAlDiaLaNota(contexto, organizacionId, localId) };
  },
});
