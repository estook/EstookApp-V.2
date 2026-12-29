import { elMesAnterior, elMesDe, elMesSiguiente } from '@estook/dominio';
import {
  elModo,
  laCuenta,
  lasClavesCerradas,
  loCerrado,
  loQueArrastran,
  suMes,
  type Modo,
  type PorQueNoCuenta,
} from './comisiones.ts';
import { losClientes, type ClienteEnLista } from './consultas/clientes.ts';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema, hoyEnMadrid, sabeDeComisiones } from './pago.ts';

/**
 * El día 1 se cierra el mes anterior (0245). Lo hace el reloj, cada hora y casi siempre sin nada que hacer. Si
 * estuvo parado, cierra los que falten, uno a uno. Devuelve cuántos ha cerrado.
 */
export async function cerrarLosMesesDeComisiones(contexto: Contexto): Promise<number> {
  if (!(await sabeDeComisiones(contexto))) return 0;
  return enNombreDelSistema(contexto, async () => {
    const modo = elModo(contexto);
    const anterior = elMesAnterior(elMesDe(contexto.ahora));
    const antes = await loCerrado(contexto, modo);
    if (antes.ultimo !== null && antes.ultimo >= anterior) return 0;
    const [primera] = await contexto.sql<{ mes: string | null }[]>`
      select to_char(min(desde) at time zone 'Europe/Madrid', 'YYYY-MM') as mes
        from plataforma.comision_de_vendedor
    `;
    // Sin ninguna comisión pactada todavía no hay nada que cerrar.
    if (primera?.mes == null || primera.mes > anterior) return 0;

    const { clientes } = await losClientes(contexto);
    const cuenta = await laCuenta(contexto, modo, clientes);
    let cerrados = 0;
    // El primero que se cierra es el de la primera comisión: antes nadie ganaba nada.
    let mes = antes.ultimo === null ? primera.mes : elMesSiguiente(antes.ultimo);
    for (; mes <= anterior; mes = elMesSiguiente(mes)) {
      if (await cerrarUnMes(contexto, modo, mes, clientes, cuenta)) cerrados += 1;
    }
    return cerrados;
  });
}

async function cerrarUnMes(
  contexto: Contexto,
  modo: Modo,
  mes: string,
  clientes: readonly ClienteEnLista[],
  { apuntes, gananHasta }: Awaited<ReturnType<typeof laCuenta>>,
): Promise<boolean> {
  const dia = `${mes}-01`;
  const antes = await loCerrado(contexto, modo);
  const nuevo = await contexto.sql<{ mes: string }[]>`
    insert into plataforma.mes_de_comisiones (modo, mes) values (${modo}, ${dia}::date)
    on conflict do nothing
    returning mes::text
  `;
  if (nuevo.length === 0) return false;

  const nombreDe = new Map(clientes.map((c) => [c.organizacionId, c.nombre]));
  const ya = await lasClavesCerradas(contexto, modo);
  const suyos = apuntes.filter(
    (a) => a.vendedorId !== null && !ya.has(a.clave) && suMes(a, antes) === mes,
  );
  const deAntes = await contexto.sql<
    {
      vendedor_id: string;
      organizacion_id: string | null;
      importe: number;
      motivo: string | null;
    }[]
  >`
    select vendedor_id, organizacion_id, importe, motivo from plataforma.comision_ganada
     where modo = ${modo} and mes = ${`${elMesAnterior(mes)}-01`}::date
  `;
  const cuentanEsteMes = new Set(
    suyos.filter((a) => a.tipo === 'cuota').map((a) => a.organizacionId),
  );
  const seguian = new Set(
    deAntes.filter((l) => l.motivo === null || l.motivo === 'impago').map((l) => l.organizacion_id),
  );
  const fin = `${elMesSiguiente(mes)}-01`;
  const noCuentan = clientes.flatMap((c) => {
    const vendedorId = c.vendedor?.id;
    if (vendedorId === undefined || cuentanEsteMes.has(c.organizacionId)) return [];
    const hasta = gananHasta.get(vendedorId);
    if (hasta !== undefined && elMesDe(hasta) < mes) return [];
    // Solo quien ya pagaba: en los días gratis todavía no hay nada que cobrar.
    const pagaba = apuntes.some(
      (a) => a.organizacionId === c.organizacionId && hoyEnMadrid(a.cuando) < fin,
    );
    if (!pagaba) return [];
    const motivo = porQueNoCuenta(c);
    // Quien se dio de baja sale el primer mes que falta, y después ya no.
    return motivo === 'baja' && !seguian.has(c.organizacionId) ? [] : [{ c, vendedorId, motivo }];
  });

  const filas = [
    ...suyos.map((a) => ({
      vendedor_id: a.vendedorId,
      organizacion_id: a.organizacionId,
      cliente: nombreDe.get(a.organizacionId) ?? null,
      tipo: a.tipo,
      clave: a.clave,
      cuando: a.cuando.toISOString(),
      plan: a.plan,
      mes_del_cliente: a.mesDelCliente,
      pagado: a.pagado,
      parte: a.parte,
      importe: a.importe,
      motivo: null,
    })),
    ...noCuentan.map(({ c, vendedorId, motivo }) => ({
      vendedor_id: vendedorId,
      organizacion_id: c.organizacionId,
      cliente: c.nombre,
      tipo: 'no_cuenta',
      clave: `no_cuenta:${c.organizacionId}:${mes}`,
      cuando: contexto.ahora.toISOString(),
      plan: c.plan,
      mes_del_cliente: null,
      pagado: 0,
      parte: 0,
      importe: 0,
      motivo,
    })),
    ...loQueArrastran(deAntes.map((l) => ({ vendedorId: l.vendedor_id, importe: l.importe }))).map(
      (x) => ({
        vendedor_id: x.vendedorId,
        organizacion_id: null,
        cliente: null,
        tipo: 'arrastre',
        clave: `arrastre:${x.vendedorId}:${mes}`,
        cuando: contexto.ahora.toISOString(),
        plan: null,
        mes_del_cliente: null,
        pagado: 0,
        parte: 0,
        importe: x.importe,
        motivo: null,
      }),
    ),
  ];
  if (filas.length > 0) {
    await contexto.sql`
      insert into plataforma.comision_ganada (
        modo, mes, vendedor_id, organizacion_id, cliente, tipo, clave, cuando, plan, mes_del_cliente,
        pagado, parte, importe, motivo
      )
      select ${modo}, ${dia}::date, f.vendedor_id, f.organizacion_id, f.cliente, f.tipo, f.clave, f.cuando,
             f.plan, f.mes_del_cliente, f.pagado, f.parte, f.importe, f.motivo
        from jsonb_to_recordset(${JSON.stringify(filas)}::text::jsonb) as f(
          vendedor_id uuid, organizacion_id uuid, cliente text, tipo text, clave text, cuando timestamptz,
          plan text, mes_del_cliente integer, pagado integer, parte numeric, importe integer, motivo text
        )
    `;
  }
  return true;
}

function porQueNoCuenta(c: ClienteEnLista): PorQueNoCuenta {
  // Stripe dice «cancelada» y aquí queda en solo lectura; un impago largo también se lee así, pero sigue
  // siendo un impago.
  if (c.enPausa) return 'sin_cobro';
  if (c.como === 'sin_pagar' || c.estado === 'solo_lectura') return 'baja';
  return c.como === 'impago' || c.como === 'solo_lectura' ? 'impago' : 'sin_cobro';
}
