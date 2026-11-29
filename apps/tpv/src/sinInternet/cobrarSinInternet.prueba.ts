import { describe, expect, it } from 'vitest';
import type { ElPlano, LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import type { CosaPorSubir } from './laCola.ts';
import {
  armarElCobro,
  cobradaSinInternet,
  dondeSeCobraSinInternet,
  elPlanoConLoDejado,
  elPlanoSinLoCobrado,
  laMesaConLoGuardado,
  lasLineasDelCobro,
} from './cobrarSinInternet.ts';
import {
  comoVaConLoGuardado,
  laCajaCerradaSinInternet,
  laCajaConLoGuardado,
  losCobrosDeLaCola,
} from './laCajaSinInternet.ts';
import type { LaCajaDelAparato } from '../caja/tipos.ts';

/** M20C · 2 · Cobrar sin internet, en la pantalla (decisión 0157). */
const CUENTA = '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

function plato(id: string, nombre: string, precio: number, extra: Partial<PlatoDeLaCuenta> = {}) {
  return {
    id,
    platoId: null,
    menuId: null,
    parteDe: null,
    nombre,
    cantidad: 1,
    precioCentimos: precio,
    destino: 'cocina' as const,
    pase: 1,
    nota: null,
    estado: 'salio' as const,
    salioEn: null,
    motivoDeQuitar: null,
    vuelve: null,
    ...extra,
  };
}

const MESA: LaMesa = {
  cuentaId: CUENTA,
  titulo: 'Mesa 9',
  tipo: 'mesa',
  mesaId: 'm9',
  personas: 2,
  camarero: 'Saioa',
  porPases: true,
  notaParaCocina: null,
  conPrisa: false,
  cocinaLlamaEn: null,
  abierta: true,
  minutos: 30,
  totalCentimos: 4750,
  platos: [
    plato('a', 'Croquetas', 900, { cantidad: 2 }),
    plato('b', 'Lubina a la brasa', 2400),
    plato('c', 'Caña', 275, { cantidad: 2, destino: 'barra' }),
  ],
  pases: [],
  loSiguiente: { que: 'cobrar' },
};

const QUIEN = { id: '9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a', nombre: 'Saioa' };

function cobroEnLaCola(
  armado: ReturnType<typeof armarElCobro>,
  id: string,
  hechoEn = Date.now(),
): CosaPorSubir {
  return {
    id,
    nombre: 'cobrar',
    entrada: armado.entrada,
    hechoEn,
    quien: QUIEN,
    con: { turno: 't' },
    que: armado.que,
    cuentaId: CUENTA,
    cobro: armado.cobro,
  };
}

function armar(lo: Parameters<typeof lasLineasDelCobro>[1], importe: number, mesa = MESA) {
  return armarElCobro({
    cobroId: '6b1d2c3e-4f50-4a61-8b72-9c83d4e5f601',
    justificante: 'J-4F7A2C91B0',
    mesa,
    lo,
    importe,
    pagos: [{ forma: 'efectivo', importe, entregado: 5000 }],
    propina: 0,
    propinaAlBote: true,
    turnoId: null,
    pendienteId: null,
    entregado: null,
    ahora: new Date(2026, 10, 29, 21, 14),
    aparato: 'Caja 1',
    quien: QUIEN,
    enEuros: (c) => `${String(c / 100)} €`,
  });
}

describe('dónde se cobra sin internet', () => {
  it('la caja para Windows cobra; el comandero, a través de ella; la web, no', () => {
    const como = { enElPrograma: false, conCajon: false, hayCaja: true, llega: true };
    expect(dondeSeCobraSinInternet({ ...como, enElPrograma: true, conCajon: true })).toBe(
      'en_la_caja',
    );
    expect(dondeSeCobraSinInternet(como)).toBe('por_la_caja');
    expect(dondeSeCobraSinInternet({ ...como, llega: false })).toBe('no_llega');
    expect(dondeSeCobraSinInternet({ ...como, conCajon: true })).toBe('web');
    expect(dondeSeCobraSinInternet({ ...como, hayCaja: false })).toBe('sin_caja');
  });
});

describe('el cobro, con las mismas reglas que Estook', () => {
  it('la cuenta entera: sus platos, y la mesa queda libre', () => {
    const a = armar({ que: 'toda' }, 4750);
    expect(a.lo.lineas).toEqual([
      { cantidad: 2, nombre: 'Croquetas', importeCentimos: 1800 },
      { cantidad: 1, nombre: 'Lubina a la brasa', importeCentimos: 2400 },
      { cantidad: 2, nombre: 'Caña', importeCentimos: 550 },
    ]);
    expect(a.lo.cuando).toBe('29/11/2026 21:14');
    expect(a.cobro.liberada).toBe(true);
    expect(a.entrada).toMatchObject({
      cobro_id: '6b1d2c3e-4f50-4a61-8b72-9c83d4e5f601',
      cuenta_id: CUENTA,
      que: 'toda',
      importe: 4750,
      justificante: 'J-4F7A2C91B0',
    });
    expect(a.que).toBe('Mesa 9 · 47.5 € · J-4F7A2C91B0');
  });

  it('por platos, con los de su menú; una parte; y el resto tras cobrar a partes', () => {
    const conMenu: LaMesa = {
      ...MESA,
      totalCentimos: 4750 + 1500,
      platos: [
        ...MESA.platos,
        plato('m', 'Menú del día', 1500, { menuId: 'menu' }),
        plato('m1', 'Ensalada', 0, { parteDe: 'm' }),
        plato('m2', 'Postre con suplemento', 0, { parteDe: 'm' }),
      ],
    };
    expect(lasLineasDelCobro(conMenu, { que: 'platos', lineas: ['m'] }, 1500)).toEqual([
      { cantidad: 1, nombre: 'Menú del día', importeCentimos: 1500 },
    ]);
    expect(lasLineasDelCobro(MESA, { que: 'parte', parte: 1, de: 2 }, 2375)).toEqual([
      {
        cantidad: 1,
        nombre: 'Servicio de restauración · Mesa 9 · parte 1 de 2',
        importeCentimos: 2375,
      },
    ]);
    const tras = {
      ...MESA,
      cobrado: { importe: 4750, lineas: [], partes: { de: 2, pagadas: [1, 2] } },
    };
    expect(lasLineasDelCobro(tras, { que: 'toda' }, 300)).toEqual([
      { cantidad: 1, nombre: 'Servicio de restauración · Mesa 9 · el resto', importeCentimos: 300 },
    ]);
  });

  it('la mesa con lo pedido y lo cobrado sin internet: se cobra lo que queda de verdad', () => {
    const pedido: CosaPorSubir = {
      id: 'p1',
      nombre: 'pedir',
      entrada: {},
      hechoEn: 1,
      quien: QUIEN,
      con: { turno: 't' },
      que: 'Mesa 9 · 1 pedido',
      cuentaId: CUENTA,
      platos: [{ id: 'd', parteDe: null, nombre: 'Café', cantidad: 1, precioCentimos: 150 }],
    };
    const conElCafe = laMesaConLoGuardado(MESA, [pedido]);
    expect(conElCafe.totalCentimos).toBe(4900);
    expect(conElCafe.platos.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd']);
    const porPlatos = armar({ que: 'platos', lineas: ['a'] }, 1800, conElCafe);
    expect(porPlatos.cobro.liberada).toBe(false);
    const despues = laMesaConLoGuardado(MESA, [pedido, cobroEnLaCola(porPlatos, 'c1')]);
    expect(despues.cobrado).toEqual({ importe: 1800, lineas: ['a'], partes: null });
    expect(lasLineasDelCobro(despues, { que: 'toda' }, 3100).map((l) => l.nombre)).toEqual([
      'Lubina a la brasa',
      'Caña',
      'Café',
    ]);
    expect(cobradaSinInternet(CUENTA, [cobroEnLaCola(porPlatos, 'c1')])).toBe(false);
  });

  it('cobrada del todo sin internet, la mesa queda libre en el plano', () => {
    const plano: ElPlano = {
      zonas: [
        {
          id: 'z',
          nombre: 'Salón',
          orden: 1,
          cosas: [],
          mesas: [
            {
              id: 'm9',
              nombre: '9',
              x: 0,
              y: 0,
              ancho: 1,
              alto: 1,
              forma: 'cuadrada',
              giro: 0,
              plazas: 4,
              estado: 'para_cobrar',
              cuenta: { cuentaId: CUENTA } as never,
            } as never,
          ],
        },
      ],
      puedeDibujar: false,
      sinMesa: [],
      tocaMarchar: [],
      camareros: [],
    };
    const libre = elPlanoSinLoCobrado(plano, [cobroEnLaCola(armar({ que: 'toda' }, 4750), 'c1')]);
    expect(libre.zonas[0]?.mesas[0]).toMatchObject({ estado: 'libre', cuenta: null });
    expect(elPlanoSinLoCobrado(plano, [])).toBe(plano);
  });

  it('el efectivo que dejó un comandero sale en la caja para cobrarlo, aunque no conozca la mesa', () => {
    const plano: ElPlano = {
      zonas: [],
      puedeDibujar: false,
      sinMesa: [],
      tocaMarchar: [],
      camareros: [],
    };
    const conElDejado = elPlanoConLoDejado(plano, [
      {
        terminalId: 'movil',
        cobradoCon: null,
        lo: {
          id: 'p',
          cuentaId: CUENTA,
          titulo: 'Mesa 3',
          camarero: 'Mikel',
          lineas: [{ cantidad: 1, nombre: 'Chuletón', importeCentimos: 3770 }],
          totalCentimos: 3770,
          enEfectivo: 3770,
          yaPagado: [],
          que: 'toda',
          lineasIds: [],
          parte: null,
          de: null,
          liberada: true,
          cuando: '29/11/2026 21:20',
          dejadoEn: '2026-11-29T20:20:00.000Z',
          aparato: 'Móvil de Mikel',
          quien: { id: QUIEN.id, nombre: 'Mikel' },
        },
      },
    ]);
    expect(conElDejado.sinMesa[0]?.pendientes?.[0]).toMatchObject({
      id: 'p',
      enEfectivo: 3770,
      por: 'Mikel',
    });
  });
});

describe('la caja sin internet', () => {
  const CAJA: LaCajaDelAparato = {
    cajon: { id: 'cj', nombre: 'Caja 1' },
    abierta: null,
    loDeLaUltimaVez: 15000,
    ajustes: {
      cajaLaAbren: 'encargados',
      recuentoAlAbrir: false,
      contarACiegas: true,
      fondoDeSiempre: null,
      conBizum: true,
      conCheque: false,
    },
    formas: ['efectivo', 'tarjeta', 'bizum'],
    puedoLlevarla: true,
    puedoAbrirElCajon: true,
    mesasAbiertas: 0,
  };

  it('abierta sin internet con lo que se quedó anoche; cerrada, deja lo de mañana', () => {
    const abrir: CosaPorSubir = {
      id: 'a',
      nombre: 'abrir_caja',
      entrada: { turno_id: 'turno' },
      hechoEn: Date.UTC(2026, 10, 29, 9),
      quien: QUIEN,
      con: { turno: 't' },
      que: 'Caja 1 · abrir',
    };
    const abierta = laCajaConLoGuardado(CAJA, [abrir]);
    expect(abierta.abierta).toMatchObject({ turnoId: 'turno', fondo: 15000, abiertaPor: 'Saioa' });
    const cerrar: CosaPorSubir = {
      ...abrir,
      id: 'c',
      nombre: 'cerrar_caja',
      entrada: { turno_id: 'turno', para_manana: 20000 },
    };
    expect(laCajaConLoGuardado(CAJA, [abrir, cerrar])).toMatchObject({
      abierta: null,
      loDeLaUltimaVez: 20000,
    });
  });

  it('«Cómo va» suma lo cobrado sin internet y el cierre da la misma diferencia que Estook', () => {
    const abierta = {
      ...CAJA,
      abierta: {
        turnoId: 'turno',
        desde: '2026-11-29T09:00:00.000Z',
        abiertaPor: 'Saioa',
        fondo: 15000,
        fecha: '2026-11-29',
        deOtroDia: false,
      },
    };
    const leido = {
      en: 1000,
      datos: {
        turnoId: 'turno',
        cajon: 'Caja 1',
        abiertaPor: 'Saioa',
        desde: '2026-11-29T09:00:00.000Z',
        fondo: 15000,
        efectivo: 10000,
        tarjeta: 5000,
        bizum: 0,
        cheque: 0,
        tickets: 4,
        deberiaHaber: 25000,
        cajonSinVenta: 0,
        movimientos: [],
        propinas: 0,
        propinasAlBote: 0,
      },
    };
    const mixto = armarElCobro({
      cobroId: 'x',
      justificante: 'J-0000000001',
      mesa: MESA,
      lo: { que: 'toda' },
      importe: 4750,
      pagos: [
        { forma: 'efectivo', importe: 2750, entregado: 3000 },
        { forma: 'tarjeta', importe: 2000 },
      ],
      propina: 250,
      propinaAlBote: false,
      turnoId: null,
      pendienteId: null,
      entregado: null,
      ahora: new Date(Date.now()),
      aparato: 'Caja 1',
      quien: QUIEN,
      enEuros: String,
    });
    const sacar: CosaPorSubir = {
      id: 's',
      nombre: 'mover_dinero',
      entrada: { movimiento_id: 's', que: 'sacar', importe: 5000, motivo: 'Un proveedor' },
      hechoEn: 3000,
      quien: QUIEN,
      con: { turno: 't' },
      que: 'Sacados',
    };
    const cola = [cobroEnLaCola(mixto, 'x', 2000), sacar];
    const x = comoVaConLoGuardado({
      leido,
      caja: abierta,
      cobros: [
        ...losCobrosDeLaCola(cola),
        // Mikel, desde el comandero, por la caja: 37,70 € con tarjeta.
        {
          id: 'mikel',
          turnoId: 'turno',
          en: 2500,
          pagos: [{ forma: 'tarjeta', importe: 3770 }],
          propina: 0,
          propinaAlBote: true,
        },
      ],
      cola,
    });
    expect(x).toMatchObject({
      efectivo: 12750,
      tarjeta: 5000 + 2000 + 3770,
      tickets: 6,
      // 250 € + 27,50 € en efectivo + 2,50 € de propina al cajón − 50 € sacados
      deberiaHaber: 25000 + 2750 + 250 - 5000,
      propinas: 250,
      sinInternet: 2,
    });
    const cerrada = laCajaCerradaSinInternet(x as NonNullable<typeof x>, 23000, 15000);
    expect(cerrada).toMatchObject({ diferencia: 0, retiras: 8000, diaCerrado: false });
  });
});
