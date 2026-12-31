/* eslint-disable @typescript-eslint/require-await -- hace de Uber, que contesta por la red: el puerto es asíncrono aunque aquí la respuesta esté en memoria */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { centimos, tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { alSegundoDeMentira } from '../../servidor/infraestructura/al-segundo.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  UberNoContesta,
  UberNoLoAcepta,
  firmarComoUber,
  laFirmaEsDeUber,
  type PedidoDeUber,
  type TiendaDeUber,
  type Uber,
} from '../../servidor/infraestructura/uber.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { cobrarLaMesaEscrita } from './un-cobro-escrito.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **Uber Eats, los pedidos** (M29 · 1 · 2; decisiones 0180 y 0183, migración 0161), contra la base y
 * con un Uber de mentira que apunta lo que le dicen:
 *
 *   · sin las claves de Uber, Integraciones dice «Próximamente» y nada se rompe
 *   · conectar: solo se vuelve a Estook, la vuelta trae las tiendas con la del local marcada, y al
 *     conectar se activa en Uber, se le manda el tiempo y el token del dueño se borra
 *   · un aviso mal firmado no entra; uno bien firmado trae el pedido a Nuevos, y repetido no lo dobla
 *   · aceptar abre una cuenta de reparto en cocina, sin precio por plato y con el total aparte; si
 *     Uber no contesta, no queda nada; rechazar se le dice a Uber con su motivo
 *   · «Listo» se le dice a Uber; lo que acaba la cocina, también, con el reloj de cada minuto
 *   · lo que cancela el cliente anula su cuenta; «Ya lo recogió» la cierra sin cobro, y las ventas
 *     lo cuentan en Reparto
 *   · pausar y el retraso; desconectar; **otro local no ve nada** de esto
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let sinUber: ApiDePrueba;
/** Los toques al segundo que da la API: la caja se entera de lo nuevo sin esperar a preguntar. */
const alSegundo = alSegundoDeMentira();
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-de-uber';
const SECRETO_DE_UBER = 'el-secreto-de-uber-de-mentira';
const TIENDA = 'tienda-de-uber-del-bar-centro';

const ROSA = 'rosa@ejemplo.estook.com';
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

/** Uber de mentira: contesta lo que se le pone y apunta lo que le dicen. */
const lo = {
  pedidos: new Map<string, PedidoDeUber>(),
  aceptados: [] as string[],
  rechazados: [] as { pedido: string; motivo: string }[],
  listos: [] as string[],
  activadas: [] as { tienda: string; local: string }[],
  desactivadas: [] as string[],
  pausas: [] as string[],
  retrasos: [] as number[],
  tiempos: [] as number[],
  noContesta: false,
  /** Uber lo acepta, pero su respuesta no llega (0216). */
  pierdeLaRespuesta: false,
  /** Lo que contesta Uber al alta, si no la deja (0189). */
  altaRechazada: null as UberNoLoAcepta | null,
  /** Si Estook ya está integrado en la tienda, porque Uber la dejó así. */
  integrada: false,
};
const TIENDAS: TiendaDeUber[] = [
  {
    id: 'otra-tienda',
    nombre: 'IKATZ Norte',
    calle: 'Calle Falsa 1',
    ciudad: null,
    codigoPostal: '01001',
  },
  { id: TIENDA, nombre: 'Bar Centro', calle: null, ciudad: null, codigoPostal: null },
];
function siNoContesta() {
  if (lo.noContesta) throw new UberNoContesta(null, 'de mentira');
}
const uberDeMentira: Uber = {
  entorno: 'pruebas',
  vuelta: 'https://api.ejemplo.estook.com/uber/vuelta',
  laFirmaEsSuya: (cuerpo, cabecera) => laFirmaEsDeUber(cuerpo, cabecera, SECRETO_DE_UBER),
  direccionParaConectar: (vuelta, estado) =>
    `https://sandbox-login.uber.com/oauth/v2/authorize?state=${estado}&redirect_uri=${vuelta}`,
  tokenDelDueno: async () => 'token-del-dueno',
  tiendasDelDueno: async () => TIENDAS,
  activar: async (_token, tienda, local) => {
    if (lo.altaRechazada !== null) throw lo.altaRechazada;
    lo.activadas.push({ tienda, local });
  },
  yaEstaIntegrada: async () => lo.integrada,
  desactivar: async (tienda) => {
    lo.desactivadas.push(tienda);
  },
  tokenDeEstook: async () => ({
    token: 'token-de-estook',
    caduca: new Date(Date.now() + 86_400_000),
  }),
  traerPedido: async (_token, id) => {
    siNoContesta();
    const pedido = lo.pedidos.get(id);
    if (pedido === undefined) throw new Error(`no existe ${id}`);
    return pedido;
  },
  aceptar: async (_token, id) => {
    siNoContesta();
    lo.aceptados.push(id);
    if (lo.pierdeLaRespuesta) {
      const pedido = lo.pedidos.get(id);
      if (pedido !== undefined) lo.pedidos.set(id, { ...pedido, estado: 'ACCEPTED' });
      throw new UberNoContesta(null, 'la respuesta no llegó');
    }
  },
  rechazar: async (_token, pedido, motivo) => {
    siNoContesta();
    lo.rechazados.push({ pedido, motivo });
  },
  listo: async (_token, id) => {
    siNoContesta();
    lo.listos.push(id);
  },
  pausar: async (_token, _tienda, hasta) => {
    lo.pausas.push(hasta.toISOString());
  },
  abrir: async () => {
    lo.pausas.push('abierta');
  },
  ponerElTiempo: async (_token, _tienda, minutos) => {
    lo.tiempos.push(minutos);
  },
  retrasar: async (_token, _tienda, minutos) => {
    lo.retrasos.push(minutos);
  },
  // La carta (M29 · 2) se prueba en «la-carta-en-uber.prueba.ts».
  traerLaCarta: async () => [],
  leerLaCartaEntera: async () => null,
  subirLaCarta: async () => undefined,
  agotar: async () => undefined,
};

const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });

/** Un pedido de Uber, como lo leería el conector. */
function unPedido(id: string, codigo: string, cambios: Partial<PedidoDeUber> = {}): PedidoDeUber {
  return {
    id,
    tienda: TIENDA,
    codigo,
    estado: 'OFFERED',
    programado: false,
    paraCuando: null,
    entrega: 'DELIVERY_BY_UBER',
    cliente: 'Laura G.',
    platos: [
      {
        id: null,
        nombre: 'Hamburguesa',
        cantidad: 2,
        opciones: ['Sin cebolla'],
        elegidas: [],
        nota: null,
        alergia: 'Frutos secos',
      },
      {
        id: null,
        nombre: 'Patatas',
        cantidad: 1,
        opciones: [],
        elegidas: [],
        nota: 'Muy hechas',
        alergia: null,
      },
    ],
    notas: 'Llamar al timbre',
    listoA: null,
    totalCentimos: centimos(2450),
    sinIvaCentimos: null,
    porQueFallo: null,
    ...cambios,
  };
}

/** Manda un aviso firmado como Uber, y lo atiende como la API después de contestar. */
async function avisar(tipo: string, recurso: string, tienda: string | null = TIENDA) {
  const cuerpo = JSON.stringify({
    event_id: crypto.randomUUID(),
    event_type: tipo,
    event_time: Math.floor(Date.now() / 1000),
    meta: { resource_id: recurso, user_id: tienda, status: 'pos' },
    resource_href: `https://test-api.uber.com/v1/delivery/order/${recurso}`,
  });
  return avisarCon(cuerpo, await firmarComoUber(cuerpo, SECRETO_DE_UBER));
}
async function avisarCon(cuerpo: string, firma: string | null) {
  const q = quien();
  const recibido = await api.despachador.avisoDeUber(q, cuerpo, firma);
  if (recibido.porAtender !== null) {
    await api.despachador.atenderElAvisoDeUber(q, recibido.porAtender);
  }
  return { ...recibido, cuerpo, firma };
}

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

interface Tablero {
  uber: {
    abierto: boolean;
    tienda: { nombre: string; pausadaHasta: string | null; retrasoMinutos: number | null } | null;
    nuevos: { id: string; codigo: string; cliente: string | null; totalCentimos: number | null }[];
    cancelados: { id: string }[];
  };
  enMarcha: {
    cuentaId: string;
    plataforma: string | null;
    codigo: string | null;
    platos: { nombre: string; nota: string | null }[];
    pendienteCentimos: number;
    pagada: boolean;
  }[];
  listos: { cuentaId: string; plataforma: string | null }[];
  salieron: { cuentaId: string; plataforma: string | null }[];
}
interface Integraciones {
  uber: {
    abierto: boolean;
    tienda: { nombre: string; aceptarSolos: boolean } | null;
    conexion: { tiendas: TiendaDeUber[]; propuesta: string | null; fallo: string | null } | null;
  };
  plataformas: { id: string; estado: string }[];
}

const elTablero = async () =>
  losDatos<Tablero>(await api.consultar(await enLaCaja(), 'lo_de_llevar', {}));
const lasIntegraciones = async (a: ApiDePrueba = api) =>
  losDatos<Integraciones>(await a.consultar(await enLaCaja(), 'las_integraciones', {}));

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifacti,
    pdf: motor,
    uber: uberDeMentira,
    alSegundo,
  });
  sinUber = montarLaApi(base.bd, { facturacion: verifacti, pdf: motor });
  barCentro = await base.localPorCodigo('bar-centro');
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const admin = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-UB',
      factura: 'F-UB',
      rectificativa: 'R-UB',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosaEnEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(await enLaCaja(), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Uber Eats: conectar', () => {
  it('sin las claves de Uber, Integraciones dice «Próximamente» y conectar lo explica', async () => {
    const sin = await lasIntegraciones(sinUber);
    expect(sin.uber.abierto).toBe(false);
    expect(sin.plataformas.find((p) => p.id === 'uber_eats')?.estado).toBe('proximamente');
    const fallo = elFallo(
      await sinUber.ejecutar(await enLaCaja(), 'empezar_a_conectar_uber', {
        volver_a: 'https://tpv.estook.com/#/ajustes',
      }),
    );
    expect(fallo).toBe('uber_sin_abrir');
  });

  it('solo se vuelve a Estook: otra web no', async () => {
    const fallo = elFallo(
      await api.ejecutar(await enLaCaja(), 'empezar_a_conectar_uber', {
        volver_a: 'https://otra-web.example.com/',
      }),
    );
    expect(fallo).toBe('faltan_datos');
  });

  it('la vuelta trae las tiendas, con la del local marcada; conectar la activa y borra el token', async () => {
    expect((await lasIntegraciones()).plataformas.find((p) => p.id === 'uber_eats')?.estado).toBe(
      'sin_conectar',
    );
    const { direccion } = losDatos<{ direccion: string }>(
      await api.ejecutar(await enLaCaja(), 'empezar_a_conectar_uber', {
        volver_a: 'https://tpv.estook.com/#/ajustes/integraciones',
      }),
    );
    const estado = new URL(direccion).searchParams.get('state') ?? '';
    expect(estado).toMatch(/^[0-9a-f]{64}$/);

    // Un estado inventado no lleva a ninguna parte.
    expect(await api.despachador.vueltaDeUber(quien(), 'codigo', 'f'.repeat(64), null)).toBeNull();

    // Bar Centro está en la Calle Mayor: no coincide con ninguna, y no se marca ninguna.
    await comoDuena(
      `update estook.local set direccion = 'Calle Falsa, 1', codigo_postal = '01001'
                      where id = $1`,
      [barCentro],
    );
    const vuelta = await api.despachador.vueltaDeUber(quien(), 'codigo-de-uber', estado, null);
    expect(vuelta).toBe('https://tpv.estook.com/#/ajustes/integraciones?uber=elige');
    // La misma vuelta otra vez ya no vale.
    expect(await api.despachador.vueltaDeUber(quien(), 'codigo-de-uber', estado, null)).toBeNull();

    const conTiendas = await lasIntegraciones();
    expect(conTiendas.uber.conexion?.tiendas.map((t) => t.id)).toEqual(['otra-tienda', TIENDA]);
    expect(conTiendas.uber.conexion?.propuesta).toBe('otra-tienda');

    // Una tienda que no es de su cuenta, no.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'conectar_la_tienda_de_uber', {
          tienda_id: 'inventada',
        }),
      ),
    ).toBe('no_existe');
    expect(
      losDatos<{ nombre: string }>(
        await api.ejecutar(await enLaCaja(), 'conectar_la_tienda_de_uber', { tienda_id: TIENDA }),
      ).nombre,
    ).toBe('Bar Centro');
    expect(lo.activadas).toEqual([{ tienda: TIENDA, local: barCentro }]);
    // El tiempo de preparación de Ajustes, a Uber.
    expect(lo.tiempos).toHaveLength(1);
    // El token del dueño no se queda.
    const quedan = await comoDuena<{ n: number }>(
      `select count(*)::int as n from estook.conexion_con_uber`,
    );
    expect(quedan[0]?.n).toBe(0);

    const conectada = await lasIntegraciones();
    expect(conectada.plataformas.find((p) => p.id === 'uber_eats')?.estado).toBe('conectada');
    expect(conectada.uber.tienda?.nombre).toBe('Bar Centro');
  });

  it('cambiar el tiempo de preparación se le manda a Uber', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(), 'guardar_las_integraciones', {
        minutos_de_preparacion: 25,
        minutos_del_ambar: 5,
      }),
    );
    expect(lo.tiempos.at(-1)).toBe(25);
  });
});

describe('Uber Eats: los avisos y los pedidos', () => {
  it('un aviso mal firmado no entra', async () => {
    lo.pedidos.set('pedido-falso', unPedido('pedido-falso', 'FALSO'));
    const cuerpo = JSON.stringify({
      event_id: crypto.randomUUID(),
      event_type: 'orders.notification',
      meta: { resource_id: 'pedido-falso', user_id: TIENDA },
    });
    const mal = await avisarCon(cuerpo, await firmarComoUber(cuerpo, 'otro-secreto'));
    expect(mal.firmaValida).toBe(false);
    expect((await avisarCon(cuerpo, null)).firmaValida).toBe(false);
    expect((await elTablero()).uber.nuevos).toEqual([]);
  });

  it('uno bien firmado trae el pedido a Nuevos, y repetido no lo dobla', async () => {
    lo.pedidos.set('pedido-1', unPedido('pedido-1', 'A1B2C'));
    alSegundo.toques.length = 0;
    const aviso = await avisar('orders.notification', 'pedido-1');
    expect(aviso.firmaValida).toBe(true);
    // La caja se entera al momento (Richi, 18-dic): el aviso suena sin esperar a preguntar.
    expect(alSegundo.toques.map((t) => t.canalId)).toContain(`servicio:${barCentro}`);
    // El mismo aviso otra vez (Uber reintenta): ya estaba.
    const otraVez = await avisarCon(aviso.cuerpo, aviso.firma);
    expect(otraVez).toMatchObject({ firmaValida: true, porAtender: null });
    // Y otro aviso del mismo pedido tampoco lo dobla.
    await avisar('orders.notification', 'pedido-1');
    const tablero = await elTablero();
    expect(tablero.uber.nuevos).toHaveLength(1);
    expect(tablero.uber.nuevos[0]).toMatchObject({
      id: 'pedido-1',
      codigo: 'A1B2C',
      cliente: 'Laura G.',
      totalCentimos: 2450,
    });
  });

  it('el pedido de una tienda que no está conectada no entra', async () => {
    lo.pedidos.set('pedido-ajeno', unPedido('pedido-ajeno', 'AJENO', { tienda: 'otra' }));
    await avisar('orders.notification', 'pedido-ajeno', 'otra');
    const filas = await comoDuena(`select 1 from estook.pedido_de_uber where id = 'pedido-ajeno'`);
    expect(filas).toEqual([]);
  });

  it('si Uber no contesta al aceptar, no queda nada: sigue en Nuevos', async () => {
    lo.noContesta = true;
    const fallo = elFallo(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-1' }),
    );
    lo.noContesta = false;
    expect(fallo).toBe('uber_no_contesta');
    const cuentas = await comoDuena(`select 1 from estook.cuenta where tipo = 'reparto'`);
    expect(cuentas).toEqual([]);
    expect((await elTablero()).uber.nuevos.map((p) => p.id)).toEqual(['pedido-1']);
  });

  let cuentaDelPedido1: string;

  it('aceptar abre una cuenta de reparto en cocina, sin precio por plato y con el total aparte', async () => {
    // Uber lo acepta y su respuesta se pierde: se le pregunta cómo está, y la cocina lo recibe (0216).
    lo.pierdeLaRespuesta = true;
    const { cuentaId } = losDatos<{ cuentaId: string }>(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-1' }),
    );
    lo.pierdeLaRespuesta = false;
    cuentaDelPedido1 = cuentaId;
    expect(lo.aceptados).toEqual(['pedido-1']);
    // Otro aparato que lo acepta a la vez lo encuentra ya aceptado.
    expect(
      losDatos<{ yaEstaba: boolean }>(
        await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-1' }),
      ).yaEstaba,
    ).toBe(true);

    const lineas = await comoDuena<{
      nombre: string;
      destino: string;
      precio_centimos: number;
      nota: string | null;
      mandada: boolean;
    }>(
      `select nombre, destino, precio_centimos, nota, mandada_en is not null as mandada
         from estook.linea_de_cuenta where cuenta_id = $1 order by destino, nombre`,
      [cuentaId],
    );
    expect(lineas).toEqual([
      {
        nombre: 'Hamburguesa',
        destino: 'cocina',
        precio_centimos: 0,
        nota: 'Sin cebolla · ALERGIA: Frutos secos',
        mandada: true,
      },
      {
        nombre: 'Patatas',
        destino: 'cocina',
        precio_centimos: 0,
        nota: '«Muy hechas»',
        mandada: true,
      },
      {
        nombre: 'Pedido de Uber Eats · #A1B2C',
        destino: 'ninguno',
        precio_centimos: 2450,
        nota: 'Llamar al timbre',
        mandada: true,
      },
    ]);

    const tablero = await elTablero();
    expect(tablero.uber.nuevos).toEqual([]);
    const enMarcha = tablero.enMarcha.find((p) => p.cuentaId === cuentaId);
    expect(enMarcha).toMatchObject({
      plataforma: 'uber_eats',
      codigo: 'A1B2C',
      pendienteCentimos: 0,
      pagada: true,
    });
    // La línea del total no es un plato.
    expect(enMarcha?.platos.map((p) => p.nombre).sort()).toEqual(['Hamburguesa', 'Patatas']);
  });

  it('rechazar se le dice a Uber con su motivo', async () => {
    lo.pedidos.set('pedido-2', unPedido('pedido-2', 'RECHA'));
    await avisar('orders.notification', 'pedido-2');
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'rechazar_pedido_de_uber', {
          pedido_id: 'pedido-2',
          motivo: 'me_lo_invento',
        }),
      ),
    ).toBe('faltan_datos');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'rechazar_pedido_de_uber', {
        pedido_id: 'pedido-2',
        motivo: 'cocina_a_tope',
      }),
    );
    expect(lo.rechazados).toEqual([{ pedido: 'pedido-2', motivo: 'cocina_a_tope' }]);
    expect((await elTablero()).uber.nuevos).toEqual([]);
  });

  it('lo que cancela el cliente: sin aceptar sale tachado; aceptado, su cuenta se anula', async () => {
    lo.pedidos.set('pedido-3', unPedido('pedido-3', 'CANC1'));
    await avisar('orders.notification', 'pedido-3');
    await avisar('orders.failure', 'pedido-3');
    expect((await elTablero()).uber.cancelados.map((p) => p.id)).toEqual(['pedido-3']);

    lo.pedidos.set('pedido-4', unPedido('pedido-4', 'CANC2'));
    await avisar('orders.notification', 'pedido-4');
    const { cuentaId } = losDatos<{ cuentaId: string }>(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-4' }),
    );
    await avisar('orders.failure', 'pedido-4');
    const [cuenta] = await comoDuena<{ motivo_de_anular: string | null; anulada: boolean }>(
      `select motivo_de_anular, anulada_en is not null as anulada from estook.cuenta where id = $1`,
      [cuentaId],
    );
    expect(cuenta).toEqual({
      anulada: true,
      motivo_de_anular: 'Lo ha cancelado el cliente en Uber Eats.',
    });
    expect((await elTablero()).enMarcha.map((p) => p.cuentaId)).not.toContain(cuentaId);
  });

  it('«Listo» en el tablero se le dice a Uber al momento', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(), 'listo_para_llevar', { cuenta_id: cuentaDelPedido1 }),
    );
    expect(lo.listos).toEqual(['pedido-1']);
    const tablero = await elTablero();
    expect(tablero.listos.map((p) => p.cuentaId)).toContain(cuentaDelPedido1);
  });

  it('lo que acaba la cocina está listo, y Uber lo sabe al momento, después de guardar', async () => {
    lo.pedidos.set('pedido-5', unPedido('pedido-5', 'COCI1'));
    await avisar('orders.notification', 'pedido-5');
    const { cuentaId } = losDatos<{ cuentaId: string }>(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-5' }),
    );
    losDatos(await api.ejecutar(await enLaCaja(), 'todo_fuera', { cuenta_id: cuentaId }));
    // Richi, 18-dic: «sale de cocina» y Uber no se enteraba hasta el reloj, casi un minuto después.
    expect(lo.listos).toContain('pedido-5');
    expect((await elTablero()).listos.map((p) => p.cuentaId)).toContain(cuentaId);

    // El reloj ya no tiene nada que decir.
    expect(await api.despachador.repasarUber(quien(), 'me lo invento')).toBeNull();
    expect(await api.despachador.repasarUber(quien(), SECRETO_DEL_RELOJ)).toEqual({
      atendidos: 0,
      listos: 0,
    });
  });

  it('el aviso que falla se queda para el reloj, que lo trae después', async () => {
    lo.pedidos.set('pedido-6', unPedido('pedido-6', 'RELOJ'));
    lo.noContesta = true;
    await avisar('orders.notification', 'pedido-6');
    lo.noContesta = false;
    expect((await elTablero()).uber.nuevos.map((p) => p.id)).not.toContain('pedido-6');
    const hecho = await api.despachador.repasarUber(quien(), SECRETO_DEL_RELOJ);
    expect(hecho?.atendidos).toBe(1);
    expect((await elTablero()).uber.nuevos.map((p) => p.id)).toContain('pedido-6');
  });

  it('«Ya lo recogió» lo cierra sin cobro, y las ventas lo cuentan en Reparto', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(), 'recogido_por_uber', { cuenta_id: cuentaDelPedido1 }),
    );
    const tablero = await elTablero();
    expect(tablero.listos.map((p) => p.cuentaId)).not.toContain(cuentaDelPedido1);
    expect(tablero.salieron.find((s) => s.cuentaId === cuentaDelPedido1)?.plataforma).toBe(
      'uber_eats',
    );
    const hoy = losDatos<{ canales: { canal: string; ventas: number; tickets: number }[] }>(
      await api.consultar(await api.entrar(ROSA), 'como_va_hoy'),
    );
    const reparto = hoy.canales.find((c) => c.canal === 'reparto');
    // El 1 (recogido) y el 5 (listo, sin recoger): 49 € con IVA, 44,55 € sin él; el anulado, no.
    expect(reparto).toEqual({ canal: 'reparto', ventas: 4455, tickets: 2 });
  });

  it('el día de la Jornada cuenta Uber aparte de la caja, con la comisión del día de cada pedido (0193)', async () => {
    const [{ fecha } = { fecha: '' }] = await comoDuena<{ fecha: string }>(
      `select to_char(((now() at time zone zona_horaria) - hora_de_corte::interval)::date,
                      'YYYY-MM-DD') as fecha
         from estook.local where id = $1`,
      [barCentro],
    );
    const elDia = async () =>
      losDatos<{
        total: number;
        efectivo: number;
        vendido: number;
        plataformas: {
          plataforma: string;
          pedidos: number;
          vendido: number;
          comision: number;
          envase: number;
        }[];
      }>(await api.consultar(await api.entrar(ROSA), 'un_dia_de_caja', { fecha }));

    // Sin nada puesto en Integraciones, la comisión habitual (30 %) y sin envase. El cancelado, no.
    const antes = await elDia();
    expect(antes.plataformas).toEqual([
      // Sin impuestos solo si Uber lo dio de todos: aquí no.
      {
        plataforma: 'uber_eats',
        pedidos: 2,
        vendido: 4900,
        sinIva: null,
        comision: 1470,
        envase: 0,
        // El cancelado solo se dice: no cuenta en nada de lo de arriba.
        cancelados: 1,
      },
    ]);
    // Lo vendido es la caja más las plataformas; la caja no cambia: ese dinero lo cobra Uber.
    expect(antes.vendido).toBe(antes.total + 4900);

    // **Si cambia la comisión, los pedidos de antes no cambian**: el nuevo lleva la suya.
    await comoDuena(
      `insert into estook.canal_de_venta_del_local
         (local_id, canal, activo, comision_porcentaje, envase_centimos)
       values ($1, 'uber_eats', true, 20, 40)`,
      [barCentro],
    );
    lo.pedidos.set('pedido-8', unPedido('pedido-8', 'COMI2', { sinIvaCentimos: centimos(2227) }));
    await avisar('orders.notification', 'pedido-8');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-8' }),
    );
    const pedidos = await comoDuena<{
      id: string;
      comision_porcentaje: string | null;
      comision_centimos: number | null;
      envase_centimos: number | null;
    }>(
      `select id, comision_porcentaje::text as comision_porcentaje, comision_centimos,
              envase_centimos
         from estook.pedido_de_uber
        where id in ('pedido-1', 'pedido-5', 'pedido-8') order by id`,
    );
    expect(pedidos).toEqual([
      { id: 'pedido-1', comision_porcentaje: '30.00', comision_centimos: 735, envase_centimos: 0 },
      { id: 'pedido-5', comision_porcentaje: '30.00', comision_centimos: 735, envase_centimos: 0 },
      { id: 'pedido-8', comision_porcentaje: '20.00', comision_centimos: 490, envase_centimos: 40 },
    ]);
    const [{ sin_iva_centimos } = { sin_iva_centimos: null }] = await comoDuena<{
      sin_iva_centimos: number | null;
    }>(`select sin_iva_centimos from estook.pedido_de_uber where id = 'pedido-8'`);
    expect(sin_iva_centimos).toBe(2227);
    const conLosTres = [
      {
        plataforma: 'uber_eats',
        pedidos: 3,
        vendido: 7350,
        sinIva: null,
        comision: 1960,
        envase: 40,
        cancelados: 1,
      },
    ];
    expect((await elDia()).plataformas).toEqual(conLosTres);

    // **Un pedido programado llega días antes** y cuenta el día que se entrega: la base solo lee los
    // pedidos que llegaron cerca de esos días (con 200 al día no se leen todos desde siempre), pero
    // con margen para él.
    await comoDuena(
      `update estook.pedido_de_uber set llego_en = now() - interval '10 days' where id = 'pedido-8'`,
    );
    expect((await elDia()).plataformas).toEqual(conLosTres);
  });
});

describe('Uber Eats: lo vendido baja del almacén, y el pedido cancelado (0193)', () => {
  let carne = '';
  let hamburguesa = '';
  const cuentas: Record<string, string> = {};

  /** Lo que hay en la cámara de un producto, según la última línea de su libro. */
  async function loQueHay(productoId: string): Promise<number> {
    const [fila] = await comoDuena<{ cantidad: string }>(
      'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
      [productoId],
    );
    return Number(fila?.cantidad ?? 0);
  }

  it('el plato de Uber baja su escandallo al aceptar, con su parte del total', async () => {
    carne = losDatos<{ productoId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_producto', {
        nombre: 'Carne de hamburguesa UB',
        formato: 'Kilo',
        factor: 1000,
        unidad_de_uso: 'g',
        precio_centimos: 1200,
        cantidad_inicial: 5000,
      }),
    ).productoId;
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: 'Para llevar UB' }),
    );
    hamburguesa =
      losDatos<{ creados: { platoId: string }[] }>(
        await api.ejecutar(rosaEnEstook, 'crear_platos', {
          seccion_id: seccionId,
          platos: [{ nombre: 'Hamburguesa UB', precio_centimos: 1200 }],
        }),
      ).creados[0]?.platoId ?? '';
    losDatos(
      await api.ejecutar(rosaEnEstook, 'guardar_ficha', {
        plato_id: hamburguesa,
        version: 0,
        lineas: [{ producto_id: carne, cantidad: 180, unidad: 'g' }],
        pasos: [],
      }),
    );

    // Dos hamburguesas (el id es el del plato de Estook, el que sube «Subir a Uber Eats») y un
    // refresco que no es de la carta: cuenta en dinero y no resta nada.
    const conLaCarta = (id: string, codigo: string) =>
      unPedido(id, codigo, {
        platos: [
          {
            id: hamburguesa,
            nombre: 'Hamburguesa',
            cantidad: 2,
            opciones: [],
            elegidas: [],
            nota: null,
            alergia: null,
          },
          {
            id: 'refresco-de-uber',
            nombre: 'Refresco',
            cantidad: 1,
            opciones: [],
            elegidas: [],
            nota: null,
            alergia: null,
          },
        ],
      });
    for (const [id, codigo] of [
      ['pedido-9', 'ALMA1'],
      ['pedido-10', 'ALMA2'],
    ] as const) {
      lo.pedidos.set(id, conLaCarta(id, codigo));
      await avisar('orders.notification', id);
      cuentas[id] = losDatos<{ cuentaId: string }>(
        await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: id }),
      ).cuentaId;
    }
    // 180 g por hamburguesa, dos por pedido, dos pedidos.
    expect(await loQueHay(carne)).toBe(5000 - 720);

    const bajadas = await comoDuena<{
      nombre: string;
      estado: string;
      importe_centimos: number;
      plato: boolean;
      sin_cobro: boolean;
    }>(
      `select nombre, estado, importe_centimos, plato_id is not null as plato,
              cobro_id is null as sin_cobro
         from estook.linea_bajada where cuenta_id = $1 order by nombre`,
      [cuentas['pedido-9']],
    );
    // El total del pedido, repartido por el precio de cada plato: el refresco no se sabe.
    expect(bajadas).toEqual([
      {
        nombre: 'Hamburguesa',
        estado: 'bajada',
        importe_centimos: 2450,
        plato: true,
        sin_cobro: true,
      },
      {
        nombre: 'Refresco',
        estado: 'sin_plato',
        importe_centimos: 0,
        plato: false,
        sin_cobro: true,
      },
    ]);
    // La línea de la cuenta no se toca: sigue a 0 €, con el total aparte.
    const [linea] = await comoDuena<{ plato_id: string | null; precio_centimos: number }>(
      `select plato_id, precio_centimos from estook.linea_de_cuenta
        where cuenta_id = $1 and nombre = 'Hamburguesa'`,
      [cuentas['pedido-9']],
    );
    expect(linea).toEqual({ plato_id: null, precio_centimos: 0 });
  });

  it('cancelado: la cocina lo sigue viendo, y al cerrar el día lo hecho va a merma y lo demás vuelve', async () => {
    // El 9 ya salió de la cocina; el 10, no.
    losDatos(
      await api.ejecutar(await enLaCaja(), 'todo_fuera', { cuenta_id: cuentas['pedido-9'] }),
    );
    await avisar('orders.failure', 'pedido-9');
    await avisar('orders.failure', 'pedido-10');
    const canceladas = await comoDuena<{
      codigo: string;
      pregunta: boolean;
      guardada: boolean;
      vista: boolean;
    }>(
      `select codigo, pregunta, guardada_en is not null as guardada, vista_en is not null as vista
         from estook.cancelacion_de_reparto where cuenta_id = any ($1::uuid[]) order by codigo`,
      [[cuentas['pedido-9'], cuentas['pedido-10']]],
    );
    expect(canceladas).toEqual([
      { codigo: 'ALMA1', pregunta: true, guardada: false, vista: false },
      { codigo: 'ALMA2', pregunta: true, guardada: false, vista: false },
    ]);
    // Hasta que se diga qué se hizo, lo que bajó sigue fuera.
    expect(await loQueHay(carne)).toBe(5000 - 720);

    // Nadie lo dijo: al cerrar el día se guarda como estaba marcado. Sin parar el cierre.
    const [turno] = await comoDuena<{ id: string }>(
      `select id from estook.turno_de_caja where local_id = $1 and cerrada_en is null`,
      [barCentro],
    );
    losDatos(
      await api.ejecutar(await enLaCaja(), 'cerrar_caja', {
        turno_id: turno?.id ?? '',
        contado: { '5000': 3 },
        datafono: null,
        para_manana: 15000,
      }),
    );
    const guardadas = await comoDuena<{ codigo: string; hechas: number; sola: boolean }>(
      `select codigo, jsonb_array_length(hechas) as hechas, sola
         from estook.cancelacion_de_reparto where cuenta_id = any ($1::uuid[]) order by codigo`,
      [[cuentas['pedido-9'], cuentas['pedido-10']]],
    );
    // El 9: las hamburguesas y el refresco salieron. El 10: nada.
    expect(guardadas).toEqual([
      { codigo: 'ALMA1', hechas: 2, sola: true },
      { codigo: 'ALMA2', hechas: 0, sola: true },
    ]);
    // Todo volvió, y lo hecho del 9 (360 g) salió a merma, «Pedido cancelado».
    expect(await loQueHay(carne)).toBe(5000 - 360);
    const mermas = await comoDuena<{ cantidad: string; motivo: string }>(
      `select cantidad::text as cantidad, motivo_de_merma::text as motivo
         from estook.movimiento_de_stock where producto_id = $1 and tipo = 'merma'`,
      [carne],
    );
    expect(mermas).toEqual([{ cantidad: '-360.0000', motivo: 'pedido_cancelado' }]);
    // Y lo que costó queda en su cancelación, para la lista de pedidos del día: 360 g a 12 €/kg.
    const costes = await comoDuena<{ codigo: string; merma_centimos: number | null }>(
      `select codigo, merma_centimos from estook.cancelacion_de_reparto
        where cuenta_id = any ($1::uuid[]) order by codigo`,
      [[cuentas['pedido-9'], cuentas['pedido-10']]],
    );
    expect(costes).toEqual([
      { codigo: 'ALMA1', merma_centimos: 432 },
      { codigo: 'ALMA2', merma_centimos: 0 },
    ]);
    // Ya no es una venta: ni en el día, ni en «Por producto».
    const [{ fecha } = { fecha: '' }] = await comoDuena<{ fecha: string }>(
      `select to_char(((now() at time zone zona_horaria) - hora_de_corte::interval)::date,
                      'YYYY-MM-DD') as fecha
         from estook.local where id = $1`,
      [barCentro],
    );
    const dia = losDatos<{ plataformas: { pedidos: number }[] }>(
      await api.consultar(await api.entrar(ROSA), 'un_dia_de_caja', { fecha }),
    );
    expect(dia.plataformas.map((p) => p.pedidos)).toEqual([3]);
    const losPlatos = losDatos<{ platos: { nombre: string }[] }>(
      await api.consultar(await api.entrar(ROSA), 'los_platos', { periodo: 'dia' }),
    );
    expect(losPlatos.platos.map((p) => p.nombre)).not.toContain('Hamburguesa UB');

    // Negocio: cada día con lo suyo; lo vendido, la caja más Uber; y lo que se lleva Uber, aparte.
    const negocio = losDatos<{
      cierres: {
        fecha: string;
        totalCentimos: number;
        vendidoCentimos: number;
        caja?: { abrioEn: string; cerroEn: string | null; diferencia: number } | null;
      }[];
      plataformasDelPeriodo: { plataforma: string; pedidos: number; comision: number }[];
      totalDelPeriodoCentimos: number;
      vendidoDelPeriodoCentimos: number;
      gastosDePlataformasCentimos: number;
    }>(await api.consultar(await api.entrar(ROSA), 'mis_cierres', {}));
    expect(negocio.cierres.map((c) => [c.totalCentimos, c.vendidoCentimos])).toEqual([[0, 7350]]);
    expect(negocio.plataformasDelPeriodo).toEqual([
      expect.objectContaining({ plataforma: 'uber_eats', pedidos: 3, comision: 1960 }),
    ]);
    expect(negocio.totalDelPeriodoCentimos).toBe(0);
    expect(negocio.vendidoDelPeriodoCentimos).toBe(7350);
    // 1.960 de comisión y 40 de envases: un gasto, no se resta de lo vendido.
    expect(negocio.gastosDePlataformasCentimos).toBe(2000);
    // Cada cierre, con las horas de su caja y si cuadró (para «Cada cierre», 0193).
    expect(negocio.cierres[0]?.caja).toEqual({
      abrioEn: expect.any(String) as unknown,
      cerroEn: expect.any(String) as unknown,
      diferencia: expect.any(Number) as unknown,
    });

    // **Los pedidos del día, uno a uno** (la maqueta del 18-dic): por la hora de llegada, el
    // cancelado con lo que costó lo hecho (el 9) o nada si no bajó nada (el 4 y el 10).
    const losPedidos = async (despues?: { hora: string; id: string }) =>
      losDatos<{
        pedidos: {
          id: string;
          hora: string;
          seLleva: number | null;
          como: string;
          mermaCentimos: number | null;
        }[];
        hayMas: boolean;
        quedan: number;
      }>(
        await api.consultar(await api.entrar(ROSA), 'pedidos_de_las_plataformas', {
          fecha,
          ...(despues === undefined ? {} : { despues_hora: despues.hora, despues_id: despues.id }),
        }),
      );
    const todos = await losPedidos();
    expect(todos.pedidos.map((p) => [p.id, p.como, p.seLleva, p.mermaCentimos])).toEqual([
      ['pedido-8', 'en_curso', 530, null],
      ['pedido-1', 'entregado', 735, null],
      ['pedido-4', 'cancelado', null, 0],
      ['pedido-5', 'en_curso', 735, null],
      ['pedido-9', 'cancelado', null, 432],
      ['pedido-10', 'cancelado', null, 0],
    ]);
    expect([todos.hayMas, todos.quedan]).toEqual([false, 0]);
    // «Ver más» sigue desde el último visto, sin repetir ninguno.
    const [, segundo] = todos.pedidos;
    const despues = await losPedidos({ hora: segundo?.hora ?? '', id: segundo?.id ?? '' });
    expect(despues.pedidos.map((p) => p.id)).toEqual([
      'pedido-4',
      'pedido-5',
      'pedido-9',
      'pedido-10',
    ]);

    // **Con muchos, de 25 en 25**: 25 copias del 1 hacen 31 en el día. Salen 25 y «quedan 6»; los
    // totales del día no cambian por lo que se ve.
    await comoDuena(`
      do $$
      declare
        cu estook.cuenta;
        pe estook.pedido_de_uber;
        nueva uuid;
      begin
        select * into pe from estook.pedido_de_uber where id = 'pedido-1';
        select * into cu from estook.cuenta where id = pe.cuenta_id;
        for i in 1..25 loop
          nueva := gen_random_uuid();
          insert into estook.cuenta
            select (jsonb_populate_record(null::estook.cuenta,
                      to_jsonb(cu) || jsonb_build_object('id', nueva))).*;
          insert into estook.pedido_de_uber
            select (jsonb_populate_record(null::estook.pedido_de_uber,
                      to_jsonb(pe) || jsonb_build_object('id', 'copia-' || lpad(i::text, 2, '0'),
                        'cuenta_id', nueva, 'llego_en', pe.llego_en + make_interval(secs => i)))).*;
        end loop;
      end;
      $$
    `);
    const primeros = await losPedidos();
    expect([primeros.pedidos.length, primeros.hayMas, primeros.quedan]).toEqual([25, true, 6]);
    const ultimo = primeros.pedidos[24];
    const resto = await losPedidos({ hora: ultimo?.hora ?? '', id: ultimo?.id ?? '' });
    expect([resto.pedidos.length, resto.hayMas, resto.quedan]).toEqual([6, false, 0]);
    expect(new Set([...primeros.pedidos, ...resto.pedidos].map((p) => p.id)).size).toBe(31);
    await comoDuena(`
      with fuera as (delete from estook.pedido_de_uber where id like 'copia-%' returning cuenta_id)
      delete from estook.cuenta where id in (select cuenta_id from fuera)
    `);
    // La caja, otra vez abierta, para lo que sigue.
    losDatos(
      await api.ejecutar(await enLaCaja(), 'abrir_caja', {
        turno_id: crypto.randomUUID(),
        contado: { '5000': 3 },
      }),
    );
  });

  it('cancelado: la cocina lo ve en rojo hasta su «OK, visto», y la caja dice qué se hizo (0193)', async () => {
    lo.pedidos.set(
      'pedido-11',
      unPedido('pedido-11', 'ALMA3', {
        platos: [
          {
            id: hamburguesa,
            nombre: 'Hamburguesa',
            cantidad: 1,
            opciones: [],
            elegidas: [],
            nota: null,
            alergia: null,
          },
        ],
      }),
    );
    await avisar('orders.notification', 'pedido-11');
    const cuentaId = losDatos<{ cuentaId: string }>(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: 'pedido-11' }),
    ).cuentaId;
    const antes = await loQueHay(carne);
    losDatos(await api.ejecutar(await enLaCaja(), 'todo_fuera', { cuenta_id: cuentaId }));
    await avisar('orders.failure', 'pedido-11');

    // **La cocina**: sigue en su sitio, lo primero, marcado como cancelado; no en Acabados.
    interface LaCocina {
      enMarcha: { cuentaId: string; cancelado?: string | null }[];
      fuera: { cuentaId: string }[];
    }
    const laCocina = async () =>
      losDatos<LaCocina>(await api.consultar(await enLaCaja(), 'la_cocina', {}));
    const enRojo = await laCocina();
    expect(enRojo.enMarcha.find((t) => t.cuentaId === cuentaId)?.cancelado).toBe('uber_eats');
    // Lo cancelado sin ver va delante de todo lo demás.
    const primeros = enRojo.enMarcha.findIndex((t) => t.cancelado == null);
    expect(
      enRojo.enMarcha
        .slice(primeros === -1 ? enRojo.enMarcha.length : primeros)
        .map((t) => t.cancelado ?? null),
    ).not.toContain('uber_eats');
    expect(enRojo.fuera.map((t) => t.cuentaId)).not.toContain(cuentaId);
    // «OK, visto»: a Acabados. Dos veces es una.
    expect(
      losDatos(
        await api.ejecutar(await enLaCaja(), 'visto_el_pedido_cancelado', { cuenta_id: cuentaId }),
      ),
    ).toEqual({ visto: true });
    expect(
      losDatos(
        await api.ejecutar(await enLaCaja(), 'visto_el_pedido_cancelado', { cuenta_id: cuentaId }),
      ),
    ).toEqual({ visto: false });
    const vista = await laCocina();
    expect(vista.enMarcha.map((t) => t.cuentaId)).not.toContain(cuentaId);
    expect(vista.fuera.map((t) => t.cuentaId)).toContain(cuentaId);

    // **La caja**: lo tiene por decir, con lo que sacó la cocina y lo que costó.
    const laCaja = async () =>
      losDatos<{
        cancelados?: {
          cuentaId: string;
          codigo: string;
          platos: { lineaId: string; salioEn: string | null; costeCentimos: number | null }[];
        }[];
      }>(await api.consultar(await enLaCaja(), 'la_caja', {}));
    const porDecir = (await laCaja()).cancelados ?? [];
    const suyo = porDecir.find((c) => c.cuentaId === cuentaId);
    expect(suyo?.codigo).toBe('ALMA3');
    // 180 g a 12 €/kg: 2,16 €. Salió de la cocina.
    expect(suyo?.platos.map((p) => [p.salioEn !== null, p.costeCentimos])).toEqual([[true, 216]]);

    // «No se empezó»: todo vuelve al almacén, nada a merma. Y no se guarda dos veces.
    expect(
      losDatos(
        await api.ejecutar(await enLaCaja(), 'guardar_el_pedido_cancelado', {
          cuenta_id: cuentaId,
          hechas: [],
        }),
      ),
    ).toEqual({ guardado: true });
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'guardar_el_pedido_cancelado', {
          cuenta_id: cuentaId,
          hechas: [],
        }),
      ),
    ).toBe('ya_hecho');
    expect((await laCaja()).cancelados?.map((c) => c.cuentaId)).not.toContain(cuentaId);
    expect(await loQueHay(carne)).toBe(antes + 180);
    const [cancelacion] = await comoDuena<{ merma_centimos: number | null; sola: boolean }>(
      'select merma_centimos, sola from estook.cancelacion_de_reparto where cuenta_id = $1',
      [cuentaId],
    );
    expect(cancelacion).toEqual({ merma_centimos: 0, sola: false });
  });
});

describe('un plato, una fila: lo del local y lo de Uber, juntos (0198)', () => {
  interface LoQueSale {
    cifras: { ventas: { ahora: number } };
    platos: { nombre: string; uds: number; ventas: number; margen: number; bebida: boolean }[];
  }
  const loQueSale = async () =>
    losDatos<LoQueSale>(
      await api.consultar(await api.entrar(ROSA), 'lo_que_se_vende', { periodo: 'dia' }),
    );
  const laCarne = async () => {
    const [fila] = await comoDuena<{ cantidad: string }>(
      `select e.cantidad::text as cantidad from estook.existencias e
         join estook.producto p on p.id = e.producto_id where p.nombre = 'Carne de hamburguesa UB'`,
    );
    return Number(fila?.cantidad);
  };

  it('la misma hamburguesa en la mesa y en Uber es un solo plato, con lo que se cobró por ella', async () => {
    const [plato] = await comoDuena<{ id: string }>(
      `select id::text as id from estook.plato where nombre = 'Hamburguesa UB'`,
    );
    const platoId = plato?.id ?? '';
    const antes = await loQueSale();
    const habia = antes.platos.find((p) => p.nombre === 'Hamburguesa UB')?.uds ?? 0;
    const carne = await laCarne();

    // En el local: 3 hamburguesas a 12,00 €, cobradas.
    const [mesa] = await comoDuena<{ id: string }>(
      `insert into estook.cuenta (local_id, tipo, nombre, personas, abierta_en, liberada_en)
       values ($1, 'para_llevar', 'La mesa', 2, now(), now()) returning id::text as id`,
      [barCentro],
    );
    await comoDuena(
      `insert into estook.linea_de_cuenta
         (id, cuenta_id, local_id, plato_id, nombre, cantidad, precio_centimos, destino, pase, pedida_en)
       values (gen_random_uuid(), $1, $2, $3, 'Hamburguesa UB', 3, 1200, 'cocina', 1, now())`,
      [mesa?.id, barCentro, platoId],
    );
    const [reloj] = await comoDuena<{ ahora: string }>('select now()::text as ahora');
    await cobrarLaMesaEscrita(base, barCentro, mesa?.id ?? '', reloj?.ahora ?? '');

    // En Uber: otras 2, en un pedido de 24,50 €, y una más que Uber manda sin decir qué plato es.
    lo.pedidos.set(
      'pedido-una-fila',
      unPedido('pedido-una-fila', 'UNAFI', {
        platos: [
          {
            id: platoId,
            nombre: 'Hamburguesa UB',
            cantidad: 2,
            opciones: [],
            elegidas: [],
            nota: null,
            alergia: null,
          },
          {
            id: null,
            nombre: 'hamburguesa ub',
            cantidad: 1,
            opciones: [],
            elegidas: [],
            nota: null,
            alergia: null,
          },
        ],
      }),
    );
    await avisar('orders.notification', 'pedido-una-fila');
    losDatos(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', {
        pedido_id: 'pedido-una-fila',
      }),
    );

    const ahora = await loQueSale();
    const suyas = ahora.platos.filter((p) => /^hamburguesa ub/i.test(p.nombre));
    expect(suyas).toHaveLength(1);
    expect(suyas[0]?.uds).toBe(habia + 6);
    // 36,00 € de la mesa y 24,50 € de Uber: 60,50 € con IVA, 55,00 € sin él.
    expect(suyas[0]?.ventas).toBe(5500);
    // Y deja lo que deja: 6 × 180 g a 12 €/kg son 12,96 €.
    expect(suyas[0]?.margen).toBe(5500 - 1296);
    // El dinero del pedido está en sus platos: no hay un «plato» que se llame como el pedido.
    expect(ahora.platos.filter((p) => p.nombre.startsWith('Pedido de'))).toEqual([]);
    // **Nada se cuenta dos veces**: lo vendido sube justo lo de la mesa y lo de Uber.
    expect(ahora.cifras.ventas.ahora - antes.cifras.ventas.ahora).toBe(5500);
    // Y del almacén baja lo de siempre, una vez: lo que Uber dijo qué plato es (la mesa está escrita a
    // mano, sin pasar por la caja).
    expect(await laCarne()).toBe(carne - 360);

    // Negocio › Platos, lo mismo: una fila, con lo vendido y lo que deja.
    const negocio = losDatos<{
      platos: { nombre: string; uds: number; ventas: number; margen: number | null }[];
    }>(await api.consultar(await api.entrar(ROSA), 'los_platos', { periodo: 'dia' }));
    expect(negocio.platos.filter((p) => /^hamburguesa ub/i.test(p.nombre))).toEqual([
      expect.objectContaining({ nombre: 'Hamburguesa UB', ventas: 5500, margen: 5500 - 1296 }),
    ]);
  });
});

describe('cada producto, a donde ya va en la sala (0217)', () => {
  const producto = (id: string | null, nombre: string) => ({
    id,
    nombre,
    cantidad: 1,
    opciones: [],
    elegidas: [],
    nota: null,
    alergia: null,
  });
  const lasLineas = async (cuentaId: string) =>
    comoDuena<{ id: string; nombre: string; destino: string; pase: number | null; dado: boolean }>(
      `select id::text as id, nombre, destino, pase, salio_en is not null as dado
         from estook.linea_de_cuenta
        where cuenta_id = $1 and nombre not like 'Pedido de%' order by nombre`,
      [cuentaId],
    );
  const listo = async (cuentaId: string) =>
    (
      await comoDuena<{ listo: boolean }>(
        'select listo_en is not null as listo from estook.pedido_de_uber where cuenta_id = $1',
        [cuentaId],
      )
    )[0]?.listo;
  async function aceptar(id: string, platos: ReturnType<typeof producto>[]): Promise<string> {
    lo.pedidos.set(id, unPedido(id, id.slice(-5).toUpperCase(), { platos }));
    await avisar('orders.notification', id);
    return losDatos<{ cuentaId: string }>(
      await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_uber', { pedido_id: id }),
    ).cuentaId;
  }
  let cana: string;

  beforeAll(async () => {
    const rosa = await api.entrar(ROSA);
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Bebidas UB' }),
    );
    cana =
      losDatos<{ creados: { platoId: string }[] }>(
        await api.ejecutar(rosa, 'crear_platos', {
          seccion_id: seccionId,
          platos: [
            { nombre: 'Caña UB', precio_centimos: 250 },
            { nombre: 'Limón UB', precio_centimos: 280 },
          ],
        }),
      ).creados[0]?.platoId ?? '';
  });

  it('la bebida va a la barra, por su identificador o por su nombre, y la cocina no la ve', async () => {
    const cuentaId = await aceptar('bebidas-1', [
      producto(null, 'Hamburguesa UB'),
      producto(cana, 'Beer'),
      producto(null, 'limon ub'),
      producto(null, 'Algo que no es de la carta'),
    ]);
    expect((await lasLineas(cuentaId)).map((l) => [l.nombre, l.destino, l.pase])).toEqual([
      ['Algo que no es de la carta', 'cocina', 1],
      ['Beer', 'barra', null],
      ['Hamburguesa UB', 'cocina', 1],
      ['limon ub', 'barra', null],
    ]);
    // Quien prepara la bolsa las ve todas.
    const enElTablero = (await elTablero()).enMarcha.find((p) => p.cuentaId === cuentaId);
    expect(enElTablero?.platos.map((p) => p.nombre).sort()).toEqual([
      'Algo que no es de la carta',
      'Beer',
      'Hamburguesa UB',
      'limon ub',
    ]);

    // Con la cocina acabada está listo, y al llevárselo la bebida no se queda en la barra.
    losDatos(await api.ejecutar(await enLaCaja(), 'todo_fuera', { cuenta_id: cuentaId }));
    expect(await listo(cuentaId)).toBe(true);
    losDatos(await api.ejecutar(await enLaCaja(), 'recogido_por_uber', { cuenta_id: cuentaId }));
    expect((await lasLineas(cuentaId)).every((l) => l.dado)).toBe(true);
  });

  it('un pedido solo de bebidas está listo cuando la barra saca la última', async () => {
    const cuentaId = await aceptar('bebidas-2', [
      producto(cana, 'Caña UB'),
      producto(null, 'Limón UB'),
    ]);
    const [una, otra] = await lasLineas(cuentaId);
    losDatos(await api.ejecutar(await enLaCaja(), 'tachar', { linea_id: una?.id }));
    expect(await listo(cuentaId)).toBe(false);
    losDatos(await api.ejecutar(await enLaCaja(), 'tachar', { linea_id: otra?.id }));
    expect(await listo(cuentaId)).toBe(true);
  });
});

describe('Uber Eats: la tienda', () => {
  it('pausar, volver a abrir y el retraso', async () => {
    const pausada = losDatos<{ pausadaHasta: string | null }>(
      await api.ejecutar(await enLaCaja(), 'pausar_la_tienda_de_uber', { pausa: '30' }),
    );
    expect(pausada.pausadaHasta).not.toBeNull();
    expect(lo.pausas).toHaveLength(1);
    // La base guarda los segundos: la misma hora, sin los milisegundos.
    const enElTablero = (await elTablero()).uber.tienda?.pausadaHasta ?? '';
    expect(Math.abs(Date.parse(enElTablero) - Date.parse(pausada.pausadaHasta ?? ''))).toBeLessThan(
      1000,
    );
    losDatos(await api.ejecutar(await enLaCaja(), 'abrir_la_tienda_de_uber', {}));
    expect((await elTablero()).uber.tienda?.pausadaHasta).toBeNull();

    expect(
      elFallo(await api.ejecutar(await enLaCaja(), 'retrasar_la_tienda_de_uber', { minutos: 15 })),
    ).toBe('faltan_datos');
    losDatos(await api.ejecutar(await enLaCaja(), 'retrasar_la_tienda_de_uber', { minutos: 20 }));
    expect(lo.retrasos).toEqual([20]);
    expect((await elTablero()).uber.tienda?.retrasoMinutos).toBe(20);
  });

  it('hasta que la abra yo (0265): Uber recibe un día, el reloj la renueva, y al abrirla ya no', async () => {
    const antes = lo.pausas.length;
    losDatos(await api.ejecutar(await enLaCaja(), 'pausar_la_tienda_de_uber', { pausa: 'a_mano' }));
    expect(lo.pausas).toHaveLength(antes + 1);
    expect((await elTablero()).uber.tienda).toMatchObject({ pausadaSinFin: true });
    // Con el día casi entero por delante, el reloj no la toca.
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    expect(lo.pausas).toHaveLength(antes + 1);
    const quedaPoco = () =>
      comoDuena(
        "update estook.tienda_de_uber set pausada_hasta = now() + interval '1 hour' where local_id = $1",
        [barCentro],
      );
    await quedaPoco();
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    expect(lo.pausas).toHaveLength(antes + 2);
    const hasta = Date.parse((await elTablero()).uber.tienda?.pausadaHasta ?? '');
    expect(hasta - Date.now()).toBeGreaterThan(23 * 3_600_000);
    // Uber no contesta: se queda con la hora que tiene Uber, y se vuelve a probar en la vuelta siguiente.
    await quedaPoco();
    const espia = vi.spyOn(uberDeMentira, 'pausar').mockRejectedValueOnce(new Error('sin red'));
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    espia.mockRestore();
    expect((await elTablero()).uber.tienda).toMatchObject({ pausadaSinFin: true });
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    expect(lo.pausas).toHaveLength(antes + 3);
    // Abierta, o en pausa con su hora: el reloj ya no la toca.
    losDatos(await api.ejecutar(await enLaCaja(), 'abrir_la_tienda_de_uber', {}));
    expect((await elTablero()).uber.tienda).toMatchObject({
      pausadaHasta: null,
      pausadaSinFin: false,
    });
    losDatos(await api.ejecutar(await enLaCaja(), 'pausar_la_tienda_de_uber', { pausa: '30' }));
    const ahora = lo.pausas.length;
    await api.despachador.latir(quien(), SECRETO_DEL_RELOJ);
    expect(lo.pausas).toHaveLength(ahora);
    losDatos(await api.ejecutar(await enLaCaja(), 'abrir_la_tienda_de_uber', {}));
  });

  it('si Uber no deja pausar, el aviso habla de la tienda y dice lo que contestó Uber (0189)', async () => {
    const espia = vi
      .spyOn(uberDeMentira, 'pausar')
      .mockRejectedValueOnce(new UberNoLoAcepta(400, 'bad_request', 'store is not online'));
    const resultado = await api.ejecutar(await enLaCaja(), 'pausar_la_tienda_de_uber', {
      pausa: '15',
    });
    espia.mockRestore();
    expect(elFallo(resultado)).toBe('uber_no_acepta');
    const porque = JSON.stringify(resultado.estado === 'fallo' ? resultado.detalle : {});
    expect(porque).toContain('pausar la tienda');
    expect(porque).toContain('400 · bad_request');
    expect(porque).toContain('store is not online');
    expect(porque).not.toContain('pedido');
    // Nada a medias: la tienda sigue sin pausar.
    expect((await elTablero()).uber.tienda?.pausadaHasta).toBeNull();
  });

  it('otro local no ve nada de esto', async () => {
    const pablo = await api.entrar(PABLO);
    const suyo = losDatos<Integraciones>(await api.consultar(pablo, 'uber_eats_del_local', {}));
    expect(suyo.uber.tienda).toBeNull();
    expect(suyo.plataformas.find((p) => p.id === 'uber_eats')?.estado).toBe('sin_conectar');
    // Y no puede aceptar un pedido de otro local, aunque sepa su número.
    expect(
      elFallo(await api.ejecutar(pablo, 'aceptar_pedido_de_uber', { pedido_id: 'pedido-6' })),
    ).not.toBe('ok');
  });

  it('desconectar la suelta en Uber y aquí', async () => {
    losDatos(await api.ejecutar(rosaEnEstook, 'desconectar_uber', {}));
    expect(lo.desactivadas).toEqual([TIENDA]);
    const despues = await lasIntegraciones();
    expect(despues.plataformas.find((p) => p.id === 'uber_eats')?.estado).toBe('sin_conectar');
    // Sin tienda, un pedido nuevo ya no entra.
    lo.pedidos.set('pedido-7', unPedido('pedido-7', 'TARDE'));
    await avisar('orders.notification', 'pedido-7');
    expect(await comoDuena(`select 1 from estook.pedido_de_uber where id = 'pedido-7'`)).toEqual(
      [],
    );
  });
});

describe('Uber Eats: si Uber no deja el alta (0189)', () => {
  async function hastaElegir() {
    const { direccion } = losDatos<{ direccion: string }>(
      await api.ejecutar(await enLaCaja(), 'empezar_a_conectar_uber', {
        volver_a: 'https://tpv.estook.com/#/ajustes/integraciones',
      }),
    );
    const estado = new URL(direccion).searchParams.get('state') ?? '';
    await api.despachador.vueltaDeUber(quien(), 'codigo-de-uber', estado, null);
  }
  const conectar = async () =>
    api.ejecutar(await enLaCaja(), 'conectar_la_tienda_de_uber', { tienda_id: TIENDA });

  it('dice lo que contesta Uber, no guarda nada y se puede volver a pulsar', async () => {
    lo.altaRechazada = new UberNoLoAcepta(403, 'unauthorized', 'User is not a store admin');
    lo.integrada = false;
    await hastaElegir();
    const resultado = await conectar();
    expect(elFallo(resultado)).toBe('uber_no_acepta');
    const porque = JSON.stringify(resultado.estado === 'fallo' ? resultado.detalle : {});
    expect(porque).toContain('403 · unauthorized');
    expect(porque).toContain('User is not a store admin');
    expect(porque).toContain('esta tienda');
    expect(porque).not.toContain('pedido');
    // Nada a medias: sin tienda conectada, y la conexión sigue para volver a pulsar.
    expect((await lasIntegraciones()).uber.tienda).toBeNull();
    expect((await lasIntegraciones()).uber.conexion?.tiendas).toHaveLength(2);
  });

  it('si Uber ya la dejó integrada con Estook, queda conectada aunque diga que no al alta', async () => {
    lo.integrada = true;
    expect(losDatos<{ nombre: string }>(await conectar()).nombre).toBe('Bar Centro');
    const conectada = await lasIntegraciones();
    expect(conectada.plataformas.find((p) => p.id === 'uber_eats')?.estado).toBe('conectada');
    expect(conectada.uber.conexion).toBeNull();
    lo.altaRechazada = null;
    lo.integrada = false;
  });
});
