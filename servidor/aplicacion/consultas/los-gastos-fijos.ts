import { z } from 'zod';
import { jornadaDe, loQueCambiaEnLosGastos } from '@estook/dominio';
import { elLocalDeLaSesion } from '../alta.ts';
import { comando, consulta, FalloDeAplicacion } from '../contrato.ts';
import { elRelojYElFisco } from '../desviacion.ts';
import { hayGastosFijos, losGastosFijos } from '../el-dinero.ts';
import { loQuePuede } from '../lo-que-puede.ts';

/**
 * **Los gastos fijos** (0242): el alquiler, la luz, los seguros. Opcionales. Se ponen una vez, al mes y sin IVA,
 * y Negocio los reparte por días.
 *
 *   los_gastos_fijos          los que hay ahora, para la ventana
 *   poner_los_gastos_fijos    la lista entera, como se ha dejado: lo que cambia cuenta desde este mes
 */
export interface LosGastosFijosDelLocal {
  readonly gastos: readonly {
    readonly gastoId: string;
    readonly nombre: string;
    readonly centimos: number;
  }[];
  readonly puedePonerlos: boolean;
}

export const losGastosFijosDelLocal = consulta<Record<string, never>, LosGastosFijosDelLocal>({
  nombre: 'los_gastos_fijos',
  noEnGestion: true,
  entrada: z.object({}).strict(),
  exige: 'accion.poner_objetivos',

  async ejecutar(contexto) {
    const localId = elLocalDeLaSesion(contexto);
    const [local, puede, hay] = await Promise.all([
      elRelojYElFisco(contexto, localId),
      loQuePuede(contexto, localId, ['accion.poner_objetivos']),
      hayGastosFijos(contexto),
    ]);
    const todos = await losGastosFijos(contexto, localId, local.zonaHoraria);
    return {
      gastos: todos
        .filter((g) => g.hasta === null)
        .map((g) => ({ gastoId: g.gastoId, nombre: g.nombre, centimos: g.centimos })),
      puedePonerlos: hay && puede.editar('accion.poner_objetivos'),
    };
  },
});

export const entradaDeLosGastosFijos = z
  .object({
    gastos: z
      .array(
        z
          .object({
            gasto_id: z.string().uuid().nullable(),
            nombre: z.string().trim().min(1, 'Escribe qué gasto es.').max(60),
            centimos: z
              .number()
              .int()
              .min(100, 'El importe va desde 1 € al mes.')
              .max(100_000_000, 'Es demasiado para un mes: revisa el importe.'),
          })
          .strict(),
      )
      .max(30, 'Son demasiados: junta los pequeños en uno.'),
  })
  .strict();

export const ponerLosGastosFijos = comando<
  z.infer<typeof entradaDeLosGastosFijos>,
  { puestos: number }
>({
  nombre: 'poner_los_gastos_fijos',
  noEnGestion: true,
  entrada: entradaDeLosGastosFijos,
  exige: 'accion.poner_objetivos',

  async ejecutar(contexto, { gastos }) {
    const localId = elLocalDeLaSesion(contexto);
    if (!(await hayGastosFijos(contexto))) {
      throw new FalloDeAplicacion('todavia_no_disponible', {
        porque: 'Los gastos fijos se podrán poner en unos minutos: Estook se está actualizando.',
      });
    }
    const nombres = gastos.map((g) => g.nombre.toLocaleLowerCase('es-ES'));
    if (new Set(nombres).size < nombres.length) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Hay dos gastos con el mismo nombre. Cámbiale el nombre a uno o júntalos.',
      });
    }
    const local = await elRelojYElFisco(contexto, localId);
    const hoy = jornadaDe(contexto.ahora, local.zonaHoraria, local.corte);
    // De uno en uno: dos personas guardando a la vez no dejan dos alquileres.
    await contexto.sql`
      select pg_advisory_xact_lock(hashtextextended('gastos-fijos:' || ${localId}::text, 0))
    `;
    const guardados = await losGastosFijos(contexto, localId, local.zonaHoraria);
    const enMarcha = new Set(guardados.filter((g) => g.hasta === null).map((g) => g.gastoId));
    if (gastos.some((g) => g.gasto_id !== null && !enMarcha.has(g.gasto_id))) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Uno de esos gastos ya no está: alguien lo ha quitado. Vuelve a abrir la lista.',
      });
    }
    const cambia = loQueCambiaEnLosGastos(
      guardados,
      gastos.map((g) => ({ gastoId: g.gasto_id, nombre: g.nombre, centimos: g.centimos })),
      hoy,
    );
    const quien = contexto.personaId;
    for (const c of cambia.corregir) {
      await contexto.sql`
        update estook.gasto_fijo set nombre = ${c.nombre}, centimos = ${c.centimos}
         where id = ${c.id}::uuid and local_id = ${localId}::uuid
      `;
    }
    for (const id of [...cambia.cerrar, ...cambia.cambiar.map((c) => c.id)]) {
      await contexto.sql`
        update estook.gasto_fijo set hasta = ${cambia.hasta}::date
         where id = ${id}::uuid and local_id = ${localId}::uuid
      `;
    }
    for (const id of cambia.borrar) {
      await contexto.sql`
        delete from estook.gasto_fijo where id = ${id}::uuid and local_id = ${localId}::uuid
      `;
    }
    for (const c of cambia.cambiar) {
      await contexto.sql`
        insert into estook.gasto_fijo (local_id, gasto_id, nombre, centimos, desde, puesto_por, puesto_en)
        values (${localId}::uuid, ${c.gastoId}::uuid, ${c.nombre}, ${c.centimos}, ${cambia.desde}::date,
                ${quien}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      `;
    }
    for (const c of cambia.poner) {
      await contexto.sql`
        insert into estook.gasto_fijo (local_id, nombre, centimos, puesto_por, puesto_en)
        values (${localId}::uuid, ${c.nombre}, ${c.centimos}, ${quien}::uuid,
                ${contexto.ahora.toISOString()}::timestamptz)
      `;
    }
    // Queda en el registro de cambios, como los objetivos.
    await contexto.sql`
      select estook.anotar(l.organizacion_id, 'cambiar', 'gasto_fijo', ${localId}, l.id, null,
                           ${JSON.stringify({ gastos })}::text::jsonb, null)
        from estook.local l where l.id = ${localId}::uuid
    `;
    return { puestos: gastos.length };
  },
});
