import { describe, expect, it } from 'vitest';
import {
  CUARTOS_DEL_DIA,
  comoCambiaEnPorcentaje,
  comoEstaAhoraEnTexto,
  conQueSeCompara,
  cuantosAbiertos,
  frenteALoNormal,
  frenteAlObjetivo,
  loLlevadoHasta,
  loNormal,
  loNormalDelPeriodo,
  losDiasQueSeComparan,
  porQueNecesitaAtencion,
  type LoQueSeSabeDeUnRestaurante,
  type UnDiaDeVentas,
} from './centro-de-control.ts';
import { fechaOperativa, masDias } from './tiempo.ts';

const VIERNES = fechaOperativa('2026-12-25');

/** Un día que vende lo mismo en cada cuarto de hora de las 13:00 a las 16:00 (corte a las 5:00). */
const unDia = (dia: string, ventas: number): UnDiaDeVentas => ({
  dia: fechaOperativa(dia),
  ventas,
  porCuartos: Array.from({ length: CUARTOS_DEL_DIA }, (_, i) =>
    i >= 32 && i < 44 ? ventas / 12 : 0,
  ),
});

describe('lo normal de un restaurante', () => {
  it('es la del medio, y un día raro no la mueve', () => {
    expect(loNormal([100, 110, 90, 105, 900])).toBe(105);
    expect(loNormal([100, 110, 90, 104])).toBe(102);
  });

  it('un día cerrado no cuenta, y con menos de tres no se sabe', () => {
    expect(loNormal([0, 100, 0, 110, 90])).toBe(100);
    expect(loNormal([100, 0, 110])).toBeNull();
  });

  it('hasta esta hora: el cuarto que va por la mitad cuenta la mitad', () => {
    const cuartos = [100, 200, 400];
    expect(loLlevadoHasta(cuartos, 0)).toBe(0);
    expect(loLlevadoHasta(cuartos, 15)).toBe(100);
    expect(loLlevadoHasta(cuartos, 22.5)).toBe(200);
    expect(loLlevadoHasta(cuartos, 600)).toBe(700);
  });

  it('un viernes, con sus viernes y solo hasta esta hora; el resto de la semana, con sus días enteros', () => {
    const historia = [1, 2, 3, 4].flatMap((s) => [
      unDia(masDias(VIERNES, -7 * s), 120_000),
      unDia(masDias(VIERNES, -7 * s - 1), 60_000),
    ]);
    // Las 14:30: la mitad de su tarde.
    const minutoDeHoy = 9.5 * 60;
    const hoySolo = loNormalDelPeriodo({ dias: [VIERNES], hoy: VIERNES, minutoDeHoy, historia });
    expect(hoySolo).toBeCloseTo(60_000, 6);
    const conAyer = loNormalDelPeriodo({
      dias: [masDias(VIERNES, -1), VIERNES],
      hoy: VIERNES,
      minutoDeHoy,
      historia,
    });
    expect(conAyer).toBeCloseTo(120_000, 6);
  });

  it('solo se miran los ocho últimos días iguales', () => {
    const historia = Array.from({ length: 12 }, (_, i) =>
      unDia(masDias(VIERNES, -7 * (i + 1)), i < 8 ? 100_000 : 900_000),
    );
    const normal = loNormalDelPeriodo({
      dias: [VIERNES],
      hoy: masDias(VIERNES, 1),
      minutoDeHoy: 0,
      historia,
    });
    expect(normal).toBe(100_000);
  });

  it('quien solo tiene el total del día no se compara a media tarde', () => {
    const historia = [1, 2, 3].map((s) => ({
      ...unDia(masDias(VIERNES, -7 * s), 100_000),
      porCuartos: null,
    }));
    const a = { dias: [VIERNES], minutoDeHoy: 600, historia };
    expect(loNormalDelPeriodo({ ...a, hoy: VIERNES })).toBeNull();
    expect(loNormalDelPeriodo({ ...a, hoy: masDias(VIERNES, 1) })).toBe(100_000);
  });

  it('el cambio, con su signo y sin decimales', () => {
    expect(frenteALoNormal(131_000, 168_000)).toBe(-22);
    expect(frenteALoNormal(100, null)).toBeNull();
    expect(frenteALoNormal(100, 0)).toBeNull();
    expect(comoCambiaEnPorcentaje(-22)).toBe('−22 %');
    expect(comoCambiaEnPorcentaje(4)).toBe('+4 %');
    expect(comoCambiaEnPorcentaje(0)).toBe('0 %');
    expect(conQueSeCompara('hoy', VIERNES)).toBe('un viernes normal a esta hora');
    expect(conQueSeCompara('hoy', masDias(VIERNES, 2))).toBe('un domingo normal a esta hora');
  });
});

describe('cuándo un restaurante necesita atención', () => {
  const BIEN: LoQueSeSabeDeUnRestaurante = {
    hoy: VIERNES,
    ventas: { hoy: 190_500, normal: 183_000 },
    genero: { valor: 31, objetivo: 30, suMedia: 31, semana: 'esta' },
    personal: { valor: 29, objetivo: 32, suMedia: 29, semana: 'esta' },
    loQueMasSube: null,
    caja: null,
    equipo: { esperados: 4, fichados: 4 },
  };

  it('si va como siempre, no la necesita', () => {
    expect(porQueNecesitaAtencion(BIEN)).toEqual([]);
  });

  it('en Gestión, los totales que faltan van los primeros y dicen de qué días son (0232)', () => {
    const con = (...faltan: string[]) =>
      porQueNecesitaAtencion({
        ...BIEN,
        ventas: null,
        genero: { valor: 38, objetivo: 30, suMedia: 31, semana: 'esta' },
        totalesQueFaltan: faltan.map((d) => fechaOperativa(d)),
      });
    expect(con('2026-12-23', '2026-12-24')[0]).toMatchObject({
      motivo: 'total',
      que: 'Faltan los totales del miércoles y del jueves',
      porque: 'Sin ellos no se sabe cuánto se va en género esta semana.',
      ir: '/?hacer=total',
      boton: 'Ponerlos',
    });
    expect(con('2026-12-24')[0]).toMatchObject({ que: 'Falta el total de ayer', boton: 'Ponerlo' });
    expect(con('2026-12-22')[0]?.que).toBe('Falta el total del martes');
    expect(con('2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23')[0]?.que).toBe(
      'Faltan los totales de 4 días',
    );
    expect(con('2026-12-24').map((a) => a.motivo)).toEqual(['total', 'genero']);
  });

  it('el género a más de tres puntos de su objetivo, con su media y lo que ha subido', () => {
    const [una, ...mas] = porQueNecesitaAtencion({
      ...BIEN,
      genero: { valor: 38, objetivo: 30, suMedia: 31.2, semana: 'esta' },
      loQueMasSube: 'el pulpo, de 14,20 a 17,90 €/kg',
    });
    expect(mas).toEqual([]);
    expect(una?.que).toBe('El género se ha ido al 38 %');
    expect(una?.porque).toBe(
      'Su media es el 31,2 % y su objetivo, el 30 %. Lo que más ha subido: el pulpo, de 14,20 a 17,90 €/kg.',
    );
    expect(una?.boton).toBe('Ver los precios');
  });

  it('tres puntos justos no avisan; tres y medio, sí', () => {
    const con = (valor: number) =>
      porQueNecesitaAtencion({
        ...BIEN,
        personal: { valor, objetivo: 32, suMedia: null, semana: 'esta' },
      });
    expect(con(35)).toEqual([]);
    expect(con(35.5).map((a) => a.motivo)).toEqual(['personal']);
  });

  it('con la semana recién empezada se habla de la pasada, y se dice', () => {
    const [una] = porQueNecesitaAtencion({
      ...BIEN,
      genero: { valor: 36, objetivo: 30, suMedia: null, semana: 'pasada' },
    });
    expect(una?.que).toBe('El género se fue al 36 % la semana pasada');
    expect(una?.porque).toContain('Es de la semana pasada, de lunes a domingo.');
  });

  it('vende un 10 % menos o peor; la gente que falta va en su porqué y no se repite', () => {
    const atencion = porQueNecesitaAtencion({
      ...BIEN,
      ventas: { hoy: 131_000, normal: 168_000 },
      equipo: { esperados: 4, fichados: 2 },
    });
    expect(atencion).toEqual([
      {
        motivo: 'ventas',
        que: 'Vende un 22 % menos que un viernes normal a esta hora',
        porque: '1.310 € frente a 1.680 €. Han fichado 2 de las 4 personas del horario.',
        ir: '/calendario/turnos',
        boton: 'Ver el horario',
      },
    ]);
    const con = (hoy: number) =>
      porQueNecesitaAtencion({ ...BIEN, ventas: { hoy, normal: 200_000 } }).length;
    expect(con(182_000)).toBe(0);
    expect(con(180_000)).toBe(1);
  });

  it('a primera hora, dos cafés menos no son un problema', () => {
    expect(porQueNecesitaAtencion({ ...BIEN, ventas: { hoy: 0, normal: 4_000 } })).toEqual([]);
  });

  it('la caja que no cuadró, con quién y a qué hora', () => {
    const [una] = porQueNecesitaAtencion({
      ...BIEN,
      caja: { fecha: masDias(VIERNES, -1), diferencia: -4_620, quien: 'Marta', hora: '00:40' },
    });
    expect(una?.que).toBe('La caja de ayer no cuadró: faltan 46,20 €');
    expect(una?.porque).toBe('La cerró Marta a las 00:40.');
    expect(una?.ir).toBe('/servicio/jornada/cierre?dia=2026-12-24');
  });

  it('la gente que falta por fichar, si las ventas van bien', () => {
    const con = (esperados: number, fichados: number) =>
      porQueNecesitaAtencion({ ...BIEN, equipo: { esperados, fichados } })[0];
    expect(con(3, 2)?.que).toBe('Falta 1 persona por fichar');
    expect(con(3, 2)?.porque).toBe('Han fichado 2 de las 3 personas del horario.');
    expect(con(3, 1)?.porque).toBe('Ha fichado 1 de las 3 personas del horario.');
    expect(con(1, 0)?.porque).toBe('No ha fichado nadie: se esperaba a 1 persona del horario.');
  });

  it('lo que su puesto no ve no se dice de ninguna manera', () => {
    expect(
      porQueNecesitaAtencion({
        ...BIEN,
        ventas: null,
        genero: null,
        personal: null,
        caja: null,
        equipo: null,
      }),
    ).toEqual([]);
  });
});

describe('cómo está cada uno ahora', () => {
  const abierto = { abierto: true, abreALas: null, mesas: 9, sinNoticiasDesde: null };
  it('se dice con palabras', () => {
    expect(comoEstaAhoraEnTexto(abierto)).toBe('Abierto · 9 mesas');
    expect(comoEstaAhoraEnTexto({ ...abierto, mesas: 1 })).toBe('Abierto · 1 mesa');
    expect(comoEstaAhoraEnTexto({ ...abierto, mesas: 0 })).toBe('Abierto');
    expect(
      comoEstaAhoraEnTexto({ ...abierto, abierto: false, abreALas: '19:00', mesas: null }),
    ).toBe('Abre a las 19:00');
    expect(comoEstaAhoraEnTexto({ ...abierto, sinNoticiasDesde: '13:52' })).toBe(
      'Sin noticias desde las 13:52',
    );
  });
  it('y se cuentan', () => {
    const luego = { abierto: false, abreALas: '19:00', mesas: null, sinNoticiasDesde: null };
    expect(cuantosAbiertos([abierto, abierto, abierto, abierto, luego])).toBe(
      '4 abiertos y 1 que abre a las 19:00',
    );
    expect(cuantosAbiertos([{ ...luego, abierto: null, abreALas: null }])).toBeNull();
  });
});

describe('las cifras del grupo y comparar', () => {
  it('frente al objetivo', () => {
    expect(frenteAlObjetivo(31.3, 30)).toEqual({
      texto: '1,3 puntos sobre tu objetivo',
      como: 'atencion',
    });
    expect(frenteAlObjetivo(29, 32).texto).toBe('3 puntos bajo tu objetivo');
    expect(frenteAlObjetivo(31, 30).texto).toBe('1 punto sobre tu objetivo');
    expect(frenteAlObjetivo(38, 30).como).toBe('mal');
  });
  it('los días que se comparan', () => {
    expect(losDiasQueSeComparan('semana', VIERNES)).toEqual({
      desde: '2026-12-21',
      hasta: '2026-12-25',
      antesDesde: '2026-10-26',
      antesHasta: '2026-12-20',
      veces: 8,
    });
    expect(losDiasQueSeComparan('mes', fechaOperativa('2026-02-10'))).toMatchObject({
      desde: '2026-02-01',
      antesDesde: '2025-11-01',
      antesHasta: '2026-01-31',
    });
    expect(losDiasQueSeComparan('ano', VIERNES)).toMatchObject({
      desde: '2026-01-01',
      antesDesde: '2025-01-01',
      antesHasta: '2025-12-25',
    });
  });
});
