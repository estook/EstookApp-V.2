import { beforeEach, describe, expect, it } from 'vitest';
import type { LoDeLlevar, PedidoParaLlevar } from '../datos/tipos.ts';
import {
  acomodarLaMitad,
  AL_EMPEZAR,
  elTipo,
  laHoraDelResguardo,
  lasMitades,
  loDelTalon,
  loQueLlevaEnCorto,
  seHanMovido,
  suMitad,
  vaTarde,
} from './lasFases.ts';
import {
  aceptadoAqui,
  esDeEsteAparato,
  leerLoNuevo,
  loNuevo,
  olvidarLoNuevo,
  yaSeMira,
  yaSeVe,
} from './loNuevo.ts';
import { elClienteDe, laEntrega, laHoraDeSalir, losDatosCambiados, sobreLas } from './logica.ts';

const AHORA = Date.parse('2026-12-30T20:30:00Z');
const MIN = 60_000;
const en = (minutos: number) => new Date(AHORA + minutos * MIN).toISOString();

function pedido(cambios: Partial<PedidoParaLlevar> = {}): PedidoParaLlevar {
  return {
    cuentaId: 'uno',
    nombre: 'Maite',
    como: 'recoge',
    telefono: null,
    direccion: null,
    piso: null,
    nota: null,
    formaPrevista: null,
    pagaCon: null,
    abiertoEn: en(-5),
    mandadoEn: en(-5),
    paraLas: null,
    saleALas: en(10),
    llegaALas: en(10),
    numero: 14,
    deLaRapida: false,
    listo: false,
    listoEn: null,
    platos: [],
    unidades: 1,
    totalCentimos: 1700,
    pendienteCentimos: 1700,
    pagada: false,
    ...cambios,
  };
}
const plato = (nombre: string, nota: string | null = null) => ({
  nombre,
  cantidad: 1,
  opciones: [],
  nota,
});
const tablero = (enMarcha: PedidoParaLlevar[], listos: PedidoParaLlevar[] = []): LoDeLlevar => ({
  minutosDePreparacion: 15,
  minutosDelAmbar: 5,
  enMarcha,
  listos,
  salieron: [],
  salieronHoy: 0,
  leidoEn: en(0),
});
const deGlovo = {
  codigoDeRecogida: '307',
  alergia: null,
  llegaEn: null,
  masTiempo: false,
  quienLoLleva: 'glovo',
  pagaElRepartidor: false,
  cubiertos: false,
} as const;

describe('qué es cada pedido', () => {
  it('Rápida, lo recoge, a domicilio o de una plataforma, cada uno en su mitad', () => {
    expect(elTipo(pedido({ deLaRapida: true }))).toBe('rapida');
    expect(elTipo(pedido())).toBe('recoge');
    // De una API de antes no se sabe de dónde vino: como hasta ahora.
    expect(elTipo({ plataforma: null, como: 'recoge' })).toBe('recoge');
    expect(elTipo(pedido({ como: 'domicilio', deLaRapida: true }))).toBe('domicilio');
    expect(elTipo(pedido({ plataforma: 'uber_eats' }))).toBe('uber_eats');
    expect(suMitad(pedido({ deLaRapida: true }))).toBe('recoger');
    expect(suMitad(pedido({ como: 'domicilio' }))).toBe('repartir');
    // Uno de Glovo que lleva la gente del local también sale a la calle.
    expect(suMitad(pedido({ glovo: { ...deGlovo, quienLoLleva: 'local' } }))).toBe('repartir');
    expect(suMitad(pedido({ glovo: deGlovo }))).toBe('recoger');
  });

  it('en el talón, el número del día o el código que dice el repartidor', () => {
    expect(loDelTalon(pedido())).toBe('14');
    expect(loDelTalon(pedido({ numero: null }))).toBeNull();
    expect(loDelTalon(pedido({ plataforma: 'uber_eats', codigo: '4F2A7' }))).toBe('4F2A7');
    expect(loDelTalon(pedido({ plataforma: 'glovo', codigo: 'BA7', glovo: deGlovo }))).toBe('307');
  });

  it('la hora de cada fase, y cuándo aprieta', () => {
    const hora = (p: PedidoParaLlevar, fase: 'curso' | 'recoger' | 'repartir') =>
      laHoraDelResguardo(p, fase, AHORA, 5);
    expect(hora(pedido(), 'curso')).toEqual({ que: '', cual: '10 min', tono: 'bien' });
    expect(hora(pedido({ saleALas: en(4) }), 'curso')?.tono).toBe('aprieta');
    expect(hora(pedido({ saleALas: en(-3) }), 'curso')).toEqual({
      que: 'tarde',
      cual: '3 min',
      tono: 'tarde',
    });
    expect(hora(pedido({ deLaRapida: true }), 'recoger')).toMatchObject({
      que: 'espera',
      cual: '5 min',
    });
    expect(hora(pedido({ como: 'domicilio', llegaALas: en(20) }), 'repartir')?.que).toBe('llega');
    expect(hora(pedido(), 'recoger')?.que).toBe('viene');
    expect(hora(pedido({ llegaALas: en(-1) }), 'recoger')).toMatchObject({
      que: 'era a las',
      tono: 'tarde',
    });
    expect(hora(pedido({ plataforma: 'glovo' }), 'recoger')).toBeNull();
    expect(vaTarde(pedido({ llegaALas: en(-1) }), 'recoger', AHORA)).toBe(true);
    // Quien espera en el mostrador no se cuenta como tarde: aprieta, pero no hay una hora que se pase.
    expect(vaTarde(pedido({ deLaRapida: true, saleALas: en(-9) }), 'recoger', AHORA)).toBe(false);
  });

  it('dos platos, o uno y cuántos más; una alergia no se esconde nunca', () => {
    expect(loQueLlevaEnCorto(pedido({ platos: [plato('A'), plato('B')] }))).toMatchObject({
      mas: null,
    });
    const tres = loQueLlevaEnCorto(
      pedido({ platos: [plato('A'), plato('B', 'muy hecha'), plato('C', 'Alergia al huevo')] }),
    );
    expect(tres.platos.map((p) => p.nombre)).toEqual(['A']);
    expect(tres.mas).toBe('y 2 platos más');
    expect(tres.notas).toEqual([
      { texto: '«muy hecha»', alergia: false },
      { texto: '«Alergia al huevo»', alergia: true },
    ]);
    expect(
      loQueLlevaEnCorto(pedido({ glovo: { ...deGlovo, alergia: 'cacahuetes' } })).notas,
    ).toEqual([{ texto: 'Alergia: cacahuetes', alergia: true }]);
    // La de una plataforma viene en la nota de cada plato: se dice una vez, y sin perder lo otro.
    expect(
      loQueLlevaEnCorto(
        pedido({
          plataforma: 'glovo',
          glovo: { ...deGlovo, alergia: 'Soy alérgica al huevo' },
          platos: [
            plato('A', 'Extra de queso · ALERGIA: Soy alérgica al huevo'),
            plato('B', 'ALERGIA: Soy alérgica al huevo'),
          ],
        }),
      ).notas,
    ).toEqual([
      { texto: 'Extra de queso', alergia: false },
      { texto: 'ALERGIA: Soy alérgica al huevo', alergia: true },
    ]);
    expect(
      loQueLlevaEnCorto(pedido({ platos: [plato('A', 'es alérgico al marisco')] })).notas[0]
        ?.alergia,
    ).toBe(true);
  });
});

describe('las dos mitades de «Acabados»', () => {
  it('sale la que tiene algo; con las dos, las dos', () => {
    expect(lasMitades({ recoger: 0, repartir: 0 }, null)).toEqual([]);
    expect(lasMitades({ recoger: 0, repartir: 2 }, null)).toEqual(['repartir']);
    expect(lasMitades({ recoger: 1, repartir: 2 }, null)).toEqual(['recoger', 'repartir']);
    expect(acomodarLaMitad(AL_EMPEZAR, { recoger: 0, repartir: 2 }, true).fin).toBe('repartir');
  });

  it('la que se vacía delante de quien la mira no se va hasta que toca la otra', () => {
    const mirando = acomodarLaMitad(AL_EMPEZAR, { recoger: 1, repartir: 2 }, true);
    const vacia = acomodarLaMitad(mirando, { recoger: 0, repartir: 2 }, true);
    expect(vacia).toMatchObject({ fin: 'recoger', queda: 'recoger' });
    expect(lasMitades({ recoger: 0, repartir: 2 }, vacia.queda)).toEqual(['recoger', 'repartir']);
    // Y no se mueve por volver a leer lo mismo.
    expect(acomodarLaMitad(vacia, { recoger: 0, repartir: 2 }, true).fin).toBe('recoger');
    // Sin nadie delante (en el móvil, otra pestaña), sí cambia sola.
    const enOtra = acomodarLaMitad(AL_EMPEZAR, { recoger: 1, repartir: 2 }, false);
    expect(acomodarLaMitad(enOtra, { recoger: 0, repartir: 2 }, false).fin).toBe('repartir');
  });

  it('un toque no cuenta si los pedidos acaban de moverse; si solo entra uno al final, sí', () => {
    expect(seHanMovido(['a', 'b', 'c'], ['b', 'c'])).toBe(true);
    expect(seHanMovido(['a', 'b'], ['a', 'b', 'c'])).toBe(false);
    expect(seHanMovido([], ['a'])).toBe(false);
    expect(seHanMovido(['a', 'b'], ['a'])).toBe(false);
  });
});

describe('lo que ha entrado y no se ha visto', () => {
  beforeEach(olvidarLoNuevo);
  const leer = (lo: LoDeLlevar, ahora = AHORA) => {
    leerLoNuevo('bar', lo, ahora);
  };
  const uno = pedido();
  const dos = pedido({ cuentaId: 'dos' });

  it('lo que ya estaba al abrir, y lo que apunta uno mismo, no avisan', () => {
    leer(tablero([uno]));
    expect(loNuevo()?.sinVer.size).toBe(0);
    esDeEsteAparato('dos');
    leer(tablero([uno, dos]));
    expect(loNuevo()?.sinVer.size).toBe(0);
    expect(loNuevo()?.apuntes.get('dos')?.late).toBe(false);
  });

  it('lo de otro aparato avisa arriba y en su lista, hasta que se mira', () => {
    leer(tablero([uno]));
    leer(tablero([uno, dos]));
    expect([...(loNuevo()?.sinVer ?? [])].sort()).toEqual(['arriba', 'curso']);
    expect(loNuevo()?.apuntes.get('dos')).toMatchObject({ late: true, nuevo: true, visto: null });
    yaSeMira('arriba');
    expect([...(loNuevo()?.sinVer ?? [])]).toEqual(['curso']);
    yaSeMira('curso');
    yaSeVe('dos', 1000);
    yaSeVe('dos', 9000);
    expect(loNuevo()?.apuntes.get('dos')?.visto).toBe(1000);
    leer(tablero([uno, dos]));
    expect(loNuevo()?.sinVer.size).toBe(0);
  });

  it('listo, avisa en su mitad sin decir «Nuevo»; y si se va sin verlo, deja de avisar', () => {
    leer(tablero([uno]));
    leer(tablero([], [uno]));
    expect([...(loNuevo()?.sinVer ?? [])]).toEqual(['recoger']);
    expect(loNuevo()?.apuntes.get('uno')).toMatchObject({ late: true, nuevo: false });
    leer(tablero([]));
    expect(loNuevo()?.sinVer.size).toBe(0);
  });

  it('lo programado avisa al pasar a la cocina', () => {
    const programado = pedido({ paraLas: en(60), saleALas: en(60) });
    esDeEsteAparato('uno');
    leer(tablero([]));
    leer(tablero([programado]));
    expect(loNuevo()?.sinVer.size).toBe(0);
    leer(tablero([programado]), AHORA + 46 * MIN);
    expect([...(loNuevo()?.sinVer ?? [])].sort()).toEqual(['arriba', 'curso']);
  });

  it('sin internet se ve lo guardado, y al volver no avisa todo otra vez', () => {
    leer(tablero([uno, dos]));
    leer(tablero([]));
    leer(tablero([uno, dos]));
    expect(loNuevo()?.sinVer.size).toBe(0);
  });

  it('aceptado aquí, a mano: se nota en «En curso», sin «Nuevo» y sin avisar arriba', () => {
    leer(tablero([]));
    aceptadoAqui('uno');
    leer(tablero([uno]));
    expect([...(loNuevo()?.sinVer ?? [])]).toEqual(['curso']);
    expect(loNuevo()?.apuntes.get('uno')?.nuevo).toBe(false);
  });
});

describe('la hora de quien lo espera en casa', () => {
  const minutos = { preparacion: 15, reparto: 10 };
  const ana = {
    ...elClienteDe(pedido({ nombre: 'Ana', telefono: '600111222', como: 'domicilio' })),
    direccion: 'Calle Nueva 3',
    paraLas: new Date(AHORA + 60 * MIN),
  };

  it('sale antes de la hora del cliente, y llega a la que se le dijo', () => {
    expect(laHoraDeSalir(ana, minutos, AHORA)?.toISOString()).toBe(en(50));
    expect(laEntrega(ana, minutos)['llega_a_las']).toBe(en(60));
    // Lo que se recoge está a su hora; y sin saber lo que se tarda, todo como antes.
    expect(laHoraDeSalir({ ...ana, como: 'recoge' }, minutos, AHORA)?.toISOString()).toBe(en(60));
    const deAntes = { preparacion: 15, reparto: null };
    expect(laHoraDeSalir(ana, deAntes, AHORA)?.toISOString()).toBe(en(60));
    expect(laEntrega(ana, deAntes)).not.toHaveProperty('llega_a_las');
    expect(sobreLas('domicilio', minutos, AHORA)).not.toBe(sobreLas('recoge', minutos, AHORA));
    expect(sobreLas('domicilio', deAntes, AHORA)).toBe(sobreLas('recoge', deAntes, AHORA));
  });

  it('al corregir la calle, su hora no se toca; al cambiarla, las dos', () => {
    const otraCalle = losDatosCambiados(ana, { ...ana, direccion: 'Calle 9' }, minutos, AHORA);
    expect(otraCalle).not.toHaveProperty('para_las');
    expect(otraCalle['entrega']).not.toHaveProperty('llega_a_las');
    const alFinalLoRecoge = losDatosCambiados(ana, { ...ana, como: 'recoge' }, minutos, AHORA);
    expect(alFinalLoRecoge['para_las']).toBe(en(60));
    const yaMismo = losDatosCambiados(ana, { ...ana, paraLas: null }, minutos, AHORA);
    expect(yaMismo['para_las']).toBeNull();
  });
});
