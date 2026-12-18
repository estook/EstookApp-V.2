import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato, type PapelCompuesto } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **El IVA de cada plato · 1 · 4** (decisión 0185, apartados 5.4 y 7), contra la base:
 *
 *   · **«Reimprimir»** un pedido para llevar vuelve a sacar la comanda y el ticket, marcados «COPIA»,
 *     sin emitir nada; sin cobrar, solo la comanda; sin nada que imprimir, lo dice
 *   · lo puede quien toma nota, aunque no pueda hojear los tickets; y de una mesa o de otro local, no
 *   · **la carta dice qué sale al final**: lo de un tipo «al final», y un café aunque esté en «Bebidas»
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com'; // camarera: toma nota y no hojea los tickets
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa

let barCentro: string;
let llaveDeLaCaja: string;
const plato: Record<string, string> = {};
const seccion: Record<string, string> = {};

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function en(correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

const textos = (papel: PapelCompuesto) =>
  papel.piezas.map((p) => JSON.stringify(Object.values(p))).join('\n');

/** Lo que hay por imprimir, y lo da por impreso. */
async function loQueSale(): Promise<{ tipo: string; papel: PapelCompuesto }[]> {
  const { trabajos } = losDatos<{
    trabajos: { id: string; tipo: string; papel: PapelCompuesto }[];
  }>(await api.ejecutar(null, 'la_cola_de_la_caja', { llave: llaveDeLaCaja, papeles: 2 }));
  if (trabajos.length > 0) {
    losDatos(
      await api.ejecutar(null, 'apuntar_lo_impreso', {
        llave: llaveDeLaCaja,
        trabajos: trabajos.map((t) => ({ id: t.id, salio: true })),
        impresoras: [],
      }),
    );
  }
  return trabajos;
}

async function mandar(tipo: 'para_llevar' | 'barra', platos: readonly string[]): Promise<string> {
  const cuenta = crypto.randomUUID();
  const caja = await en(ROSA);
  losDatos(
    await api.ejecutar(caja, 'abrir_mesa', {
      cuenta_id: cuenta,
      tipo,
      nombre: 'Marta',
      ...(tipo === 'para_llevar' ? { entrega: { como: 'recoge', forma_prevista: 'tarjeta' } } : {}),
    }),
  );
  losDatos(
    await api.ejecutar(caja, 'mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: platos.map((p) => ({ id: crypto.randomUUID(), plato_id: plato[p] })),
    }),
  );
  return cuenta;
}

const reimprimir = async (cuenta: string, quien = ROSA) =>
  api.ejecutar(await en(quien), 'reimprimir_el_pedido', { cuenta_id: cuenta });

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), pdf: pdfDeMentira() });
  barCentro = await base.localPorCodigo('bar-centro');
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const admin = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  const enEstook = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(enEstook, 'poner_las_series', {
      ticket: 'T-RE',
      factura: 'F-RE',
      rectificativa: 'R-RE',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(enEstook, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  const rosa = await api.entrar(ROSA);
  for (const [donde, alFinal, platos] of [
    ['Pizzas', false, ['Margarita']],
    ['Bebidas', false, ['Caña', 'Café con leche']],
    ['Gintonics', true, ['Beefeater con tónica']],
  ] as const) {
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: donde, sale_al_final: alFinal }),
    );
    seccion[donde] = seccionId;
    const { creados } = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: seccionId,
        platos: platos.map((nombre) => ({ nombre, precio_centimos: 950 })),
      }),
    );
    platos.forEach((nombre, i) => {
      plato[nombre] = creados[i]?.platoId ?? '';
    });
  }
  losDatos(
    await api.ejecutar(await en(ROSA), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('«Reimprimir» un pedido para llevar (0185, 7)', () => {
  let pedido: string;

  it('sin impresoras no hay nada que imprimir, y lo dice', async () => {
    pedido = await mandar('para_llevar', ['Margarita', 'Caña']);
    expect(elFallo(await reimprimir(pedido))).toBe('faltan_datos');
  });

  it('sin cobrar, la comanda de la cocina y la de la barra, marcadas COPIA', async () => {
    const caja = await en(ROSA);
    losDatos(
      await api.ejecutar(caja, 'guardar_impresora', {
        nombre: 'La de todo',
        direccion: '192.168.1.50',
        imprime: ['cocina', 'barra', 'caja'],
        tiene_cajon: false,
      }),
    );
    await comoDuena(
      `update estook.local set cocina_sale_en = 'las_dos', barra_sale_en = 'las_dos' where id = $1`,
      [barCentro],
    );
    expect(losDatos(await reimprimir(pedido))).toEqual({ comanda: true, ticket: false });
    const salen = await loQueSale();
    expect(salen.map((t) => t.tipo)).toEqual(['comanda', 'comanda']);
    for (const t of salen) expect(textos(t.papel)).toContain('COPIA');
    expect(salen.map((t) => textos(t.papel)).join()).toContain('Margarita');
  });

  it('cobrado, también su ticket, en copia y sin emitir nada; y lo puede la camarera', async () => {
    losDatos(
      await api.ejecutar(await en(ROSA), 'cobrar', {
        cobro_id: crypto.randomUUID(),
        cuenta_id: pedido,
        que: 'toda',
        importe: 1900,
        pagos: [{ forma: 'tarjeta', importe: 1900 }],
      }),
    );
    const trasCobrar = await loQueSale();
    expect(trasCobrar.map((t) => t.tipo)).toEqual(['ticket']);

    expect(textos(trasCobrar[0]?.papel ?? { piezas: [] })).not.toContain('COPIA');
    const cuantos = async () =>
      (await comoDuena<{ n: number }>(`select count(*)::int as n from facturacion.documento`))[0]
        ?.n;
    const antes = await cuantos();

    expect(losDatos(await reimprimir(pedido, SARA))).toEqual({ comanda: true, ticket: true });
    const salen = await loQueSale();
    expect(salen.map((t) => t.tipo).sort()).toEqual(['comanda', 'comanda', 'ticket']);
    for (const t of salen) expect(textos(t.papel)).toContain('COPIA');
    expect(await cuantos()).toBe(antes);
  });

  it('el tablero dice que esta API sabe hacerlo: con una de antes, el botón no sale', async () => {
    const t = losDatos<{ reimprime: boolean }>(
      await api.consultar(await en(ROSA), 'lo_de_llevar', {}),
    );
    expect(t.reimprime).toBe(true);
  });

  it('una mesa no se reimprime así, y lo de otro local no se encuentra', async () => {
    const enLaBarra = await mandar('barra', ['Caña']);
    expect(elFallo(await reimprimir(enLaBarra))).toBe('faltan_datos');
    expect(elFallo(await reimprimir(crypto.randomUUID()))).toBe('no_existe');
    expect(
      elFallo(
        await api.ejecutar(await api.entrar(PABLO), 'reimprimir_el_pedido', { cuenta_id: pedido }),
      ),
    ).not.toBe('');
  });
});

describe('lo que sale al final (0185, 5.4)', () => {
  const losDelFinal = async () =>
    losDatos<{ alFinal: string[] }>(await api.consultar(await en(ROSA), 'la_carta_de_la_sala'))
      .alFinal;

  it('lo de un tipo «al final», y un café aunque esté en «Bebidas»; la caña y la pizza, no', async () => {
    const alFinal = await losDelFinal();
    expect(alFinal).toContain(plato['Beefeater con tónica']);
    expect(alFinal).toContain(plato['Café con leche']);
    expect(alFinal).not.toContain(plato['Caña']);
    expect(alFinal).not.toContain(plato['Margarita']);
  });

  it('una sección «Cafés» creada sin decir cuándo sale, al final, como dice su nombre', async () => {
    const rosa = await api.entrar(ROSA);
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Cafés de la casa' }),
    );
    const { creados } = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: seccionId,
        platos: [{ nombre: 'Bombón', precio_centimos: 180 }],
      }),
    );
    expect(await losDelFinal()).toContain(creados[0]?.platoId);
  });

  it('si su tipo pasa a «con la comida», deja de salir al final', async () => {
    losDatos(
      await api.ejecutar(await api.entrar(ROSA), 'cambiar_seccion', {
        seccion_id: seccion['Gintonics'],
        nombre: 'Gintonics',
        sale_al_final: false,
      }),
    );
    expect(await losDelFinal()).not.toContain(plato['Beefeater con tónica']);
  });
});
