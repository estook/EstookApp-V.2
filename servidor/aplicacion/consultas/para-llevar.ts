import { z } from 'zod';
import {
  MINUTOS_DEL_AMBAR_PARA_LLEVAR,
  MINUTOS_DE_PREPARACION,
  lasCifrasDelTelefono,
  laHoraDeSalida,
  type ComoSeLleva,
} from '@estook/dominio';
import { consulta, type Contexto } from '../contrato.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elLocalDelServicio, laJornadaDeHoy, type FilaDeLinea } from '../sala.ts';
import { lasCuentasAbiertasEnElPlano } from './sala.ts';

/**
 * **Para llevar** (M29 · 1 · 1; decisiones 0180 y 0181): el tablero de lo que sale del local.
 *
 *   lo_de_llevar          lo que se hace (con lo programado), lo que espera a que lo recojan y lo que
 *                         ya salió hoy, con los minutos del local
 *   el_cliente_de_llevar  quién es ese teléfono en este local, para «Usar» su nombre y su dirección
 *   las_integraciones     Ajustes › Integraciones: el tiempo de preparación, el ámbar y las plataformas
 *
 * Siempre del local de la sesión: un pedido o un cliente de otro local no sale nunca.
 */

/** Los dos minutos de Para llevar, de los ajustes del TPV; sin fila, los de fábrica. */
export interface LosMinutosDeLlevar {
  readonly preparacion: number;
  readonly ambar: number;
}

export async function losMinutosDeLlevar(
  contexto: Contexto,
  localId: string,
): Promise<LosMinutosDeLlevar> {
  // De la fila entera (`to_jsonb`): con la API desplegada antes de migrar, los de fábrica (lección 225).
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<
      { fila: { minutos_de_preparacion?: number; minutos_del_ambar_para_llevar?: number } }[]
    >`
      select to_jsonb(a) as fila from estook.ajustes_del_tpv a where a.local_id = ${localId}::uuid
    `,
  );
  const fila = filas[0]?.fila;
  return {
    preparacion: fila?.minutos_de_preparacion ?? MINUTOS_DE_PREPARACION,
    ambar: fila?.minutos_del_ambar_para_llevar ?? MINUTOS_DEL_AMBAR_PARA_LLEVAR,
  };
}

export type FormaPrevista = 'efectivo' | 'tarjeta' | 'bizum';

export interface PlatoParaLlevar {
  readonly nombre: string;
  readonly cantidad: number;
  readonly opciones: readonly string[];
  readonly nota: string | null;
}

export interface PedidoParaLlevar {
  readonly cuentaId: string;
  readonly nombre: string | null;
  readonly como: ComoSeLleva;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly nota: string | null;
  readonly formaPrevista: FormaPrevista | null;
  /** Con cuánto paga en efectivo, en céntimos; nulo si justo o no paga en efectivo. */
  readonly pagaCon: number | null;
  readonly abiertoEn: string;
  /** Cuándo se mandó a cocina lo primero; nulo si aún no se ha mandado nada. */
  readonly mandadoEn: string | null;
  /** Programado (0121): la hora a la que lo quiere el cliente. */
  readonly paraLas: string | null;
  /** A qué hora tiene que salir: la programada, o la de mandarlo más el tiempo de preparación. */
  readonly saleALas: string;
  /** Listo: lo dio por listo la sala, o la cocina tachó todo lo suyo. */
  readonly listo: boolean;
  readonly listoEn: string | null;
  readonly platos: readonly PlatoParaLlevar[];
  readonly unidades: number;
  readonly totalCentimos: number;
  readonly pendienteCentimos: number;
  readonly pagada: boolean;
}

export interface PedidoQueSalio {
  readonly cuentaId: string;
  readonly nombre: string | null;
  readonly como: ComoSeLleva;
  readonly salioEn: string;
  readonly totalCentimos: number;
}

export interface SalidaLoDeLlevar {
  readonly minutosDePreparacion: number;
  readonly minutosDelAmbar: number;
  /** Lo que se hace, y lo programado que aún no le toca: el aparato los separa con su reloj. */
  readonly enMarcha: readonly PedidoParaLlevar[];
  /** Listo, esperando a que lo recojan o a que vuelva el repartidor para cobrarlo. */
  readonly listos: readonly PedidoParaLlevar[];
  /** Lo que ya salió hoy, lo último primero (como mucho ocho). */
  readonly salieron: readonly PedidoQueSalio[];
  readonly salieronHoy: number;
  /** La hora del servidor al leer (0171): el aparato cuenta los minutos con ella. */
  readonly leidoEn: string;
}

interface FilaDeEntrega {
  cuenta_id: string;
  como: ComoSeLleva;
  telefono: string | null;
  direccion: string | null;
  piso: string | null;
  nota: string | null;
  forma_prevista: FormaPrevista | null;
  paga_con: number | null;
  lista_en: string | null;
}

async function lasEntregas(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
): Promise<Map<string, FilaDeEntrega>> {
  if (ids.length === 0) return new Map();
  const filas = await contexto.sql<FilaDeEntrega[]>`
    select cuenta_id::text as cuenta_id, como, telefono, direccion, piso, nota, forma_prevista, paga_con,
           to_char(lista_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as lista_en
      from estook.entrega_de_la_cuenta
     where local_id = ${localId}::uuid and cuenta_id = any (${`{${ids.join(',')}}`}::uuid[])
  `;
  return new Map(filas.map((f) => [f.cuenta_id, f]));
}

/**
 * **Listo por las pantallas**: todo lo de cocina tachado o, si no lleva comida, todo lo de la barra.
 * Lo que no ha salido del aparato no cuenta: sin nada mandado, no está listo.
 */
function listoPorLasPantallas(platos: readonly FilaDeLinea[]): boolean {
  const mandados = platos.filter(
    (l) => l.quitada_en === null && l.mandada_en !== null && l.destino !== 'ninguno',
  );
  const deCocina = mandados.filter((l) => l.destino === 'cocina');
  const losQueMandan = deCocina.length > 0 ? deCocina : mandados;
  return losQueMandan.length > 0 && losQueMandan.every((l) => l.salio_en !== null);
}

function lasHorasMasAntigua(horas: readonly (string | null)[]): string | null {
  return horas.filter((h): h is string => h !== null).sort()[0] ?? null;
}

export const loDeLlevar = consulta<Record<string, never>, SalidaLoDeLlevar>({
  nombre: 'lo_de_llevar',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const [{ enPlano, platos }, minutos, jornada] = await Promise.all([
      lasCuentasAbiertasEnElPlano(contexto, localId),
      losMinutosDeLlevar(contexto, localId),
      laJornadaDeHoy(contexto, localId),
    ]);
    const deLlevar = enPlano.filter((c) => c.fila.tipo === 'para_llevar');
    const entregas = await lasEntregas(
      contexto,
      localId,
      deLlevar.map((c) => c.fila.id),
    );

    const pedidos = deLlevar.map(({ fila, cuenta }): PedidoParaLlevar => {
      const suyos = platos.get(fila.id) ?? [];
      const vivos = suyos.filter((l) => l.quitada_en === null);
      const entrega = entregas.get(fila.id);
      const mandadoEn = lasHorasMasAntigua(vivos.map((l) => l.mandada_en));
      const saleALas = laHoraDeSalida(
        { paraLas: fila.para_las, mandadoEn, abiertoEn: fila.abierta_en },
        minutos.preparacion,
      );
      const listoEn = entrega?.lista_en ?? null;
      return {
        cuentaId: fila.id,
        nombre: fila.nombre,
        como: entrega?.como ?? 'recoge',
        telefono: entrega?.telefono ?? null,
        direccion: entrega?.direccion ?? null,
        piso: entrega?.piso ?? null,
        nota: entrega?.nota ?? null,
        formaPrevista: entrega?.forma_prevista ?? null,
        pagaCon: entrega?.paga_con ?? null,
        abiertoEn: fila.abierta_en,
        mandadoEn,
        paraLas: fila.para_las,
        saleALas: new Date(saleALas).toISOString(),
        listo: listoEn !== null || listoPorLasPantallas(suyos),
        listoEn,
        // Lo de un menú se cocina por sus platos: sale el menú, no cada parte.
        platos: vivos
          .filter((l) => l.parte_de === null)
          .map((l) => ({
            nombre: l.nombre,
            cantidad: l.cantidad,
            opciones: l.opciones.map((o) => o.nombre),
            nota: l.nota,
          })),
        unidades: vivos.filter((l) => l.parte_de === null).reduce((n, l) => n + l.cantidad, 0),
        totalCentimos: cuenta.totalCentimos,
        pendienteCentimos: cuenta.pendienteCentimos,
        pagada: cuenta.pagada,
      };
    });
    const porSuHora = (a: PedidoParaLlevar, b: PedidoParaLlevar) =>
      a.saleALas.localeCompare(b.saleALas);

    // Lo que ya salió hoy (desde la hora de corte del local), con lo que valía.
    const salieron = await contexto.sql<
      {
        cuenta_id: string;
        nombre: string | null;
        como: ComoSeLleva | null;
        salio_en: string;
        total: number;
        cuantas: number;
      }[]
    >`
      select c.id::text as cuenta_id, c.nombre, e.como,
             to_char(c.liberada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as salio_en,
             coalesce((select sum(l.precio_centimos * l.cantidad) from estook.linea_de_cuenta l
                        where l.cuenta_id = c.id and l.quitada_en is null), 0)::int as total,
             count(*) over ()::int as cuantas
        from estook.cuenta c
        join estook.local lo on lo.id = c.local_id
        left join estook.entrega_de_la_cuenta e on e.cuenta_id = c.id
       where c.local_id = ${localId}::uuid and c.tipo = 'para_llevar'
         and c.liberada_en is not null and c.unida_a is null
         and c.liberada_en >= ((${jornada}::date + lo.hora_de_corte) at time zone lo.zona_horaria)
       order by c.liberada_en desc
       limit 8
    `;

    return {
      minutosDePreparacion: minutos.preparacion,
      minutosDelAmbar: minutos.ambar,
      enMarcha: pedidos.filter((p) => !p.listo).sort(porSuHora),
      listos: pedidos.filter((p) => p.listo).sort(porSuHora),
      salieron: salieron.map((s) => ({
        cuentaId: s.cuenta_id,
        nombre: s.nombre,
        como: s.como ?? 'recoge',
        salioEn: s.salio_en,
        totalCentimos: s.total,
      })),
      salieronHoy: salieron[0]?.cuantas ?? 0,
      leidoEn: contexto.ahora.toISOString(),
    };
  },
});

// ═══ El cliente, por su teléfono ═══════════════════════════════════════════════

export interface ElClienteDeLlevar {
  readonly nombre: string;
  readonly telefono: string;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly nota: string | null;
  /** Cuántas veces ha pedido para llevar en este local. */
  readonly veces: number;
}

export const elClienteDeLlevar = consulta<{ telefono: string }, ElClienteDeLlevar | null>({
  nombre: 'el_cliente_de_llevar',
  entrada: z.object({ telefono: z.string().trim().min(6).max(20) }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const cifras = lasCifrasDelTelefono(entrada.telefono);
    if (cifras.length < 9) return null;
    const [cliente] = await contexto.sql<
      {
        nombre: string;
        telefono: string;
        direccion: string | null;
        piso: string | null;
        nota_de_entrega: string | null;
        veces: number;
      }[]
    >`
      select c.nombre, c.telefono, c.direccion, c.piso, c.nota_de_entrega,
             (select count(*) from estook.entrega_de_la_cuenta e where e.cliente_id = c.id)::int as veces
        from estook.cliente_del_local c
       where c.local_id = ${localId}::uuid and c.cifras = ${cifras}
    `;
    if (cliente === undefined) return null;
    return {
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      direccion: cliente.direccion,
      piso: cliente.piso,
      nota: cliente.nota_de_entrega,
      veces: cliente.veces,
    };
  },
});

// ═══ Ajustes › Integraciones ═══════════════════════════════════════════════════

export type EstadoDeLaPlataforma = 'conectada' | 'sin_conectar' | 'proximamente';

export interface LasIntegraciones {
  readonly minutosDePreparacion: number;
  readonly minutosDelAmbar: number;
  /** Uber Eats llega con M29 · 1 · 2; Glovo y Just Eat, después (0180). */
  readonly plataformas: readonly {
    readonly id: 'uber_eats' | 'glovo' | 'just_eat';
    readonly estado: EstadoDeLaPlataforma;
  }[];
}

export async function lasIntegracionesDelLocal(
  contexto: Contexto,
  localId: string,
): Promise<LasIntegraciones> {
  const minutos = await losMinutosDeLlevar(contexto, localId);
  return {
    minutosDePreparacion: minutos.preparacion,
    minutosDelAmbar: minutos.ambar,
    plataformas: [
      { id: 'uber_eats', estado: 'proximamente' },
      { id: 'glovo', estado: 'proximamente' },
      { id: 'just_eat', estado: 'proximamente' },
    ],
  };
}

export const lasIntegraciones = consulta<Record<string, never>, LasIntegraciones>({
  nombre: 'las_integraciones',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    return lasIntegracionesDelLocal(contexto, elLocalDelServicio(contexto));
  },
});
