import { describe, expect, it } from 'vitest';
import type { CuentaEnElPlano } from '../datos/tipos.ts';
import { losAvisosDeAhora } from './losAvisos.ts';

function cuenta(titulo: string, cambios: Partial<CuentaEnElPlano> = {}): CuentaEnElPlano {
  return {
    cuentaId: `c-${titulo}`,
    titulo,
    tipo: 'mesa',
    personas: 2,
    camarero: 'Laura',
    camareroId: 'p-laura',
    iniciales: 'LA',
    esMia: false,
    minutos: 30,
    totalCentimos: 2340,
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    loSiguiente: { que: 'pedir' },
    suCamareroSeHaIdo: false,
    ...cambios,
  };
}

const NADA = { impresoras: [], enLaCaja: false } as const;

describe('los avisos del TPV (0148, entrega 2 · 2)', () => {
  it('la cocina llama: primero a mí, con «Ya voy»; una llamada nueva es otro aviso', () => {
    const avisos = losAvisosDeAhora({
      ...NADA,
      cuentas: [
        cuenta('Mesa 2', { cocinaLlamaEn: '2026-11-18T20:00:00Z' }),
        cuenta('Mesa 4', { cocinaLlamaEn: '2026-11-18T20:01:00Z', esMia: true }),
        cuenta('Mesa 6'),
      ],
    });
    expect(avisos.map((a) => [a.titulo, a.detalle, a.mio])).toEqual([
      ['Cocina llama · Mesa 4', 'Te llaman a ti', true],
      ['Cocina llama · Mesa 2', 'Llaman a Laura', false],
    ]);
    expect(avisos[0]?.boton).toEqual({
      texto: 'Ya voy',
      hace: { tipo: 'ya_voy', cuentaId: 'c-Mesa 4' },
    });
    const otraVez = losAvisosDeAhora({
      ...NADA,
      cuentas: [cuenta('Mesa 4', { cocinaLlamaEn: '2026-11-18T20:09:00Z', esMia: true })],
    });
    expect(otraVez[0]?.id).not.toBe(avisos[0]?.id);
  });

  it('el efectivo por cobrar, solo en la caja, y se cobra desde el aviso', () => {
    const conEfectivo = cuenta('Mesa 4', {
      pendientes: [
        {
          id: 'p1',
          que: 'toda',
          lineas: [],
          parte: null,
          de: null,
          importe: 2340,
          enEfectivo: 2340,
          yaPagado: [],
          por: 'Laura',
        } as unknown as NonNullable<CuentaEnElPlano['pendientes']>[number],
      ],
    });
    expect(losAvisosDeAhora({ ...NADA, cuentas: [conEfectivo] })).toEqual([]);
    const [aviso] = losAvisosDeAhora({ ...NADA, enLaCaja: true, cuentas: [conEfectivo] });
    expect(aviso?.titulo).toMatch(/^Efectivo por cobrar · 23,40/);
    expect(aviso?.detalle).toBe('Mesa 4 · lo ha dejado Laura');
    expect(aviso?.boton?.hace).toEqual({ tipo: 'ir', donde: 'cobro/p1' });
  });

  it('la impresora, en todos; «Ver» solo en la caja', () => {
    const impresoras = [{ impresora: 'Cocina', que: 'sin_papel', sinSalir: 0 }] as const;
    const fuera = losAvisosDeAhora({ ...NADA, cuentas: [], impresoras });
    expect(fuera.map((a) => [a.titulo, a.boton])).toEqual([['Sin papel · Cocina', null]]);
    const enLaCaja = losAvisosDeAhora({ ...NADA, enLaCaja: true, cuentas: [], impresoras });
    expect(enLaCaja[0]?.boton?.texto).toBe('Ver');
  });

  it('la mesa abierta demasiado no va en la campana: está en «A revisar» de «Ahora»', () => {
    const vieja = cuenta('Mesa 9', { minutos: 2 * 60 + 35 });
    expect(losAvisosDeAhora({ ...NADA, cuentas: [vieja] })).toEqual([]);
  });

  it('la versión nueva (0172 §4): la de la caja manda, y si no puede ponerse dice por qué', () => {
    const deLaCaja = losAvisosDeAhora({
      ...NADA,
      cuentas: [],
      version: { caja: '1.10.0', web: true, porqueNo: null },
    });
    expect(deLaCaja.map((a) => [a.titulo, a.boton?.texto])).toEqual([
      ['Versión nueva de la caja · 1.10.0', 'Actualizar ahora'],
    ]);
    const esperando = losAvisosDeAhora({
      ...NADA,
      cuentas: [],
      version: { caja: '1.10.0', web: false, porqueNo: 'Quedan 2 papeles por imprimir' },
    });
    expect(esperando[0]?.detalle).toBe(
      'Quedan 2 papeles por imprimir: se pondrá al cerrar la caja',
    );
    const web = losAvisosDeAhora({
      ...NADA,
      cuentas: [],
      version: { caja: null, web: true, porqueNo: null },
    });
    expect(web.map((a) => [a.titulo, a.boton?.texto])).toEqual([
      ['Versión nueva lista', 'Actualizar'],
    ]);
  });

  it('el pedido que canceló la plataforma (0193): solo en la caja, y «Ver» abre su hoja', () => {
    const cancelados = [
      {
        cuentaId: 'c-uber',
        plataforma: 'uber_eats' as const,
        codigo: '4F2C1',
        titulo: 'Laura G.',
        canceladoEn: '2026-12-18T20:14:00Z',
        motivo: 'Lo ha cancelado el cliente en Uber Eats.',
        platos: [],
      },
    ];
    expect(losAvisosDeAhora({ ...NADA, cuentas: [], cancelados })).toEqual([]);
    const enLaCaja = losAvisosDeAhora({ ...NADA, enLaCaja: true, cuentas: [], cancelados });
    expect(enLaCaja.map((a) => [a.clase, a.titulo, a.boton?.hace])).toEqual([
      [
        'cancelado',
        'Pedido cancelado · Uber Eats #4F2C1',
        { tipo: 'ir', donde: 'cancelado/c-uber' },
      ],
    ]);
    expect(enLaCaja[0]?.detalle).toMatch(/^Laura G\. · \d\d:\d\d · ¿Se llegó a hacer algo\?$/);
  });
});
