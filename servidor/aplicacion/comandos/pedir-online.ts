import { z } from 'zod';
import {
  COLOR_DE_LA_TIENDA_DE_SERIE,
  FORMAS_EN_LA_PUERTA,
  LENGUAS_DE_LA_CARTA,
  MINUTOS_DE_REPARTO,
  MINUTOS_PARA_ACEPTAR_ONLINE,
  MINUTOS_PARA_AVISAR_DEL_PEDIDO,
  MINUTOS_PARA_PAGAR_ONLINE,
  PEDIDOS_SIN_CONTESTAR_POR_LOCAL,
  PEDIDOS_SIN_CONTESTAR_POR_TELEFONO,
  PLATOS_DE_UN_PEDIDO_ONLINE,
  PUERTAS_DE_LA_TIENDA,
  TOPES_DEL_GRUPO,
  UNIDADES_DE_UN_PLATO_ONLINE,
  comoSePuedePagar,
  esUnCodigoPostal,
  esUnTelefonoEntero,
  horaEnElLocal,
  laCuentaDelPedidoOnline,
  lasCifrasDelTelefono,
  lasHorasParaPedir,
  enLaLengua,
  lasLenguasQueSalen,
  loQueFaltaPorElegir,
  losAlergenosJuntos,
  seLlegaA,
  telefonoLimpio,
  type DisenoDeLaCarta,
  type FormaEnLaPuerta,
  type FraseDeLaTienda,
  type LenguaDeLaCarta,
  type PorQueNoSePide,
} from '@estook/dominio';
import { tocarElServicio } from '../al-segundo.ts';
import { comando, consulta, FalloDeAplicacion, type Contexto } from '../contrato.ts';
import { loQueEnsenaElLocal } from '../consultas/carta.ts';
import { losMinutosDeLlevar } from '../los-minutos-de-llevar.ts';
import { hayPagoOnlineEnLaBase } from '../hay-pago-online.ts';
import { hayPedidosOnlineEnLaBase } from '../el-envase.ts';
import {
  abrirElPago,
  apuntarElPago,
  atenderSuPago,
  dejarElPagoPorAtender,
  elEnlaceParaPagar,
  seCobraPorInternet,
} from '../pagos-online.ts';
import { elEnvioDelLocal } from '../el-envio.ts';
import { firmarLasFotos, laFirmada } from '../fotos-firmadas.ts';
import {
  comoQuienLlevaLaCarta,
  losAgotadosDeAhora,
  losAjustesDeLaCartaOnline,
} from '../la-carta-online.ts';
import {
  comoEstaLaTiendaAhora,
  elLocalDeLaTienda,
  lasLenguasDelLocal,
  loQueCuesta,
  loQueVendeLaTienda,
  type ElLocalDeLaTienda,
  type LaTiendaAhora,
  type LaTiendaGuardada,
  type SeccionEnLaTienda,
} from '../la-tienda-online.ts';
import { deUnoEnUno } from '../los-intentos.ts';
import {
  caducarElPedido,
  elPedidoOnline,
  escribirAlCliente,
  laFraseDelNo,
  lasHorasDelPedido,
  programar,
  type EstadoDelPedidoOnline,
  type MotivoDeRechazoOnline,
  type PlatoPedidoOnline,
} from '../pedidos-online.ts';
import { quienVendeEnElLocal, type QuienVende } from '../quien-vende.ts';
import { comoElSistema, gastarUnIntento } from '../reservas-web.ts';
import { laDireccionDeAhora } from '../tu-enlace.ts';

/**
 * **La tienda online de cada local** (0262 y 0265): `estook.com/pedir/<dirección>`, sin sesión.
 *
 *   la_tienda_online             la carta de la tienda, lo que cuesta, a qué horas y quién vende
 *   la_tienda_online_ahora       si se puede pedir y qué se ha agotado: la página lo pregunta cada poco
 *   pedir_en_la_tienda           el pedido: entra «nuevo» en la caja, que lo acepta o lo rechaza
 *   mi_pedido_online             cómo va, con su id y su llave
 *   cancelar_mi_pedido_online    antes de que el local lo acepte; después, se llama
 *
 * **El precio lo pone el servidor**: la página manda qué quiere y el total que ha leído el cliente; si no es el
 * mismo, no se pide y se le enseña el de verdad. Lo que va con datos de una persona es un comando, para que
 * viaje en el cuerpo y no en una dirección, y **no se recuerda** (`sinRecordar`): repetirlo ya es lo mismo, por
 * el id que nace en el móvil.
 */

const direccion = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/i);
const id = z.guid();
const clave = z.string().regex(/^[A-Za-z0-9_-]{22,64}$/);

/** Una hora: el enlace de una foto se pide otra vez al abrir la página. */
const LO_QUE_DURA_UNA_FOTO = 3600;
/** Lo que se tarda en decidir: una hora elegida hace cinco minutos sigue valiendo. */
const MARGEN_DE_LA_HORA = 5;

const MINUTO = 60_000;

/**
 * Lo que no deja pedir, con su clave: la página está en cinco idiomas y lo dice con sus frases; el `porque`,
 * en castellano, es para los registros.
 */
type LoQuePasa =
  | 'cerrada'
  | 'agotado'
  | 'ha_cambiado'
  | 'hora'
  | 'minimo'
  | 'no_llegamos'
  | 'telefono'
  | 'sin_entrega'
  | 'sin_domicilio'
  | 'forma'
  | 'pago'
  | 'demasiados';

function noSePuede(que: LoQuePasa, porque: string, mas: Record<string, unknown> = {}) {
  return new FalloDeAplicacion('faltan_datos', { que, porque, ...mas });
}

/** El local con su tienda, o que ahí no se pide. Deja la petición como el sistema: no hay sesión. */
async function laTiendaDe(
  contexto: Contexto,
  laQueLlega: string,
): Promise<{ readonly local: ElLocalDeLaTienda; readonly tienda: LaTiendaGuardada }> {
  await comoElSistema(contexto);
  const encontrada = (await hayPedidosOnlineEnLaBase(contexto))
    ? await elLocalDeLaTienda(contexto, await laDireccionDeAhora(contexto, laQueLlega))
    : null;
  if (encontrada === null) {
    throw new FalloDeAplicacion('no_existe', { porque: 'Este local no vende online.' });
  }
  return encontrada;
}

// ═══ La tienda ════════════════════════════════════════════════════════════════

export interface UnaHoraParaPedir {
  /** «21:15», en la hora del local. */
  readonly hora: string;
  readonly instante: string;
}

/** Lo que cambia con el reloj: si está abierta, y a qué horas se puede pedir. */
export interface LaTiendaOnlineAhora {
  readonly abierta: boolean;
  readonly porque: PorQueNoSePide | null;
  readonly abreALas: string | null;
  /** El reparto en pausa: se sigue pidiendo para recoger. */
  readonly sinDomicilio: boolean;
  /** Los minutos en que está listo, y en que llega. */
  readonly listoEn: number;
  readonly llegaEn: number;
  readonly horasDeRecoger: readonly UnaHoraParaPedir[];
  readonly horasDeLlegar: readonly UnaHoraParaPedir[];
  readonly agotados: readonly string[];
}

export interface LaTiendaOnline {
  readonly direccion: string;
  readonly nombre: string;
  readonly telefono: string | null;
  readonly mapa: string | null;
  /** La web del local, la de su ficha: el único sitio al que se vuelve. */
  readonly web: string | null;
  readonly logo: string | null;
  readonly color: string;
  readonly diseno: DisenoDeLaCarta;
  readonly portada: string | null;
  readonly frase: string | null;
  readonly lenguas: readonly LenguaDeLaCarta[];
  readonly secciones: readonly SeccionEnLaTienda[];
  readonly recoger: boolean;
  readonly aDomicilio: boolean;
  readonly formasEnLaPuerta: readonly FormaEnLaPuerta[];
  /** Al recogerlo o en la puerta, y con tarjeta al pedir (0267). Al menos una. */
  readonly pagaAqui: boolean;
  readonly pagaOnline: boolean;
  readonly codigosPostales: readonly string[];
  readonly envase: LaTiendaGuardada['envase'];
  readonly envioCentimos: number | null;
  readonly envioGratisDesde: number | null;
  readonly pedidoMinimoCentimos: number | null;
  readonly vende: QuienVende;
  readonly ahora: LaTiendaOnlineAhora;
}

function lasHorasDe(
  contexto: Contexto,
  local: ElLocalDeLaTienda,
  estado: LaTiendaAhora,
  tarda: number,
): readonly UnaHoraParaPedir[] {
  const enPunto = Math.floor(contexto.ahora.getTime() / MINUTO) * MINUTO;
  return lasHorasParaPedir({
    horario: estado.horario,
    diaIso: estado.diaIso,
    minuto: estado.minuto,
    tarda,
  }).map((h) => {
    const instante = new Date(enPunto + h.dentroDe * MINUTO);
    return { hora: horaEnElLocal(instante, local.zona), instante: instante.toISOString() };
  });
}

async function loDeAhora(
  contexto: Contexto,
  local: ElLocalDeLaTienda,
  tienda: LaTiendaGuardada,
): Promise<LaTiendaOnlineAhora> {
  const [estado, minutos] = await Promise.all([
    comoEstaLaTiendaAhora(contexto, local.id, tienda),
    losMinutosDeLlevar(contexto, local.id),
  ]);
  // Aparte: cambia quién lee en la base, y lo que se leyera a la vez se leería como otro.
  const agotados = await comoQuienLlevaLaCarta(contexto, local, (suyo) =>
    losAgotadosDeAhora(suyo, local.id),
  );
  const llegaEn = minutos.preparacion + (minutos.reparto ?? MINUTOS_DE_REPARTO);
  return {
    abierta: estado.abierta,
    porque: estado.porque,
    abreALas: estado.abreALas,
    sinDomicilio: estado.pausaDelDomicilio !== null,
    listoEn: minutos.preparacion,
    llegaEn,
    horasDeRecoger: estado.abierta ? lasHorasDe(contexto, local, estado, minutos.preparacion) : [],
    horasDeLlegar: estado.abierta ? lasHorasDe(contexto, local, estado, llegaEn) : [],
    agotados: agotados ?? [],
  };
}

/** Cómo se paga en esta tienda, ahora: lo que eligió el local y lo que de verdad puede cobrar. */
async function comoSePagaAqui(contexto: Contexto, localId: string, tienda: LaTiendaGuardada) {
  return comoSePuedePagar({
    aqui: tienda.pagaAqui,
    online: tienda.pagaOnline,
    seCobraPorInternet: await seCobraPorInternet(contexto, localId),
  });
}

export const laTiendaOnline = consulta<{ direccion: string }, LaTiendaOnline>({
  nombre: 'la_tienda_online',
  entrada: z.object({ direccion }).strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const { local, tienda } = await laTiendaDe(contexto, entrada.direccion);
    const [ensena, vende, envio, ajustes, lenguas] = await Promise.all([
      loQueEnsenaElLocal(contexto, local.direccion),
      quienVendeEnElLocal(contexto, local.id),
      elEnvioDelLocal(contexto, local.id),
      losAjustesDeLaCartaOnline(contexto, local.id, false),
      lasLenguasDelLocal(contexto, local.id),
    ]);
    const enLasQueSale = lasLenguasQueSalen(lenguas.elegidas, lenguas.conIngles);
    // De una en una: cada una cambia quién lee en la base (`comoSiFuera`).
    const vendido = await comoQuienLlevaLaCarta(contexto, local, (suyo) =>
      loQueVendeLaTienda(suyo, local.id, tienda, enLasQueSale),
    );
    const ahora = await loDeAhora(contexto, local, tienda);
    const pago = await comoSePagaAqui(contexto, local.id, tienda);
    const secciones = vendido?.secciones ?? [];
    const suPlato = secciones
      .flatMap((s) => s.platos)
      .find((p) => p.id === tienda.portadaPlatoId && p.foto !== null);
    const subida =
      tienda.portadaClave === null
        ? null
        : laFirmada(
            await firmarLasFotos(contexto, [tienda.portadaClave], LO_QUE_DURA_UNA_FOTO),
            tienda.portadaClave,
          );
    return {
      direccion: local.direccion,
      nombre: local.nombre,
      telefono: local.telefono,
      mapa: ensena?.local.mapa ?? null,
      web: ensena?.local.web ?? null,
      logo: ensena?.local.logo ?? null,
      color: tienda.color ?? ensena?.local.colorDeMarca ?? COLOR_DE_LA_TIENDA_DE_SERIE,
      diseno: tienda.diseno ?? ajustes.diseno,
      // Sin elegir ninguna, la primera foto de lo que vende: nunca una cabecera vacía.
      portada:
        subida ??
        suPlato?.foto ??
        secciones.flatMap((s) => s.platos).find((p) => p.foto !== null)?.foto ??
        null,
      frase: tienda.frase,
      lenguas: enLasQueSale,
      secciones,
      recoger: tienda.recoger,
      aDomicilio: tienda.aDomicilio && tienda.codigosPostales.length > 0,
      formasEnLaPuerta: tienda.formasEnLaPuerta,
      pagaAqui: pago.aqui,
      pagaOnline: pago.online,
      codigosPostales: tienda.codigosPostales,
      envase: tienda.envase,
      envioCentimos: envio.envioCentimos,
      envioGratisDesde: tienda.envioGratisDesde,
      pedidoMinimoCentimos: envio.pedidoMinimoCentimos,
      vende,
      ahora,
    };
  },
});

export const laTiendaOnlineAhora = consulta<{ direccion: string }, LaTiendaOnlineAhora>({
  nombre: 'la_tienda_online_ahora',
  entrada: z.object({ direccion }).strict(),
  sinSesion: true,

  async ejecutar(contexto, entrada) {
    const { local, tienda } = await laTiendaDe(contexto, entrada.direccion);
    return loDeAhora(contexto, local, tienda);
  },
});

// ═══ Pedir ════════════════════════════════════════════════════════════════════

export const entradaPedirEnLaTienda = z
  .object({
    direccion,
    /** Nacen en el móvil: tocar dos veces, o perder la respuesta, no hace dos pedidos. */
    id,
    clave,
    como: z.enum(['recoge', 'domicilio']),
    platos: z
      .array(
        z
          .object({
            plato_id: id,
            cantidad: z.number().int().min(1).max(UNIDADES_DE_UN_PLATO_ONLINE),
            opciones: z.array(id).max(TOPES_DEL_GRUPO.maximo).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(PLATOS_DE_UN_PEDIDO_ONLINE),
    /** Lo que ha leído el cliente en el botón: si no es lo que cuesta, no se pide. */
    total_centimos: z.number().int().min(0).max(100_000_000),
    nombre: z.string().trim().min(1).max(40),
    telefono: z.string().trim().min(6).max(20),
    correo: z.string().trim().max(120).check(z.email()).optional(),
    calle: z.string().trim().min(3).max(120).optional(),
    piso: z.string().trim().min(1).max(40).optional(),
    codigo_postal: z.string().trim().max(10).optional(),
    nota: z.string().trim().min(1).max(120).optional(),
    forma: z.enum(FORMAS_EN_LA_PUERTA).optional(),
    paga_con: z.number().int().min(1).max(100_000).optional(),
    /** Con tarjeta, ahora (0267): se retiene al pedir y se cobra cuando el local acepta. */
    paga_ahora: z.boolean().optional(),
    /** Una de las horas que ofrece la tienda. Sin ella, lo antes posible. */
    para_las: z.iso.datetime().optional(),
    lengua: z.enum(LENGUAS_DE_LA_CARTA).optional(),
    puerta: z.enum(PUERTAS_DE_LA_TIENDA).optional(),
  })
  .strict();
export type EntradaPedirEnLaTienda = z.infer<typeof entradaPedirEnLaTienda>;

/** Lo que lee en la página de pago: «2 × Ensaladilla, 1 × Caña». Es para reconocerlo, no cambia lo que paga. */
function loQueLlevaEnUnaLinea(platos: readonly PlatoPedidoOnline[]): string {
  const todo = platos.map((p) => `${String(p.cantidad)} × ${p.enSuIdioma ?? p.nombre}`).join(', ');
  return todo.length <= 200 ? todo : `${todo.slice(0, 199)}…`;
}

/** Que quepan los de ese teléfono y los del local: sin contestar, muchos no son clientes. */
async function queNoSeanDemasiados(
  contexto: Contexto,
  localId: string,
  telefono: string,
): Promise<void> {
  await deUnoEnUno(contexto, 'pedidos-del-local', localId);
  const [van] = await contexto.sql<{ suyos: number; todos: number }[]>`
    select count(*)::int as todos,
           count(*) filter (
             where right(regexp_replace(telefono, '[^0-9]', '', 'g'), 9) = ${lasCifrasDelTelefono(telefono)}
           )::int as suyos
      from estook.pedido_online
     where local_id = ${localId}::uuid and estado = 'nuevo'
       and caduca_en > ${contexto.ahora.toISOString()}::timestamptz
  `;
  if (
    (van?.suyos ?? 0) >= PEDIDOS_SIN_CONTESTAR_POR_TELEFONO ||
    (van?.todos ?? 0) >= PEDIDOS_SIN_CONTESTAR_POR_LOCAL
  ) {
    throw noSePuede('demasiados', 'Hay demasiados pedidos sin contestar en este local.');
  }
}

export interface ElPedidoHecho {
  readonly id: string;
  readonly yaEstaba: boolean;
  /** La página de pago (0267). Nula si se paga en el local, o si ya está pagado. */
  readonly pagar: string | null;
}

/** Vuelve a la página del pedido, en `estook.com`. La llave se la guarda el móvil: aquí no va. */
function aDondeVuelve(direccion: string, id: string, pago: 'hecho' | 'no'): string {
  return `https://estook.com/pedir/${encodeURIComponent(direccion)}?pago=${pago}&p=${id}`;
}

export const pedirEnLaTienda = comando<EntradaPedirEnLaTienda, ElPedidoHecho>({
  nombre: 'pedir_en_la_tienda',
  entrada: entradaPedirEnLaTienda,
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    const { local, tienda } = await laTiendaDe(contexto, entrada.direccion);

    // La respuesta que se perdió: el mismo pedido, con su llave, ya está.
    const [ya] = await contexto.sql<{ clave: string; local_id: string }[]>`
      select clave, local_id::text as local_id from estook.pedido_online where id = ${entrada.id}::uuid
    `;
    if (ya !== undefined) {
      if (ya.clave !== entrada.clave || ya.local_id !== local.id) {
        throw new FalloDeAplicacion('ya_hecho', { porque: 'Ese pedido ya existe.' });
      }
      return {
        id: entrada.id,
        yaEstaba: true,
        pagar: await elEnlaceParaPagar(contexto, entrada.id),
      };
    }
    await gastarUnIntento(contexto, 'pedir');

    const estado = await comoEstaLaTiendaAhora(contexto, local.id, tienda);
    if (!estado.abierta) {
      throw noSePuede('cerrada', 'La tienda online de este local está cerrada ahora.', {
        abreALas: estado.abreALas,
      });
    }

    // ── Cómo se entrega y cómo se paga ──────────────────────────────────────────
    const aCasa = entrada.como === 'domicilio';
    if (aCasa ? !tienda.aDomicilio : !tienda.recoger) {
      throw noSePuede('sin_entrega', 'Este local no entrega así.');
    }
    if (aCasa && estado.pausaDelDomicilio !== null) {
      throw noSePuede('sin_domicilio', 'Ahora mismo este local no reparte a domicilio.');
    }
    if (!esUnTelefonoEntero(entrada.telefono)) {
      throw noSePuede('telefono', 'El teléfono no está entero.', { campos: ['telefono'] });
    }
    if (aCasa) {
      const codigo = entrada.codigo_postal ?? '';
      if (entrada.calle === undefined || !esUnCodigoPostal(codigo)) {
        throw new FalloDeAplicacion('faltan_datos', {
          campos: [entrada.calle === undefined ? 'calle' : 'codigo_postal'],
          porque: 'A domicilio hacen falta la calle y el código postal.',
        });
      }
      if (!seLlegaA(tienda.codigosPostales, codigo)) {
        throw noSePuede('no_llegamos', 'Este local no reparte en ese código postal.', { codigo });
      }
      if (
        entrada.paga_ahora !== true &&
        (entrada.forma === undefined || !tienda.formasEnLaPuerta.includes(entrada.forma))
      ) {
        throw noSePuede('forma', 'Así no se puede pagar en la puerta.');
      }
    }
    const pagaAhora = entrada.paga_ahora === true;
    const pago = await comoSePagaAqui(contexto, local.id, tienda);
    if (pagaAhora ? !pago.online : !pago.aqui) {
      throw noSePuede('forma', 'Este local ya no cobra así los pedidos online.');
    }
    const enLaPuerta = aCasa && !pagaAhora;

    // ── A qué hora ──────────────────────────────────────────────────────────────
    const minutos = await losMinutosDeLlevar(contexto, local.id);
    const tarda = minutos.preparacion + (aCasa ? (minutos.reparto ?? MINUTOS_DE_REPARTO) : 0);
    const paraLas = entrada.para_las === undefined ? null : new Date(entrada.para_las);
    if (
      paraLas !== null &&
      !lasHorasDe(contexto, local, estado, Math.max(0, tarda - MARGEN_DE_LA_HORA)).some(
        (h) => Date.parse(h.instante) === paraLas.getTime(),
      )
    ) {
      throw noSePuede('hora', 'A esa hora ya no se puede.');
    }

    const lengua = entrada.lengua ?? 'es';
    // ── Qué lleva y cuánto cuesta ───────────────────────────────────────────────
    const carta = await comoQuienLlevaLaCarta(contexto, local, (suyo) =>
      loQueVendeLaTienda(suyo, local.id, tienda, [lengua]),
    );
    const aLaVenta = new Map(
      (carta?.secciones ?? []).flatMap((s) => s.platos.map((p) => [p.id, p] as const)),
    );
    const platos: PlatoPedidoOnline[] = [];
    const paraLaCuenta: { cantidad: number; precioCentimos: number; deBeber: boolean }[] = [];
    for (const pedido of entrada.platos) {
      const plato = aLaVenta.get(pedido.plato_id);
      if (plato === undefined || plato.agotado) {
        throw noSePuede('agotado', 'Uno de los platos ya no está a la venta.', {
          platoId: pedido.plato_id,
          plato: plato?.nombre ?? null,
        });
      }
      const elegidas = pedido.opciones ?? [];
      const suyas = new Map(plato.grupos.flatMap((g) => g.opciones.map((o) => [o.id, o] as const)));
      if (
        loQueFaltaPorElegir(plato.grupos, elegidas) !== null ||
        new Set(elegidas).size !== elegidas.length
      ) {
        throw noSePuede('ha_cambiado', 'Las opciones de un plato han cambiado.', {
          platoId: plato.id,
        });
      }
      const opciones = elegidas.flatMap((o) => suyas.get(o) ?? []);
      const precioCentimos = loQueCuesta(plato.precioCentimos, opciones);
      const traducidas = new Map(opciones.map((o) => [o.id, enLaLengua(o, lengua)] as const));
      platos.push({
        platoId: plato.id,
        nombre: plato.nombre,
        enSuIdioma: enLaLengua(plato, lengua)?.nombre ?? null,
        cantidad: pedido.cantidad,
        precioCentimos,
        opciones: elegidas.flatMap((opcionId) => {
          const entera = carta?.opciones.get(opcionId);
          return entera === undefined
            ? []
            : [
                {
                  opcionId,
                  grupo: entera.grupo,
                  nombre: entera.opcion.nombre,
                  enSuIdioma: traducidas.get(opcionId) ?? null,
                  precioCentimos: entera.precioCentimos,
                  anade: entera.opcion.anade,
                  quita: entera.opcion.quita,
                },
              ];
        }),
        alergenos: losAlergenosJuntos(plato.alergenos, ...opciones.map((o) => o.alergenos)),
      });
      paraLaCuenta.push({ cantidad: pedido.cantidad, precioCentimos, deBeber: plato.deBeber });
    }
    const envio = await elEnvioDelLocal(contexto, local.id);
    const cuenta = laCuentaDelPedidoOnline({
      platos: paraLaCuenta,
      como: entrada.como,
      envase: tienda.envase,
      envioCentimos: envio.envioCentimos,
      envioGratisDesde: tienda.envioGratisDesde,
      pedidoMinimoCentimos: envio.pedidoMinimoCentimos,
    });
    if (cuenta.totalCentimos !== entrada.total_centimos) {
      throw noSePuede('ha_cambiado', 'El precio ha cambiado desde que se abrió la página.', {
        totalCentimos: cuenta.totalCentimos,
      });
    }
    if (cuenta.faltaParaElMinimo > 0) {
      throw noSePuede('minimo', 'No llega al pedido mínimo.', {
        faltaCentimos: cuenta.faltaParaElMinimo,
      });
    }

    // ── Entra ───────────────────────────────────────────────────────────────────
    const telefono = telefonoLimpio(entrada.telefono);
    // Pagar ahora: su página, antes de bloquear nada del local (0267).
    const pagina = pagaAhora
      ? await abrirElPago(contexto, {
          localId: local.id,
          pedidoId: entrada.id,
          importeCentimos: cuenta.totalCentimos,
          lengua,
          nombre: entrada.nombre,
          telefono,
          correo: entrada.correo ?? null,
          lineas: [
            {
              referencia: entrada.id,
              nombre: local.nombre,
              detalle: loQueLlevaEnUnaLinea(platos),
              cantidad: 1,
              precioCentimos: cuenta.totalCentimos,
            },
          ],
          vuelve: aDondeVuelve(local.direccion, entrada.id, 'hecho'),
          noPaga: aDondeVuelve(local.direccion, entrada.id, 'no'),
        })
      : null;
    await queNoSeanDemasiados(contexto, local.id, telefono);
    const ahora = contexto.ahora;
    const caduca = new Date(
      ahora.getTime() +
        (pagina === null ? MINUTOS_PARA_ACEPTAR_ONLINE : MINUTOS_PARA_PAGAR_ONLINE) * MINUTO,
    );
    const correo = entrada.correo ?? null;
    const metidos = await contexto.sql<{ id: string }[]>`
      insert into estook.pedido_online
        (id, local_id, clave, como, nombre, telefono, correo, direccion, piso, codigo_postal, nota,
         forma_prevista, paga_con, para_las, platos, platos_centimos, envase_cantidad, envase_centimos,
         envio_centimos, total_centimos, idioma, puerta, llego_en, caduca_en, estado)
      values (
        ${entrada.id}::uuid, ${local.id}::uuid, ${entrada.clave}, ${entrada.como}, ${entrada.nombre},
        ${telefono}, ${correo}, ${aCasa ? (entrada.calle ?? null) : null},
        ${aCasa ? (entrada.piso ?? null) : null}, ${aCasa ? (entrada.codigo_postal ?? null) : null},
        ${aCasa ? (entrada.nota ?? null) : null}, ${enLaPuerta ? (entrada.forma ?? null) : null},
        ${enLaPuerta && entrada.forma === 'efectivo' ? (entrada.paga_con ?? null) : null},
        ${paraLas === null ? null : paraLas.toISOString()}::timestamptz,
        ${JSON.stringify(platos)}::text::jsonb, ${cuenta.platosCentimos}, ${cuenta.envases},
        ${cuenta.envaseCentimos}, ${cuenta.envioCentimos}, ${cuenta.totalCentimos},
        ${lengua}::estook.idioma, ${entrada.puerta ?? 'enlace'}, ${ahora.toISOString()}::timestamptz,
        ${caduca.toISOString()}::timestamptz, ${pagina === null ? 'nuevo' : 'sin_pagar'}
      )
      on conflict (id) do nothing
      returning id::text as id
    `;
    // Dos toques a la vez: el segundo esperó al primero en el candado del local, y ya está.
    if (metidos.length === 0) {
      return { id: entrada.id, yaEstaba: true, pagar: pagina?.enlace ?? null };
    }
    // Todavía no está pagado: la caja no lo ve, y no hay nada que avisar ni que escribir.
    if (pagina !== null) {
      await apuntarElPago(
        contexto,
        { pedidoId: entrada.id, localId: local.id, importeCentimos: cuenta.totalCentimos },
        pagina,
      );
      return { id: entrada.id, yaEstaba: false, pagar: pagina.enlace };
    }

    const avisa = new Date(ahora.getTime() + MINUTOS_PARA_AVISAR_DEL_PEDIDO * MINUTO);
    await programar(contexto, local.id, 'pedido_online.espera', entrada.id, avisa);
    await programar(contexto, local.id, 'pedido_online.caduca', entrada.id, caduca);
    await escribirAlCliente(contexto, { id: entrada.id, localId: local.id, correo }, 'nuevo');
    await tocarElServicio(contexto, local.id);
    return { id: entrada.id, yaEstaba: false, pagar: null };
  },
});

// ═══ Cómo va ══════════════════════════════════════════════════════════════════

const entradaMiPedido = z.object({ id, clave }).strict();

export type PasoDelPedido =
  /** En la página de pago, o comprobando que ha pagado (0267). */
  | 'sin_pagar'
  | 'no_pagado'
  | 'recibido'
  | 'en_la_cocina'
  | 'listo'
  | 'en_camino'
  | 'entregado'
  | 'no'
  | 'cancelado'
  | 'anulado';

export interface MiPedidoOnline {
  readonly id: string;
  /** El local de ahora, aunque su enlace haya cambiado. */
  readonly direccion: string | null;
  readonly paso: PasoDelPedido;
  readonly porque: FraseDeLaTienda | null;
  readonly numero: number | null;
  readonly como: 'recoge' | 'domicilio';
  readonly nombre: string | null;
  readonly calle: string | null;
  readonly forma: FormaEnLaPuerta | null;
  /** Si paga con tarjeta al pedir (0267), en qué va. Nulo: paga al recogerlo o en la puerta. */
  readonly pago: ElPagoDelCliente | null;
  /** Su página de pago, mientras se puede pagar: solo la ve quien tiene la llave. */
  readonly pagar: string | null;
  /** «21:15»: la de recogerlo o la de llegar. Sin aceptar, la que pidió; si pidió «ya», ninguna. */
  readonly hora: string | null;
  readonly llegoEn: string;
  readonly caducaEn: string;
  readonly platos: readonly {
    readonly nombre: string;
    readonly enSuIdioma: string | null;
    readonly cantidad: number;
    readonly opciones: readonly string[];
    /** Las mismas, en el idioma en que pidió; en castellano, las que no estuvieran traducidas. */
    readonly opcionesEnSuIdioma: readonly string[];
    readonly importeCentimos: number;
  }[];
  readonly envaseCentimos: number;
  readonly envioCentimos: number;
  readonly totalCentimos: number;
}

/** `retenido`: reservado, sin cobrar. `soltado`: no se le cobra. `devuelto`: se le cobró, y vuelve entero. */
export type ElPagoDelCliente = 'abierto' | 'retenido' | 'cobrado' | 'soltado' | 'devuelto';

async function suPago(contexto: Contexto, pedidoId: string): Promise<ElPagoDelCliente | null> {
  if (!(await hayPagoOnlineEnLaBase(contexto))) return null;
  const [fila] = await contexto.sql<{ estado: ElPagoDelCliente }[]>`
    select case when g.estado = 'cobrado' and g.importe <= (
                  select coalesce(sum(d.importe), 0) from estook.devolucion_online d
                   where d.pedido_id = g.pedido_id and d.estado <> 'fallida')
                then 'devuelto' else g.estado end as estado
      from estook.pago_online g where g.pedido_id = ${pedidoId}::uuid
  `;
  return fila?.estado ?? null;
}

interface FilaDeComoVa {
  local_id: string;
  estado: EstadoDelPedidoOnline;
  como: 'recoge' | 'domicilio';
  nombre: string | null;
  direccion: string | null;
  forma_prevista: FormaEnLaPuerta | null;
  platos: PlatoPedidoOnline[];
  envase_cantidad: number;
  envase_centimos: number;
  envio_centimos: number;
  total_centimos: number;
  llego_en: string;
  caduca_en: string;
  pedido_para: string | null;
  motivo: MotivoDeRechazoOnline | null;
  numero: number | null;
  para_las: string | null;
  llega_a_las: string | null;
  aceptado_en: string | null;
  listo: boolean;
  en_camino: boolean;
  entregado: boolean;
  anulado: boolean;
}

function enQuePaso(f: FilaDeComoVa): PasoDelPedido {
  if (f.estado === 'sin_pagar' || f.estado === 'no_pagado') return f.estado;
  if (f.estado === 'cancelado') return 'cancelado';
  if (f.estado === 'rechazado' || f.estado === 'caducado') return 'no';
  if (f.estado === 'nuevo') return 'recibido';
  if (f.anulado) return 'anulado';
  if (f.entregado) return 'entregado';
  if (f.en_camino) return 'en_camino';
  return f.listo ? 'listo' : 'en_la_cocina';
}

async function comoVa(contexto: Contexto, entrada: z.infer<typeof entradaMiPedido>) {
  const [f] = await contexto.sql<FilaDeComoVa[]>`
    select local_id::text as local_id, estado, como, nombre, direccion, forma_prevista, platos,
           envase_cantidad, envase_centimos, envio_centimos, total_centimos, motivo, numero,
           to_char(llego_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llego_en,
           to_char(caduca_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as caduca_en,
           to_char(pedido_para at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as pedido_para,
           to_char(para_las at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as para_las,
           to_char(llega_a_las at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as llega_a_las,
           to_char(aceptado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as aceptado_en,
           listo, en_camino, entregado, anulado
      from estook.como_va_el_pedido_online(${entrada.id}::uuid, ${entrada.clave})
  `;
  if (f === undefined) {
    throw new FalloDeAplicacion('no_existe', { porque: 'No encontramos ese pedido.' });
  }
  return f;
}

export const miPedidoOnline = comando<z.infer<typeof entradaMiPedido>, MiPedidoOnline>({
  nombre: 'mi_pedido_online',
  entrada: entradaMiPedido,
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    await comoElSistema(contexto);
    if (!(await hayPedidosOnlineEnLaBase(contexto))) throw new FalloDeAplicacion('no_existe');
    let f = await comoVa(contexto, entrada);
    // El reloj lo caduca en su minuto; si lleva retraso, lo hace quien lo mira.
    if (f.estado === 'nuevo' && Date.parse(f.caduca_en) <= contexto.ahora.getTime()) {
      if (await caducarElPedido(contexto, entrada.id)) f = await comoVa(contexto, entrada);
    }
    // Quien vuelve de pagar está esperando: se le pregunta a Tapaya ya, sin esperar a su aviso (0267).
    if (f.estado === 'sin_pagar') dejarElPagoPorAtender(contexto.correlacionId, entrada.id);
    const pago = await suPago(contexto, entrada.id);
    const [local] = await contexto.sql<{ direccion: string | null; zona: string }[]>`
      select direccion_de_la_carta as direccion, zona_horaria as zona
        from estook.local where id = ${f.local_id}::uuid
    `;
    const aLas =
      f.aceptado_en === null
        ? f.pedido_para
        : (
            await lasHorasDelPedido(contexto, f.local_id, {
              como: f.como,
              desde: f.aceptado_en,
              saleALas: f.para_las,
              llegaALas: f.llega_a_las,
            })
          ).llega;
    return {
      id: entrada.id,
      direccion: local?.direccion ?? null,
      paso: enQuePaso(f),
      porque: laFraseDelNo(f.estado, f.motivo),
      numero: f.numero,
      como: f.como,
      nombre: f.nombre,
      calle: f.direccion,
      forma: f.forma_prevista,
      pago,
      pagar: f.estado === 'sin_pagar' ? await elEnlaceParaPagar(contexto, entrada.id) : null,
      hora: aLas === null ? null : horaEnElLocal(new Date(aLas), local?.zona ?? 'Europe/Madrid'),
      llegoEn: f.llego_en,
      caducaEn: f.caduca_en,
      platos: f.platos.map((p) => ({
        nombre: p.nombre,
        enSuIdioma: p.enSuIdioma,
        cantidad: p.cantidad,
        opciones: p.opciones.map((o) => o.nombre),
        opcionesEnSuIdioma: p.opciones.map((o) => o.enSuIdioma ?? o.nombre),
        importeCentimos: p.cantidad * p.precioCentimos,
      })),
      envaseCentimos: f.envase_cantidad * f.envase_centimos,
      envioCentimos: f.envio_centimos,
      totalCentimos: f.total_centimos,
    };
  },
});

const entradaCancelar = entradaMiPedido.extend({
  /** Quien vuelve sin pagar para cambiar algo (0267): si al final estaba pagado, no se cancela. */
  solo_sin_pagar: z.boolean().optional(),
});

export const cancelarMiPedidoOnline = comando<
  z.infer<typeof entradaCancelar>,
  { cancelado: boolean }
>({
  nombre: 'cancelar_mi_pedido_online',
  entrada: entradaCancelar,
  sinSesion: true,
  sinRecordar: true,

  async ejecutar(contexto, entrada) {
    await comoElSistema(contexto);
    if (!(await hayPedidosOnlineEnLaBase(contexto))) throw new FalloDeAplicacion('no_existe');
    // Con su llave; si no, no existe. Y bloqueado: si el local lo acepta en ese momento, gana uno.
    await comoVa(contexto, entrada);
    const pedido = await elPedidoOnline(contexto, entrada.id, true);
    if (pedido === null) throw new FalloDeAplicacion('no_existe');
    // Ya aceptado: la cocina está con él. La página enseña cómo va y el teléfono.
    if (pedido.estado !== 'nuevo' && pedido.estado !== 'sin_pagar') {
      return { cancelado: pedido.estado === 'cancelado' || pedido.estado === 'no_pagado' };
    }
    if (entrada.solo_sin_pagar === true && pedido.estado === 'nuevo') return { cancelado: false };
    // Sin pagar no es un pedido cancelado: la caja enseñaría como «anulado» uno que nunca le llegó.
    const entro = pedido.estado === 'nuevo';
    await contexto.sql`
      update estook.pedido_online
         set estado = ${entro ? 'cancelado' : 'no_pagado'},
             cancelado_en = ${entro ? contexto.ahora.toISOString() : null}::timestamptz
       where id = ${pedido.id}::uuid
    `;
    // Lo que tuviera retenido se suelta, y su página de pago se cierra (0267).
    await atenderSuPago(contexto, pedido.id);
    // El que no llegó a pagarse no entró nunca: ni la caja lo tiene, ni hay nada que escribirle.
    if (entro) {
      await escribirAlCliente(contexto, pedido, 'cancelado');
      await tocarElServicio(contexto, pedido.localId);
    }
    return { cancelado: true };
  },
});
