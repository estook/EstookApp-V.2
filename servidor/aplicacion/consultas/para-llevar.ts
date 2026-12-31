import { z } from 'zod';
import {
  lasCifrasDelTelefono,
  laHoraDeLlegada,
  laHoraDeSalida,
  comoEsElCanal,
  type ComoSeLleva,
  type PorQueNoSePide,
  type PuertaDeLaTienda,
} from '@estook/dominio';
import { consulta, type Contexto } from '../contrato.ts';
import { enNombreDelSistema } from '../pago.ts';
import { elHorarioEnUber, type ElHorarioEnUber } from '../la-carta-en-uber.ts';
import { elLocalDelServicio, laJornadaDeHoy, type FilaDeLinea } from '../sala.ts';
import {
  elRepartoDe,
  hayReparto,
  laGenteDelReparto,
  type LoQueLlevaUnaPersona,
  type PedidoEnReparto,
} from '../el-reparto.ts';
import { lasCuentasAbiertasEnElPlano } from './sala.ts';
import type { PlatoDeGlovo, QuienLoLlevaEnGlovo } from '../../infraestructura/glovo.ts';
import type { PlatoDeUber } from '../../infraestructura/uber.ts';
import { MINUTOS_EN_NUEVOS, hayGlovoEnLaBase, laTiendaDeGlovo } from '../glovo.ts';
import {
  MINUTOS_PARA_DECIDIR,
  hayUberEnLaBase,
  laConexionAMedias,
  laTiendaDeUber,
  type LaConexionAMedias,
} from '../uber-eats.ts';
import { esLaLineaDelTotal as esElTotalDelPedido } from '../que-plato-es.ts';
import {
  elEnvioDelLocal,
  esLaLineaDeUnSuplemento,
  esLaLineaDelEnvio,
  type ElEnvioDelLocal,
} from '../el-envio.ts';
import { esLaLineaDelEnvase, hayPedidosOnlineEnLaBase } from '../el-envase.ts';
import {
  losPagosDeLasCuentas,
  losQuePaganAlPedir,
  type ElPagoEnLaCaja,
} from '../hay-pago-online.ts';
import { hayCartaOnlineEnLaBase } from '../la-carta-online.ts';
import { comoEstaLaTiendaAhora, laTiendaGuardada, type UnaPausa } from '../la-tienda-online.ts';
import { losDelTablero, type PedidoOnline } from '../pedidos-online.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';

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

export type FormaPrevista = 'efectivo' | 'tarjeta' | 'bizum';

export interface PlatoParaLlevar {
  readonly nombre: string;
  readonly cantidad: number;
  readonly opciones: readonly string[];
  readonly nota: string | null;
  /** Sale de la barra: «No te dejes 2 Coca-Cola» en el móvil de quien lo lleva (0255). */
  readonly deLaBarra: boolean;
}

export type Plataforma = 'uber_eats' | 'glovo';

/** Lo de un pedido de Glovo en su tarjeta (0184). */
export interface LoDeGlovo {
  /** Las tres cifras que dice el repartidor (o el cliente): grandes, en su amarillo. */
  readonly codigoDeRecogida: string | null;
  readonly alergia: string | null;
  /** Cuándo llega su repartidor o pasa el cliente. */
  readonly llegaEn: string | null;
  /** Si «+5» cabe todavía en la ventana que da Glovo. */
  readonly masTiempo: boolean;
  readonly quienLoLleva: QuienLoLlevaEnGlovo;
  /** «Pago en la recogida»: el repartidor de Glovo le paga el pedido al local. */
  readonly pagaElRepartidor: boolean;
  readonly cubiertos: boolean;
}

/** Un plato del pedido, y si la cocina lo tiene sin tachar (0187: «Pedido listo» lo pregunta). */
export interface PlatoDelPedido extends PlatoParaLlevar {
  readonly sinTachar: boolean;
  /** Lo que vale la línea entera, en céntimos, con los suplementos de su menú (0253: la ventana del pedido). */
  readonly importeCentimos: number;
}

export interface PedidoParaLlevar {
  readonly cuentaId: string;
  /** De una plataforma (0183, 0184), con el código que se canta. Nulo: del local. */
  readonly plataforma: Plataforma | null;
  /** Solo de Glovo: el código de recogida, la alergia y su hora. */
  readonly glovo: LoDeGlovo | null;
  readonly codigo: string | null;
  /** Por dónde entró, si es de la tienda online (0265). Nulo: lo apuntó el local. */
  readonly puerta: PuertaDeLaTienda | null;
  /** El número del día (0253). Nulo en lo de una plataforma y en lo de antes. */
  readonly numero: number | null;
  /** Si salió de la venta rápida: el cliente está delante (0253). */
  readonly deLaRapida: boolean;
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
  /** A qué hora llega a su casa, o a la que está para recogerlo (0253). */
  readonly llegaALas: string;
  /** Listo: lo dio por listo la sala, o la cocina tachó todo lo suyo. */
  readonly listo: boolean;
  readonly listoEn: string | null;
  readonly platos: readonly PlatoDelPedido[];
  readonly unidades: number;
  /** El envío que lleva sumado (0257). Nulo: no lleva, o es gratis. */
  readonly envioCentimos: number | null;
  /** Lo que lleva de envase, entero (0265). Nulo: no lleva. */
  readonly envaseCentimos: number | null;
  readonly totalCentimos: number;
  readonly pendienteCentimos: number;
  readonly pagada: boolean;
  /** Lo que pagó en la tienda online (0267): cobrándose, cobrado, o que su banco no lo ha dado. Nulo: no. */
  readonly enLaWeb: ElPagoEnLaCaja | null;
  /** Quién lo lleva, o que ha vuelto sin entregar (0255). Nulo: no ha salido, o no se apunta. */
  readonly reparto: PedidoEnReparto | null;
}

export interface PedidoQueSalio {
  readonly cuentaId: string;
  readonly plataforma: Plataforma | null;
  readonly codigo: string | null;
  readonly puerta: PuertaDeLaTienda | null;
  readonly numero: number | null;
  readonly deLaRapida: boolean;
  readonly nombre: string | null;
  readonly como: ComoSeLleva;
  readonly salioEn: string;
  readonly totalCentimos: number;
  /** Quién lo llevó y cómo pagó, si se apunta el reparto (0255). */
  readonly reparto: PedidoEnReparto | null;
}

/** Un pedido de Uber que aún no se ha aceptado ni rechazado, o que acaba de cancelar el cliente. */
export interface PedidoDeUberEnNuevos {
  readonly id: string;
  readonly codigo: string;
  readonly cliente: string | null;
  readonly programado: boolean;
  readonly paraCuando: string | null;
  /** `DELIVERY_BY_UBER`: reparte Uber. */
  readonly entrega: string | null;
  readonly platos: readonly PlatoDeUber[];
  readonly notas: string | null;
  readonly totalCentimos: number | null;
  /** Cuándo entró: la cuenta atrás de los 90 s cuenta desde aquí. */
  readonly llegoEn: string;
  /** Si lo canceló el cliente (sale tachado un rato). */
  readonly canceladoEn: string | null;
}

/** La tienda de Uber del local, para su botón de arriba; nula si no está conectada. */
export interface LaTiendaEnElTablero {
  readonly nombre: string;
  readonly aceptarSolos: boolean;
  readonly pausadaHasta: string | null;
  /** «Hasta que la abra yo» (0265). */
  readonly pausadaSinFin: boolean;
  readonly retrasoMinutos: number | null;
  readonly retrasoHasta: string | null;
}

/** Un pedido de Glovo que aún no se ha aceptado ni cancelado, o que acaba de cancelar Glovo. */
export interface PedidoDeGlovoEnNuevos {
  readonly id: string;
  readonly codigo: string;
  readonly codigoDeRecogida: string | null;
  readonly cliente: string | null;
  readonly quienLoLleva: QuienLoLlevaEnGlovo;
  readonly pagaElRepartidor: boolean;
  readonly alergia: string | null;
  readonly notas: string | null;
  readonly cubiertos: boolean;
  readonly platos: readonly PlatoDeGlovo[];
  readonly totalCentimos: number;
  readonly llegaEn: string | null;
  readonly llegoEn: string;
  readonly canceladoEn: string | null;
  /** Lo cancelado: el motivo que da Glovo (`USER_ERROR`: el cliente) y si paga los platos. */
  readonly motivoDeCancelacion: string | null;
  readonly pagaLosPlatos: boolean | null;
}

/** La tienda de Glovo del local, para su botón de arriba; nula si no está conectada. */
export interface LaTiendaDeGlovoEnElTablero {
  readonly aceptarSolos: boolean;
  readonly cerradaHasta: string | null;
  readonly cerradaSinFin: boolean;
}

/** Un pedido de la tienda online que aún no se ha aceptado, o que se ha anulado hace nada (0265). */
export interface PedidoOnlineEnNuevos {
  readonly id: string;
  readonly como: ComoSeLleva;
  readonly nombre: string | null;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly piso: string | null;
  readonly codigoPostal: string | null;
  readonly nota: string | null;
  readonly formaPrevista: FormaPrevista | null;
  readonly pagaCon: number | null;
  /** Ya pagó con tarjeta en la tienda (0267): se cobra al aceptarlo. */
  readonly pagadoEnLaWeb: boolean;
  /** A qué hora lo quiere: la de recogerlo o la de llegar. Nula: lo antes posible. */
  readonly paraLas: string | null;
  readonly platos: readonly {
    readonly nombre: string;
    readonly cantidad: number;
    readonly opciones: readonly string[];
    readonly importeCentimos: number;
  }[];
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
  readonly puerta: PuertaDeLaTienda;
  readonly llegoEn: string;
  /** Cuándo se anula solo si nadie lo acepta. */
  readonly caducaEn: string;
  readonly canceladoEn: string | null;
  /** Lo anulado: si lo canceló el cliente o nadie lo aceptó a tiempo. */
  readonly caducado: boolean;
}

/** La tienda online del local, para el botón «Tiendas»; nula si no la ha empezado. */
export interface LaTiendaOnlineEnElTablero {
  readonly abierta: boolean;
  readonly porque: PorQueNoSePide | null;
  readonly abreALas: string | null;
  readonly pausa: UnaPausa | null;
  /** Si el local reparte online, y si el reparto está en pausa. */
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly pausaDelDomicilio: UnaPausa | null;
}

export interface SalidaLoDeLlevar {
  readonly minutosDePreparacion: number;
  readonly minutosDelAmbar: number;
  /** Lo que se tarda en llegar (0253). Nulo: la base aún no lo guarda. */
  readonly minutosDeReparto: number | null;
  /** El envío y el pedido mínimo, los de la carta online (0257). Nulos: el local no los ha puesto. */
  readonly envioCentimos: number | null;
  readonly pedidoMinimoCentimos: number | null;
  /** Uber Eats (0183): si está abierto en Estook, la tienda del local y lo que entra. */
  readonly uber: {
    readonly abierto: boolean;
    readonly tienda: LaTiendaEnElTablero | null;
    readonly nuevos: readonly PedidoDeUberEnNuevos[];
    readonly cancelados: readonly PedidoDeUberEnNuevos[];
  };
  /** Glovo (0184): si está abierto en Estook, la tienda del local y lo que entra. */
  readonly glovo: {
    readonly abierto: boolean;
    readonly tienda: LaTiendaDeGlovoEnElTablero | null;
    readonly nuevos: readonly PedidoDeGlovoEnNuevos[];
    readonly cancelados: readonly PedidoDeGlovoEnNuevos[];
  };
  /** Los pedidos online (0265). Una API de antes no lo manda. */
  readonly online: {
    readonly tienda: LaTiendaOnlineEnElTablero | null;
    readonly nuevos: readonly PedidoOnlineEnNuevos[];
    readonly anulados: readonly PedidoOnlineEnNuevos[];
  };
  readonly suenaEn: 'todos' | 'caja';
  /** Esta API sabe volver a imprimir un pedido (0185, 7): con una de antes, el botón no sale. */
  readonly reimprime: true;
  /** Esta API sabe cambiar los datos de un pedido (0253). */
  readonly cambiaLosDatos: true;
  /** Si el local apunta quién lleva cada pedido (0255), y qué lleva cada persona: pedidos y dinero. */
  readonly apuntaElReparto: boolean;
  readonly gente: readonly LoQueLlevaUnaPersona[];
  /** Lo que se hace, y lo programado que aún no le toca: el aparato los separa con su reloj. */
  readonly enMarcha: readonly PedidoParaLlevar[];
  /** Listo, esperando a que lo recojan o a que vuelva el repartidor para cobrarlo. */
  readonly listos: readonly PedidoParaLlevar[];
  /** Entregado en la puerta en efectivo, y todavía en el bolsillo de quien lo llevó (0255). */
  readonly porTraer: readonly PedidoParaLlevar[];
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
  llega_a_las: string | null;
}

async function lasEntregas(
  contexto: Contexto,
  localId: string,
  ids: readonly string[],
): Promise<Map<string, FilaDeEntrega>> {
  if (ids.length === 0) return new Map();
  const filas = await contexto.sql<FilaDeEntrega[]>`
    select cuenta_id::text as cuenta_id, como, telefono, direccion, piso, nota, forma_prevista, paga_con,
           to_char(lista_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as lista_en,
           -- De la fila entera: con la API antes que la 0211 no hay columna (lección 225).
           to_char((to_jsonb(e) ->> 'llega_a_las')::timestamptz at time zone 'UTC',
                   'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llega_a_las
      from estook.entrega_de_la_cuenta e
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

/** La línea de lo que pagó el cliente en un pedido de una plataforma: no se cocina ni es un plato. */
function esLaLineaDelTotal(l: FilaDeLinea): boolean {
  return esElTotalDelPedido({ ...l, platoId: l.plato_id, menuId: l.menu_id });
}

/** El código de Uber de cada cuenta de reparto, y las que ya están listas (por la sala o la cocina). */
async function losCodigosDeUber(
  contexto: Contexto,
  ids: readonly string[],
): Promise<{ readonly codigos: Map<string, string>; readonly listos: Map<string, string> }> {
  const codigos = new Map<string, string>();
  const listos = new Map<string, string>();
  if (ids.length === 0 || !(await hayUberEnLaBase(contexto))) return { codigos, listos };
  const filas = await contexto.sql<
    { cuenta_id: string; codigo: string; listo_en: string | null }[]
  >`
    select cuenta_id::text as cuenta_id, codigo,
           to_char(listo_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as listo_en
      from estook.pedido_de_uber
     where cuenta_id = any (${`{${ids.join(',')}}`}::uuid[])
  `;
  for (const f of filas) {
    codigos.set(f.cuenta_id, f.codigo);
    if (f.listo_en !== null) listos.set(f.cuenta_id, f.listo_en);
  }
  return { codigos, listos };
}

interface FilaDeUberEnNuevos {
  id: string;
  codigo: string;
  cliente: string | null;
  programado: boolean;
  para_cuando: string | null;
  entrega: string | null;
  platos: PlatoDeUber[];
  notas: string | null;
  total_centimos: number | null;
  llego_en: string;
  cancelado_en: string | null;
  estado: string;
}

function enNuevos(f: FilaDeUberEnNuevos): PedidoDeUberEnNuevos {
  return {
    id: f.id,
    codigo: f.codigo,
    cliente: f.cliente,
    programado: f.programado,
    paraCuando: f.para_cuando,
    entrega: f.entrega,
    platos: f.platos,
    notas: f.notas,
    totalCentimos: f.total_centimos,
    llegoEn: f.llego_en,
    canceladoEn: f.cancelado_en,
  };
}

/**
 * **Lo de Uber en el tablero**: la tienda, lo que espera a que lo acepten (hasta que Uber lo cancela
 * solo, a los once minutos y medio; lo programado, hasta su hora) y lo que acaba de cancelar el
 * cliente sin aceptar, que sale tachado veinte minutos.
 */
async function loDeUberEnElTablero(
  contexto: Contexto,
  localId: string,
): Promise<SalidaLoDeLlevar['uber']> {
  const abierto = (contexto.uber ?? null) !== null;
  const tienda = await laTiendaDeUber(contexto, localId);
  if (tienda === null) return { abierto, tienda: null, nuevos: [], cancelados: [] };
  const filas = await contexto.sql<FilaDeUberEnNuevos[]>`
    select id, codigo, cliente, programado, entrega, platos, notas, total_centimos, estado,
           to_char(para_cuando at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as para_cuando,
           to_char(llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llego_en,
           to_char(cancelado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cancelado_en
      from estook.pedido_de_uber
     where local_id = ${localId}::uuid
       and (
         (estado = 'nuevo' and (programado or llego_en > ${contexto.ahora.toISOString()}::timestamptz
                                                  - make_interval(mins => ${MINUTOS_PARA_DECIDIR})))
         or (estado = 'cancelado' and cancelado_en > ${contexto.ahora.toISOString()}::timestamptz
                                                   - interval '20 minutes')
       )
     order by llego_en
  `;
  return {
    abierto,
    tienda: {
      nombre: tienda.nombre,
      aceptarSolos: tienda.aceptarSolos,
      pausadaHasta: tienda.pausadaHasta,
      pausadaSinFin: tienda.pausadaSinFin,
      retrasoMinutos: tienda.retrasoMinutos,
      retrasoHasta: tienda.retrasoHasta,
    },
    nuevos: filas.filter((f) => f.estado === 'nuevo').map(enNuevos),
    cancelados: filas.filter((f) => f.estado === 'cancelado').map(enNuevos),
  };
}

interface FilaDeGlovo {
  id: string;
  cuenta_id: string | null;
  codigo: string;
  codigo_de_recogida: string | null;
  cliente: string | null;
  quien_lo_lleva: QuienLoLlevaEnGlovo;
  paga_el_repartidor: boolean;
  alergia: string | null;
  notas: string | null;
  cubiertos: boolean;
  platos: PlatoDeGlovo[];
  total_centimos: number;
  llega_en: string | null;
  ventana_hasta: string | null;
  llego_en: string;
  cancelado_en: string | null;
  motivo_de_cancelacion: string | null;
  paga_los_platos: boolean | null;
  listo_en: string | null;
  estado: string;
}

/**
 * **Lo de Glovo en el tablero**: la tienda, lo que espera a que lo acepten (media hora como mucho), lo
 * que acaba de cancelar Glovo sin aceptar (veinte minutos, tachado) y lo de cada cuenta aceptada.
 */
async function loDeGlovoEnElTablero(
  contexto: Contexto,
  localId: string,
  cuentas: readonly string[],
): Promise<{
  readonly enElTablero: SalidaLoDeLlevar['glovo'];
  readonly deCadaCuenta: Map<string, FilaDeGlovo>;
}> {
  const abierto = (contexto.glovo ?? null) !== null;
  const tienda = await laTiendaDeGlovo(contexto, localId);
  const deCadaCuenta = new Map<string, FilaDeGlovo>();
  if (tienda === null && cuentas.length === 0) {
    return { enElTablero: { abierto, tienda: null, nuevos: [], cancelados: [] }, deCadaCuenta };
  }
  if (!(await hayGlovoEnLaBase(contexto))) {
    return { enElTablero: { abierto, tienda: null, nuevos: [], cancelados: [] }, deCadaCuenta };
  }
  const ahora = contexto.ahora.toISOString();
  const filas = await contexto.sql<FilaDeGlovo[]>`
    select id, cuenta_id::text as cuenta_id, codigo, codigo_de_recogida, cliente, quien_lo_lleva,
           paga_el_repartidor, alergia, notas, cubiertos, platos, total_centimos, estado,
           motivo_de_cancelacion, paga_los_platos,
           to_char(llega_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llega_en,
           to_char(ventana_hasta at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as ventana_hasta,
           to_char(llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llego_en,
           to_char(cancelado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as cancelado_en,
           to_char(listo_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as listo_en
      from estook.pedido_de_glovo
     where local_id = ${localId}::uuid
       and (
         (estado = 'nuevo' and llego_en > ${ahora}::timestamptz - make_interval(mins => ${MINUTOS_EN_NUEVOS}))
         or (estado = 'cancelado' and cuenta_id is null
             and cancelado_en > ${ahora}::timestamptz - interval '20 minutes')
         or cuenta_id = any (${`{${cuentas.join(',')}}`}::uuid[])
       )
     order by llego_en
  `;
  for (const f of filas) if (f.cuenta_id !== null) deCadaCuenta.set(f.cuenta_id, f);
  const enNuevos = (f: FilaDeGlovo): PedidoDeGlovoEnNuevos => ({
    id: f.id,
    codigo: f.codigo,
    codigoDeRecogida: f.codigo_de_recogida,
    cliente: f.cliente,
    quienLoLleva: f.quien_lo_lleva,
    pagaElRepartidor: f.paga_el_repartidor,
    alergia: f.alergia,
    notas: f.notas,
    cubiertos: f.cubiertos,
    platos: f.platos,
    totalCentimos: f.total_centimos,
    llegaEn: f.llega_en,
    llegoEn: f.llego_en,
    canceladoEn: f.cancelado_en,
    motivoDeCancelacion: f.motivo_de_cancelacion,
    pagaLosPlatos: f.paga_los_platos,
  });
  return {
    enElTablero: {
      abierto,
      tienda:
        tienda === null
          ? null
          : {
              aceptarSolos: tienda.aceptarSolos,
              cerradaHasta: tienda.cerradaHasta,
              cerradaSinFin: tienda.cerradaSinFin,
            },
      nuevos: filas.filter((f) => f.estado === 'nuevo').map(enNuevos),
      cancelados: filas
        .filter((f) => f.estado === 'cancelado' && f.cuenta_id === null)
        .map(enNuevos),
    },
    deCadaCuenta,
  };
}

/** Lo de Glovo en su tarjeta, y si «+5» todavía cabe en su ventana. */
function laTarjetaDeGlovo(f: FilaDeGlovo): LoDeGlovo {
  return {
    codigoDeRecogida: f.codigo_de_recogida,
    alergia: f.alergia,
    llegaEn: f.llega_en,
    masTiempo:
      f.llega_en !== null &&
      f.ventana_hasta !== null &&
      Date.parse(f.llega_en) + 5 * 60_000 <= Date.parse(f.ventana_hasta),
    quienLoLleva: f.quien_lo_lleva,
    pagaElRepartidor: f.paga_el_repartidor,
    cubiertos: f.cubiertos,
  };
}

/**
 * **Lo de la tienda online en el tablero** (0265): si está abierta, lo que espera a que lo acepten y lo que se
 * ha anulado hace menos de veinte minutos, para que quien ya lo había visto sepa qué ha pasado.
 */
async function loOnlineEnElTablero(
  contexto: Contexto,
  localId: string,
): Promise<SalidaLoDeLlevar['online']> {
  const guardada = await laTiendaGuardada(contexto, localId);
  if (guardada.empezadaEn === null) return { tienda: null, nuevos: [], anulados: [] };
  const [ahora, pedidos] = await Promise.all([
    comoEstaLaTiendaAhora(contexto, localId, guardada),
    losDelTablero(contexto, localId),
  ]);
  const pagados = await losQuePaganAlPedir(
    contexto,
    pedidos.map((p) => p.id),
  );
  const enNuevos = (p: PedidoOnline): PedidoOnlineEnNuevos => ({
    id: p.id,
    como: p.como,
    nombre: p.nombre,
    telefono: p.telefono,
    direccion: p.direccion,
    piso: p.piso,
    codigoPostal: p.codigoPostal,
    nota: p.nota,
    formaPrevista: p.formaPrevista,
    pagaCon: p.pagaCon,
    pagadoEnLaWeb: pagados.has(p.id),
    paraLas: p.paraLas,
    platos: p.platos.map((l) => ({
      nombre: l.nombre,
      cantidad: l.cantidad,
      opciones: l.opciones.map((o) => o.nombre),
      importeCentimos: l.cantidad * l.precioCentimos,
    })),
    envaseCentimos: p.envaseCantidad * p.envaseCentimos,
    envioCentimos: p.envioCentimos,
    totalCentimos: p.totalCentimos,
    puerta: p.puerta,
    llegoEn: p.llegoEn,
    caducaEn: p.caducaEn,
    canceladoEn: p.canceladoEn,
    caducado: p.estado === 'caducado',
  });
  return {
    tienda: {
      abierta: ahora.abierta,
      porque: ahora.porque,
      abreALas: ahora.abreALas,
      pausa: ahora.pausa,
      recoger: guardada.recoger,
      aDomicilio: guardada.aDomicilio && guardada.codigosPostales.length > 0,
      pausaDelDomicilio: ahora.pausaDelDomicilio,
    },
    nuevos: pedidos.filter((p) => p.estado === 'nuevo').map(enNuevos),
    anulados: pedidos.filter((p) => p.estado !== 'nuevo').map(enNuevos),
  };
}

/** Por dónde entró cada cuenta que viene de la tienda online. */
async function lasPuertasDe(
  contexto: Contexto,
  ids: readonly string[],
): Promise<ReadonlyMap<string, PuertaDeLaTienda>> {
  if (ids.length === 0 || !(await hayPedidosOnlineEnLaBase(contexto))) return new Map();
  const filas = await contexto.sql<{ cuenta_id: string; puerta: PuertaDeLaTienda }[]>`
    select cuenta_id::text as cuenta_id, puerta from estook.pedido_online
     where cuenta_id = any (${`{${ids.join(',')}}`}::uuid[])
  `;
  return new Map(filas.map((f) => [f.cuenta_id, f.puerta]));
}

/** Lo que lleva de envase una cuenta, entero. */
function loQueLlevaDeEnvase(suyos: readonly FilaDeLinea[]): number | null {
  const suma = suyos
    .filter((l) => l.quitada_en === null && esLaLineaDelEnvase(l))
    .reduce((n, l) => n + l.cantidad * l.precio_centimos, 0);
  return suma === 0 ? null : suma;
}

export const loDeLlevar = consulta<Record<string, never>, SalidaLoDeLlevar>({
  nombre: 'lo_de_llevar',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const envio = await elEnvioDelLocal(contexto, localId);
    const [{ enPlano, platos }, minutos, jornada] = await Promise.all([
      lasCuentasAbiertasEnElPlano(contexto, localId),
      losMinutosDeLlevar(contexto, localId),
      laJornadaDeHoy(contexto, localId),
    ]);
    // **Lo que aún no ha ido a la cocina no está en el tablero** (0187): es una venta rápida que se
    // está cobrando, o que se dejó sin cobrar (sale en «Sin cobrar» de la venta rápida). Al cobrarla
    // va a la cocina, y entra.
    const deLlevar = enPlano.filter(
      (c) =>
        c.fila.tipo === 'reparto' ||
        (c.fila.tipo === 'para_llevar' &&
          (platos.get(c.fila.id) ?? []).some(
            (l) => l.quitada_en === null && l.mandada_en !== null,
          )),
    );
    const repartos = deLlevar.filter((c) => c.fila.tipo === 'reparto').map((c) => c.fila.id);
    const enLaWeb = await losPagosDeLasCuentas(
      contexto,
      deLlevar.filter((c) => c.fila.tipo === 'para_llevar').map((c) => c.fila.id),
    );
    const [entregas, deUber, uber, deGlovo, repartidos, gente, online, puertas] = await Promise.all(
      [
        lasEntregas(
          contexto,
          localId,
          deLlevar.filter((c) => c.fila.tipo === 'para_llevar').map((c) => c.fila.id),
        ),
        losCodigosDeUber(
          contexto,
          deLlevar.filter((c) => c.fila.tipo === 'reparto').map((c) => c.fila.id),
        ),
        loDeUberEnElTablero(contexto, localId),
        loDeGlovoEnElTablero(contexto, localId, repartos),
        elRepartoDe(
          contexto,
          deLlevar.filter((c) => c.fila.tipo === 'para_llevar').map((c) => c.fila.id),
        ),
        laGenteDelReparto(contexto, localId),
        loOnlineEnElTablero(contexto, localId),
        lasPuertasDe(
          contexto,
          deLlevar.filter((c) => c.fila.tipo === 'para_llevar').map((c) => c.fila.id),
        ),
      ],
    );

    const pedidos = deLlevar.map(({ fila, cuenta }): PedidoParaLlevar => {
      const suyos = platos.get(fila.id) ?? [];
      const reparto = fila.tipo === 'reparto';
      // De una plataforma, la línea de lo que pagó el cliente no es un plato (0183).
      const vivos = suyos.filter(
        (l) =>
          l.quitada_en === null &&
          !(reparto && esLaLineaDelTotal(l)) &&
          !esLaLineaDeUnSuplemento(l),
      );
      const entrega = entregas.get(fila.id);
      const mandadoEn = lasHorasMasAntigua(vivos.map((l) => l.mandada_en));
      const saleALas = laHoraDeSalida(
        { paraLas: fila.para_las, mandadoEn, abiertoEn: fila.abierta_en },
        minutos.preparacion,
      );
      const listoEn = entrega?.lista_en ?? null;
      const glovo = deGlovo.deCadaCuenta.get(fila.id);
      return {
        cuentaId: fila.id,
        plataforma: glovo !== undefined ? 'glovo' : reparto ? 'uber_eats' : null,
        glovo: glovo === undefined ? null : laTarjetaDeGlovo(glovo),
        codigo: glovo?.codigo ?? deUber.codigos.get(fila.id) ?? null,
        puerta: puertas.get(fila.id) ?? null,
        numero: reparto ? null : (fila.numero_de_llevar ?? null),
        deLaRapida: fila.de_la_rapida === true,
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
        // Con Glovo sale cuando llega su repartidor (0184): esa hora la da Glovo, y «+5» la mueve.
        saleALas: glovo?.llega_en ?? new Date(saleALas).toISOString(),
        llegaALas: new Date(
          laHoraDeLlegada(
            {
              como: entrega?.como ?? 'recoge',
              saleALas: glovo?.llega_en == null ? saleALas : Date.parse(glovo.llega_en),
              llegaALas: entrega?.llega_a_las ?? null,
            },
            minutos.reparto ?? 0,
          ),
        ).toISOString(),
        listo:
          listoEn !== null ||
          listoPorLasPantallas(suyos) ||
          deUber.listos.has(fila.id) ||
          (glovo?.listo_en ?? null) !== null,
        listoEn: listoEn ?? deUber.listos.get(fila.id) ?? glovo?.listo_en ?? null,
        // Lo de un menú se cocina por sus platos: sale el menú, no cada parte.
        platos: vivos
          .filter((l) => l.parte_de === null)
          .map((l) => ({
            nombre: l.nombre,
            cantidad: l.cantidad,
            opciones: l.opciones.map((o) => o.nombre),
            nota: l.nota,
            deLaBarra: l.destino === 'barra',
            importeCentimos: [l, ...vivos.filter((p) => p.parte_de === l.id)].reduce(
              (suma, p) => suma + p.precio_centimos * p.cantidad,
              0,
            ),
            // El menú, por sus platos: la cocina tacha cada uno.
            sinTachar: [l, ...vivos.filter((p) => p.parte_de === l.id)].some(
              (p) => p.destino === 'cocina' && p.mandada_en !== null && p.salio_en === null,
            ),
          })),
        unidades: vivos.filter((l) => l.parte_de === null).reduce((n, l) => n + l.cantidad, 0),
        envioCentimos:
          suyos.find((l) => l.quitada_en === null && esLaLineaDelEnvio(l))?.precio_centimos ?? null,
        envaseCentimos: loQueLlevaDeEnvase(suyos),
        totalCentimos: cuenta.totalCentimos,
        // Lo de una plataforma lo pagó el cliente allí: aquí no se cobra.
        pendienteCentimos: reparto ? 0 : cuenta.pendienteCentimos,
        pagada: reparto || cuenta.pagada,
        enLaWeb: enLaWeb.get(fila.id) ?? null,
        reparto: repartidos.get(fila.id) ?? null,
      };
    });
    // **Lo entregado en la puerta ya no espera a nadie** (0255), aunque su cuenta siga abierta hasta que la
    // caja reciba el efectivo: va con lo que ya salió.
    const entregados = pedidos.filter((p) => (p.reparto?.entregadoEn ?? null) !== null);
    const enElLocal = pedidos.filter((p) => (p.reparto?.entregadoEn ?? null) === null);
    const porSuHora = (a: PedidoParaLlevar, b: PedidoParaLlevar) =>
      a.saleALas.localeCompare(b.saleALas);

    // Lo que ya salió hoy (desde la hora de corte del local), con lo que se cobró.
    const salieron = await contexto.sql<
      {
        cuenta_id: string;
        nombre: string | null;
        como: ComoSeLleva | null;
        tipo: string;
        numero: number | null;
        de_la_rapida: boolean | null;
        salio_en: string;
        total: number;
        cuantas: number;
      }[]
    >`
      select c.id::text as cuenta_id, c.nombre, e.como, c.tipo,
             (to_jsonb(c) ->> 'numero_de_llevar')::integer as numero,
             (to_jsonb(c) ->> 'de_la_rapida')::boolean as de_la_rapida,
             to_char(c.liberada_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as salio_en,
             coalesce((select sum(l.precio_centimos * l.cantidad) from estook.linea_de_cuenta l
                        where l.cuenta_id = c.id and l.quitada_en is null), 0)::int as total,
             count(*) over ()::int as cuantas
        from estook.cuenta c
        join estook.local lo on lo.id = c.local_id
        left join estook.entrega_de_la_cuenta e on e.cuenta_id = c.id
       where c.local_id = ${localId}::uuid and c.tipo in ('para_llevar', 'reparto')
         and c.liberada_en is not null and c.unida_a is null
         and c.liberada_en >= ((${jornada}::date + lo.hora_de_corte) at time zone lo.zona_horaria)
       order by c.liberada_en desc
       limit 8
    `;

    // **Lo que se cobró, y no lo que ponía la carta** (0213): un pedido de 20,00 € con un 10 % de descuento
    // son 18,00. Los cobros se leen como el sistema, solo de estas cuentas: el tablero lo ve quien toma
    // nota, que no tiene por qué ver la caja. Lo de una plataforma no se cobra aquí y se queda con lo suyo.
    const cobradoDe = new Map(
      (salieron.length === 0
        ? []
        : await enNombreDelSistema(
            contexto,
            () => contexto.sql<{ cuenta_id: string; cobrado: number }[]>`
              select cuenta_id::text as cuenta_id, sum(importe - descuento)::int as cobrado
                from estook.cobro
               where local_id = ${localId}::uuid
                 and cuenta_id = any (${`{${salieron.map((s) => s.cuenta_id).join(',')}}`}::text::uuid[])
               group by cuenta_id
            `,
          )
      ).map((c) => [c.cuenta_id, c.cobrado]),
    );

    // De cuáles de las que salieron era Glovo (la tabla, solo si ya está migrada).
    const deGlovoSalieron = new Set<string>();
    const repartosQueSalieron = salieron
      .filter((s) => s.tipo === 'reparto')
      .map((s) => s.cuenta_id);
    if (repartosQueSalieron.length > 0 && (await hayGlovoEnLaBase(contexto))) {
      const suyas = await contexto.sql<{ cuenta_id: string; codigo: string }[]>`
        select cuenta_id::text as cuenta_id, codigo from estook.pedido_de_glovo
         where cuenta_id = any (${`{${repartosQueSalieron.join(',')}}`}::uuid[])
      `;
      for (const s of suyas) deGlovoSalieron.add(s.cuenta_id);
    }

    // Quién llevó cada una, si se apunta (0255).
    const suReparto = await elRepartoDe(
      contexto,
      salieron.map((s) => s.cuenta_id),
    );
    const suPuerta = await lasPuertasDe(
      contexto,
      salieron.filter((s) => s.tipo === 'para_llevar').map((s) => s.cuenta_id),
    );
    const yaFuera = salieron.map((s): PedidoQueSalio => ({
      cuentaId: s.cuenta_id,
      plataforma: deGlovoSalieron.has(s.cuenta_id)
        ? ('glovo' as const)
        : s.tipo === 'reparto'
          ? ('uber_eats' as const)
          : null,
      codigo: null,
      puerta: suPuerta.get(s.cuenta_id) ?? null,
      numero: s.tipo === 'reparto' ? null : s.numero,
      deLaRapida: s.de_la_rapida === true,
      nombre: s.nombre,
      como: s.como ?? 'recoge',
      salioEn: s.salio_en,
      totalCentimos: cobradoDe.get(s.cuenta_id) ?? s.total,
      reparto: suReparto.get(s.cuenta_id) ?? null,
    }));

    return {
      minutosDePreparacion: minutos.preparacion,
      minutosDelAmbar: minutos.ambar,
      minutosDeReparto: minutos.reparto,
      ...envio,
      uber,
      glovo: deGlovo.enElTablero,
      online,
      suenaEn: minutos.suenaEn,
      reimprime: true,
      cambiaLosDatos: true,
      apuntaElReparto: minutos.apuntarElReparto,
      gente,
      enMarcha: enElLocal.filter((p) => !p.listo).sort(porSuHora),
      listos: enElLocal.filter((p) => p.listo).sort(porSuHora),
      porTraer: entregados,
      salieron: [
        ...entregados.map((p): PedidoQueSalio => ({
          cuentaId: p.cuentaId,
          plataforma: null,
          codigo: null,
          puerta: p.puerta,
          numero: p.numero,
          deLaRapida: false,
          nombre: p.nombre,
          como: p.como,
          salioEn: p.reparto?.entregadoEn ?? p.abiertoEn,
          totalCentimos: p.reparto?.importeCentimos ?? p.totalCentimos,
          reparto: p.reparto,
        })),
        ...yaFuera,
      ]
        .sort((a, b) => b.salioEn.localeCompare(a.salioEn))
        .slice(0, 8),
      salieronHoy: entregados.length + (salieron[0]?.cuantas ?? 0),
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

// ═══ Ajustes › Reparto (0253) ═══════════════════════════════════════════════════

/** Ajustes › Reparto: lo que lleva la gente del local a casa del cliente. */
export interface ElReparto {
  /** Nulo: la base aún no lo guarda, y el ajuste no sale. */
  readonly minutosDeReparto: number | null;
  /** «Apuntar quién lleva cada pedido» (0255). Nulo: la base aún no lo guarda. */
  readonly apuntarElReparto: boolean | null;
  /** Nulo: la base aún no lo guarda. Lo de dentro, nulo: el local no lo ha puesto (0257). */
  readonly envio: ElEnvioDelLocal | null;
  /** Hasta dónde se reparte lo que se pide online (0265). Nulo: el local no ha empezado su tienda. */
  readonly online: {
    readonly codigosPostales: readonly string[];
    readonly envioGratisDesde: number | null;
  } | null;
}

export async function elRepartoDelLocal(contexto: Contexto, localId: string): Promise<ElReparto> {
  const lo = await losMinutosDeLlevar(contexto, localId);
  const tienda = await laTiendaGuardada(contexto, localId);
  return {
    minutosDeReparto: lo.reparto,
    apuntarElReparto: (await hayReparto(contexto)) ? lo.apuntarElReparto : null,
    envio: (await hayCartaOnlineEnLaBase(contexto))
      ? await elEnvioDelLocal(contexto, localId)
      : null,
    online:
      tienda.empezadaEn === null
        ? null
        : {
            codigosPostales: tienda.codigosPostales,
            envioGratisDesde: tienda.envioGratisDesde,
          },
  };
}

export const elReparto = consulta<Record<string, never>, ElReparto>({
  nombre: 'el_reparto',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'solo',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    return elRepartoDelLocal(contexto, elLocalDelServicio(contexto));
  },
});

// ═══ Ajustes › Integraciones ═══════════════════════════════════════════════════

export type EstadoDeLaPlataforma = 'conectada' | 'sin_conectar' | 'proximamente';

/** Uber Eats en Ajustes › Integraciones (0183). */
export interface UberEnLasIntegraciones {
  /** Si Estook tiene Uber Eats abierto (sus claves puestas). Si no, la tarjeta dice «Próximamente». */
  readonly abierto: boolean;
  readonly entorno: 'pruebas' | 'real' | null;
  readonly tienda: {
    readonly nombre: string;
    readonly aceptarSolos: boolean;
    readonly conectadaEn: string;
    readonly conectadaPor: string | null;
  } | null;
  /** La conexión a medias de quien mira, de vuelta de Uber: sus tiendas para elegir. */
  readonly conexion: LaConexionAMedias | null;
}

export interface LasIntegraciones {
  readonly minutosDePreparacion: number;
  readonly minutosDelAmbar: number;
  /** El aviso de un pedido nuevo: en todos los aparatos o solo en la caja (0183). */
  readonly suenaEn: 'todos' | 'caja';
  readonly imprimirAlAceptar: boolean;
  readonly uber: UberEnLasIntegraciones;
  /** Glovo (0184): su código y si ya llegan pedidos. */
  readonly glovo: {
    readonly abierto: boolean;
    readonly tienda: {
      readonly codigo: string;
      readonly aceptarSolos: boolean;
      readonly conectadaEn: string;
      /** Nulo: todavía no ha llegado ningún pedido («Esperando a Glovo»). */
      readonly activaEn: string | null;
      readonly cerradaHasta: string | null;
    } | null;
  };
  /**
   * **Lo que se lleva cada plataforma** (0190, la parte 2; antes, Carta › Canales): su comisión en % y
   * su envase por pedido, en céntimos. Nulos, sin poner.
   */
  readonly loQueSeLleva: Readonly<
    Record<
      'uber_eats' | 'glovo',
      { readonly comisionPorcentaje: number | null; readonly envaseCentimos: number | null }
    >
  >;
  /**
   * **El horario en Uber** (M29 · 2): el de Google o el propio, que sube con la carta. Nulo sin Uber
   * conectado o sin la 0168.
   */
  readonly horarioEnUber: ElHorarioEnUber | null;
  /** Uber Eats (0183), Glovo (0184) y Just Eat, en Próximamente. */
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
  const uber = contexto.uber ?? null;
  const tienda = uber === null ? null : await laTiendaDeUber(contexto, localId);
  const conexion =
    uber === null || tienda !== null ? null : await laConexionAMedias(contexto, localId);
  const glovo = contexto.glovo ?? null;
  const tiendaDeGlovo = await laTiendaDeGlovo(contexto, localId);
  const canales = await contexto.sql<
    { canal: string; comision_porcentaje: string | null; envase_centimos: number | null }[]
  >`
    select canal::text as canal, comision_porcentaje::text as comision_porcentaje, envase_centimos
      from estook.canal_de_venta_del_local
     where local_id = ${localId}::uuid and canal::text in ('uber_eats', 'glovo')
  `;
  const loDe = (canal: 'uber_eats' | 'glovo') => {
    const fila = canales.find((c) => c.canal === canal);
    return {
      // Sin poner, la habitual de la plataforma, como al activarlo en Canales (0086).
      comisionPorcentaje:
        fila === undefined
          ? comoEsElCanal(canal).comisionHabitual
          : fila.comision_porcentaje === null
            ? null
            : Number(fila.comision_porcentaje),
      envaseCentimos: fila?.envase_centimos ?? null,
    };
  };
  return {
    minutosDePreparacion: minutos.preparacion,
    minutosDelAmbar: minutos.ambar,
    suenaEn: minutos.suenaEn,
    imprimirAlAceptar: minutos.imprimirAlAceptar,
    uber: {
      abierto: uber !== null,
      entorno: uber?.entorno ?? null,
      tienda:
        tienda === null
          ? null
          : {
              nombre: tienda.nombre,
              aceptarSolos: tienda.aceptarSolos,
              conectadaEn: tienda.conectadaEn,
              conectadaPor: tienda.conectadaPor,
            },
      conexion,
    },
    glovo: {
      abierto: glovo !== null,
      tienda:
        tiendaDeGlovo === null
          ? null
          : {
              codigo: tiendaDeGlovo.codigo,
              aceptarSolos: tiendaDeGlovo.aceptarSolos,
              conectadaEn: tiendaDeGlovo.conectadaEn,
              activaEn: tiendaDeGlovo.activaEn,
              cerradaHasta: tiendaDeGlovo.cerradaHasta,
            },
    },
    loQueSeLleva: { uber_eats: loDe('uber_eats'), glovo: loDe('glovo') },
    horarioEnUber: tienda === null ? null : await elHorarioEnUber(contexto, localId),
    plataformas: [
      {
        id: 'uber_eats',
        estado: tienda !== null ? 'conectada' : uber !== null ? 'sin_conectar' : 'proximamente',
      },
      {
        id: 'glovo',
        estado:
          tiendaDeGlovo !== null ? 'conectada' : glovo !== null ? 'sin_conectar' : 'proximamente',
      },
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

/** Lo mismo, desde Estook (Ajustes › Conexiones): el dueño ve si Uber Eats está conectado (0183). */
export const uberEatsDelLocal = consulta<Record<string, never>, LasIntegraciones>({
  nombre: 'uber_eats_del_local',
  entrada: z.object({}).strict(),
  exige: 'accion.ajustes_del_tpv',
  enElTpv: 'tambien',
  enLosAparatos: ['caja'],

  async ejecutar(contexto) {
    return lasIntegracionesDelLocal(contexto, elLocalDelServicio(contexto));
  },
});
