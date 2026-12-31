import { z } from 'zod';
import {
  ALERGENOS,
  PESO_DE_UNA_RACION,
  TOPES_DEL_GRUPO,
  alergenosDeLaReceta,
  centimos,
  elDestinoDeLaLinea,
  elPrecioAPeso,
  elPrecioConLasOpciones,
  enSuOrden,
  esAlergeno,
  fechaOperativa,
  loQueFaltaPorElegir,
  losPasesQueSalenAlMandar,
  elNombreDelPase,
  loQueQuedaEnPalabras,
  laCocinaLoTieneAun,
  quedaAlgoPorServir,
} from '@estook/dominio';
import { losGruposDeLosPlatos } from '../opciones.ts';
import { elLibroDelLocal } from '../escandallos.ts';
import { losAgotadosDelLocal } from '../agotados.ts';
import { laBotoneraEstaMontada, loQueValeParaElPlato } from '../botonera.ts';
import { lasSeccionesDeLosMenus, losPlatosDelDia } from '../menus.ts';
import { tocarElServicio } from '../al-segundo.ts';
import { alPapelSinPararElServicio, elNombreDeQuien } from '../impresion.ts';
import {
  SITIOS,
  elPlatoDelPapel,
  estaPorSalir,
  guardarLosCambios,
  laAlergiaNueva,
  laVez,
  loPorSalirDe,
  loQueCambiaDeLaAlergia,
  losCambiosAlPapel,
  losCambiosDe,
  losDeAntesDe,
  losSitiosPorSalir,
  sustituyeEnSuSitio,
} from '../los-cambios.ts';
import { comando, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { aMermaLoHecho, type LoHechoDeUnaLinea } from '../lo-vendido.ts';
import { loServidoDelLocal, laSalaMarca } from '../servido.ts';
import { comoLista } from '../listas.ts';
import { loQuePuede } from '../lo-que-puede.ts';
import { aprobarConElPin, usarLaAprobacion } from '../aprobaciones.ts';
import { enNombreDelSistema } from '../pago.ts';
import { loCobradoDeUna, loQueQuedaDe } from '../lo-cobrado.ts';
import {
  apuntarEnLaMesa,
  bloquearLaMesaDelPlano,
  bloquearLasCuentas,
  comoPaseDeLaMesa,
  comoPlatoDeLaMesa,
  elLocalDelServicio,
  laCuentaAbierta,
  laJornadaDeHoy,
  lasCuentas,
  elTituloDeLaCuenta,
  losPases,
  losPlatos,
  loQueQuedaPorServirEn,
  rehacerElFueraDelPase,
  type FilaDeCuenta,
  type FilaDeLinea,
} from '../sala.ts';
import { ponerElNumeroDeLlevar } from '../el-numero-de-llevar.ts';
import { siNoSePuedeTocar, siYaSalioNoSeToca } from '../el-reparto.ts';
import { atenderElPagoDeLaCuenta } from '../pagos-online.ts';
import { ponerAlDiaElEnvase, quitarElEnvase } from '../el-envase.ts';
import { esLaLineaDeUnSuplemento, quitarElEnvio, sumarElEnvio } from '../el-envio.ts';
import {
  entradaDeLaEntrega,
  guardarLaEntrega,
  mirarLaEntrega,
  mirarLaHoraProgramada,
  ponerLaHoraDeLlegar,
} from '../la-entrega.ts';

/**
 * Lo que hace la sala (M20A · 1, decisión 0106; Roles 1.12, `accion.tomar_nota`).
 *
 *   abrir_mesa            una mesa, la barra o para llevar; con su id nacido en el aparato
 *   pedir                 añadir platos (de la carta, un menú y sus platos, bebidas)
 *   cambiar_plato_de_la_mesa  cuántos (sin mandar), su nota y su pase
 *   quitar_plato          sin mandar, libre; ya en cocina, con motivo y lo quita un jefe
 *   devolver_a_cocina     un plato que salió y se rehace: «VUELVE»
 *   marcar_servido        el camarero marca lo que lleva a la mesa (si el local lo deja, 0132)
 *   cambiar_un_plato      otro en su lugar, sin PIN; si estaba hecho, a merma (0132)
 *   mandar_a_cocina       lo nuevo, a cocina y a la barra; sale el pase que toca
 *   marchar               el siguiente pase. **Nunca la cocina** (0106)
 *   cambiar_la_mesa       personas, la nota para cocina y «por pases» o «todo junto»
 *   cambiar_de_mesa       la cuenta entera a otra mesa libre
 *   juntar_mesas          dos cuentas en una
 *   pasar_a_otro_camarero las mesas de quien se va, a quien entra
 *   liberar_mesa          la mesa queda libre (hasta M20C se cobra en el TPV de siempre)
 *   anular_mesa           con motivo; lo hace un jefe
 *   cambiar_las_alergias  la alergia de la mesa: al pedir avisa, y en cocina sale en rojo
 *
 * Todo lo que cambia una mesa se apunta en la auditoría y se avisa al segundo a la sala
 * y a la cocina. Cada plato y cada mesa nacen con su id en el aparato: repetir no duplica.
 */

/**
 * **Un plato cobrado no se quita ni se cambia** (0167): para devolverlo está su ticket (una
 * rectificativa). Antes se podía, y la cuenta quedaba por debajo de lo cobrado. La base también lo
 * para; esto lo dice antes, en cristiano. Se mira como el sistema: quien quita quizá no ve la caja.
 */
async function siYaEstaCobrado(contexto: Contexto, lineaId: string): Promise<void> {
  const cobrado = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ si: boolean }[]>`
      select exists (
        select 1 from estook.cobro_de_linea
         where linea_id = ${lineaId}::uuid
            or linea_id in (select id from estook.linea_de_cuenta where parte_de = ${lineaId}::uuid)
      ) as si
    `,
  );
  if (cobrado[0]?.si === true) {
    throw new FalloDeAplicacion('ya_hecho', {
      porque:
        'Ese plato ya está cobrado: no se quita ni se cambia. Si hay que devolverlo, se hace desde Tickets, con su ticket.',
    });
  }
}

/** Las líneas de una cuenta ya cobradas. Se mira como el sistema: quien la anula quizá no ve la caja. */
async function lasYaCobradas(contexto: Contexto, cuentaId: string): Promise<ReadonlySet<string>> {
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ id: string }[]>`
      select cl.linea_id::text as id
        from estook.cobro_de_linea cl
        join estook.linea_de_cuenta l on l.id = cl.linea_id
       where l.cuenta_id = ${cuentaId}::uuid
    `,
  );
  return new Set(filas.map((f) => f.id));
}

/** Euros para un mensaje: «12,50 €». */
function enEurosConSimbolo(importe: number): string {
  return `${(importe / 100).toFixed(2).replace('.', ',')} €`;
}

const id = z.guid();

async function avisar(
  contexto: Contexto,
  localId: string,
  accion: string,
  cuentaId: string,
  despues: unknown,
): Promise<void> {
  await apuntarEnLaMesa(contexto, accion, cuentaId, localId, despues);
  await tocarElServicio(contexto, localId);
}

/** Un plato de la cuenta, de este local. */
/** Al quitar o cambiar un plato de un pedido para llevar, su envase se cuenta otra vez (0265). */
async function elEnvaseDe(contexto: Contexto, localId: string, cuentaId: string): Promise<void> {
  const [cuenta] = await lasCuentas(contexto, localId, [cuentaId]);
  if (cuenta?.tipo === 'para_llevar') await ponerAlDiaElEnvase(contexto, localId, cuenta, false);
}

async function elPlatoDeLaCuenta(
  contexto: Contexto,
  localId: string,
  lineaId: string,
): Promise<FilaDeLinea> {
  const filas = await contexto.sql<{ cuenta_id: string }[]>`
    select cuenta_id::text as cuenta_id from estook.linea_de_cuenta
     where id = ${lineaId}::uuid and local_id = ${localId}::uuid
  `;
  const cuentaId = filas[0]?.cuenta_id;
  if (cuentaId === undefined) {
    throw new FalloDeAplicacion('no_existe', {
      porque: 'Ese plato no está en ninguna mesa de este local.',
    });
  }
  const cuenta = await laCuentaAbierta(contexto, localId, cuentaId);
  if (cuenta.tipo === 'para_llevar') await siNoSePuedeTocar(contexto, localId, cuentaId);
  const linea = (await losPlatos(contexto, [cuentaId])).find((l) => l.id === lineaId);
  if (linea === undefined) throw new FalloDeAplicacion('no_existe');
  return linea;
}

/**
 * **Lo que lleva cada plato** (0117): los alérgenos puestos a mano y los que trae su receta,
 * como en la carta. Se lee una vez por pedido, y solo si se pide algún plato.
 */
async function loQueLlevanLosPlatos(
  contexto: Contexto,
  localId: string,
  platoIds: readonly string[],
): Promise<ReadonlyMap<string, readonly string[]>> {
  if (platoIds.length === 0) return new Map();
  const [filas, elLibro] = await Promise.all([
    contexto.sql<{ id: string; alergenos: string[] }[]>`
      select id::text as id, alergenos from estook.plato
       where local_id = ${localId}::uuid and id = any (${comoLista(platoIds)}::text::uuid[])
    `,
    elLibroDelLocal(contexto, localId, false),
  ]);
  return new Map(
    filas.map((f) => {
      const receta = elLibro.recetaDelPlato.get(f.id);
      const deLaReceta = alergenosDeLaReceta(receta?.lineas ?? [], elLibro.libro);
      return [f.id, [...f.alergenos, ...deLaReceta]];
    }),
  );
}

// ═══ Abrir ════════════════════════════════════════════════════════════════════

export const entradaAbrirMesa = z
  .object({
    cuenta_id: id,
    tipo: z.enum(['mesa', 'barra', 'para_llevar']).optional(),
    mesa_id: id.optional(),
    nombre: z.string().trim().min(1).max(40).optional(),
    personas: z.number().int().min(1).max(99).optional(),
    por_pases: z.boolean().optional(),
    /** Lo de llevar, programado (0121): para cuándo lo quiere el cliente. */
    para_las: z.iso.datetime().optional(),
    /**
     * **Sentar una reserva** (la Ampliación 5 · 1, 0153): la mesa se abre unida a ella, con sus
     * comensales si no se dicen otros, y la reserva pasa a «sentada».
     */
    reserva_id: id.optional(),
    /**
     * **Sentar a quien espera** (la Ampliación 5 · 3, 0153): la mesa se abre con los que son, y sale de
     * la lista de espera.
     */
    espera_id: id.optional(),
    /**
     * **Para llevar del local** (M29 · 1 · 1, 0181): si lo recoge o va a domicilio, su teléfono y su
     * dirección, y cómo pagará. Con el teléfono, la base recuerda al cliente en este local.
     */
    entrega: entradaDeLaEntrega.optional(),
  })
  .strict();
export type EntradaAbrirMesa = z.infer<typeof entradaAbrirMesa>;

export const abrirMesa = comando<EntradaAbrirMesa, { cuentaId: string; yaEstaba: boolean }>({
  nombre: 'abrir_mesa',
  empiezaServicio: true,
  entrada: entradaAbrirMesa,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // **Sin internet** se guarda en el aparato y sube al volver, una vez (T5 · 2 · 1). Lo
  // que hace lleva la hora a la que llega: es cuando la cocina lo recibe.
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const tipo = entrada.tipo ?? 'mesa';
    // **Para llevar sale todo junto** (Richi, 28-oct): se lo lleva entero, no hay pases que
    // esperar. Ni se pregunta ni se puede pedir otra cosa.
    const porPases = tipo === 'para_llevar' ? false : (entrada.por_pases ?? true);
    if ((tipo === 'mesa') !== (entrada.mesa_id !== undefined)) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Una mesa se abre eligiendo la mesa; la barra y lo de llevar, sin mesa.',
      });
    }
    // **Programar lo de llevar** (Richi, 28-oct): solo lo de llevar, y para dentro de hoy.
    const paraLas = entrada.para_las === undefined ? null : new Date(entrada.para_las);
    if (paraLas !== null) {
      if (tipo !== 'para_llevar') {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Solo lo de llevar se programa: una mesa y la barra comen ahora.',
        });
      }
      mirarLaHoraProgramada(contexto, paraLas, entrada.entrega?.como);
    }
    const entrega = entrada.entrega;
    if (entrega !== undefined) {
      if (tipo !== 'para_llevar') {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Solo lo de llevar se recoge o va a domicilio.',
        });
      }
      mirarLaEntrega(entrega, entrada.nombre);
    }
    // Dos que abren la misma mesa a la vez: el segundo espera y se le dice que ya está abierta.
    await bloquearLaMesaDelPlano(contexto, entrada.mesa_id ?? entrada.cuenta_id);
    const yaEstaba = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.cuenta where id = ${entrada.cuenta_id}::uuid
    `;
    if (yaEstaba.length > 0) return { cuentaId: entrada.cuenta_id, yaEstaba: true };

    if (entrada.espera_id !== undefined && entrada.reserva_id !== undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Se sienta una reserva o a quien espera, no las dos a la vez.',
      });
    }
    // Sentar una reserva: que sea de este local y siga esperando mesa.
    let deLaReserva: { comensales: number } | null = null;
    if (entrada.reserva_id !== undefined) {
      if (tipo !== 'mesa') {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Una reserva se sienta en una mesa.',
        });
      }
      const reserva = await contexto.sql<{ estado: string; comensales: number }[]>`
        select estado, comensales from estook.reserva
         where id = ${entrada.reserva_id}::uuid and local_id = ${localId}::uuid
      `;
      const r = reserva[0];
      if (r === undefined) {
        throw new FalloDeAplicacion('no_existe', { porque: 'Esa reserva no está.' });
      }
      if (r.estado !== 'reservada') {
        throw new FalloDeAplicacion('ya_hecho', {
          porque:
            r.estado === 'sentada'
              ? 'Esa reserva ya está sentada.'
              : 'Esa reserva está cancelada: abre la mesa sin ella.',
        });
      }
      deLaReserva = { comensales: r.comensales };
    }
    // Sentar a quien espera: que siga esperando en este local.
    let deLaEspera: { comensales: number } | null = null;
    if (entrada.espera_id !== undefined) {
      const [e] = await contexto.sql<{ estado: string; comensales: number }[]>`
        select estado, comensales from estook.espera
         where id = ${entrada.espera_id}::uuid and local_id = ${localId}::uuid
      `;
      if (e === undefined) {
        throw new FalloDeAplicacion('no_existe', { porque: 'No está en la lista de espera.' });
      }
      if (e.estado !== 'esperando') {
        throw new FalloDeAplicacion('ya_hecho', {
          porque: 'Ya no está esperando: abre la mesa sin la lista de espera.',
        });
      }
      deLaEspera = { comensales: e.comensales };
    }

    if (entrada.mesa_id !== undefined) {
      const mesa = await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.mesa
         where id = ${entrada.mesa_id}::uuid and local_id = ${localId}::uuid and archivada_en is null
      `;
      if (mesa.length === 0) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Esa mesa no está en el plano de este local.',
        });
      }
      const ocupada = await contexto.sql<{ id: string }[]>`
        select id::text as id from estook.cuenta
         where mesa_id = ${entrada.mesa_id}::uuid and liberada_en is null and anulada_en is null
      `;
      if (ocupada[0] !== undefined) {
        throw new FalloDeAplicacion('ya_hecho', {
          porque: 'Esa mesa ya está abierta: entra en ella para seguir pidiendo.',
          cuentaId: ocupada[0].id,
        });
      }
    }

    const personas = entrada.personas ?? deLaReserva?.comensales ?? deLaEspera?.comensales ?? null;
    await contexto.sql`
      insert into estook.cuenta
        (id, local_id, tipo, mesa_id, nombre, personas, camarero_id, por_pases, abierta_en, abierta_por,
         para_las, reserva_id)
      values (
        ${entrada.cuenta_id}::uuid, ${localId}::uuid, ${tipo},
        ${entrada.mesa_id ?? null}::uuid, ${entrada.nombre ?? null}, ${personas},
        ${contexto.personaId}::uuid, ${porPases},
        ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid,
        ${paraLas === null ? null : paraLas.toISOString()}::timestamptz,
        ${entrada.reserva_id ?? null}::uuid
      )
    `;
    if (entrega !== undefined) {
      await guardarLaEntrega(contexto, localId, entrada.cuenta_id, entrega);
      if (entrega.llega_a_las !== undefined) {
        await ponerLaHoraDeLlegar(contexto, entrada.cuenta_id, entrega);
      }
      // A domicilio, el envío del local se suma solo (0257).
      if (entrega.como === 'domicilio') {
        await sumarElEnvio(contexto, localId, entrada.cuenta_id, entrega.envio_centimos);
      }
    }
    // Sin entrega es la venta rápida: el cliente está delante (0253). La del local, con su número también
    // (0260), del mismo contador.
    if (tipo !== 'mesa') {
      await ponerElNumeroDeLlevar(contexto, localId, entrada.cuenta_id, entrega === undefined);
    }
    if (entrada.reserva_id !== undefined) {
      await contexto.sql`
        update estook.reserva
           set estado = 'sentada', sentada_en = ${contexto.ahora.toISOString()}::timestamptz,
               cuenta_id = ${entrada.cuenta_id}::uuid
         where id = ${entrada.reserva_id}::uuid
      `;
      // **Su alergia, sola a la mesa** (5 · 3): la que guardó su cliente, con su sí, una vez anterior.
      // Sale en rojo en la sala y en cocina como si la hubiera marcado el camarero ahora.
      await contexto.sql`
        insert into estook.alergeno_de_la_cuenta (cuenta_id, local_id, alergeno, marcado_por, marcado_en)
        select ${entrada.cuenta_id}::uuid, ${localId}::uuid, a, ${contexto.personaId}::uuid,
               ${contexto.ahora.toISOString()}::timestamptz
          from estook.reserva r
          join estook.cliente_del_local c on c.id = r.cliente_id
         cross join unnest(c.alergenos) as a
         where r.id = ${entrada.reserva_id}::uuid
        on conflict (cuenta_id, alergeno) do nothing
      `;
    }
    if (entrada.espera_id !== undefined) {
      await contexto.sql`
        update estook.espera
           set estado = 'sentado', cuenta_id = ${entrada.cuenta_id}::uuid,
               resuelta_en = ${contexto.ahora.toISOString()}::timestamptz
         where id = ${entrada.espera_id}::uuid
      `;
    }
    await avisar(contexto, localId, 'abrir_mesa', entrada.cuenta_id, {
      tipo,
      personas,
      ...(entrada.reserva_id === undefined ? {} : { reserva_id: entrada.reserva_id }),
      ...(entrada.espera_id === undefined ? {} : { espera_id: entrada.espera_id }),
      por_pases: porPases,
      ...(paraLas === null ? {} : { para_las: paraLas.toISOString() }),
      // En la auditoría, cómo se lleva; el teléfono y la dirección, no (son de la persona).
      ...(entrega === undefined ? {} : { entrega: entrega.como }),
    });
    return { cuentaId: entrada.cuenta_id, yaEstaba: false };
  },
});

// ═══ Pedir ════════════════════════════════════════════════════════════════════

const unPlato = z
  .object({
    id,
    /** Un plato de la carta, o el plato elegido dentro de un menú. */
    plato_id: id.optional(),
    /** Un menú: la línea del menú, que no se cocina (se cocinan sus platos). */
    menu_id: id.optional(),
    /** El plato elegido de un menú: la línea del menú a la que pertenece. */
    parte_de: id.optional(),
    cantidad: z.number().int().min(1).max(999).optional(),
    destino: z.enum(['cocina', 'barra']).optional(),
    pase: z.number().int().min(1).max(9).optional(),
    nota: z.string().trim().max(200).optional(),
    /** Las opciones elegidas (T3 · 2): la guarnición, los extras, el «¿Con qué?». */
    opciones: z.array(id).max(TOPES_DEL_GRUPO.maximo).optional(),
    /** Lo que pesa, si se vende a peso. */
    peso_gramos: z
      .number()
      .int()
      .min(PESO_DE_UNA_RACION.minimo)
      .max(PESO_DE_UNA_RACION.maximo)
      .optional(),
    /**
     * **A cuánto se vendió sin internet** (0197): la unidad, como la vio y la pagó el cliente, y cómo se
     * llamaba lo elegido. Solo vale en lo que sube después: con internet, el precio lo pone la carta.
     */
    vendido: z
      .object({
        precio_centimos: z.number().int().min(0).max(100_000_000),
        opciones: z
          .array(z.object({ id, nombre: z.string().trim().min(1).max(80) }).strict())
          .max(TOPES_DEL_GRUPO.maximo)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const entradaPedir = z
  .object({ cuenta_id: id, platos: z.array(unPlato).min(1).max(100) })
  .strict();
export type EntradaPedir = z.infer<typeof entradaPedir>;

export const pedir = comando<EntradaPedir, { pedidos: number; yaEstaban: number }>({
  nombre: 'pedir',
  entrada: entradaPedir,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // **Sin internet** se guarda en el aparato y sube al volver, una vez (T5 · 2 · 1). Lo
  // que hace lleva la hora a la que llega: es cuando la cocina lo recibe.
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo === 'para_llevar') await siNoSePuedeTocar(contexto, localId, cuenta.id);

    const existentes = await contexto.sql<{ id: string; cuenta_id: string }[]>`
      select id::text as id, cuenta_id::text as cuenta_id from estook.linea_de_cuenta
       where id = any (${comoLista(entrada.platos.map((p) => p.id))}::text::uuid[])
    `;
    // **Un plato que ya es de otra cuenta no se salta en silencio** (la Ampliación, 0153, fallo
    // 1): la venta rápida que se abría dos veces con los mismos platos nacía vacía, a 0 €. Repetir
    // en la misma cuenta sigue sin duplicar; una cuenta juntada o movida ya no está abierta.
    const deOtra = existentes.find((f) => f.cuenta_id !== cuenta.id);
    if (deOtra !== undefined) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Esos platos ya se mandaron en otra cuenta: búscala en «Para llevar» o en Tickets.',
        cuentaId: deOtra.cuenta_id,
      });
    }
    const yaEstan = new Set(existentes.map((f) => f.id));
    // El envase se pone con lo primero que se pide de lo de llevar (0265).
    const noHabiaNada =
      cuenta.tipo === 'para_llevar' &&
      (await losPlatos(contexto, [cuenta.id])).every(esLaLineaDeUnSuplemento);
    const nuevos = entrada.platos.filter((p) => !yaEstan.has(p.id));
    const hoy = await laJornadaDeHoy(contexto, localId);
    const menusDeHoy = new Map<
      string,
      { platos: Awaited<ReturnType<typeof losPlatosDelDia>>; deBebidas: Set<string> }
    >();
    async function elMenuDeHoy(menuId: string) {
      const leido = menusDeHoy.get(menuId);
      if (leido !== undefined) return leido;
      const [platos, secciones] = await Promise.all([
        losPlatosDelDia(contexto, menuId, fechaOperativa(hoy)),
        lasSeccionesDeLosMenus(contexto, [menuId]),
      ]);
      const nuevo = {
        platos,
        deBebidas: new Set(secciones.filter((x) => x.esBebida).map((x) => x.id)),
      };
      menusDeHoy.set(menuId, nuevo);
      return nuevo;
    }
    const lineasDeMenu = new Set(nuevos.filter((p) => p.menu_id !== undefined).map((p) => p.id));
    // Lo agotado no se pide (M10 · 1): la pantalla lo enseña apagado, y esto lo vuelve a mirar.
    const agotados = await losAgotadosDelLocal(contexto, localId);
    // Los grupos de opciones de lo que se pide, de una vez (T3 · 2).
    const gruposDeLosPlatos = await losGruposDeLosPlatos(
      contexto,
      localId,
      nuevos.flatMap((p) =>
        p.plato_id === undefined || p.parte_de !== undefined ? [] : [p.plato_id],
      ),
    );
    // Lo que lleva cada plato, para congelarlo en su línea: la cocina lo ve sin leer la carta.
    const loQueLleva = await loQueLlevanLosPlatos(contexto, localId, [
      ...new Set(nuevos.flatMap((p) => (p.plato_id === undefined ? [] : [p.plato_id]))),
    ]);

    /** Lo vendido sin internet a un precio que ya no es el de la carta: queda en la auditoría. */
    const aOtroPrecio: { plato: string; vendido: number; carta: number }[] = [];

    for (const p of nuevos) {
      if ((p.plato_id === undefined) === (p.menu_id === undefined)) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: 'Cada línea es un plato o un menú.',
        });
      }
      // **Lo vendido sin internet ya pasó** (0197): el cliente lo pidió, lo pagó y se llevó su papel.
      // Que después se agotara, se archivara o cambiara de precio no puede dejar ese cobro sin subir:
      // entra a lo que se vendió. Lo que solo es de hoy (lo agotado, el menú del día) no se le mira.
      const vendido = (contexto.hechoHaceMs ?? null) === null ? undefined : p.vendido;
      let nombre: string;
      let precio: number;
      let destino: 'cocina' | 'barra' | 'ninguno' = p.destino ?? 'cocina';
      let menuId: string | null = null;
      let opciones: readonly {
        opcionId: string;
        grupo: string;
        nombre: string;
        precioCentimos: number;
        anade: unknown;
        quita: string | null;
      }[] = [];
      let pesoGramos: number | null = null;
      let alergenos: readonly string[] = [];

      if (p.menu_id !== undefined) {
        const filas = await contexto.sql<{ nombre: string; precio_centimos: number | null }[]>`
          select nombre, precio_centimos from estook.menu
           where id = ${p.menu_id}::uuid and local_id = ${localId}::uuid
        `;
        const menu = filas[0];
        if (menu === undefined) {
          throw new FalloDeAplicacion('no_existe', { porque: 'Ese menú no es de este local.' });
        }
        if (menu.precio_centimos === null && vendido === undefined) {
          throw new FalloDeAplicacion('faltan_datos', {
            porque: `«${menu.nombre}» no tiene precio: pónselo en Carta › Menús.`,
          });
        }
        nombre = menu.nombre;
        precio = menu.precio_centimos ?? 0;
        destino = 'ninguno';
        menuId = p.menu_id;
      } else {
        const filas = await contexto.sql<
          {
            nombre: string;
            precio_centimos: number | null;
            activo: boolean;
            en_la_carta: boolean;
            a_peso: boolean;
          }[]
        >`
          select p.nombre, p.precio_centimos, p.activo, p.en_la_carta, p.a_peso
            from estook.plato p
           where p.id = ${p.plato_id ?? null}::uuid and p.local_id = ${localId}::uuid
        `;
        const plato = filas[0];
        if (plato === undefined || (!plato.activo && vendido === undefined)) {
          throw new FalloDeAplicacion('no_existe', {
            porque: 'Ese plato no está en la carta de este local.',
          });
        }
        nombre = plato.nombre;
        alergenos = loQueLleva.get(p.plato_id ?? '') ?? [];
        if (agotados.has(p.plato_id ?? '') && vendido === undefined) {
          throw new FalloDeAplicacion('faltan_datos', {
            porque: `«${plato.nombre}» está agotado: elige otro, o quítalo de agotados si ya hay.`,
          });
        }
        if (p.parte_de !== undefined) {
          // El plato elegido de un menú: se cobra solo su suplemento, el del último día montado.
          const padre = await contexto.sql<{ menu_id: string | null }[]>`
            select menu_id::text as menu_id from estook.linea_de_cuenta
             where id = ${p.parte_de}::uuid and cuenta_id = ${cuenta.id}::uuid
          `;
          const menuDelPadre =
            padre[0]?.menu_id ??
            (lineasDeMenu.has(p.parte_de)
              ? (nuevos.find((n) => n.id === p.parte_de)?.menu_id ?? null)
              : null);
          if (menuDelPadre === null) {
            throw new FalloDeAplicacion('faltan_datos', {
              porque: 'El plato de un menú va dentro de la línea de su menú.',
            });
          }
          // Tiene que estar en el menú de hoy (o en el último día montado, que es lo que
          // vale hoy, M10 · 2), y se cobra su suplemento de hoy.
          const elDia = await elMenuDeHoy(menuDelPadre);
          const enElMenu = elDia.platos.find((x) => x.platoId === p.plato_id);
          if (enElMenu === undefined && vendido === undefined) {
            throw new FalloDeAplicacion('faltan_datos', {
              porque: `«${plato.nombre}» no está hoy en ese menú.`,
            });
          }
          precio = enElMenu?.suplementoCentimos ?? 0;
          if (
            p.destino === undefined &&
            enElMenu !== undefined &&
            elDia.deBebidas.has(enElMenu.seccionId)
          ) {
            destino = 'barra';
          }
        } else {
          if (!plato.en_la_carta && vendido === undefined) {
            throw new FalloDeAplicacion('faltan_datos', {
              porque: `«${plato.nombre}» solo está en el menú: pídelo dentro del menú.`,
            });
          }
          // **La botonera dice quién lo prepara** (T3, Anexo 11.11): la barra, la cocina o
          // nadie. Con la botonera montada, lo que no tiene botón no se vende en el TPV.
          const vale = await loQueValeParaElPlato(contexto, localId, p.plato_id ?? '');
          if (
            vendido === undefined &&
            !vale.enLaBotonera &&
            (await laBotoneraEstaMontada(contexto, localId))
          ) {
            throw new FalloDeAplicacion('no_existe', {
              porque: `«${plato.nombre}» no está en los botones del TPV: añádelo en Ajustes del TPV › Productos.`,
            });
          }
          if (p.destino === undefined) destino = elDestinoDeLaLinea(vale.quienLoPrepara);
          if (plato.precio_centimos === null && vendido === undefined) {
            throw new FalloDeAplicacion('faltan_datos', {
              porque: `«${plato.nombre}» no tiene precio en la carta: pónselo en Carta.`,
            });
          }
          precio = plato.precio_centimos ?? 0;
          // **Lo que se vende a peso** cobra lo que pesa (Anexo 10.3): el precio es el del kilo.
          if (plato.a_peso && vendido !== undefined) pesoGramos = p.peso_gramos ?? null;
          else if (plato.a_peso) {
            if (p.peso_gramos === undefined) {
              throw new FalloDeAplicacion('faltan_datos', {
                campos: ['peso_gramos'],
                porque: `«${plato.nombre}» se vende a peso: di cuánto pesa.`,
              });
            }
            precio = elPrecioAPeso(centimos(precio), p.peso_gramos);
            pesoGramos = p.peso_gramos;
          }
          // **Las opciones**: lo obligatorio contestado, nada de más, y cada una con su precio
          // y lo que gasta, congelado (T3 · 2).
          const grupos = gruposDeLosPlatos.get(p.plato_id ?? '') ?? [];
          const elegidas = p.opciones ?? [];
          const noCuadra = vendido === undefined ? loQueFaltaPorElegir(grupos, elegidas) : null;
          if (noCuadra !== null) {
            throw new FalloDeAplicacion('faltan_datos', {
              campos: ['opciones'],
              porque:
                noCuadra.porque === 'falta'
                  ? `Falta «${noCuadra.grupo}» en «${plato.nombre}».`
                  : noCuadra.porque === 'sobra'
                    ? `En «${plato.nombre}» sobran opciones de «${noCuadra.grupo}».`
                    : `Esa opción no es de «${plato.nombre}».`,
            });
          }
          const porId = new Map(
            grupos.flatMap((g) =>
              g.opciones.map((o) => [o.id, { ...o, grupo: g.nombre }] as const),
            ),
          );
          // Lo que añade una opción suma lo suyo; lo que quita no quita el aviso: ante la
          // duda con una alergia, se avisa (0117).
          alergenos = [
            ...alergenos,
            ...elegidas.flatMap((opcionId) => porId.get(opcionId)?.alergenos ?? []),
          ];
          opciones = elegidas.flatMap((opcionId) => {
            const o = porId.get(opcionId);
            if (o === undefined) {
              // Lo elegido que ya no está en el grupo: con su nombre, para que nadie lo pierda.
              const dicha = vendido?.opciones?.find((x) => x.id === opcionId);
              return dicha === undefined
                ? []
                : [
                    {
                      opcionId,
                      grupo: '',
                      nombre: dicha.nombre,
                      precioCentimos: 0,
                      anade: null,
                      quita: null,
                    },
                  ];
            }
            return [
              {
                opcionId,
                grupo: o.grupo,
                nombre: o.nombre,
                precioCentimos: o.precioCentimos,
                anade: o.anade,
                quita: o.quita,
              },
            ];
          });
          precio = elPrecioConLasOpciones(centimos(precio), opciones);
        }
      }
      if (vendido !== undefined && vendido.precio_centimos !== precio) {
        aOtroPrecio.push({ plato: nombre, vendido: vendido.precio_centimos, carta: precio });
        precio = vendido.precio_centimos;
      }

      // Con «todo junto» todo sale a la vez: un solo pase.
      const pase = destino === 'cocina' ? (cuenta.por_pases ? (p.pase ?? 1) : 1) : null;
      await contexto.sql`
        insert into estook.linea_de_cuenta
          (id, cuenta_id, local_id, plato_id, menu_id, parte_de, nombre, cantidad, precio_centimos,
           destino, pase, nota, pedida_en, pedida_por, opciones, peso_gramos, alergenos)
        values (
          ${p.id}::uuid, ${cuenta.id}::uuid, ${localId}::uuid, ${p.plato_id ?? null}::uuid,
          ${menuId}::uuid, ${p.parte_de ?? null}::uuid, ${nombre}, ${p.cantidad ?? 1}, ${precio},
          ${destino}, ${pase}, ${p.nota === undefined || p.nota === '' ? null : p.nota},
          ${contexto.ahora.toISOString()}::timestamptz, ${contexto.personaId}::uuid,
          ${JSON.stringify(opciones)}::text::jsonb, ${pesoGramos},
          ${comoLista(enSuOrden(alergenos.filter(esAlergeno)))}::text::text[]
        )
        on conflict (id) do nothing
      `;
    }
    if (nuevos.length > 0) {
      await ponerAlDiaElEnvase(contexto, localId, cuenta, noHabiaNada);
      await avisar(contexto, localId, 'pedir', cuenta.id, {
        platos: nuevos.length,
        ...(aOtroPrecio.length === 0 ? {} : { vendidoSinInternetAOtroPrecio: aOtroPrecio }),
      });
    }
    return { pedidos: nuevos.length, yaEstaban: entrada.platos.length - nuevos.length };
  },
});

// ═══ Cambiar y quitar un plato ═══════════════════════════════════════════════

export const entradaCambiarPlato = z
  .object({
    linea_id: id,
    cantidad: z.number().int().min(1).max(999).optional(),
    nota: z.string().trim().max(200).nullable().optional(),
    pase: z.number().int().min(1).max(9).optional(),
  })
  .strict();
export type EntradaCambiarPlato = z.infer<typeof entradaCambiarPlato>;

export const cambiarPlatoDeLaMesa = comando<EntradaCambiarPlato, { lineaId: string }>({
  nombre: 'cambiar_plato_de_la_mesa',
  entrada: entradaCambiarPlato,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const linea = await elPlatoDeLaCuenta(contexto, localId, entrada.linea_id);
    if (linea.quitada_en !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese plato ya está quitado.' });
    }
    const mandada = linea.mandada_en !== null;
    if (entrada.cantidad !== undefined && entrada.cantidad !== linea.cantidad) {
      await siYaEstaCobrado(contexto, linea.id);
    }
    if (mandada && entrada.cantidad !== undefined && entrada.cantidad !== linea.cantidad) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Ya está en cocina: quítalo con su motivo y pide los que sean.',
      });
    }
    if (entrada.pase !== undefined && linea.destino !== 'cocina') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Solo lo que va a cocina tiene pase.',
      });
    }
    const nota =
      entrada.nota === undefined ? linea.nota : entrada.nota === '' ? null : entrada.nota;
    // **Solo se avisa de lo mandado y por salir** (0218): de lo servido, ya no.
    const porSalir = estaPorSalir(linea);
    const notaCambiada = porSalir && nota !== linea.nota;
    const paseNuevo = entrada.pase === linea.pase ? undefined : entrada.pase;
    await contexto.sql`
      update estook.linea_de_cuenta
         set cantidad = ${entrada.cantidad ?? linea.cantidad},
             nota = ${nota},
             nota_cambiada_en = ${notaCambiada ? contexto.ahora.toISOString() : linea.nota_cambiada_en}::timestamptz,
             pase = ${entrada.pase ?? linea.pase}
       where id = ${linea.id}::uuid
    `;
    if (entrada.cantidad !== undefined && !esLaLineaDeUnSuplemento(linea)) {
      await elEnvaseDe(contexto, localId, linea.cuenta_id);
    }
    if (paseNuevo !== undefined && mandada) {
      // Un plato que pasa a un pase ya marchado sale en marcha; a uno nuevo, espera.
      await contexto.sql`
        insert into estook.pase (cuenta_id, numero, local_id)
        values (${linea.cuenta_id}::uuid, ${paseNuevo}, ${localId}::uuid)
        on conflict (cuenta_id, numero) do nothing
      `;
      // El de antes puede haber salido entero sin este; el nuevo, tener ahora algo por salir.
      if (linea.pase !== null) await rehacerElFueraDelPase(contexto, linea.cuenta_id, linea.pase);
      await rehacerElFueraDelPase(contexto, linea.cuenta_id, paseNuevo);
    }
    const suPase =
      porSalir && paseNuevo !== undefined && linea.pase !== null
        ? { antes: linea.pase, ahora: paseNuevo }
        : null;
    if (notaCambiada || suPase !== null) {
      const yaHabia = losCambiosDe(linea.cambios);
      await guardarLosCambios(contexto, { lineaId: linea.id }, yaHabia, [
        ...(notaCambiada ? [{ que: 'nota' as const, antes: linea.nota, ahora: nota }] : []),
        ...(suPase === null ? [] : [{ que: 'pase' as const, ...suPase }]),
      ]);
      await losCambiosAlPapel(contexto, localId, linea.cuenta_id, [
        {
          sitio: linea.destino === 'barra' ? 'barra' : 'cocina',
          vez: Math.max(
            notaCambiada ? laVez(yaHabia, ['nota']) : 1,
            suPase === null ? 1 : laVez(yaHabia, ['pase']),
          ),
          cambio: {
            que: 'en_el_plato',
            cantidad: linea.cantidad,
            nombre: linea.nombre,
            opciones: linea.opciones.map((o) => o.nombre),
            ...(notaCambiada ? { nota: { antes: linea.nota, ahora: nota } } : {}),
            ...(suPase === null ? {} : { pase: suPase }),
          },
        },
      ]);
    }
    await avisar(contexto, localId, 'cambiar_plato_de_la_mesa', linea.cuenta_id, {
      plato: linea.nombre,
      ...(entrada.cantidad === undefined ? {} : { cantidad: entrada.cantidad }),
      ...(entrada.nota === undefined ? {} : { nota }),
      ...(entrada.pase === undefined ? {} : { pase: entrada.pase }),
    });
    return { lineaId: linea.id };
  },
});

/**
 * **Cuánto estaba hecho** de cada plato (0199, 27), al quitarlo o al anular la mesa: lo hecho y no cobrado
 * va a merma. Un TPV de antes no lo dice, y entonces se quita como siempre, sin apuntar nada.
 */
export const loQueEstabaHecho = z
  .array(z.object({ linea_id: id, cuantas: z.number().int().min(0).max(9999) }).strict())
  .max(500)
  .optional();

/** Lo dicho por el TPV, solo de los platos que son y nunca más de los que hay. */
function loHechoDe(
  lineas: readonly FilaDeLinea[],
  dicho: z.infer<typeof loQueEstabaHecho>,
): readonly LoHechoDeUnaLinea[] {
  if (dicho === undefined) return [];
  const cuantas = new Map(dicho.map((d) => [d.linea_id.toLowerCase(), d.cuantas]));
  return lineas
    .filter((l) => l.plato_id !== null && l.mandada_en !== null)
    .map((l) => ({ linea: l, cuantas: Math.min(cuantas.get(l.id) ?? 0, l.cantidad) }));
}

/** En lo que ha pasado en la mesa: qué estaba hecho, «2 Dorada a la brasa». Sin nada, no se dice. */
function loHechoParaElHistorial(hecho: readonly LoHechoDeUnaLinea[]): { hecho?: string[] } {
  const conAlgo = hecho.filter((h) => h.cuantas > 0);
  return conAlgo.length === 0
    ? {}
    : { hecho: conAlgo.map((h) => `${String(h.cuantas)} ${h.linea.nombre}`) };
}

export const entradaQuitarPlato = z
  .object({
    linea_id: id,
    motivo: z.string().trim().min(3).max(300).optional(),
    /** Ya mandado: cuánto estaba hecho, suyo o de los platos de su menú. */
    hechas: loQueEstabaHecho,
    /**
     * Ya en cocina, si quien lo quita no puede solo: el PIN del encargado que lo aprueba,
     * tecleado en el mismo aparato (Anexo 3.4, 0107).
     */
    pin_del_encargado: z.string().trim().min(1).max(12).optional(),
  })
  .strict();
export type EntradaQuitarPlato = z.infer<typeof entradaQuitarPlato>;

export const quitarPlato = comando<
  EntradaQuitarPlato,
  { lineaId: string; borrado: boolean; aMerma: number }
>({
  nombre: 'quitar_plato',
  entrada: entradaQuitarPlato,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const linea = await elPlatoDeLaCuenta(contexto, localId, entrada.linea_id);
    if (linea.quitada_en !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese plato ya está quitado.' });
    }
    await siYaEstaCobrado(contexto, linea.id);

    if (linea.mandada_en === null) {
      // Antes de mandar, quitar es libre: se borra con sus platos de menú.
      await contexto.sql`
        delete from estook.linea_de_cuenta
         where (id = ${linea.id}::uuid or parte_de = ${linea.id}::uuid) and mandada_en is null
      `;
      // No cobrarle el envío o el envase a alguien lo decide el local, y queda quién lo quitó (0257).
      if (esLaLineaDeUnSuplemento(linea)) {
        await apuntarEnLaMesa(contexto, 'quitar_plato', linea.cuenta_id, localId, {
          plato: linea.nombre,
          importe: linea.precio_centimos * linea.cantidad,
        });
      } else await elEnvaseDe(contexto, localId, linea.cuenta_id);
      await tocarElServicio(contexto, localId);
      return { lineaId: linea.id, borrado: true, aMerma: 0 };
    }

    // Ya en cocina: con motivo, y lo quita un jefe (Roles 1.12). Puede estar en la plancha.
    if (entrada.motivo === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'Ya está en cocina: escribe por qué se quita («no lo pidieron», «se equivocó de mesa»).',
      });
    }
    // Quien no puede quitarlo solo lo pide, y lo aprueba un encargado con su PIN en el
    // mismo aparato (Roles 1.12, 0107). En la app no hay a quién pasárselo.
    const puede = await loQuePuede(contexto, localId, ['accion.quitar_de_cocina']);
    let aprobacionId: string | null = null;
    if (!puede.editar('accion.quitar_de_cocina')) {
      if ((contexto.sesion?.aparato ?? null) === null) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque: 'Lo que ya está en cocina lo quita un jefe de sala o quien lleva el local.',
        });
      }
      if (entrada.pin_del_encargado === undefined) {
        throw new FalloDeAplicacion('lo_aprueba_un_encargado', {
          porque: 'Ya está en cocina: que un encargado teclee su PIN aquí para quitarlo.',
        });
      }
      aprobacionId = await aprobarConElPin(contexto, {
        operacion: 'quitar_de_cocina',
        sobre: linea.id,
        motivo: entrada.motivo,
        pin: entrada.pin_del_encargado,
      });
    }
    // Lo suyo, y lo de dentro si es un menú: lo que se quita con él.
    const suyas = (await losPlatos(contexto, [linea.cuenta_id])).filter(
      (l) => (l.id === linea.id || l.parte_de === linea.id) && l.quitada_en === null,
    );
    const hecho = loHechoDe(suyas, entrada.hechas);
    const conAlgoHecho = hecho.filter((h) => h.cuantas > 0).map((h) => h.linea.id);
    await contexto.sql`
      update estook.linea_de_cuenta
         set quitada_en = ${contexto.ahora.toISOString()}::timestamptz,
             quitada_por = ${contexto.personaId}::uuid,
             motivo_de_quitar = ${entrada.motivo},
             aprobacion_id = ${aprobacionId}::uuid,
             estaba_hecho = case when ${entrada.hechas === undefined} then estaba_hecho
                                 else id = any (${comoLista(conAlgoHecho)}::text::uuid[]) end
       where (id = ${linea.id}::uuid or parte_de = ${linea.id}::uuid) and quitada_en is null
    `;
    if (aprobacionId !== null) await usarLaAprobacion(contexto, aprobacionId);
    await elEnvaseDe(contexto, localId, linea.cuenta_id);
    // Si era lo último que faltaba de su pase, el pase ha salido.
    if (linea.pase !== null) await rehacerElFueraDelPase(contexto, linea.cuenta_id, linea.pase);
    const [cuenta] = await lasCuentas(contexto, localId, [linea.cuenta_id]);
    const aMerma = await aMermaLoHecho(contexto, localId, hecho, {
      motivo: 'hecho_y_no_cobrado',
      donde: cuenta === undefined ? 'Quitado de la cuenta' : elTituloDeLaCuenta(cuenta),
    });
    await avisar(contexto, localId, 'quitar_plato', linea.cuenta_id, {
      plato: linea.nombre,
      motivo: entrada.motivo,
      salio: linea.salio_en !== null,
      ...loHechoParaElHistorial(hecho),
      ...(aprobacionId === null ? {} : { aprobacion: aprobacionId }),
    });
    // En papel (T5 · 1): ANULADO, para que nadie cocine lo que ya no va. Lo que ya salió, no.
    if (linea.salio_en === null) {
      const quien = await elNombreDeQuien(contexto);
      await alPapelSinPararElServicio(contexto, localId, linea.cuenta_id, {
        que: 'anulado',
        lineaIds: suyas.map((l) => l.id),
        motivo: entrada.motivo,
        quien:
          quien === null
            ? null
            : `Lo quita ${quien}${aprobacionId === null ? '' : ' · lo aprueba un encargado'}`,
      });
    }
    return { lineaId: linea.id, borrado: false, aMerma };
  },
});

export const devolverACocina = comando<{ linea_id: string; motivo: string }, { lineaId: string }>({
  nombre: 'devolver_a_cocina',
  entrada: z.object({ linea_id: id, motivo: z.string().trim().min(1).max(200) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const linea = await elPlatoDeLaCuenta(contexto, localId, entrada.linea_id);
    // Lo de la barra también vuelve, a su pantalla (0117): la caña caliente se rehace.
    if (linea.destino === 'ninguno' || linea.salio_en === null || linea.quitada_en !== null) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Solo se devuelve lo que ya salió de la cocina o de la barra.',
      });
    }
    await contexto.sql`
      update estook.linea_de_cuenta
         set salio_en = null, salio_por = null, servida_en_sala = false,
             vuelve_en = ${contexto.ahora.toISOString()}::timestamptz,
             motivo_de_vuelve = ${entrada.motivo}
       where id = ${linea.id}::uuid
    `;
    if (linea.pase !== null) {
      await contexto.sql`
        update estook.pase set fuera_en = null
         where cuenta_id = ${linea.cuenta_id}::uuid and numero = ${linea.pase}
      `;
    }
    await avisar(contexto, localId, 'devolver_a_cocina', linea.cuenta_id, {
      plato: linea.nombre,
      motivo: entrada.motivo,
    });
    await alPapelSinPararElServicio(contexto, localId, linea.cuenta_id, {
      que: 'vuelve',
      lineaIds: [linea.id],
      motivo: entrada.motivo,
    });
    return { lineaId: linea.id };
  },
});

// ═══ Servido y cambiar un plato (R2 · 2, 0132) ═════════════════════════════════

export const entradaMarcarServido = z
  .object({
    cuenta_id: id,
    /** Lo que se acaba de llevar a la mesa. */
    servidos: z.array(id).max(100).optional(),
    /** Lo marcado servido por la sala sin querer: vuelve a estar pendiente. */
    no_servidos: z.array(id).max(100).optional(),
  })
  .strict()
  .refine((e) => (e.servidos?.length ?? 0) + (e.no_servidos?.length ?? 0) > 0, {
    message: 'Marca lo que acabas de llevar a la mesa.',
    path: ['servidos'],
  });
export type EntradaMarcarServido = z.infer<typeof entradaMarcarServido>;

/**
 * **El camarero marca lo servido** (0132; la pausa del 5-nov, punto 1.2): queda tachado como si
 * lo tachara la cocina, y la cocina lo ve en verde, con quién y «Deshacer». Solo si el local lo
 * tiene encendido, o si eso solo sale en papel (nadie más lo tacha). Lo que ya tachó la cocina
 * entretanto no se toca, ni se queja: en un servicio se cruzan.
 */
export const marcarServido = comando<
  EntradaMarcarServido,
  { servidos: number; noServidos: number }
>({
  nombre: 'marcar_servido',
  entrada: entradaMarcarServido,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const lo = await loServidoDelLocal(contexto, localId);
    const [platos, pases] = await Promise.all([
      losPlatos(contexto, [cuenta.id]),
      losPases(contexto, [cuenta.id]),
    ]);
    const porId = new Map(platos.map((l) => [l.id, l]));
    const marchado = new Map(pases.map((p) => [p.numero, p.marchado_en !== null]));

    const servidos: FilaDeLinea[] = [];
    // Lo que la barra ya tachó y la sala aún no ha llevado (0153): se marca servido sin destachar.
    const listas: FilaDeLinea[] = [];
    for (const lineaId of new Set(entrada.servidos ?? [])) {
      const linea = porId.get(lineaId);
      if (linea === undefined || linea.destino === 'ninguno' || linea.mandada_en === null) {
        throw new FalloDeAplicacion('no_existe', {
          porque: 'Eso no está mandado en esta mesa.',
        });
      }
      if (linea.quitada_en !== null) continue;
      if (linea.salio_en !== null) {
        if (linea.destino === 'barra' && !linea.servida_en_sala) listas.push(linea);
        continue;
      }
      if (!laSalaMarca(lo, linea.destino)) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque:
            'Aquí lo servido lo tacha la cocina. Para que la sala también lo marque, enciéndelo en Ajustes del TPV › Cocina y barra.',
        });
      }
      if (linea.destino === 'cocina' && marchado.get(linea.pase as number) !== true) {
        throw new FalloDeAplicacion('ya_hecho', {
          porque: `«${linea.nombre}» es del ${elNombreDelPase(linea.pase as number)}, que aún no está marchado: márchalo primero.`,
        });
      }
      servidos.push(linea);
    }
    // Deshacer lo suyo: solo lo que marcó la sala. Lo que tachó la cocina, lo destacha ella.
    const noServidos = [...new Set(entrada.no_servidos ?? [])]
      .map((lineaId) => porId.get(lineaId))
      .filter((l): l is FilaDeLinea => l !== undefined && l.servida_en_sala);

    const ahora = contexto.ahora.toISOString();
    if (servidos.length > 0) {
      await contexto.sql`
        update estook.linea_de_cuenta
           set salio_en = ${ahora}::timestamptz, salio_por = ${contexto.personaId}::uuid,
               servida_en_sala = true
         where id = any (${comoLista(servidos.map((l) => l.id))}::text::uuid[])
           and salio_en is null and quitada_en is null
      `;
    }
    if (listas.length > 0) {
      await contexto.sql`
        update estook.linea_de_cuenta
           set salio_por = ${contexto.personaId}::uuid, servida_en_sala = true
         where id = any (${comoLista(listas.map((l) => l.id))}::text::uuid[])
           and salio_en is not null and quitada_en is null and not servida_en_sala
      `;
    }
    if (noServidos.length > 0) {
      await contexto.sql`
        update estook.linea_de_cuenta
           set salio_en = null, salio_por = null, servida_en_sala = false
         where id = any (${comoLista(noServidos.map((l) => l.id))}::text::uuid[])
           and servida_en_sala
      `;
    }
    const losPasesTocados = new Set(
      [...servidos, ...noServidos].flatMap((l) =>
        l.destino === 'cocina' && l.pase !== null ? [l.pase] : [],
      ),
    );
    for (const pase of losPasesTocados) await rehacerElFueraDelPase(contexto, cuenta.id, pase);
    await avisar(contexto, localId, 'marcar_servido', cuenta.id, {
      servidos: [...servidos, ...listas].map((l) => `${String(l.cantidad)} ${l.nombre}`),
      ...(noServidos.length === 0
        ? {}
        : { no_servidos: noServidos.map((l) => `${String(l.cantidad)} ${l.nombre}`) }),
    });
    return { servidos: servidos.length + listas.length, noServidos: noServidos.length };
  },
});

/** El plato que se pide en lugar de otro: como al pedir, sin menú ni pase (son los de antes). */
const elPlatoNuevo = unPlato.omit({ menu_id: true, parte_de: true, pase: true, destino: true });

export const entradaCambiarUnPlato = z
  .object({
    linea_id: id,
    por: elPlatoNuevo,
    /**
     * Si ya estaba hecho, lo dice el camarero (Richi, 5-nov: la cocina está con las manos
     * ocupadas). Solo se pregunta si ya está en marcha y no ha salido.
     */
    estaba_hecho: z.boolean().optional(),
  })
  .strict();
export type EntradaCambiarUnPlato = z.infer<typeof entradaCambiarUnPlato>;

export interface SalidaCambiarUnPlato {
  readonly lineaId: string;
  readonly estabaHecho: boolean;
  /** Cuántos productos de su ficha se han apuntado en merma. */
  readonly aMerma: number;
}

/**
 * **Cambiar un plato** (0132; la pausa del 5-nov, punto 8.1): «quiere bravas en vez de
 * croquetas». **Sin PIN, nunca** (Richi: «hace parar a todos; en un servicio cada segundo es
 * oro»). En un paso:
 *
 *   · **sin mandar**, se cambia sin más
 *   · **ya mandado**, el de antes queda quitado con «Cambio del cliente» y el nuevo va a cocina
 *     en su mismo pase, marcado «CAMBIO · Croquetas → Bravas», con su sonido y en papel
 *   · **si ya estaba hecho** (lo dice el camarero; si ya salió, lo estaba), lo que lleva su
 *     ficha se apunta en merma, «Cambio del cliente»: no se pierde nada
 *
 * La cuenta cambia de precio sola: el de antes ya no cuenta y el nuevo sí. Queda en la
 * auditoría quién lo cambió, de qué a qué y si estaba hecho.
 */
export const cambiarUnPlato = comando<EntradaCambiarUnPlato, SalidaCambiarUnPlato>({
  nombre: 'cambiar_un_plato',
  entrada: entradaCambiarUnPlato,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const linea = await elPlatoDeLaCuenta(contexto, localId, entrada.linea_id);
    if (linea.quitada_en !== null) {
      throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese plato ya está quitado.' });
    }
    if (linea.menu_id !== null) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Un menú no se cambia entero: cambia el plato de dentro que quieran cambiar.',
      });
    }
    await siYaEstaCobrado(contexto, linea.id);
    if (
      entrada.por.plato_id === linea.plato_id &&
      (entrada.por.opciones ?? []).length === 0 &&
      linea.opciones.length === 0
    ) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Es el mismo plato. Para cambiar cómo lo quieren, escríbelo en la nota.',
      });
    }
    const nuevo = {
      ...entrada.por,
      cantidad: entrada.por.cantidad ?? linea.cantidad,
      // El de un menú, en su menú (tiene que estar hoy en él); y en el mismo pase.
      ...(linea.parte_de === null ? {} : { parte_de: linea.parte_de }),
      ...(linea.pase === null ? {} : { pase: linea.pase }),
    };

    // Sin mandar: se cambia sin más, sin que nadie se entere.
    if (linea.mandada_en === null) {
      await pedir.ejecutar(contexto, { cuenta_id: linea.cuenta_id, platos: [nuevo] });
      await contexto.sql`
        delete from estook.linea_de_cuenta where id = ${linea.id}::uuid and mandada_en is null
      `;
      await tocarElServicio(contexto, localId);
      return { lineaId: nuevo.id, estabaHecho: false, aMerma: 0 };
    }

    // Ya mandado. ¿Estaba hecho? Si salió, sí; si su pase aún espera a marchar, no (nadie lo
    // ha empezado); lo del medio lo sabe el camarero, que es quien pregunta en la cocina.
    const pases = await losPases(contexto, [linea.cuenta_id]);
    const suPase = pases.find((p) => p.numero === linea.pase);
    const enMarcha =
      linea.destino === 'barra' ||
      (linea.destino === 'cocina' && suPase !== undefined && suPase.marchado_en !== null);
    let estabaHecho: boolean;
    if (linea.salio_en !== null && linea.destino !== 'ninguno') estabaHecho = true;
    else if (!enMarcha) estabaHecho = false;
    else if (entrada.estaba_hecho === undefined) {
      throw new FalloDeAplicacion('faltan_datos', {
        campos: ['estaba_hecho'],
        porque: '¿Ya estaba hecho? Si lo estaba, va a merma como «cambio del cliente».',
      });
    } else estabaHecho = entrada.estaba_hecho;

    await pedir.ejecutar(contexto, { cuenta_id: linea.cuenta_id, platos: [nuevo] });
    const nueva = (await losPlatos(contexto, [linea.cuenta_id])).find((l) => l.id === nuevo.id);
    if (nueva === undefined) throw new FalloDeAplicacion('no_existe');
    const ahora = contexto.ahora.toISOString();
    const antes = `${String(linea.cantidad)} ${linea.nombre}`;
    await contexto.sql`
      update estook.linea_de_cuenta
         set mandada_en = ${ahora}::timestamptz, mandada_por = ${contexto.personaId}::uuid,
             cambio_de = ${antes}
       where id = ${nueva.id}::uuid
    `;
    if (nueva.destino === 'cocina' && nueva.pase !== null) {
      // En su pase de siempre: si ya estaba marchado, vuelve a «En marcha»; si espera, espera.
      // Un pase que no había (lo de antes era de la barra) sale ya: sustituye a algo mandado.
      await contexto.sql`
        insert into estook.pase (cuenta_id, numero, local_id, marchado_en, marchado_por)
        values (${linea.cuenta_id}::uuid, ${nueva.pase}, ${localId}::uuid,
                ${ahora}::timestamptz, ${contexto.personaId}::uuid)
        on conflict (cuenta_id, numero) do update set fuera_en = null
      `;
    }
    await contexto.sql`
      update estook.linea_de_cuenta
         set quitada_en = ${ahora}::timestamptz, quitada_por = ${contexto.personaId}::uuid,
             motivo_de_quitar = 'Cambio del cliente', cambiada_por = ${nueva.id}::uuid,
             estaba_hecho = ${estabaHecho}
       where id = ${linea.id}::uuid
    `;
    if (linea.destino === 'cocina' && linea.pase !== null && linea.pase !== nueva.pase) {
      await rehacerElFueraDelPase(contexto, linea.cuenta_id, linea.pase);
    }

    const [cuenta] = await lasCuentas(contexto, localId, [linea.cuenta_id]);
    const deLaMesa = cuenta === undefined ? '' : `${elTituloDeLaCuenta(cuenta)} · `;
    const aMerma = estabaHecho
      ? await aMermaLoHecho(contexto, localId, [{ linea, cuantas: linea.cantidad }], {
          motivo: 'cambio_del_cliente',
          donde: `${deLaMesa}Cambiado por ${nueva.nombre}`,
        })
      : 0;

    await avisar(contexto, localId, 'cambiar_un_plato', linea.cuenta_id, {
      de: antes,
      a: `${String(nueva.cantidad)} ${nueva.nombre}`,
      estaba_hecho: estabaHecho,
      ...(aMerma === 0 ? {} : { a_merma: aMerma }),
    });
    // En papel (0218): lo de antes tachado y el nuevo en grande. Si lo de antes lo prepara otro sitio
    // (era de la barra y ahora es de cocina), a ese le sale ANULADO, y a este, una comanda como las
    // demás: tachar lo que nunca tuvo solo confunde. Lo mismo si lo de antes ya había salido.
    if (linea.salio_en === null && linea.destino !== nueva.destino) {
      await alPapelSinPararElServicio(contexto, localId, linea.cuenta_id, {
        que: 'anulado',
        lineaIds: [linea.id],
        motivo: 'Cambio del cliente',
      });
    }
    if (nueva.destino !== 'ninguno' && sustituyeEnSuSitio(linea, nueva)) {
      const platos = await losPlatos(contexto, [linea.cuenta_id]);
      await losCambiosAlPapel(contexto, localId, linea.cuenta_id, [
        {
          sitio: nueva.destino,
          vez: losDeAntesDe(nueva.id, platos).length,
          cambio: {
            que: 'un_plato_por_otro',
            antes,
            ahora: elPlatoDelPapel(nueva),
            alergias: (cuenta?.alergias ?? []).filter(esAlergeno),
          },
        },
      ]);
    } else {
      await alPapelSinPararElServicio(contexto, localId, linea.cuenta_id, {
        que: 'nueva',
        lineaIds: [nueva.id],
      });
    }
    return { lineaId: nueva.id, estabaHecho, aMerma };
  },
});

// ═══ Mandar y marchar ══════════════════════════════════════════════════════════

export interface SalidaMandar {
  readonly aCocina: number;
  readonly aLaBarra: number;
  /** Lo de «Nadie» (el pan, el agua): se sirve tal cual, sin pantalla (T3, 0111). */
  readonly talCual: number;
  /** Los pases que han salido en marcha con esto. */
  readonly salen: readonly number[];
  /** Los que se quedan esperando a que la sala los marche. */
  readonly esperan: readonly number[];
}

/**
 * **Pedir y mandar de una vez** (la pausa del 5-nov; Richi: «las comandas tardan mucho en
 * llegar a cocina»). Con `platos`, lo nuevo se pide aquí mismo, en la misma transacción, con
 * las mismas reglas que `pedir`; antes eran dos órdenes seguidas y la cocina esperaba a las
 * dos. Sin `platos`, como siempre: lo que ya estaba pedido y sin mandar.
 */
export const entradaMandarACocina = z
  .object({ cuenta_id: id, platos: z.array(unPlato).min(1).max(100).optional() })
  .strict();
export type EntradaMandarACocina = z.infer<typeof entradaMandarACocina>;

export const mandarACocina = comando<EntradaMandarACocina, SalidaMandar>({
  nombre: 'mandar_a_cocina',
  entrada: entradaMandarACocina,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // **Sin internet** se guarda en el aparato y sube al volver, una vez (T5 · 2 · 1). Lo
  // que hace lleva la hora a la que llega: es cuando la cocina lo recibe.
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    if (entrada.platos !== undefined) {
      await pedir.ejecutar(contexto, { cuenta_id: entrada.cuenta_id, platos: entrada.platos });
    }
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const salida = await mandarLoQueFalta(contexto, localId, cuenta);
    // **La rápida cobrada sin internet** (0187): su cobro subió antes que esto y la dejó abierta
    // porque no estaba mandada. Ya mandada, se cierra si la cocina no tiene nada que hacer (solo
    // bebidas), lo mismo que habría hecho el cobro con internet.
    await cerrarLaRapidaPagadaSiNoEspera(contexto, localId, cuenta);
    return salida;
  },
});

/**
 * **Lo pedido y sin mandar, a la cocina y a la barra**: lo de «Mandar» de siempre, y lo que hace el
 * cobro de la venta rápida al quedar pagada (0187: primero se cobra, después va a la cocina). Sin
 * nada nuevo, ceros.
 */
export async function mandarLoQueFalta(
  contexto: Contexto,
  localId: string,
  cuenta: Pick<FilaDeCuenta, 'id' | 'por_pases'>,
): Promise<SalidaMandar> {
  const antes = await losPlatos(contexto, [cuenta.id]);
  // El envío no se manda: ni se cocina ni se sirve (0257).
  const porMandar = antes.filter(
    (l) => l.mandada_en === null && l.quitada_en === null && !esLaLineaDeUnSuplemento(l),
  );
  const nada = { aCocina: 0, aLaBarra: 0, talCual: 0, salen: [], esperan: [] };
  if (porMandar.length === 0) return nada;

  // Los pases que ya esperaban la marcha antes de esto: siguen esperando al camarero.
  const yaEsperaban = (await losPases(contexto, [cuenta.id]))
    .filter((p) => p.marchado_en === null)
    .map((p) => p.numero);
  const ahora = contexto.ahora.toISOString();
  const mandadas = await contexto.sql<{ id: string }[]>`
      update estook.linea_de_cuenta
         set mandada_en = ${ahora}::timestamptz, mandada_por = ${contexto.personaId}::uuid
       where cuenta_id = ${cuenta.id}::uuid and mandada_en is null and quitada_en is null
         and id = any (${comoLista(porMandar.map((l) => l.id))}::text::uuid[])
      returning id
    `;
  // **Solo lo que se ha mandado aquí** va al papel (0215): lo que otro mandó un instante antes, ya salió.
  const deVerdad = new Set(mandadas.map((l) => l.id));
  const nuevos = porMandar.filter((l) => deVerdad.has(l.id));
  if (nuevos.length === 0) return nada;
  const pasesNuevos = [
    ...new Set(nuevos.filter((l) => l.destino === 'cocina').map((l) => l.pase as number)),
  ];
  for (const numero of pasesNuevos) {
    // Un plato nuevo en un pase que ya había salido lo devuelve a «En marcha».
    await contexto.sql`
        insert into estook.pase (cuenta_id, numero, local_id)
        values (${cuenta.id}::uuid, ${numero}, ${localId}::uuid)
        on conflict (cuenta_id, numero) do update set fuera_en = null
      `;
  }

  const platos = await losPlatos(contexto, [cuenta.id]);
  const pases = await losPases(contexto, [cuenta.id]);
  const salen = losPasesQueSalenAlMandar(
    platos.map(comoPlatoDeLaMesa),
    pases.map(comoPaseDeLaMesa),
    cuenta.por_pases,
    yaEsperaban,
  );
  for (const numero of salen) {
    await contexto.sql`
        update estook.pase
           set marchado_en = ${ahora}::timestamptz, marchado_por = ${contexto.personaId}::uuid
         where cuenta_id = ${cuenta.id}::uuid and numero = ${numero} and marchado_en is null
      `;
  }
  const esperan = (await losPases(contexto, [cuenta.id]))
    .filter((p) => p.marchado_en === null)
    .map((p) => p.numero);

  const salida = {
    aCocina: nuevos.filter((l) => l.destino === 'cocina').length,
    aLaBarra: nuevos.filter((l) => l.destino === 'barra').length,
    // La línea de un menú tampoco va a ninguna parte, pero no se sirve: se sirven sus platos.
    talCual: nuevos.filter((l) => l.destino === 'ninguno' && l.menu_id === null).length,
    salen,
    esperan,
  };
  await avisar(contexto, localId, 'mandar_a_cocina', cuenta.id, salida);
  // En papel (T5 · 1): lo nuevo, a la cocina y a la barra que trabajan en papel.
  await alPapelSinPararElServicio(contexto, localId, cuenta.id, {
    que: 'nueva',
    lineaIds: nuevos.map((l) => l.id),
  });
  return salida;
}

/**
 * **La venta rápida, por hacer** (0186, 0187): en la barra y para llevar, si queda algo pedido que no
 * ha ido a la cocina (`sinMandar`) y si la cocina lo tiene aún (`porServir`). Las bebidas se dan en
 * el mostrador: no la tienen abierta. Lo del local con la cocina solo en papel tampoco: nadie lo
 * tacharía.
 */
export async function laRapidaPorHacer(
  contexto: Contexto,
  localId: string,
  cuenta: Pick<FilaDeCuenta, 'id' | 'tipo'>,
): Promise<{ readonly sinMandar: boolean; readonly porServir: boolean }> {
  const lineas = await losPlatos(contexto, [cuenta.id]);
  const pendiente = loQueQuedaPorServirEn(lineas, await losPases(contexto, [cuenta.id]));
  const sinMandar = lineas.some(
    (l) => l.quitada_en === null && l.mandada_en === null && !esLaLineaDeUnSuplemento(l),
  );
  const porServir =
    laCocinaLoTieneAun(pendiente) &&
    (cuenta.tipo === 'para_llevar' ||
      !(await loServidoDelLocal(contexto, localId)).cocinaSoloEnPapel);
  return { sinMandar, porServir };
}

/**
 * Cierra una venta rápida pagada entera que ya no espera nada: todo mandado y la cocina sin nada.
 * La mesa no: se libera con «Liberar».
 */
async function cerrarLaRapidaPagadaSiNoEspera(
  contexto: Contexto,
  localId: string,
  cuenta: Pick<FilaDeCuenta, 'id' | 'tipo'>,
): Promise<void> {
  if (cuenta.tipo !== 'barra' && cuenta.tipo !== 'para_llevar') return;
  const lineas = await losPlatos(contexto, [cuenta.id]);
  const lo = await loCobradoDeUna(contexto, cuenta.id);
  if (lo.cobrado <= 0 || loQueQuedaDe(cuenta.tipo, lineas, lo) > 0) return;
  const por = await laRapidaPorHacer(contexto, localId, cuenta);
  if (por.sinMandar || por.porServir) return;
  await contexto.sql`
    update estook.cuenta
       set liberada_en = ${contexto.ahora.toISOString()}::timestamptz,
           liberada_por = ${contexto.personaId}::uuid
     where id = ${cuenta.id}::uuid and liberada_en is null and anulada_en is null
  `;
  await avisar(contexto, localId, 'liberar_mesa', cuenta.id, { al_mandar_lo_pagado: true });
}

export const marchar = comando<{ cuenta_id: string; pase: number }, { pase: number }>({
  nombre: 'marchar',
  entrada: z.object({ cuenta_id: id, pase: z.number().int().min(1).max(9) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // **Sin internet** se guarda en el aparato y sube al volver, una vez (T5 · 2 · 1). Lo
  // que hace lleva la hora a la que llega: es cuando la cocina lo recibe.
  sinConexion: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const marchados = await contexto.sql<{ numero: number }[]>`
      update estook.pase
         set marchado_en = ${contexto.ahora.toISOString()}::timestamptz,
             marchado_por = ${contexto.personaId}::uuid
       where cuenta_id = ${cuenta.id}::uuid and numero = ${entrada.pase} and marchado_en is null
      returning numero
    `;
    if (marchados.length === 0) {
      const existe = await contexto.sql<{ numero: number }[]>`
        select numero from estook.pase where cuenta_id = ${cuenta.id}::uuid and numero = ${entrada.pase}
      `;
      throw new FalloDeAplicacion(existe.length === 0 ? 'no_existe' : 'ya_hecho', {
        porque:
          existe.length === 0
            ? `Esta mesa no tiene nada en ${elNombreDelPase(entrada.pase)}.`
            : `${elNombreDelPase(entrada.pase)} ya está marchado.`,
        // Para el aparato que lo repite (0215): lo que quería ya está hecho, no es un fallo.
        ...(existe.length === 0 ? {} : { yaMarchado: true }),
      });
    }
    await avisar(contexto, localId, 'marchar', cuenta.id, { pase: entrada.pase });
    // En papel (T5 · 1): «¡MARCHA P2!», con lo que falta por salir de ese pase.
    const delPase = (await losPlatos(contexto, [cuenta.id])).filter(
      (l) =>
        l.pase === entrada.pase &&
        l.destino === 'cocina' &&
        l.mandada_en !== null &&
        l.quitada_en === null &&
        l.salio_en === null,
    );
    await alPapelSinPararElServicio(contexto, localId, cuenta.id, {
      que: 'marcha',
      lineaIds: delPase.map((l) => l.id),
    });
    return { pase: entrada.pase };
  },
});

// ═══ La mesa ══════════════════════════════════════════════════════════════════

export const entradaCambiarLaMesa = z
  .object({
    cuenta_id: id,
    personas: z.number().int().min(1).max(99).optional(),
    // Mil, como la base (0186): al juntar dos mesas se juntan sus notas, y se tienen que poder corregir.
    nota_para_cocina: z.string().trim().max(1000).nullable().optional(),
    por_pases: z.boolean().optional(),
  })
  .strict();
export type EntradaCambiarLaMesa = z.infer<typeof entradaCambiarLaMesa>;

export const cambiarLaMesa = comando<EntradaCambiarLaMesa, { cuentaId: string }>({
  nombre: 'cambiar_la_mesa',
  entrada: entradaCambiarLaMesa,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (entrada.por_pases === true && cuenta.tipo === 'para_llevar') {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Lo de llevar sale a la vez: no va por pases.',
      });
    }
    const nota =
      entrada.nota_para_cocina === undefined
        ? cuenta.nota_para_cocina
        : entrada.nota_para_cocina === ''
          ? null
          : entrada.nota_para_cocina;
    await contexto.sql`
      update estook.cuenta
         set personas = ${entrada.personas ?? cuenta.personas},
             nota_para_cocina = ${nota},
             por_pases = ${entrada.por_pases ?? cuenta.por_pases}
       where id = ${cuenta.id}::uuid
    `;
    if (nota !== cuenta.nota_para_cocina) {
      // La nota cambiada, a quien tenga algo por salir (0218), y antes que la marcha de abajo.
      const sitios = losSitiosPorSalir(await losPlatos(contexto, [cuenta.id]));
      if (sitios.length > 0) {
        const yaHabia = losCambiosDe(cuenta.cambios);
        const loSuyo = { antes: cuenta.nota_para_cocina, ahora: nota };
        await guardarLosCambios(contexto, { cuentaId: cuenta.id }, yaHabia, [
          { que: 'nota_de_la_mesa', ...loSuyo, sitios },
        ]);
        await losCambiosAlPapel(
          contexto,
          localId,
          cuenta.id,
          sitios.map((sitio) => ({
            sitio,
            vez: laVez(yaHabia, ['nota_de_la_mesa'], sitio),
            cambio: { que: 'nota_de_la_mesa', ...loSuyo },
          })),
        );
      }
    }
    if (entrada.por_pases === false) {
      // «Marchar todo»: lo que espera, sale ya.
      const marchados = await contexto.sql<{ numero: number }[]>`
        update estook.pase
           set marchado_en = ${contexto.ahora.toISOString()}::timestamptz,
               marchado_por = ${contexto.personaId}::uuid
         where cuenta_id = ${cuenta.id}::uuid and marchado_en is null
        returning numero
      `;
      // Y en papel, como al marchar (0119): con la cocina sin pantalla, si no, no se entera (0216).
      const numeros = new Set(marchados.map((m) => m.numero));
      const salen = (await losPlatos(contexto, [cuenta.id])).filter(
        (l) =>
          l.pase !== null &&
          numeros.has(l.pase) &&
          l.destino === 'cocina' &&
          l.mandada_en !== null &&
          l.quitada_en === null &&
          l.salio_en === null,
      );
      await alPapelSinPararElServicio(contexto, localId, cuenta.id, {
        que: 'marcha',
        lineaIds: salen.map((l) => l.id),
      });
    }
    await avisar(contexto, localId, 'cambiar_la_mesa', cuenta.id, {
      ...(entrada.personas === undefined ? {} : { personas: entrada.personas }),
      ...(entrada.nota_para_cocina === undefined ? {} : { nota_para_cocina: nota }),
      ...(entrada.por_pases === undefined ? {} : { por_pases: entrada.por_pases }),
    });
    return { cuentaId: cuenta.id };
  },
});

export const cambiarDeMesa = comando<{ cuenta_id: string; mesa_id: string }, { cuentaId: string }>({
  nombre: 'cambiar_de_mesa',
  entrada: z.object({ cuenta_id: id, mesa_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.tipo === 'para_llevar') await siNoSePuedeTocar(contexto, localId, cuenta.id);
    const mesa = await contexto.sql<{ nombre: string }[]>`
      select nombre from estook.mesa
       where id = ${entrada.mesa_id}::uuid and local_id = ${localId}::uuid and archivada_en is null
    `;
    if (mesa[0] === undefined) {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa mesa no está en el plano de este local.',
      });
    }
    // Ya está en ella: no cambia nada, y a la cocina no se le dice «de la 4 a la 4».
    if (cuenta.tipo === 'mesa' && cuenta.mesa_id === entrada.mesa_id.toLowerCase()) {
      return { cuentaId: cuenta.id };
    }
    // Lo que se sienta en una mesa ya no se lleva a ninguna casa (0257).
    if (cuenta.tipo === 'para_llevar') {
      await quitarElEnvio(contexto, cuenta.id);
      await quitarElEnvase(contexto, cuenta.id);
    }
    await bloquearLaMesaDelPlano(contexto, entrada.mesa_id);
    const ocupada = await contexto.sql<{ id: string }[]>`
      select id::text as id from estook.cuenta
       where mesa_id = ${entrada.mesa_id}::uuid and liberada_en is null and anulada_en is null
         and id <> ${cuenta.id}::uuid
    `;
    if (ocupada.length > 0) {
      throw new FalloDeAplicacion('ya_hecho', {
        porque: 'Esa mesa está ocupada: para ponerlas juntas, «Juntar mesas».',
      });
    }
    await contexto.sql`
      update estook.cuenta set tipo = 'mesa', mesa_id = ${entrada.mesa_id}::uuid, para_las = null
       where id = ${cuenta.id}::uuid
    `;
    // **La mesa cambia de sitio con algo por salir** (0218): «4 → 7», a quien lo está haciendo.
    const sitios = losSitiosPorSalir(await losPlatos(contexto, [cuenta.id]));
    if (sitios.length > 0) {
      const yaHabia = losCambiosDe(cuenta.cambios);
      const antes = elTituloDeLaCuenta(cuenta);
      const ahora = elTituloDeLaCuenta({ tipo: 'mesa', mesa: mesa[0].nombre, nombre: null });
      await guardarLosCambios(contexto, { cuentaId: cuenta.id }, yaHabia, [
        { que: 'mesa', antes, ahora, sitios },
      ]);
      await losCambiosAlPapel(
        contexto,
        localId,
        cuenta.id,
        sitios.map((sitio) => ({
          sitio,
          vez: laVez(yaHabia, ['mesa'], sitio),
          cambio: { que: 'mesa', antes, ahora },
        })),
      );
    }
    await avisar(contexto, localId, 'cambiar_de_mesa', cuenta.id, {
      de: cuenta.mesa,
      a: mesa[0].nombre,
    });
    return { cuentaId: cuenta.id };
  },
});

/** Las dos notas en una, sin repetir la que es igual y sin pasarse de lo que cabe (0186). */
function lasDosNotas(una: string | null, otra: string | null): string | null {
  const notas = [una, otra].filter((n): n is string => n !== null && n.trim() !== '');
  return notas.length === 0 ? null : [...new Set(notas)].join(' · ').slice(0, 1000);
}

/**
 * **Lo que cambia en la cocina al juntar** (0218): lo que tenía por salir la otra va ahora a esta mesa
 * («4 → 7»), y una alergia que solo era de una de las dos es nueva para los platos de la otra. A lo que ya
 * era de esta mesa no le cambia el sitio, y no se avisa.
 */
async function losCambiosDeJuntar(
  contexto: Contexto,
  localId: string,
  queda: FilaDeCuenta,
  otra: FilaDeCuenta,
  porSalir: readonly FilaDeLinea[],
): Promise<void> {
  const deLaOtra = porSalir.filter((l) => l.cuenta_id === otra.id);
  const antes = elTituloDeLaCuenta(otra);
  const ahora = elTituloDeLaCuenta(queda);
  const yaHabia = losCambiosDe(queda.cambios);
  const lasDos = enSuOrden([...queda.alergias, ...otra.alergias]);
  const conAlergia = SITIOS.flatMap((sitio) => {
    const suyos = porSalir.filter((l) => l.destino === sitio);
    const nuevas = lasDos.filter((a) =>
      suyos.some((l) => !(l.cuenta_id === otra.id ? otra : queda).alergias.includes(a)),
    );
    return nuevas.length === 0 ? [] : [{ sitio, nuevas, suyos }];
  });
  const sitios = losSitiosPorSalir(deLaOtra);
  await guardarLosCambios(contexto, { cuentaId: queda.id }, yaHabia, [
    ...(sitios.length === 0
      ? []
      : [{ que: 'junta' as const, antes, ahora, sitios, lineas: deLaOtra.map((l) => l.id) }]),
    ...conAlergia.map(({ sitio, nuevas }) => ({
      que: 'alergia' as const,
      antes: lasDos.filter((a) => !nuevas.includes(a)),
      ahora: lasDos,
      sitios: [sitio],
    })),
  ]);
  await losCambiosAlPapel(contexto, localId, queda.id, [
    ...sitios.map((sitio) => ({ sitio, vez: 1, cambio: { que: 'mesa' as const, antes, ahora } })),
    ...conAlergia.map(({ sitio, nuevas, suyos }) => ({
      sitio,
      vez: laVez(yaHabia, ['alergia'], sitio),
      cambio: laAlergiaNueva(nuevas, suyos),
    })),
  ]);
}

export const juntarMesas = comando<{ cuenta_id: string; con: string }, { cuentaId: string }>({
  nombre: 'juntar_mesas',
  entrada: z.object({ cuenta_id: id, con: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    if (entrada.cuenta_id === entrada.con) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: 'Elige otra mesa para juntarla con esta.',
      });
    }
    // Lo que otro esté mandando a una de las dos entra antes, o se le dice que ya no está abierta.
    await bloquearLasCuentas(contexto, localId, [entrada.cuenta_id, entrada.con]);
    const queda = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const otra = await laCuentaAbierta(contexto, localId, entrada.con);
    await siNoSePuedeTocar(contexto, localId, queda.id);
    await siNoSePuedeTocar(contexto, localId, otra.id);
    // **Lo cobrado se queda en su cuenta** (0167): antes, juntar se llevaba los platos ya pagados de
    // la otra, y aquí salían otra vez por cobrar. Una mesa con algo cobrado o con efectivo esperando
    // en la caja no se junta a otra: se junta la otra a ella.
    const conCobros = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ si: boolean }[]>`
        select exists (select 1 from estook.cobro where cuenta_id = ${otra.id}::uuid)
            or exists (select 1 from estook.cobro_pendiente
                        where cuenta_id = ${otra.id}::uuid and cobro_id is null and quitado_en is null)
           as si
      `,
    );
    if (conCobros[0]?.si === true) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `${elTituloDeLaCuenta(otra)} ya tiene algo cobrado: júntala al revés, esta a ${elTituloDeLaCuenta(otra)}.`,
      });
    }

    // Dos pedidos juntos salen en un viaje: el envío de la otra no se suma al de esta (0257).
    await quitarElEnvio(contexto, otra.id);
    // El envase, con lo que lleven las dos: el de la otra se quita, y el de esta se cuenta otra vez (0265).
    await quitarElEnvase(contexto, otra.id);

    // Los pases de la otra se juntan con los de esta: el marchado antes y el «fuera» se
    // rehace con lo que llega.
    const deLaOtra = await losPases(contexto, [otra.id]);
    const antes = await losPases(contexto, [queda.id, otra.id]);
    const deLasDos = await losPlatos(contexto, [queda.id, otra.id]);
    const esperaban = deLasDos.filter(
      (l) =>
        l.destino === 'cocina' &&
        l.mandada_en !== null &&
        l.quitada_en === null &&
        l.salio_en === null &&
        antes.some(
          (p) => p.cuenta_id === l.cuenta_id && p.numero === l.pase && p.marchado_en === null,
        ),
    );
    for (const pase of deLaOtra) {
      await contexto.sql`
        insert into estook.pase (cuenta_id, numero, local_id, marchado_en, marchado_por)
        values (${queda.id}::uuid, ${pase.numero}, ${localId}::uuid, ${pase.marchado_en}::timestamptz, null)
        on conflict (cuenta_id, numero) do update
           set marchado_en = coalesce(
                 least(estook.pase.marchado_en, excluded.marchado_en),
                 estook.pase.marchado_en, excluded.marchado_en),
               fuera_en = null
      `;
    }
    await contexto.sql`
      update estook.linea_de_cuenta set cuenta_id = ${queda.id}::uuid
       where cuenta_id = ${otra.id}::uuid
    `;
    await ponerAlDiaElEnvase(contexto, localId, queda, false);
    // Si lo de las dos en un pase ya había salido, el pase ha salido: si no, la sala no recibiría el
    // aviso de marchar el siguiente (0216).
    for (const pase of deLaOtra) await rehacerElFueraDelPase(contexto, queda.id, pase.numero);
    // La alergia de las dos se queda en la que queda (0117): nadie la tiene que marcar otra vez.
    await contexto.sql`
      insert into estook.alergeno_de_la_cuenta (cuenta_id, local_id, alergeno, marcado_por, marcado_en)
      select ${queda.id}::uuid, local_id, alergeno, marcado_por, marcado_en
        from estook.alergeno_de_la_cuenta where cuenta_id = ${otra.id}::uuid
      on conflict (cuenta_id, alergeno) do nothing
    `;
    // Y la nota para cocina de las dos (0218): la de la otra se perdía con ella.
    const nota = lasDosNotas(queda.nota_para_cocina, otra.nota_para_cocina);
    if (nota !== queda.nota_para_cocina) {
      await contexto.sql`
        update estook.cuenta set nota_para_cocina = ${nota} where id = ${queda.id}::uuid
      `;
    }
    await contexto.sql`
      update estook.cuenta
         set personas = coalesce(${queda.personas}::smallint, 0) + coalesce(${otra.personas}::smallint, 0)
       where id = ${queda.id}::uuid and (${queda.personas}::smallint is not null or ${otra.personas}::smallint is not null)
    `;
    await contexto.sql`
      update estook.cuenta
         set unida_a = ${queda.id}::uuid,
             liberada_en = ${contexto.ahora.toISOString()}::timestamptz,
             liberada_por = ${contexto.personaId}::uuid
       where id = ${otra.id}::uuid
    `;
    await losCambiosDeJuntar(contexto, localId, queda, otra, deLasDos.filter(estaPorSalir));
    await avisar(contexto, localId, 'juntar_mesas', queda.id, { con: otra.mesa ?? otra.nombre });
    // Lo que esperaba y se pone en marcha con lo de la otra también sale en papel, como al marchar.
    const enMarcha = new Set(
      (await losPases(contexto, [queda.id]))
        .filter((p) => p.marchado_en !== null)
        .map((p) => p.numero),
    );
    await alPapelSinPararElServicio(contexto, localId, queda.id, {
      que: 'marcha',
      lineaIds: esperaban.filter((l) => l.pase !== null && enMarcha.has(l.pase)).map((l) => l.id),
    });
    return { cuentaId: queda.id };
  },
});

export const pasarAOtroCamarero = comando<
  { cuenta_ids: string[]; camarero_id: string },
  { pasadas: number }
>({
  nombre: 'pasar_a_otro_camarero',
  entrada: z.object({ cuenta_ids: z.array(id).min(1).max(100), camarero_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const quien = await contexto.sql<{ nivel: string | null; nombre: string }[]>`
      select estook.nivel_de_permiso(p.id, ${localId}::uuid, 'accion.tomar_nota')::text as nivel, p.nombre
        from estook.persona p
       where p.id = ${entrada.camarero_id}::uuid
         and p.id in (select estook.quien_lleva_el_servicio(${localId}::uuid))
    `;
    if (quien[0] === undefined || quien[0].nivel !== 'ver_y_editar') {
      throw new FalloDeAplicacion('no_existe', {
        porque: 'Esa persona no toma nota en este local.',
      });
    }
    let pasadas = 0;
    await bloquearLasCuentas(contexto, localId, entrada.cuenta_ids);
    for (const cuentaId of entrada.cuenta_ids) {
      const cuenta = await laCuentaAbierta(contexto, localId, cuentaId);
      // **Cualquier camarero se queda o pasa cualquier mesa**, con su rastro (0107, punto
      // 12: el control de toda la sala; Roles 1.12). Hasta T2, el camarero solo las suyas.
      if (cuenta.camarero_id === entrada.camarero_id) continue;
      await contexto.sql`
        update estook.cuenta set camarero_id = ${entrada.camarero_id}::uuid where id = ${cuenta.id}::uuid
      `;
      await apuntarEnLaMesa(contexto, 'pasar_a_otro_camarero', cuenta.id, localId, {
        de: cuenta.camarero,
        a: quien[0].nombre,
      });
      pasadas += 1;
    }
    if (pasadas > 0) await tocarElServicio(contexto, localId);
    return { pasadas };
  },
});

export const entradaLiberarMesa = z
  .object({
    cuenta_id: id,
    /**
     * **«Ya está servido · liberar»** (0170): lo que la sala puede marcar servido (las bebidas, y la
     * cocina si la sala lo marca en este local) se marca servido, y la mesa se libera. No vale con
     * algo sin mandar o un pase sin marchar: eso no puede estar en la mesa.
     */
    ya_servido: z.boolean().optional(),
    /**
     * **«Liberar igualmente»** (0170), y qué hace la cocina con lo que falta: `sigue` (se lo llevan:
     * los pases que esperan se marchan) o `anula` (ya no lo quieren: «ANULADO · mesa liberada» en
     * papel y su tarjeta a «Acabados»). Lo sin mandar se quita siempre.
     */
    con_lo_pendiente: z.enum(['sigue', 'anula']).optional(),
  })
  .strict()
  .refine((e) => !(e.ya_servido === true && e.con_lo_pendiente !== undefined), {
    message: 'O está servido, o se libera con lo pendiente.',
    path: ['con_lo_pendiente'],
  });
export type EntradaLiberarMesa = z.infer<typeof entradaLiberarMesa>;

/**
 * **Liberar la mesa** (0167): queda libre, sin ningún ticket (el ticket es de cada cobro). Nunca con
 * algo por cobrar ni con efectivo esperando en la caja.
 *
 * **Con algo por servir, pregunta** (Richi, 7-dic: «hay platos pendientes, ¿seguro que desea liberar
 * la mesa?», 0170): sin decir qué hacer con ello, no libera y devuelve la lista para el aviso. Lo
 * exige aquí, en el servidor, para que no se salte desde otro aparato ni con un TPV de antes.
 */
export const liberarMesa = comando<EntradaLiberarMesa, { cuentaId: string }>({
  nombre: 'liberar_mesa',
  entrada: entradaLiberarMesa,
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    // Bloqueada, como al cobrar: nadie la cobra a la vez que se libera.
    await contexto.sql`
      select id from estook.cuenta
       where id = ${entrada.cuenta_id}::uuid and local_id = ${localId}::uuid
       for update
    `;
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const [platos, pases] = await Promise.all([
      losPlatos(contexto, [cuenta.id]),
      losPases(contexto, [cuenta.id]),
    ]);
    // **Nunca con algo por cobrar** (0167; Richi, 6-dic). Lo que no se ha mandado no cuenta: no
    // está en la cuenta. Si se fueron sin pagar, la anula un jefe, con su motivo.
    const queda = loQueQuedaDe(cuenta.tipo, platos, await loCobradoDeUna(contexto, cuenta.id));
    if (queda > 0) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque: `Quedan ${enEurosConSimbolo(queda)} por cobrar: cóbralos antes de liberarla. Si se fueron sin pagar, la anula un jefe, con su motivo.`,
      });
    }
    const esperan = await enNombreDelSistema(
      contexto,
      () => contexto.sql<{ si: boolean }[]>`
        select exists (select 1 from estook.cobro_pendiente
                        where cuenta_id = ${cuenta.id}::uuid and cobro_id is null and quitado_en is null)
           as si
      `,
    );
    if (esperan[0]?.si === true) {
      throw new FalloDeAplicacion('faltan_datos', {
        porque:
          'Esta mesa tiene efectivo pendiente en la caja: cóbralo allí, o quítalo, antes de liberarla.',
      });
    }

    // **Lo que queda por servir** (0170), con la misma regla que el aviso del TPV.
    const pendiente = loQueQuedaPorServirEn(platos, pases);
    const ahora = contexto.ahora.toISOString();
    const vivos = platos.filter((l) => l.quitada_en === null && l.destino !== 'ninguno');
    if (entrada.ya_servido === true && quedaAlgoPorServir(pendiente)) {
      if (pendiente.sinMandar > 0 || pendiente.porMarchar.length > 0) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque:
            'Hay algo sin mandar o un pase sin marchar: eso no puede estar servido. Libérala igualmente, o márchalo.',
          pendiente: loQueQuedaEnPalabras(pendiente),
        });
      }
      const lo = await loServidoDelLocal(contexto, localId);
      const deCocina = vivos.filter(
        (l) => l.destino === 'cocina' && l.mandada_en !== null && l.salio_en === null,
      );
      if (deCocina.length > 0 && !laSalaMarca(lo, 'cocina')) {
        throw new FalloDeAplicacion('sin_permiso', {
          porque:
            'Aquí lo de la cocina lo tacha la cocina: espera a que salga, o libérala igualmente.',
          pendiente: loQueQuedaEnPalabras(pendiente),
        });
      }
      const sinSalir = vivos.filter((l) => l.mandada_en !== null && l.salio_en === null);
      const tachadas = vivos.filter(
        (l) => l.destino === 'barra' && l.salio_en !== null && !l.servida_en_sala,
      );
      if (sinSalir.length > 0) {
        await contexto.sql`
          update estook.linea_de_cuenta
             set salio_en = ${ahora}::timestamptz, salio_por = ${contexto.personaId}::uuid,
                 servida_en_sala = true
           where id = any (${comoLista(sinSalir.map((l) => l.id))}::text::uuid[])
             and salio_en is null and quitada_en is null
        `;
      }
      if (tachadas.length > 0) {
        await contexto.sql`
          update estook.linea_de_cuenta
             set salio_por = ${contexto.personaId}::uuid, servida_en_sala = true
           where id = any (${comoLista(tachadas.map((l) => l.id))}::text::uuid[])
             and salio_en is not null and quitada_en is null and not servida_en_sala
        `;
      }
    } else if (quedaAlgoPorServir(pendiente)) {
      if (entrada.con_lo_pendiente === undefined) {
        throw new FalloDeAplicacion('faltan_datos', {
          porque: `${elTituloDeLaCuenta(cuenta)} tiene cosas por servir: ${loQueQuedaEnPalabras(pendiente).join(', ')}. ¿Seguro que quieres liberarla?`,
          pendiente: loQueQuedaEnPalabras(pendiente),
        });
      }
      // Lo sin mandar no ha ido a ningún sitio ni se ha cobrado: se quita, con su motivo.
      const sinMandar = vivos.filter((l) => l.mandada_en === null && !esLaLineaDeUnSuplemento(l));
      if (sinMandar.length > 0) {
        await contexto.sql`
          update estook.linea_de_cuenta
             set quitada_en = ${ahora}::timestamptz, quitada_por = ${contexto.personaId}::uuid,
                 motivo_de_quitar = 'Se liberó la mesa sin mandarlo'
           where id = any (${comoLista(sinMandar.map((l) => l.id))}::text::uuid[])
             and mandada_en is null and quitada_en is null
        `;
      }
      if (entrada.con_lo_pendiente === 'sigue') {
        // **Que la cocina lo siga** (se lo llevan): los pases que esperan se marchan, con su papel.
        const numeros = pendiente.porMarchar.map((p) => p.pase);
        if (numeros.length > 0) {
          await contexto.sql`
            update estook.pase
               set marchado_en = ${ahora}::timestamptz, marchado_por = ${contexto.personaId}::uuid
             where cuenta_id = ${cuenta.id}::uuid and marchado_en is null
               and numero = any (${comoLista(numeros.map(String))}::text::int[])
          `;
          await alPapelSinPararElServicio(contexto, localId, cuenta.id, {
            que: 'marcha',
            lineaIds: vivos
              .filter(
                (l) =>
                  l.destino === 'cocina' &&
                  l.mandada_en !== null &&
                  l.salio_en === null &&
                  numeros.includes(l.pase as number),
              )
              .map((l) => l.id),
          });
        }
      } else {
        // **Que la cocina lo anule** (ya no lo quieren): su tarjeta a «Acabados» y, en papel,
        // «ANULADO · mesa liberada». La cuenta no se anula: está cobrada. Si pagaron algo que no se
        // sirvió, se devuelve desde Tickets.
        await contexto.sql`
          update estook.cuenta set cocina_la_deja_en = ${ahora}::timestamptz
           where id = ${cuenta.id}::uuid
        `;
        await alPapelSinPararElServicio(contexto, localId, cuenta.id, {
          que: 'anulado',
          lineaIds: vivos
            .filter((l) => l.mandada_en !== null && l.salio_en === null)
            .map((l) => l.id),
          motivo: 'Mesa liberada',
          quien: await elNombreDeQuien(contexto),
        });
      }
    }
    // **Liberar no hace ningún ticket** (0167): el ticket es de cada cobro, y ya está hecho. La mesa
    // solo deja de estar ocupada.
    await contexto.sql`
      update estook.cuenta
         set liberada_en = ${ahora}::timestamptz,
             liberada_por = ${contexto.personaId}::uuid
       where id = ${cuenta.id}::uuid
    `;
    // En el historial de la mesa, lo que quedaba y qué se hizo con ello (0170).
    await avisar(
      contexto,
      localId,
      'liberar_mesa',
      cuenta.id,
      quedaAlgoPorServir(pendiente)
        ? {
            quedaba: loQueQuedaEnPalabras(pendiente),
            ...(entrada.ya_servido === true ? { yaServido: true } : {}),
            ...(entrada.con_lo_pendiente === undefined ? {} : { cocina: entrada.con_lo_pendiente }),
          }
        : {},
    );
    return { cuentaId: cuenta.id };
  },
});

export const entradaAnularMesa = z
  .object({
    cuenta_id: id,
    motivo: z.string().trim().min(3).max(300),
    /** De lo mandado y sin cobrar, cuánto estaba hecho (0199, 27). */
    hechas: loQueEstabaHecho,
  })
  .strict();
export type EntradaAnularMesa = z.infer<typeof entradaAnularMesa>;

export const anularMesa = comando<EntradaAnularMesa, { cuentaId: string; aMerma: number }>({
  nombre: 'anular_mesa',
  entrada: entradaAnularMesa,
  exige: 'accion.quitar_de_cocina',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    // El que ya salió con su ticket se anula al volver, que también corrige el ticket (0255).
    await siYaSalioNoSeToca(contexto, localId, entrada.cuenta_id);
    return anularLaCuenta(contexto, localId, entrada);
  },
});

/** `anular_mesa`, por dentro. También lo usa lo que volvió sin entregar (0255). */
export async function anularLaCuenta(
  contexto: Contexto,
  localId: string,
  entrada: EntradaAnularMesa,
): Promise<{ cuentaId: string; aMerma: number }> {
  const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
  // Lo que está en cocina o en la barra sin salir: sale ANULADO en papel (T5 · 1).
  const mandadas = (await losPlatos(contexto, [cuenta.id])).filter(
    (l) => l.mandada_en !== null && l.quitada_en === null,
  );
  const enMarcha = mandadas.filter((l) => l.salio_en === null);
  // **Lo ya cobrado no**: eso baja con su cobro, y contaría dos veces.
  const cobradas = await lasYaCobradas(contexto, cuenta.id);
  const hecho = loHechoDe(
    mandadas.filter((l) => !cobradas.has(l.id) && !cobradas.has(l.parte_de ?? '')),
    entrada.hechas,
  );
  const aMerma = await aMermaLoHecho(contexto, localId, hecho, {
    motivo: 'hecho_y_no_cobrado',
    donde: `${elTituloDeLaCuenta(cuenta)}, anulada`,
  });
  await contexto.sql`
      update estook.cuenta
         set anulada_en = ${contexto.ahora.toISOString()}::timestamptz,
             anulada_por = ${contexto.personaId}::uuid,
             motivo_de_anular = ${entrada.motivo}
       where id = ${cuenta.id}::uuid
    `;
  // Si lo pagó en la web, su dinero se suelta o se devuelve, justo después (0267).
  await atenderElPagoDeLaCuenta(contexto, cuenta.id);
  await avisar(contexto, localId, 'anular_mesa', cuenta.id, {
    motivo: entrada.motivo,
    ...loHechoParaElHistorial(hecho),
  });
  await alPapelSinPararElServicio(contexto, localId, cuenta.id, {
    que: 'anulado',
    lineaIds: enMarcha.map((l) => l.id),
    motivo: entrada.motivo,
    quien: null,
  });
  return { cuentaId: cuenta.id, aMerma };
}

// ═══ Lo que la sala le dice a la cocina, y al revés (0116) ═══════════════════════

/** **«Tienen prisa»**: la tarjeta sube arriba en cocina, con su franja y su sonido. */
export const cambiarLaPrisa = comando<
  { cuenta_id: string; con_prisa: boolean },
  { conPrisa: boolean }
>({
  nombre: 'cambiar_la_prisa',
  entrada: z.object({ cuenta_id: id, con_prisa: z.boolean() }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.con_prisa === entrada.con_prisa) return { conPrisa: cuenta.con_prisa };
    await contexto.sql`
      update estook.cuenta set con_prisa = ${entrada.con_prisa} where id = ${cuenta.id}::uuid
    `;
    await avisar(contexto, localId, 'cambiar_la_prisa', cuenta.id, {
      con_prisa: entrada.con_prisa,
    });
    return { conPrisa: entrada.con_prisa };
  },
});

/** **«Ya voy»**: el camarero ha visto que la cocina le llama, y se quita el aviso. */
export const yaVoy = comando<{ cuenta_id: string }, { cuentaId: string }>({
  nombre: 'ya_voy',
  entrada: z.object({ cuenta_id: id }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // Decirlo dos veces es lo mismo.
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    if (cuenta.cocina_llama_en === null) return { cuentaId: cuenta.id };
    await contexto.sql`
      update estook.cuenta set cocina_llama_en = null where id = ${cuenta.id}::uuid
    `;
    await avisar(contexto, localId, 'ya_voy', cuenta.id, {});
    return { cuentaId: cuenta.id };
  },
});

/**
 * **La alergia de la mesa** (T4 · 2, decisión 0117; Anexo 3.2): los alérgenos que la mesa no
 * puede tomar, de los catorce. Se dice la lista entera: lo que no está, se quita. Al pedir algo
 * que lo lleva, la sala avisa; y en cocina y en la barra sale en rojo, sin confirmar nada.
 */
export const cambiarLasAlergias = comando<
  {
    cuenta_id: string;
    alergenos: (typeof ALERGENOS)[number][];
    guardar_en_su_ficha?: boolean | undefined;
  },
  { alergias: string[] }
>({
  nombre: 'cambiar_las_alergias',
  entrada: z
    .object({
      cuenta_id: id,
      alergenos: z.array(z.enum(ALERGENOS)).max(ALERGENOS.length),
      /**
       * **Guardarlas en la ficha de su cliente** (la Ampliación 5 · 3): solo si la mesa es de una reserva
       * y **el cliente ha dicho que sí** (son datos de salud, RGPD art. 9; Richi, 26-nov). La próxima vez
       * pasan solas a la mesa. Se añaden; quitar una de la ficha se hace en la ficha.
       */
      guardar_en_su_ficha: z.boolean().optional(),
    })
    .strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',
  // Se recuerda, como lo demás de la sala: un reintento con la lista de antes no deshace un
  // cambio de después.

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cuenta = await laCuentaAbierta(contexto, localId, entrada.cuenta_id);
    const nuevas = enSuOrden(entrada.alergenos);
    if (entrada.guardar_en_su_ficha === true && nuevas.length > 0) {
      await contexto.sql`
        update estook.cliente_del_local c
           set alergenos = array(
                 select al.codigo from estook.alergeno al
                  where al.codigo = any (c.alergenos || ${comoLista(nuevas)}::text::text[])
                  order by al.orden
               )
          from estook.cuenta cu
          join estook.reserva r on r.id = cu.reserva_id
         where cu.id = ${cuenta.id}::uuid and c.id = r.cliente_id and c.local_id = ${localId}::uuid
      `;
    }
    if (nuevas.join() === cuenta.alergias.join()) return { alergias: nuevas };
    await contexto.sql`
      delete from estook.alergeno_de_la_cuenta
       where cuenta_id = ${cuenta.id}::uuid
         and not (alergeno = any (${comoLista(nuevas)}::text::text[]))
    `;
    await contexto.sql`
      insert into estook.alergeno_de_la_cuenta (cuenta_id, local_id, alergeno, marcado_por, marcado_en)
      select ${cuenta.id}::uuid, ${localId}::uuid, a, ${contexto.personaId}::uuid,
             ${contexto.ahora.toISOString()}::timestamptz
        from unnest(${comoLista(nuevas)}::text::text[]) as a
      on conflict (cuenta_id, alergeno) do nothing
    `;
    // **Dicha después de pedir** (0218): a quien tenga algo por salir, con los platos que la llevan.
    const porSalir = await loPorSalirDe(contexto, cuenta.id);
    const sitios = losSitiosPorSalir(porSalir);
    if (sitios.length > 0) {
      const yaHabia = losCambiosDe(cuenta.cambios);
      await guardarLosCambios(contexto, { cuentaId: cuenta.id }, yaHabia, [
        { que: 'alergia', antes: cuenta.alergias, ahora: nuevas, sitios },
      ]);
      await losCambiosAlPapel(
        contexto,
        localId,
        cuenta.id,
        sitios.flatMap((sitio) =>
          loQueCambiaDeLaAlergia(
            cuenta.alergias,
            nuevas,
            porSalir.filter((l) => l.destino === sitio),
          ).map((cambio) => ({ sitio, vez: laVez(yaHabia, ['alergia'], sitio), cambio })),
        ),
      );
    }
    await avisar(contexto, localId, 'cambiar_las_alergias', cuenta.id, {
      antes: cuenta.alergias,
      ahora: nuevas,
    });
    return { alergias: nuevas };
  },
});
