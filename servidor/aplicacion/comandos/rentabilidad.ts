import { z } from 'zod';
import { elMesDe, elMesEnLetra } from '@estook/dominio';
import { anotarEnElAdmin } from '../admin.ts';
import { comando, FalloDeAplicacion } from '../contrato.ts';
import { elQueToca, loGuardado, losGastos, sabeDeRentabilidad } from '../rentabilidad.ts';
import { elModo } from '../comisiones.ts';

/** Los gastos de un mes, como mucho. */
const GASTOS_COMO_MUCHO = 40;

/**
 * Los gastos fijos de un mes (0245, apartado 6; decisión 0251). Lo demás de la cuenta se cuenta solo.
 *
 * Los del mes en curso se guardan y se pueden volver a cambiar. Los de un mes que ya ha acabado **se
 * confirman, y no cambian más**: del más antiguo al más nuevo, sin saltarse ninguno.
 */
export const adminGuardarLosGastos = comando<
  {
    mes: string;
    gastos: { nombre: string; importe: number; cada_mes: boolean }[];
    factura_de_la_ia: number | null;
  },
  { readonly confirmado: boolean }
>({
  nombre: 'admin_guardar_los_gastos',
  entrada: z
    .object({
      mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      gastos: z
        .array(
          z
            .object({
              nombre: z.string().trim().min(1, 'Escribe qué gasto es.').max(80),
              importe: z.number().int().min(0).max(10_000_000),
              cada_mes: z.boolean(),
            })
            .strict(),
        )
        .max(GASTOS_COMO_MUCHO),
      factura_de_la_ia: z.number().int().min(0).max(10_000_000).nullable(),
    })
    .strict(),
  soloAdmin: true,

  async ejecutar(contexto, e) {
    const guardado = (await sabeDeRentabilidad(contexto))
      ? await loGuardado(contexto, elModo(contexto))
      : null;
    if (guardado === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Todavía no se puede: falta actualizar la base de datos.',
      });
    }
    const ahora = elMesDe(contexto.ahora);
    if (e.mes < guardado.empieza || e.mes > ahora) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Los gastos se escriben desde el mes en que empezó la cuenta hasta el de ahora.',
      });
    }
    const todos = await losGastos(contexto, guardado.empieza, ahora);
    const este = todos.find((g) => g.mes === e.mes);
    if (este?.confirmado !== false) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: `Los gastos de ${elMesEnLetra(e.mes)} ya están confirmados: no cambian más.`,
      });
    }
    const seConfirma = e.mes < ahora;
    const toca = elQueToca(todos)?.mes ?? e.mes;
    if (seConfirma && toca !== e.mes) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `Primero, los de ${elMesEnLetra(toca)}.`,
      });
    }

    const dia = `${e.mes}-01`;
    const cogido = await contexto.sql<{ mes: string }[]>`
      insert into plataforma.gastos_del_mes as g (mes, guardado_en, guardado_por, factura_de_la_ia)
      values (${dia}::date, ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid,
              ${e.factura_de_la_ia})
      on conflict (mes) do update
         set guardado_en = excluded.guardado_en, guardado_por = excluded.guardado_por,
             factura_de_la_ia = excluded.factura_de_la_ia
       where g.confirmado_en is null
      returning g.mes::text as mes
    `;
    // Otro administrador lo ha confirmado mientras se escribía.
    if (cogido.length === 0) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: `Los gastos de ${elMesEnLetra(e.mes)} ya están confirmados: no cambian más.`,
      });
    }
    await contexto.sql`delete from plataforma.gasto_fijo where mes = ${dia}::date`;
    const notaDe = new Map(este.gastos.map((g) => [g.nombre, g.nota]));
    const filas = e.gastos.map((g, orden) => ({
      ...g,
      orden,
      nota: notaDe.get(g.nombre) ?? null,
    }));
    await contexto.sql`
      insert into plataforma.gasto_fijo (mes, nombre, importe, cada_mes, nota)
      select ${dia}::date, f.nombre, f.importe, f.cada_mes, f.nota
        from jsonb_to_recordset(${JSON.stringify(filas)}::text::jsonb) as f(
          nombre text, importe integer, cada_mes boolean, nota text, orden integer
        )
       order by f.orden
    `;
    if (seConfirma) {
      await contexto.sql`
        update plataforma.gastos_del_mes set confirmado_en = ${contexto.ahora.toISOString()}::timestamptz
         where mes = ${dia}::date
      `;
    }
    const total = (l: readonly { importe: number }[]) => l.reduce((s, g) => s + g.importe, 0);
    await anotarEnElAdmin(contexto, {
      accion: seConfirma ? 'confirmar_los_gastos' : 'guardar_los_gastos',
      entidad: 'gastos',
      entidadId: null,
      antes: { total: total(este.gastos) },
      despues: { mes: e.mes, total: total(e.gastos) },
    });
    return { confirmado: seConfirma };
  },
});
