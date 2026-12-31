import { z } from 'zod';
import { tocarElServicio } from '../al-segundo.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import {
  apuntarEnLaMesa,
  bloquearLasCuentas,
  elLocalDelServicio,
  lasCuentas,
  losPases,
  losPlatos,
  rehacerElFueraDelPase,
  type FilaDeLinea,
} from '../sala.ts';
import { siLaCocinaAcaboUnPedidoDeGlovo } from '../glovo.ts';
import { siEstaListoUnPedidoOnline } from '../pedidos-online.ts';
import { siLaCocinaAcaboUnPedidoDeUber } from '../uber-eats.ts';
import { vistoElPedidoCancelado } from '../el-almacen-de-las-plataformas.ts';

/**
 * Lo que hace la cocina (M20A · 1, decisión 0106; Roles 1.12, `accion.cocinar`).
 *
 *   tachar      el plato sale: queda tachado con su hora, y la sala lo ve
 *   destachar   tachado sin querer: vuelve a estar pendiente
 *   todo_fuera  la mesa entera sale de un toque
 *   recuperar   una mesa que se fue a «Fuera» por error vuelve a «En marcha»
 *
 * **La cocina nunca marcha**: no ve cuándo una mesa va acabando el primero. Cuando
 * tacha el último plato de un pase, el pase queda fuera y la sala recibe al segundo que
 * ya puede marchar el siguiente. Tachar no pide PIN (Anexo 3.4).
 *
 * **Lo de la barra se tacha igual** (T4 · 2, 0117): sin pases, sale en cuanto llega.
 */

/** Dónde se prepara lo que se tacha: la pantalla de cocina solo lo suyo, y la de barra igual. */
export type DondeSeTacha = 'cocina' | 'barra';

const id = z.guid();

/** Un plato que está en cocina (o en la barra), de este local. */
async function elPlatoEnCocina(
  contexto: Contexto,
  localId: string,
  lineaId: string,
  donde: readonly DondeSeTacha[],
): Promise<FilaDeLinea> {
  const filas = await contexto.sql<{ cuenta_id: string }[]>`
    select cuenta_id::text as cuenta_id from estook.linea_de_cuenta
     where id = ${lineaId}::uuid and local_id = ${localId}::uuid
  `;
  const cuentaId = filas[0]?.cuenta_id;
  // Dos que tachan a la vez los dos últimos de un pase: el segundo ve el del primero (0216).
  if (cuentaId !== undefined) await bloquearLasCuentas(contexto, localId, [cuentaId]);
  const linea =
    cuentaId === undefined
      ? undefined
      : (await losPlatos(contexto, [cuentaId])).find((l) => l.id === lineaId);
  if (
    linea === undefined ||
    linea.destino === 'ninguno' ||
    !donde.includes(linea.destino) ||
    linea.mandada_en === null
  ) {
    throw new FalloDeAplicacion('no_existe', {
      porque:
        donde.length === 1 && donde[0] === 'barra'
          ? 'Eso no está en la barra de este local.'
          : 'Ese plato no está en la cocina de este local.',
    });
  }
  if (linea.quitada_en !== null) {
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese plato se anuló: no hay que sacarlo.' });
  }
  return linea;
}

/**
 * **Tachar un plato de un local**: lo de `tachar`, y también de las pantallas de cocina y de
 * barra, que no tienen sesión (0116) y dicen ellas su organización y lo que preparan. Quien lo
 * tachó, si es una persona.
 */
export async function tacharEnElLocal(
  contexto: Contexto,
  localId: string,
  lineaId: string,
  organizacionId?: string,
  donde: readonly DondeSeTacha[] = ['cocina', 'barra'],
): Promise<{ lineaId: string; paseFuera: boolean }> {
  const linea = await elPlatoEnCocina(contexto, localId, lineaId, donde);
  if (linea.salio_en !== null) {
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese plato ya está tachado.' });
  }
  // La barra no tiene pases: lo que llega, sale (0117).
  const conPase = linea.destino === 'cocina';
  const pase = conPase
    ? (await losPases(contexto, [linea.cuenta_id])).find((p) => p.numero === linea.pase)
    : undefined;
  if (conPase && (pase?.marchado_en === null || pase === undefined)) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque: 'Ese pase aún no está marchado: lo marcha la sala cuando la mesa va acabando.',
    });
  }
  await contexto.sql`
      update estook.linea_de_cuenta
         set salio_en = ${contexto.ahora.toISOString()}::timestamptz, salio_por = ${contexto.personaId}::uuid
       where id = ${linea.id}::uuid
    `;
  let paseFuera = false;
  if (conPase) {
    await rehacerElFueraDelPase(contexto, linea.cuenta_id, linea.pase as number);
    paseFuera = (await losPases(contexto, [linea.cuenta_id])).some(
      (p) => p.numero === linea.pase && p.fuera_en !== null,
    );
  }
  await apuntarEnLaMesa(
    contexto,
    'tachar',
    linea.cuenta_id,
    localId,
    { plato: linea.nombre, ...(paseFuera ? { pase_fuera: linea.pase } : {}) },
    organizacionId,
  );
  // Un pedido de Uber Eats o de Glovo con la cocina acabada está listo (0183): se le dice nada más
  // guardar, sin que la cocina espere a la plataforma (`por-decir-a-las-plataformas.ts`).
  // Uno solo de bebidas lo acaba la barra (0217).
  await siLaCocinaAcaboUnPedidoDeUber(contexto, linea.cuenta_id);
  await siLaCocinaAcaboUnPedidoDeGlovo(contexto, linea.cuenta_id);
  await siEstaListoUnPedidoOnline(contexto, linea.cuenta_id);
  await tocarElServicio(contexto, localId);
  return { lineaId: linea.id, paseFuera };
}

export const tachar = comando<{ linea_id: string }, { lineaId: string; paseFuera: boolean }>({
  nombre: 'tachar',
  deEstookTpv: true,
  entrada: z.object({ linea_id: id }).strict(),
  exige: 'accion.cocinar',
  enElTpv: 'tambien',

  async ejecutar(contexto, entrada) {
    return tacharEnElLocal(contexto, elLocalDelServicio(contexto), entrada.linea_id);
  },
});

/** **Destachar**: otro toque y vuelve, sin PIN ni margen (Richi, 25-oct). También las pantallas. */
export async function destacharEnElLocal(
  contexto: Contexto,
  localId: string,
  lineaId: string,
  organizacionId?: string,
  donde: readonly DondeSeTacha[] = ['cocina', 'barra'],
): Promise<{ lineaId: string }> {
  const linea = await elPlatoEnCocina(contexto, localId, lineaId, donde);
  if (linea.salio_en === null) {
    throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese plato no está tachado.' });
  }
  await contexto.sql`
      update estook.linea_de_cuenta
         set salio_en = null, salio_por = null, servida_en_sala = false
       where id = ${linea.id}::uuid
    `;
  if (linea.pase !== null) await rehacerElFueraDelPase(contexto, linea.cuenta_id, linea.pase);
  await apuntarEnLaMesa(
    contexto,
    'destachar',
    linea.cuenta_id,
    localId,
    { plato: linea.nombre },
    organizacionId,
  );
  await tocarElServicio(contexto, localId);
  return { lineaId: linea.id };
}

export const destachar = comando<{ linea_id: string }, { lineaId: string }>({
  nombre: 'destachar',
  deEstookTpv: true,
  entrada: z.object({ linea_id: id }).strict(),
  exige: 'accion.cocinar',
  enElTpv: 'tambien',

  async ejecutar(contexto, entrada) {
    return destacharEnElLocal(contexto, elLocalDelServicio(contexto), entrada.linea_id);
  },
});

async function laCuentaDeCocina(contexto: Contexto, localId: string, cuentaId: string) {
  await bloquearLasCuentas(contexto, localId, [cuentaId]);
  const [cuenta] = await lasCuentas(contexto, localId, [cuentaId]);
  if (cuenta === undefined || cuenta.anulada_en !== null) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Esa mesa no está en la cocina de este local.',
    });
  }
  return cuenta;
}

export const todoFuera = comando<{ cuenta_id: string }, { tachados: number }>({
  nombre: 'todo_fuera',
  deEstookTpv: true,
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.cocinar',
  enElTpv: 'tambien',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaDeCocina(contexto, localId, entrada.cuenta_id);
    const ahora = contexto.ahora.toISOString();
    // Sale lo marchado: lo que espera a la sala no se toca.
    const tachados = await contexto.sql<{ id: string }[]>`
      update estook.linea_de_cuenta l
         set salio_en = ${ahora}::timestamptz, salio_por = ${contexto.personaId}::uuid
        from estook.pase p
       where l.cuenta_id = ${cuenta.id}::uuid and p.cuenta_id = l.cuenta_id and p.numero = l.pase
         and p.marchado_en is not null
         and l.destino = 'cocina' and l.mandada_en is not null
         and l.salio_en is null and l.quitada_en is null
      returning l.id::text as id
    `;
    await contexto.sql`
      update estook.pase set fuera_en = ${ahora}::timestamptz
       where cuenta_id = ${cuenta.id}::uuid and marchado_en is not null and fuera_en is null
    `;
    await apuntarEnLaMesa(contexto, 'todo_fuera', cuenta.id, localId, {
      tachados: tachados.length,
    });
    await siLaCocinaAcaboUnPedidoDeUber(contexto, cuenta.id);
    await siLaCocinaAcaboUnPedidoDeGlovo(contexto, cuenta.id);
    await siEstaListoUnPedidoOnline(contexto, cuenta.id);
    await tocarElServicio(contexto, localId);
    return { tachados: tachados.length };
  },
});

/**
 * **«OK, visto»** (0193; Richi, 17-dic): el pedido que canceló la plataforma se queda en rojo en su
 * sitio hasta que la cocina lo ve; con un toque pasa a Acabados como «Cancelado». La cocina no decide
 * nada más: qué se llegó a hacer lo dice la caja.
 */
export const vistoElCancelado = comando<{ cuenta_id: string }, { visto: boolean }>({
  nombre: 'visto_el_pedido_cancelado',
  deEstookTpv: true,
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.cocinar',
  enElTpv: 'tambien',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const visto = await vistoElPedidoCancelado(contexto, localId, entrada.cuenta_id);
    if (visto) await tocarElServicio(contexto, localId);
    return { visto };
  },
});

export const recuperar = comando<{ cuenta_id: string }, { destachados: number }>({
  nombre: 'recuperar',
  deEstookTpv: true,
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.cocinar',
  enElTpv: 'tambien',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaDeCocina(contexto, localId, entrada.cuenta_id);
    const pases = (await losPases(contexto, [cuenta.id])).filter((p) => p.fuera_en !== null);
    const ultimo = pases.sort((a, b) => (b.fuera_en ?? '').localeCompare(a.fuera_en ?? ''))[0];
    if (ultimo === undefined) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Esa mesa no está en «Fuera».' });
    }
    // Vuelve lo último que se tachó de ese pase: es lo que se dio por salido sin querer.
    const destachados = await contexto.sql<{ id: string }[]>`
      update estook.linea_de_cuenta
         set salio_en = null, salio_por = null, servida_en_sala = false
       where cuenta_id = ${cuenta.id}::uuid and pase = ${ultimo.numero} and quitada_en is null
         and salio_en = (
           select max(salio_en) from estook.linea_de_cuenta
            where cuenta_id = ${cuenta.id}::uuid and pase = ${ultimo.numero} and quitada_en is null
         )
      returning id::text as id
    `;
    await contexto.sql`
      update estook.pase set fuera_en = null
       where cuenta_id = ${cuenta.id}::uuid and numero = ${ultimo.numero}
    `;
    await apuntarEnLaMesa(contexto, 'recuperar', cuenta.id, localId, {
      pase: ultimo.numero,
      destachados: destachados.length,
    });
    await tocarElServicio(contexto, localId);
    return { destachados: destachados.length };
  },
});
