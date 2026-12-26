import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { entrarFichando, losDatos } from './despachador.ts';
import { levantarUnBar, ROSA, type UnBar } from './un-bar-que-cobra.ts';

// Con todas las pruebas a la vez, un servicio entero tarda más que los cinco segundos de fábrica.
vi.setConfig({ testTimeout: 60_000 });

/**
 * **Lo devuelto con tarjeta, al cerrar la caja** (0226; Richi, 25-dic): el datáfono dice lo cobrado menos
 * lo devuelto, y Estook decía solo lo cobrado. En la pantalla, en el historial y con varias cajas.
 */
let bar: UnBar;
let laSegunda: string;

interface LaTarjeta {
  readonly tarjeta: number;
  readonly tarjetaDevuelta: number;
}
const soloTarjeta = ({ tarjeta, tarjetaDevuelta }: LaTarjeta): LaTarjeta => ({
  tarjeta,
  tarjetaDevuelta,
});

const migracion = (nombre: string) =>
  readFile(new URL(`../migraciones/${nombre}`, import.meta.url), 'utf8');

const comoVa = async () => soloTarjeta(await bar.leerEnLaCaja<LaTarjeta>('como_va_la_caja'));

const cerrar = async (turno: string) =>
  bar.hacerEnLaCaja<LaTarjeta & { diferenciaDeTarjeta: number | null; yaEstaba: boolean }>(
    'cerrar_caja',
    { turno_id: turno, contado: { '5000': 3 }, datafono: 1100, para_manana: 15000 },
  );

/** Lo que dice Estook de las cajas de hoy, por su turno. */
async function enEstook(): Promise<Map<string, LaTarjeta>> {
  const [hoy] = await bar.comoDuena<{ fecha: string }>(
    `select fecha_operativa::text as fecha from estook.turno_de_caja where id = $1`,
    [bar.turno],
  );
  await bar.enEstook();
  const dia = await bar.leer<{ cajas: (LaTarjeta & { turnoId: string })[] }>('un_dia_de_caja', {
    fecha: hoy?.fecha ?? '',
  });
  return new Map(dia.cajas.map((c) => [c.turnoId, soloTarjeta(c)]));
}

async function dosHamburguesas(forma: string): Promise<string> {
  const cuenta = await bar.pedir('barra', [{ plato: 'Hamburguesa', cantidad: 2 }]);
  return (await bar.cobrar(cuenta, { importe: 2200, forma })).documentoId;
}

const desdeEstook = (documentoId: string) =>
  bar.hacer('devolver_el_documento', {
    documento_id: documentoId,
    que: 'partes',
    partes: [{ linea: 0, cantidad: 1 }],
    motivo: 'mal_hecho',
  });

beforeAll(async () => {
  bar = await levantarUnBar();
}, 120_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('una caja', () => {
  let deAntes: string;

  it('«Cómo va» y el cierre restan lo devuelto con tarjeta, y solo eso', async () => {
    const conTarjeta = await dosHamburguesas('tarjeta');
    expect(await comoVa()).toEqual({ tarjeta: 2200, tarjetaDevuelta: 0 });
    deAntes = conTarjeta;
    await bar.devolver(conTarjeta, 'Hamburguesa', 1, 'mal_hecho');
    // Lo devuelto en efectivo o por Bizum no pasa por el datáfono.
    await bar.devolver(await dosHamburguesas('bizum'), 'Hamburguesa', 1, 'mal_hecho');
    expect(await comoVa()).toEqual({ tarjeta: 2200, tarjetaDevuelta: 1100 });

    // El datáfono dice 11,00 €: cuadra. Antes faltaban 11,00.
    expect(await cerrar(bar.turno)).toMatchObject({
      tarjeta: 2200,
      tarjetaDevuelta: 1100,
      diferenciaDeTarjeta: 0,
      yaEstaba: false,
    });
    expect(await cerrar(bar.turno)).toMatchObject({ tarjetaDevuelta: 1100, yaEstaba: true });
    expect((await enEstook()).get(bar.turno)).toEqual({ tarjeta: 2200, tarjetaDevuelta: 1100 });
  });

  it('lo de ayer devuelto hoy resta en la caja de hoy, y el cierre de ayer no cambia', async () => {
    laSegunda = crypto.randomUUID();
    await bar.hacerEnLaCaja('abrir_caja', { turno_id: laSegunda, contado: { '5000': 3 } });
    await bar.devolver(deAntes, 'Hamburguesa', 1, 'mal_hecho');
    // El datáfono, hoy, dice −11,00 €.
    expect(await comoVa()).toEqual({ tarjeta: 0, tarjetaDevuelta: 1100 });
    const estook = await enEstook();
    expect(estook.get(bar.turno)).toEqual({ tarjeta: 2200, tarjetaDevuelta: 1100 });
    expect(estook.get(laSegunda)).toEqual({ tarjeta: 0, tarjetaDevuelta: 1100 });
  });
});

describe('con varias cajas', () => {
  it('cada devolución cuenta en una sola: donde se hizo o, si no, en la que lo cobró', async () => {
    await bar.enEstook();
    const { llave } = await bar.hacer<{ llave: string }>('vincular_el_primer_aparato', {
      local_id: bar.local,
      funcion: 'caja',
      nombre: 'Caja 2',
      cajon_nuevo: 'La de la terraza',
    });
    await bar.enEstook();
    const enLaOtra = async () =>
      tokenDelAparato(
        losDatos<{ turno: string }>(
          await entrarFichando(bar.api, llave, bar.base.pinDe(ROSA, 'bar-centro'), llave),
        ).turno,
        llave,
      );
    const otra = crypto.randomUUID();
    losDatos(
      await bar.api.ejecutar(await enLaOtra(), 'abrir_caja', {
        turno_id: otra,
        contado: { '5000': 3 },
      }),
    );
    // Los dos se cobran en la primera caja.
    const uno = await dosHamburguesas('tarjeta');
    const dos = await dosHamburguesas('tarjeta');
    // Uno se devuelve en el datáfono de la terraza…
    losDatos(
      await bar.api.ejecutar(await enLaOtra(), 'devolver_el_documento', {
        documento_id: uno,
        que: 'partes',
        partes: [{ linea: 0, cantidad: 1 }],
        motivo: 'mal_hecho',
      }),
    );
    // …y el otro, desde Estook: va a la que lo cobró.
    await bar.enEstook();
    await desdeEstook(dos);

    const estook = await enEstook();
    expect(estook.get(laSegunda)).toEqual({ tarjeta: 4400, tarjetaDevuelta: 2200 });
    expect(estook.get(otra)).toEqual({ tarjeta: 0, tarjetaDevuelta: 1100 });
    // «Hoy, en vivo» dice lo mismo que cada caja.
    const { hoy } = await bar.leer<{ hoy: { turnoId: string; tarjeta: number }[] }>(
      'cierres_de_caja',
    );
    expect(new Map(hoy.map((c) => [c.turnoId, c.tarjeta]))).toEqual(
      new Map([
        [laSegunda, 2200],
        [otra, -1100],
      ]),
    );
  });
});

describe('los cierres de antes, y la API desplegada antes que la migración', () => {
  it('sin la 0194 la caja se cierra igual; y al ponerla, ese cierre se enseña como salió', async () => {
    await bar.base.bd.exec(
      await migracion('0194_lo_devuelto_con_tarjeta_en_el_cierre.revertir.sql'),
    );
    expect(await cerrar(laSegunda)).toMatchObject({ tarjeta: 4400, yaEstaba: false });
    expect((await enEstook()).get(laSegunda)).toEqual({ tarjeta: 4400, tarjetaDevuelta: 0 });
    await bar.base.bd.exec(await migracion('0194_lo_devuelto_con_tarjeta_en_el_cierre.sql'));
    expect((await enEstook()).get(laSegunda)).toEqual({ tarjeta: 4400, tarjetaDevuelta: 0 });
  });
});
