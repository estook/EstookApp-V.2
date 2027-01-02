import { z } from 'zod';
import { comoCodigo, enUnoSinEmpezar, numeroDelPaso, type CodigoDePlan } from '@estook/dominio';
import { laCuentaQuieta } from './cada-local-su-plan.ts';
import { laCobraStripe } from './cerrar-un-local.ts';
import { laCuotaSigueALosLocales, laMia } from './pago.ts';
import {
  cambiarLaCuota,
  conUnoMas,
  elPlanDeUnoNuevo,
  laCuotaPorLocal,
  vanEnPlanesDistintos,
} from '../cada-local-su-plan.ts';
import { publicar } from '../../eventos/bandeja.ts';
import { laOrganizacionDeLaSesion, respondido } from '../alta.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { enNombreDelSistema } from '../pago.ts';

/**
 * Crear y duplicar locales (M5) · paso 3 del alta.
 *
 * «**¿Cuántos locales?** Con dos o más se crea la organización primero y **se
 *  ofrece duplicar el local**» (Manifiesto 8).
 *
 * ── Por qué duplicar existe y no es un lujo ──────────────────────────────────
 *
 * Porque el segundo local de una cadena se parece al primero en todo lo que
 * cuesta configurar: el tipo, el régimen fiscal, los objetivos, la hora de
 * cierre y la marca. Hacer el alta ocho veces seguidas es lo que hace que una
 * cadena abandone en el tercero.
 *
 * ── Y lo que NO se duplica, que es lo importante ─────────────────────────────
 *
 * «Lo que nunca se hereda: el stock, los albaranes, los precios de compra
 *  reales, los fichajes y los canales de chat. **Son del local siempre**»
 * (Manifiesto 11).
 *
 * Hoy nada de eso existe todavía, así que duplicar copia la ficha y los
 * objetivos y se acaba. Cuando M6 traiga el stock, la lista de lo que se hereda
 * está escrita: se copia la configuración, jamás la operación.
 *
 * El PIN tampoco se hereda, y ese es de verdad delicado: la sal del PIN es del
 * local (migración 0018), así que un local nuevo nace con una sal nueva y sin
 * ningún PIN. Copiar la sal haría que dos locales compartieran huellas.
 */

/**
 * De un nombre a un código.
 *
 * La conversión la hace `comoCodigo` de `@estook/dominio`, que usa el mismo
 * `sinAcentos` que el buscador: así el código de un local y la forma en que se
 * le busca no discrepan nunca.
 *
 * Lo que se añade aquí es el suelo: la restricción de la 0001 exige de 2 a 48
 * caracteres de `[a-z0-9-]`, y un nombre que sea solo símbolos —«···»— dejaría
 * el código vacío y fallaría con un error de base de datos en la cara.
 */
export function codigoDesde(nombre: string, ahora: Date): string {
  const limpio = comoCodigo(nombre);
  return limpio.length >= 2 ? limpio : `local-${ahora.getTime().toString(36)}`;
}

/** Un código libre dentro de la organización. Se prueba con sufijos, en orden. */
async function codigoLibre(
  contexto: Contexto,
  organizacionId: string,
  base: string,
): Promise<string> {
  // Como el sistema: los cerrados (0234) no se ven, y su código sigue cogido.
  const usados = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ codigo: string }[]>`
      select codigo from estook.local where organizacion_id = ${organizacionId}
    `,
  );
  const cogidos = new Set(usados.map((f) => f.codigo));

  if (!cogidos.has(base)) return base;
  for (let n = 2; n < 100; n++) {
    const candidato = `${base.slice(0, 44)}-${n}`;
    if (!cogidos.has(candidato)) return candidato;
  }
  throw new FalloDeAplicacion('faltan_datos', {
    campos: ['nombre'],
    porque: 'Ya tienes muchos locales con ese nombre. Ponle uno que los distinga.',
  });
}

// ── Su sitio en la cuota (0286) ──────────────────────────────────────────────

/**
 * La cuota local por local, **leída antes de crearlo** y con la cuenta quieta. Nula si van todos en el mismo plan
 * y no se ha dicho otro: la cuota sube como siempre.
 */
async function laCuotaAntesDeCrear(contexto: Contexto, conSuPlan: boolean) {
  if (contexto.pagos === null) return null;
  const { organizacionId, fila: suya } = await laMia(contexto);
  if (!laCobraStripe(contexto, suya)) return null;
  if (!conSuPlan && !vanEnPlanesDistintos(suya)) return null;
  const { fila } = await laCuentaQuieta(contexto);
  return {
    organizacionId,
    id: fila.stripeSuscripcion,
    antes: await laCuotaPorLocal(contexto, organizacionId, fila),
  };
}

/** El local nuevo, en uno pagado y sin empezar; y si no queda, uno más, que se cobra hoy. */
async function ocuparSuSitio(
  contexto: Contexto,
  { organizacionId, id, antes }: NonNullable<Awaited<ReturnType<typeof laCuotaAntesDeCrear>>>,
  localId: string,
  plan: CodigoDePlan | null,
): Promise<void> {
  const cuota =
    enUnoSinEmpezar(antes.cuota, localId, plan) ??
    conUnoMas(antes, plan ?? elPlanDeUnoNuevo(antes.cuota), localId);
  await cambiarLaCuota(
    contexto,
    organizacionId,
    id,
    antes,
    { cuota, mantieneLoPedido: true },
    `persona:${contexto.personaId ?? ''}`,
    'un local más',
  );
}

// ── Crear un local ───────────────────────────────────────────────────────────

export const entradaCrearLocal = z
  .object({
    nombre: z.string().trim().min(1).max(120),
    /** El local del que se copia la configuración. Nulo = uno nuevo y vacío. */
    duplicar_de: z.guid().nullable().optional(),
    /** Su plan (0286). Sin decirlo, el de uno pagado y sin empezar; y si no hay, uno más en el de la cuenta. */
    plan: z.enum(['gestion', 'esencial', 'pro', 'pay']).optional(),
    area_id: z.guid().nullable().optional(),
  })
  .strict();

export type EntradaCrearLocal = z.infer<typeof entradaCrearLocal>;

export interface SalidaCrearLocal {
  readonly localId: string;
  readonly codigo: string;
  readonly duplicado: boolean;
}

export const crearLocal = comando<EntradaCrearLocal, SalidaCrearLocal>({
  nombre: 'crear_local',
  entrada: entradaCrearLocal,
  exige: 'accion.gestionar_locales',

  async ejecutar(contexto, entrada) {
    const organizacionId = laOrganizacionDeLaSesion(contexto);
    const codigo = await codigoLibre(
      contexto,
      organizacionId,
      codigoDesde(entrada.nombre, contexto.ahora),
    );

    // El local del que se copia **se lee con las políticas puestas**: si no es
    // suyo, no vuelve nada y no se copia. No hace falta comprobar de quién es.
    const modelos =
      entrada.duplicar_de === null || entrada.duplicar_de === undefined
        ? []
        : await contexto.sql<
            {
              tipo: string | null;
              zona_horaria: string;
              hora_de_corte: string;
              territorio: string;
              regimen: string;
              actividad: string | null;
              epigrafe_iae: string | null;
              modo_de_precio: string;
              color_de_marca: string | null;
              provincia: string | null;
            }[]
          >`
            select tipo::text as tipo, zona_horaria, hora_de_corte::text as hora_de_corte,
                   territorio::text as territorio, regimen::text as regimen,
                   actividad::text as actividad, epigrafe_iae,
                   modo_de_precio::text as modo_de_precio, color_de_marca, provincia
              from estook.local
             where id = ${entrada.duplicar_de} and organizacion_id = ${organizacionId}
          `;

    const modelo = modelos[0] ?? null;

    if (entrada.duplicar_de != null && modelo === null) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese local no es tuyo, o ya no está.',
      });
    }

    // ── Y aquí va sin `returning`, que es lo que costó encontrar ─────────────
    //
    // **`insert ... returning` sobre `estook.local` falla siempre**, con
    // cualquier permiso, y M6 lo encontró intentando crear un local para una
    // prueba: «new row violates row-level security policy for table "local"».
    //
    // Es el mismo fallo que M4 dejó escrito para `estook.persona` en la 0019, con
    // otra tabla: **con `returning`, Postgres aplica además la política de
    // lectura a la fila devuelta**. Y la de `local` se escribe contra
    // `locales_visibles()`, que es `stable`: una función `stable` mira el
    // instantáneo del principio de la sentencia, y la fila que esa misma
    // sentencia está insertando **todavía no está ahí**. Sea quien sea quien
    // llame, y tenga los permisos que tenga.
    //
    // La consecuencia era que **el camino de grupo de M5 no funcionaba**: crear
    // el segundo local de una cadena devolvía «esto no está en tu acceso» a la
    // propietaria. No lo vio nadie porque las semillas crean los locales con
    // `insert` directo, sin pasar por este comando.
    //
    // Se arregla partiéndolo en dos sentencias. La segunda es un `select` normal
    // en la misma transacción, y **ese sí ve la fila**: cada sentencia toma su
    // propio instantáneo. Sin funciones con privilegio y sin tocar la política.
    // El código es único por organización (0001), así que el `select` no puede
    // devolver otra cosa.
    // ── Por dónde empieza el alta del local nuevo ────────────────────────────
    //
    // ── El bucle que esto arregla ────────────────────────────────────────────
    //
    // El local nuevo nacía en el paso cero, así que su alta le preguntaba los
    // ocho pasos otra vez. Y el tercero es **«¿cuántos locales llevas?»**: quien
    // contestaba «dos» se encontraba con que le ofrecían crear otro local, y al
    // entrar en ese, otra vez lo mismo. Un bucle del que solo se sale dejando la
    // respuesta en blanco. Lo encontró Richi dando de alta su segundo local.
    //
    // ── Por qué pasaba, que es lo que hay que entender ───────────────────────
    //
    // Porque el alta trata los ocho pasos como si fueran **del local**, y dos de
    // ellos no lo son:
    //
    //   quien_eres        es de la PERSONA. Tu nombre y tu correo no cambian
    //                     porque abras otro bar.
    //   cuantos_locales   es de la ORGANIZACIÓN. «Llevo tres» se contesta una
    //                     vez, no una vez por cada uno de los tres.
    //   paseo             es de la PERSONA. Las cinco pantallas ya las viste.
    //
    // Preguntarlos otra vez no es solo pesado: en el caso de «cuántos locales»
    // **la respuesta genera más locales**, y por eso se convierte en un bucle en
    // vez de en una molestia.
    //
    // ── Cómo se arregla sin inventar nada ────────────────────────────────────
    //
    // El alta ya sabe guardar por dónde va (`onboarding_paso`) y qué se saltó
    // (`onboarding_saltados`). Así que el local nuevo nace **en el cuarto paso**,
    // «¿dónde está?», que es el primero que de verdad es suyo. Los tres de antes
    // quedan contestados, porque lo están.
    //
    // Y si no se duplicó de nadie, su tipo sigue sin saberse: eso se apunta como
    // saltado, y entonces la tarjeta del Panel lo ofrece —«¿qué tipo de local
    // tienes?»— sin volver a meter a nadie en el asistente entero. Que es
    // exactamente para lo que se hizo esa tarjeta en M5.
    const suCuota = await laCuotaAntesDeCrear(contexto, entrada.plan !== undefined);
    const EMPIEZA_EN = numeroDelPaso('donde_esta');
    const seSalta = modelo === null ? ['tipo_de_local'] : [];

    await contexto.sql`
      insert into estook.local (
        organizacion_id, area_id, codigo, nombre, zona_horaria, hora_de_corte,
        tipo, territorio, regimen, actividad, epigrafe_iae, modo_de_precio,
        color_de_marca, provincia, onboarding_paso, onboarding_saltados
      )
      values (
        ${organizacionId},
        ${entrada.area_id ?? null},
        ${codigo},
        ${entrada.nombre},
        ${modelo?.zona_horaria ?? 'Europe/Madrid'},
        -- Las 5:00 para todos (0171), también al copiar un local.
        '05:00'::time,
        ${modelo?.tipo ?? null}::estook.tipo_de_local,
        ${modelo?.territorio ?? 'peninsula_y_baleares'}::estook.territorio_fiscal,
        ${modelo?.regimen ?? 'iva'}::estook.regimen_fiscal,
        ${modelo?.actividad ?? null}::estook.actividad_de_hosteleria,
        ${modelo?.epigrafe_iae ?? null},
        ${modelo?.modo_de_precio ?? 'impuesto_incluido'}::estook.modo_de_precio,
        ${modelo?.color_de_marca ?? null},
        ${modelo?.provincia ?? null},
        ${EMPIEZA_EN},
        ${seSalta}::text[]
      )
    `;

    const creados = await contexto.sql<{ id: string }[]>`
      select id from estook.local
       where organizacion_id = ${organizacionId} and codigo = ${codigo}
    `;

    const localId = creados[0]?.id;
    if (localId === undefined) throw new FalloDeAplicacion('sin_permiso');

    // Los objetivos se copian vigentes desde hoy, no con su fecha original: el
    // local nuevo no existía en enero, así que no puede tener un objetivo de
    // enero. Y se marcan como de partida, porque nadie los ha revisado para él.
    if (modelo !== null) {
      await contexto.sql`
        insert into estook.objetivo (local_id, clave, valor, importe_centimos, desde, de_partida)
        select ${localId}, o.clave, o.valor, o.importe_centimos, current_date, true
          from estook.objetivo o
         where o.local_id = ${entrada.duplicar_de ?? null} and o.hasta is null
      `;
    }

    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'crear', 'local', ${localId},
        ${localId}::uuid, null,
        ${JSON.stringify({ nombre: entrada.nombre, duplicado_de: entrada.duplicar_de ?? null })}::text::jsonb,
        null
      )
    `;

    // **Quién tiene que enterarse**: M6 le siembra sus categorías de producto,
    // M16 su plantilla de APPCC y M25 qué apps trae encendidas, todo según el
    // tipo. Hoy no lo lee nadie, y por eso mismo se publica ya.
    await publicar(contexto.sql, {
      tipo: 'local.creado',
      organizacionId,
      localId,
      datos: { nombre: entrada.nombre, tipo: modelo?.tipo ?? null, duplicado: modelo !== null },
      correlacionId: contexto.correlacionId,
    });

    // Y la cuota sigue a los locales (0048): uno más, uno más en Stripe, prorrateado.
    // Si Stripe no contesta, no se crea el local: mejor eso que un local sin cobrar.
    if (suCuota === null) await laCuotaSigueALosLocales(contexto, organizacionId);
    else await ocuparSuSitio(contexto, suCuota, localId, entrada.plan ?? null);

    return { localId, codigo, duplicado: modelo !== null };
  },
});

// ── Paso 3 · cuántos locales ─────────────────────────────────────────────────

/**
 * Responder «¿cuántos locales llevas?» no crea nada por sí solo.
 *
 * Solo anota el paso. Crear el segundo local es una decisión aparte —con su
 * nombre y su «¿lo duplico del primero?»— y meterla dentro de este comando
 * significaría crear locales como efecto secundario de responder una pregunta,
 * que es justo lo que el Manifiesto prohíbe: «nada de efectos secundarios
 * ocultos».
 */
export const responderCuantosLocales = comando<
  { cuantos: number },
  { cuantos: number; sugerirDuplicar: boolean }
>({
  nombre: 'responder_cuantos_locales',
  entrada: z.object({ cuantos: z.number().int().min(1).max(40) }).strict(),
  // Solo apunta un paso del alta del local en el que estas, asi que basta con
  // llevarlo. Crear los otros locales es `crear_local`, que si exige el permiso
  // de organizacion.
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = contexto.sesion?.localId;
    if (!localId) throw new FalloDeAplicacion('faltan_datos');

    await respondido(contexto, localId, 'cuantos_locales');

    // Con dos o más se ofrece duplicar. Se decide aquí y no en la pantalla para
    // que la regla viva en un sitio, aunque hoy sea una comparación de una línea.
    return { cuantos: entrada.cuantos, sugerirDuplicar: entrada.cuantos > 1 };
  },
});
