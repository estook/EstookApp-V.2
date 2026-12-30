import { describe, expect, it } from 'vitest';
import {
  comoVaLaMesa,
  laMesaAhora,
  losMinutosDesde,
  type LoQueSabeLaMesa,
  type LosMinutosDeLasMesas,
  laBebidaSeRetrasa,
  laMarchaSeRetrasa,
  MINUTOS_DE_LA_BEBIDA,
  MINUTOS_DE_ESPERA,
  elRetrasoDeLaMesa,
  MINUTOS_PARA_REVISAR,
  lasHorasParaRevisar,
  loQueQuedaPorServir,
  quedaAlgoPorServir,
  loQueQuedaEnPalabras,
  llevaDemasiado,
  loQuePideLaMesa,
  cuantoPideLaSala,
  esDeLlevar,
  laCocinaLoTieneAun,
  elNombreCortoDelPase,
  elNombreDelPase,
  elPaseListo,
  hayRetraso,
  losPasesEnMarcha,
  PASE_DEL_POSTRE,
  desdeCuandoEnCocina,
  elColorDelTiempo,
  MINUTOS_PARA_LA_CUENTA,
  MINUTOS_PARA_MARCHAR,
  elPaseHaSalido,
  elPaseQueTocaMarchar,
  laMesaEnCocina,
  loSiguienteDeLaMesa,
  esDeBebidas,
  losPasesDelMenu,
  losPasesQueSalenAlMandar,
  type PaseDeLaMesa,
  type PlatoDeLaMesa,
  type PlatoPorServir,
} from './sala.ts';

/** Un plato de cocina: por defecto, mandado y sin salir. */
function plato(pase: number, cambios: Partial<PlatoDeLaMesa> = {}): PlatoDeLaMesa {
  return { destino: 'cocina', pase, mandado: true, salio: false, quitado: false, ...cambios };
}
const bebida = (cambios: Partial<PlatoDeLaMesa> = {}): PlatoDeLaMesa => ({
  destino: 'barra',
  pase: null,
  mandado: true,
  salio: false,
  quitado: false,
  ...cambios,
});
const pase = (numero: number, cambios: Partial<PaseDeLaMesa> = {}): PaseDeLaMesa => ({
  numero,
  marchado: false,
  fuera: false,
  ...cambios,
});

describe('qué pase sale al mandar (0106)', () => {
  it('la primera comanda saca el 1.º y deja el 2.º en espera', () => {
    const platos = [plato(1), plato(1), plato(2), plato(2)];
    expect(losPasesQueSalenAlMandar(platos, [], true)).toEqual([1]);
  });

  it('«todo junto» saca todo a la vez', () => {
    const platos = [plato(1), plato(2)];
    expect(losPasesQueSalenAlMandar(platos, [], false)).toEqual([1, 2]);
  });

  it('una mesa que solo pide principales los saca ya: no hay nadie delante', () => {
    expect(losPasesQueSalenAlMandar([plato(2), plato(2)], [], true)).toEqual([2]);
  });

  it('los postres del final salen solos, porque el 1.º y el 2.º ya salieron', () => {
    const platos = [
      plato(1, { salio: true }),
      plato(2, { salio: true }),
      plato(3), // la tarta, recién mandada
    ];
    const pases = [
      pase(1, { marchado: true, fuera: true }),
      pase(2, { marchado: true, fuera: true }),
    ];
    expect(losPasesQueSalenAlMandar(platos, pases, true)).toEqual([3]);
  });

  it('añadir al 2.º que espera no lo marcha: lo marcha el camarero, aunque el 1.º ya saliera', () => {
    // El 1.º salió de cocina, pero la mesa aún se lo está comiendo; piden otro principal.
    const platos = [plato(1, { salio: true }), plato(2), plato(2)];
    const pases = [pase(1, { marchado: true }), pase(2)];
    expect(losPasesQueSalenAlMandar(platos, pases, true, [2])).toEqual([]);
    // Con «todo junto», en cambio, sale todo.
    expect(losPasesQueSalenAlMandar(platos, pases, false, [2])).toEqual([2]);
  });

  it('un postre pedido por adelantado espera, como un 2.º', () => {
    const platos = [plato(1), plato(3)];
    expect(losPasesQueSalenAlMandar(platos, [], true)).toEqual([1]);
  });

  it('un segundo pedido tarde no vuelve a marchar un pase ya marchado', () => {
    const platos = [plato(1, { salio: true }), plato(2), plato(2)];
    const pases = [pase(1, { marchado: true }), pase(2, { marchado: true })];
    expect(losPasesQueSalenAlMandar(platos, pases, true)).toEqual([]);
  });

  it('las bebidas no cuentan: van a la barra', () => {
    expect(losPasesQueSalenAlMandar([bebida(), plato(2)], [], true)).toEqual([2]);
  });
});

describe('cuándo toca marchar: lo dice la cocina al tachar, lo hace la sala', () => {
  const pases = [pase(1, { marchado: true }), pase(2)];

  it('mientras queda algo del 1.º, no toca', () => {
    const platos = [plato(1, { salio: true }), plato(1), plato(2)];
    expect(elPaseQueTocaMarchar(platos, pases)).toBeNull();
  });

  it('al tachar el último del 1.º, toca marchar el 2.º', () => {
    const platos = [plato(1, { salio: true }), plato(1, { salio: true }), plato(2)];
    expect(elPaseQueTocaMarchar(platos, pases)).toBe(2);
  });

  it('un plato del 1.º quitado no hace esperar a la mesa', () => {
    const platos = [plato(1, { salio: true }), plato(1, { quitado: true }), plato(2)];
    expect(elPaseQueTocaMarchar(platos, pases)).toBe(2);
  });

  it('si ya está marchado, no vuelve a tocar', () => {
    const platos = [plato(1, { salio: true }), plato(2)];
    expect(
      elPaseQueTocaMarchar(platos, [pase(1, { marchado: true }), pase(2, { marchado: true })]),
    ).toBeNull();
  });
});

describe('el botón grande dice lo siguiente', () => {
  it('con algo sin mandar: mandar', () => {
    expect(loSiguienteDeLaMesa([plato(1, { mandado: false })], [])).toEqual({ que: 'mandar' });
  });

  it('una bebida sin mandar también se manda (a la barra)', () => {
    expect(loSiguienteDeLaMesa([bebida({ mandado: false })], [])).toEqual({ que: 'mandar' });
  });

  it('con todo el 1.º fuera y el 2.º en espera: marchar el 2.º', () => {
    const platos = [plato(1, { salio: true }), plato(2)];
    expect(loSiguienteDeLaMesa(platos, [pase(1, { marchado: true }), pase(2)])).toEqual({
      que: 'marchar',
      pase: 2,
    });
  });

  it('con el 1.º aún en cocina: cobrar (no hay nada que hacer todavía)', () => {
    const platos = [plato(1), plato(2)];
    expect(loSiguienteDeLaMesa(platos, [pase(1, { marchado: true }), pase(2)])).toEqual({
      que: 'cobrar',
    });
  });

  it('una mesa recién abierta, sin nada: pedir (no «cobrar»)', () => {
    expect(loSiguienteDeLaMesa([], [])).toEqual({ que: 'pedir' });
  });

  it('lo quitado sin mandar no cuenta: la mesa vuelve a estar por pedir', () => {
    expect(loSiguienteDeLaMesa([plato(1, { mandado: false, quitado: true })], [])).toEqual({
      que: 'pedir',
    });
  });

  it('con solo las bebidas servidas: cobrar, como en la barra', () => {
    expect(loSiguienteDeLaMesa([bebida({ mandado: true })], [])).toEqual({ que: 'cobrar' });
  });
});

describe('dónde está la mesa en la pantalla de cocina', () => {
  it('sin platos en cocina, no sale', () => {
    expect(laMesaEnCocina([bebida()], [])).toBe('nada');
    expect(laMesaEnCocina([plato(1, { mandado: false })], [])).toBe('nada');
  });

  it('en marcha, mientras al pase marchado le queda algo', () => {
    expect(laMesaEnCocina([plato(1), plato(2)], [pase(1, { marchado: true }), pase(2)])).toBe(
      'en_marcha',
    );
  });

  it('esperando a que la sala marche, con el 1.º fuera', () => {
    const platos = [plato(1, { salio: true }), plato(2)];
    expect(laMesaEnCocina(platos, [pase(1, { marchado: true, fuera: true }), pase(2)])).toBe(
      'esperando',
    );
  });

  it('fuera, al tachar el último', () => {
    const platos = [plato(1, { salio: true }), plato(2, { salio: true })];
    const pases = [
      pase(1, { marchado: true, fuera: true }),
      pase(2, { marchado: true, fuera: true }),
    ];
    expect(laMesaEnCocina(platos, pases)).toBe('fuera');
  });

  it('«Todo fuera» la saca aunque quede algo sin tachar', () => {
    const platos = [plato(1, { salio: true }), plato(1)];
    expect(laMesaEnCocina(platos, [pase(1, { marchado: true, fuera: true })])).toBe('fuera');
  });

  it('un plato nuevo en un pase ya fuera la devuelve a «En marcha»', () => {
    const platos = [plato(1, { salio: true }), plato(1)];
    expect(laMesaEnCocina(platos, [pase(1, { marchado: true })])).toBe('en_marcha');
  });
});

describe('cómo va la mesa en el plano: los siete estados (0163)', () => {
  const base = {
    loSiguiente: { que: 'cobrar' } as const,
    enCocina: 'fuera' as const,
    conComida: true,
    minutosDesdeLoUltimo: 3,
  };
  const marchar = {
    ...base,
    loSiguiente: { que: 'marchar', pase: 2 } as const,
    enCocina: 'esperando' as const,
  };

  it('sin pedir y sin mandar, en amarillo; han pedido la cuenta con todo servido, cobro', () => {
    expect(comoVaLaMesa({ ...base, loSiguiente: { que: 'pedir' } })).toBe('sin_pedir');
    expect(comoVaLaMesa({ ...base, loSiguiente: { que: 'mandar' } })).toBe('por_mandar');
    expect(comoVaLaMesa({ ...base, pidieronLaCuenta: true })).toBe('para_cobrar');
  });

  it('pagar antes de comer (0171, la A): con cocina por hacer, la cocina manda sobre la cuenta', () => {
    // El segundo sin marchar: sigue en «Marchar P2» (o «P1 listo» antes de los minutos).
    expect(
      comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: 30, pidieronLaCuenta: true }),
    ).toBe('toca_marchar');
    expect(
      comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: 2, pidieronLaCuenta: true }),
    ).toBe('listo');
    // En marcha en cocina o con algo apuntado sin mandar, tampoco pasa a «Cobro».
    expect(comoVaLaMesa({ ...base, enCocina: 'en_marcha', pidieronLaCuenta: true })).toBe('cocina');
    expect(comoVaLaMesa({ ...base, loSiguiente: { que: 'mandar' }, pidieronLaCuenta: true })).toBe(
      'por_mandar',
    );
  });

  it('con algo en marcha en cocina, «cocina», aunque toque marchar otro pase', () => {
    expect(comoVaLaMesa({ ...base, enCocina: 'en_marcha' })).toBe('cocina');
    expect(
      comoVaLaMesa({ ...marchar, enCocina: 'en_marcha', minutosDesdeQueSalioElPase: 30 }),
    ).toBe('cocina');
  });

  it('el pase sale: «listo»; a los minutos del local, «marchar» (y nunca se marcha solo)', () => {
    expect(comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: 3 })).toBe('listo');
    expect(comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: MINUTOS_PARA_MARCHAR - 1 })).toBe(
      'listo',
    );
    expect(comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: MINUTOS_PARA_MARCHAR })).toBe(
      'toca_marchar',
    );
    // 0 es al momento; con 20 del local, a los 15 aún no avisa.
    expect(comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: 0, minutosParaMarchar: 0 })).toBe(
      'toca_marchar',
    );
    expect(
      comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: 15, minutosParaMarchar: 20 }),
    ).toBe('listo');
  });

  it('sin minutos para marchar, el aviso está apagado: sigue «listo» hasta que lo marchan', () => {
    expect(
      comoVaLaMesa({ ...marchar, minutosDesdeQueSalioElPase: 300, minutosParaMarchar: null }),
    ).toBe('listo');
  });

  it('con un pase por marchar no se pide la cuenta sola', () => {
    expect(
      comoVaLaMesa({
        ...marchar,
        minutosDesdeQueSalioElPase: 25,
        minutosParaMarchar: 30,
        minutosDesdeLoUltimo: 25,
        minutosParaLaCuenta: 15,
      }),
    ).toBe('listo');
  });

  it('ha salido todo: «listo» («Todo listo»); a los minutos del local, cobro', () => {
    expect(comoVaLaMesa(base)).toBe('listo');
    expect(comoVaLaMesa({ ...base, minutosDesdeLoUltimo: MINUTOS_PARA_LA_CUENTA - 1 })).toBe(
      'listo',
    );
    expect(comoVaLaMesa({ ...base, minutosDesdeLoUltimo: MINUTOS_PARA_LA_CUENTA })).toBe(
      'para_cobrar',
    );
    expect(comoVaLaMesa({ ...base, minutosDesdeLoUltimo: 20, minutosParaLaCuenta: 30 })).toBe(
      'listo',
    );
  });

  it('solo de beber: «bebidas», en azul, y no pide la cuenta sola', () => {
    expect(
      comoVaLaMesa({ ...base, conComida: false, conBebida: true, minutosDesdeLoUltimo: 90 }),
    ).toBe('bebidas');
  });

  it('con la cocina solo en papel, lo marcado servido por la sala también cuenta (0132)', () => {
    expect(comoVaLaMesa({ ...base, enCocina: 'en_marcha', minutosDesdeLoUltimo: 90 })).toBe(
      'cocina',
    );
    expect(comoVaLaMesa({ ...base, minutosDesdeLoUltimo: 90 })).toBe('para_cobrar');
  });
});

describe('los pases en marcha, con sus platos (0163)', () => {
  it('«P1 · 2/3»: cuenta unidades, no líneas, y lo quitado no cuenta', () => {
    const platos = [
      plato(1, { salio: true, cantidad: 2 }),
      plato(1),
      plato(1, { quitado: true }),
      plato(2),
    ];
    const pases = [pase(1, { marchado: true }), pase(2)];
    expect(losPasesEnMarcha(platos, pases)).toEqual([{ pase: 1, hechos: 2, de: 3 }]);
  });

  it('varios a la vez, cada uno con lo suyo; el que salió entero ya no está', () => {
    const platos = [plato(2), plato(2, { salio: true }), plato(3), plato(1, { salio: true })];
    const pases = [
      pase(1, { marchado: true }),
      pase(2, { marchado: true }),
      pase(3, { marchado: true }),
    ];
    expect(losPasesEnMarcha(platos, pases)).toEqual([
      { pase: 2, hechos: 1, de: 2 },
      { pase: 3, hechos: 0, de: 1 },
    ]);
  });

  it('lo que espera a la sala y lo del «Todo fuera» no está en marcha', () => {
    const platos = [plato(1), plato(2)];
    expect(losPasesEnMarcha(platos, [pase(1, { marchado: true, fuera: true }), pase(2)])).toEqual(
      [],
    );
  });

  it('con «Marcha y pasa», todo es uno: «M/P · 1/3»', () => {
    const platos = [plato(1, { salio: true }), plato(2), plato(PASE_DEL_POSTRE)];
    const pases = [
      pase(1, { marchado: true }),
      pase(2, { marchado: true }),
      pase(PASE_DEL_POSTRE, { marchado: true }),
    ];
    expect(losPasesEnMarcha(platos, pases, false)).toEqual([{ pase: null, hechos: 1, de: 3 }]);
  });

  it('el pase listo es el último que salió de los de delante', () => {
    const platos = [plato(1, { salio: true }), plato(3, { salio: true }), plato(PASE_DEL_POSTRE)];
    const pases = [pase(1, { marchado: true }), pase(3, { marchado: true }), pase(PASE_DEL_POSTRE)];
    expect(elPaseListo(platos, pases, PASE_DEL_POSTRE)).toBe(3);
    expect(elPaseListo(platos, pases, 1)).toBeNull();
  });
});

describe('el retraso pinta de rojo sin cambiar el estado (0163)', () => {
  const ajustes = { tardeMin: 20, nadieTacha: false };
  it('solo en cocina, a partir de los minutos de «tarde»', () => {
    expect(hayRetraso('cocina', 19, ajustes)).toBe(false);
    expect(hayRetraso('cocina', 20, ajustes)).toBe(true);
    expect(hayRetraso('toca_marchar', 90, ajustes)).toBe(false);
    expect(hayRetraso('listo', 90, ajustes)).toBe(false);
  });
  it('con la cocina en papel nadie tacha: no se retrasa', () => {
    expect(hayRetraso('cocina', 90, { tardeMin: 20, nadieTacha: true })).toBe(false);
  });
});

describe('los nombres de los pases (0163)', () => {
  it('P1, P2, P3… y el postre, el 9', () => {
    expect(elNombreDelPase(1)).toBe('P1');
    expect(elNombreDelPase(4)).toBe('P4');
    expect(elNombreDelPase(PASE_DEL_POSTRE)).toBe('Postre');
    expect(elNombreCortoDelPase(PASE_DEL_POSTRE)).toBe('Post.');
  });
});

describe('desde cuándo cuenta la cocina, igual en su tarjeta y en el plano (0116, 0131)', () => {
  it('desde lo primero que llegó, y desde la última marcha si hubo más de una', () => {
    const llega = '2026-11-05T21:00:00Z';
    const otro = '2026-11-05T21:05:00Z';
    const marcha2 = '2026-11-05T21:30:00Z';
    expect(desdeCuandoEnCocina([otro, llega], [llega])).toBe(llega);
    expect(desdeCuandoEnCocina([otro, llega], [llega, marcha2])).toBe(marcha2);
    expect(desdeCuandoEnCocina([], [])).toBeNull();
  });

  it('el color: verde, ámbar a los de aviso y rojo a los de tarde', () => {
    const ajustes = { avisoMin: 10, tardeMin: 20 };
    expect(elColorDelTiempo(9, ajustes)).toBe('en_hora');
    expect(elColorDelTiempo(10, ajustes)).toBe('justo');
    expect(elColorDelTiempo(20, ajustes)).toBe('tarde');
  });
});

describe('si un pase ha salido entero', () => {
  it('sí, con todo tachado', () => {
    expect(elPaseHaSalido([plato(1, { salio: true }), plato(1, { salio: true })], 1)).toBe(true);
  });
  it('no, si queda algo', () => {
    expect(elPaseHaSalido([plato(1, { salio: true }), plato(1)], 1)).toBe(false);
  });
  it('no, si no tiene ni un plato', () => {
    expect(elPaseHaSalido([plato(2)], 1)).toBe(false);
  });
  it('lo quitado no cuenta', () => {
    expect(elPaseHaSalido([plato(1, { salio: true }), plato(1, { quitado: true })], 1)).toBe(true);
  });
});

describe('qué sección es de bebidas', () => {
  it('por su nombre, con o sin acentos ni mayúsculas', () => {
    for (const nombre of [
      'Bebidas',
      'Vinos',
      'CERVEZAS',
      'Cafés e infusiones',
      'Copas',
      'Cócteles',
      'Refrescos y zumos',
    ]) {
      expect(esDeBebidas(nombre), nombre).toBe(true);
    }
  });

  it('y la comida no', () => {
    for (const nombre of ['Entrantes', 'Principales', 'Postres', 'Para picar', 'Arroces']) {
      expect(esDeBebidas(nombre), nombre).toBe(false);
    }
  });
});

describe('en qué pase sale cada sección del menú', () => {
  const seccion = (id: string, orden: number, esPostre = false, esBebida = false) => ({
    id,
    orden,
    esPostre,
    esBebida,
  });

  it('primeros en P1, segundos en P2, el postre en el suyo y la bebida a la barra', () => {
    const pases = losPasesDelMenu([
      seccion('bebida', 3, false, true),
      seccion('primeros', 0),
      seccion('postre', 2, true),
      seccion('segundos', 1),
    ]);
    expect(Object.fromEntries(pases)).toEqual({
      primeros: 1,
      segundos: 2,
      postre: PASE_DEL_POSTRE,
      bebida: null,
    });
  });

  it('un menú de plato único: el plato en P1 y el postre en el suyo', () => {
    const pases = losPasesDelMenu([seccion('plato', 0), seccion('postre', 1, true)]);
    expect(Object.fromEntries(pases)).toEqual({ plato: 1, postre: PASE_DEL_POSTRE });
  });
});

describe('la mesa que paga y se queda (0167)', () => {
  const base = {
    loSiguiente: { que: 'cobrar' } as const,
    enCocina: 'fuera' as const,
    conComida: true,
    minutosDesdeLoUltimo: 3,
  };

  it('pagada y abierta no sale en «Cobro», ni por haberla pedido ni por los minutos', () => {
    expect(comoVaLaMesa({ ...base, pidieronLaCuenta: true, pagada: true })).toBe('listo');
    expect(comoVaLaMesa({ ...base, minutosDesdeLoUltimo: 90, pagada: true })).toBe('listo');
    // Sin pagar, como siempre.
    expect(comoVaLaMesa({ ...base, pidieronLaCuenta: true })).toBe('para_cobrar');
    expect(comoVaLaMesa({ ...base, minutosDesdeLoUltimo: 90 })).toBe('para_cobrar');
  });

  it('pagada, lo demás sigue igual: lo nuevo en cocina es «cocina», y sin mandar, «por mandar»', () => {
    expect(comoVaLaMesa({ ...base, enCocina: 'en_marcha', pagada: true })).toBe('cocina');
    expect(comoVaLaMesa({ ...base, loSiguiente: { que: 'mandar' }, pagada: true })).toBe(
      'por_mandar',
    );
  });

  it('una bebida sin servir se retrasa a los minutos del local, esté como esté, salvo en Cobro', () => {
    expect(MINUTOS_DE_LA_BEBIDA).toBe(5);
    expect(laBebidaSeRetrasa('bebidas', 4)).toBe(false);
    expect(laBebidaSeRetrasa('bebidas', 5)).toBe(true);
    expect(laBebidaSeRetrasa('listo', 7)).toBe(true);
    expect(laBebidaSeRetrasa('bebidas', 7, 10)).toBe(false);
    // Servida, nada que esperar.
    expect(laBebidaSeRetrasa('bebidas', null)).toBe(false);
    // Desde la 0169, también con un pase en cocina o por marchar: la caña espera igual.
    expect(laBebidaSeRetrasa('cocina', 30)).toBe(true);
    expect(laBebidaSeRetrasa('toca_marchar', 30)).toBe(true);
    expect(laBebidaSeRetrasa('por_mandar', 30)).toBe(true);
    // Con la cuenta pedida ya se van; sin pedir no hay bebida.
    expect(laBebidaSeRetrasa('para_cobrar', 30)).toBe(false);
    expect(laBebidaSeRetrasa('sin_pedir', 30)).toBe(false);
  });

  it('«Marchar» que nadie marcha se pone en rojo a los minutos de espera del aviso', () => {
    expect(MINUTOS_DE_ESPERA).toBe(10);
    // El aviso sale a los 10 de salir el P1; a los 20, sin marchar, en rojo.
    expect(laMarchaSeRetrasa('toca_marchar', 19, 10)).toBe(false);
    expect(laMarchaSeRetrasa('toca_marchar', 20, 10)).toBe(true);
    expect(laMarchaSeRetrasa('toca_marchar', 226, 10)).toBe(true);
    // Con el aviso al momento, a los 10 de salir.
    expect(laMarchaSeRetrasa('toca_marchar', 10, 0)).toBe(true);
    // Con 5 de espera, a los 15.
    expect(laMarchaSeRetrasa('toca_marchar', 14, 10, 5)).toBe(false);
    expect(laMarchaSeRetrasa('toca_marchar', 15, 10, 5)).toBe(true);
    // Un local que no quiere el aviso tampoco quiere el rojo; y fuera de «Marchar», nada.
    expect(laMarchaSeRetrasa('toca_marchar', 300, null)).toBe(false);
    expect(laMarchaSeRetrasa('listo', 300, 10)).toBe(false);
    expect(laMarchaSeRetrasa('toca_marchar', null, 10)).toBe(false);
  });
});

describe('por qué se pone roja una mesa (0169)', () => {
  const minutos = { marchar: 10, bebida: 5, espera: 10 };
  const cocina = { tardeMin: 20, nadieTacha: false };
  const nada = {
    minutosSentados: 2,
    minutosSinMandar: null,
    minutosEnCocina: null,
    cocina,
    minutosDesdeQueSalioElPase: null,
    minutosDesdeQueLaPidieron: null,
    minutosSinServir: null,
    minutos,
  };

  it('una mesa que va bien no se pone roja', () => {
    for (const comoVa of [
      'sin_pedir',
      'por_mandar',
      'bebidas',
      'cocina',
      'listo',
      'toca_marchar',
      'para_cobrar',
    ] as const) {
      expect(elRetrasoDeLaMesa({ ...nada, comoVa })).toBeNull();
    }
  });

  it('sentados sin pedir y lo apuntado sin mandar, a los minutos de espera', () => {
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'sin_pedir', minutosSentados: 9 })).toBeNull();
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'sin_pedir', minutosSentados: 10 })).toEqual({
      por: 'pedir',
      minutos: 10,
    });
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'por_mandar', minutosSinMandar: 12 })).toEqual({
      por: 'mandar',
      minutos: 12,
    });
    // Con 15 de espera, a los 12 aún no.
    expect(
      elRetrasoDeLaMesa({
        ...nada,
        comoVa: 'por_mandar',
        minutosSinMandar: 12,
        minutos: { ...minutos, espera: 15 },
      }),
    ).toBeNull();
  });

  it('la cocina, a lo de «tarde»; con la cocina solo en papel, nunca', () => {
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'cocina', minutosEnCocina: 19 })).toBeNull();
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'cocina', minutosEnCocina: 22 })).toEqual({
      por: 'cocina',
      minutos: 22,
    });
    expect(
      elRetrasoDeLaMesa({
        ...nada,
        comoVa: 'cocina',
        minutosEnCocina: 90,
        cocina: { tardeMin: 20, nadieTacha: true },
      }),
    ).toBeNull();
  });

  it('marchar, a la espera después del aviso', () => {
    expect(
      elRetrasoDeLaMesa({ ...nada, comoVa: 'toca_marchar', minutosDesdeQueSalioElPase: 28 }),
    ).toEqual({ por: 'marchar', minutos: 28 });
    expect(
      elRetrasoDeLaMesa({ ...nada, comoVa: 'toca_marchar', minutosDesdeQueSalioElPase: 15 }),
    ).toBeNull();
  });

  it('el cobro solo si la pidieron; el que salta solo a los minutos de acabar no', () => {
    expect(
      elRetrasoDeLaMesa({ ...nada, comoVa: 'para_cobrar', minutosDesdeQueLaPidieron: 11 }),
    ).toEqual({ por: 'cobro', minutos: 11 });
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'para_cobrar' })).toBeNull();
  });

  it('la bebida que no llega dice «bebida», y no «Todo listo» en rojo (la Mesa 4 del 7-dic)', () => {
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'listo', minutosSinServir: 1310 })).toEqual({
      por: 'bebida',
      minutos: 1310,
    });
    expect(
      elRetrasoDeLaMesa({ ...nada, comoVa: 'cocina', minutosEnCocina: 4, minutosSinServir: 7 }),
    ).toEqual({ por: 'bebida', minutos: 7 });
    // En Cobro, no.
    expect(elRetrasoDeLaMesa({ ...nada, comoVa: 'para_cobrar', minutosSinServir: 30 })).toBeNull();
  });

  it('si coinciden, primero lo de su estado y luego la bebida', () => {
    expect(
      elRetrasoDeLaMesa({ ...nada, comoVa: 'cocina', minutosEnCocina: 25, minutosSinServir: 40 }),
    ).toEqual({ por: 'cocina', minutos: 25 });
    expect(
      elRetrasoDeLaMesa({
        ...nada,
        comoVa: 'toca_marchar',
        minutosDesdeQueSalioElPase: 30,
        minutosSinServir: 40,
      }),
    ).toEqual({ por: 'marchar', minutos: 30 });
  });
});

describe('lo que pide atención en la sala (0169)', () => {
  const mesa = { comoVa: 'listo' as const, retraso: false, minutos: 30, efectivo: 0 };

  it('cada mesa pide una cosa, la más importante', () => {
    expect(loQuePideLaMesa(mesa)).toBeNull();
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'toca_marchar' })).toBe('marchar');
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'por_mandar' })).toBe('mandar');
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'sin_pedir' })).toBe('pedir');
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'para_cobrar' })).toBe('cobro');
    // En rojo, «Con retraso», sea lo que sea.
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'para_cobrar', retraso: true })).toBe('retraso');
    // Abierta demasiado (2 h 30 de fábrica, 0170), «A revisar».
    expect(MINUTOS_PARA_REVISAR).toBe(150);
    expect(loQuePideLaMesa({ ...mesa, minutos: 150 })).toBe('a_revisar');
    expect(llevaDemasiado({ minutos: 149 })).toBe(false);
    // **Lo urgente primero** (0171): 2 h 40 y el segundo con retraso, «Con retraso».
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'toca_marchar', retraso: true, minutos: 160 })).toBe(
      'retraso',
    );
  });

  it('cada local pone su tiempo para revisar (0170)', () => {
    // Un local de comidas largas lo sube a 4 h: a las 3 h aún no avisa.
    expect(llevaDemasiado({ minutos: 180 }, 240)).toBe(false);
    expect(llevaDemasiado({ minutos: 240 }, 240)).toBe(true);
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'toca_marchar', minutos: 200 }, 240)).toBe('marchar');
    expect(loQuePideLaMesa({ ...mesa, comoVa: 'toca_marchar', minutos: 200 })).toBe('a_revisar');
    expect(lasHorasParaRevisar(150)).toBe('2 h 30');
    expect(lasHorasParaRevisar(180)).toBe('3 h');
    expect(lasHorasParaRevisar(45)).toBe('45 min');
  });

  it('la entrada y «Ahora» cuentan lo mismo: el efectivo, solo en la caja', () => {
    const sala = [
      mesa,
      { ...mesa, comoVa: 'toca_marchar' as const },
      { ...mesa, comoVa: 'para_cobrar' as const, efectivo: 1 },
      { ...mesa, efectivo: 2 },
      { ...mesa, minutos: 400, efectivo: 1 },
    ];
    // **Cada cuenta, una vez** (0260): la que pide cobro y tiene su efectivo en la caja no son dos.
    expect(cuantoPideLaSala(sala, false)).toBe(3);
    expect(cuantoPideLaSala(sala, true)).toBe(4);
  });

  it('el efectivo que trae un camarero, lo primero en la caja (0260)', () => {
    const conEfectivo = { ...mesa, conEfectivo: true };
    expect(loQuePideLaMesa({ ...conEfectivo, comoVa: 'para_cobrar' })).toBe('efectivo');
    expect(loQuePideLaMesa({ ...conEfectivo, retraso: true, minutos: 400 })).toBe('efectivo');
    expect(loQuePideLaMesa({ ...conEfectivo, tipo: 'para_llevar' })).toBe('efectivo');
  });

  it('la rápida que se quedó sin cerrar otro día no es de ahora: no pide nada ni cuenta (0260)', () => {
    const vieja = { ...mesa, tipo: 'barra', minutos: 4000, retraso: true, deOtroDia: true };
    expect(loQuePideLaMesa(vieja)).toBeNull();
    expect(cuantoPideLaSala([vieja], true)).toBe(0);
  });

  it('la venta rápida del local, pagada y acabada, pide «Entregar»; lo de llevar va en su tablero (0186)', () => {
    const rapida = { ...mesa, tipo: 'barra', pagada: true };
    expect(loQuePideLaMesa(rapida)).toBe('entregar');
    // Sin pagar, o una mesa pagada que sigue comiendo, no.
    expect(loQuePideLaMesa({ ...rapida, pagada: false })).toBeNull();
    expect(loQuePideLaMesa({ ...rapida, tipo: 'mesa' })).toBeNull();
    // Aún en la cocina, nada que hacer; con retraso, lo urgente primero.
    expect(loQuePideLaMesa({ ...rapida, comoVa: 'cocina' })).toBeNull();
    expect(loQuePideLaMesa({ ...rapida, retraso: true })).toBe('retraso');
    // Lo de llevar no pide nada en «Ahora», ni con retraso ni sin cobrar: se sigue en su tablero.
    expect(esDeLlevar('para_llevar')).toBe(true);
    expect(esDeLlevar('reparto')).toBe(true);
    expect(esDeLlevar('barra')).toBe(false);
    expect(loQuePideLaMesa({ ...mesa, tipo: 'para_llevar', retraso: true })).toBeNull();
    expect(loQuePideLaMesa({ ...mesa, tipo: 'reparto', comoVa: 'para_cobrar' })).toBeNull();
    // La entrada lo cuenta igual; el efectivo de lo de llevar, en la caja, sí.
    expect(
      cuantoPideLaSala(
        [rapida, { ...mesa, tipo: 'para_llevar', comoVa: 'por_mandar', efectivo: 1 }],
        true,
      ),
    ).toBe(2);
  });
});

describe('si la cocina lo tiene aún (0186)', () => {
  const nada = { sinMandar: 0, porMarchar: [], enCocina: 0, bebidas: 0 };
  it('en marcha o por marchar, sí; solo bebidas o sin mandar, no', () => {
    expect(laCocinaLoTieneAun({ ...nada, enCocina: 1 })).toBe(true);
    expect(laCocinaLoTieneAun({ ...nada, porMarchar: [{ pase: 2, platos: 1 }] })).toBe(true);
    expect(laCocinaLoTieneAun({ ...nada, bebidas: 2 })).toBe(false);
    expect(laCocinaLoTieneAun({ ...nada, sinMandar: 1 })).toBe(false);
  });
});

describe('lo que queda por servir (0170)', () => {
  const cocina = (pase: number, extra: Partial<PlatoPorServir> = {}): PlatoPorServir => ({
    destino: 'cocina',
    pase,
    mandado: true,
    salio: false,
    quitado: false,
    cantidad: 1,
    ...extra,
  });
  const bebida = (extra: Partial<PlatoPorServir> = {}): PlatoPorServir => ({
    destino: 'barra',
    pase: null,
    mandado: true,
    salio: false,
    quitado: false,
    cantidad: 1,
    ...extra,
  });

  it('el caso de Richi: P1 en cocina, P2 sin marchar, una bebida y algo sin mandar', () => {
    const lo = loQueQuedaPorServir(
      [
        cocina(1, { cantidad: 2 }),
        cocina(2, { cantidad: 3 }),
        bebida(),
        cocina(1, { mandado: false }),
      ],
      [
        { numero: 1, marchado: true, fuera: false },
        { numero: 2, marchado: false, fuera: false },
      ],
    );
    expect(lo).toEqual({
      sinMandar: 1,
      porMarchar: [{ pase: 2, platos: 3 }],
      enCocina: 2,
      bebidas: 1,
    });
    expect(quedaAlgoPorServir(lo)).toBe(true);
    expect(loQueQuedaEnPalabras(lo)).toEqual([
      '1 sin mandar · no han ido a cocina',
      'P2 sin marchar · 3 platos',
      'En cocina · 2 platos',
      '1 bebida sin servir',
    ]);
  });

  it('servido de verdad: lo tachado, «Todo fuera», la bebida que la sala llevó y lo quitado', () => {
    const lo = loQueQuedaPorServir(
      [
        cocina(1, { salio: true }),
        cocina(2),
        bebida({ salio: true, servidoEnSala: true }),
        cocina(1, { quitado: true }),
        { ...bebida(), destino: 'ninguno' },
      ],
      [
        { numero: 1, marchado: true, fuera: false },
        { numero: 2, marchado: true, fuera: true },
      ],
    );
    expect(quedaAlgoPorServir(lo)).toBe(false);
    expect(loQueQuedaEnPalabras(lo)).toEqual([]);
  });

  it('la bebida tachada en la barra aún hay que llevarla (0153)', () => {
    const lo = loQueQuedaPorServir([bebida({ salio: true, cantidad: 2 })], []);
    expect(lo.bebidas).toBe(2);
    expect(loQueQuedaEnPalabras(lo)).toEqual(['2 bebidas sin servir']);
  });

  it('el postre sin marchar se llama «Postre»', () => {
    const lo = loQueQuedaPorServir([cocina(PASE_DEL_POSTRE)], []);
    expect(loQueQuedaEnPalabras(lo)).toEqual(['Postre sin marchar · 1 plato']);
  });
});

describe('la mesa en vivo (0171): la misma cuenta en cualquier instante', () => {
  const T0 = Date.parse('2026-12-08T20:00:00Z');
  const hora = (min: number, seg = 0) => new Date(T0 + min * 60_000 + seg * 1_000).toISOString();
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
  // El 1.º salió entero a las 20:30:20 y el 2.º espera a que lo marchen.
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
    loUltimo: hora(30, 20),
    loUltimoDeCocina: hora(30, 20),
    salioElPase: hora(30, 20),
    laPidieronEn: null,
    sinServirDesde: null,
    bebidaSalioEn: null,
    paseListo: 1,
  };
  const en = (min: number, seg = 0) => T0 + min * 60_000 + seg * 1_000;

  it('los minutos cambian en el segundo exacto en que se cumplen', () => {
    expect(losMinutosDesde(hora(0), en(4, 59))).toBe(4);
    expect(losMinutosDesde(hora(0), en(5))).toBe(5);
    expect(losMinutosDesde(null, en(5))).toBeNull();
    expect(losMinutosDesde(hora(10), en(5))).toBe(0);
  });

  it('«P1 listo», la campana, y a los 10 minutos de salir, «Marchar P2» sin releer nada', () => {
    const recien = laMesaAhora(sabe, local, en(31));
    expect(recien.comoVa).toBe('listo');
    expect(recien.paseListo).toBe(1);
    expect(recien.campana).toBe(true);
    // A los 3 minutos se va la campana.
    expect(laMesaAhora(sabe, local, en(33, 20)).campana).toBe(false);
    // Un segundo antes de los 10 minutos sigue lista; en el segundo 10, toca marchar.
    expect(laMesaAhora(sabe, local, en(40, 19)).comoVa).toBe('listo');
    const toca = laMesaAhora(sabe, local, en(40, 20));
    expect(toca.comoVa).toBe('toca_marchar');
    expect(toca.minutosEnElEstado).toBe(10);
    expect(toca.retrasoPor).toBeNull();
    // Y a los minutos de espera del aviso, en rojo con su porqué.
    expect(laMesaAhora(sabe, local, en(50, 20)).retrasoPor).toEqual({
      por: 'marchar',
      minutos: 20,
    });
  });

  it('piden la cuenta con el 2.º sin marchar: sigue en «Marchar P2» con «Cuenta pedida»', () => {
    const conCuenta = { ...sabe, laPidieronEn: hora(41) };
    const ahora = laMesaAhora(conCuenta, local, en(42));
    expect(ahora.comoVa).toBe('toca_marchar');
    expect(ahora.cuentaPedida).toBe(true);
    expect(ahora.pidieronLaCuenta).toBe(false);
    // Si pagan todo, ya no está pedida (sale «Pagada») y el aviso del segundo sigue.
    const pagada = laMesaAhora({ ...conCuenta, pagada: true }, local, en(42));
    expect(pagada.comoVa).toBe('toca_marchar');
    expect(pagada.cuentaPedida).toBe(false);
    // Con todo servido, «Cobro», y a los minutos de espera, en rojo.
    const servida: LoQueSabeLaMesa = {
      ...conCuenta,
      loSiguiente: { que: 'cobrar' },
      enCocina: 'fuera',
      salioElPase: null,
    };
    expect(laMesaAhora(servida, local, en(42)).comoVa).toBe('para_cobrar');
    expect(laMesaAhora(servida, local, en(51)).retrasoPor).toEqual({ por: 'cobro', minutos: 10 });
  });

  it('es la misma cuenta que hacían el estado, el color y el retraso por separado', () => {
    const enCocina: LoQueSabeLaMesa = {
      ...sabe,
      loSiguiente: { que: 'marchar', pase: 3 },
      enCocina: 'en_marcha',
      enCocinaDesde: hora(31),
    };
    expect(laMesaAhora(enCocina, local, en(40)).colorDelTiempo).toBe(elColorDelTiempo(9, local));
    expect(laMesaAhora(enCocina, local, en(41)).colorDelTiempo).toBe('justo');
    expect(laMesaAhora(enCocina, local, en(51)).retrasoPor).toEqual({ por: 'cocina', minutos: 20 });
    // Con la cocina solo en papel, nadie tacha: sin color ni rojo.
    const enPapel = laMesaAhora(enCocina, { ...local, nadieTacha: true }, en(51));
    expect(enPapel.colorDelTiempo).toBeNull();
    expect(enPapel.retrasoPor).toBeNull();
  });
});
