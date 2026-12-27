import { z } from 'zod';
import { laOrganizacionDeLaSesion, elLocalDeLaSesion } from '../alta.ts';
import {
  MOTIVOS_DE_JUSTIFICACION,
  horaDeCorte,
  jornadaDe,
  laJustificacionPideNota,
} from '@estook/dominio';
import { comando, FalloDeAplicacion } from '../contrato.ts';
import { exigirQueSeaDeLosTuyos, suAmplitud } from '../jerarquia.ts';
import { laJornadaDeHoy } from '../sala.ts';

/**
 * La ficha de cada persona (M6½, anticipando M15).
 *
 * Lo que hasta M6½ no tenía dónde guardarse y sin lo cual el perfil de un trabajador
 * es una tarjeta con un nombre: **lo que cobra**. (A qué hora entra lo dice Horarios
 * desde el 9-oct, 0081; aquí se justifica cuando no viene.)
 *
 * ── Lo que cobra: quién puede ponerlo ───────────────────────────────────────
 *
 * `dato.coste_de_personal`, que lo tienen el gerente, el área manager, la
 * dirección y RRHH. **El jefe de cocina no**, y es a propósito: lleva a su equipo,
 * ve sus horas, y no ve lo que cobran. Está escrito en la matriz desde M1 —«no ve
 * el coste de personal de sala»— y aquí es donde por fin significa algo.
 *
 * ── Y por qué no se puede subir el sueldo a quien manda más que tú ──────────
 *
 * Porque si no, un gerente podría ponerle sueldo a su área manager y a la
 * dirección. La regla es sencilla y se comprueba con la amplitud del rol, que es
 * un número que la base ya tiene desde M1: **solo se toca la retribución de quien
 * no manda más que tú**. Un gerente pone la de su equipo; la suya y la de arriba,
 * no.
 *
 * Esto **no sustituye a las políticas** —las de la 0027 ya cierran quién ve qué—,
 * lo añade: las políticas dicen «este dato es de este ámbito» y esto dice «y
 * dentro del ámbito, no hacia arriba».
 */

export const entradaPonerRetribucion = z
  .object({
    persona_id: z.string().uuid(),
    /** Nulo = para toda la organización, que es lo normal. */
    local_id: z.string().uuid().nullable().optional(),
    forma: z.enum(['por_hora', 'mensual']),
    /** Por hora o al mes según `forma`, en céntimos enteros. */
    importe_centimos: z.number().int().min(0).max(100_000_000),
    horas_semanales: z.number().min(0.5).max(80).nullable().optional(),
    puesto: z.string().trim().max(120).nullable().optional(),
  })
  .strict()
  // La misma regla que la restricción de la base: un sueldo mensual sin horas de
  // contrato no se puede repartir por hora, y entonces lo que cuesta un turno
  // sería un invento. Se comprueba aquí también para poder decirlo en cristiano
  // en vez de devolver un error de restricción.
  .refine((e) => e.forma !== 'mensual' || (e.horas_semanales ?? 0) > 0, {
    message: 'Un sueldo mensual necesita las horas de contrato para poder repartirlo por hora.',
    path: ['horas_semanales'],
  });

export type EntradaPonerRetribucion = z.infer<typeof entradaPonerRetribucion>;

/**
 * Poner o cambiar lo que cobra alguien.
 *
 * ── Por qué cierra la anterior en vez de editarla ───────────────────────────
 *
 * Porque una subida de sueldo **no puede reescribir el pasado**. Editando la fila,
 * subirle el precio de la hora a alguien en marzo cambiaría lo que costó su turno
 * de enero, y el coste de personal de enero dejaría de cuadrar con lo que se pagó
 * de verdad. Es la misma decisión que los precios de compra desde M6: se cierra la
 * vigente con la fecha de ayer y se abre una nueva.
 */
export const ponerRetribucion = comando<
  EntradaPonerRetribucion,
  { retribucionId: string; desde: string }
>({
  nombre: 'poner_retribucion',
  entrada: entradaPonerRetribucion,
  exige: 'dato.coste_de_personal',

  async ejecutar(contexto, entrada) {
    if (!contexto.personaId) throw new FalloDeAplicacion('sin_sesion');
    const organizacionId = laOrganizacionDeLaSesion(contexto);

    if (entrada.persona_id === contexto.personaId) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Tu propia retribución no te la pones tú. La pone quien lleva la organización.',
      });
    }

    // ── No hacia arriba ──────────────────────────────────────────────────────
    //
    // `rol.amplitud` es el número que M1 usa para ordenar los doce roles. Se
    // compara el más amplio de quien mira con el más amplio de la otra persona
    // **dentro de la misma organización**, que es el ámbito donde una jerarquía
    // significa algo. **Con la única regla** (`su_amplitud`, 0143): solo los puestos
    // vivos; antes contaba también los caducados.
    const mio = await suAmplitud(contexto.sql, organizacionId, contexto.personaId);
    const suyo = await suAmplitud(contexto.sql, organizacionId, entrada.persona_id);
    if (suyo >= mio) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque:
          'Solo puedes poner la retribución de quien no manda más que tú. La de esa persona la lleva la dirección.',
      });
    }

    // Ni a quien no es de los tuyos: mandar más no basta en una cadena (0228).
    await exigirQueSeaDeLosTuyos(
      contexto.sql,
      organizacionId,
      entrada.persona_id,
      'dato.coste_de_personal',
    );

    const ambito = entrada.local_id ?? null;
    // **«Hoy» es la jornada del local** (regla 10; 0212), como los precios de compra (0096): con la fecha
    // del servidor, un sueldo puesto a las 3:00 empezaba un día tarde y dejaba esa noche con el de antes.
    const elLocal = ambito ?? contexto.sesion?.localId ?? null;
    const hoy =
      elLocal === null
        ? jornadaDe(contexto.ahora, 'Europe/Madrid', horaDeCorte('05:00'))
        : await laJornadaDeHoy(contexto, elLocal);

    // ── El fallo de «a veces me da error» ────────────────────────────────────
    //
    // Cambiarle el sueldo a alguien **dos veces el mismo día** —se teclea mal y
    // se corrige al momento— cerraba el de esta mañana con fecha de ayer: una
    // vigencia que acaba antes de empezar. La base la rechaza
    // (`retribucion_vigencia_coherente`) y la pantalla decía «se nos ha roto algo
    // por dentro». Solo pasaba la segunda vez, y por eso era «a veces».
    //
    // Lo de hoy todavía no es pasado: **se corrige en el sitio**. La regla de no
    // reescribir el pasado sigue intacta para todo lo que empezó antes de hoy.
    const corregidas = await contexto.sql<{ id: string; desde: string }[]>`
      update estook.retribucion
         set forma = ${entrada.forma}::estook.forma_de_retribucion,
             importe_centimos = ${entrada.importe_centimos},
             horas_semanales = ${entrada.horas_semanales ?? null},
             puesto = ${entrada.puesto ?? null},
             actualizado_en = now()
       where persona_id = ${entrada.persona_id}
         and hasta is null
         and desde >= ${hoy}::date
         and local_id is not distinct from ${ambito}::uuid
      returning id, to_char(desde, 'YYYY-MM-DD') as desde
    `;

    let puesta = corregidas[0];

    if (puesta === undefined) {
      // Se cierra la vigente **ayer**, no hoy: si se cerrara hoy, el día de hoy
      // se quedaría con dos vigencias o con ninguna según cómo se mire, y el
      // coste de hoy dependería del orden de las filas.
      await contexto.sql`
        update estook.retribucion
           set hasta = ${hoy}::date - 1, actualizado_en = now()
         where persona_id = ${entrada.persona_id}
           and hasta is null
           and local_id is not distinct from ${ambito}::uuid
      `;

      const puestas = await contexto.sql<{ id: string; desde: string }[]>`
        insert into estook.retribucion (
          organizacion_id, persona_id, local_id, forma, importe_centimos,
          horas_semanales, puesto, desde, creado_por
        )
        values (
          ${organizacionId}, ${entrada.persona_id}, ${ambito},
          ${entrada.forma}::estook.forma_de_retribucion,
          ${entrada.importe_centimos},
          ${entrada.horas_semanales ?? null},
          ${entrada.puesto ?? null},
          ${hoy}::date,
          ${contexto.personaId}
        )
        returning id, to_char(desde, 'YYYY-MM-DD') as desde
      `;
      puesta = puestas[0];
    }

    if (!puesta) throw new FalloDeAplicacion('sin_permiso');

    // A la auditoría, y sin dudarlo: «todo lo que toca dinero». Sin el importe
    // dentro, que la auditoría la leen más personas de las que pueden ver un
    // sueldo. Lo que queda escrito es que se cambió, quién y cuándo.
    await contexto.sql`
      select estook.anotar(
        ${organizacionId}::uuid, 'cambiar', 'retribucion', ${puesta.id},
        ${entrada.local_id ?? null}::uuid, null,
        ${JSON.stringify({ persona_id: entrada.persona_id, forma: entrada.forma })}::text::jsonb,
        null
      )
    `;

    return { retribucionId: puesta.id, desde: puesta.desde };
  },
});

// ── Justificar una falta o un retraso (repaso del 9-oct · 0081) ──────────────
//
// El horario de siempre vivía aquí (`poner_horario_habitual`) hasta el 9-oct: «hay
// dos horarios, y no concuerdan; que la app haga caso al de Horarios, que es el
// oficial». Ahora el horario se pone solo en Horarios, y aquí se dice **por qué**
// alguien no vino a su turno o llegó tarde.

export const entradaJustificarIncidencia = z
  .object({
    persona_id: z.string().uuid(),
    tipo: z.enum(['falta', 'retraso']),
    /** Cuándo empezaba el tramo publicado: es lo que lo reconoce. */
    empieza: z.string().datetime(),
    motivo: z.enum(MOTIVOS_DE_JUSTIFICACION),
    nota: z.string().trim().max(200).optional(),
  })
  .strict()
  .refine((e) => !laJustificacionPideNota(e.motivo) || (e.nota ?? '').length >= 3, {
    message: 'Con «Otro motivo», di cuál.',
    path: ['nota'],
  });

export type EntradaJustificarIncidencia = z.infer<typeof entradaJustificarIncidencia>;

/**
 * Justificar: quien lleva al equipo dice por qué alguien no vino a un tramo
 * publicado, o llegó tarde. Deja de contar en Incidencias, en el Resumen y en las
 * cifras, y se queda a la vista, con su nombre, en la lista.
 *
 * Se comprueba que **el tramo existe**: una justificación de un tramo que nunca se
 * publicó sería una nota suelta que no explica nada. Quién puede justificar a quién
 * —quien lleva Equipo, a la gente que lleva, y nunca a sí mismo— lo dice la política
 * de la 0062.
 */
export const justificarIncidencia = comando<
  EntradaJustificarIncidencia,
  { justificacionId: string }
>({
  nombre: 'justificar_incidencia',
  entrada: entradaJustificarIncidencia,
  exige: 'app.equipo',

  async ejecutar(contexto, entrada) {
    if (!contexto.personaId) throw new FalloDeAplicacion('sin_sesion');
    const localId = elLocalDeLaSesion(contexto);
    if (entrada.persona_id === contexto.personaId) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Lo tuyo lo justifica quien te lleva.',
      });
    }

    const tramos = await contexto.sql<{ fecha: string }[]>`
      select to_char(
               case when tp.entra >= l.hora_de_corte then tp.dia else tp.dia - 1 end,
               'YYYY-MM-DD'
             ) as fecha
        from estook.turno_publicado tp
        join estook.local l on l.id = tp.local_id
       where tp.local_id = ${localId}
         and tp.persona_id = ${entrada.persona_id}
         and tp.tipo = 'trabajo'
         and (tp.dia + tp.entra) at time zone l.zona_horaria = ${entrada.empieza}::timestamptz
       limit 1
    `;
    const tramo = tramos[0];
    if (!tramo) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Ese turno no está publicado en Horarios.',
      });
    }

    const puestas = await contexto.sql<{ id: string }[]>`
      insert into estook.justificacion (
        local_id, persona_id, tipo, empieza, fecha, motivo, nota, puesta_por
      )
      values (
        ${localId}, ${entrada.persona_id}, ${entrada.tipo}, ${entrada.empieza}::timestamptz,
        ${tramo.fecha}::date, ${entrada.motivo}::estook.motivo_de_justificacion,
        ${entrada.nota === undefined || entrada.nota === '' ? null : entrada.nota},
        ${contexto.personaId}
      )
      on conflict (persona_id, local_id, tipo, empieza) do nothing
      returning id::text as id
    `;
    const puesta = puestas[0];
    if (!puesta) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ya estaba justificado.' });
    }

    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'crear', 'justificacion',
        ${puesta.id}, ${localId}::uuid, null,
        ${JSON.stringify({ tipo: entrada.tipo, empieza: entrada.empieza, motivo: entrada.motivo })}::text::jsonb,
        'Justificada'
      )
    `;
    return { justificacionId: puesta.id };
  },
});

export const entradaQuitarJustificacion = z
  .object({
    persona_id: z.string().uuid(),
    tipo: z.enum(['falta', 'retraso']),
    empieza: z.string().datetime(),
  })
  .strict();

export type EntradaQuitarJustificacion = z.infer<typeof entradaQuitarJustificacion>;

/** Quitarla, si se puso por error: vuelve a contar. Queda anotado quién y cuándo. */
export const quitarJustificacion = comando<EntradaQuitarJustificacion, { quitada: boolean }>({
  nombre: 'quitar_justificacion',
  entrada: entradaQuitarJustificacion,
  exige: 'app.equipo',

  async ejecutar(contexto, entrada) {
    if (!contexto.personaId) throw new FalloDeAplicacion('sin_sesion');
    const localId = elLocalDeLaSesion(contexto);
    const quitadas = await contexto.sql<{ id: string; motivo: string }[]>`
      delete from estook.justificacion
       where local_id = ${localId} and persona_id = ${entrada.persona_id}
         and tipo = ${entrada.tipo} and empieza = ${entrada.empieza}::timestamptz
      returning id::text as id, motivo::text as motivo
    `;
    const quitada = quitadas[0];
    if (!quitada) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'No estaba justificado, o no es de nadie que lleves.',
      });
    }
    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'borrar', 'justificacion',
        ${quitada.id}, ${localId}::uuid,
        ${JSON.stringify({ tipo: entrada.tipo, empieza: entrada.empieza, motivo: quitada.motivo })}::text::jsonb,
        null, 'Justificación quitada'
      )
    `;
    return { quitada: true };
  },
});

// ── Dónde está el local ──────────────────────────────────────────────────────

export const entradaPonerDondeEstaElLocal = z
  .object({
    /**
     * Las dos coordenadas, o ninguna. **Sin ellas en el cuerpo, se quedan las que
     * hay**: es lo que permite cambiar solo el radio sin tener que volver a mandar
     * la posición. Con las dos a nulo, se quitan.
     */
    latitud: z.number().min(-90).max(90).nullable().optional(),
    longitud: z.number().min(-180).max(180).nullable().optional(),
    radio_metros: z.number().int().min(10).max(5000).optional(),
  })
  .strict()
  .refine(
    (e) =>
      (e.latitud === undefined) === (e.longitud === undefined) &&
      (e.latitud === null) === (e.longitud === null),
    { message: 'O van las dos coordenadas o no va ninguna.' },
  );

export type EntradaPonerDondeEstaElLocal = z.infer<typeof entradaPonerDondeEstaElLocal>;

/**
 * Marcar dónde está el local, para poder decir a cuántos metros se fichó.
 *
 * Se pone **desde el propio local**, con el botón «estoy aquí», que es la forma en
 * la que sale bien: una dirección escrita a mano hay que geocodificarla, y eso es
 * un servicio de fuera que hoy no está contratado (la decisión 0013 aplazó Google
 * Places a M23 por lo mismo).
 *
 * Sin esto puesto, los fichajes guardan su posición igual y **no se comparan con
 * nada**: `metros` sale nulo y la lista lo dice. Es una verdad a medias, no una
 * mentira, y se puede completar cualquier día sin perder lo de antes.
 */
export const ponerDondeEstaElLocal = comando<
  EntradaPonerDondeEstaElLocal,
  { latitud: number | null; longitud: number | null; radioMetros: number }
>({
  nombre: 'poner_donde_esta_el_local',
  entrada: entradaPonerDondeEstaElLocal,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);

    // Si no vienen coordenadas, no se tocan. Se decide aquí y se manda como un
    // booleano, en vez de componer el `update` a trozos: la API de pruebas no
    // admite fragmentos condicionales, a propósito (ver `cambiar_producto`).
    const cambiaLaPosicion = entrada.latitud !== undefined;

    const filas = await contexto.sql<
      { latitud: string | null; longitud: string | null; radio: number }[]
    >`
      update estook.local
         set latitud = case when ${cambiaLaPosicion} then ${entrada.latitud ?? null}::numeric
                            else latitud end,
             longitud = case when ${cambiaLaPosicion} then ${entrada.longitud ?? null}::numeric
                             else longitud end,
             -- Marcada desde el local: la de a mano manda sobre la de Google (0040).
             posicion_de = case when ${cambiaLaPosicion}
                                then case when ${entrada.latitud ?? null}::numeric is null then null else 'a_mano' end
                                else posicion_de end,
             radio_de_fichaje_metros = coalesce(
               ${entrada.radio_metros ?? null}::int, radio_de_fichaje_metros
             )
       where id = ${localId}
      returning latitud::text as latitud, longitud::text as longitud,
                radio_de_fichaje_metros as radio
    `;

    const fila = filas[0];
    if (!fila) throw new FalloDeAplicacion('sin_permiso');

    return {
      latitud: fila.latitud === null ? null : Number(fila.latitud),
      longitud: fila.longitud === null ? null : Number(fila.longitud),
      radioMetros: fila.radio,
    };
  },
});

// ── Las pausas de descanso (H1 · 0068) ───────────────────────────────────────

export const entradaGuardarLasPausas = z
  .object({
    en_uso: z.boolean(),
    cuenta_como_trabajo: z.boolean(),
  })
  .strict();

export type EntradaGuardarLasPausas = z.infer<typeof entradaGuardarLasPausas>;

/**
 * Si en el local se ficha la pausa, y si cuenta como trabajo.
 *
 * **Si cuenta lo dice el convenio de cada local**, no Estook: de fábrica no cuenta,
 * que es lo que dice la ley cuando el convenio no dice otra cosa (Estatuto de los
 * Trabajadores, art. 34.4). Cambiarlo cambia también lo de antes, como el margen de
 * retraso: las horas no se guardan hechas, se cuentan al mirar
 * (`estook.segundos_trabajados`).
 */
export const guardarLasPausas = comando<
  EntradaGuardarLasPausas,
  { enUso: boolean; cuentaComoTrabajo: boolean }
>({
  nombre: 'guardar_las_pausas',
  entrada: entradaGuardarLasPausas,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const filas = await contexto.sql<{ en_uso: boolean; cuenta: boolean }[]>`
      update estook.local
         set pausas_en_uso = ${entrada.en_uso},
             pausa_cuenta_como_trabajo = ${entrada.cuenta_como_trabajo}
       where id = ${localId}
      returning pausas_en_uso as en_uso, pausa_cuenta_como_trabajo as cuenta
    `;
    const fila = filas[0];
    if (!fila) throw new FalloDeAplicacion('sin_permiso');

    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar', 'local', ${localId}, ${localId}::uuid,
        null, ${JSON.stringify({ pausas_en_uso: fila.en_uso, pausa_cuenta_como_trabajo: fila.cuenta })}::text::jsonb, null
      )
    `;
    return { enUso: fila.en_uso, cuentaComoTrabajo: fila.cuenta };
  },
});

// ── Cuándo es llegar tarde ───────────────────────────────────────────────────

export const entradaGuardarMargenDeRetraso = z
  .object({
    // Lo que acepta la base (0040). La pantalla ofrece 0, 5, 10 y 15.
    minutos: z.number().int().min(0).max(60),
  })
  .strict();

export type EntradaGuardarMargenDeRetraso = z.infer<typeof entradaGuardarMargenDeRetraso>;

/**
 * Cuántos minutos después de su hora de entrada cuenta como retraso (0040).
 *
 * «Cinco minutos de fábrica, y cada local lo cambia»: lo decidió Richi el 23 de
 * septiembre de 2026. Es un ajuste del local, como el radio del fichaje, y lo
 * cambia quien toca la ficha del local: `app.ajustes`, que la política
 * `local_edicion` vuelve a comprobar (regla 26, dos capas).
 *
 * Cambiarlo **cambia los retrasos de antes también**: no se guarda cuál era el
 * margen de cada día, porque un retraso no se apunta, se cuenta al mirar. Es lo
 * que se espera: quien sube el margen a diez está diciendo que siete minutos no
 * es llegar tarde en su local, tampoco el mes pasado.
 */
export const guardarMargenDeRetraso = comando<EntradaGuardarMargenDeRetraso, { minutos: number }>({
  nombre: 'guardar_margen_de_retraso',
  entrada: entradaGuardarMargenDeRetraso,
  exige: 'app.ajustes',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDeLaSesion(contexto);
    const filas = await contexto.sql<{ minutos: number }[]>`
      update estook.local set margen_de_retraso_minutos = ${entrada.minutos}
       where id = ${localId}
      returning margen_de_retraso_minutos as minutos
    `;
    const fila = filas[0];
    if (!fila) throw new FalloDeAplicacion('sin_permiso');

    await contexto.sql`
      select estook.anotar(
        ${laOrganizacionDeLaSesion(contexto)}::uuid, 'cambiar', 'local', ${localId}, ${localId}::uuid,
        null, ${JSON.stringify({ margen_de_retraso_minutos: fila.minutos })}::text::jsonb, null
      )
    `;
    return { minutos: fila.minutos };
  },
});
