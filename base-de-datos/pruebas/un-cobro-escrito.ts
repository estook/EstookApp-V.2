import type { BaseDePrueba } from './entorno.ts';

/**
 * **El cobro de una mesa, escrito en la base** (M20C · 1, decisión 0156). Desde la 0144, Información,
 * Informes, Empleados y el Panel cuentan **lo cobrado**: una mesa escrita a mano en la base, sin cobro,
 * ya no cuenta. Las pruebas que escriben sus mesas directamente (para fijar las horas de la cocina) la
 * cobran con esto: un ticket, una caja abierta, el cobro con todos sus platos sin quitar y un pago con
 * tarjeta. Como la dueña de la base: lo que se prueba es cómo se cuenta, no cómo se cobra (eso ya lo
 * prueban `la-caja.prueba.ts` y `las-ventas-de-hoy.prueba.ts`).
 */
export async function cobrarLaMesaEscrita(
  base: BaseDePrueba,
  localId: string,
  cuentaId: string,
  en: string,
): Promise<void> {
  const q = async <T>(texto: string, valores: unknown[] = []) =>
    (await base.bd.query<T>(texto, valores)).rows;

  // La empresa y la serie de los tickets del local, la primera vez.
  let [local] = await q<{ empresa_id: string | null; organizacion_id: string }>(
    `select empresa_id::text, organizacion_id::text from estook.local where id = $1`,
    [localId],
  );
  if (local?.empresa_id == null) {
    // La de su organización, si ya la tiene (un NIF, una empresa); si no, una nueva.
    const [yaHay] = await q<{ id: string }>(
      `select id::text from estook.empresa where organizacion_id = $1 limit 1`,
      [local?.organizacion_id],
    );
    const [empresa] =
      yaHay !== undefined
        ? [yaHay]
        : await q<{ id: string }>(
            `insert into estook.empresa (organizacion_id, nif, nombre, persona, calle, numero,
                                   codigo_postal, municipio, provincia, comprobada_en)
       values ($1, $2, 'Empresa de prueba', 'juridica', 'Mayor', '1', '48001', 'Bilbao',
               'Bizkaia', now())
       returning id::text`,
            // Un NIF por empresa: cada organización de prueba, el suyo.
            [
              local?.organizacion_id,
              `B${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}X`,
            ],
          );
    await q(`update estook.local set empresa_id = $1 where id = $2`, [empresa?.id, localId]);
    [local] = await q(
      `select empresa_id::text, organizacion_id::text from estook.local where id = $1`,
      [localId],
    );
  }
  const empresaId = local?.empresa_id ?? '';
  let [serie] = await q<{ id: string }>(
    `select id::text from facturacion.serie where local_id = $1 and tipo = 'ticket' limit 1`,
    [localId],
  );
  if (serie === undefined) {
    [serie] = await q<{ id: string }>(
      `insert into facturacion.serie (local_id, empresa_id, tipo, prefijo)
       values ($1, $2, 'ticket', 'T-PRUEBA') returning id::text`,
      [localId, empresaId],
    );
  }

  // Un cajón y su caja abierta.
  let [cajon] = await q<{ id: string }>(
    `select id::text from estook.cajon where local_id = $1 limit 1`,
    [localId],
  );
  if (cajon === undefined) {
    [cajon] = await q<{ id: string }>(
      `insert into estook.cajon (local_id, nombre) values ($1, 'Caja de prueba') returning id::text`,
      [localId],
    );
  }
  const [alguien] = await q<{ id: string }>(
    `select m.persona_id::text as id from estook.membresia m
      where m.organizacion_id = $1 order by m.desde limit 1`,
    [local?.organizacion_id],
  );
  let [turno] = await q<{ id: string }>(
    `select id::text from estook.turno_de_caja where cajon_id = $1 and cerrada_en is null limit 1`,
    [cajon?.id],
  );
  if (turno === undefined) {
    [turno] = await q<{ id: string }>(
      `insert into estook.turno_de_caja (id, local_id, cajon_id, fecha_operativa, abierta_en,
                                         abierta_por, fondo)
       values (gen_random_uuid(), $1, $2, $3::timestamptz::date, $3::timestamptz, $4, 0)
       returning id::text`,
      [localId, cajon?.id, en, alguien?.id],
    );
  }

  // El ticket, con lo que vale la mesa: sus platos sin quitar.
  const [mesa] = await q<{ total: number }>(
    `select coalesce(sum(precio_centimos * cantidad), 0)::int as total
       from estook.linea_de_cuenta where cuenta_id = $1 and quitada_en is null`,
    [cuentaId],
  );
  const total = mesa?.total ?? 0;
  if (total <= 0) return;
  const [documento] = await q<{ id: string }>(
    `insert into facturacion.documento (empresa_id, local_id, serie_id, entorno, modalidad, tipo,
                                        serie, numero, fecha_operacion, descripcion, lineas,
                                        desglose, base, cuota, total, empresa_copia, origen,
                                        preparado_en)
     values ($1, $2, $3, 'pruebas', 'verifactu', 'F2', 'T-PRUEBA-2026-',
             (select coalesce(max(numero), 0) + 1 from facturacion.documento where local_id = $2),
             $4::timestamptz::date, 'Mesa de prueba', '[]', jsonb_build_array(jsonb_build_object('tipo', 10, 'base', $5::int, 'cuota', 0)), $5::int, 0, $5::int, '{}', 'cobro',
             $4::timestamptz)
     returning id::text`,
    [empresaId, localId, serie?.id, en, total],
  );
  const cobroId = crypto.randomUUID();
  await q(
    `insert into estook.cobro (id, local_id, cuenta_id, turno_id, documento_id, importe,
                               cobrado_por, cobrado_en)
     values ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz)`,
    [cobroId, localId, cuentaId, turno?.id, documento?.id, total, alguien?.id, en],
  );
  await q(
    `insert into estook.cobro_de_linea (cobro_id, linea_id)
     select $1, id from estook.linea_de_cuenta where cuenta_id = $2 and quitada_en is null`,
    [cobroId, cuentaId],
  );
  await q(
    `insert into estook.pago (cobro_id, local_id, forma, importe) values ($1, $2, 'tarjeta', $3)`,
    [cobroId, localId, total],
  );
}
