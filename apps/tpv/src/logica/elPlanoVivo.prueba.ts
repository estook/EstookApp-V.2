import { describe, expect, it } from 'vitest';
import type { LoQueSabeLaMesa, LosMinutosDeLasMesas } from '@estook/dominio';
import type { CuentaEnElPlano, ElPlano } from '../datos/tipos.ts';
import { elPlanoAhora, laCuentaAhora, laFirmaDelTiempo } from './elPlanoVivo.ts';

/** El plano en vivo (0171): cada segundo, con la hora del servidor, sin releer. */

const T0 = Date.parse('2026-12-08T20:00:00Z');
const hora = (min: number, seg = 0) => new Date(T0 + min * 60_000 + seg * 1_000).toISOString();
const en = (min: number, seg = 0) => T0 + min * 60_000 + seg * 1_000;

const local: LosMinutosDeLasMesas = {
  avisoMin: 10,
  tardeMin: 20,
  nadieTacha: false,
  minutosParaLaCuenta: 15,
  marchar: 10,
  campana: 3,
  bebida: 5,
  espera: 10,
};

const sabe: LoQueSabeLaMesa = {
  loSiguiente: { que: 'marchar', pase: 2 },
  enCocina: 'esperando',
  conComida: true,
  conBebida: false,
  bebidaPorServir: false,
  pagada: false,
  sentadosEn: hora(0),
  sinMandarDesde: null,
  enCocinaDesde: hora(5),
  loUltimo: hora(30),
  loUltimoDeCocina: hora(30),
  salioElPase: hora(30),
  laPidieronEn: null,
  sinServirDesde: null,
  bebidaSalioEn: null,
  paseListo: 1,
};

function unaCuenta(extra: Partial<CuentaEnElPlano> = {}): CuentaEnElPlano {
  return {
    cuentaId: 'c1',
    titulo: 'Mesa 4',
    tipo: 'mesa',
    personas: 2,
    camarero: 'Ana',
    camareroId: 'p1',
    iniciales: 'A',
    esMia: true,
    minutos: 31,
    totalCentimos: 4000,
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    loSiguiente: { que: 'marchar', pase: 2 },
    suCamareroSeHaIdo: false,
    comoVa: 'listo',
    minutosEnElEstado: 1,
    retrasoPor: null,
    retraso: false,
    ...extra,
  };
}

function unPlano(cuenta: CuentaEnElPlano, conLoNuevo = true): ElPlano {
  return {
    zonas: [
      {
        id: 'z1',
        nombre: 'Sala',
        orden: 0,
        cosas: [],
        mesas: [
          {
            id: 'm4',
            nombre: '4',
            forma: 'cuadrada',
            x: 0,
            y: 0,
            ancho: 1,
            alto: 1,
            giro: 0,
            plazas: 4,
            estado: 'listo',
            cuenta,
          } as unknown as ElPlano['zonas'][number]['mesas'][number],
        ],
      },
    ],
    puedeDibujar: false,
    sinMesa: [],
    tocaMarchar: [],
    camareros: [],
    ...(conLoNuevo ? { minutosDeLasMesas: local, leidoEn: hora(31) } : {}),
  };
}

describe('el plano en vivo (0171)', () => {
  it('pasa a «Marchar P2» en el segundo en que toca, sin releer', () => {
    const plano = unPlano(unaCuenta({ sabe }));
    const antes = elPlanoAhora(plano, en(39, 59), en(31));
    expect(antes.zonas[0]?.mesas[0]?.estado).toBe('listo');
    expect(antes.tocaMarchar).toEqual([]);
    const despues = elPlanoAhora(plano, en(40), en(31));
    expect(despues.zonas[0]?.mesas[0]?.estado).toBe('toca_marchar');
    expect(despues.zonas[0]?.mesas[0]?.cuenta?.minutos).toBe(40);
    expect(despues.tocaMarchar).toEqual([
      { cuentaId: 'c1', titulo: 'Mesa 4', pase: 2, salioEl: 1, haceMin: 10 },
    ]);
  });

  it('la firma solo cambia cuando cambia algo que se ve', () => {
    const plano = unPlano(unaCuenta({ sabe }));
    const a = laFirmaDelTiempo(elPlanoAhora(plano, en(35, 1), en(31)));
    const b = laFirmaDelTiempo(elPlanoAhora(plano, en(35, 59), en(31)));
    const c = laFirmaDelTiempo(elPlanoAhora(plano, en(36), en(31)));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('con una API de antes, suma a sus minutos los pasados desde que se leyó', () => {
    const vieja = unaCuenta({ minutos: 31, minutosEnElEstado: 1 });
    expect(laCuentaAhora(vieja, {}, en(31, 30), en(31))).toBe(vieja);
    const luego = laCuentaAhora(vieja, {}, en(34, 10), en(31));
    expect(luego.minutos).toBe(34);
    expect(luego.minutosEnElEstado).toBe(4);
    expect(luego.comoVa).toBe('listo');
  });
});
