import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lasGuardadasCuadran } from './las-cifras-guardadas.ts';
import {
  dondeEsLaUna,
  dondeSonLas,
  levantarUnBar,
  MARCOS,
  type UnBar,
} from './un-bar-que-cobra.ts';

/**
 * **La misma cifra en todas partes, con la cuenta hecha a mano** (la auditoría a fondo, parte 3; 0212).
 *
 * Cada caso vende algo, lo devuelve o lo factura, y compara el Panel, Servicio, Por producto, los
 * empleados, los cobros, los tickets, la caja, el cierre y el almacén con la cuenta de papel y lápiz que
 * va escrita al lado. Las cifras de la carta, en `un-bar-que-cobra.ts`.
 */
let bar: UnBar;

type Formas = Record<'efectivo' | 'tarjeta' | 'bizum' | 'cheque', number>;

const EMPRESA = {
  clase: 'empresa',
  nombre: 'Ejemplo Norte',
  identificador: 'B84935048',
  domicilio: 'Pol. Ugaldeguren 4, Zamudio',
};

/** Lo cobrado hoy de cada forma, con lo devuelto ya quitado: lo último que leyó `lasCifras`. */
let formas: Formas;

/** Lo que dicen las pantallas de lo vendido hoy. Sin IVA, menos `cobrado`, que es con él. */
async function lasCifras() {
  // Y lo guardado de cada día (0225), que se ha tenido que enterar de lo que acaba de pasar.
  await lasGuardadasCuadran(bar.api, await bar.enEstook(), bar.local);
  const panel = await bar.leer<{
    ventas: { hoy: number };
    tickets: { medio: number };
    canales: { ventas: number }[];
    cobros: Formas;
  }>('como_va_hoy');
  const servicio = await bar.leer<{
    cifras: { ventas: { ahora: number } };
    platos: { margen: number | null }[];
  }>('lo_que_se_vende', { periodo: 'dia' });
  const resumen = await bar.leer<{ ahora: { vendido: number; genero: number } }>('el_resumen', {
    periodo: 'dia',
  });
  const horas = await bar.leer<{ dias: { ventas: number[] }[] }>('las_horas_fuertes', {
    periodo: 'dia',
  });
  const platos = await bar.leer<{ platos: { ventas: number; margen: number | null }[] }>(
    'los_platos',
    { periodo: 'dia' },
  );
  const empleados = await bar.leer<{ personas: { ventas: number }[] }>('el_personal', {
    periodo: 'dia',
  });
  const { totales: cobros } = await bar.leer<{ totales: Formas & { total: number } }>(
    'los_cobros',
    { dias: '1' },
  );
  const tickets = await bar.leer<{ cifras: { total: number; porForma: Formas } }>(
    'tickets_y_facturas',
  );
  const real = await bar.leer<{
    consumoRealCentimos: number;
    escandallos: { coste: number; ventas: number } | null;
  }>('el_food_cost_real');
  const suma = (x: readonly number[]) => x.reduce((s, n) => s + n, 0);
  // Lo de cada forma de pago (0213): el Panel, Cobros y Tickets, lo mismo, y juntas dan el total.
  const deCadaForma = ({ efectivo, tarjeta, bizum, cheque }: Formas) => ({
    efectivo,
    tarjeta,
    bizum,
    cheque,
  });
  formas = deCadaForma(panel.cobros);
  expect(deCadaForma(cobros)).toEqual(formas);
  expect(tickets.cifras.porForma).toEqual(formas);
  expect(suma(Object.values(formas))).toBe(tickets.cifras.total);
  return {
    panel: panel.ventas.hoy,
    canales: suma(panel.canales.map((c) => c.ventas)),
    ticketMedio: panel.tickets.medio,
    servicio: servicio.cifras.ventas.ahora,
    // Negocio (0242): el Resumen, las horas fuertes y los platos, lo mismo que todas.
    resumen: resumen.ahora.vendido,
    porHoras: suma(horas.dias.flatMap((d) => d.ventas)),
    platos: suma(platos.platos.map((p) => p.ventas)),
    coste: suma(platos.platos.map((p) => p.ventas - (p.margen ?? p.ventas))),
    generoDelResumen: resumen.ahora.genero,
    // «Lo que más deja»: lo vendido menos el género de aquel día (0213), como en Platos.
    margen: suma(servicio.platos.map((p) => p.margen ?? 0)),
    empleados: suma(empleados.personas.map((p) => p.ventas)),
    cobradoMenosDevuelto: cobros.total,
    tickets: tickets.cifras.total,
    gastado: real.consumoRealCentimos,
    costeDeEscandallos: real.escandallos?.coste ?? null,
  };
}

/** Todas las pantallas con la misma venta: sin IVA, con IVA, y lo que costó. */
const cuadran = (sinIva: number, conIva: number, coste: number, mesas = 1) => ({
  panel: sinIva,
  canales: sinIva,
  ticketMedio: Number((sinIva / mesas).toFixed(0)),
  servicio: sinIva,
  resumen: sinIva,
  porHoras: sinIva,
  platos: sinIva,
  coste,
  generoDelResumen: coste,
  margen: sinIva - coste,
  empleados: sinIva,
  cobradoMenosDevuelto: conIva,
  tickets: conIva,
  gastado: coste,
  costeDeEscandallos: coste,
});

async function cerrarLaCaja(): Promise<void> {
  const { deberiaHaber } = await bar.leerEnLaCaja<{ deberiaHaber: number }>('como_va_la_caja');
  const contado: Record<string, number> = {};
  let queda = deberiaHaber;
  for (const pieza of [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1]) {
    const cuantas = Math.floor(queda / pieza);
    if (cuantas > 0) contado[String(pieza)] = cuantas;
    queda -= cuantas * pieza;
  }
  await bar.hacerEnLaCaja('cerrar_caja', {
    turno_id: bar.turno,
    contado,
    datafono: null,
    para_manana: 0,
  });
}

/** El cierre de Negocio y los dos sitios de «Cierres de caja», del mismo día. */
async function losCierres() {
  await lasGuardadasCuadran(bar.api, await bar.enEstook(), bar.local);
  const m = await bar.leer<{
    cierres: { fecha: string; totalCentimos: number; sinIvaCentimos: number; foodCost: number }[];
  }>('mis_cierres', { dias: '7' });
  const cierre = m.cierres[0];
  const lista = await bar.leer<{ dias: { fecha: string; total: number }[] }>('cierres_de_caja');
  const detalle = await bar.leer<{ total: number }>('un_dia_de_caja', {
    fecha: cierre?.fecha ?? '',
  });
  return {
    negocio: cierre?.totalCentimos,
    sinIva: cierre?.sinIvaCentimos,
    foodCost: cierre?.foodCost,
    lista: lista.dias.find((d) => d.fecha === cierre?.fecha)?.total,
    detalle: detalle.total,
  };
}

const conUnBar = (zonaHoraria?: string) => {
  beforeAll(async () => {
    bar = await levantarUnBar(zonaHoraria === undefined ? {} : { zonaHoraria });
  }, 240_000);
  afterAll(async () => {
    await bar.base.cerrar();
  });
};

describe('una mesa con un descuento', () => {
  conUnBar();
  it('22,00 € con un 10 % son 19,80: todas dicen 18,00 sin IVA, no los 20,00 de la carta', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    await bar.cobrar(mesa, {
      importe: 2200,
      pagado: 1980,
      descuento: { tipo: 'porcentaje', valor: 10 },
    });
    // Dos hamburguesas: 2 × 2,00 € de coste.
    expect(await lasCifras()).toEqual(cuadran(1800, 1980, 400));
    expect(await bar.hay('Carne')).toBe(10_000 - 400);
  }, 120_000);

  it('y Fogón contesta «¿cuánto hemos vendido hoy?» con la cifra del Panel, dicha sin IVA', async () => {
    const lee = await bar.loQueLeeFogon('');
    expect(lee).toMatch(/"ventasDeHoySinIva":"18,00 €"/);
    expect(lee).toMatch(/"cobradoHoyConIva":{"tarjeta":"19,80 €"}/);
    // Marcos, el cocinero, no ve las ventas: a su Fogón no se le mandan.
    expect(await bar.loQueLeeFogon('', MARCOS)).not.toContain('Lo vendido hoy');
  }, 120_000);

  it('un pedido para llevar con descuento sale en el tablero con lo que se cobró', async () => {
    const pedido = await bar.pedir('para_llevar', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    await bar.hacerEnLaCaja('listo_para_llevar', { cuenta_id: pedido });
    await bar.cobrar(pedido, {
      importe: 2200,
      pagado: 1980,
      descuento: { tipo: 'porcentaje', valor: 10 },
    });
    const { salieron } = await bar.leerEnLaCaja<{
      salieron: { cuentaId: string; totalCentimos: number }[];
    }>('lo_de_llevar');
    expect(salieron.find((p) => p.cuentaId === pedido)?.totalCentimos).toBe(1980);
  }, 120_000);
});

describe('una devolución', () => {
  conUnBar();
  it('de dos menús, uno se cobró de más: vuelve al almacén con sus platos y resta en todas', async () => {
    const mesa = await bar.pedir('mesa', [
      { menu: bar.menu, lleva: ['Hamburguesa', 'Caña'], cantidad: 2 },
    ]);
    const { documentoId } = await bar.cobrar(mesa, { importe: 3300 });
    expect(await lasCifras()).toEqual(cuadran(3000, 3300, 500));
    await bar.devolver(documentoId, 'Menú del día', 1, 'de_mas');
    expect(await lasCifras()).toEqual(cuadran(1500, 1650, 250));
    // 33,00 con tarjeta y 16,50 devueltos: en «Tarjeta» quedan 16,50, no 33,00.
    expect(formas).toEqual({ efectivo: 0, tarjeta: 1650, bizum: 0, cheque: 0 });
    expect([await bar.hay('Carne'), await bar.hay('Cerveza')]).toEqual([9_800, 199]);
  }, 120_000);

  it('y hecha con la caja ya cerrada, el cierre del día también la resta', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(mesa, { importe: 2200 });
    await cerrarLaCaja();
    // 16,50 del menú y 22,00 de la mesa: 38,50, que son 35,00 sin IVA y 2,50 + 4,00 de género.
    expect(await losCierres()).toEqual({
      negocio: 3850,
      sinIva: 3500,
      foodCost: 18.6,
      lista: 3850,
      detalle: 3850,
    });
    const lineas = await bar.lineasDe(documentoId);
    await bar.hacer('devolver_el_documento', {
      documento_id: documentoId,
      que: 'partes',
      partes: [{ linea: lineas.findIndex((l) => l.nombre === 'Hamburguesa'), cantidad: 1 }],
      motivo: 'de_mas',
    });
    // 38,50 − 11,00 = 27,50: 25,00 sin IVA, y 4,50 de género.
    expect(await losCierres()).toEqual({
      negocio: 2750,
      sinIva: 2500,
      foodCost: 18,
      lista: 2750,
      detalle: 2750,
    });
    // Y Fogón lee lo mismo que Negocio: el food cost de ese cierre.
    expect(await bar.loQueLeeFogon('negocio')).toMatch(
      /"nombre":"Food cost"[^}]*"valorEnTexto":"18 %"/,
    );
  }, 120_000);
});

describe('lo devuelto resta de donde se cobró, y a la hora en que se vendió', () => {
  // A mediodía: pide dos horas antes, y de madrugada eso caía en la jornada de ayer.
  conUnBar(dondeSonLas(14));
  /** Lo de cada forma en el cierre de Negocio y en el día de «Cierres de caja». */
  async function lasFormasDelCierre() {
    await bar.enEstook();
    const m = await bar.leer<{
      cierres: {
        fecha: string;
        totalCentimos: number;
        efectivoCentimos: number;
        tarjetaCentimos: number;
        otrosCentimos: number;
      }[];
    }>('mis_cierres', { dias: '7' });
    const c = m.cierres[0];
    const dia = await bar.leer<Formas & { total: number }>('un_dia_de_caja', {
      fecha: c?.fecha ?? '',
    });
    return {
      negocio: [c?.totalCentimos, c?.efectivoCentimos, c?.tarjetaCentimos, c?.otrosCentimos],
      caja: [dia.total, dia.efectivo, dia.tarjeta, dia.bizum + dia.cheque],
    };
  }

  it('22,00 € con 10,00 en efectivo y 12,00 con tarjeta: de 11,00 devueltos, 10,00 del cajón y 1,00 de tarjeta', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(mesa, {
      importe: 2200,
      pagos: [
        { forma: 'efectivo', importe: 1000, entregado: 1000 },
        { forma: 'tarjeta', importe: 1200 },
      ],
    });
    // Se pidió hace dos horas: lo devuelto ahora tiene que quitarse de aquella hora.
    await bar.comoDuena(
      `update estook.linea_de_cuenta set pedida_en = pedida_en - interval '2 hours' where cuenta_id = $1`,
      [mesa],
    );
    const porHoras = async () =>
      (
        await bar.leer<{ dias: { ventas: number[] }[] }>('las_horas_fuertes', { periodo: 'dia' })
      ).dias
        .flatMap((d) => d.ventas)
        .filter((h) => h > 0);
    await bar.enEstook();
    expect(await porHoras()).toEqual([2000]);
    await bar.devolver(documentoId, 'Hamburguesa', 1, 'mal_hecho');
    // Se devolvió por mal hecha: la carne se gastó, y siguen siendo 4,00 € de género.
    expect(await lasCifras()).toEqual(cuadran(1000, 1100, 400));
    expect(formas).toEqual({ efectivo: 0, tarjeta: 1100, bizum: 0, cheque: 0 });
    expect(await porHoras()).toEqual([1000]);
  }, 120_000);

  it('devolver desde Estook una factura hecha a mano no quita nada de lo que vendió la sala', async () => {
    await bar.enEstook();
    const catering = await bar.hacer<{ documentoId: string }>('hacer_factura_a_mano', {
      cliente: EMPRESA,
      lineas: [{ nombre: 'Catering', cantidad: 1, importe: 50_000, tipo: 0.1 }],
      cobrada: true,
    });
    await bar.hacer('devolver_el_documento', {
      documento_id: catering.documentoId,
      que: 'todo',
      motivo: 'mal_hecho',
    });
    const panel = await bar.leer<{ ventas: { hoy: number }; cobros: Formas }>('como_va_hoy');
    expect(panel.ventas.hoy).toBe(1000);
    expect(panel.cobros).toEqual({ efectivo: 0, tarjeta: 1100, bizum: 0, cheque: 0 });
  }, 120_000);

  it('y el cierre del día dice lo mismo, forma por forma', async () => {
    const mesa = await bar.pedir('barra', [{ plato: 'Caña', cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(mesa, { importe: 440, forma: 'bizum' });
    await bar.devolver(documentoId, 'Caña', 1, 'de_mas');
    await cerrarLaCaja();
    // Tarjeta 11,00 y Bizum 2,20: 13,20.
    expect(await lasFormasDelCierre()).toEqual({
      negocio: [1320, 0, 1100, 220],
      caja: [1320, 0, 1100, 220],
    });
  }, 120_000);

  it('lo que se devuelve al proveedor o se lleva otro local no es gasto del día', async () => {
    const elFoodCost = async () => {
      const m = await bar.leer<{ cierres: { foodCost: number; consumoCentimos: number }[] }>(
        'mis_cierres',
        { dias: '7' },
      );
      const i = await bar.leer<{ total: number }>('un_indicador', {
        indicador: 'food-cost',
        dias: '7',
      });
      return [m.cierres[0]?.consumoCentimos, m.cierres[0]?.foodCost, i.total];
    };
    await bar.enEstook();
    // Dos hamburguesas y una caña: 4,00 + 0,50 = 4,50 € de 12,00 sin IVA, el 37,5 %.
    const antes = await elFoodCost();
    expect(antes).toEqual([450, 37.5, 37.5]);
    const { proveedorId } = await bar.hacer<{ proveedorId: string }>('crear_proveedor', {
      nombre: 'Cárnicas de Ejemplo',
    });
    await bar.hacer('devolver_al_proveedor', {
      proveedor_id: proveedorId,
      motivo: 'Vino mal',
      lineas: [{ producto_id: bar.producto['Carne'], formatos: 2, importe_centimos: 2000 }],
    });
    await bar.hacer('apuntar_salida', {
      producto_id: bar.producto['Vino'],
      cuanto: 3,
      por_que: 'traspaso',
    });
    expect(await elFoodCost()).toEqual(antes);
  }, 120_000);
});

describe('una mesa que pide antes de que el local cambie de día y paga después', () => {
  // Son las cuatro y este bar cambia de día a las tres: lo de hace dos horas es de la jornada de ayer.
  conUnBar(dondeSonLas(4));
  const porHoras = async (periodo: string) =>
    (await bar.leer<{ dias: { ventas: number[] }[] }>('las_horas_fuertes', { periodo })).dias
      .flatMap((d) => d.ventas)
      .filter((h) => h !== 0);

  it('lo devuelto resta en la jornada en que se cobró, que es donde sumó', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const { documentoId } = await bar.cobrar(mesa, { importe: 2200, forma: 'efectivo' });
    await bar.comoDuena(
      `update estook.linea_de_cuenta set pedida_en = pedida_en - interval '2 hours' where cuenta_id = $1`,
      [mesa],
    );
    await bar.enEstook();
    expect(await porHoras('dia')).toEqual([2000]);
    await bar.devolver(documentoId, 'Hamburguesa', 1, 'de_mas');
    expect(await lasCifras()).toEqual(cuadran(1000, 1100, 200));
    expect(await porHoras('dia')).toEqual([1000]);
    expect(await porHoras('anio')).toEqual([1000]);
  }, 120_000);
});

describe('cuatro cañas en dos tickets', () => {
  conUnBar();
  it('pagada una, se ha vendido una; devuelta una del segundo, vuelve una', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Caña', cantidad: 4 }]);
    const [linea] = await bar.comoDuena<{ id: string }>(
      'select id::text as id from estook.linea_de_cuenta where cuenta_id = $1',
      [mesa],
    );
    await bar.cobrar(mesa, {
      que: 'platos',
      importe: 220,
      lineas: [linea?.id],
      cantidades: { [linea?.id ?? '']: 1 },
    });
    const conUna = await lasCifras();
    expect([conUna.panel, conUna.servicio, conUna.porHoras, conUna.empleados]).toEqual([
      200, 200, 200, 200,
    ]);
    const segundo = await bar.cobrar(mesa, { importe: 660 });
    expect(await lasCifras()).toEqual(cuadran(800, 880, 200));
    await bar.devolver(segundo.documentoId, 'Caña', 1, 'de_mas');
    expect(await lasCifras()).toEqual(cuadran(600, 660, 150));
    expect(await bar.hay('Cerveza')).toBe(197);
  }, 120_000);
});

describe('una factura con los datos de la empresa', () => {
  conUnBar();
  it('devolver sobre la factura resta y vuelve al almacén como sobre el ticket', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const ticket = await bar.cobrar(mesa, { importe: 2200, forma: 'efectivo' });
    const factura = await bar.hacerEnLaCaja<{ documentoId: string }>('hacer_factura_de_tickets', {
      ticket_ids: [ticket.documentoId],
      cliente: EMPRESA,
    });
    await bar.devolver(factura.documentoId, 'Hamburguesa', 1, 'de_mas');
    expect(await lasCifras()).toEqual(cuadran(1000, 1100, 200));
    expect(await bar.hay('Carne')).toBe(9_800);
    const caja = await bar.leerEnLaCaja<{ deberiaHaber: number }>('como_va_la_caja');
    // 150 de fondo + 22 cobrados − 11 devueltos.
    expect(caja.deberiaHaber).toBe(15_000 + 2_200 - 1_100);
  }, 120_000);
});

describe('un ticket que Hacienda rechaza y se hace otra vez', () => {
  conUnBar();
  it('la venta cuenta una vez, no cero; y lo que se devuelve del nuevo sale del cajón', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const ticket = await bar.cobrar(mesa, { importe: 2200, forma: 'efectivo' });
    await bar.haciendaDiceQueNo(ticket.documentoId);
    await bar.enEstook();
    const nuevo = await bar.hacer<{ documentoId: string }>('corregir_lo_rechazado', {
      documento_id: ticket.documentoId,
    });
    expect(await lasCifras()).toEqual(cuadran(2000, 2200, 400));
    await bar.devolver(nuevo.documentoId, 'Hamburguesa', 1, 'de_mas');
    expect(await lasCifras()).toEqual(cuadran(1000, 1100, 200));
    expect(await bar.hay('Carne')).toBe(9_800);
    const caja = await bar.leerEnLaCaja<{ deberiaHaber: number }>('como_va_la_caja');
    expect(caja.deberiaHaber).toBe(15_000 + 2_200 - 1_100);
  }, 120_000);
});

describe('partes iguales, extras y precios que cambian', () => {
  conUnBar();
  const HOY = { ventas: 3600, cobrado: 3960, coste: 1150 };

  it('23,10 € entre tres, una mezclando tarjeta y efectivo: tres veces 7,70', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }, { plato: 'Botella' }]);
    await bar.cobrar(mesa, { que: 'parte', parte: 1, de: 3, importe: 770 });
    await bar.cobrar(mesa, {
      que: 'parte',
      parte: 2,
      de: 3,
      importe: 770,
      pagos: [
        { forma: 'tarjeta', importe: 500 },
        { forma: 'efectivo', importe: 270, entregado: 500 },
      ],
    });
    await bar.cobrar(mesa, { que: 'parte', parte: 3, de: 3, importe: 770, forma: 'efectivo' });
    // 11,00/1,10 + 12,10/1,10 (en la mesa, la botella también va al 10 %) = 21,00. Género, 2 + 5.
    expect(await lasCifras()).toEqual(cuadran(2100, 2310, 700));
    const cobros = await bar.leer<{ totales: { efectivo: number; tarjeta: number } }>(
      'los_cobros',
      {
        dias: '1',
      },
    );
    expect([cobros.totales.efectivo, cobros.totales.tarjeta]).toEqual([1040, 1270]);
  }, 120_000);

  it('el extra se cobra y baja del almacén con su plato', async () => {
    const { grupoId } = await bar.hacerEnLaCaja<{ grupoId: string }>('guardar_grupo_de_opciones', {
      nombre: 'Extras',
      minimo: 0,
      maximo: 1,
      plato_id: bar.plato['Hamburguesa'],
      opciones: [
        {
          nombre: 'Doble de carne',
          precio_centimos: 330,
          anade: { producto_id: bar.producto['Carne'], cantidad: 200, unidad: 'g' },
        },
      ],
    });
    const [opcion] = await bar.comoDuena<{ id: string }>(
      'select id::text as id from estook.opcion_de_grupo where grupo_id = $1',
      [grupoId],
    );
    const barra = await bar.pedir('barra', [{ plato: 'Caña' }]);
    await bar.hacerEnLaCaja('mandar_a_cocina', {
      cuenta_id: barra,
      platos: [
        {
          id: crypto.randomUUID(),
          plato_id: bar.plato['Hamburguesa'],
          opciones: [opcion?.id],
        },
      ],
    });
    await bar.cobrar(barra, { importe: 1100 + 330 + 220 });
    // 16,50 más: 15,00 sin IVA. De género, 400 g de carne y una caña: 4,50.
    expect(await lasCifras()).toEqual(cuadran(HOY.ventas, HOY.cobrado, HOY.coste, 2));
    expect(await bar.hay('Carne')).toBe(10_000 - 200 - 400);
  }, 120_000);

  it('cambiar el precio, el escandallo o lo que cuesta la carne no toca lo ya vendido', async () => {
    await bar.hacerEnLaCaja('cambiar_precio_desde_el_tpv', {
      plato_id: bar.plato['Hamburguesa'],
      precio_centimos: 2200,
    });
    await bar.enEstook();
    await bar.hacer('guardar_ficha', {
      plato_id: bar.plato['Hamburguesa'],
      version: 1,
      lineas: [{ producto_id: bar.producto['Carne'], cantidad: 400, unidad: 'g' }],
      pasos: [],
    });
    await bar.hacer('poner_precio', {
      producto_id: bar.producto['Carne'],
      precio_centimos: 2000,
    });
    expect(await lasCifras()).toEqual(cuadran(HOY.ventas, HOY.cobrado, HOY.coste, 2));

    // Y la siguiente, con lo nuevo: 22,00 € y 400 g de la carne que ya estaba, a 10 €/kg.
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);
    await bar.cobrar(mesa, { importe: 2200 });
    // 56,00 € entre tres mesas son 18,666…: 18,67, y no 18,66.
    expect(await lasCifras()).toEqual(cuadran(5600, 6160, 1550, 3));
  }, 120_000);

  it('lo que cobra alguien empieza en la jornada del local, y no en el día del servidor', async () => {
    // Una zona en la que la jornada del local y la fecha del servidor son siempre dos días distintos.
    await bar.comoDuena('update estook.local set zona_horaria = $2 where id = $1', [
      bar.local,
      bar.ahora().getUTCHours() < 15 ? 'Etc/GMT+12' : 'Etc/GMT-14',
    ]);
    const [marcos] = await bar.comoDuena<{ id: string; jornada: string }>(
      `select p.id::text as id,
              ((now() at time zone l.zona_horaria) - l.hora_de_corte::interval)::date::text as jornada
         from estook.persona p, estook.local l
        where p.correo = 'marcos@ejemplo.estook.com' and l.id = $1`,
      [bar.local],
    );
    await bar.enEstook();
    await bar.hacer('poner_retribucion', {
      persona_id: marcos?.id,
      local_id: bar.local,
      forma: 'por_hora',
      importe_centimos: 1200,
    });
    expect(
      await bar.comoDuena(
        'select desde::text as desde from estook.retribucion where persona_id = $1 and hasta is null',
        [marcos?.id],
      ),
    ).toContainEqual({ desde: marcos?.jornada });
  }, 120_000);
});

describe('en la mesa y para llevar, con dos tipos de IVA, a la una de la madrugada', () => {
  // Lo de esa hora es todavía de la jornada de antes, y su IVA con ello.
  conUnBar(dondeEsLaUna());
  it('la botella para llevar va al 21 % y la hamburguesa al 10 %: 57,20 € son 50,00 sin IVA', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    await bar.cobrar(mesa, { importe: 2200, forma: 'efectivo' });
    const llevar = await bar.pedir('para_llevar', [
      { plato: 'Botella', cantidad: 2 },
      { plato: 'Hamburguesa' },
    ]);
    await bar.cobrar(llevar, { importe: 3520 });
    // 22,00/1,10 + 24,20/1,21 + 11,00/1,10 = 20 + 20 + 10. De género, 3 × 2 + 2 × 5.
    expect(await lasCifras()).toEqual(cuadran(5000, 5720, 1600, 2));
    expect([await bar.hay('Carne'), await bar.hay('Vino')]).toEqual([9_400, 48]);
    // El food cost, con la jornada de la venta: si no, la madrugada del día 1 miraba el mes nuevo, vacío.
    const [venta] = await bar.comoDuena<{ jornada: string }>(
      'select distinct jornada::text as jornada from estook.linea_bajada where local_id = $1',
      [bar.local],
    );
    expect((await bar.leer<{ hoy: string }>('el_food_cost_real')).hoy).toBe(venta?.jornada);
  }, 120_000);
});

describe('lo que se repite, lo que se cambia y lo que se anula', () => {
  conUnBar();

  it('un cobro repetido dice el cambio y la propina de entonces: 30 − 22 − 3 = 5 €, las dos veces', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const pedido = {
      cobro_id: crypto.randomUUID(),
      importe: 2200,
      pagos: [{ forma: 'efectivo', importe: 2200, entregado: 3000 }],
      propina: 300,
    };
    const primero = await bar.cobrar(mesa, pedido);
    const repetido = await bar.cobrar(mesa, pedido);
    expect(primero).toMatchObject({ cambio: 500, propina: 300, yaEstaba: false });
    expect(repetido).toMatchObject({ cambio: 500, propina: 300, yaEstaba: true });
    expect(repetido.documentoId).toBe(primero.documentoId);
    expect(await lasCifras()).toEqual(cuadran(2000, 2200, 400));
  }, 120_000);

  it('una devolución que Hacienda rechaza deja de restar, y hecha otra vez resta una sola', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa', cantidad: 2 }]);
    const [cliente] = await bar.comoDuena<{ id: string }>(
      `with c as (
         insert into estook.cliente_del_local (organizacion_id, local_id, cifras, nombre, telefono)
         select organizacion_id, id, '600000000', 'Cliente de ejemplo', '600000000'
           from estook.local where id = $1 returning id, organizacion_id
       ), r as (
         insert into estook.reserva (id, organizacion_id, local_id, cliente_id, dia, hora, empieza, acaba,
                                     nombre, telefono, comensales)
         select gen_random_uuid(), organizacion_id, $1, id, current_date, '14:00', now(), now() + interval '1 hour',
                'Cliente de ejemplo', '600000000', 2 from c returning id
       ), m as (
         update estook.cuenta set reserva_id = (select id from r) where id = $2
       ) select id::text as id from c`,
      [bar.local, mesa],
    );
    const loQueGasta = async () =>
      (
        await bar.leer<{ gastoMedioPorPersona: number }>('la_ficha_del_cliente', {
          cliente_id: cliente?.id ?? '',
        })
      ).gastoMedioPorPersona;
    const ticket = await bar.cobrar(mesa, { importe: 2200 });
    // La mesa pagada se queda hasta que se levanta (0140): entonces cuenta como visita.
    await bar.hacerEnLaCaja('liberar_mesa', { cuenta_id: mesa, con_lo_pendiente: 'sigue' });
    const devolucion = await bar.devolver(ticket.documentoId, 'Hamburguesa', 1, 'mal_hecho');
    await bar.enEstook();
    expect(await loQueGasta()).toBe(550);
    await bar.haciendaDiceQueNo(devolucion);
    await bar.enEstook();
    expect(await loQueGasta()).toBe(1100);
    const { totales } = await bar.leer<{ totales: { total: number; devuelto: number } }>(
      'los_cobros',
      { dias: '1' },
    );
    expect(totales).toMatchObject({ total: 4400, devuelto: 0 });
    await bar.hacer('corregir_lo_rechazado', { documento_id: devolucion });
    expect(await loQueGasta()).toBe(550);
    expect(await lasCifras()).toEqual(cuadran(3000, 3300, 800, 2));
  }, 120_000);

  it('se cambia la forma de pago de un ticket rechazado y hecho otra vez', async () => {
    const mesa = await bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);
    const ticket = await bar.cobrar(mesa, { importe: 1100, forma: 'efectivo' });
    await bar.haciendaDiceQueNo(ticket.documentoId);
    await bar.enEstook();
    const nuevo = await bar.hacer<{ documentoId: string }>('corregir_lo_rechazado', {
      documento_id: ticket.documentoId,
    });
    expect(
      await bar.hacerEnLaCaja('cambiar_la_forma_de_pago', {
        cambio_id: crypto.randomUUID(),
        documento_id: nuevo.documentoId,
        a: 'tarjeta',
        motivo: 'se_marco_mal',
      }),
    ).toMatchObject({ de: 'efectivo', a: 'tarjeta', importe: 1100 });
  }, 120_000);
});
