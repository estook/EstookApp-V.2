import { elMesAnterior, elMesDe, elMesSiguiente, type LaCuentaDeUnMes } from '@estook/dominio';
import { elModo, laCuenta, type Modo } from './comisiones.ts';
import { losClientes } from './consultas/clientes.ts';
import type { Contexto } from './contrato.ts';
import { enNombreDelSistema, sabeDeComisiones } from './pago.ts';
import { contarUnMes, loGuardado, sabeDeRentabilidad } from './rentabilidad.ts';

/**
 * El día 1 se guarda lo que ha dejado el mes anterior (0251): su total, aparte de los clientes, y lo de cada
 * uno. Lo hace el reloj, después de cerrar las comisiones, y casi siempre sin nada que hacer. Los gastos fijos
 * no los cierra él: los confirma un administrador. Devuelve cuántos meses ha guardado.
 */
export async function cerrarLosMesesDeLaRentabilidad(contexto: Contexto): Promise<number> {
  if (!(await sabeDeRentabilidad(contexto)) || !(await sabeDeComisiones(contexto))) return 0;
  return enNombreDelSistema(contexto, async () => {
    const modo = elModo(contexto);
    const anterior = elMesAnterior(elMesDe(contexto.ahora));
    const antes = await loGuardado(contexto, modo);
    if (antes === null || antes.empieza > anterior) return 0;
    if (antes.ultimoCerrado !== null && antes.ultimoCerrado >= anterior) return 0;

    const { clientes } = await losClientes(contexto);
    const { conLoQueSeCuenta } = await laCuenta(contexto, modo, clientes);
    let cerrados = 0;
    let mes = antes.ultimoCerrado === null ? antes.empieza : elMesSiguiente(antes.ultimoCerrado);
    for (; mes <= anterior; mes = elMesSiguiente(mes)) {
      const guardado = await loGuardado(contexto, modo);
      if (guardado === null) break;
      const cuenta = await contarUnMes(contexto, mes, clientes, conLoQueSeCuenta, guardado, {
        conDescuentos: true,
      });
      if (await guardarUnMes(contexto, modo, mes, cuenta)) cerrados += 1;
    }
    return cerrados;
  });
}

async function guardarUnMes(
  contexto: Contexto,
  modo: Modo,
  mes: string,
  c: LaCuentaDeUnMes,
): Promise<boolean> {
  const dia = `${mes}-01`;
  const nuevo = await contexto.sql<{ mes: string }[]>`
    insert into plataforma.mes_de_la_rentabilidad (
      modo, mes, pagan, a_precio_normal, descuentos, sin_cobrar, devuelto, pagado, comisiones, ia, stripe,
      verifacti, servidor, locales
    )
    values (${modo}, ${dia}::date, ${c.pagan}, ${c.aPrecioNormal}, ${c.descuentos}, ${c.sinCobrar},
            ${c.devuelto}, ${c.pagado}, ${c.comisiones}, ${c.ia}, ${c.stripe}, ${c.verifacti}, ${c.servidor},
            ${c.locales})
    on conflict do nothing
    returning mes::text
  `;
  if (nuevo.length === 0) return false;
  if (c.porCliente.length > 0) {
    const filas = c.porCliente.map((x) => ({
      organizacion_id: x.organizacionId,
      vendedor_id: x.vendedorId,
      pagado: x.pagado,
      comision: x.comision,
      ia: x.ia,
      stripe: x.stripe,
      verifacti: x.verifacti,
      servidor: x.servidor,
      locales: x.locales,
      claves: x.claves,
    }));
    await contexto.sql`
      insert into plataforma.cliente_en_el_mes (
        modo, mes, organizacion_id, vendedor_id, pagado, comision, ia, stripe, verifacti, servidor, locales, claves
      )
      select ${modo}, ${dia}::date, f.organizacion_id, f.vendedor_id, f.pagado, f.comision, f.ia, f.stripe,
             f.verifacti, f.servidor, f.locales,
             array(select jsonb_array_elements_text(f.claves))
        from jsonb_to_recordset(${JSON.stringify(filas)}::text::jsonb) as f(
          organizacion_id uuid, vendedor_id uuid, pagado integer, comision integer, ia integer, stripe integer,
          verifacti integer, servidor integer, locales integer, claves jsonb
        )
    `;
  }
  return true;
}
