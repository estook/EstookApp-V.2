import { describe, expect, it } from 'vitest';
import { cuantoPideLaSala } from '@estook/dominio';
import { IconoAtencion, IconoAvisos, IconoBien, IconoCobrar, IconoVino } from '@estook/iconos';
import type { CuentaEnElPlano, ElPlano } from '../datos/tipos.ts';
import {
  elEstadoDeHoy,
  laPalabra,
  laPalabraCorta,
  loHechoEnCocina,
  losMinutos,
  minutosEnLaMesa,
} from '../logica/comoVaLaMesa.ts';
import { comoSeVe, elDistintivoDelTaburete } from './MesaEnElPlano.tsx';
import { cuantoPideAhora } from './LaColumnaAhora.tsx';

describe('cómo se ve una mesa (0163)', () => {
  it('cada estado, su color y su icono', () => {
    const estados = [
      'libre',
      'sin_pedir',
      'bebidas',
      'cocina',
      'listo',
      'toca_marchar',
      'para_cobrar',
    ] as const;
    expect(new Set(estados.map((e) => comoSeVe(e).color)).size).toBe(estados.length);
    expect(new Set(estados.map((e) => comoSeVe(e).icono)).size).toBe(estados.length);
    // «Sin mandar» va con «Sin pedir»: el mismo amarillo, otro icono.
    expect(comoSeVe('por_mandar').color).toBe(comoSeVe('sin_pedir').color);
  });

  it('un solo pulso, el que toca: sin pedir suave, marchar y cobro medio, nada en bebidas', () => {
    expect(comoSeVe('sin_pedir').pulso).toBe('suave');
    expect(comoSeVe('toca_marchar').pulso).toBe('medio');
    expect(comoSeVe('para_cobrar').pulso).toBe('medio');
    expect(comoSeVe('bebidas').pulso).toBeNull();
    expect(comoSeVe('cocina').pulso).toBeNull();
    expect(comoSeVe('libre').pulso).toBeNull();
  });

  it('el retraso la pone en rojo con pulso fuerte, y se queda su icono', () => {
    const roja = comoSeVe('cocina', true);
    expect(roja.color).toBe('var(--color-mesa-retraso)');
    expect(roja.pulso).toBe('fuerte');
    expect(roja.icono).toBe(comoSeVe('cocina').icono);
    // La libre no se retrasa nunca.
    expect(comoSeVe('libre', true).color).toBeNull();
  });

  it('en rojo por una bebida, la copa (0169)', () => {
    expect(comoSeVe('listo', true, 'bebida').icono).toBe(IconoVino);
    expect(comoSeVe('cocina', true, 'cocina').icono).toBe(comoSeVe('cocina').icono);
  });

  it('lo que no conoce no tumba la sala: una pestaña vieja y una API nueva (Sentry, 5-nov)', () => {
    expect(comoSeVe('uno_que_llegara_despues' as never)).toBe(comoSeVe('sin_pedir'));
  });
});

describe('lo que dice la mesa (0163)', () => {
  const cuenta = (cambios: Partial<CuentaEnElPlano> = {}): CuentaEnElPlano => ({
    cuentaId: 'c',
    titulo: 'Mesa 3',
    tipo: 'mesa',
    personas: 2,
    camarero: null,
    camareroId: null,
    iniciales: null,
    esMia: false,
    minutos: 30,
    totalCentimos: 4600,
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    loSiguiente: { que: 'cobrar' },
    suCamareroSeHaIdo: false,
    ...cambios,
  });

  it('en cocina, el pase con sus platos; varios a la vez, cada uno; y «M/P»', () => {
    expect(laPalabra('cocina', cuenta({ enMarcha: [{ pase: 1, hechos: 2, de: 3 }] }))).toBe(
      'P1 · 2/3',
    );
    expect(
      laPalabra(
        'cocina',
        cuenta({
          enMarcha: [
            { pase: 2, hechos: 1, de: 4 },
            { pase: 3, hechos: 0, de: 1 },
          ],
        }),
      ),
    ).toBe('P2 1/4 · P3 0/1');
    // En la casilla del móvil no cabe: el primero y cuántos más.
    const dos = cuenta({
      enMarcha: [
        { pase: 2, hechos: 1, de: 4 },
        { pase: 3, hechos: 0, de: 1 },
      ],
    });
    expect(laPalabraCorta('cocina', dos)).toBe('P2 1/4 +1');
    expect(laPalabraCorta('listo', cuenta({ paseListo: 1 }))).toBe('P1 listo');
    expect(laPalabra('cocina', cuenta({ enMarcha: [{ pase: null, hechos: 5, de: 8 }] }))).toBe(
      'M/P · 5/8',
    );
  });

  it('la barra de lo hecho y los minutos con su palabra (el boceto de Richi, 6-dic)', () => {
    expect(loHechoEnCocina(cuenta({ enMarcha: [{ pase: 1, hechos: 2, de: 4 }] }))).toBe(0.5);
    // Varios pases a la vez: todo junto.
    expect(
      loHechoEnCocina(
        cuenta({
          enMarcha: [
            { pase: 2, hechos: 1, de: 4 },
            { pase: 3, hechos: 0, de: 1 },
          ],
        }),
      ),
    ).toBe(0.2);
    expect(loHechoEnCocina(cuenta())).toBeNull();
    expect(minutosEnLaMesa(6)).toBe('6 min');
    expect(minutosEnLaMesa(65)).toBe('1 h 05');
  });

  it('«P1 listo», «Todo listo», «Marchar P2», «Marchar post.» y «Cobro»', () => {
    expect(laPalabra('listo', cuenta({ paseListo: 1 }))).toBe('P1 listo');
    expect(laPalabra('listo', cuenta({ paseListo: null }))).toBe('Todo listo');
    expect(laPalabra('toca_marchar', cuenta({ loSiguiente: { que: 'marchar', pase: 2 } }))).toBe(
      'Marchar P2',
    );
    expect(laPalabra('toca_marchar', cuenta({ loSiguiente: { que: 'marchar', pase: 9 } }))).toBe(
      'Marchar post.',
    );
    expect(laPalabra('para_cobrar', cuenta())).toBe('Cobro');
  });

  it('en rojo dice por qué: la bebida, «Sin servir», con sus minutos (0169, la Mesa 4)', () => {
    const mesa4 = cuenta({
      paseListo: null,
      minutosEnElEstado: 1290,
      retraso: true,
      retrasoPor: { por: 'bebida', minutos: 1310 },
    });
    expect(laPalabra('listo', mesa4)).toBe('Sin servir');
    expect(laPalabraCorta('listo', mesa4)).toBe('Sin servir');
    expect(losMinutos('listo', mesa4)).toBe(1310);
    // Los demás rojos dicen lo de su estado, con los minutos de lo que se retrasa.
    const marchar = cuenta({
      loSiguiente: { que: 'marchar', pase: 2 },
      minutosEnElEstado: 28,
      retraso: true,
      retrasoPor: { por: 'marchar', minutos: 28 },
    });
    expect(laPalabra('toca_marchar', marchar)).toBe('Marchar P2');
    expect(losMinutos('toca_marchar', marchar)).toBe(28);
    // Una API de antes: en rojo sin saber por qué, lo de siempre.
    const deAntes = cuenta({ paseListo: null, retraso: true, minutosEnElEstado: 40 });
    expect(laPalabra('listo', deAntes)).toBe('Todo listo');
    expect(losMinutos('listo', deAntes)).toBe(40);
  });

  it('sin mandar, con los minutos desde que se apuntó (0169)', () => {
    expect(losMinutos('por_mandar', cuenta({ minutosEnElEstado: 12 }))).toBe(12);
    expect(losMinutos('por_mandar', cuenta())).toBeNull();
  });

  it('«Ahora» y la entrada cuentan lo mismo (0169)', () => {
    const abiertas: CuentaEnElPlano[] = [
      cuenta({ cuentaId: 'a', comoVa: 'listo' }),
      cuenta({ cuentaId: 'b', comoVa: 'toca_marchar', loSiguiente: { que: 'marchar', pase: 2 } }),
      cuenta({ cuentaId: 'c', comoVa: 'sin_pedir', loSiguiente: { que: 'pedir' } }),
      // En rojo por una bebida: «Con retraso», una vez.
      cuenta({
        cuentaId: 'd',
        comoVa: 'listo',
        retraso: true,
        retrasoPor: { por: 'bebida', minutos: 9 },
      }),
      // En «Cobro» y en rojo, y con el efectivo en la caja: **una vez**, no tres (0260).
      cuenta({
        cuentaId: 'e',
        comoVa: 'para_cobrar',
        totalCentimos: 1000,
        retraso: true,
        retrasoPor: { por: 'cobro', minutos: 12 },
        pendientes: [
          {
            id: 'p',
            que: 'toda',
            lineas: [],
            parte: null,
            de: null,
            importe: 1000,
            enEfectivo: 1000,
            yaPagado: [],
            por: 'Ana',
            desde: '2026-12-07T10:00:00Z',
          },
        ],
      }),
      // Abierta más de 2 h 30 (0170): solo «A revisar».
      cuenta({ cuentaId: 'f', comoVa: 'sin_pedir', minutos: 400, retraso: true }),
      // Una rápida pagada y acabada: entregarla. La de otro día y lo de llevar no son de ahora (0260, 0186).
      cuenta({ cuentaId: 'g', tipo: 'barra', numero: 7, comoVa: 'listo', pagada: true }),
      cuenta({
        cuentaId: 'h',
        tipo: 'barra',
        numero: 3,
        comoVa: 'para_cobrar',
        minutos: 1500,
        deOtroDia: '2026-12-24',
      }),
      cuenta({ cuentaId: 'i', tipo: 'para_llevar', numero: 8, comoVa: 'listo', pagada: true }),
    ];
    const plano: ElPlano = {
      zonas: [],
      puedeDibujar: false,
      sinMesa: abiertas,
      tocaMarchar: [{ cuentaId: 'b', titulo: 'Mesa 3', pase: 2, salioEl: 1, haceMin: 12 }],
      camareros: [],
    };
    const igual = (enLaCaja: boolean) =>
      cuantoPideLaSala(
        abiertas.map((c) => ({
          comoVa: c.comoVa ?? 'listo',
          retraso: c.retraso === true,
          retrasoPor: c.retrasoPor ?? null,
          minutos: c.minutos,
          efectivo: (c.pendientes ?? []).length,
          vaALaCaja: (c.pendientes ?? []).reduce((s, x) => s + x.importe, 0) >= 1000,
          tipo: c.tipo,
          pagada: c.pagada === true,
          deOtroDia: c.deOtroDia != null,
        })),
        enLaCaja,
      );
    // En un móvil, lo que otro ya lleva a la caja no lo tiene que hacer nadie más: una menos.
    expect(cuantoPideAhora(plano, abiertas, false)).toBe(5);
    expect(cuantoPideAhora(plano, abiertas, false)).toBe(igual(false));
    expect(cuantoPideAhora(plano, abiertas, true)).toBe(6);
    expect(cuantoPideAhora(plano, abiertas, true)).toBe(igual(true));
  });

  it('una API de antes se lee en los estados de ahora, sin tumbar la sala', () => {
    expect(elEstadoDeHoy('esperando', cuenta())).toBe('cocina');
    expect(elEstadoDeHoy('comiendo', cuenta())).toBe('listo');
    expect(elEstadoDeHoy('bebida_lista', cuenta())).toBe('bebidas');
    expect(elEstadoDeHoy('para_cobrar', cuenta())).toBe('para_cobrar');
    expect(elEstadoDeHoy('uno_nuevo', cuenta({ loSiguiente: { que: 'pedir' } }))).toBe('sin_pedir');
    expect(elEstadoDeHoy('cocina', null)).toBe('libre');
  });
});

describe('el distintivo del taburete (0171)', () => {
  const cuenta = (cambios: Partial<CuentaEnElPlano> = {}): CuentaEnElPlano => ({
    cuentaId: 'c',
    titulo: 'B2',
    tipo: 'mesa',
    personas: 1,
    camarero: null,
    camareroId: null,
    iniciales: null,
    esMia: false,
    minutos: 30,
    totalCentimos: 1200,
    porPases: true,
    notaParaCocina: null,
    conPrisa: false,
    cocinaLlamaEn: null,
    loSiguiente: { que: 'marchar', pase: 2 },
    suCamareroSeHaIdo: false,
    ...cambios,
  });
  const de = (estado: Parameters<typeof comoSeVe>[0], c: CuentaEnElPlano) =>
    elDistintivoDelTaburete(estado, c, comoSeVe(estado, c.retraso === true));

  it('uno solo, el más importante: retraso, cuenta pedida, campana, caja, pagada', () => {
    const todo = cuenta({
      retraso: true,
      cuentaPedida: true,
      campana: true,
      pagada: true,
      pendientes: [{ id: 'p', enEfectivo: 1200, por: 'Ana' } as never],
    });
    expect(de('toca_marchar', todo)?.icono).toBe(IconoAtencion);
    expect(de('toca_marchar', { ...todo, retraso: false })?.dice).toBe('cuenta pedida');
    expect(de('toca_marchar', { ...todo, retraso: false, cuentaPedida: false })?.icono).toBe(
      IconoAvisos,
    );
    expect(
      de('toca_marchar', { ...todo, retraso: false, cuentaPedida: false, campana: false })?.dice,
    ).toBe('cobro en caja');
    expect(
      de('toca_marchar', {
        ...todo,
        retraso: false,
        cuentaPedida: false,
        campana: false,
        pendientes: [],
      })?.icono,
    ).toBe(IconoBien);
  });

  it('sin nada de eso, el icono de su estado; y la cuenta pedida en cobro no se repite', () => {
    expect(de('bebidas', cuenta())?.icono).toBe(comoSeVe('bebidas').icono);
    expect(de('toca_marchar', cuenta())?.icono).toBe(comoSeVe('toca_marchar').icono);
    expect(de('para_cobrar', cuenta({ cuentaPedida: true }))?.icono).toBe(IconoCobrar);
    expect(de('para_cobrar', cuenta({ cuentaPedida: true }))?.dice).toBe('su estado');
  });
});
