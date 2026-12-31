import { z } from 'zod';
import {
  FORMAS_EN_LA_PUERTA,
  MOTIVOS_DE_NO_ENTREGAR,
  NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR,
  elMovimientoDelReparto,
  type FormaEnLaPuerta,
  type MotivoDeNoEntregar,
} from '@estook/dominio';
import { huellaDeToken, tokenNuevo } from '../../dominio/secretos.ts';
import { tocarElServicio } from '../al-segundo.ts';
import {
  abrirElCajonDeEsteAparato,
  elCajonOFallo,
  laCajaAbiertaDe,
  lasFormasDelLocal,
  losAjustesDeLaCaja,
} from '../caja.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';
import { esLaLineaDeUnSuplemento } from '../el-envio.ts';
import { hayReparto, laGenteDelReparto, type LoQueLlevaUnaPersona } from '../el-reparto.ts';
import { comoLista } from '../listas.ts';
import { enNombreDelSistema } from '../pago.ts';
import {
  apuntarEnLaMesa,
  bloquearLasCuentas,
  elLocalDelServicio,
  laCuentaAbierta,
  losPlatos,
} from '../sala.ts';
import { soloEnLaCaja } from './aparatos.ts';
import {
  hacerElCobro,
  hacerElTicketDeLaBolsa,
  laCajaDelCobro,
  laHoraSinInternet,
  losPendientesDeLaCuenta,
} from './caja.ts';
import { devolverElDocumento } from './corregir-documentos.ts';
import { darPorListo, entregarElPedido } from './para-llevar.ts';
import { anularLaCuenta, loQueEstabaHecho } from './sala.ts';
import { elTicketDeLaBolsa } from '../el-reparto.ts';

/**
 * **Quién lo lleva y su dinero** (el reparto del local, entrega 2; decisiones 0253 y 0255). A domicilio se
 * paga en la puerta: alguien coge el pedido, su ticket sale para la bolsa, cobra, y la caja lo recibe todo
 * junto al volver.
 *
 *   empezar_el_reparto       «Lo llevo yo»: el comandero pasa a ser el móvil del reparto, con su llave. En
 *                            el que solo reparte (0256), esa llave se la da su PIN (`entrar_con_pin`)
 *   salir_a_repartir         Quién se lleva qué pedidos, y con cuánto cambio sale. Hace el ticket de cada uno
 *   apuntar_el_cambio        «Coger más cambio» y «Corregir el cambio»
 *   dar_el_cambio            La caja abre el cajón y se lo da
 *   entregar_en_la_puerta    «Cobrado y entregado», con cómo ha pagado
 *   deshacer_la_entrega      «No está entregado»: la caja, mientras el efectivo no haya llegado
 *   no_se_entrego            «Lo llevo de vuelta», con por qué
 *   volver_a_enviarlo        La caja lo vuelve a sacar, con el mismo ticket
 *   anular_lo_no_entregado   La caja lo anula: su ticket se corrige y lo hecho va a merma
 *   recibir_el_reparto       La caja cuenta lo que trae: entra en el cajón y quedan cobrados sus pedidos
 *   acabar_el_reparto        Vuelve a ser comandero, sin nada encima
 *
 * **La cuenta de la caja no se toca** (`loQueDeberiaHaber`): el cambio es un movimiento de los de siempre, y
 * el efectivo de la puerta es el que un camarero deja pendiente a su nombre (0145). Por eso el cierre, el Z y
 * la gestoría cuadran sin cambiarlos.
 *
 * **Lo de la caja no se abre al móvil de reparto**: dar el cambio, corregirlo, recibir el dinero, deshacer
 * una entrega, volver a enviar y anular son de quien está en el local.
 *
 * Todo se escribe **como el sistema**, y con lo que lleva cada uno mirado antes: la caja apunta lo de otra
 * persona, y quien reparte no tiene por qué poder abrir el cajón.
 */

const id = z.guid();
const unImporte = z.number().int().min(0).max(10_000_000);

function porqueNo(porque: string): FalloDeAplicacion {
  return new FalloDeAplicacion('faltan_datos', { porque });
}

function quienEs(contexto: Contexto): string {
  if (contexto.personaId === null) throw new FalloDeAplicacion('sin_sesion');
  return contexto.personaId;
}

/** Quien va con la llave del reparto solo toca lo suyo. */
function soloLoSuyo(contexto: Contexto, personaId: string): void {
  if (contexto.sesion?.aparato?.soloReparto === true && personaId !== contexto.personaId) {
    throw new FalloDeAplicacion('sin_permiso', { porque: 'Este pedido no lo llevas tú.' });
  }
}

async function siSeApunta(contexto: Contexto, localId: string): Promise<void> {
  if ((await losMinutosDeLlevar(contexto, localId)).apuntarElReparto) return;
  throw porqueNo(
    'Tu local no apunta quién lleva cada pedido. Se enciende en la caja, en Ajustes › Reparto.',
  );
}

// ═══ Lo llevo yo ════════════════════════════════════════════════════════════════

/**
 * **«Lo llevo yo»**: el comandero pasa a ser el móvil del reparto. Le da **una llave que solo sirve para sus
 * entregas**: aguanta que el mapa cierre el navegador, no pide el PIN en la calle, y muere al entregar el
 * dinero, a las 16 horas o al desvincular el aparato. Lo demás del comandero sigue pidiendo su PIN.
 */
export const empezarElReparto = comando<Record<string, never>, { readonly turno: string }>({
  nombre: 'empezar_el_reparto',
  entrada: z.object({}).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['comandero'],
  // Devuelve la llave: no se recuerda.
  conSecreto: true,

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const personaId = quienEs(contexto);
    const terminalId = contexto.sesion?.aparato?.terminalId ?? null;
    if (terminalId === null) throw new FalloDeAplicacion('sin_sesion');
    await siSeApunta(contexto, localId);
    const turno = tokenNuevo();
    const huella = await huellaDeToken(turno);
    await enNombreDelSistema(contexto, async () => {
      await contexto.sql`
        update estook.turno_del_operador set hasta = now(), por_que_acabo = 'reparto'
         where terminal_id = ${terminalId}::uuid and solo_reparto and hasta is null
      `;
      await contexto.sql`
        insert into estook.turno_del_operador (terminal_id, persona_id, local_id, huella, solo_reparto)
        values (${terminalId}::uuid, ${personaId}::uuid, ${localId}::uuid, ${huella}, true)
      `;
    });
    return { turno };
  },
});

/** Cierra las llaves del reparto de una persona: ya no lleva nada. */
async function cerrarSusLlaves(
  contexto: Contexto,
  localId: string,
  personaId: string,
): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.turno_del_operador set hasta = now(), por_que_acabo = 'reparto'
       where local_id = ${localId}::uuid and persona_id = ${personaId}::uuid
         and solo_reparto and hasta is null
    `,
  );
}

/** **Vuelve a ser comandero.** Con pedidos o dinero encima no se acaba nada: la llave sigue valiendo. */
export const acabarElReparto = comando<Record<string, never>, { readonly acabado: boolean }>({
  nombre: 'acabar_el_reparto',
  entrada: z.object({}).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enElReparto: true,
  sinRecordar: true,

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const personaId = quienEs(contexto);
    if (!(await hayReparto(contexto))) return { acabado: true };
    if ((await laGenteDelReparto(contexto, localId, { personaId })).length > 0) {
      return { acabado: false };
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.salida_de_reparto
           set acabo_en = ${contexto.ahora.toISOString()}::timestamptz, acabo_por = ${personaId}::uuid
         where local_id = ${localId}::uuid and persona_id = ${personaId}::uuid and acabo_en is null
      `,
    );
    await cerrarSusLlaves(contexto, localId, personaId);
    return { acabado: true };
  },
});

// ═══ Salir ══════════════════════════════════════════════════════════════════════

const entradaSalir = z
  .object({
    cuentas: z.array(id).min(1).max(30),
    /** Quién lo lleva, si lo da la caja. Sin ella, quien está en el aparato. */
    persona_id: id.optional(),
    /** Con cuánto cambio sale, en céntimos: lo que diga él. */
    cambio: unImporte.optional(),
    /** «Que lo lleve otro»: se le quita a quien lo llevaba. */
    aunque_lo_lleve_otro: z.boolean().optional(),
  })
  .strict();
export type EntradaSalirARepartir = z.infer<typeof entradaSalir>;

export interface HaSalido {
  readonly salen: number;
  /** Los que ya se había llevado otro: gana el primero. */
  readonly yaLosLleva: readonly { readonly cuentaId: string; readonly quien: string }[];
  readonly nombre: string;
  /** Si en este aparato se ha abierto el cajón para darle el cambio. */
  readonly cajonAbierto: boolean;
}

/** La fila en marcha de un pedido: en la calle o entregado. */
interface EnMarcha {
  readonly id: string;
  readonly salida_id: string;
  readonly cuenta_id: string;
  readonly persona_id: string;
  readonly quien: string;
  readonly importe: number;
  readonly entregado_en: string | null;
  readonly pendiente_id: string | null;
  readonly cobro_id: string | null;
}

async function losEnMarcha(
  contexto: Contexto,
  localId: string,
  cuentas: readonly string[],
): Promise<readonly EnMarcha[]> {
  return contexto.sql<EnMarcha[]>`
    select r.id::text as id, r.salida_id::text as salida_id, r.cuenta_id::text as cuenta_id,
           r.persona_id::text as persona_id, split_part(btrim(p.nombre), ' ', 1) as quien, r.importe,
           r.entregado_en::text as entregado_en, r.pendiente_id::text as pendiente_id,
           r.cobro_id::text as cobro_id
      from estook.pedido_en_reparto r
      join estook.persona p on p.id = r.persona_id
     where r.local_id = ${localId}::uuid and r.cuenta_id = any (${comoLista(cuentas)}::text::uuid[])
       and r.dejado_en is null and r.no_entregado_en is null
  `;
}

/** El nombre de pila de quien lo va a llevar, si puede cobrar en este local. */
async function quienLoLleva(
  contexto: Contexto,
  localId: string,
  personaId: string,
): Promise<string> {
  const filas = await contexto.sql<{ nombre: string }[]>`
    select p.nombre from estook.persona p
     where p.id = ${personaId}::uuid and p.activa
       and estook.nivel_de_permiso(p.id, ${localId}::uuid, 'accion.cobrar') = 'ver_y_editar'
  `;
  const nombre = filas[0]?.nombre;
  if (nombre === undefined) {
    throw porqueNo('Esa persona no puede cobrar en este local: tiene que llevarlo otra.');
  }
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

/** Su salida abierta, o una nueva. Dos toques a la vez, de uno en uno. */
async function suSalida(contexto: Contexto, localId: string, personaId: string): Promise<string> {
  return enNombreDelSistema(contexto, async () => {
    await contexto.sql`
      select pg_advisory_xact_lock(hashtextextended(${`reparto:${localId}:${personaId}`}, 0))
    `;
    const abierta = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.salida_de_reparto
       where local_id = ${localId}::uuid and persona_id = ${personaId}::uuid and acabo_en is null
    `;
    if (abierta[0] !== undefined) return abierta[0].id;
    const nueva = await contexto.sql<{ id: string }[]>`
      insert into estook.salida_de_reparto (local_id, persona_id, empezo_en)
      values (${localId}::uuid, ${personaId}::uuid, ${contexto.ahora.toISOString()}::timestamptz)
      returning id::text as id
    `;
    if (nueva[0] === undefined) throw new Error('La salida no se abrió.');
    return nueva[0].id;
  });
}

/** Mueve la caja, con su para qué: «Cambio · Iker». Devuelve el movimiento. */
async function moverLaCaja(
  contexto: Contexto,
  localId: string,
  turnoId: string,
  que: { readonly tipo: 'sacar' | 'meter'; readonly importe: number; readonly motivo: string },
): Promise<string> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      insert into estook.movimiento_de_caja
        (id, turno_id, local_id, tipo, importe, motivo, hecho_por, hecho_desde, en)
      values (gen_random_uuid(), ${turnoId}::uuid, ${localId}::uuid, ${que.tipo}, ${que.importe},
              ${que.motivo}, ${quienEs(contexto)}::uuid,
              ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
              ${contexto.ahora.toISOString()}::timestamptz)
      returning id::text as id
    `,
  );
  if (filas[0] === undefined) throw new Error('El movimiento de la caja no se apuntó.');
  return filas[0].id;
}

/** El cambio que coge (o que se corrige de menos), con su movimiento de caja. */
async function apuntarCambio(
  contexto: Contexto,
  localId: string,
  que: {
    readonly salidaId: string;
    readonly nombre: string;
    readonly importe: number;
    /** Se lo da la caja en este momento: no hay que decirle «Dale 20,00 €». */
    readonly dado: boolean;
  },
): Promise<void> {
  if (que.importe === 0) return;
  let caja: { readonly id: string };
  try {
    caja = await laCajaDelCobro(contexto, localId);
  } catch (fallo) {
    if (fallo instanceof FalloDeAplicacion) {
      throw porqueNo('La caja está cerrada, y el cambio sale de ella. Ábrela, o sal sin cambio.');
    }
    throw fallo;
  }
  const movimiento = await moverLaCaja(contexto, localId, caja.id, {
    tipo: que.importe > 0 ? 'sacar' : 'meter',
    importe: Math.abs(que.importe),
    motivo: elMovimientoDelReparto('Cambio', que.nombre),
  });
  const ahora = contexto.ahora.toISOString();
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      insert into estook.cambio_del_reparto
        (salida_id, local_id, importe, movimiento_id, hecho_por, en, dado_en)
      values (${que.salidaId}::uuid, ${localId}::uuid, ${que.importe}, ${movimiento}::uuid,
              ${quienEs(contexto)}::uuid, ${ahora}::timestamptz,
              case when ${que.dado}::boolean then ${ahora}::timestamptz end)
    `,
  );
}

/**
 * **Alguien coge los pedidos y sale** (0253, paso 3). A cada uno le sale su ticket, con la calle y lo que hay
 * que cobrar, para la bolsa: no está cobrado. **Dos que cogen el mismo a la vez, gana el primero**, y sale un
 * solo ticket: al otro se le dice quién lo lleva, y se va con los demás.
 */
export const salirARepartir = comando<EntradaSalirARepartir, HaSalido>({
  nombre: 'salir_a_repartir',
  entrada: entradaSalir,
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero', 'reparto'],
  enElReparto: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const yo = quienEs(contexto);
    const personaId = entrada.persona_id ?? yo;
    soloLoSuyo(contexto, personaId);
    await siSeApunta(contexto, localId);
    const nombre = await quienLoLleva(contexto, localId, personaId);
    const cuentas = [...new Set(entrada.cuentas.map((c) => c.toLowerCase()))].sort();
    // Todas bloqueadas de una vez, y en orden: dos que cogen dos pedidos no se esperan el uno al otro.
    await bloquearLasCuentas(contexto, localId, cuentas);
    const enMarcha = new Map(
      (await losEnMarcha(contexto, localId, cuentas)).map((r) => [r.cuenta_id, r]),
    );
    const salidaId = await suSalida(contexto, localId, personaId);
    const ahora = contexto.ahora.toISOString();
    const yaLosLleva: { cuentaId: string; quien: string }[] = [];
    let salen = 0;

    for (const cuentaId of cuentas) {
      const quien = enMarcha.get(cuentaId);
      if (quien !== undefined && quien.entregado_en === null) {
        if (quien.persona_id === personaId) {
          salen += 1;
          continue;
        }
        if (entrada.aunque_lo_lleve_otro !== true) {
          yaLosLleva.push({ cuentaId, quien: quien.quien });
          continue;
        }
      } else if (quien !== undefined) {
        yaLosLleva.push({ cuentaId, quien: quien.quien });
        continue;
      }
      const cuenta = await laCuentaAbierta(contexto, localId, cuentaId);
      const [entrega] = await contexto.sql<{ como: string }[]>`
        select como from estook.entrega_de_la_cuenta where cuenta_id = ${cuentaId}::uuid
      `;
      if (cuenta.tipo !== 'para_llevar' || entrega?.como !== 'domicilio') {
        throw porqueNo('Solo se lleva a casa lo que va a domicilio.');
      }
      const vivos = (await losPlatos(contexto, [cuentaId])).filter((l) => l.quitada_en === null);
      if (vivos.some((l) => l.mandada_en === null && !esLaLineaDeUnSuplemento(l))) {
        throw porqueNo('Hay algo sin mandar a la cocina en ese pedido: mándalo antes de salir.');
      }
      const ticket = await hacerElTicketDeLaBolsa(contexto, localId, cuentaId);
      await darPorListo(contexto, localId, cuentaId);
      await enNombreDelSistema(contexto, async () => {
        if (quien !== undefined) {
          await contexto.sql`
            update estook.pedido_en_reparto set dejado_en = ${ahora}::timestamptz
             where id = ${quien.id}::uuid
          `;
        }
        // Si volvió sin entregar, esta es la vuelta a enviarlo: con el mismo ticket.
        await contexto.sql`
          update estook.pedido_en_reparto set resuelto_en = ${ahora}::timestamptz
           where cuenta_id = ${cuentaId}::uuid and no_entregado_en is not null and resuelto_en is null
        `;
        await contexto.sql`
          insert into estook.pedido_en_reparto
            (salida_id, local_id, cuenta_id, persona_id, importe, salio_en, salio_por)
          values (${salidaId}::uuid, ${localId}::uuid, ${cuentaId}::uuid, ${personaId}::uuid,
                  ${ticket.importe}, ${ahora}::timestamptz, ${yo}::uuid)
        `;
      });
      await apuntarEnLaMesa(contexto, 'salir_a_repartir', cuentaId, localId, {
        lo_lleva: nombre,
        ...(ticket.nuevo ? { ticket: 'hecho' } : {}),
      });
      salen += 1;
    }

    if (salen === 0) {
      const quien = yaLosLleva[0]?.quien ?? '';
      throw new FalloDeAplicacion('ya_hecho', {
        porque:
          yaLosLleva.length === 1
            ? `Ese pedido lo lleva ${quien}.`
            : 'Esos pedidos ya los llevan otros.',
      });
    }
    const enLaCaja = contexto.sesion?.aparato?.funcion === 'caja';
    const cambio = entrada.cambio ?? 0;
    await apuntarCambio(contexto, localId, { salidaId, nombre, importe: cambio, dado: enLaCaja });
    const cajonAbierto =
      enLaCaja && cambio > 0 ? await abrirElCajonDeEsteAparato(contexto, localId) : false;
    await tocarElServicio(contexto, localId);
    return { salen, yaLosLleva, nombre, cajonAbierto };
  },
});

// ═══ El cambio ══════════════════════════════════════════════════════════════════

const entradaDelCambio = z
  .object({
    que: z.enum(['coger_mas', 'corregir']),
    /** Lo que coge de más, o con cuánto salió de verdad. */
    importe: unImporte,
    /** De quién, si lo corrige la caja. */
    persona_id: id.optional(),
  })
  .strict();

/**
 * **«Coger más cambio»**, en su móvil, y **«Corregir el cambio»**, en la caja: si le dieron otra cantidad.
 * Los movimientos de caja solo se añaden: se apunta la diferencia.
 */
export const apuntarElCambio = comando<
  z.infer<typeof entradaDelCambio>,
  { readonly cambio: number; readonly cajonAbierto: boolean }
>({
  nombre: 'apuntar_el_cambio',
  entrada: entradaDelCambio,
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero', 'reparto'],
  enElReparto: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const personaId = entrada.persona_id ?? quienEs(contexto);
    soloLoSuyo(contexto, personaId);
    const enLaCaja = contexto.sesion?.aparato?.funcion === 'caja';
    if (entrada.que === 'corregir') soloEnLaCaja(contexto);
    const suya = await laSalidaDe(contexto, localId, { personaId });
    const nuevo = entrada.que === 'corregir' ? entrada.importe : suya.cambio + entrada.importe;
    await apuntarCambio(contexto, localId, {
      salidaId: suya.salidaId,
      nombre: suya.nombre,
      importe: nuevo - suya.cambio,
      dado: enLaCaja,
    });
    if (enLaCaja) await yaSeLoHanDado(contexto, suya.salidaId);
    // Solo se abre si hay que darle más: lo que se corrige de menos ya está en el cajón.
    const cajonAbierto =
      enLaCaja && nuevo > suya.cambio ? await abrirElCajonDeEsteAparato(contexto, localId) : false;
    await tocarElServicio(contexto, localId);
    return { cambio: nuevo, cajonAbierto };
  },
});

/** Lo que lleva una persona, bloqueado: la caja no recibe a la vez que él entrega. */
async function laSalidaDe(
  contexto: Contexto,
  localId: string,
  de: { readonly personaId?: string; readonly salidaId?: string },
): Promise<LoQueLlevaUnaPersona> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      select id from estook.salida_de_reparto
       where local_id = ${localId}::uuid and acabo_en is null
         and (${de.personaId ?? null}::uuid is null or persona_id = ${de.personaId ?? null}::uuid)
         and (${de.salidaId ?? null}::uuid is null or id = ${de.salidaId ?? null}::uuid)
         for update
    `,
  );
  const [suya] = await laGenteDelReparto(contexto, localId, de);
  if (suya === undefined) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque: 'Ya no lleva pedidos ni dinero de la caja.',
    });
  }
  return suya;
}

async function yaSeLoHanDado(contexto: Contexto, salidaId: string): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.cambio_del_reparto set dado_en = ${contexto.ahora.toISOString()}::timestamptz
       where salida_id = ${salidaId}::uuid and dado_en is null
    `,
  );
}

/** **«Dale 20,00 € de cambio»**: la caja abre el cajón. El movimiento ya está apuntado. */
export const darElCambio = comando<
  { salida_id: string },
  { readonly importe: number; readonly cajonAbierto: boolean }
>({
  nombre: 'dar_el_cambio',
  entrada: z.object({ salida_id: id }).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const suya = await laSalidaDe(contexto, localId, { salidaId: entrada.salida_id });
    if (suya.porDar === 0) return { importe: 0, cajonAbierto: false };
    await yaSeLoHanDado(contexto, suya.salidaId);
    const cajonAbierto = await abrirElCajonDeEsteAparato(contexto, localId);
    await tocarElServicio(contexto, localId);
    return { importe: suya.porDar, cajonAbierto };
  },
});

// ═══ En la puerta ═══════════════════════════════════════════════════════════════

const entradaEntregar = z
  .object({
    cuenta_id: id,
    /** Nace en el aparato: el cobro, o el efectivo pendiente a su nombre. */
    cobro_id: id,
    forma: z.enum(FORMAS_EN_LA_PUERTA),
  })
  .strict();

/** Lo que se cobró sin cobertura sube el mismo servicio: es lo que dura la llave. */
const SIN_COBERTURA_HASTA_MS = 16 * 60 * 60 * 1000;

async function elQueVaPorLaCalle(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<EnMarcha | null> {
  await bloquearLasCuentas(contexto, localId, [cuentaId]);
  const [r] = await losEnMarcha(contexto, localId, [cuentaId]);
  return r ?? null;
}

/**
 * **«Cobrado y entregado»** (0253, paso 4), en su móvil o en la caja, por quien va sin él.
 *
 *   · **En efectivo**, queda pendiente a su nombre, como el que deja un camarero (0145): se cobra cuando la
 *     caja lo recibe. El cajón no lo tiene todavía, y no dice que lo tiene.
 *   · **Con tarjeta o Bizum**, se cobra ahora, y el cobro se une al ticket que iba en la bolsa.
 *
 * **Si la caja ya lo había cerrado, vale lo primero**: no cobra otra vez ni da error.
 */
export const entregarEnLaPuerta = comando<
  { cuenta_id: string; cobro_id: string; forma: FormaEnLaPuerta },
  { readonly yaEstaba: boolean }
>({
  nombre: 'entregar_en_la_puerta',
  entrada: entradaEntregar,
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero', 'reparto'],
  enElReparto: true,
  sinConexion: true,
  sinConexionHastaMs: SIN_COBERTURA_HASTA_MS,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const yo = quienEs(contexto);
    const r = await elQueVaPorLaCalle(contexto, localId, entrada.cuenta_id);
    // Ya no va por la calle: la caja lo cerró, lo dio por vuelto o lo anuló antes.
    if (r === null || r.entregado_en !== null) return { yaEstaba: true };
    soloLoSuyo(contexto, r.persona_id);
    const cuando = laHoraSinInternet(contexto) ?? contexto.ahora;

    if (r.importe === 0) {
      // Ya estaba pagado antes de salir: solo se entrega.
      await entregarElPedido.ejecutar(contexto, {
        cuenta_id: r.cuenta_id,
        aunque_la_cocina_no_haya_acabado: true,
      });
      await enNombreDelSistema(
        contexto,
        () => contexto.sql`
          update estook.pedido_en_reparto
             set entregado_en = ${cuando.toISOString()}::timestamptz, entregado_por = ${yo}::uuid
           where id = ${r.id}::uuid
        `,
      );
    } else if (entrada.forma === 'efectivo') {
      if ((await losPendientesDeLaCuenta(contexto, r.cuenta_id)).length > 0) {
        throw porqueNo('Este pedido ya tiene efectivo pendiente en la caja: cóbralo allí.');
      }
      await enNombreDelSistema(contexto, async () => {
        await contexto.sql`
          insert into estook.cobro_pendiente
            (id, local_id, cuenta_id, que, importe, ya_pagado, marcado_por, marcado_desde, marcado_en,
             descuento)
          values (${entrada.cobro_id}::uuid, ${localId}::uuid, ${r.cuenta_id}::uuid, 'toda',
                  ${r.importe}, '[]'::jsonb, ${r.persona_id}::uuid,
                  ${contexto.sesion?.aparato?.terminalId ?? null}::uuid,
                  ${cuando.toISOString()}::timestamptz, 0)
        `;
        await contexto.sql`
          update estook.pedido_en_reparto
             set entregado_en = ${cuando.toISOString()}::timestamptz, entregado_por = ${yo}::uuid,
                 forma = 'efectivo', pendiente_id = ${entrada.cobro_id}::uuid
           where id = ${r.id}::uuid
        `;
      });
    } else {
      const encendidas = lasFormasDelLocal(await losAjustesDeLaCaja(contexto, localId));
      if (!encendidas.includes(entrada.forma)) {
        throw porqueNo('Esa forma de pago no está encendida en este local.');
      }
      // El cobro apunta la entrega (`apuntarQueSeCobro`), a nombre de quien lo lleva.
      await hacerElCobro(
        contexto,
        {
          cobro_id: entrada.cobro_id,
          cuenta_id: r.cuenta_id,
          que: 'toda',
          importe: r.importe,
          pagos: [{ forma: entrada.forma, importe: r.importe }],
        },
        { cobradoPor: r.persona_id },
      );
    }
    await apuntarEnLaMesa(contexto, 'entregar_en_la_puerta', r.cuenta_id, localId, {
      lo_lleva: r.quien,
      importe: r.importe,
      ...(r.importe === 0 ? { ya_pagado: true } : { forma: entrada.forma }),
    });
    await tocarElServicio(contexto, localId);
    return { yaEstaba: false };
  },
});

/**
 * **«No está entregado»**: se marcó por error. La caja lo deshace mientras el efectivo siga por traer. Lo
 * cobrado con tarjeta o Bizum ya es un cobro: se devuelve desde Tickets, como siempre.
 */
export const deshacerLaEntrega = comando<{ cuenta_id: string }, { readonly cuentaId: string }>({
  nombre: 'deshacer_la_entrega',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const r = await elQueVaPorLaCalle(contexto, localId, entrada.cuenta_id);
    if (r === null) throw new FalloDeAplicacion('no_existe');
    if (r.entregado_en === null) return { cuentaId: r.cuenta_id };
    if (r.pendiente_id === null || r.cobro_id !== null) {
      throw porqueNo('Ya está cobrado: si hay que devolverlo, se hace desde Tickets.');
    }
    await enNombreDelSistema(contexto, async () => {
      await contexto.sql`
        update estook.pedido_en_reparto
           set entregado_en = null, entregado_por = null, forma = null, pendiente_id = null
         where id = ${r.id}::uuid
      `;
      await contexto.sql`
        update estook.cobro_pendiente
           set quitado_en = ${contexto.ahora.toISOString()}::timestamptz,
               quitado_por = ${quienEs(contexto)}::uuid
         where id = ${r.pendiente_id}::uuid and cobro_id is null and quitado_en is null
      `;
    });
    await apuntarEnLaMesa(contexto, 'deshacer_la_entrega', r.cuenta_id, localId, {
      lo_lleva: r.quien,
    });
    await tocarElServicio(contexto, localId);
    return { cuentaId: r.cuenta_id };
  },
});

// ═══ No se ha podido entregar ═══════════════════════════════════════════════════

/** **«Lo llevo de vuelta»**, con por qué. No hay dinero que deshacer: no se había cobrado. */
export const noSeEntrego = comando<
  { cuenta_id: string; motivo: MotivoDeNoEntregar },
  { readonly yaEstaba: boolean }
>({
  nombre: 'no_se_entrego',
  entrada: z.object({ cuenta_id: id, motivo: z.enum(MOTIVOS_DE_NO_ENTREGAR) }).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero', 'reparto'],
  enElReparto: true,
  sinConexion: true,
  sinConexionHastaMs: SIN_COBERTURA_HASTA_MS,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const r = await elQueVaPorLaCalle(contexto, localId, entrada.cuenta_id);
    if (r === null || r.entregado_en !== null) return { yaEstaba: true };
    soloLoSuyo(contexto, r.persona_id);
    const cuando = laHoraSinInternet(contexto) ?? contexto.ahora;
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.pedido_en_reparto
           set no_entregado_en = ${cuando.toISOString()}::timestamptz, motivo = ${entrada.motivo}
         where id = ${r.id}::uuid
      `,
    );
    await apuntarEnLaMesa(contexto, 'no_se_entrego', r.cuenta_id, localId, {
      lo_lleva: r.quien,
      motivo: NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[entrada.motivo],
    });
    await tocarElServicio(contexto, localId);
    return { yaEstaba: false };
  },
});

/** El pedido que ha vuelto y espera a que la caja diga qué hacer con él. */
async function elQueHaVuelto(
  contexto: Contexto,
  localId: string,
  cuentaId: string,
): Promise<{ readonly motivo: MotivoDeNoEntregar } | null> {
  await bloquearLasCuentas(contexto, localId, [cuentaId]);
  const [r] = await contexto.sql<{ motivo: MotivoDeNoEntregar }[]>`
    select motivo from estook.pedido_en_reparto
     where local_id = ${localId}::uuid and cuenta_id = ${cuentaId}::uuid
       and no_entregado_en is not null and resuelto_en is null
  `;
  return r ?? null;
}

async function yaEstaResuelto(contexto: Contexto, cuentaId: string): Promise<void> {
  await enNombreDelSistema(
    contexto,
    () => contexto.sql`
      update estook.pedido_en_reparto
         set resuelto_en = ${contexto.ahora.toISOString()}::timestamptz
       where cuenta_id = ${cuentaId}::uuid and no_entregado_en is not null and resuelto_en is null
    `,
  );
}

/** **«Volver a enviarlo»**: espera otra vez a quien lo lleve, con el mismo ticket, que sigue en la bolsa. */
export const volverAEnviarlo = comando<{ cuenta_id: string }, { readonly cuentaId: string }>({
  nombre: 'volver_a_enviarlo',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    if ((await elQueHaVuelto(contexto, localId, entrada.cuenta_id)) !== null) {
      await yaEstaResuelto(contexto, entrada.cuenta_id);
      await apuntarEnLaMesa(contexto, 'volver_a_enviarlo', entrada.cuenta_id, localId, {});
      await tocarElServicio(contexto, localId);
    }
    return { cuentaId: entrada.cuenta_id };
  },
});

const entradaAnularLoNoEntregado = z
  .object({
    cuenta_id: id,
    /** Cuánto se tira de cada plato. Lo que se pueda aprovechar, como una lata cerrada, no va a merma. */
    hechas: loQueEstabaHecho,
  })
  .strict();

/**
 * **Anular lo que volvió** (0253, apartado 3): no hay dinero que devolver, porque no se había cobrado. **Su
 * ticket se corrige con otro** (rectificativa, R5): lo emitido no se borra. Con los permisos de siempre, el
 * de devolver, y el de anular una mesa, que se mira abajo.
 */
export const anularLoNoEntregado = comando<
  z.infer<typeof entradaAnularLoNoEntregado>,
  { readonly cuentaId: string; readonly aMerma: number }
>({
  nombre: 'anular_lo_no_entregado',
  entrada: entradaAnularLoNoEntregado,
  exige: 'accion.devolver',
  enElTpv: 'solo',
  enLosAparatos: ['caja', 'comandero'],

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const vuelto = await elQueHaVuelto(contexto, localId, entrada.cuenta_id);
    if (vuelto === null) {
      throw porqueNo(
        'Ese pedido no ha vuelto: solo se anula aquí lo que no se ha podido entregar.',
      );
    }
    const [permiso] = await contexto.sql<{ puede: boolean }[]>`
      select estook.puede_editar('accion.quitar_de_cocina', ${localId}::uuid) as puede
    `;
    if (permiso?.puede !== true) {
      throw new FalloDeAplicacion('sin_permiso', {
        porque: 'Lo anula quien puede anular una mesa: pídeselo a un encargado.',
      });
    }
    const motivo = `No se entregó: ${NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[vuelto.motivo].toLowerCase()}`;
    const ticket = await elTicketDeLaBolsa(contexto, localId, entrada.cuenta_id);
    const { aMerma } = await anularLaCuenta(contexto, localId, {
      cuenta_id: entrada.cuenta_id,
      motivo,
      hechas: entrada.hechas,
    });
    if (ticket !== null) {
      await devolverElDocumento.ejecutar(contexto, {
        documento_id: ticket.id,
        que: 'todo',
        motivo: 'otro',
        detalle: motivo,
      });
    }
    await yaEstaResuelto(contexto, entrada.cuenta_id);
    await tocarElServicio(contexto, localId);
    return { cuentaId: entrada.cuenta_id, aMerma };
  },
});

// ═══ El dinero al volver ════════════════════════════════════════════════════════

const entradaRecibir = z
  .object({
    salida_id: id,
    /** Lo que enseñaba la pantalla: si entretanto ha cambiado, no se recibe a ciegas. */
    tiene_que: unImporte,
    /** «No cuadra»: lo que hay de verdad. Sin él, está bien. */
    contado: unImporte.optional(),
  })
  .strict();

export interface DineroRecibido {
  readonly nombre: string;
  readonly entregado: number;
  readonly diferencia: number;
  /** Los números de los pedidos que quedan cobrados. */
  readonly cobrados: readonly (number | null)[];
  readonly cajonAbierto: boolean;
}

/**
 * **«Está bien, 91,50 €»** (0253, paso 5): el efectivo entra en el cajón y **ahí quedan cobrados** esos
 * pedidos, cada uno con el ticket que llevaba en la bolsa. El cambio vuelve a la caja. Si no cuadra, la
 * diferencia queda apuntada a su nombre y el cajón cuadra con lo que tiene dentro.
 */
export const recibirElReparto = comando<z.infer<typeof entradaRecibir>, DineroRecibido>({
  nombre: 'recibir_el_reparto',
  entrada: entradaRecibir,
  exige: 'accion.cobrar',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto, entrada) {
    soloEnLaCaja(contexto);
    const localId = elLocalDelServicio(contexto);
    const yo = quienEs(contexto);
    const cajon = await elCajonOFallo(contexto);
    const caja = await laCajaAbiertaDe(contexto, cajon.id);
    if (caja === null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Abre la caja primero: lo que trae entra en una caja abierta.',
        caja: 'cerrada',
      });
    }
    const suya = await laSalidaDe(contexto, localId, { salidaId: entrada.salida_id });
    if (suya.enLaCalle > 0) {
      throw porqueNo(
        `${suya.nombre} tiene ${String(suya.enLaCalle)} en la calle: el dinero se recibe cuando acaba.`,
      );
    }
    if (suya.tieneQueEntregar !== entrada.tiene_que) {
      throw new FalloDeAplicacion('lo_cambio_otra_persona', {
        porque: 'Lo que tiene que entregar ha cambiado: míralo otra vez.',
      });
    }

    const pendientes = await contexto.sql<
      { cuenta_id: string; pendiente_id: string; importe: number }[]
    >`
      select cuenta_id::text as cuenta_id, pendiente_id::text as pendiente_id, importe
        from estook.pedido_en_reparto
       where salida_id = ${suya.salidaId}::uuid and pendiente_id is not null and cobro_id is null
       order by entregado_en, id
    `;
    for (const p of pendientes) {
      await hacerElCobro(
        contexto,
        {
          cobro_id: crypto.randomUUID(),
          cuenta_id: p.cuenta_id,
          que: 'toda',
          importe: p.importe,
          pendiente_id: p.pendiente_id,
        },
        { cobradoPor: yo },
      );
    }
    if (suya.cambio > 0) {
      await moverLaCaja(contexto, localId, caja.id, {
        tipo: 'meter',
        importe: suya.cambio,
        motivo: elMovimientoDelReparto('Cambio', suya.nombre),
      });
    }
    const entregado = entrada.contado ?? suya.tieneQueEntregar;
    const diferencia = entregado - suya.tieneQueEntregar;
    if (diferencia !== 0) {
      await moverLaCaja(contexto, localId, caja.id, {
        tipo: diferencia < 0 ? 'sacar' : 'meter',
        importe: Math.abs(diferencia),
        motivo: elMovimientoDelReparto(diferencia < 0 ? 'Falta' : 'Sobra', suya.nombre),
      });
    }
    await enNombreDelSistema(
      contexto,
      () => contexto.sql`
        update estook.salida_de_reparto
           set acabo_en = ${contexto.ahora.toISOString()}::timestamptz, acabo_por = ${yo}::uuid,
               entrego = ${entregado}, tenia_que = ${suya.tieneQueEntregar}
         where id = ${suya.salidaId}::uuid
      `,
    );
    await cerrarSusLlaves(contexto, localId, suya.personaId);
    const cajonAbierto = entregado > 0 ? await abrirElCajonDeEsteAparato(contexto, localId) : false;
    await tocarElServicio(contexto, localId);
    return {
      nombre: suya.nombre,
      entregado,
      diferencia,
      cobrados: suya.cobrado.map((c) => c.numero),
      cajonAbierto,
    };
  },
});
