import { z } from 'zod';
import { loCobradoDeLaCuenta, type LoCobradoDeLaCuenta } from '../caja.ts';
import { esLaLineaDeUnSuplemento } from '../el-envio.ts';
import { loCobradoDe, loQueQuedaDe, type LoCobrado } from '../lo-cobrado.ts';
import { losCanceladosSinVer } from '../el-almacen-de-las-plataformas.ts';
import {
  desdeCuandoEnCocina,
  elPaseHaSalido,
  horaDeCorte,
  jornadaDe,
  fechaOperativa,
  laJornadaEntera,
  elPaseListo,
  laMesaAhora,
  laMesaEnCocina,
  losPasesEnMarcha,
  lasAlergiasQueLleva,
  laRondaDeLaBarra,
  loSiguienteDeLaMesa,
  losPasesDelMenu,
  LAS_PAGINAS_DE_SIEMPRE,
  comoSeVeElNombre,
  comoSeVeLaSeccion,
  laPaginaDeSiempre,
  saleAlFinalDeLaComida,
  loQueProponeElNombre,
  loQueValeEnElBoton,
  type CategoriaFiscal,
  type ColorDeLaBotonera,
  type ColorDelTiempo,
  type ComoVaLaMesa,
  type ElRetrasoDeLaMesa,
  type IconoDeLaSeccion,
  type LaMesaEnCocina,
  type LoQueSabeLaMesa,
  type LosMinutosDeLasMesas,
  type LoSiguiente,
  type LosTiposDelLocal,
  type PaseDeLaBotonera,
  type PaseEnMarcha,
  type QuienLoPrepara,
} from '@estook/dominio';
import { laBotoneraGuardada } from '../botonera.ts';
import { enNombreDelSistema } from '../pago.ts';
import { losQueTraeElReparto } from '../el-reparto.ts';
import { laCategoriaDeLaLinea, losTiposDeHoy } from '../el-iva-del-cobro.ts';
import { loQueEsPorSuNombre, loQueSonLosPlatos } from '../que-es-cada-plato.ts';
import {
  estaPorSalir,
  loQueSustituye,
  losCambiosDe,
  losCambiosDelPlato,
  losCambiosDeLaTarjeta,
  type LosCambiosDelPlato,
  type LosCambiosDeLaTarjeta,
} from '../los-cambios.ts';
import { losGruposDeLosPlatos } from '../opciones.ts';
import {
  laSalaMarca,
  laSalaMarcaAlgo,
  losMinutosDeLaSala,
  loServidoDelLocal,
  type LosMinutosDeLaSala,
} from '../servido.ts';
import { lasSalasDibujadas, type MesaDibujada, type SalaDibujada } from './plano.ts';
import { consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { lasSeccionesDeLosMenus, losMenusDelLocal, losPlatosDelDia } from '../menus.ts';
import { losPlatos as losPlatosDeLaCarta } from './mi-carta.ts';
import {
  comoPaseDeLaMesa,
  comoPlatoDeLaMesa,
  elCalendarioDelLocal,
  elLocalDelServicio,
  elTituloDeLaCuenta,
  elTituloEnLaCocina,
  laJornadaDeHoy,
  lasCuentas,
  losPases,
  losPlatos,
  type FilaDeCuenta,
  type FilaDeLinea,
  type FilaDePase,
} from '../sala.ts';

/**
 * Lo que se lee de la sala y la cocina (M20A · 1, decisión 0106).
 *
 *   el_plano    las zonas y sus mesas, cada una con cómo va
 *   la_mesa     una cuenta con sus platos, sus pases y lo siguiente que toca
 *   la_cocina   las mesas en marcha, esperando o fuera, **sin un solo importe**
 *   la_carta_de_la_sala  lo que se pide: la carta por secciones y los menús de hoy
 *
 * Lo de cada mesa sale del dominio (`sala.ts`): la sala y la cocina no pueden decir
 * cosas distintas porque las calcula la misma función.
 */

const MINUTO = 60_000;

function minutosDesde(contexto: Contexto, desde: string | null): number | null {
  if (desde === null) return null;
  return Math.max(0, Math.floor((contexto.ahora.getTime() - new Date(desde).getTime()) / MINUTO));
}

/** Las cuentas abiertas del local: las que tienen la mesa ocupada. */
async function lasAbiertas(contexto: Contexto, localId: string): Promise<string[]> {
  const filas = await contexto.sql<{ id: string }[]>`
    select id::text as id from estook.cuenta
     where local_id = ${localId}::uuid and liberada_en is null and anulada_en is null
     order by abierta_en
  `;
  return filas.map((f) => f.id);
}

function porCuenta<T extends { cuenta_id: string }>(filas: readonly T[]): Map<string, T[]> {
  const mapa = new Map<string, T[]>();
  for (const fila of filas) mapa.set(fila.cuenta_id, [...(mapa.get(fila.cuenta_id) ?? []), fila]);
  return mapa;
}

/** Lo que vale la cuenta: lo pedido y no quitado, con IVA, como en la carta. */
function elTotal(platos: readonly FilaDeLinea[]): number {
  return platos
    .filter((l) => l.quitada_en === null)
    .reduce((total, l) => total + l.precio_centimos * l.cantidad, 0);
}

function lasIniciales(nombre: string | null): string | null {
  if (nombre === null) return null;
  const partes = nombre.trim().split(/\s+/);
  // «Sara» es «SA», como «Ana» es «AN»: una sola letra no se distingue en el plano.
  if (partes.length === 1) return (partes[0] ?? '').slice(0, 2).toUpperCase();
  return partes
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

// ═══ El plano ═════════════════════════════════════════════════════════════════

/**
 * Libre, o cómo va la mesa (`comoVaLaMesa`, 0163): sin pedir, sin mandar, bebidas, en cocina,
 * listo, toca marchar y cobro.
 */
export type EstadoDeLaMesa = 'libre' | ComoVaLaMesa;

export interface CuentaEnElPlano {
  readonly cuentaId: string;
  readonly titulo: string;
  /** **La venta rápida, por su número del día y su nombre** (0260), por separado para pintarlos. */
  readonly numero: number | null;
  readonly nombre: string | null;
  /**
   * **De otro día** (0260): la jornada de una venta rápida que se quedó sin cerrar («2026-12-24»). No va
   * con lo de ahora: se avisa aparte. Nulo en lo de hoy y en las mesas, que se ven en el plano.
   */
  readonly deOtroDia: string | null;
  readonly tipo: string;
  readonly personas: number | null;
  readonly camarero: string | null;
  readonly camareroId: string | null;
  readonly iniciales: string | null;
  readonly esMia: boolean;
  readonly minutos: number;
  readonly totalCentimos: number;
  /**
   * **Lo pagado y lo que queda** (la mesa que paga y se queda, 0167): lo cobrado de la cuenta y lo
   * que falta de lo que ya se puede cobrar (en una mesa, lo mandado). El plano enseña lo que queda.
   */
  readonly pagadoCentimos: number;
  readonly pendienteCentimos: number;
  /** Todo lo pedido está cobrado y la mesa sigue abierta: «Pagada», en dorado. */
  readonly pagada: boolean;
  /** Para las opciones de la mesa desde el plano, sin tener que abrirla. */
  readonly porPases: boolean;
  readonly notaParaCocina: string | null;
  /** Lo de llevar programado (0121): para cuándo lo quiere el cliente. */
  readonly paraLas: string | null;
  /** «Tienen prisa», y si la cocina llama al camarero (0116). */
  readonly conPrisa: boolean;
  readonly cocinaLlamaEn: string | null;
  /** La alergia de la mesa (0117): «⚠ Gluten» en el plano y en sus opciones. */
  readonly alergias: readonly string[];
  /** El cliente de su reserva (5 · 3): con él, la alergia se puede guardar en su ficha. */
  readonly cliente: string | null;
  readonly loSiguiente: LoSiguiente;
  /** Su camarero ha fichado la salida: «Ana ha fichado la salida» (Anexo 11.8). */
  readonly suCamareroSeHaIdo: boolean;
  /** Cómo va (0163), también para lo de la barra y para llevar, que no tienen mesa. */
  readonly comoVa: ComoVaLaMesa;
  /**
   * Los minutos de lo que dice (0163): sin pedir, desde que se sentaron; sin mandar, desde que se
   * apuntó lo que no se ha mandado (0169); en cocina, desde que se marchó (como su tarjeta); listo y
   * marchar, desde que salió el pase; cobro, desde que la pidieron (o desde lo último); bebidas, desde
   * que se pidió la que no ha llegado o, servido todo, desde que se sirvió (0167). Nulo en lo demás.
   */
  readonly minutosEnElEstado: number | null;
  /** En cocina: el color de su pantalla (verde, ámbar o rojo). Nulo si no, o si nadie tacha. */
  readonly colorDelTiempo: ColorDelTiempo | null;
  /** Si pidió algo de cocina. */
  readonly conComida: boolean;
  /** Los pases en marcha con sus platos (0163): «P1 · 2/3», o «M/P · 5/8» con «Marcha y pasa». */
  readonly enMarcha: readonly PaseEnMarcha[];
  /** El pase que acaba de salir mientras el siguiente espera: «P1 listo». Nulo en «Todo listo». */
  readonly paseListo: number | null;
  /** En rojo (0163, 0167, 0169): lo mismo que `retrasoPor`, en sí o no, para los TPV de antes. */
  readonly retraso: boolean;
  /**
   * **Por qué está en rojo y desde cuándo** (`elRetrasoDeLaMesa`, 0169): sin pedir, sin mandar, la
   * cocina, una bebida, marchar o la cuenta pedida. Nulo si va bien.
   */
  readonly retrasoPor: ElRetrasoDeLaMesa | null;
  /**
   * **Han pedido la cuenta de verdad** (0169): se imprimió o se enseñó, se cobró una parte o se dejó el
   * efectivo en la caja. Sin esto, «Cobro» es el que salta solo a los minutos de acabar.
   */
  readonly pidieronLaCuenta: boolean;
  /**
   * **Han pedido la cuenta y no está pagada** (0171), esté como esté la mesa: con un pase sin marchar
   * sigue en «Marchar P2» con la etiqueta «Cuenta pedida».
   */
  readonly cuentaPedida: boolean;
  /** La cocina ha sacado algo hace menos de los minutos de la campana (0163). */
  readonly campana: boolean;
  /** El efectivo que espera en la caja (0145): «Cobrar efectivo · Ricardo · 40,00 €». */
  readonly pendientes: readonly CobroPendienteEnLaMesa[];
  /**
   * **Lo que se sabe, con sus horas** (0171): el aparato vuelve a contar los minutos, el estado, el
   * rojo y la campana cada segundo con `laMesaAhora`, sin esperar a otra lectura.
   */
  readonly sabe: LoQueSabeLaMesa;
}

/** Un cobro en efectivo que dejó un camarero para la caja (0145). */
export interface CobroPendienteEnLaMesa {
  readonly id: string;
  readonly que: 'toda' | 'platos' | 'parte' | 'importe';
  readonly lineas: readonly string[];
  readonly parte: number | null;
  readonly de: number | null;
  /** Lo que cubre entero, y lo que se cobra en efectivo en la caja. */
  readonly importe: number;
  readonly enEfectivo: number;
  /** Lo cobrado ya en la mesa con tarjeta, Bizum o cheque: va en el mismo ticket. */
  readonly yaPagado: readonly {
    readonly forma: 'tarjeta' | 'bizum' | 'cheque';
    readonly importe: number;
  }[];
  /** Quién lo dejó: «Ricardo». Y si es quien lo lee: en su móvil, «Lleva 25 € a la caja» (0260). */
  readonly por: string;
  readonly esMio: boolean;
  readonly desde: string;
  /** **El descuento** puesto al dejarlo (0173): la caja cobra con él. Nada sin descuento. */
  readonly descuento?: { readonly centimos: number; readonly como: string };
  /** **Con cuánto paga** (0260), si lo dijo el camarero, y lo que deja del cambio. */
  readonly entregado?: number;
  readonly propina?: number;
}

/** Los cobros en efectivo que esperan en la caja, por cuenta (0145). */
export async function losPendientesPorCuenta(
  contexto: Contexto,
  cuentas: readonly string[],
): Promise<Map<string, CobroPendienteEnLaMesa[]>> {
  const porCuenta = new Map<string, CobroPendienteEnLaMesa[]>();
  if (cuentas.length === 0) return porCuenta;
  const filas = await contexto.sql<
    {
      id: string;
      cuenta_id: string;
      que: 'toda' | 'platos' | 'parte' | 'importe';
      lineas: string[] | null;
      parte: number | null;
      de_partes: number | null;
      importe: number;
      ya_pagado: { forma: 'tarjeta' | 'bizum' | 'cheque'; importe: number }[];
      descuento: number;
      descuento_como: string | null;
      por: string;
      marcado_por: string;
      desde: string;
      entregado: number | null;
      propina: number | null;
    }[]
  >`
    select c.id::text as id, c.cuenta_id::text as cuenta_id, c.que, c.lineas::text[] as lineas,
           c.parte, c.de_partes, c.importe, c.ya_pagado, c.descuento, c.descuento_como, p.nombre as por,
           c.marcado_por::text as marcado_por,
           to_char(c.marcado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as desde,
           -- De la fila entera: con la API desplegada antes que la 0214, nulos (lección 225).
           (to_jsonb(c) ->> 'entregado')::integer as entregado,
           (to_jsonb(c) ->> 'propina')::integer as propina
      from estook.cobro_pendiente c join estook.persona p on p.id = c.marcado_por
     where c.cuenta_id = any (${cuentas as string[]}::uuid[])
       and c.cobro_id is null and c.quitado_en is null
     order by c.marcado_en
  `;
  for (const f of filas) {
    const yaPagado = f.ya_pagado.map((p) => ({ forma: p.forma, importe: p.importe }));
    porCuenta.set(f.cuenta_id, [
      ...(porCuenta.get(f.cuenta_id) ?? []),
      {
        id: f.id,
        que: f.que,
        lineas: f.lineas ?? [],
        parte: f.parte,
        de: f.de_partes,
        importe: f.importe,
        // Con el descuento que se puso al dejarlo (0173): lo que de verdad queda por cobrar.
        enEfectivo: f.importe - f.descuento - yaPagado.reduce((suma, p) => suma + p.importe, 0),
        yaPagado,
        por: f.por.trim().split(/\s+/)[0] ?? f.por,
        esMio: f.marcado_por === contexto.personaId,
        desde: f.desde,
        ...(f.descuento > 0
          ? { descuento: { centimos: f.descuento, como: f.descuento_como ?? '' } }
          : {}),
        ...(f.entregado === null ? {} : { entregado: f.entregado }),
        ...((f.propina ?? 0) > 0 ? { propina: f.propina ?? 0 } : {}),
      },
    ]);
  }
  return porCuenta;
}

/** Lo que el plano necesita saber de la cocina del local para pintar el tiempo (0131). */
interface LaCocinaParaElPlano {
  readonly avisoMin: number;
  readonly tardeMin: number;
  /** Solo en papel: nadie tacha, y el tiempo no se pone en rojo (lo marca el camarero, 0132). */
  readonly nadieTacha: boolean;
  /** Los minutos de «Cobro» del local (0132, 0163). */
  readonly minutosParaLaCuenta: number;
  /** Los minutos de «Marchar», de la campana, de la bebida y de la espera (0162, 0163, 0167, 0169). */
  readonly minutos: LosMinutosDeLaSala;
}

export interface SalidaElPlano {
  /**
   * Las salas como se dibujaron en el TPV (T2, `lasSalasDibujadas`): cada mesa con su
   * forma, su tamaño y su giro, y lo que hay en la sala y no se abre.
   */
  readonly zonas: readonly (Omit<SalaDibujada, 'mesas'> & {
    readonly mesas: readonly (MesaDibujada & {
      readonly estado: EstadoDeLaMesa;
      readonly cuenta: CuentaEnElPlano | null;
    })[];
  })[];
  /** Si quien está en este aparato puede dibujar la sala: el lápiz de arriba (Anexo 11.9). */
  readonly puedeDibujar: boolean;
  /** La barra y lo de llevar: abierto y sin mesa. */
  readonly sinMesa: readonly CuentaEnElPlano[];
  /** «Mesa 6 · ha salido todo el 1.º»: lo que toca marchar ahora. */
  readonly tocaMarchar: readonly {
    readonly cuentaId: string;
    readonly titulo: string;
    readonly pase: number;
    /** El pase que ha salido entero: «ha salido todo el 1.º». */
    readonly salioEl: number;
    /** Hace cuántos minutos salió entero (0162): sale aquí a los minutos del local. */
    readonly haceMin?: number;
  }[];
  /** Quién toma nota en el local: a quién se le pueden pasar las mesas. */
  readonly camareros: readonly { readonly id: string; readonly nombre: string }[];
  /** Si la sala marca lo servido (0132): el botón «Servido» de la mesa. */
  readonly marcanServido: boolean;
  /**
   * A los cuántos minutos abierta va la mesa a «A revisar», con el borde rojo de puntos (0170): 150
   * de fábrica, en Ajustes del TPV › Colores.
   */
  readonly minutosParaRevisar: number;
  /**
   * **La hora del servidor al leer** (0171): el aparato la compara con la suya y cuenta los minutos
   * con la del servidor, aunque tenga la hora mal puesta.
   */
  readonly leidoEn: string;
  /** Los minutos del local con los que el aparato vuelve a contar cada mesa (`laMesaAhora`, 0171). */
  readonly minutosDeLasMesas: LosMinutosDeLasMesas;
}

/** La hora ISO más reciente de las que hay; nula si no hay ninguna. */
function laMasReciente(horas: readonly (string | null)[]): string | null {
  const hay = horas.filter((h): h is string => h !== null).sort();
  return hay[hay.length - 1] ?? null;
}

/** La hora ISO más antigua de las que hay; nula si no hay ninguna. */
function laMasAntigua(horas: readonly (string | null | undefined)[]): string | null {
  return horas.filter((h): h is string => typeof h === 'string').sort()[0] ?? null;
}

function enElPlano(
  contexto: Contexto,
  cuenta: FilaDeCuenta,
  platos: readonly FilaDeLinea[],
  pases: readonly FilaDePase[],
  seHanIdo: ReadonlySet<string>,
  cocina: LaCocinaParaElPlano,
  pendientes: readonly CobroPendienteEnLaMesa[],
  /**
   * Cuándo pidieron la cuenta (0163): se imprimió, se cobró una parte o se dejó en la caja. Todas las
   * veces: aquí se queda con la primera después de lo último mandado (0167).
   */
  lasVecesQueLaPidieron: readonly string[],
  loCobrado: LoCobrado | undefined,
  deOtroDia: string | null,
): CuentaEnElPlano {
  // Lo pagado y lo que queda (0167), con la misma cuenta que el cobro.
  const pagadoCentimos = loCobrado?.cobrado ?? 0;
  const pendienteCentimos =
    loCobrado === undefined ? elTotal(platos) : loQueQuedaDe(cuenta.tipo, platos, loCobrado);
  // Sin el envío (0257): no se manda a ningún sitio, y un pedido que solo lo lleva aún está por pedir.
  const sinElEnvio = platos.filter((l) => !esLaLineaDeUnSuplemento(l));
  const sinMandar = sinElEnvio.some((l) => l.quitada_en === null && l.mandada_en === null);
  const pagada = pagadoCentimos > 0 && pendienteCentimos <= 0 && !sinMandar;
  // **Si piden más, ya no esperan la cuenta** (0167): de lo pedida, cuenta lo de después de lo
  // último mandado. Una mesa que pagó una ronda y pide otra vuelve a empezar.
  const loUltimoMandado = laMasReciente(
    platos.filter((l) => l.quitada_en === null).map((l) => l.mandada_en),
  );
  const laPidieronEn = laMasAntigua(
    lasVecesQueLaPidieron.filter((h) => loUltimoMandado === null || h >= loUltimoMandado),
  );
  const enElDominio = sinElEnvio.map(comoPlatoDeLaMesa);
  const susPases = pases.map(comoPaseDeLaMesa);
  const loSiguiente = loSiguienteDeLaMesa(enElDominio, susPases);
  const vivos = platos.filter((l) => l.quitada_en === null);
  const deCocina = vivos.filter((l) => l.destino === 'cocina' && l.mandada_en !== null);
  const deLaBarra = vivos.filter((l) => l.destino === 'barra' && l.mandada_en !== null);
  // **La bebida que no llega** (0167): lo de la barra que la sala aún no ha llevado. Lo tachado en la
  // barra aún hay que llevarlo (0153).
  const bebidaSinServir = deLaBarra.filter((l) => !(l.salio_en !== null && l.servida_en_sala));
  const sinServirDesde = laMasAntigua(bebidaSinServir.map((l) => l.mandada_en));
  // Lo apuntado que no ha salido del aparato (0169): desde que se apuntó lo más antiguo.
  const sinMandarDesde = laMasAntigua(
    vivos.filter((l) => l.mandada_en === null && l.destino !== 'ninguno').map((l) => l.pedida_en),
  );
  const desde = desdeCuandoEnCocina(
    deCocina.map((l) => l.mandada_en as string),
    pases.flatMap((p) => (p.marchado_en === null ? [] : [p.marchado_en])),
  );
  // Lo último que pasó en la mesa: lo último servido (o sacado con «Todo fuera») o pedido.
  const loUltimo = laMasReciente([
    ...vivos.map((l) => l.salio_en),
    ...vivos.map((l) => l.mandada_en),
    ...pases.map((p) => p.fuera_en),
  ]);
  // Lo último que sacó la cocina (0163): de ahí cuentan «Todo listo» y la campana. Lo que marcó
  // servido el propio camarero no le avisa a él.
  const loUltimoDeCocina = laMasReciente([
    ...deCocina.filter((l) => !l.servida_en_sala).map((l) => l.salio_en),
    ...pases.map((p) => p.fuera_en),
  ]);
  // Cuándo salió entero lo de antes del pase que toca marchar (0162): lo último tachado de los
  // pases de delante, o su «Todo fuera».
  const salioElPase =
    loSiguiente.que === 'marchar'
      ? laMasReciente([
          ...vivos
            .filter((l) => l.destino === 'cocina' && l.pase !== null && l.pase < loSiguiente.pase)
            .map((l) => l.salio_en),
          ...pases.filter((p) => p.numero < loSiguiente.pase).map((p) => p.fuera_en),
        ])
      : null;
  // **Lo que se sabe, con sus horas** (0171): el aparato vuelve a contar con esto cada segundo, con la
  // misma función (`laMesaAhora`), y la mesa va en vivo sin esperar a otra lectura.
  const sabe: LoQueSabeLaMesa = {
    loSiguiente,
    enCocina: laMesaEnCocina(enElDominio, susPases),
    conComida: deCocina.length > 0,
    conBebida: deLaBarra.length > 0,
    // Lo servido es lo que la sala marcó: lo tachado en la barra aún hay que llevarlo (0153).
    bebidaPorServir: bebidaSinServir.length > 0,
    pagada,
    sentadosEn: cuenta.abierta_en,
    sinMandarDesde,
    enCocinaDesde: desde,
    loUltimo,
    loUltimoDeCocina,
    salioElPase,
    laPidieronEn,
    sinServirDesde,
    bebidaSalioEn: laMasReciente(deLaBarra.map((l) => l.salio_en)),
    paseListo:
      loSiguiente.que === 'marchar' ? elPaseListo(enElDominio, susPases, loSiguiente.pase) : null,
  };
  const ahora = laMesaAhora(sabe, losMinutosDeLasMesas(cocina), contexto.ahora.getTime());
  return {
    cuentaId: cuenta.id,
    titulo: elTituloDeLaCuenta(cuenta),
    numero: cuenta.numero_de_llevar ?? null,
    nombre: cuenta.nombre,
    deOtroDia,
    tipo: cuenta.tipo,
    personas: cuenta.personas,
    camarero: cuenta.camarero,
    camareroId: cuenta.camarero_id,
    iniciales: lasIniciales(cuenta.camarero),
    esMia: cuenta.camarero_id !== null && cuenta.camarero_id === contexto.personaId,
    minutos: ahora.minutos,
    totalCentimos: elTotal(platos),
    pagadoCentimos,
    pendienteCentimos: Math.max(0, pendienteCentimos),
    pagada,
    porPases: cuenta.por_pases,
    notaParaCocina: cuenta.nota_para_cocina,
    paraLas: cuenta.para_las,
    conPrisa: cuenta.con_prisa,
    cocinaLlamaEn: cuenta.cocina_llama_en,
    alergias: cuenta.alergias,
    cliente: cuenta.cliente,
    loSiguiente,
    suCamareroSeHaIdo: cuenta.camarero_id !== null && seHanIdo.has(cuenta.camarero_id),
    comoVa: ahora.comoVa,
    minutosEnElEstado: ahora.minutosEnElEstado,
    colorDelTiempo: ahora.colorDelTiempo,
    conComida: deCocina.length > 0,
    enMarcha: losPasesEnMarcha(enElDominio, susPases, cuenta.por_pases),
    paseListo: ahora.paseListo,
    retraso: ahora.retrasoPor !== null,
    retrasoPor: ahora.retrasoPor,
    pidieronLaCuenta: ahora.pidieronLaCuenta,
    cuentaPedida: ahora.cuentaPedida,
    campana: ahora.campana,
    pendientes,
    sabe,
  };
}

/** Los minutos del local que miran las mesas, como los quiere el dominio (0171). */
function losMinutosDeLasMesas(cocina: LaCocinaParaElPlano): LosMinutosDeLasMesas {
  return {
    avisoMin: cocina.avisoMin,
    tardeMin: cocina.tardeMin,
    nadieTacha: cocina.nadieTacha,
    minutosParaLaCuenta: cocina.minutosParaLaCuenta,
    marchar: cocina.minutos.marchar,
    campana: cocina.minutos.campana,
    bebida: cocina.minutos.bebida,
    espera: cocina.minutos.espera,
  };
}

/** El pase de cocina más alto antes de este, que es el que acaba de salir. */
function elDeAntes(platos: readonly FilaDeLinea[], pase: number): number {
  const antes = platos
    .filter(
      (l) => l.destino === 'cocina' && l.pase !== null && l.pase < pase && l.quitada_en === null,
    )
    .map((l) => l.pase as number);
  return antes.length === 0 ? pase - 1 : Math.max(...antes);
}

function elEstado(cuenta: CuentaEnElPlano | null): EstadoDeLaMesa {
  return cuenta === null ? 'libre' : cuenta.comoVa;
}

/**
 * **Cuándo pidieron la cuenta** (0163): cada vez que se imprimió o se cobró algo y, sin impresora,
 * cuando se enseñó en la pantalla (0169). El plano se queda con la primera después de lo último
 * mandado (0167). Se mira en nombre del sistema: quien no cobra también tiene que ver la mesa en
 * «Cobro», como la caja.
 *
 * Lo de la pantalla se lee de la fila entera (`to_jsonb`): con la API desplegada antes de migrar no
 * está la columna, y el plano sigue (lección 225).
 */
async function cuandoPidieronLaCuenta(
  contexto: Contexto,
  cuentas: readonly string[],
): Promise<Map<string, string[]>> {
  if (cuentas.length === 0) return new Map();
  const filas = await enNombreDelSistema(
    contexto,
    () => contexto.sql<{ cuenta_id: string; veces: string[] }[]>`
      select cuenta_id::text as cuenta_id,
             array_agg(to_char(desde at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) as veces
        from (
          select t.cuenta_id, t.creado_en as desde from estook.trabajo_de_impresion t
           where t.tipo = 'precuenta' and t.cuenta_id = any (${cuentas as string[]}::uuid[])
          union all
          select c.cuenta_id, c.cobrado_en from estook.cobro c
           where c.cuenta_id = any (${cuentas as string[]}::uuid[])
          union all
          select e.id, (to_jsonb(e) ->> 'la_cuenta_en_pantalla_en')::timestamptz
            from estook.cuenta e
           where e.id = any (${cuentas as string[]}::uuid[])
             and to_jsonb(e) ->> 'la_cuenta_en_pantalla_en' is not null
        ) pedida
         -- Si piden más, ya no esperan la cuenta (0167): cuenta lo de después de lo último mandado,
         -- mirado aquí con toda su precisión (pagar y pedir otra caña caen en el mismo segundo).
       where desde > coalesce((select max(l.mandada_en) from estook.linea_de_cuenta l
                                where l.cuenta_id = pedida.cuenta_id and l.quitada_en is null),
                              '-infinity'::timestamptz)
       group by cuenta_id
    `,
  );
  return new Map(filas.map((f) => [f.cuenta_id, f.veces]));
}

/**
 * **Las cuentas abiertas como las pinta el plano**, cada una con cómo va (`comoVaLaMesa`), con sus
 * platos y lo servido del local. La usan el plano y el Panel (el rediseño, entrega 3: «Mesas
 * ahora», con las que esperan la cuenta): las dos cuentan las mesas igual.
 */
export async function lasCuentasAbiertasEnElPlano(contexto: Contexto, localId: string) {
  const ids = await lasAbiertas(contexto, localId);
  const cuentas = await lasCuentas(contexto, localId, ids);
  const platos = porCuenta(await losPlatos(contexto, ids));
  const pases = porCuenta(await losPases(contexto, ids));
  const todos = await losPendientesPorCuenta(contexto, ids);
  // El de quien reparte (0255) no espera en la caja: viene de camino, y se recibe con lo demás que trae.
  const deCamino = await losQueTraeElReparto(
    contexto,
    [...todos.values()].flatMap((suyos) => suyos.map((p) => p.id)),
  );
  const pendientes = new Map(
    [...todos].map(([cuenta, suyos]) => [cuenta, suyos.filter((p) => !deCamino.has(p.id))]),
  );
  const idos = await contexto.sql<{ persona_id: string }[]>`
    select estook.han_fichado_la_salida(${localId}::uuid)::text as persona_id
  `;
  const seHanIdo = new Set(idos.map((f) => f.persona_id));
  // Los minutos del semáforo de la cocina y si la cocina tacha (0131): el plano pinta el
  // tiempo de cada mesa como lo pinta la pantalla de cocina.
  const [minutosDeLaCocina, servido, minutos, laPidieron, cobrado] = await Promise.all([
    contexto.sql<{ aviso_min: number; tarde_min: number }[]>`
      select aviso_min, tarde_min from estook.la_cocina_del_local(${localId}::uuid)
    `,
    loServidoDelLocal(contexto, localId),
    losMinutosDeLaSala(contexto, localId),
    cuandoPidieronLaCuenta(contexto, ids),
    loCobradoDe(contexto, ids),
  ]);
  const cocina: LaCocinaParaElPlano = {
    avisoMin: minutosDeLaCocina[0]?.aviso_min ?? 10,
    tardeMin: minutosDeLaCocina[0]?.tarde_min ?? 20,
    nadieTacha: servido.cocinaSoloEnPapel,
    minutosParaLaCuenta: servido.minutosParaLaCuenta,
    minutos,
  };
  // Una venta rápida que se quedó sin cerrar otro día (0260): el día, solo si hay alguna abierta.
  const jornada = cuentas.some((c) => c.tipo === 'barra')
    ? await elCalendarioDelLocal(contexto, localId)
    : null;
  const elOtroDia = (c: FilaDeCuenta): string | null => {
    if (jornada === null || c.tipo !== 'barra') return null;
    const suya = jornada(new Date(c.abierta_en));
    return suya < jornada(contexto.ahora) ? suya : null;
  };
  const enPlano = cuentas.map((c) => ({
    fila: c,
    cuenta: enElPlano(
      contexto,
      c,
      platos.get(c.id) ?? [],
      pases.get(c.id) ?? [],
      seHanIdo,
      cocina,
      pendientes.get(c.id) ?? [],
      // Imprimirla, cobrar algo o dejar el efectivo en la caja.
      [...(laPidieron.get(c.id) ?? []), ...(pendientes.get(c.id) ?? []).map((p) => p.desde)],
      cobrado.get(c.id),
      elOtroDia(c),
    ),
  }));
  return { enPlano, platos, servido, minutos, cocina };
}

export const elPlano = consulta<Record<string, never>, SalidaElPlano>({
  nombre: 'el_plano',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    const salas = await lasSalasDibujadas(contexto, localId);
    const dibuja = await contexto.sql<{ puede: boolean }[]>`
      select estook.puede_editar('accion.ajustes_del_tpv', ${localId}::uuid) as puede
    `;
    const [{ enPlano, platos, servido, minutos, cocina }, camareros] = await Promise.all([
      lasCuentasAbiertasEnElPlano(contexto, localId),
      contexto.sql<{ id: string; nombre: string }[]>`
        select p.id::text as id, p.nombre
          from estook.persona p
         where p.id in (select estook.quien_lleva_el_servicio(${localId}::uuid))
           and estook.nivel_de_permiso(p.id, ${localId}::uuid, 'accion.tomar_nota')::text = 'ver_y_editar'
         order by p.nombre
      `,
    ]);
    const porMesa = new Map(
      enPlano.filter((c) => c.fila.mesa_id !== null).map((c) => [c.fila.mesa_id, c.cuenta]),
    );

    return {
      zonas: salas.map((sala) => ({
        ...sala,
        mesas: sala.mesas.map((m) => {
          const cuenta = porMesa.get(m.id) ?? null;
          return { ...m, estado: elEstado(cuenta), cuenta };
        }),
      })),
      // La sala se dibuja en la caja (0115), como el resto de los ajustes del TPV.
      puedeDibujar: dibuja[0]?.puede === true && contexto.sesion?.aparato?.funcion === 'caja',
      sinMesa: enPlano.filter((c) => c.fila.mesa_id === null).map((c) => c.cuenta),
      // Solo lo que ya avisa (0162): a los minutos del local de salir el pase de antes.
      tocaMarchar: enPlano.flatMap((c) =>
        c.cuenta.loSiguiente.que === 'marchar' && c.cuenta.comoVa === 'toca_marchar'
          ? [
              {
                cuentaId: c.cuenta.cuentaId,
                titulo: c.cuenta.titulo,
                pase: c.cuenta.loSiguiente.pase,
                salioEl: elDeAntes(platos.get(c.fila.id) ?? [], c.cuenta.loSiguiente.pase),
                ...(c.cuenta.minutosEnElEstado === null
                  ? {}
                  : { haceMin: c.cuenta.minutosEnElEstado }),
              },
            ]
          : [],
      ),
      camareros,
      marcanServido: laSalaMarcaAlgo(servido),
      minutosParaRevisar: minutos.revisar,
      leidoEn: contexto.ahora.toISOString(),
      minutosDeLasMesas: losMinutosDeLasMesas(cocina),
    };
  },
});

// ═══ Una mesa ═════════════════════════════════════════════════════════════════

export type EstadoDelPlato =
  'sin_mandar' | 'en_espera' | 'en_marcha' | 'salio' | 'en_la_barra' | 'quitado';

export interface PlatoDeLaCuenta {
  readonly id: string;
  readonly platoId: string | null;
  readonly menuId: string | null;
  readonly parteDe: string | null;
  readonly nombre: string;
  readonly cantidad: number;
  readonly precioCentimos: number;
  readonly destino: string;
  readonly pase: number | null;
  readonly nota: string | null;
  readonly estado: EstadoDelPlato;
  readonly salioEn: string | null;
  readonly motivoDeQuitar: string | null;
  readonly vuelve: string | null;
  /** Lo elegido (T3 · 2): «Patatas», «Doble de queso». */
  readonly opciones: readonly string[];
  /** Lo que pesó, si se vende a peso. */
  readonly pesoGramos: number | null;
  /** Lo que lleva, congelado al pedir (0117): la sala lo cruza con la alergia de la mesa. */
  readonly alergenos: readonly string[];
  /** Lo marcó servido la sala (0132): se puede desmarcar desde «Servido». */
  readonly servidoEnSala: boolean;
  /** El plato nuevo de un cambio: lo que había antes, «1 Croquetas» (0132). */
  readonly cambioDe: string | null;
  /**
   * Cuándo salió del aparato hacia cocina o la barra; nulo, sin mandar. Lo mandado a la vez es una
   * ronda: «Repetir pedido» vuelve a pedir la última (el rediseño, 0148).
   */
  readonly mandadaEn: string | null;
  /**
   * **Lo que es para Hacienda** (0185, 1 · 2): con ello el TPV pone el IVA de cada línea, también sin
   * internet. Nulo, la línea de un menú, que va al tipo de lo que lleva.
   */
  readonly paraHacienda: CategoriaFiscal | null;
  /** Su precio de carta: con él se reparte un menú para llevar (art. 79.Dos). Nulo, sin plato. */
  readonly precioDeCartaCentimos: number | null;
  /** Quitado o cambiado: cuántas estaban hechas y han ido a merma (0199, 27). */
  readonly hechas: number | null;
}

export interface SalidaLaMesa {
  readonly cuentaId: string;
  readonly titulo: string;
  readonly tipo: string;
  readonly mesaId: string | null;
  readonly personas: number | null;
  readonly camarero: string | null;
  readonly porPases: boolean;
  readonly notaParaCocina: string | null;
  /** Lo de llevar programado (0121): para cuándo lo quiere el cliente. */
  readonly paraLas: string | null;
  readonly conPrisa: boolean;
  readonly cocinaLlamaEn: string | null;
  /** La alergia de la mesa (0117), en el orden del reglamento. */
  readonly alergias: readonly string[];
  readonly abierta: boolean;
  readonly minutos: number;
  /** Cuándo se sentaron, y la hora del servidor al leer (0171): el aparato cuenta los minutos en vivo. */
  readonly abiertaEn: string;
  readonly leidoEn: string;
  readonly totalCentimos: number;
  readonly platos: readonly PlatoDeLaCuenta[];
  readonly pases: readonly {
    readonly numero: number;
    readonly marchadoEn: string | null;
    readonly haSalido: boolean;
  }[];
  readonly loSiguiente: LoSiguiente;
  /** Qué puede marcar servido la sala aquí (0132): lo de la cocina, lo de la barra. */
  readonly marcanServido: { readonly cocina: boolean; readonly barra: boolean };
  /** Lo ya cobrado (0144): para seguir cobrando por platos o a partes donde se dejó. */
  readonly cobrado: LoCobradoDeLaCuenta;
  /** Los tipos del local hoy (0185, 1 · 2): nulo si no se sabe el del servicio. */
  readonly iva: LosTiposDelLocal | null;
}

function elEstadoDelPlato(linea: FilaDeLinea, pases: readonly FilaDePase[]): EstadoDelPlato {
  if (linea.quitada_en !== null) return 'quitado';
  // El envío nunca se manda, y tampoco espera a que lo manden (0257).
  if (esLaLineaDeUnSuplemento(linea)) return 'salio';
  if (linea.mandada_en === null) return 'sin_mandar';
  // Lo de la barra sale tachado si la barra tiene su pantalla (0117); si no, está en la barra.
  if (linea.salio_en !== null) return 'salio';
  if (linea.destino !== 'cocina') return 'en_la_barra';
  const pase = pases.find((p) => p.numero === linea.pase);
  return pase?.marchado_en === null || pase === undefined ? 'en_espera' : 'en_marcha';
}

export const laMesa = consulta<{ cuenta_id: string }, SalidaLaMesa>({
  nombre: 'la_mesa',
  entrada: z.object({ cuenta_id: z.guid() }).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto, entrada) {
    const localId = elLocalDelServicio(contexto);
    const [cuenta] = await lasCuentas(contexto, localId, [entrada.cuenta_id]);
    if (cuenta === undefined) {
      throw new FalloDeAplicacion('no_existe', { porque: 'Esa mesa no está en este local.' });
    }
    const [platos, pases, servido, iva] = await Promise.all([
      losPlatos(contexto, [cuenta.id]),
      losPases(contexto, [cuenta.id]),
      loServidoDelLocal(contexto, localId),
      losTiposDeHoy(contexto, localId),
    ]);
    const [cobrado, sonLos] = await Promise.all([
      loCobradoDeLaCuenta(contexto, cuenta.id, platos),
      loQueSonLosPlatos(
        contexto,
        localId,
        platos.flatMap((l) => (l.plato_id === null ? [] : [l.plato_id])),
      ),
    ]);
    const enElDominio = platos.filter((l) => !esLaLineaDeUnSuplemento(l)).map(comoPlatoDeLaMesa);
    return {
      cuentaId: cuenta.id,
      titulo: elTituloDeLaCuenta(cuenta),
      tipo: cuenta.tipo,
      mesaId: cuenta.mesa_id,
      personas: cuenta.personas,
      camarero: cuenta.camarero,
      porPases: cuenta.por_pases,
      notaParaCocina: cuenta.nota_para_cocina,
      paraLas: cuenta.para_las,
      conPrisa: cuenta.con_prisa,
      cocinaLlamaEn: cuenta.cocina_llama_en,
      alergias: cuenta.alergias,
      abierta: cuenta.liberada_en === null && cuenta.anulada_en === null,
      minutos: minutosDesde(contexto, cuenta.abierta_en) ?? 0,
      abiertaEn: cuenta.abierta_en,
      leidoEn: contexto.ahora.toISOString(),
      totalCentimos: elTotal(platos),
      platos: platos.map((l) => ({
        id: l.id,
        platoId: l.plato_id,
        menuId: l.menu_id,
        parteDe: l.parte_de,
        nombre: l.nombre,
        cantidad: l.cantidad,
        precioCentimos: l.precio_centimos,
        destino: l.destino,
        pase: l.pase,
        nota: l.nota,
        estado: elEstadoDelPlato(l, pases),
        salioEn: l.salio_en,
        motivoDeQuitar: l.motivo_de_quitar,
        vuelve: l.motivo_de_vuelve,
        opciones: l.opciones.map((o) => o.nombre),
        pesoGramos: l.peso_gramos,
        alergenos: l.alergenos,
        servidoEnSala: l.servida_en_sala,
        cambioDe: l.cambio_de,
        mandadaEn: l.mandada_en,
        paraHacienda: laCategoriaDeLaLinea(l, sonLos),
        precioDeCartaCentimos:
          l.plato_id === null ? null : (sonLos.get(l.plato_id)?.precioDeCarta ?? null),
        hechas: l.hechas,
      })),
      pases: pases.map((p) => ({
        numero: p.numero,
        marchadoEn: p.marchado_en,
        haSalido: elPaseHaSalido(enElDominio, p.numero),
      })),
      loSiguiente: loSiguienteDeLaMesa(enElDominio, pases.map(comoPaseDeLaMesa)),
      marcanServido: {
        cocina: laSalaMarca(servido, 'cocina'),
        barra: laSalaMarca(servido, 'barra'),
      },
      cobrado,
      iva,
    };
  },
});

// ═══ La cocina ════════════════════════════════════════════════════════════════

export interface PlatoEnCocina extends LosCambiosDelPlato {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
  readonly nota: string | null;
  readonly delMenu: boolean;
  readonly salioEn: string | null;
  /** Pedido después de mandar la mesa: «NUEVO». */
  readonly nuevo: boolean;
  /** Su nota o su pase cambió después de mandarlo, y sigue por salir. */
  readonly cambio: boolean;
  /** Se quitó ya en cocina: «ANULADO». */
  readonly anulado: boolean;
  /** Se devolvió y se rehace: «VUELVE», con su motivo. */
  readonly vuelve: string | null;
  /** Lo elegido (T3 · 2): la guarnición, los extras. */
  readonly opciones: readonly string[];
  readonly pesoGramos: number | null;
  /** Lo que lleva de la alergia de la mesa: «LLEVA GLUTEN» (0117). Vacío, nada. */
  readonly lleva: readonly string[];
  /** Lo marcó servido la sala (0132): verde, con quién y «Deshacer». */
  readonly servidoEnSala: boolean;
  /** El nombre de pila de quien lo marcó servido, o de quien lo cambió. */
  readonly servidoPor: string | null;
  /** El plato nuevo de un cambio: lo de antes, «1 Croquetas» (0132). */
  readonly cambioDe: string | null;
  /** El plato cambiado: por cuál, «Bravas». */
  readonly cambiadoA: string | null;
  readonly cambioPor: string | null;
}

/** Con lo que cambió después de mandar (0218): sus franjas y lo de antes. */
export interface TarjetaDeCocina extends LosCambiosDeLaTarjeta {
  readonly cuentaId: string;
  readonly titulo: string;
  readonly tipo: string;
  readonly personas: number | null;
  readonly camarero: string | null;
  readonly camareroId: string | null;
  readonly notaParaCocina: string | null;
  /** Lo de llevar programado (0121): para cuándo lo quiere el cliente. */
  readonly paraLas: string | null;
  readonly porPases: boolean;
  /** «Tienen prisa» (0116): sube arriba, con su franja. */
  readonly conPrisa: boolean;
  /** Cuándo la cocina llamó al camarero, si todavía no ha dicho «Ya voy». */
  readonly cocinaLlamaEn: string | null;
  /** La alergia de la mesa (0117): la franja roja. La cocina no confirma nada: lo ve. */
  readonly alergias: readonly string[];
  readonly estado: LaMesaEnCocina;
  /**
   * La anuló un jefe, o se liberó con «Que la cocina lo anule» (0170): la cocina deja de hacerla. Va
   * a «Fuera» con su motivo («Mesa liberada»).
   */
  readonly anulada: string | null;
  /**
   * **El pedido que canceló la plataforma, sin ver** (0193): se queda en rojo en su sitio, «Pedido
   * cancelado · Uber Eats», hasta su «OK, visto». Una API de antes no lo dice.
   */
  readonly cancelado?: 'uber_eats' | 'glovo' | null;
  /**
   * **La mesa ya se liberó** (0170): se fueron. Lo que quede se hace para llevar (la cocina lo
   * sigue), y no hay camarero a quien llamar.
   */
  readonly liberada: boolean;
  readonly llegoEn: string;
  /** Desde la llegada, o desde la última marcha si la hubo. */
  readonly minutos: number;
  readonly ultimaMarcha: string | null;
  readonly fueraEn: string | null;
  readonly pases: readonly {
    readonly numero: number;
    readonly marchadoEn: string | null;
    readonly fueraEn: string | null;
    readonly platos: readonly PlatoEnCocina[];
  }[];
}

export interface SalidaLaCocina {
  readonly enMarcha: readonly TarjetaDeCocina[];
  readonly esperando: readonly TarjetaDeCocina[];
  readonly fuera: readonly TarjetaDeCocina[];
}

/** El principio de la jornada de hoy, con la hora de corte del local (M16a). */
async function elPrincipioDeHoy(contexto: Contexto, localId: string): Promise<string> {
  // Por `la_cocina_del_local` (0116): la pantalla de cocina no lee el local.
  const filas = await contexto.sql<{ zona_horaria: string; hora_de_corte: string }[]>`
    select zona_horaria, hora_de_corte from estook.la_cocina_del_local(${localId}::uuid)
  `;
  const local = filas[0];
  if (local === undefined) throw new FalloDeAplicacion('local_ajeno');
  const corte = horaDeCorte(local.hora_de_corte);
  const hoy = jornadaDe(contexto.ahora, local.zona_horaria, corte);
  return laJornadaEntera(hoy, local.zona_horaria, corte).empieza.toISOString();
}

/** Si cambió algo del plato y aún está por salir. */
function haCambiado(l: FilaDeLinea): boolean {
  return estaPorSalir(l) && (l.nota_cambiada_en !== null || losCambiosDe(l.cambios).length > 0);
}

/** Lo que cambió en la tarjeta (0218). A la que se anuló o se dejó no le cambia nada. */
function loQueCambioEn(
  contexto: Contexto,
  cuenta: FilaDeCuenta,
  sitio: 'cocina' | 'barra',
  platos: readonly FilaDeLinea[],
  nombreDe: LosNombresDeLaSala,
): LosCambiosDeLaTarjeta {
  return losCambiosDeLaTarjeta(
    cuenta,
    sitio,
    laCocinaLaDeja(cuenta) === null ? platos : [],
    contexto.ahora,
    (id) => (id === null ? null : dePila(nombreDe.get(id))),
  );
}

/** Los nombres de pila de quien lleva el servicio, para «Lucía ha marcado servido». */
export type LosNombresDeLaSala = ReadonlyMap<string, string>;

/** De pila: «Lucía», no «Lucía Pérez». */
function dePila(nombre: string | undefined): string | null {
  if (nombre === undefined) return null;
  return nombre.trim().split(/\s+/)[0] ?? nombre;
}

/** Lo servido por la sala y lo cambiado (0132), para la tarjeta de cocina. */
function loServidoYCambiado(
  l: FilaDeLinea,
  platos: readonly FilaDeLinea[],
  nombreDe: LosNombresDeLaSala,
): Pick<
  PlatoEnCocina,
  'servidoEnSala' | 'servidoPor' | 'cambioDe' | 'cambiadoA' | 'cambioPor' | keyof LosCambiosDelPlato
> {
  const nueva = l.cambiada_por === null ? undefined : platos.find((x) => x.id === l.cambiada_por);
  return {
    servidoEnSala: l.servida_en_sala,
    servidoPor:
      l.servida_en_sala && l.salio_por !== null ? dePila(nombreDe.get(l.salio_por)) : null,
    cambioDe: loQueSustituye(l, platos),
    cambiadoA: nueva?.nombre ?? null,
    ...losCambiosDelPlato(l, platos),
    cambioPor:
      l.cambiada_por !== null && l.quitada_por !== null
        ? dePila(nombreDe.get(l.quitada_por))
        : null,
  };
}

/**
 * **Si la cocina deja la mesa** y por qué: la anuló un jefe, con su motivo, o se liberó con «Que la
 * cocina lo anule» (0170). Nulo si la cocina la sigue haciendo.
 */
function laCocinaLaDeja(
  cuenta: FilaDeCuenta,
): { readonly motivo: string; readonly en: string } | null {
  if (cuenta.anulada_en !== null) {
    return { motivo: cuenta.motivo_de_anular ?? '', en: cuenta.anulada_en };
  }
  if (cuenta.cocina_la_deja_en !== null) {
    return { motivo: 'Mesa liberada', en: cuenta.cocina_la_deja_en };
  }
  return null;
}

function laTarjeta(
  contexto: Contexto,
  cuenta: FilaDeCuenta,
  platos: readonly FilaDeLinea[],
  pases: readonly FilaDePase[],
  nombreDe: LosNombresDeLaSala,
): TarjetaDeCocina | null {
  const deCocina = platos.filter((l) => l.destino === 'cocina' && l.mandada_en !== null);
  if (deCocina.length === 0) return null;
  const laDeja = laCocinaLaDeja(cuenta);
  const anulada = laDeja?.motivo ?? null;
  const estado =
    anulada === null
      ? laMesaEnCocina(platos.map(comoPlatoDeLaMesa), pases.map(comoPaseDeLaMesa))
      : 'fuera';
  const llegoEn = deCocina.map((l) => l.mandada_en as string).sort()[0] as string;
  const marchas = pases.flatMap((p) => (p.marchado_en === null ? [] : [p.marchado_en])).sort();
  const ultimaMarcha = marchas.length > 1 ? (marchas[marchas.length - 1] ?? null) : null;
  const fueras = pases.flatMap((p) => (p.fuera_en === null ? [] : [p.fuera_en])).sort();
  const numeros = [...new Set(deCocina.map((l) => l.pase as number))].sort((a, b) => a - b);
  return {
    cuentaId: cuenta.id,
    titulo: elTituloEnLaCocina(cuenta),
    tipo: cuenta.tipo,
    personas: cuenta.personas,
    camarero: cuenta.camarero,
    camareroId: cuenta.camarero_id,
    notaParaCocina: cuenta.nota_para_cocina,
    paraLas: cuenta.para_las,
    porPases: cuenta.por_pases,
    conPrisa: cuenta.con_prisa,
    cocinaLlamaEn: cuenta.cocina_llama_en,
    alergias: cuenta.alergias,
    ...loQueCambioEn(contexto, cuenta, 'cocina', platos, nombreDe),
    estado,
    anulada,
    liberada: cuenta.liberada_en !== null,
    llegoEn,
    // Con la misma cuenta que el plano de la sala (0131).
    minutos:
      minutosDesde(
        contexto,
        desdeCuandoEnCocina(
          deCocina.map((l) => l.mandada_en as string),
          marchas,
        ),
      ) ?? 0,
    ultimaMarcha,
    fueraEn:
      laDeja !== null ? laDeja.en : estado === 'fuera' ? (fueras[fueras.length - 1] ?? null) : null,
    pases: numeros.map((numero) => {
      const pase = pases.find((p) => p.numero === numero);
      return {
        numero,
        marchadoEn: pase?.marchado_en ?? null,
        fueraEn: pase?.fuera_en ?? null,
        // Sin precio: la cocina no recibe un importe, tampoco en la respuesta (Anexo 3.2).
        platos: deCocina
          .filter((l) => l.pase === numero)
          .map((l) => ({
            id: l.id,
            nombre: l.nombre,
            cantidad: l.cantidad,
            nota: l.nota,
            delMenu: l.parte_de !== null,
            salioEn: l.salio_en,
            nuevo: l.mandada_en !== null && l.mandada_en > llegoEn,
            cambio: haCambiado(l),
            anulado: l.quitada_en !== null,
            vuelve: l.motivo_de_vuelve,
            opciones: l.opciones.map((o) => o.nombre),
            pesoGramos: l.peso_gramos,
            lleva: lasAlergiasQueLleva(l.alergenos, cuenta.alergias),
            ...loServidoYCambiado(l, platos, nombreDe),
          })),
      };
    }),
  };
}

/**
 * Las cuentas con algo mandado a la cocina o a la barra: las abiertas, y las de hoy ya
 * liberadas o anuladas, para «Acabados»: una mesa anulada no desaparece sin más, la cocina
 * la ve anulada y sabe que deja de hacerla.
 */
async function lasCuentasCon(
  contexto: Contexto,
  localId: string,
  destino: 'cocina' | 'barra',
): Promise<string[]> {
  const desde = await elPrincipioDeHoy(contexto, localId);
  const filas = await contexto.sql<{ id: string }[]>`
    select c.id::text as id
      from estook.cuenta c
     where c.local_id = ${localId}::uuid
       and ((c.liberada_en is null and c.anulada_en is null) or c.abierta_en >= ${desde}::timestamptz)
       and c.unida_a is null
       and exists (
         select 1 from estook.linea_de_cuenta l
          where l.cuenta_id = c.id and l.destino = ${destino} and l.mandada_en is not null
       )
     order by c.abierta_en
  `;
  return filas.map((f) => f.id);
}

/**
 * **Lo de la cocina de un local** (M20A · 1; 0116): sus mesas en marcha, esperando y fuera,
 * sin un importe. Lo leen quien cocina y **la pantalla de cocina**, que no tiene sesión.
 */
export async function laCocinaDelLocal(
  contexto: Contexto,
  localId: string,
  nombreDe: LosNombresDeLaSala = new Map(),
): Promise<SalidaLaCocina> {
  const ids = await lasCuentasCon(contexto, localId, 'cocina');
  const cuentas = await lasCuentas(contexto, localId, ids);
  const platos = porCuenta(await losPlatos(contexto, ids));
  const pases = porCuenta(await losPases(contexto, ids));
  const sinCancelar = cuentas.flatMap((c) => {
    const t = laTarjeta(contexto, c, platos.get(c.id) ?? [], pases.get(c.id) ?? [], nombreDe);
    return t === null ? [] : [t];
  });
  // **El pedido cancelado por la plataforma se queda en su sitio, en rojo** (0193) hasta su «OK,
  // visto»: la cocina no lo pierde de golpe. Después, a Acabados como lo anulado.
  const sinVer = await losCanceladosSinVer(
    contexto,
    localId,
    sinCancelar.filter((t) => t.anulada !== null).map((t) => t.cuentaId),
  );
  const tarjetas = sinCancelar.map((t) => {
    const plataforma = sinVer.get(t.cuentaId);
    return plataforma === undefined
      ? t
      : { ...t, estado: 'en_marcha' as const, cancelado: plataforma };
  });
  // Lo cancelado sin ver, lo primero; «Tienen prisa» (0116); después, lo que va tarde: el que más
  // lleva esperando.
  const enMarcha = tarjetas
    .filter((t) => t.estado === 'en_marcha')
    .sort(
      (a, b) =>
        Number(b.cancelado != null) - Number(a.cancelado != null) ||
        Number(b.conPrisa) - Number(a.conPrisa) ||
        b.minutos - a.minutos,
    );
  return {
    enMarcha,
    esperando: tarjetas.filter((t) => t.estado === 'esperando'),
    fuera: tarjetas
      .filter((t) => t.estado === 'fuera')
      .sort((a, b) => (b.fueraEn ?? '').localeCompare(a.fueraEn ?? '')),
  };
}

/**
 * **La tarjeta de la barra de una mesa** (T4 · 2, 0117): la misma que la de cocina, con lo
 * que prepara la barra. Sin pases: todo sale en cuanto llega, así que es un solo bloque, ya
 * en marcha. Y **solo su ronda** (`laRondaDeLaBarra`): lo que se pide con lo de antes ya
 * servido empieza tarjeta nueva, para que no crezca con todo lo de la noche.
 */
function laTarjetaDeLaBarra(
  contexto: Contexto,
  cuenta: FilaDeCuenta,
  platos: readonly FilaDeLinea[],
  nombreDe: LosNombresDeLaSala,
): TarjetaDeCocina | null {
  const deLaBarra = platos.filter((l) => l.destino === 'barra' && l.mandada_en !== null);
  const ronda = laRondaDeLaBarra(
    deLaBarra.map((l) => ({
      id: l.id,
      mandadaEn: l.mandada_en as string,
      salioEn: l.salio_en,
      quitadaEn: l.quitada_en,
    })),
  );
  if (ronda === null) return null;
  const enLaRonda = new Set(ronda.ids);
  const laDeja = laCocinaLaDeja(cuenta);
  const anulada = laDeja?.motivo ?? null;
  const fuera = laDeja !== null || ronda.pendientes === 0;
  const fueraEn = !fuera ? null : laDeja !== null ? laDeja.en : ronda.fueraEn;
  return {
    cuentaId: cuenta.id,
    titulo: elTituloEnLaCocina(cuenta),
    tipo: cuenta.tipo,
    personas: cuenta.personas,
    camarero: cuenta.camarero,
    camareroId: cuenta.camarero_id,
    notaParaCocina: cuenta.nota_para_cocina,
    paraLas: cuenta.para_las,
    porPases: false,
    conPrisa: cuenta.con_prisa,
    cocinaLlamaEn: cuenta.cocina_llama_en,
    alergias: cuenta.alergias,
    ...loQueCambioEn(contexto, cuenta, 'barra', platos, nombreDe),
    estado: fuera ? 'fuera' : 'en_marcha',
    anulada,
    liberada: cuenta.liberada_en !== null,
    llegoEn: ronda.llegoEn,
    minutos: minutosDesde(contexto, ronda.llegoEn) ?? 0,
    ultimaMarcha: null,
    fueraEn,
    pases: [
      {
        // Un solo bloque, «marchado» al llegar: en la barra no se espera a nadie.
        numero: 0,
        marchadoEn: ronda.llegoEn,
        fueraEn,
        platos: deLaBarra
          .filter((l) => enLaRonda.has(l.id))
          .map((l) => ({
            id: l.id,
            nombre: l.nombre,
            cantidad: l.cantidad,
            nota: l.nota,
            delMenu: l.parte_de !== null,
            salioEn: l.salio_en,
            nuevo: (l.mandada_en as string) > ronda.llegoEn,
            cambio: haCambiado(l),
            anulado: l.quitada_en !== null,
            vuelve: l.motivo_de_vuelve,
            opciones: l.opciones.map((o) => o.nombre),
            pesoGramos: l.peso_gramos,
            lleva: lasAlergiasQueLleva(l.alergenos, cuenta.alergias),
            ...loServidoYCambiado(l, platos, nombreDe),
          })),
      },
    ],
  };
}

/** **Lo de la barra de un local** (T4 · 2, 0117), para su pantalla: como la cocina, sin un importe. */
export async function laBarraDelLocal(
  contexto: Contexto,
  localId: string,
  nombreDe: LosNombresDeLaSala = new Map(),
): Promise<SalidaLaCocina> {
  const ids = await lasCuentasCon(contexto, localId, 'barra');
  const cuentas = await lasCuentas(contexto, localId, ids);
  const platos = porCuenta(await losPlatos(contexto, ids));
  const tarjetas = cuentas.flatMap((c) => {
    const t = laTarjetaDeLaBarra(contexto, c, platos.get(c.id) ?? [], nombreDe);
    return t === null ? [] : [t];
  });
  return {
    enMarcha: tarjetas
      .filter((t) => t.estado === 'en_marcha')
      .sort((a, b) => Number(b.conPrisa) - Number(a.conPrisa) || b.minutos - a.minutos),
    esperando: [],
    fuera: tarjetas
      .filter((t) => t.estado === 'fuera')
      .sort((a, b) => (b.fueraEn ?? '').localeCompare(a.fueraEn ?? '')),
  };
}

export const laCocina = consulta<Record<string, never>, SalidaLaCocina>({
  nombre: 'la_cocina',
  deEstookTpv: true,
  entrada: z.object({}).strict(),
  exige: 'accion.cocinar',
  enElTpv: 'tambien',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    // Quien lleva el servicio, para «Lucía ha marcado servido» (0132), como en el plano.
    const nombres = await contexto.sql<{ id: string; nombre: string }[]>`
      select p.id::text as id, p.nombre from estook.persona p
       where p.id in (select estook.quien_lleva_el_servicio(${localId}::uuid))
    `;
    return laCocinaDelLocal(contexto, localId, new Map(nombres.map((n) => [n.id, n.nombre])));
  },
});

// ═══ La carta de la sala ══════════════════════════════════════════════════════

export interface PlatoDeLaSala {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number;
  readonly miniatura: string | null;
  /** La grande: la cabecera del plato, al tocarlo en la mesa (0199, 27). */
  readonly foto: string | null;
  readonly agotado: boolean;
  /** Los puestos a mano y los que trae su receta, juntos: la sala no distingue. */
  readonly alergenos: readonly string[];
  /** Lo que vale en su botón: lo suyo, o lo de su página (T3, Anexo 11.11). */
  readonly quienLoPrepara: QuienLoPrepara;
  readonly pase: PaseDeLaBotonera;
  readonly color: ColorDeLaBotonera | null;
  /** Lo que se pregunta al pedirlo (T3 · 2): la guarnición, los extras, el «¿Con qué?». */
  readonly grupos: readonly GrupoParaPedir[];
  /** Se vende a peso: su precio es el del kilo, y al pedirlo se dice cuánto pesa. */
  readonly aPeso: boolean;
  /** Lo que es para Hacienda (0185, 1 · 2): el IVA de su línea, en la venta rápida y sin internet. */
  readonly paraHacienda: CategoriaFiscal;
}

export interface GrupoParaPedir {
  readonly id: string;
  readonly nombre: string;
  readonly minimo: number;
  readonly maximo: number;
  readonly opciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly precioCentimos: number;
    /** Los alérgenos de lo que añade (0117), para avisar al pedir: el extra de queso. */
    readonly alergenos: readonly string[];
  }[];
}

/** Una sección de la botonera; sin montar, una sección de la carta (T3). */
export interface PaginaDeLaSala {
  readonly id: string;
  readonly nombre: string;
  /** Su color y su icono, como se ven (R3, 0133): lo del local, o lo que propone su nombre. */
  readonly color: ColorDeLaBotonera | null;
  readonly icono: IconoDeLaSeccion;
  /** Qué pestaña se marca sola al abrirla (Anexo 11.10). */
  readonly pase: PaseDeLaBotonera;
  /** «Pan y agua» o «Cafés» (0112): no es la que se abre sola al sentarse. */
  readonly deSiempre: 'pan' | 'cafes' | null;
  readonly platos: readonly PlatoDeLaSala[];
}

export interface MenuDeLaSala {
  readonly id: string;
  readonly nombre: string;
  readonly precioCentimos: number;
  readonly entraPan: boolean;
  readonly entraCafe: boolean;
  readonly secciones: readonly {
    readonly id: string;
    readonly nombre: string;
    readonly esPostre: boolean;
    readonly esBebida: boolean;
    /** En qué pase sale lo de esta sección; nulo, a la barra (`losPasesDelMenu`). */
    readonly pase: number | null;
    readonly platos: readonly {
      readonly platoId: string;
      readonly nombre: string;
      readonly suplementoCentimos: number;
      readonly agotado: boolean;
      /** Lo que lleva (0117), como en la carta: para avisar de la alergia de la mesa. */
      readonly alergenos: readonly string[];
      /** Lo que es para Hacienda y su precio de carta: el menú para llevar se reparte (0185, 1 · 2). */
      readonly paraHacienda: CategoriaFiscal;
      readonly precioDeCartaCentimos: number | null;
    }[];
  }[];
}

export interface SalidaLaCartaDeLaSala {
  readonly hoy: string;
  /** Si la botonera está montada; sin montar, una página por sección de la carta. */
  readonly montada: boolean;
  /** Las páginas de la botonera, en su orden; sin platos, no salen. */
  readonly paginas: readonly PaginaDeLaSala[];
  /**
   * **Recomendados** (0120; Richi, 21-nov: «solo "Recomendados"»): lo que la casa recomienda, sin
   * lo agotado y solo lo que está en la botonera. **Vacío si no recomienda nada**: entonces la
   * sección no sale en el TPV (R3, 0133).
   */
  readonly recomendados: readonly PlatoDeLaSala[];
  /** Los menús que se sirven hoy, con precio y lo que vale hoy (M10 · 2). */
  readonly menus: readonly MenuDeLaSala[];
  /** Los tipos del local hoy (0185, 1 · 2): nulo si no se sabe el del servicio. */
  readonly iva: LosTiposDelLocal | null;
  /**
   * **Lo que sale al final** (0185, 5.4): los cafés, las copas y los licores, por su id. En la cuenta
   * van a «Cafés y copas», el último grupo, estén o no en un botón y aunque ya no estén en la carta.
   */
  readonly alFinal: readonly string[];
  /** Esta API entiende a cuánto se vendió sin internet (0197): una de antes lo rechazaría. */
  readonly subeLoVendido: true;
}

/** Del 1 (lunes) al 7 (domingo), como `menu.dias`. */
function elDiaDeLaSemana(fecha: string): number {
  const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return dia === 0 ? 7 : dia;
}

export const laCartaDeLaSala = consulta<Record<string, never>, SalidaLaCartaDeLaSala>({
  nombre: 'la_carta_de_la_sala',
  entrada: z.object({}).strict(),
  exige: 'accion.tomar_nota',
  enElTpv: 'solo',

  async ejecutar(contexto) {
    const localId = elLocalDelServicio(contexto);
    // La jornada, no el calendario: la cena que acaba a la una es del menú del día de antes.
    const hoy = fechaOperativa(await laJornadaDeHoy(contexto, localId));
    const [secciones, platos, sirve, menus, botonera, recomendadosIds, grupos, aPeso] =
      await Promise.all([
        contexto.sql<
          {
            id: string;
            nombre: string;
            color: ColorDeLaBotonera | null;
            icono: IconoDeLaSeccion | null;
            al_final: boolean;
          }[]
        >`
        select id::text as id, nombre, color, icono,
               coalesce((to_jsonb(s) ->> 'sale_al_final')::boolean, false) as al_final
          from estook.seccion_de_carta s
         where local_id = ${localId}::uuid
         order by orden, nombre
      `,
        losPlatosDeLaCarta(contexto, localId),
        contexto.sql<{ sirve: boolean | null }[]>`
        select sirve_menus as sirve from estook.local where id = ${localId}::uuid
      `,
        losMenusDelLocal(contexto, localId),
        laBotoneraGuardada(contexto, localId),
        contexto.sql<{ id: string }[]>`
        select id::text as id from estook.plato
         where local_id = ${localId}::uuid and recomendado and activo
      `,
        losGruposDeLosPlatos(contexto, localId),
        contexto.sql<{ id: string }[]>`
        select id::text as id from estook.plato where local_id = ${localId}::uuid and a_peso
      `,
      ]);
    const aPesoIds = new Set(aPeso.map((f) => f.id));
    // Lo que es cada plato para Hacienda y los tipos del local (0185, 1 · 2).
    const [sonLos, iva] = await Promise.all([
      loQueSonLosPlatos(
        contexto,
        localId,
        platos.map((p) => p.id),
      ),
      losTiposDeHoy(contexto, localId),
    ]);
    const queEs = (id: string, nombre: string) =>
      sonLos.get(id)?.categoria ?? loQueEsPorSuNombre(nombre);

    // Lo que se pide de la carta: activo, en la carta y con precio. Lo agotado sale
    // apagado, para que el camarero lo vea y no lo ofrezca (M10 · 1).
    const deLaCarta = platos.filter((p) => p.activo && p.enLaCarta && p.precioCentimos !== null);
    const agotados = new Set(platos.filter((p) => p.agotado !== null).map((p) => p.id));
    const comoDeLaSala = (
      p: (typeof platos)[number],
      vale: {
        readonly quienLoPrepara: QuienLoPrepara;
        readonly pase: PaseDeLaBotonera;
        readonly color: ColorDeLaBotonera | null;
      },
    ): PlatoDeLaSala => ({
      id: p.id,
      nombre: p.nombre,
      precioCentimos: p.precioCentimos ?? 0,
      miniatura: p.miniatura,
      foto: p.foto,
      paraHacienda: queEs(p.id, p.nombre),
      agotado: p.agotado !== null,
      alergenos: [...new Set([...p.alergenos, ...p.alergenosDeLaReceta])],
      ...vale,
      // Lo que gasta cada opción no sale de aquí: la sala ve su nombre, su precio y lo que lleva.
      grupos: (grupos.get(p.id) ?? []).map((g) => ({
        id: g.id,
        nombre: g.nombre,
        minimo: g.minimo,
        maximo: g.maximo,
        opciones: g.opciones.map((o) => ({
          id: o.id,
          nombre: o.nombre,
          precioCentimos: o.precioCentimos,
          alergenos: o.alergenos,
        })),
      })),
      aPeso: aPesoIds.has(p.id),
    });

    const montada = botonera.camino !== null;
    let paginas: PaginaDeLaSala[];
    if (montada) {
      // **La botonera manda**: sus páginas, en su orden, y en cada una sus botones, que
      // apuntan a su plato de la carta (precio, foto y agotado son los de la carta).
      const porId = new Map(deLaCarta.map((p) => [p.id, p]));
      paginas = botonera.paginas
        .map((g) => ({
          id: g.id,
          nombre: g.nombre,
          color: g.color,
          icono: g.icono,
          pase: g.pase,
          deSiempre: g.deSiempre,
          platos: botonera.botones
            .filter((b) => b.paginaId === g.id)
            .flatMap((b) => {
              const plato = porId.get(b.platoId);
              if (plato === undefined) return [];
              return [
                comoDeLaSala(plato, {
                  ...loQueValeEnElBoton(g, b),
                  color: b.color ?? g.color,
                }),
              ];
            }),
        }))
        .filter((g) => g.platos.length > 0);
    } else {
      // Sin montar, la carta como hasta T3: una página por sección, con lo que propone su
      // nombre; el pan y el agua, en «Pan y agua», y los cafés, en «Cafés», como en
      // cualquier TPV (0112); lo que no tiene sección, en «Sin sección».
      // El color y el icono, los que propone el nombre (R3, 0133): sin montar no hay nada elegido.
      const deLaSeccion = (nombre: string) => ({
        ...loQueProponeElNombre(nombre),
        color: comoSeVeElNombre(nombre).color,
      });
      const nombreDeLaSeccion = new Map(secciones.map((x) => [x.id, x.nombre]));
      const deSiempre = (p: (typeof deLaCarta)[number]) =>
        laPaginaDeSiempre(
          p.nombre,
          p.seccionId === null ? null : (nombreDeLaSeccion.get(p.seccionId) ?? null),
        );
      const lasDeSiempre = (tipo: 'pan' | 'cafes'): PaginaDeLaSala => {
        const g = LAS_PAGINAS_DE_SIEMPRE[tipo];
        const seVe = comoSeVeElNombre(g.nombre);
        const vale = { quienLoPrepara: g.quienLoPrepara, pase: g.pase, color: seVe.color };
        return {
          id: `de-siempre-${tipo}`,
          nombre: g.nombre,
          ...seVe,
          pase: g.pase,
          deSiempre: tipo,
          platos: deLaCarta.filter((p) => deSiempre(p) === tipo).map((p) => comoDeLaSala(p, vale)),
        };
      };
      const queda = deLaCarta.filter((p) => deSiempre(p) === null);
      paginas = [
        lasDeSiempre('pan'),
        ...secciones.map((s) => {
          const seVe = comoSeVeLaSeccion(s);
          const vale = { ...deLaSeccion(s.nombre), color: seVe.color };
          return {
            id: s.id,
            nombre: s.nombre,
            ...seVe,
            pase: vale.pase,
            deSiempre: null,
            platos: queda.filter((p) => p.seccionId === s.id).map((p) => comoDeLaSala(p, vale)),
          };
        }),
      ];
      const vale = deLaSeccion('');
      const sueltos = queda.filter((p) => p.seccionId === null).map((p) => comoDeLaSala(p, vale));
      if (sueltos.length > 0) {
        paginas.push({
          id: 'sin-seccion',
          nombre: 'Sin sección',
          ...comoSeVeElNombre('Sin sección'),
          pase: '1',
          deSiempre: null,
          platos: sueltos,
        });
      }
      paginas.push(lasDeSiempre('cafes'));
      paginas = paginas.filter((g) => g.platos.length > 0);
    }

    // «Recomendados» (0120): lo que la casa recomienda, en el orden de la botonera, sin lo agotado.
    const enPaginas = new Map(paginas.flatMap((g) => g.platos.map((p) => [p.id, p] as const)));
    const losRecomendados = new Set(recomendadosIds.map((f) => f.id));
    const recomendados = [...enPaginas.values()].filter(
      (p) => losRecomendados.has(p.id) && !agotados.has(p.id),
    );

    // Los menús de hoy: el del día si hoy se sirve, y los otros siempre; con precio.
    const hoyEs = elDiaDeLaSemana(hoy);
    const queSeSirven =
      sirve[0]?.sirve === true
        ? menus.filter(
            (m) =>
              m.precioCentimos !== null &&
              (m.clase !== 'del_dia' || m.diasQueSeSirve.includes(hoyEs)),
          )
        : [];
    const seccionesDeLosMenus = await lasSeccionesDeLosMenus(
      contexto,
      queSeSirven.map((m) => m.id),
    );
    const loQueLleva = new Map(
      platos.map((p) => [p.id, [...new Set([...p.alergenos, ...p.alergenosDeLaReceta])]]),
    );
    const delMenu: MenuDeLaSala[] = [];
    for (const menu of queSeSirven) {
      const susSecciones = seccionesDeLosMenus.filter((s) => s.menuId === menu.id && s.incluida);
      const pases = losPasesDelMenu(susSecciones);
      const losDeHoy = await losPlatosDelDia(contexto, menu.id, hoy);
      if (losDeHoy.length === 0) continue;
      delMenu.push({
        id: menu.id,
        nombre: menu.nombre,
        precioCentimos: menu.precioCentimos ?? 0,
        entraPan: menu.entraPan,
        entraCafe: menu.entraCafe,
        secciones: susSecciones.map((s) => ({
          id: s.id,
          nombre: s.nombre,
          esPostre: s.esPostre,
          esBebida: s.esBebida,
          pase: pases.get(s.id) ?? null,
          platos: losDeHoy
            .filter((p) => p.seccionId === s.id)
            .map((p) => ({
              platoId: p.platoId,
              nombre: p.nombre,
              suplementoCentimos: p.suplementoCentimos,
              agotado: agotados.has(p.platoId),
              alergenos: loQueLleva.get(p.platoId) ?? [],
              paraHacienda: queEs(p.platoId, p.nombre),
              precioDeCartaCentimos: sonLos.get(p.platoId)?.precioDeCarta ?? null,
            })),
        })),
      });
    }
    const seccionDe = new Map(
      secciones.map((s) => [s.id, { nombre: s.nombre, saleAlFinal: s.al_final }]),
    );
    const alFinal = platos
      .filter((p) =>
        saleAlFinalDeLaComida(
          p.nombre,
          p.seccionId === null ? null : (seccionDe.get(p.seccionId) ?? null),
        ),
      )
      .map((p) => p.id);
    return {
      hoy,
      montada,
      paginas,
      recomendados,
      menus: delMenu,
      iva,
      alFinal,
      subeLoVendido: true,
    };
  },
});
