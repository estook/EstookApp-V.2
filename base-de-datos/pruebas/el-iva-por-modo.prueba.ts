import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { sinElIva, tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

// Cada cobro emite su ticket: con la batería entera, 5 s no llegan.
vi.setConfig({ testTimeout: 30_000 });

/**
 * **El IVA por modo** (0185, la 1 · 2), contra la base y con el motor fiscal de verdad:
 *
 *   · **en el local** (la barra, la mesa) todo va al 10 %, como siempre, y el ticket sale sin letras;
 *     «Otro artículo», al 21 %, con su letra
 *   · **para llevar**, cada línea al suyo: la comida y el agua al 10 %, la caña y la Zero al 21 %, el pan
 *     al 4 %; con la letra de su tipo (A, B, C) y «Comida y bebida para llevar»
 *   · **el menú burger para llevar se reparte** por el precio de carta (art. 79.Dos), al céntimo; en la
 *     barra sigue siendo una línea
 *   · **una parte y un descuento**, por tipos y cuadrando; **una devolución**, al tipo con que se cobró
 *   · **lo ya cobrado no cambia** si el dueño cambia luego qué es el plato
 *   · **Canarias, Ceuta y Melilla** no tienen regla de entrega (0014): lo de llevar sigue con el tipo
 *     del servicio de restauración, como hasta ahora; no se inventa ninguno
 *     (Ceuta y Melilla aún no activan la facturación, Anexo 8, prueba 21: aquí se mira solo qué tipo
 *     da el motor al cobrar)
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();
/**
 * El reloj de la API, el del 14-dic a mediodía, y que corre: el menú se monta para ese día, y con el
 * reloj de verdad la prueba fallaba de madrugada, cuando la jornada del cobro aún es la de ayer y el
 * calendario del menú ya es hoy (lección 328).
 */
const desfase = new Date('2026-12-14T12:00:00Z').getTime() - Date.now();

const ROSA = 'rosa@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
const plato: Record<string, string> = {};
let menuBurger: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

interface Linea {
  nombre: string;
  cantidad: number;
  importe: number;
  regimen: string;
  tipo: number;
  letra?: string;
  sinDescuento?: number;
  menu?: { nombre: string; cantidad: number; grupo: number };
}
interface Documento {
  id: string;
  tipo: string;
  descripcion: string;
  lineas: Linea[];
  desglose: { regimen: string; tipo: number; base: number; cuota: number; total: number }[];
  total: number;
}

/** Lo que se pide: platos sueltos, o un menú con lo que lleva. */
type LoPedido =
  | { readonly plato: string; readonly cantidad?: number }
  | { readonly menu: string; readonly lleva: readonly string[] };

/** Abre una cuenta de la barra o para llevar, sin nombre (la venta rápida), y lo manda. */
async function pedir(tipo: 'barra' | 'para_llevar', loPedido: readonly LoPedido[]) {
  const cuenta = crypto.randomUUID();
  const caja = await enLaCaja();
  losDatos(await api.ejecutar(caja, 'abrir_mesa', { cuenta_id: cuenta, tipo, por_pases: false }));
  const platos = loPedido.flatMap((p): Record<string, unknown>[] => {
    if ('plato' in p) {
      return [
        {
          id: crypto.randomUUID(),
          plato_id: plato[p.plato],
          ...(p.cantidad === undefined ? {} : { cantidad: p.cantidad }),
        },
      ];
    }
    const menu = crypto.randomUUID();
    return [
      { id: menu, menu_id: p.menu },
      ...p.lleva.map((nombre) => ({
        id: crypto.randomUUID(),
        plato_id: plato[nombre],
        parte_de: menu,
        pase: 1,
      })),
    ];
  });
  losDatos(await api.ejecutar(caja, 'mandar_a_cocina', { cuenta_id: cuenta, platos }));
  return cuenta;
}

/** Cobra y devuelve el documento que salió, como está guardado. */
async function cobrar(cuenta: string, entrada: Record<string, unknown>): Promise<Documento> {
  const cobroId = crypto.randomUUID();
  const importe = entrada['importe'] as number;
  losDatos(
    await api.ejecutar(await enLaCaja(), 'cobrar', {
      cobro_id: cobroId,
      cuenta_id: cuenta,
      que: 'toda',
      pagos: [{ forma: 'tarjeta', importe: entrada['pagado'] ?? importe }],
      ...Object.fromEntries(Object.entries(entrada).filter(([k]) => k !== 'pagado')),
    }),
  );
  return elDocumentoDelCobro(cobroId);
}

async function elDocumentoDelCobro(cobroId: string): Promise<Documento> {
  const [doc] = await comoDuena<Documento>(
    `select d.id::text, d.tipo, d.descripcion, d.lineas, d.desglose, d.total
       from estook.cobro c join facturacion.documento d on d.id = c.documento_id
      where c.id = $1`,
    [cobroId],
  );
  if (doc === undefined) throw new Error('El cobro no tiene documento.');
  return doc;
}

/**
 * Lo de cada línea que importa a Hacienda: su nombre, lo que cobra, su tipo y su letra. Por su
 * nombre: lo pedido a la vez sale en el orden de la cuenta, que no es el del pedido.
 */
const loDeCadaLinea = (d: Documento) =>
  porNombre(d.lineas).map((l) => [l.nombre, l.importe, l.tipo, l.letra ?? null] as const);

function porNombre<L extends { readonly nombre: string }>(lineas: readonly L[]): L[] {
  return [...lineas].sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** El desglose cuadra: cada tipo, base y cuota que suman su total; y todos, el del documento. */
function cuadra(d: Documento) {
  for (const g of d.desglose) expect(g.base + g.cuota).toBe(g.total);
  expect(d.desglose.reduce((s, g) => s + g.total, 0)).toBe(d.total);
  expect(d.lineas.reduce((s, l) => s + l.importe, 0)).toBe(d.total);
  // Cada tipo del desglose es la suma de sus líneas.
  for (const g of d.desglose) {
    expect(d.lineas.filter((l) => l.tipo === g.tipo).reduce((s, l) => s + l.importe, 0)).toBe(
      g.total,
    );
  }
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifacti,
    pdf: motor,
    ahora: () => new Date(Date.now() + desfase),
  });
  barCentro = await base.localPorCodigo('bar-centro');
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
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now() + desfase)),
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-IVA',
      factura: 'F-IVA',
      rectificativa: 'R-IVA',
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

  // La carta, cada plato con lo que es para Hacienda, como lo deja el dueño en «Para Hacienda».
  for (const [seccion, platos] of [
    [
      'Comida',
      [
        ['Hamburguesa', 1250, 'alimento'],
        ['Patatas', 400, 'alimento'],
        ['Barra de pan', 120, 'alimento_basico'],
      ],
    ],
    [
      'Bebidas',
      [
        ['Caña', 250, 'bebida_alcoholica'],
        ['Tercio', 300, 'bebida_alcoholica'],
        ['Coca-Cola Zero', 280, 'bebida_refrescante_azucarada'],
        ['Agua', 200, 'bebida_refrescante'],
      ],
    ],
    ['Tienda', [['Taza del bar', 900, 'otros']]],
  ] as const) {
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: seccion }),
    );
    const hechos = losDatos<{ creados: { platoId: string; nombre: string }[] }>(
      await api.ejecutar(rosaEnEstook, 'crear_platos', {
        seccion_id: seccionId,
        platos: platos.map(([nombre, precio_centimos, categoria_fiscal]) => ({
          nombre,
          precio_centimos,
          categoria_fiscal,
        })),
      }),
    );
    for (const p of hechos.creados) plato[p.nombre] = p.platoId;
  }

  // El menú burger, a 10 €: la hamburguesa (12,50 € en la carta) y un tercio (3 €).
  menuBurger = losDatos<{ menuId: string }>(
    await api.ejecutar(rosaEnEstook, 'crear_menu', { nombre: 'Menú burger' }),
  ).menuId;
  const elMenu = losDatos<{
    menus: { id: string; version: number; secciones: { id: string; nombre: string }[] }[];
  }>(await api.consultar(rosaEnEstook, 'mis_menus')).menus.find((m) => m.id === menuBurger);
  if (elMenu === undefined) throw new Error('Sin el menú burger.');
  losDatos(
    await api.ejecutar(rosaEnEstook, 'cambiar_menu', {
      menu_id: menuBurger,
      version: elMenu.version,
      precio_centimos: 1000,
    }),
  );
  const [primera, segunda] = elMenu.secciones;
  for (const [seccion, nombre] of [
    [primera, 'Hamburguesa'],
    [segunda, 'Tercio'],
  ] as const) {
    losDatos(
      await api.ejecutar(rosaEnEstook, 'poner_plato_en_el_menu', {
        menu_id: menuBurger,
        fecha: '2026-12-14',
        seccion_id: seccion?.id,
        plato_id: plato[nombre],
      }),
    );
  }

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

describe('lo que lee el TPV para enseñar el IVA', () => {
  it('la carta de la sala trae los tipos del local y lo que es cada plato', async () => {
    const carta = losDatos<{
      iva: {
        regimen: string;
        restauracion: number;
        porCategoria: Record<string, { enElLocal: number | null; paraLlevar: number | null }>;
      } | null;
      paginas: { platos: { id: string; paraHacienda: string }[] }[];
    }>(await api.consultar(await enLaCaja(), 'la_carta_de_la_sala', {}));
    expect(carta.iva?.regimen).toBe('iva');
    expect(carta.iva?.restauracion).toBe(0.1);
    expect(carta.iva?.porCategoria['bebida_alcoholica']).toEqual({
      enElLocal: 0.1,
      paraLlevar: 0.21,
    });
    expect(carta.iva?.porCategoria['alimento_basico']).toEqual({
      enElLocal: 0.1,
      paraLlevar: 0.04,
    });
    const platos = carta.paginas.flatMap((p) => p.platos);
    expect(platos.find((p) => p.id === plato['Caña'])?.paraHacienda).toBe('bebida_alcoholica');
    expect(platos.find((p) => p.id === plato['Taza del bar'])?.paraHacienda).toBe('otros');
  });
});

describe('en el local, todo al 10 %, como siempre', () => {
  it('la barra: cada línea al 10 %, sin letras y «Servicio de restauración»', async () => {
    const cuenta = await pedir('barra', [
      { plato: 'Hamburguesa' },
      { plato: 'Caña', cantidad: 2 },
      { plato: 'Coca-Cola Zero' },
      { plato: 'Barra de pan' },
    ]);
    const d = await cobrar(cuenta, { importe: 1250 + 500 + 280 + 120 });
    expect(d.descripcion).toBe('Servicio de restauración');
    expect(loDeCadaLinea(d)).toEqual([
      ['Barra de pan', 120, 0.1, null],
      ['Caña', 500, 0.1, null],
      ['Coca-Cola Zero', 280, 0.1, null],
      ['Hamburguesa', 1250, 0.1, null],
    ]);
    expect(d.desglose.map((g) => g.tipo)).toEqual([0.1]);
    cuadra(d);
  });

  it('«Otro artículo» va al 21 % también en la barra, y entonces el ticket lleva letras', async () => {
    const cuenta = await pedir('barra', [{ plato: 'Hamburguesa' }, { plato: 'Taza del bar' }]);
    const d = await cobrar(cuenta, { importe: 1250 + 900 });
    expect(loDeCadaLinea(d)).toEqual([
      ['Hamburguesa', 1250, 0.1, 'A'],
      ['Taza del bar', 900, 0.21, 'B'],
    ]);
    cuadra(d);
  });

  it('el menú en la barra sigue siendo una línea, al 10 %', async () => {
    const cuenta = await pedir('barra', [{ menu: menuBurger, lleva: ['Hamburguesa', 'Tercio'] }]);
    const d = await cobrar(cuenta, { importe: 1000 });
    expect(loDeCadaLinea(d)).toEqual([['Menú burger', 1000, 0.1, null]]);
    cuadra(d);
  });
});

describe('para llevar, cada línea al suyo', () => {
  let paraDevolver: Documento;

  it('la comida y el agua al 10 %, la caña y la Zero al 21 %, el pan al 4 %, con su letra', async () => {
    const cuenta = await pedir('para_llevar', [
      { plato: 'Hamburguesa' },
      { plato: 'Caña', cantidad: 2 },
      { plato: 'Coca-Cola Zero' },
      { plato: 'Barra de pan' },
      { plato: 'Agua' },
    ]);
    const d = await cobrar(cuenta, { importe: 1250 + 500 + 280 + 120 + 200 });
    expect(d.descripcion).toBe('Comida y bebida para llevar');
    expect(loDeCadaLinea(d)).toEqual([
      ['Agua', 200, 0.1, 'A'],
      ['Barra de pan', 120, 0.04, 'C'],
      ['Caña', 500, 0.21, 'B'],
      ['Coca-Cola Zero', 280, 0.21, 'B'],
      ['Hamburguesa', 1250, 0.1, 'A'],
    ]);
    // Una línea del desglose por tipo, con el impuesto sobre el total de cada uno.
    expect(Object.fromEntries(d.desglose.map((g) => [String(g.tipo), [g.base, g.cuota]]))).toEqual({
      '0.1': [1318, 132],
      '0.21': [645, 135],
      '0.04': [115, 5],
    });
    cuadra(d);
    paraDevolver = d;
  });

  it('una devolución vuelve cada plato al tipo con que se cobró', async () => {
    const lasCanas = paraDevolver.lineas.findIndex((l) => l.nombre === 'Caña');
    const { documentoId } = losDatos<{ documentoId: string }>(
      await api.ejecutar(await enLaCaja(), 'devolver_el_documento', {
        documento_id: paraDevolver.id,
        que: 'partes',
        partes: [{ linea: lasCanas, cantidad: 1 }],
        motivo: 'mal_hecho',
      }),
    );
    const [r] = await comoDuena<Documento>(
      `select id::text, tipo, descripcion, lineas, desglose, total
         from facturacion.documento where id = $1`,
      [documentoId],
    );
    expect(r?.lineas.map((l) => [l.nombre, l.importe, l.tipo])).toEqual([['Caña', -250, 0.21]]);
    expect(r?.desglose.map((g) => [g.tipo, g.total])).toEqual([[0.21, -250]]);
  });

  it('el menú burger se reparte por el precio de carta (art. 79.Dos), al céntimo', async () => {
    const cuenta = await pedir('para_llevar', [
      { menu: menuBurger, lleva: ['Hamburguesa', 'Tercio'] },
    ]);
    const d = await cobrar(cuenta, { importe: 1000 });
    // 10 € entre 12,50 € y 3 € de carta: 8,06 € y 1,94 €, que suman los 10 €.
    expect(loDeCadaLinea(d)).toEqual([
      ['Hamburguesa', 806, 0.1, 'A'],
      ['Tercio', 194, 0.21, 'B'],
    ]);
    expect(d.lineas.map((l) => l.menu)).toEqual([
      { nombre: 'Menú burger', cantidad: 1, grupo: 1 },
      { nombre: 'Menú burger', cantidad: 1, grupo: 1 },
    ]);
    cuadra(d);
  });

  it('una parte se reparte entre los tipos de la cuenta y cuadra al céntimo', async () => {
    const cuenta = await pedir('para_llevar', [{ plato: 'Hamburguesa' }, { plato: 'Caña' }]);
    const d = await cobrar(cuenta, { que: 'parte', parte: 1, de: 2, importe: 750 });
    // 7,50 € en proporción a 12,50 € al 10 % y 2,50 € al 21 %.
    expect(
      d.lineas.map((l) => [l.importe, l.tipo, l.letra]).sort((a, b) => Number(b[0]) - Number(a[0])),
    ).toEqual([
      [625, 0.1, 'A'],
      [125, 0.21, 'B'],
    ]);
    cuadra(d);
  });

  it('con descuento, cada línea con lo suyo descontado y a su tipo', async () => {
    losDatos(
      await api.ejecutar(await enLaCaja(), 'guardar_ajustes_de_la_caja', {
        caja_la_abren: 'encargados',
        recuento_al_abrir: false,
        contar_a_ciegas: true,
        fondo_de_siempre: 15000,
        con_bizum: true,
        con_cheque: true,
        con_descuentos: true,
      }),
    );
    const cuenta = await pedir('para_llevar', [{ plato: 'Hamburguesa' }, { plato: 'Tercio' }]);
    const d = await cobrar(cuenta, {
      importe: 1550,
      pagado: 1395,
      descuento: { tipo: 'porcentaje', valor: 10 },
    });
    expect(d.total).toBe(1395);
    expect(porNombre(d.lineas).map((l) => [l.nombre, l.tipo, l.letra, l.sinDescuento])).toEqual([
      ['Hamburguesa', 0.1, 'A', 1250],
      ['Tercio', 0.21, 'B', 300],
    ]);
    cuadra(d);
  });

  it('lo ya cobrado no cambia si el dueño cambia luego qué es el plato', async () => {
    const cuenta = await pedir('para_llevar', [{ plato: 'Agua' }, { plato: 'Hamburguesa' }]);
    const antes = await cobrar(cuenta, { importe: 1450 });
    losDatos(
      await api.ejecutar(rosaEnEstook, 'decir_que_es_el_plato', {
        plato_id: plato['Agua'],
        categoria_fiscal: 'bebida_refrescante_azucarada',
      }),
    );
    const [guardado] = await comoDuena<Documento>(
      `select id::text, tipo, descripcion, lineas, desglose, total
         from facturacion.documento where id = $1`,
      [antes.id],
    );
    expect(guardado?.lineas.find((l) => l.nombre === 'Agua')?.tipo).toBe(0.1);
    // Lo de después, sí, con lo nuevo.
    const otra = await pedir('para_llevar', [{ plato: 'Agua' }, { plato: 'Hamburguesa' }]);
    const despues = await cobrar(otra, { importe: 1450 });
    expect(despues.lineas.find((l) => l.nombre === 'Agua')?.tipo).toBe(0.21);
  });

  it('el cierre quita a lo cobrado el IVA de verdad, el de cada línea, y no un 10 % para todo', async () => {
    // Todo lo emitido ese día en Bar Centro: la barra al 10 % y lo de llevar con sus tipos, menos lo
    // devuelto: el cierre es lo cobrado menos lo devuelto (0156).
    // En la jornada del local (0212): pasada la medianoche, lo cobrado es todavía del día de antes.
    const [elDia] = await comoDuena<{
      fecha: string;
      jornada: string;
      base: string;
      total: string;
    }>(
      `select d.fecha_operacion::text as fecha,
              max(((d.preparado_en at time zone l.zona_horaria) - l.hora_de_corte::interval)::date)::text
                as jornada,
              sum(d.base)::text as base, sum(d.total)::text as total
         from facturacion.documento d join estook.local l on l.id = d.local_id
        where d.local_id = $1 and d.origen in ('cobro', 'devolucion')
          and d.tipo in ('F1', 'F2', 'R1', 'R5')
        group by d.fecha_operacion order by d.fecha_operacion desc limit 1`,
      [barCentro],
    );
    if (elDia === undefined) throw new Error('Sin documentos.');
    const [grupos] = await comoDuena<{ n: number }>(
      `select count(*)::int as n
         from facturacion.documento d cross join lateral jsonb_array_elements(d.desglose) g
        where d.local_id = $1 and d.origen in ('cobro', 'devolucion')
          and d.fecha_operacion = $2::date
          and d.tipo in ('F1', 'F2', 'R1', 'R5')`,
      [barCentro, elDia.fecha],
    );
    const conIva = Number(elDia.total);
    const sinIva = Number(elDia.base);
    // El cierre de ese día, con lo cobrado, como lo deja la caja al cerrar.
    const [cierre] = await comoDuena<{ id: string }>(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, tickets)
       values ($1, $2::date, $3, 1) returning id::text`,
      [barCentro, elDia.jornada, conIva],
    );
    const { cierres } = losDatos<{ cierres: { cierreId: string; sinIvaCentimos: number }[] }>(
      await api.consultar(rosaEnEstook, 'mis_cierres', {
        desde: elDia.jornada,
        hasta: elDia.jornada,
      }),
    );
    const sinElIvaDelCierre = cierres.find((c) => c.cierreId === cierre?.id)?.sinIvaCentimos;
    // Lo que suman las bases de lo emitido, con medio céntimo arriba o abajo por cada tipo de cada
    // documento (cada uno redondea lo suyo).
    const margen = grupos?.n ?? 0;
    expect(Math.abs((sinElIvaDelCierre ?? 0) - sinIva)).toBeLessThanOrEqual(margen);
    // Con un 10 % para todo, como antes de la 1 · 2, saldría otra cifra.
    expect(Math.abs(sinElIva(conIva, 0.1) - sinIva)).toBeGreaterThan(margen);
  });
});

describe('Canarias, Ceuta y Melilla: sin regla de entrega, el tipo del servicio', () => {
  async function enElTerritorio(territorio: string, regimen: string) {
    await comoDuena(`update estook.local set territorio = $2, regimen = $3 where id = $1`, [
      barCentro,
      territorio,
      regimen,
    ]);
  }

  it('con la caja abierta no se pasa a Ceuta, donde Estook todavía no hace tickets (0281)', async () => {
    await expect(enElTerritorio('ceuta', 'ipsi')).rejects.toThrow(/hay_una_caja_abierta/);
  });

  it.each([
    ['canarias', 'igic', 0.07],
    ['ceuta', 'ipsi', 0.04],
    ['melilla', 'ipsi', 0.04],
  ] as const)(
    'en %s, lo de llevar sale todo al %s del servicio, sin inventar',
    async (territorio, regimen, tipo) => {
      // En Ceuta y Melilla no se llega aquí con la caja abierta: se quita esa puerta para mirar el tipo.
      await comoDuena(`alter table estook.local disable trigger local_sin_cajas_abiertas`);
      await enElTerritorio(territorio, regimen);
      await comoDuena(`alter table estook.local enable trigger local_sin_cajas_abiertas`);
      const carta = losDatos<{
        iva: {
          regimen: string;
          restauracion: number;
          porCategoria: Record<string, { enElLocal: number | null; paraLlevar: number | null }>;
        } | null;
      }>(await api.consultar(await enLaCaja(), 'la_carta_de_la_sala', {}));
      expect(carta.iva?.regimen).toBe(regimen);
      expect(carta.iva?.restauracion).toBe(tipo);
      // Las entregas no tienen regla: nulas, nunca un cero inventado.
      expect(Object.values(carta.iva?.porCategoria ?? {}).map((t) => t.paraLlevar)).toEqual(
        Array(6).fill(null),
      );

      const cuenta = await pedir('para_llevar', [
        { plato: 'Hamburguesa' },
        { plato: 'Tercio' },
        { plato: 'Taza del bar' },
      ]);
      if (territorio !== 'canarias') {
        await expect(cobrar(cuenta, { importe: 1250 + 300 + 900 })).rejects.toThrow(
          /sin_tickets_ahi/,
        );
        return;
      }
      const d = await cobrar(cuenta, { importe: 1250 + 300 + 900 });
      expect(
        porNombre(d.lineas).map((l) => [l.nombre, l.regimen, l.tipo, l.letra ?? null]),
      ).toEqual([
        ['Hamburguesa', regimen, tipo, null],
        ['Taza del bar', regimen, tipo, null],
        ['Tercio', regimen, tipo, null],
      ]);
      cuadra(d);
    },
  );
});
