import { z } from 'zod';
import {
  comprobar,
  comprobarContrasena,
  derivarContrasena,
  esPinConForma,
  porQueNoValeLaClave,
  porQueNoValeLaTemporal,
} from '../../dominio/secretos.ts';
import { deUnoEnUno } from '../los-intentos.ts';
import { ponerPinNuevo, trabajaEn } from '../pines.ts';
import { comando, FalloDeAplicacion, falloQueSeGuarda, type Contexto } from '../contrato.ts';
import { olvidarLosDemasAparatos } from '../aparatos-de-confianza.ts';
import { exigirQueMandeMas } from '../jerarquia.ts';

/**
 * «Mi acceso» · los cuatro comandos de la pantalla (M4).
 *
 * «Ajustes → **Mi acceso** (contrasena, PIN, doble factor, mis dispositivos)»
 * (Manifiesto 23). El doble factor esta en su fichero; aqui van los otros tres.
 *
 * Los tres juntos porque son la misma pantalla y las mismas dos lineas de
 * comprobacion. Separarlos en tres ficheros de cuarenta lineas no aclararia nada.
 */

// ── Cambiar mi contrasena ────────────────────────────────────────────────────

export const entradaCambiarMiClave = z
  .object({
    /**
     * La de ahora. Opcional **solo** para quien no tiene ninguna todavia: quien
     * entro con el PIN de la invitacion y esta poniendo la suya por primera vez.
     */
    actual: z.string().min(1).max(512).optional(),
    /**
     * El PIN que le dieron al entrar (la experiencia, 0083), **para quien todavía no
     * tiene contraseña**. Sin esto, cualquiera que cogiera el móvil con su sesión
     * abierta podía ponerle una contraseña y quedarse con la cuenta: era la única
     * puerta que no pedía nada. Richi: «cuando entran con el PIN, para cambiar la
     * contraseña, pedir el PIN que te dieron al inicio».
     */
    pin: z.string().min(1).max(20).optional(),
    nueva: z.string().min(1).max(512),
  })
  .strict();

export type EntradaCambiarMiClave = z.infer<typeof entradaCambiarMiClave>;

export const cambiarMiClave = comando<EntradaCambiarMiClave, { readonly cambiada: true }>({
  nombre: 'cambiar_mi_clave',
  // Sin pagar también (0048): es de la persona, o hace falta para pagar o irse.
  sinPagar: true,
  entrada: entradaCambiarMiClave,
  // Es justo lo que hay que poder hacer con la contrasena por cambiar.
  aunConClavePorCambiar: true,
  // La contraseña es de la persona, no del sitio: también se cambia desde el admin.
  tambienEnElAdmin: true,

  async ejecutar(contexto, entrada) {
    const { sql, sesion } = contexto;
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');

    const porque = porQueNoValeLaClave(entrada.nueva);
    if (porque !== null) throw new FalloDeAplicacion('faltan_datos', { campos: ['nueva'], porque });

    const actual = await suContrasena(contexto, sesion.personaId);

    if (actual === undefined) await exigirSuPin(sql, sesion.personaId, entrada.pin, contexto.ahora);

    if (actual !== undefined) {
      // Ya tenia una: hay que saberla. Sin esto, a quien se dejara la sesion
      // abierta en la tablet del pase le podrian cambiar la contrasena de un clic
      // y quedarse con la cuenta.
      if (entrada.actual === undefined) throw new FalloDeAplicacion('no_cuadra');
      await exigirSuContrasena(contexto, sesion.personaId, entrada.actual, actual);
      if (await comprobar(entrada.nueva, actual)) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: ['nueva'],
          porque: 'Esa es la que ya tenías. Pon una distinta.',
        });
      }
    }

    const derivada = await derivarContrasena(entrada.nueva);

    await sql`
      insert into estook.credencial (persona_id, derivada, debe_cambiarla)
      values (${sesion.personaId}, ${derivada}, false)
      on conflict (persona_id) do update
        set derivada = excluded.derivada,
            debe_cambiarla = false,
            cambiada_en = now(),
            intentos_fallidos = 0,
            bloqueada_hasta = null
    `;

    // Todas las demas sesiones se cierran. Si alguien te habia robado la
    // contrasena, cambiarla tiene que echarle; si no, cambiarla no sirve de nada.
    // La de ahora no, claro: quien la cambia no quiere que le echen a el.
    await sql`
      update estook.sesion
         set cerrada_en = now(), cerrada_por = ${sesion.personaId}
       where persona_id = ${sesion.personaId} and cerrada_en is null and id <> ${sesion.id}
    `;
    await olvidarLosDemasAparatos(contexto, sesion);

    return { cambiada: true };
  },
});

/** La contraseña guardada de quien está dentro, si tiene. Con los intentos de uno en uno. */
export async function suContrasena(
  contexto: Contexto,
  personaId: string,
): Promise<string | undefined> {
  const suya = await contexto.sql<{ correo: string | null }[]>`
    select correo from estook.persona where id = ${personaId}::uuid
  `;
  await deUnoEnUno(contexto, 'contrasena', suya[0]?.correo ?? personaId);
  const filas = await contexto.sql<{ derivada: string; bloqueada_hasta: Date | null }[]>`
    select derivada, bloqueada_hasta from estook.credencial where persona_id = ${personaId}::uuid
  `;
  const fila = filas[0];
  if (fila?.bloqueada_hasta != null && fila.bloqueada_hasta > contexto.ahora) {
    throw new FalloDeAplicacion('demasiados_intentos');
  }
  return fila?.derivada;
}

/**
 * La contraseña de quien ya está dentro, **contada como al entrar** (0208): los mismos cinco intentos
 * y el mismo cuarto de hora. Una sesión abierta y olvidada no sirve para adivinarla.
 */
export async function exigirSuContrasena(
  contexto: Contexto,
  personaId: string,
  contrasena: string,
  guardada: string,
): Promise<void> {
  const acierta = await comprobarContrasena(contrasena, guardada);
  await contexto.sql`select estook.anotar_intento_de_contrasena(${personaId}::uuid, ${acierta})`;
  if (!acierta) throw falloQueSeGuarda('no_cuadra');
}

/**
 * Quien pone su primera contraseña tiene que decir **su PIN** (la experiencia, 0083).
 *
 * Se comprueba contra los PIN de sus locales, igual que al entrar: los mismos
 * intentos y el mismo bloqueo a los cinco fallos, así que no sirve para adivinarlo.
 * Quien no tiene ningún PIN (entró con Google) no tiene nada que decir: Google ya
 * comprobó que es él, y se le deja poner la suya.
 */
async function exigirSuPin(
  sql: Contexto['sql'],
  personaId: string,
  pin: string | undefined,
  ahora: Date,
): Promise<void> {
  const correos = await sql<{ correo: string | null }[]>`
    select correo from estook.persona where id = ${personaId}
  `;
  const correo = correos[0]?.correo ?? null;
  if (correo === null) return;

  await deUnoEnUno({ sql }, 'pin', personaId);
  const suyos = (
    await sql<
      { pin_id: string; persona_id: string; huella: string; bloqueado_hasta: Date | null }[]
    >`
      select pin_id, persona_id, huella, bloqueado_hasta from estook.pines_para_entrar(${correo})
    `
  ).filter((fila) => fila.persona_id === personaId);
  if (suyos.length === 0) return;

  if (pin === undefined || !esPinConForma(pin)) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['pin'],
      porque: 'Escribe el PIN que te dieron al entrar por primera vez.',
    });
  }
  if (suyos.every((fila) => fila.bloqueado_hasta !== null && fila.bloqueado_hasta > ahora)) {
    throw new FalloDeAplicacion('demasiados_intentos');
  }

  let acierta = false;
  for (const fila of suyos) {
    const esEste = await comprobar(pin, fila.huella);
    if (esEste) acierta = true;
    await sql`select estook.anotar_intento_de_pin(${fila.pin_id}::uuid, ${esEste})`;
  }
  // **Conservando el intento apuntado**, como al entrar: si el fallo lo deshiciera,
  // el bloqueo a los cinco no bloquearía nunca.
  if (!acierta) {
    throw falloQueSeGuarda('faltan_datos', {
      campos: ['pin'],
      porque: 'PIN incorrecto. Es el que te dieron en el local.',
    });
  }
}

// ── Poner una contrasena a otra persona ──────────────────────────────────────

export const entradaPonerClaveA = z
  .object({
    persona_id: z.string().uuid(),
    organizacion_id: z.string().uuid(),
    nueva: z.string().min(1).max(512),
  })
  .strict();

export type EntradaPonerClaveA = z.infer<typeof entradaPonerClaveA>;

/**
 * La forma de volver a entrar cuando no hay correo (M4).
 *
 * Sin proveedor de correo dado de alta, «he olvidado mi contrasena» no puede
 * mandar un enlace. Y no hace falta que pueda: el Plan ya lo resolvio de otra
 * manera, «**segundo administrador** o correo de recuperacion obligatorio». Quien
 * lleva el local pone una contrasena nueva, la dice en mano, y quien entra con
 * ella **tiene que cambiarla antes de tocar nada**.
 *
 * Eso ultimo es lo que lo hace aceptable: la contrasena que te dio otra persona la
 * sabe otra persona, asi que dura lo que tarda en cambiarla. Lo cierra el
 * despachador, no la pantalla.
 */
export const ponerClaveA = comando<EntradaPonerClaveA, { readonly puesta: true }>({
  nombre: 'poner_clave_a',
  entrada: entradaPonerClaveA,
  exige: 'accion.invitar_personas',

  async ejecutar({ sql, sesion }, entrada) {
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');
    if (entrada.persona_id === sesion.personaId) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Para cambiar la tuya, usa «Mi acceso»: ahí se te pide la de ahora.',
      });
    }

    // La temporal: cinco palabras que se dictan. La suya, al entrar, ya con la regla (0227).
    const porque = porQueNoValeLaTemporal(entrada.nueva);
    if (porque !== null) throw new FalloDeAplicacion('faltan_datos', { campos: ['nueva'], porque });

    // Que esa persona sea de verdad de esta organizacion, y no un identificador
    // pescado. `personas_visibles` ya lo filtra por las politicas de M1.
    const suya = await sql<{ persona_id: string }[]>`
      select m.persona_id
        from estook.membresia m
       where m.persona_id = ${entrada.persona_id}
         and m.organizacion_id = ${entrada.organizacion_id}
         and m.persona_id in (select persona_id from estook.personas_visibles())
       limit 1
    `;
    if (!suya[0]) throw new FalloDeAplicacion('no_existe');

    // **La cuenta es de la persona** (0207): si también es de otra empresa, su contraseña vale allí, y
    // entonces solo la cambia ella. Lo cierra la base; esto es para decirlo bien.
    const [hay] = await sql<{ si: boolean }[]>`
      select to_regprocedure('estook.su_cuenta_es_solo_de_aqui(uuid, uuid)') is not null as si
    `;
    if (hay?.si === true) {
      const [cuenta] = await sql<{ de_aqui: boolean }[]>`
        select estook.su_cuenta_es_solo_de_aqui(
          ${entrada.persona_id}::uuid, ${entrada.organizacion_id}::uuid
        ) as de_aqui
      `;
      if (cuenta?.de_aqui !== true) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque:
            'Esa persona ya tenía su cuenta de Estook, y su contraseña solo la cambia ella: en la pantalla de entrar, con «He olvidado mi contraseña».',
        });
      }
    }

    // Una contraseña se le pone a quien está por debajo (M7, repaso): ponérsela a
    // un igual es poder entrar con su cuenta.
    await exigirQueMandeMas(
      sql,
      entrada.organizacion_id,
      sesion.personaId,
      entrada.persona_id,
      'Poner una contraseña',
    );

    const derivada = await derivarContrasena(entrada.nueva);

    // `debe_cambiarla` en `true`: es la mitad de lo que hace esto aceptable.
    //
    // Y ojo con las politicas: `credencial` solo deja escribir la propia. Esta
    // escritura la hace otra persona, asi que hace falta que la haga una funcion
    // con permiso. Se llama a `estook.poner_credencial`, que comprueba el permiso
    // por su cuenta en vez de fiarse de que se haya comprobado aqui.
    await sql`
      select estook.poner_credencial(
        ${entrada.persona_id}::uuid, ${derivada}, ${entrada.organizacion_id}::uuid
      )
    `;

    // Y se le echa de todas partes: la contrasena de antes ya no vale.
    await sql`
      select estook.cerrar_sesiones_de(${entrada.persona_id}::uuid, ${sesion.personaId}::uuid)
    `;

    await sql`
      select estook.anotar(
        ${entrada.organizacion_id}::uuid, 'poner_clave', 'credencial', ${entrada.persona_id},
        null, null, null, 'Contrasena puesta por otra persona; se cambia al entrar'
      )
    `;

    return { puesta: true };
  },
});

// ── Regenerar mi PIN, o el de otra persona ───────────────────────────────────

export const entradaRegenerarPin = z
  .object({
    persona_id: z.string().uuid(),
    local_id: z.string().uuid(),
  })
  .strict();

export type EntradaRegenerarPin = z.infer<typeof entradaRegenerarPin>;

/**
 * Un PIN nuevo, en pantalla y una sola vez.
 *
 * El caso de todos los dias: alguien se lo olvida. Y el otro caso, el que
 * importa: alguien lo ha visto por encima del hombro en el quiosco.
 *
 * No hace falta el viejo, porque el viejo no se puede consultar: lo que hay
 * guardado es su huella. Si se pudiera consultar, no serviria de nada.
 */
export const regenerarPin = comando<
  EntradaRegenerarPin,
  { readonly pin: string; readonly esElMio: boolean }
>({
  nombre: 'regenerar_pin',
  entrada: entradaRegenerarPin,
  // Devuelve el PIN en claro: no se recuerda. Ver `conSecreto` en el contrato.
  conSecreto: true,

  async ejecutar({ sql, sesion }, entrada) {
    if (sesion === null) throw new FalloDeAplicacion('sin_sesion');

    const esElMio = entrada.persona_id === sesion.personaId;

    if (!esElMio) {
      const nivel = await sql<{ nivel: string }[]>`
        select estook.nivel_de_permiso(
          estook.persona_actual(), ${entrada.local_id}::uuid, 'accion.invitar_personas'
        )::text as nivel
      `;
      if (nivel[0]?.nivel !== 'ver_y_editar') throw new FalloDeAplicacion('sin_permiso');

      // El PIN de otro, solo si está por debajo (M7, repaso · `jerarquia.ts`).
      const deLaOrganizacion = await sql<{ organizacion_id: string }[]>`
        select organizacion_id from estook.local where id = ${entrada.local_id}
      `;
      const organizacion = deLaOrganizacion[0]?.organizacion_id;
      if (organizacion === undefined) throw new FalloDeAplicacion('no_existe');
      await exigirQueMandeMas(
        sql,
        organizacion,
        sesion.personaId,
        entrada.persona_id,
        'Darle un PIN nuevo',
      );
    }

    // Que esa persona tenga acceso a ese local: un PIN de un local para quien no
    // trabaja ahi no significa nada.
    if (!(await trabajaEn(sql, entrada.persona_id, entrada.local_id))) {
      throw new FalloDeAplicacion('no_existe');
    }

    const pin = await ponerPinNuevo(sql, entrada.persona_id, entrada.local_id);

    const organizaciones = await sql<{ organizacion_id: string }[]>`
      select organizacion_id from estook.local where id = ${entrada.local_id}
    `;
    const organizacionId = organizaciones[0]?.organizacion_id;

    if (organizacionId !== undefined) {
      await sql`
        select estook.anotar(
          ${organizacionId}::uuid, 'regenerar_pin', 'pin', ${entrada.persona_id},
          ${entrada.local_id}::uuid, null, null, null
        )
      `;
    }

    return { pin, esElMio };
  },
});
