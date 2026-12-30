import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { elFallo, entrarFichando, losDatos } from './despachador.ts';
import { levantarUnBar, ROSA, SARA, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Quién lo lleva y su dinero** (el reparto del local, entrega 2; decisiones 0253 y 0255), contra la base:
 *
 *   · apagado, no cambia nada; encendido, el comandero sale a repartir con una llave que solo abre lo suyo
 *   · al salir, cada pedido lleva **su ticket en la bolsa**, uno solo, y desde ahí no se cambia
 *   · en la puerta: el efectivo queda a su nombre y la tarjeta y el Bizum se cobran; **el mismo ticket**
 *   · la caja lo recibe junto: el cajón cuadra con su cambio, y lo que falta queda apuntado
 *   · lo que no se entrega vuelve: se envía otra vez con su ticket, o se anula con una rectificativa
 *   · el almacén baja una vez, al cobrar, como siempre
 */
let bar: UnBar;
let movil: string;
let sara: string;

const comandero = async (quien = SARA) => {
  const { llave } = losDatos<{ llave: string }>(
    await bar.api.ejecutar(null, 'vincular_con_codigo', {
      codigo: (
        await bar.hacerEnLaCaja<{ codigo: string }>('sacar_codigo_para_vincular', {
          funcion: 'comandero',
          nombre: `Móvil ${crypto.randomUUID().slice(0, 4)}`,
          persona_id: await bar.base.personaPorCorreo(quien),
        })
      ).codigo,
    }),
  );
  return llave;
};
let caja: string;
const conPin = async (llave: string, quien: string) =>
  tokenDelAparato(
    losDatos<{ turno: string }>(
      await entrarFichando(bar.api, llave, bar.base.pinDe(quien, 'bar-centro'), caja),
    ).turno,
    llave,
  );
/** «Lo llevo yo»: el token con la llave del reparto. */
const aRepartir = async (llave = movil, quien = SARA) =>
  tokenDelAparato(
    losDatos<{ turno: string }>(
      await bar.api.ejecutar(await conPin(llave, quien), 'empezar_el_reparto', {}),
    ).turno,
    llave,
  );

/** Un pedido a domicilio, mandado a la cocina. */
async function aDomicilio(platos: readonly [string, number][], nombre = 'Marta'): Promise<string> {
  const cuenta = crypto.randomUUID();
  await bar.hacerEnLaCaja('abrir_mesa', {
    cuenta_id: cuenta,
    tipo: 'para_llevar',
    nombre,
    entrega: {
      como: 'domicilio',
      telefono: '600111222',
      direccion: 'Calle de Alcalá, 100',
      piso: '3.º B',
      forma_prevista: 'efectivo',
    },
  });
  await bar.hacerEnLaCaja('mandar_a_cocina', {
    cuenta_id: cuenta,
    platos: platos.map(([p, cantidad]) => ({
      id: crypto.randomUUID(),
      plato_id: bar.plato[p],
      cantidad,
    })),
  });
  return cuenta;
}

const losTickets = (cuenta: string) =>
  bar.comoDuena<{ id: string; tipo: string; total: number }>(
    `select d.id::text as id, d.tipo, d.total
       from facturacion.ticket_del_reparto t join facturacion.documento d on d.id = t.documento_id
      where t.cuenta_id = $1`,
    [cuenta],
  );
/** Los tickets que han salido por la impresora. */
const losPapeles = async () =>
  (
    await bar.comoDuena<{ papel: unknown }>(
      `select papel from estook.trabajo_de_impresion where tipo = 'ticket' order by creado_en`,
    )
  ).map((t) => JSON.stringify(t.papel));
const cuantosDocumentos = async () =>
  (await bar.comoDuena<{ n: number }>('select count(*)::int as n from facturacion.documento'))[0]
    ?.n;
const elCajon = async () =>
  (await bar.leerEnLaCaja<{ caja: { deberiaHaber: number } | null }>('como_va_la_caja')) as {
    caja?: { deberiaHaber: number };
    deberiaHaber?: number;
  };
const deberiaHaber = async () => {
  const c = await elCajon();
  return c.caja?.deberiaHaber ?? c.deberiaHaber ?? -1;
};
interface Persona {
  salidaId: string;
  nombre: string;
  enLaCalle: number;
  cambio: number;
  porDar: number;
  tieneQueEntregar: number;
}
interface Pedido {
  cuentaId: string;
  listo: boolean;
  reparto: {
    nombre: string;
    importeCentimos: number;
    entregadoEn: string | null;
    porTraer: boolean;
    noEntregado: { motivo: string } | null;
  } | null;
}
const tablero = () =>
  bar.leerEnLaCaja<{
    apuntaElReparto: boolean;
    gente: Persona[];
    enMarcha: Pedido[];
    listos: Pedido[];
    salieron: Pedido[];
  }>('lo_de_llevar');

beforeAll(async () => {
  bar = await levantarUnBar();
  // La llave de la caja, para fichar a quien entra en un comandero.
  const token = await bar.enLaCaja();
  caja = token.split('.').at(-1) ?? '';
  await bar.hacerEnLaCaja('guardar_impresora', {
    nombre: 'Caja',
    modelo: 'Epson TM-T20III',
    direccion: '192.168.77.31:9100',
    imprime: ['caja'],
    tiene_cajon: true,
  });
  movil = await comandero();
  sara = await bar.base.personaPorCorreo(SARA);
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('apagado, Para llevar es el de siempre', () => {
  it('nadie sale a repartir, y no nace ningún ticket antes de cobrar', async () => {
    const cuenta = await aDomicilio([['Hamburguesa', 1]]);
    const con = await conPin(movil, SARA);
    expect(elFallo(await bar.api.ejecutar(con, 'empezar_el_reparto', {}))).toBe('faltan_datos');
    expect(elFallo(await bar.api.ejecutar(con, 'salir_a_repartir', { cuentas: [cuenta] }))).toBe(
      'faltan_datos',
    );
    expect(await losTickets(cuenta)).toEqual([]);
    expect(await tablero()).toMatchObject({ apuntaElReparto: false, gente: [] });
    await bar.cobrar(cuenta, { importe: 1100, forma: 'tarjeta' });
    expect(await losTickets(cuenta)).toEqual([]);
  });

  it('se enciende en Ajustes › Reparto', async () => {
    await bar.hacerEnLaCaja('guardar_el_reparto', {
      minutos_de_reparto: 20,
      apuntar_el_reparto: true,
    });
    expect(await bar.leerEnLaCaja('el_reparto')).toMatchObject({ apuntarElReparto: true });
    expect((await tablero()).apuntaElReparto).toBe(true);
  });
});

describe('un camarero, con la cocina en pantalla', () => {
  it('da por listo un pedido para llevar y lo entrega, aunque la cocina no lo haya tachado', async () => {
    const con = await conPin(movil, SARA);
    const listo = await aDomicilio([['Hamburguesa', 1]]);
    losDatos(await bar.api.ejecutar(con, 'listo_para_llevar', { cuenta_id: listo }));
    await bar.cobrar(listo, { importe: 1100, forma: 'tarjeta' });
    const sinTachar = await aDomicilio([['Hamburguesa', 1]]);
    await bar.cobrar(sinTachar, { importe: 1100, forma: 'tarjeta' });
    losDatos(
      await bar.api.ejecutar(con, 'entregar_el_pedido', {
        cuenta_id: sinTachar,
        aunque_la_cocina_no_haya_acabado: true,
      }),
    );
  });
});

describe('sale, cobra en la puerta y trae el dinero', () => {
  it('de principio a fin: tres pedidos, uno en efectivo, otro con tarjeta y otro con Bizum', async () => {
    const [uno, dos, tres] = [
      await aDomicilio([['Hamburguesa', 2]], 'Marta'),
      await aDomicilio([['Hamburguesa', 1]], 'Jorge'),
      await aDomicilio([['Hamburguesa', 1]], 'Nuria'),
    ];
    const carne = await bar.hay('Carne');
    const enElCajon = await deberiaHaber();
    const antes = (await losPapeles()).length;
    const deSara = await aRepartir();

    // Coge los tres, con 20 € de cambio.
    expect(
      losDatos(
        await bar.api.ejecutar(deSara, 'salir_a_repartir', {
          cuentas: [uno, dos, tres],
          cambio: 2000,
        }),
      ),
    ).toMatchObject({ salen: 3, yaLosLleva: [], nombre: 'Sara', cajonAbierto: false });
    const enLaCalle = await tablero();
    expect(enLaCalle.gente).toMatchObject([
      { nombre: 'Sara', enLaCalle: 3, cambio: 2000, porDar: 2000, tieneQueEntregar: 2000 },
    ]);
    // Salir los da por listos, y cada uno lleva su ticket: con la calle, y sin cobrar.
    expect(enLaCalle.listos.filter((p) => p.reparto?.nombre === 'Sara')).toHaveLength(3);
    const [ticket] = await losTickets(uno);
    expect(ticket).toMatchObject({ tipo: 'F2', total: 2200 });
    const papeles = (await losPapeles()).slice(antes);
    expect(papeles).toHaveLength(3);
    const papel = papeles.find((p) => p.includes('Marta')) ?? '';
    for (const dice of ['CALLE DE ALCALÁ, 100', '3.º B', '600111222', 'COBRAR']) {
      expect(papel).toContain(dice);
    }
    // El cambio ya está fuera del cajón, y el almacén no ha bajado: aún no se ha cobrado.
    expect(await deberiaHaber()).toBe(enElCajon - 2000);
    expect(await bar.hay('Carne')).toBe(carne);

    // La caja se lo da: abre el cajón, y no se apunta otra vez.
    const suya = enLaCalle.gente[0]?.salidaId;
    expect(await bar.hacerEnLaCaja('dar_el_cambio', { salida_id: suya })).toMatchObject({
      importe: 2000,
    });
    expect(await deberiaHaber()).toBe(enElCajon - 2000);

    // En la puerta. El móvil lo ve, y nada más que lo suyo.
    const mio = losDatos<{ enLaCalle: Pedido[]; formas: string[]; lleva: Persona }>(
      await bar.api.consultar(deSara, 'mi_reparto', {}),
    );
    expect(mio.enLaCalle).toHaveLength(3);
    expect(mio.formas).toEqual(['efectivo', 'tarjeta', 'bizum']);
    const documentos = await cuantosDocumentos();
    const entregar = (cuenta: string, forma: string, cobro = crypto.randomUUID()) =>
      bar.api.ejecutar(deSara, 'entregar_en_la_puerta', {
        cuenta_id: cuenta,
        cobro_id: cobro,
        forma,
      });
    losDatos(await entregar(uno, 'efectivo'));
    losDatos(await entregar(dos, 'tarjeta'));
    losDatos(await entregar(tres, 'bizum'));
    // Repetido, no cobra dos veces.
    expect(losDatos(await entregar(dos, 'tarjeta'))).toEqual({ yaEstaba: true });
    // **Ningún documento nuevo**: el cobro se une al ticket de la bolsa.
    expect(await cuantosDocumentos()).toBe(documentos);
    expect(
      await bar.comoDuena(
        `select c.importe, c.cobrado_por::text as por, c.documento_id::text as documento
           from estook.cobro c where c.cuenta_id = $1`,
        [dos],
      ),
    ).toEqual([{ importe: 1100, por: sara, documento: (await losTickets(dos))[0]?.id }]);
    // Lo de la tarjeta y el Bizum ya bajó del almacén; el efectivo, al recibirlo.
    expect(await bar.hay('Carne')).toBe(carne - 400);
    expect(await deberiaHaber()).toBe(enElCajon - 2000);

    // Vuelve: 22,00 € y sus 20,00 €.
    expect(await bar.leerEnLaCaja('como_va_la_caja')).toMatchObject({
      porTraer: [{ nombre: 'Sara', importe: 4200 }],
    });
    // Viene de camino: no es «efectivo por cobrar» que alguien haya dejado en la caja, ni en la campana ni
    // en la pantalla del PIN.
    const plano = JSON.stringify(await bar.leerEnLaCaja('el_plano'));
    expect(plano).toContain(uno);
    expect(plano).not.toContain('"enEfectivo":2200');
    const latido = losDatos<{ cobrosPendientes: unknown[] }>(
      await bar.api.ejecutar(null, 'latir_el_aparato', { llave: caja, version: 'prueba' }),
    );
    expect(latido.cobrosPendientes).toEqual([]);
    const alVolver = await tablero();
    expect(alVolver.gente).toMatchObject([{ enLaCalle: 0, tieneQueEntregar: 4200 }]);
    expect(alVolver.salieron.find((p) => p.cuentaId === uno)?.reparto?.porTraer).toBe(true);
    expect(
      await bar.hacerEnLaCaja('recibir_el_reparto', { salida_id: suya, tiene_que: 4200 }),
    ).toMatchObject({ nombre: 'Sara', entregado: 4200, diferencia: 0 });
    expect(await deberiaHaber()).toBe(enElCajon + 2200);
    expect(await bar.hay('Carne')).toBe(carne - 800);
    expect(await cuantosDocumentos()).toBe(documentos);
    expect((await tablero()).gente).toEqual([]);
    // Su llave murió con el dinero entregado.
    expect(elFallo(await bar.api.consultar(deSara, 'mi_reparto', {}))).toBe('sin_sesion');
    // Los movimientos dicen de quién son, sin «de Rosa».
    const lineas = JSON.stringify(await bar.leerEnLaCaja('como_va_la_caja'));
    expect(lineas).toContain('Cambio · Sara');
  });

  it('si no cuadra, el cajón se queda con lo que hay y la diferencia, a su nombre', async () => {
    const cuenta = await aDomicilio([['Hamburguesa', 1]]);
    const antes = await deberiaHaber();
    // Lo saca la caja, para quien va sin móvil: el cajón se abre ahí.
    await bar.hacerEnLaCaja('salir_a_repartir', {
      cuentas: [cuenta],
      persona_id: sara,
      cambio: 1000,
    });
    const [ella] = (await tablero()).gente;
    expect(ella).toMatchObject({ porDar: 0, cambio: 1000 });
    // «Corregir el cambio»: salió con 15 €.
    await bar.hacerEnLaCaja('apuntar_el_cambio', {
      que: 'corregir',
      importe: 1500,
      persona_id: sara,
    });
    expect(await deberiaHaber()).toBe(antes - 1500);
    const recibir = (entrada: Record<string, unknown>) =>
      bar.enLaCaja().then((t) => bar.api.ejecutar(t, 'recibir_el_reparto', entrada));
    // Con pedidos en la calle no se recibe.
    expect(elFallo(await recibir({ salida_id: ella?.salidaId, tiene_que: 1500 }))).toBe(
      'faltan_datos',
    );
    await bar.hacerEnLaCaja('entregar_en_la_puerta', {
      cuenta_id: cuenta,
      cobro_id: crypto.randomUUID(),
      forma: 'efectivo',
    });
    // La pantalla decía otra cosa: no se recibe a ciegas.
    expect(elFallo(await recibir({ salida_id: ella?.salidaId, tiene_que: 1500 }))).toBe(
      'lo_cambio_otra_persona',
    );
    expect(
      losDatos(await recibir({ salida_id: ella?.salidaId, tiene_que: 2600, contado: 2550 })),
    ).toMatchObject({ entregado: 2550, diferencia: -50, cajonAbierto: true });
    expect(await deberiaHaber()).toBe(antes + 1100 - 50);
    expect(JSON.stringify(await bar.leerEnLaCaja('como_va_la_caja'))).toContain('Falta · Sara');
  });

  it('dos que cogen el mismo: gana el primero, y sale un solo ticket', async () => {
    const cuenta = await aDomicilio([['Hamburguesa', 1]]);
    const otro = await aDomicilio([['Hamburguesa', 1]]);
    const deSara = await aRepartir();
    losDatos(await bar.api.ejecutar(deSara, 'salir_a_repartir', { cuentas: [cuenta] }));
    const deRosa = await aRepartir(await comandero(ROSA), ROSA);
    expect(elFallo(await bar.api.ejecutar(deRosa, 'salir_a_repartir', { cuentas: [cuenta] }))).toBe(
      'ya_hecho',
    );
    expect(
      losDatos(await bar.api.ejecutar(deRosa, 'salir_a_repartir', { cuentas: [cuenta, otro] })),
    ).toMatchObject({ salen: 1, yaLosLleva: [{ cuentaId: cuenta, quien: 'Sara' }] });
    expect(await losTickets(cuenta)).toHaveLength(1);
    // Rosa no entrega lo de Sara.
    expect(
      elFallo(
        await bar.api.ejecutar(deRosa, 'entregar_en_la_puerta', {
          cuenta_id: cuenta,
          cobro_id: crypto.randomUUID(),
          forma: 'efectivo',
        }),
      ),
    ).toBe('sin_permiso');
    // «Que lo lleve otro», desde la caja: con el mismo ticket.
    await bar.hacerEnLaCaja('salir_a_repartir', {
      cuentas: [cuenta],
      persona_id: await bar.base.personaPorCorreo(ROSA),
      aunque_lo_lleve_otro: true,
    });
    expect(await losTickets(cuenta)).toHaveLength(1);
    expect((await tablero()).listos.find((p) => p.cuentaId === cuenta)?.reparto?.nombre).toBe(
      'Rosa',
    );
    // Sara ya no lleva nada: vuelve a ser comandero.
    expect(losDatos(await bar.api.ejecutar(deSara, 'acabar_el_reparto', {}))).toEqual({
      acabado: true,
    });
    // Rosa entrega con tarjeta los dos, y también acaba.
    for (const c of [cuenta, otro]) {
      losDatos(
        await bar.api.ejecutar(deRosa, 'entregar_en_la_puerta', {
          cuenta_id: c,
          cobro_id: crypto.randomUUID(),
          forma: 'tarjeta',
        }),
      );
    }
    expect(losDatos(await bar.api.ejecutar(deRosa, 'acabar_el_reparto', {}))).toEqual({
      acabado: true,
    });
  });
});

describe('la llave del reparto', () => {
  it('no abre nada más que lo suyo, y no acaba con dinero encima', async () => {
    const cuenta = await aDomicilio([['Hamburguesa', 1]]);
    const deSara = await aRepartir();
    losDatos(
      await bar.api.ejecutar(deSara, 'salir_a_repartir', { cuentas: [cuenta], cambio: 500 }),
    );
    for (const que of ['lo_de_llevar', 'la_sala', 'mis_tickets', 'como_va_la_caja']) {
      expect(['sin_permiso', 'no_existe'], que).toContain(
        elFallo(await bar.api.consultar(deSara, que, {})),
      );
    }
    expect(
      elFallo(
        await bar.api.ejecutar(deSara, 'cobrar', {
          cobro_id: crypto.randomUUID(),
          cuenta_id: cuenta,
          que: 'toda',
          importe: 1100,
          pagos: [{ forma: 'tarjeta', importe: 1100 }],
        }),
      ),
    ).toBe('sin_permiso');
    expect(losDatos(await bar.api.ejecutar(deSara, 'acabar_el_reparto', {}))).toEqual({
      acabado: false,
    });
    // Entrar otra vez con el PIN en el mismo móvil no le quita el reparto.
    await conPin(movil, SARA);
    losDatos(
      await bar.api.ejecutar(
        deSara,
        'entregar_en_la_puerta',
        { cuenta_id: cuenta, cobro_id: crypto.randomUUID(), forma: 'efectivo' },
        crypto.randomUUID(),
        // Lo marcó hace diez minutos, sin cobertura.
        { hechoHaceMs: 10 * 60_000 },
      ),
    );
    const [ella] = (await tablero()).gente;
    expect(ella?.tieneQueEntregar).toBe(1600);
    await bar.hacerEnLaCaja('recibir_el_reparto', {
      salida_id: ella?.salidaId,
      tiene_que: 1600,
    });
  });
});

describe('lo que ya ha salido', () => {
  let cuenta: string;
  let linea: string;

  beforeAll(async () => {
    cuenta = await aDomicilio([
      ['Hamburguesa', 1],
      ['Caña', 1],
    ]);
    await bar.hacerEnLaCaja('salir_a_repartir', { cuentas: [cuenta], persona_id: sara });
    linea =
      (
        await bar.comoDuena<{ id: string }>(
          `select id::text as id from estook.linea_de_cuenta where cuenta_id = $1 and nombre = 'Caña'`,
          [cuenta],
        )
      )[0]?.id ?? '';
  });

  it('no se cambia, no se parte y no se anula por fuera', async () => {
    const token = await bar.enLaCaja();
    const no = async (nombre: string, entrada: unknown) => {
      expect(elFallo(await bar.api.ejecutar(token, nombre, entrada)), nombre).toBe('faltan_datos');
    };
    await no('mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [{ id: crypto.randomUUID(), plato_id: bar.plato['Caña'] }],
    });
    await no('quitar_plato', { linea_id: linea, motivo: 'No lo quiere' });
    await no('anular_mesa', { cuenta_id: cuenta, motivo: 'Error' });
    await no('cobrar', {
      cobro_id: crypto.randomUUID(),
      cuenta_id: cuenta,
      que: 'parte',
      parte: 1,
      de: 2,
      importe: 660,
      pagos: [{ forma: 'tarjeta', importe: 660 }],
    });
    // Ni su ticket se corrige desde Tickets, con el pedido en la calle.
    const [ticket] = await losTickets(cuenta);
    await no('devolver_el_documento', {
      documento_id: ticket?.id,
      que: 'todo',
      motivo: 'otro',
      detalle: 'x',
    });
  });

  it('vuelve sin entregar, y se envía otra vez con el mismo ticket', async () => {
    await bar.hacerEnLaCaja('no_se_entrego', { cuenta_id: cuenta, motivo: 'no_contesta' });
    const t = await tablero();
    expect(t.listos.find((p) => p.cuentaId === cuenta)?.reparto?.noEntregado).toMatchObject({
      motivo: 'no_contesta',
    });
    // Sin nada en la calle ni dinero, ya no está en la caja.
    await bar.hacerEnLaCaja('volver_a_enviarlo', { cuenta_id: cuenta });
    expect((await tablero()).listos.find((p) => p.cuentaId === cuenta)?.reparto).toBeNull();
    await bar.hacerEnLaCaja('salir_a_repartir', { cuentas: [cuenta], persona_id: sara });
    expect(await losTickets(cuenta)).toHaveLength(1);
  });

  it('o se anula: su ticket se corrige con una rectificativa y lo hecho va a merma', async () => {
    await bar.hacerEnLaCaja('no_se_entrego', { cuenta_id: cuenta, motivo: 'no_lo_quiere' });
    const carne = await bar.hay('Carne');
    const cerveza = await bar.hay('Cerveza');
    const cajon = await deberiaHaber();
    const [plato] = await bar.comoDuena<{ id: string }>(
      `select id::text as id from estook.linea_de_cuenta where cuenta_id = $1 and nombre = 'Hamburguesa'`,
      [cuenta],
    );
    await bar.hacerEnLaCaja('anular_lo_no_entregado', {
      cuenta_id: cuenta,
      hechas: [
        { linea_id: plato?.id, cuantas: 1 },
        { linea_id: linea, cuantas: 0 },
      ],
    });
    const [ticket] = await losTickets(cuenta);
    expect(
      await bar.comoDuena(
        `select d.tipo, d.total from facturacion.documento d
           join facturacion.rectificacion r on r.rectificativa_id = d.id where r.documento_id = $1`,
        [ticket?.id],
      ),
    ).toEqual([{ tipo: 'R5', total: -1320 }]);
    // La hamburguesa se tira; la caña, no. Y del cajón no sale nada: nunca se cobró.
    expect(await bar.hay('Carne')).toBe(carne - 200);
    expect(await bar.hay('Cerveza')).toBe(cerveza);
    expect(await deberiaHaber()).toBe(cajon);
    const t = await tablero();
    expect([...t.listos, ...t.enMarcha].some((p) => p.cuentaId === cuenta)).toBe(false);
  });

  it('«No está entregado» lo deshace mientras el dinero no haya llegado', async () => {
    const otra = await aDomicilio([['Hamburguesa', 1]]);
    await bar.hacerEnLaCaja('salir_a_repartir', { cuentas: [otra], persona_id: sara });
    await bar.hacerEnLaCaja('entregar_en_la_puerta', {
      cuenta_id: otra,
      cobro_id: crypto.randomUUID(),
      forma: 'efectivo',
    });
    await bar.hacerEnLaCaja('deshacer_la_entrega', { cuenta_id: otra });
    expect((await tablero()).gente).toMatchObject([{ enLaCalle: 1, tieneQueEntregar: 0 }]);
    // Entregado con tarjeta, ya es un cobro.
    await bar.hacerEnLaCaja('entregar_en_la_puerta', {
      cuenta_id: otra,
      cobro_id: crypto.randomUUID(),
      forma: 'tarjeta',
    });
    expect(
      elFallo(
        await bar.api.ejecutar(await bar.enLaCaja(), 'deshacer_la_entrega', { cuenta_id: otra }),
      ),
    ).toBe('faltan_datos');
  });

  it('uno ya pagado sale sin ticket nuevo ni dinero, y se entrega', async () => {
    const pagado = await aDomicilio([['Hamburguesa', 1]]);
    await bar.cobrar(pagado, { importe: 1100, forma: 'tarjeta' });
    const documentos = await cuantosDocumentos();
    await bar.hacerEnLaCaja('salir_a_repartir', { cuentas: [pagado], persona_id: sara });
    await bar.hacerEnLaCaja('entregar_en_la_puerta', {
      cuenta_id: pagado,
      cobro_id: crypto.randomUUID(),
      forma: 'efectivo',
    });
    expect(await cuantosDocumentos()).toBe(documentos);
    expect((await tablero()).gente).toEqual([]);
  });

  /**
   * Un ticket que sale antes de cobrarse no puede descuadrar nada de lo que se cuenta por tickets (la gestoría,
   * lo gastado de verdad) ni de lo que se cuenta por cobros (las ventas, el cierre): sin nadie en la calle ni
   * dinero por traer, **lo emitido es lo cobrado**, con lo entregado, lo que volvió y lo anulado de arriba.
   */
  it('al acabar, lo emitido es justo lo cobrado, y ningún cobro se queda sin su ticket', async () => {
    for (const p of (await tablero()).listos.filter((x) => x.reparto === null)) {
      await bar.hacerEnLaCaja('salir_a_repartir', { cuentas: [p.cuentaId], persona_id: sara });
      await bar.hacerEnLaCaja('entregar_en_la_puerta', {
        cuenta_id: p.cuentaId,
        cobro_id: crypto.randomUUID(),
        forma: 'bizum',
      });
    }
    const [suma] = await bar.comoDuena<{ emitido: number; cobrado: number; sin: number }>(
      `select (select sum(total)::int from facturacion.documento where tipo in ('F2', 'R5')) as emitido,
              (select sum(importe - descuento)::int from estook.cobro) as cobrado,
              (select count(*)::int from estook.cobro where documento_id is null) as sin`,
    );
    expect(suma?.emitido).toBeGreaterThan(0);
    expect(suma?.emitido).toBe(suma?.cobrado);
    expect(suma?.sin).toBe(0);
    const caja = await bar.leerEnLaCaja<{ porTraer: unknown[] }>('como_va_la_caja');
    expect(caja.porTraer).toEqual([]);
  });
});
