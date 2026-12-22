import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { liberarAlCobrar, servirLaMesa } from './la-mesa-servida.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

// Cada prueba cobra varias veces, con su ticket: con toda la batería a la vez, 5 s no llegan.
vi.setConfig({ testTimeout: 30_000 });

/**
 * **La mesa que paga y se queda** (decisión 0167, migración 0154; Richi, 6-dic: «desacoplar el cobro
 * de una mesa de su liberación, como los TPV profesionales»), contra la base y el Verifacti de mentira:
 *
 *   · se cobra una caña de cuatro y la mesa sigue; luego las otras tres, y no una más
 *   · pagada entera sin liberar: sigue abierta, sin «Cobro», y lo nuevo es otra ronda que se cobra
 *     aparte (también a partes), sin volver a cobrar ni a poner en un ticket lo ya pagado
 *   · un importe a cuenta, la cuenta con lo pagado restado, y el resto
 *   · liberar con algo por cobrar no se puede; liberar una mesa pagada no hace ningún ticket
 *   · lo cobrado no se quita, ni se junta con otra mesa, ni la base deja cobrar de más
 *   · lo que no se ha mandado no se cobra en sala; en la barra, todo, como siempre
 *   · la bebida que no llega pone la mesa en rojo
 *   · «Marchar» que nadie marcha, también (7-dic)
 *   · la cuenta sale en papel: por la impresora del aparato o la de la caja; sin ninguna, lo dice (0170)
 *   · un solo rojo, con su porqué: sin pedir, sin mandar, la cuenta pedida sin cobrar y la bebida
 *     sin servir aunque haya comida; los minutos de espera, en los ajustes (0169)
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
/** El reloj de la API: la bebida que no llega se mira unos minutos después. */
let adelanto = 0;
const verifacti = verifactiDeMentira();
const motor = pdfDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let rosaEnEstook: string;
const plato: Record<string, string> = {};
const mesas: string[] = [];

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

interface Cobrado {
  readonly queda: number;
  readonly liberada: boolean;
  readonly pagada: boolean;
  readonly documentoId: string;
  readonly cobroId: string;
}

async function abrir(mesa: number): Promise<string> {
  const cuenta = crypto.randomUUID();
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', {
      cuenta_id: cuenta,
      mesa_id: mesas[mesa],
      personas: 2,
    }),
  );
  return cuenta;
}

/** Lo pide y lo manda, como el botón «Mandar» del TPV. Devuelve el id de cada línea. */
async function mandar(
  cuenta: string,
  platos: readonly { nombre: string; cantidad?: number }[],
): Promise<string[]> {
  const ids = platos.map(() => crypto.randomUUID());
  losDatos(
    await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: platos.map((p, i) => ({
        id: ids[i],
        plato_id: plato[p.nombre],
        ...(p.nombre === 'Caña' ? { destino: 'barra' } : { pase: 1 }),
        ...(p.cantidad === undefined ? {} : { cantidad: p.cantidad }),
      })),
    }),
  );
  return ids;
}

const cobrar = async (entrada: Record<string, unknown>) =>
  api.ejecutar(await enLaCaja(ROSA), 'cobrar', {
    cobro_id: crypto.randomUUID(),
    ...entrada,
    pagos: [{ forma: 'tarjeta', importe: entrada['importe'] }],
  });

/** La mesa ha comido y se cobra (0170: con algo por servir, no se libera sola). */
const cobrarLoComido = async (entrada: { cuenta_id: string } & Record<string, unknown>) => {
  await servirLaMesa(base, entrada.cuenta_id);
  return cobrar(entrada);
};

/** «Liberar mesa después del cobro» como lo tenía el local al empezar: desmarcado de fábrica. */
let deFabrica: boolean | undefined;

const laMesa = async (cuenta: string) =>
  losDatos<{
    abierta: boolean;
    cobrado: {
      importe: number;
      lineas: string[];
      unidades: Record<string, number>;
      partes: { de: number; pagadas: number[] } | null;
      ronda: { importe: number; como: string };
    };
  }>(await api.consultar(await enLaCaja(SARA), 'la_mesa', { cuenta_id: cuenta }));

interface CuentaDelPlano {
  cuentaId: string;
  comoVa: string;
  pagada: boolean;
  pagadoCentimos: number;
  pendienteCentimos: number;
  totalCentimos: number;
  minutosEnElEstado: number | null;
  retraso: boolean;
  retrasoPor: { por: string; minutos: number } | null;
  pidieronLaCuenta: boolean;
}
async function enElPlano(cuenta: string): Promise<CuentaDelPlano | undefined> {
  const plano = losDatos<{ zonas: { mesas: { cuenta: CuentaDelPlano | null }[] }[] }>(
    await api.consultar(await enLaCaja(SARA), 'el_plano', {}),
  );
  return plano.zonas
    .flatMap((z) => z.mesas.map((m) => m.cuenta))
    .find((c): c is CuentaDelPlano => c?.cuentaId === cuenta);
}

/** Lo que sale en la cuenta de papel: «Izquierda|derecha». */
async function laCuentaEnPapel(cuenta: string): Promise<string[]> {
  losDatos(await api.ejecutar(await enLaCaja(SARA), 'imprimir_la_cuenta', { cuenta_id: cuenta }));
  const [fila] = await comoDuena<{
    papel: { piezas: { texto?: string; izquierda?: string; derecha?: string }[] };
  }>(
    `select papel from estook.trabajo_de_impresion
      where cuenta_id = $1 and tipo = 'precuenta' order by creado_en desc limit 1`,
    [cuenta],
  );
  return (fila?.papel.piezas ?? []).flatMap((x) =>
    x.texto !== undefined
      ? [x.texto]
      : x.izquierda !== undefined
        ? [`${x.izquierda}|${x.derecha ?? ''}`]
        : [],
  );
}

const losTickets = async (cuenta: string) =>
  comoDuena<{ lineas: { nombre: string; cantidad: number; importe?: number }[]; total: number }>(
    `select d.lineas, d.total from facturacion.documento d join estook.cobro c on c.documento_id = d.id
      where c.cuenta_id = $1 order by c.cobrado_en, d.preparado_en`,
    [cuenta],
  );

const cuantosDocumentos = async () =>
  (
    await comoDuena<{ n: number }>(
      `select count(*)::int as n from facturacion.documento where local_id = $1`,
      [barCentro],
    )
  )[0]?.n ?? 0;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifacti,
    pdf: motor,
    ahora: () => new Date(Date.now() + adelanto),
  });
  barCentro = await base.localPorCodigo('bar-centro');

  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const entrada = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(entrada.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosaEnEstook, 'poner_las_series', {
      ticket: 'T-MP',
      factura: 'F-MP',
      rectificativa: 'R-MP',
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
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'guardar_impresora', {
      nombre: 'Caja',
      modelo: 'Epson TM-T20III',
      direccion: '192.168.77.31:9100',
      imprime: ['caja'],
      tiene_cajon: true,
    }),
  );
  rosaEnEstook = await api.entrar(ROSA);
  for (const [seccion, nombre, precio] of [
    ['Bebidas', 'Caña', 250],
    ['Entrantes', 'Croquetas', 900],
    ['Principales', 'Entrecot', 2200],
  ] as const) {
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosaEnEstook, 'crear_seccion', { nombre: seccion }),
    );
    const hechos = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosaEnEstook, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre, precio_centimos: precio }],
      }),
    );
    plato[nombre] = hechos.creados[0]?.platoId ?? '';
  }
  const { zonaId } = losDatos<{ zonaId: string }>(
    await api.ejecutar(await enLaCaja(ROSA), 'crear_zona_de_sala', { nombre: 'Salón' }),
  );
  for (const nombre of ['1', '2', '3', '4', '5', '6', '7']) {
    mesas.push(
      losDatos<{ mesaId: string }>(
        await api.ejecutar(await enLaCaja(ROSA), 'crear_mesa', {
          zona_id: zonaId,
          nombre,
          plazas: 4,
        }),
      ).mesaId,
    );
  }
  losDatos(
    await api.ejecutar(await enLaCaja(ROSA), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
  deFabrica = losDatos<{ ajustes: { liberarAlCobrar: boolean } }>(
    await api.consultar(await enLaCaja(ROSA), 'la_caja', {}),
  ).ajustes.liberarAlCobrar;
  // Estas pruebas cuentan con la casilla marcada (0170: desmarcada de fábrica).
  await liberarAlCobrar(base, barCentro);
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('cobrar sin liberar', () => {
  it('una caña de cuatro, y la mesa sigue; luego las otras tres, y ni una más', async () => {
    const cuenta = await abrir(0);
    const [canas, croquetas] = await mandar(cuenta, [
      { nombre: 'Caña', cantidad: 4 },
      { nombre: 'Croquetas' },
    ]);
    const una = losDatos<Cobrado>(
      await cobrar({
        cuenta_id: cuenta,
        que: 'platos',
        lineas: [canas],
        cantidades: { [canas ?? '']: 1 },
        importe: 250,
        liberar: false,
      }),
    );
    expect(una).toMatchObject({ queda: 1650, liberada: false, pagada: false });
    expect((await laMesa(cuenta)).cobrado.unidades).toEqual({ [canas ?? '']: 1 });
    const [ticket] = await losTickets(cuenta);
    expect(ticket?.lineas).toEqual([expect.objectContaining({ nombre: 'Caña', cantidad: 1 })]);

    // Más de las que quedan, no.
    expect(
      elFallo(
        await cobrar({
          cuenta_id: cuenta,
          que: 'platos',
          lineas: [canas],
          cantidades: { [canas ?? '']: 4 },
          importe: 1000,
        }),
      ),
    ).toBe('lo_cambio_otra_persona');
    // Sin decir cuántas, las que quedan: tres.
    const tres = losDatos<Cobrado>(
      await cobrar({ cuenta_id: cuenta, que: 'platos', lineas: [canas], importe: 750 }),
    );
    expect(tres).toMatchObject({ queda: 900, liberada: false });
    expect((await laMesa(cuenta)).cobrado.lineas).toContain(canas);
    expect(
      elFallo(await cobrar({ cuenta_id: cuenta, que: 'platos', lineas: [canas], importe: 250 })),
    ).toBe('lo_cambio_otra_persona');

    // Las croquetas, ya comidas y con la casilla marcada: pagada entera, la mesa queda libre.
    const fin = losDatos<Cobrado>(
      await cobrarLoComido({ cuenta_id: cuenta, que: 'platos', lineas: [croquetas], importe: 900 }),
    );
    expect(fin).toMatchObject({ queda: 0, liberada: true, pagada: true });
  });

  it('pagada entera sin liberar: sigue abierta, sin «Cobro», y lo nuevo es otra ronda', async () => {
    const cuenta = await abrir(1);
    const [entrecot] = await mandar(cuenta, [{ nombre: 'Entrecot' }]);
    // Se pide la cuenta con el entrecot en cocina: **sigue en «Cocina», con «Cuenta pedida»** (0171,
    // la A de Richi: lo que queda por servir no se olvida).
    expect(await laCuentaEnPapel(cuenta)).toContain('TOTAL|22,00 EUR');
    expect(await enElPlano(cuenta)).toMatchObject({ comoVa: 'cocina', cuentaPedida: true });
    // Sale de cocina: ahora sí, en «Cobro», y la etiqueta sobra.
    await comoDuena(`update estook.linea_de_cuenta set salio_en = now() where id = $1`, [entrecot]);
    expect(await enElPlano(cuenta)).toMatchObject({ comoVa: 'para_cobrar', cuentaPedida: true });

    const toda = losDatos<Cobrado>(
      await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 2200, liberar: false }),
    );
    expect(toda).toMatchObject({ queda: 0, liberada: false, pagada: true });
    expect((await laMesa(cuenta)).abierta).toBe(true);
    const pagada = await enElPlano(cuenta);
    expect(pagada).toMatchObject({ pagada: true, pagadoCentimos: 2200, pendienteCentimos: 0 });
    expect(pagada?.comoVa).not.toBe('para_cobrar');
    // Nada que cobrar dos veces.
    expect(elFallo(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 2200 }))).toBe(
      'ya_hecho',
    );

    // Piden más: otra ronda. La cuenta lleva solo lo nuevo.
    const [croquetas] = await mandar(cuenta, [{ nombre: 'Croquetas', cantidad: 2 }]);
    const ahora = await enElPlano(cuenta);
    expect(ahora).toMatchObject({ pagada: false, pendienteCentimos: 1800, totalCentimos: 4000 });
    expect(ahora?.comoVa).not.toBe('para_cobrar');
    const papel = await laCuentaEnPapel(cuenta);
    expect(papel).toContain('TOTAL|18,00 EUR');
    expect(papel.join(' ')).not.toContain('Entrecot');
    expect((await laMesa(cuenta)).cobrado.ronda).toEqual({ importe: 0, como: 'sin_empezar' });

    // A partes iguales en la ronda nueva: la parte 1 vuelve a existir, y es de lo nuevo.
    const parte1 = losDatos<Cobrado>(
      await cobrar({ cuenta_id: cuenta, que: 'parte', parte: 1, de: 2, importe: 900 }),
    );
    expect(parte1).toMatchObject({ queda: 900, liberada: false });
    expect(
      elFallo(
        await cobrar({ cuenta_id: cuenta, que: 'platos', lineas: [croquetas], importe: 1800 }),
      ),
    ).toBe('faltan_datos');
    const parte2 = losDatos<Cobrado>(
      await cobrarLoComido({ cuenta_id: cuenta, que: 'parte', parte: 2, de: 2, importe: 900 }),
    );
    expect(parte2).toMatchObject({ queda: 0, liberada: true });

    // Cada cobro, su ticket; el entrecot, en uno solo.
    const tickets = await losTickets(cuenta);
    expect(tickets.map((t) => t.total)).toEqual([2200, 900, 900]);
    expect(tickets.flatMap((t) => t.lineas.map((l) => l.nombre))).toEqual([
      'Entrecot',
      'Servicio de restauración · Mesa 2 · parte 1 de 2',
      'Servicio de restauración · Mesa 2 · parte 2 de 2',
    ]);
    // Las croquetas quedan pagadas al saldar la ronda, sin salir en su ticket.
    const marcas = await comoDuena<{ al_saldar: boolean; posicion: number | null }>(
      `select al_saldar, posicion from estook.cobro_de_linea where linea_id = $1`,
      [croquetas],
    );
    expect(marcas).toEqual([{ al_saldar: true, posicion: null }]);
    expect(entrecot).toBeDefined();
  });

  it('un importe a cuenta: la cuenta lo resta, y el resto salda; la ronda siguiente no lo repite', async () => {
    const cuenta = await abrir(2);
    const [croquetas] = await mandar(cuenta, [{ nombre: 'Croquetas', cantidad: 2 }]);
    const aCuenta = losDatos<Cobrado>(
      await cobrar({ cuenta_id: cuenta, que: 'importe', importe: 1000, liberar: false }),
    );
    expect(aCuenta).toMatchObject({ queda: 800, liberada: false });
    expect((await losTickets(cuenta))[0]?.lineas[0]?.nombre).toBe(
      'Servicio de restauración · Mesa 3 · a cuenta',
    );
    // Empezada con un importe, ya no se cobra por platos ni a partes.
    expect(
      elFallo(
        await cobrar({ cuenta_id: cuenta, que: 'platos', lineas: [croquetas], importe: 1800 }),
      ),
    ).toBe('faltan_datos');
    expect(elFallo(await cobrar({ cuenta_id: cuenta, que: 'importe', importe: 900 }))).toBe(
      'faltan_datos',
    );
    const papel = await laCuentaEnPapel(cuenta);
    expect(papel).toEqual(
      expect.arrayContaining(['Total|18,00', 'Ya pagado|-10,00', 'PENDIENTE|8,00 EUR']),
    );
    const resto = losDatos<Cobrado>(
      await cobrar({ cuenta_id: cuenta, que: 'importe', importe: 800, liberar: false }),
    );
    expect(resto).toMatchObject({ queda: 0, liberada: false, pagada: true });
    expect((await losTickets(cuenta))[1]?.lineas[0]?.nombre).toBe(
      'Servicio de restauración · Mesa 3 · el resto',
    );

    // Otra ronda: el entrecot, entero y con su nombre. Las croquetas no vuelven a salir.
    await mandar(cuenta, [{ nombre: 'Entrecot' }]);
    const ultimo = losDatos<Cobrado>(
      await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 2200 }),
    );
    expect(ultimo).toMatchObject({ queda: 0, liberada: true });
    const tickets = await losTickets(cuenta);
    expect(tickets[2]?.lineas.map((l) => l.nombre)).toEqual(['Entrecot']);
    expect(tickets.reduce((s, t) => s + t.total, 0)).toBe(4000);
  });
});

describe('liberar', () => {
  it('con algo por cobrar no se libera; pagada, sí, y sin hacer ningún ticket', async () => {
    const cuenta = await abrir(3);
    await mandar(cuenta, [{ nombre: 'Croquetas' }]);
    const fallo = await api.ejecutar(await enLaCaja(SARA), 'liberar_mesa', { cuenta_id: cuenta });
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(JSON.stringify(fallo)).toContain('Quedan 9,00 € por cobrar');

    losDatos(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 900, liberar: false }));
    await servirLaMesa(base, cuenta);
    const antes = await cuantosDocumentos();
    losDatos(await api.ejecutar(await enLaCaja(SARA), 'liberar_mesa', { cuenta_id: cuenta }));
    expect(await cuantosDocumentos()).toBe(antes);
    expect((await laMesa(cuenta)).abierta).toBe(false);
  });

  it('la casilla, de los ajustes: sin marcar, la mesa pagada sigue; la barra se cierra igual', async () => {
    const ajustes = {
      propinas_en_el_cajon: true,
      caja_la_abren: 'encargados',
      recuento_al_abrir: false,
      contar_a_ciegas: true,
      fondo_de_siempre: 15000,
      con_bizum: false,
      con_cheque: false,
    };
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'guardar_ajustes_de_la_caja', {
        ...ajustes,
        liberar_al_cobrar: false,
      }),
    );
    const caja = losDatos<{ ajustes: { liberarAlCobrar: boolean } }>(
      await api.consultar(await enLaCaja(ROSA), 'la_caja', {}),
    );
    expect(caja.ajustes.liberarAlCobrar).toBe(false);

    const cuenta = await abrir(4);
    await mandar(cuenta, [{ nombre: 'Croquetas' }]);
    expect(
      losDatos<Cobrado>(await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 900 })),
    ).toMatchObject({ queda: 0, liberada: false });
    // Marcada en el cobro, se libera aunque el local la tenga sin marcar.
    const otra = await abrir(5);
    await mandar(otra, [{ nombre: 'Croquetas' }]);
    expect(
      losDatos<Cobrado>(
        await cobrarLoComido({ cuenta_id: otra, que: 'toda', importe: 900, liberar: true }),
      ),
    ).toMatchObject({ liberada: true });

    // La venta rápida, como siempre: cobrada, cerrada.
    const barra = crypto.randomUUID();
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'abrir_mesa', { cuenta_id: barra, tipo: 'barra' }),
    );
    await mandar(barra, [{ nombre: 'Caña' }]);
    expect(
      losDatos<Cobrado>(await cobrar({ cuenta_id: barra, que: 'toda', importe: 250 })),
    ).toMatchObject({ liberada: true });

    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'guardar_ajustes_de_la_caja', {
        ...ajustes,
        liberar_al_cobrar: true,
      }),
    );
    losDatos(await api.ejecutar(await enLaCaja(SARA), 'liberar_mesa', { cuenta_id: cuenta }));
  });
});

describe('lo cobrado no se toca', () => {
  it('ni se quita, ni se junta con otra mesa, ni la base deja cobrar de más', async () => {
    const cuenta = await abrir(0);
    const [canas, croquetas] = await mandar(cuenta, [
      { nombre: 'Caña', cantidad: 2 },
      { nombre: 'Croquetas' },
    ]);
    losDatos(
      await cobrar({
        cuenta_id: cuenta,
        que: 'platos',
        lineas: [canas],
        cantidades: { [canas ?? '']: 1 },
        importe: 250,
      }),
    );
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(ROSA), 'quitar_plato', {
          linea_id: canas,
          motivo: 'no la quería',
        }),
      ),
    ).toBe('ya_hecho');
    // Lo que no está pagado, sí.
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'quitar_plato', {
        linea_id: croquetas,
        motivo: 'no la quería',
      }),
    );

    // Juntar: la que tiene algo cobrado no se lleva a otra.
    const otra = await abrir(1);
    await mandar(otra, [{ nombre: 'Croquetas' }]);
    const junta = await api.ejecutar(await enLaCaja(SARA), 'juntar_mesas', {
      cuenta_id: otra,
      con: cuenta,
    });
    expect(elFallo(junta)).toBe('faltan_datos');
    expect(JSON.stringify(junta)).toContain('ya tiene algo cobrado');

    // La base, aunque la API se equivocara: un cobro de más no entra, ni una unidad dos veces.
    const [cobro] = await comoDuena<{ id: string; turno_id: string; documento_id: string }>(
      `select id::text, turno_id::text, documento_id::text from estook.cobro where cuenta_id = $1`,
      [cuenta],
    );
    await expect(
      comoDuena(
        `insert into estook.cobro_de_linea (cobro_id, linea_id, cantidad)
         select $1::uuid, $2::uuid, 2`,
        [cobro?.id, canas],
      ),
    ).rejects.toThrow(/una unidad se cobra una vez|ya está cobrado/i);
    await expect(
      comoDuena(`update estook.linea_de_cuenta set cantidad = 1 where id = $1`, [canas]),
    ).rejects.toThrow(/ya está cobrado/i);

    // El resto: una caña.
    expect(
      losDatos<Cobrado>(await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 250 })),
    ).toMatchObject({ queda: 0, liberada: true });
    losDatos(await cobrarLoComido({ cuenta_id: otra, que: 'toda', importe: 900 }));
  });

  it('en sala, lo que no se ha mandado no se cobra', async () => {
    const cuenta = await abrir(2);
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'pedir', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato['Croquetas'], pase: 1 }],
      }),
    );
    const fallo = await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 900 });
    expect(elFallo(fallo)).toBe('ya_hecho');
    expect(JSON.stringify(fallo)).toContain('Aún no hay nada mandado');
    losDatos(await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', { cuenta_id: cuenta }));
    losDatos(await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 900 }));
  });
});

describe('la bebida que no llega', () => {
  it('solo bebidas: los minutos desde que se pidió, y en rojo a los 5', async () => {
    const cuenta = await abrir(3);
    const [canas] = await mandar(cuenta, [{ nombre: 'Caña', cantidad: 2 }]);
    const recien = await enElPlano(cuenta);
    expect(recien).toMatchObject({ comoVa: 'bebidas', minutosEnElEstado: 0, retraso: false });
    // Siete minutos después, sin servir.
    adelanto = 7 * 60_000;
    const tarde = await enElPlano(cuenta);
    expect(tarde?.comoVa).toBe('bebidas');
    expect(tarde?.minutosEnElEstado).toBeGreaterThanOrEqual(7);
    expect(tarde?.retraso).toBe(true);

    // Servida, se acaba el rojo.
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'marcar_servido', {
        cuenta_id: cuenta,
        servidos: [canas],
      }),
    );
    expect((await enElPlano(cuenta))?.retraso).toBe(false);
    adelanto = 0;
    expect(
      losDatos<Cobrado>(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 500 })),
    ).toMatchObject({ liberada: true });
  });
});

describe('«Marchar» que nadie marcha (7-dic)', () => {
  it('sale el P1, avisa «Marchar P2» y, a los 10 minutos del aviso sin marcharlo, en rojo', async () => {
    const cuenta = await abrir(6);
    const [croquetas, entrecot] = [crypto.randomUUID(), crypto.randomUUID()];
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: [
          { id: croquetas, plato_id: plato['Croquetas'], pase: 1 },
          { id: entrecot, plato_id: plato['Entrecot'], pase: 2 },
        ],
      }),
    );
    // La cocina saca el P1 (como «tachar»).
    await comoDuena(`update estook.linea_de_cuenta set salio_en = now() where id = $1`, [
      croquetas,
    ]);
    // Un poco después: ya avisa, pero aún no es tarde.
    adelanto = 12 * 60_000;
    const avisa = await enElPlano(cuenta);
    expect(avisa?.comoVa).toBe('toca_marchar');
    expect(avisa?.retraso).toBe(false);
    // Una hora sin marcharlo: en rojo, sin cambiar lo que dice.
    adelanto = 60 * 60_000;
    const tarde = await enElPlano(cuenta);
    expect(tarde?.comoVa).toBe('toca_marchar');
    expect(tarde?.retraso).toBe(true);
    // Marchado, el rojo se va (lo de la cocina cuenta desde ahora).
    losDatos(await api.ejecutar(await enLaCaja(SARA), 'marchar', { cuenta_id: cuenta, pase: 2 }));
    const marchado = await enElPlano(cuenta);
    expect(marchado?.comoVa).toBe('cocina');
    expect(marchado?.retraso).toBe(false);
    adelanto = 0;
    losDatos(await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 3100 }));
  });
});

describe('la cuenta, en papel (0170)', () => {
  it('sin impresora lo dice y la mesa no pasa a «Cobro»; con la del aparato sale por ella, y a los 10 minutos sin cobrar, en rojo', async () => {
    // Un local sin impresora para la cuenta: se retira la de la caja y, al acabar, vuelve.
    const retiradas = await comoDuena<{ id: string }>(
      `update estook.impresora set retirada_en = now()
        where local_id = $1 and retirada_en is null returning id::text as id`,
      [barCentro],
    );
    const cuenta = await abrir(4);
    const pedirLaCuenta = async () =>
      api.ejecutar(await enLaCaja(SARA), 'imprimir_la_cuenta', { cuenta_id: cuenta });
    const enLaCola = async () =>
      comoDuena<{ impresora: string }>(
        `select i.nombre as impresora from estook.trabajo_de_impresion t
           join estook.impresora i on i.id = t.impresora_id
          where t.cuenta_id = $1 and t.tipo = 'precuenta' order by t.creado_en`,
        [cuenta],
      );
    try {
      const [croquetas] = await mandar(cuenta, [{ nombre: 'Croquetas' }]);
      // Ya salieron de cocina: la cuenta pedida la pasa a «Cobro» (con la cocina a medias, se
      // quedaría en «Cocina» con «Cuenta pedida», 0171).
      await comoDuena(`update estook.linea_de_cuenta set salio_en = now() where id = $1`, [
        croquetas,
      ]);
      // **Sin impresora, lo dice** (Richi, 7-dic: «se enseñan en papel»), y dónde se añade.
      const sinNinguna = await pedirLaCuenta();
      expect(elFallo(sinNinguna)).toBe('faltan_datos');
      expect(JSON.stringify(sinNinguna)).toContain('Impresoras y cajón');
      expect(await enLaCola()).toEqual([]);
      expect(await enElPlano(cuenta)).toMatchObject({ pidieronLaCuenta: false });
      expect((await enElPlano(cuenta))?.comoVa).not.toBe('para_cobrar');

      // **La del aparato** (0145, «Dónde saca sus papeles»): una de barra, elegida en Aparatos.
      losDatos(
        await api.ejecutar(await enLaCaja(ROSA), 'guardar_impresora', {
          nombre: 'Barra',
          modelo: 'Star TSP143',
          direccion: '192.168.77.32:9100',
          imprime: ['barra'],
          tiene_cajon: false,
        }),
      );
      await comoDuena(
        `update estook.terminal set imprime_en =
           (select id from estook.impresora where local_id = $1 and nombre = 'Barra' and retirada_en is null)
          where local_id = $1`,
        [barCentro],
      );
      const conLaSuya = losDatos<{ trabajoId: string | null; impresora?: string }>(
        await pedirLaCuenta(),
      );
      expect(conLaSuya.trabajoId).not.toBeNull();
      expect(conLaSuya.impresora).toBe('Barra');
      expect(await enLaCola()).toEqual([{ impresora: 'Barra' }]);
      expect(await enElPlano(cuenta)).toMatchObject({
        comoVa: 'para_cobrar',
        pidieronLaCuenta: true,
        retraso: false,
        retrasoPor: null,
      });
      // Doce minutos sin cobrarla: en rojo, por el cobro.
      adelanto = 12 * 60_000;
      const tarde = await enElPlano(cuenta);
      expect(tarde?.retraso).toBe(true);
      expect(tarde?.retrasoPor?.por).toBe('cobro');
      expect(tarde?.retrasoPor?.minutos).toBeGreaterThanOrEqual(12);

      // Con la de la caja de vuelta, el aparato sigue sacando la cuenta por la suya.
      await comoDuena(
        `update estook.impresora set retirada_en = null where id = any ($1::uuid[])`,
        [retiradas.map((r) => r.id)],
      );
      adelanto = 0;
      losDatos(await pedirLaCuenta());
      expect((await enLaCola()).map((t) => t.impresora)).toEqual(['Barra', 'Barra']);
      // Sin la suya (la quitan en Aparatos), por la de la caja.
      await comoDuena(`update estook.terminal set imprime_en = null where local_id = $1`, [
        barCentro,
      ]);
      expect(losDatos<{ impresora?: string }>(await pedirLaCuenta()).impresora).toBe('Caja');
    } finally {
      adelanto = 0;
      await comoDuena(`update estook.terminal set imprime_en = null where local_id = $1`, [
        barCentro,
      ]);
      await comoDuena(
        `update estook.impresora set retirada_en = null where id = any ($1::uuid[])`,
        [retiradas.map((r) => r.id)],
      );
      await comoDuena(
        `update estook.impresora set retirada_en = now() where local_id = $1 and nombre = 'Barra'`,
        [barCentro],
      );
    }
    losDatos(await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 900 }));
  });
});

describe('un solo rojo, con su porqué (0169)', () => {
  it('sin pedir y lo apuntado sin mandar, a los minutos de espera; y se cambian en Colores', async () => {
    const cuenta = await abrir(5);
    expect(await enElPlano(cuenta)).toMatchObject({ comoVa: 'sin_pedir', retrasoPor: null });
    // Once minutos sentados sin pedir.
    adelanto = 11 * 60_000;
    const sinPedir = await enElPlano(cuenta);
    expect(sinPedir?.comoVa).toBe('sin_pedir');
    expect(sinPedir?.retrasoPor?.por).toBe('pedir');
    // Lo apuntado cuenta desde que se apuntó, no desde que se sentaron.
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'pedir', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato['Croquetas'], pase: 1 }],
      }),
    );
    expect(await enElPlano(cuenta)).toMatchObject({
      comoVa: 'por_mandar',
      minutosEnElEstado: 0,
      retraso: false,
      retrasoPor: null,
    });
    adelanto = 23 * 60_000;
    const sinMandar = await enElPlano(cuenta);
    expect(sinMandar?.retrasoPor?.por).toBe('mandar');
    expect(sinMandar?.minutosEnElEstado).toBe(12);

    // Los minutos de espera, de los ajustes: a 30, aún no es tarde; vuelven a 10. Cada vez se
    // entra de nuevo: en la caja hay una sesión, y la de Sara (el plano) echa a la de Rosa.
    const antes = losDatos<{
      avisoMin: number;
      tardeMin: number;
      suena: boolean;
      minutosDeEspera: number;
    }>(await api.consultar(await enLaCaja(ROSA), 'la_cocina_y_la_barra'));
    expect(antes.minutosDeEspera).toBe(10);
    const guardar = async (minutos: number) =>
      api.ejecutar(await enLaCaja(ROSA), 'guardar_la_cocina_y_la_barra', {
        aviso_min: antes.avisoMin,
        tarde_min: antes.tardeMin,
        suena: antes.suena,
        minutos_de_espera: minutos,
      });
    losDatos(await guardar(30));
    expect((await enElPlano(cuenta))?.retrasoPor).toBeNull();
    expect(elFallo(await guardar(0))).toBe('faltan_datos');
    losDatos(await guardar(10));
    expect((await enElPlano(cuenta))?.retrasoPor?.por).toBe('mandar');
    adelanto = 0;
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'anular_mesa', {
        cuenta_id: cuenta,
        motivo: 'era una prueba',
      }),
    );
  });

  it('la bebida sin servir pone roja también la mesa con comida, y «Todo listo» con ella', async () => {
    const cuenta = await abrir(6);
    const [croquetas, cana] = await mandar(cuenta, [{ nombre: 'Croquetas' }, { nombre: 'Caña' }]);
    // Siete minutos: la comida va bien, la caña no ha llegado.
    adelanto = 7 * 60_000;
    const enCocina = await enElPlano(cuenta);
    expect(enCocina?.comoVa).toBe('cocina');
    expect(enCocina?.retrasoPor?.por).toBe('bebida');
    expect(enCocina?.retrasoPor?.minutos).toBeGreaterThanOrEqual(7);
    // La cocina saca las croquetas: «Todo listo», y en rojo por la caña (la Mesa 4 de Richi).
    await comoDuena(`update estook.linea_de_cuenta set salio_en = now() where id = $1`, [
      croquetas,
    ]);
    const listo = await enElPlano(cuenta);
    expect(listo?.comoVa).toBe('listo');
    expect(listo?.retrasoPor?.por).toBe('bebida');
    // Servida la caña, se acaba el rojo.
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'marcar_servido', {
        cuenta_id: cuenta,
        servidos: [cana],
      }),
    );
    expect((await enElPlano(cuenta))?.retrasoPor).toBeNull();
    adelanto = 0;
    losDatos(await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 1150 }));
  });
});

describe('anular con algo ya cobrado (0199, 27)', () => {
  it('lo cobrado baja con su cobro: no va también a merma', async () => {
    const cuenta = await abrir(6);
    const [canas, croquetas] = await mandar(cuenta, [
      { nombre: 'Caña', cantidad: 2 },
      { nombre: 'Croquetas' },
    ]);
    losDatos(
      await cobrar({
        cuenta_id: cuenta,
        que: 'platos',
        lineas: [canas],
        cantidades: { [canas ?? '']: 1 },
        importe: 250,
      }),
    );
    losDatos(
      await api.ejecutar(await enLaCaja(ROSA), 'anular_mesa', {
        cuenta_id: cuenta,
        motivo: 'Se fueron sin pagar',
        hechas: [canas, croquetas].map((linea_id) => ({ linea_id, cuantas: 1 })),
      }),
    );
    const { rows } = await base.bd.query<{ nombre: string; hechas: number | null }>(
      'select nombre, hechas from estook.linea_de_cuenta where cuenta_id = $1 order by nombre',
      [cuenta],
    );
    expect(rows).toEqual([
      { nombre: 'Caña', hechas: null },
      { nombre: 'Croquetas', hechas: 1 },
    ]);
  });
});

describe('liberar con algo por servir (0170)', () => {
  /** Lo que tiene la mesa en la base: si está libre, si la cocina la dejó, y cada pase y plato. */
  const enLaBase = async (cuenta: string) => {
    const [c] = await comoDuena<{ liberada: boolean; deja: boolean }>(
      `select liberada_en is not null as liberada, cocina_la_deja_en is not null as deja
         from estook.cuenta where id = $1`,
      [cuenta],
    );
    const pases = await comoDuena<{ numero: number; marchado: boolean }>(
      `select numero, marchado_en is not null as marchado from estook.pase where cuenta_id = $1
        order by numero`,
      [cuenta],
    );
    const lineas = await comoDuena<{
      nombre: string;
      quitada: boolean;
      motivo: string | null;
      servida: boolean;
    }>(
      `select nombre, quitada_en is not null as quitada, motivo_de_quitar as motivo,
              servida_en_sala as servida
         from estook.linea_de_cuenta where cuenta_id = $1 order by nombre`,
      [cuenta],
    );
    return { ...c, pases, lineas };
  };
  const liberar = async (cuenta: string, como: Record<string, unknown> = {}) =>
    api.ejecutar(await enLaCaja(SARA), 'liberar_mesa', { cuenta_id: cuenta, ...como });

  it('«Liberar mesa después del cobro» viene desmarcado de fábrica', () => {
    expect(deFabrica).toBe(false);
  });

  it('pagada con la cocina a medias no se libera sola; «Liberar» dice qué queda, y «que lo sigan» marcha lo que espera', async () => {
    const cuenta = await abrir(0);
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'mandar_a_cocina', {
        cuenta_id: cuenta,
        platos: [
          { id: crypto.randomUUID(), plato_id: plato['Croquetas'], pase: 1 },
          { id: crypto.randomUUID(), plato_id: plato['Entrecot'], pase: 2 },
          { id: crypto.randomUUID(), plato_id: plato['Caña'], destino: 'barra' },
        ],
      }),
    );
    // Con la casilla marcada en el local, y pagada entera: sigue abierta, queda todo por servir.
    expect(
      losDatos<Cobrado>(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 3350 })),
    ).toMatchObject({ queda: 0, pagada: true, liberada: false });

    // Sin decir qué hacer con ello, no se libera: pregunta, con la lista.
    const fallo = await liberar(cuenta);
    expect(elFallo(fallo)).toBe('faltan_datos');
    const texto = JSON.stringify(fallo);
    expect(texto).toContain('¿Seguro que quieres liberarla?');
    for (const linea of [
      'En cocina · 1 plato',
      'P2 sin marchar · 1 plato',
      '1 bebida sin servir',
    ]) {
      expect(texto).toContain(linea);
    }
    // «Ya está servido» no vale con un pase sin marchar: eso no ha podido salir.
    expect(elFallo(await liberar(cuenta, { ya_servido: true }))).toBe('faltan_datos');
    // Las dos cosas a la vez, tampoco.
    expect(elFallo(await liberar(cuenta, { ya_servido: true, con_lo_pendiente: 'sigue' }))).toBe(
      'faltan_datos',
    );
    expect((await enLaBase(cuenta)).liberada).toBe(false);

    // «Que lo sigan haciendo»: se lo llevan. El P2 se marcha, y la cocina no la deja.
    losDatos(await liberar(cuenta, { con_lo_pendiente: 'sigue' }));
    const libre = await enLaBase(cuenta);
    expect(libre).toMatchObject({ liberada: true, deja: false });
    expect(libre.pases).toEqual([
      { numero: 1, marchado: true },
      { numero: 2, marchado: true },
    ]);
    // En la cocina, su tarjeta sigue en marcha, marcada como liberada (sin camarero a quien llamar).
    const cocina = losDatos<{
      enMarcha: { cuentaId: string; liberada: boolean }[];
      fuera: { cuentaId: string }[];
    }>(await api.consultar(await enLaCaja(ROSA), 'la_cocina'));
    expect(cocina.enMarcha.find((t) => t.cuentaId === cuenta)).toMatchObject({ liberada: true });
    expect(cocina.fuera.some((t) => t.cuentaId === cuenta)).toBe(false);
  });

  it('«que lo anulen»: la cocina la deja, a «Acabados» con «Mesa liberada», y la cuenta sigue cobrada', async () => {
    const cuenta = await abrir(1);
    await mandar(cuenta, [{ nombre: 'Croquetas' }]);
    losDatos(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 900 }));
    const documentos = await cuantosDocumentos();
    losDatos(await liberar(cuenta, { con_lo_pendiente: 'anula' }));
    expect(await enLaBase(cuenta)).toMatchObject({ liberada: true, deja: true });
    // Nada se anula en la caja: el ticket sigue, y no se hace otro.
    expect(await cuantosDocumentos()).toBe(documentos);
    expect((await losTickets(cuenta)).map((t) => t.total)).toEqual([900]);
    const cocina = losDatos<{
      enMarcha: { cuentaId: string }[];
      fuera: { cuentaId: string; anulada: string | null; liberada: boolean }[];
    }>(await api.consultar(await enLaCaja(ROSA), 'la_cocina'));
    expect(cocina.enMarcha.some((t) => t.cuentaId === cuenta)).toBe(false);
    expect(cocina.fuera.find((t) => t.cuentaId === cuenta)).toMatchObject({
      anulada: 'Mesa liberada',
      liberada: true,
    });
  });

  it('«ya está servido»: la bebida que la sala no marcó se da por servida y la mesa queda libre', async () => {
    const cuenta = await abrir(2);
    await mandar(cuenta, [{ nombre: 'Caña', cantidad: 2 }]);
    losDatos(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 500 }));
    expect((await enLaBase(cuenta)).liberada).toBe(false);
    losDatos(await liberar(cuenta, { ya_servido: true }));
    const libre = await enLaBase(cuenta);
    expect(libre).toMatchObject({ liberada: true, deja: false });
    expect(libre.lineas).toEqual([expect.objectContaining({ nombre: 'Caña', servida: true })]);
  });

  it('lo apuntado sin mandar no se cobra ni se queda: al liberar se quita, con su motivo', async () => {
    const cuenta = await abrir(3);
    await mandar(cuenta, [{ nombre: 'Croquetas' }]);
    losDatos(
      await cobrarLoComido({ cuenta_id: cuenta, que: 'toda', importe: 900, liberar: false }),
    );
    losDatos(
      await api.ejecutar(await enLaCaja(SARA), 'pedir', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: plato['Entrecot'], pase: 2 }],
      }),
    );
    const fallo = await liberar(cuenta);
    expect(elFallo(fallo)).toBe('faltan_datos');
    expect(JSON.stringify(fallo)).toContain('1 sin mandar · no han ido a cocina');
    losDatos(await liberar(cuenta, { con_lo_pendiente: 'sigue' }));
    const libre = await enLaBase(cuenta);
    expect(libre.liberada).toBe(true);
    expect(libre.lineas.find((l) => l.nombre === 'Entrecot')).toMatchObject({
      quitada: true,
      motivo: 'Se liberó la mesa sin mandarlo',
    });
    expect(libre.lineas.find((l) => l.nombre === 'Croquetas')).toMatchObject({ quitada: false });
  });

  it('servida entera y pagada, se libera de un toque, sin preguntar', async () => {
    const cuenta = await abrir(4);
    await mandar(cuenta, [{ nombre: 'Croquetas' }, { nombre: 'Caña' }]);
    losDatos(await cobrar({ cuenta_id: cuenta, que: 'toda', importe: 1150, liberar: false }));
    await servirLaMesa(base, cuenta);
    losDatos(await liberar(cuenta));
    expect((await enLaBase(cuenta)).liberada).toBe(true);
  });
});
