import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **Los cambios llegan a la cocina** (0218, la A y la B de la 0217), contra la base y con la API entera:
 *
 *   · la nota, el pase, un plato por otro, la nota de la mesa, la alergia y la mesa que cambia de sitio
 *     salen en papel y en la pantalla, con lo de antes y lo nuevo
 *   · **solo si está mandado y por salir**, y cada sitio lo suyo: la barra también
 *   · el cambio va detrás de su plato, no sale dos veces y dice cuál vale si cambia tres
 *   · con la base sin migrar, el cambio se hace igual
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let llaveDeLaCaja: string;
let llaveDeLaCocina: string;
let llaveDeLaBarra: string;
let enLaCaja: string;
let sara: string;
let rosa: string;
let zonaId: string;
let numero = 1;
/** El reloj: cada orden, un poco después que la anterior. */
let pasados = 0;
const plato: Record<string, string> = {};

interface Pieza {
  tipo: string;
  texto?: string;
  siSeDibuja?: { tipo: string; texto?: string; tachado?: unknown; de?: string; a?: string } | null;
}
interface Trabajo {
  id: string;
  tipo: string;
  papel: { version: number; piezas: Pieza[] };
  impresora: { nombre: string };
}
interface Plato {
  id: string;
  nombre: string;
  nota: string | null;
  cambio: boolean;
  nuevo: boolean;
  cambioDe: string | null;
  notaDeAntes: string | null;
  paseDeAntes: number | null;
  enSuLugar: string | null;
}
interface Tarjeta {
  cuentaId: string;
  titulo: string;
  avisos: { que: string; en: string; hace: number; quien: string | null; alergias: string[] }[];
  mesaDeAntes: string[];
  notaDeAntes: string | null;
  alergiasQuitadas: string[];
  pases: { platos: Plato[] }[];
}

async function enElAparato(llave: string, correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llave, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llave);
}
async function vincular(funcion: string, nombre: string) {
  const { codigo } = losDatos<{ codigo: string }>(
    await api.ejecutar(enLaCaja, 'sacar_codigo_para_vincular', { funcion, nombre }),
  );
  return losDatos<{ llave: string }>(await api.ejecutar(null, 'vincular_con_codigo', { codigo }))
    .llave;
}
const hacer = async <T = unknown>(
  orden: string,
  entrada: Record<string, unknown>,
  quien = sara,
) => {
  pasados += 5_000;
  return losDatos<T>(await api.ejecutar(quien, orden, entrada));
};

/** Lo que recoge la caja ahora, dado por impreso: cada papel, con sus textos. */
async function losPapeles(): Promise<
  { donde: string; textos: string[]; papel: Trabajo['papel'] }[]
> {
  const { trabajos } = losDatos<{ trabajos: Trabajo[] }>(
    await api.ejecutar(null, 'la_cola_de_la_caja', { llave: llaveDeLaCaja }),
  );
  if (trabajos.length > 0) {
    losDatos(
      await api.ejecutar(null, 'apuntar_lo_impreso', {
        llave: llaveDeLaCaja,
        trabajos: trabajos.map((t) => ({ id: t.id, salio: true })),
      }),
    );
  }
  return trabajos.map((t) => ({
    donde: t.impresora.nombre,
    textos: t.papel.piezas.flatMap((x) =>
      x.texto === undefined || x.texto === '' ? [] : [x.texto],
    ),
    papel: t.papel,
  }));
}
const laTarjeta = async (cuenta: string, llave = llaveDeLaCocina) => {
  const p = losDatos<{ enMarcha: Tarjeta[]; esperando: Tarjeta[]; fuera: Tarjeta[] }>(
    await api.ejecutar(null, 'la_pantalla_de_cocina', { llave }),
  );
  const t = [...p.enMarcha, ...p.esperando, ...p.fuera].find((x) => x.cuentaId === cuenta);
  if (t === undefined) throw new Error('No está en la pantalla');
  return t;
};
const suPlato = (t: Tarjeta, id: string) =>
  t.pases.flatMap((p) => p.platos).find((p) => p.id === id);

async function unaMesa(nombre?: string): Promise<{ mesa: string; nombre: string }> {
  const suNombre = nombre ?? String((numero += 1));
  const { mesaId } = await hacer<{ mesaId: string }>(
    'crear_mesa',
    { zona_id: zonaId, nombre: suNombre, plazas: 4 },
    enLaCaja,
  );
  return { mesa: mesaId, nombre: suNombre };
}
/** Una mesa con esto ya mandado, y su comanda impresa. */
async function conEstoMandado(
  que: readonly { plato: string; pase?: number; nota?: string }[],
  nombreDeLaMesa?: string,
) {
  const { mesa, nombre } = await unaMesa(nombreDeLaMesa);
  const cuenta = crypto.randomUUID();
  await hacer('abrir_mesa', { cuenta_id: cuenta, mesa_id: mesa, personas: 2 });
  const ids = que.map(() => crypto.randomUUID());
  await hacer('mandar_a_cocina', {
    cuenta_id: cuenta,
    platos: que.map((q, i) => ({
      id: ids[i],
      plato_id: plato[q.plato],
      ...(q.plato === 'Caña' ? { destino: 'barra' } : { pase: q.pase ?? 1 }),
      ...(q.nota === undefined ? {} : { nota: q.nota }),
    })),
  });
  await losPapeles();
  return { cuenta, mesa, nombre, ids: ids as [string, ...string[]] };
}
const tachar = async (linea: string, llave = llaveDeLaCocina) =>
  losDatos(await api.ejecutar(null, 'tachar_en_la_pantalla', { llave, linea_id: linea }));

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { ahora: () => new Date(Date.now() + pasados) });
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
      local_id: await base.localPorCodigo('bar-centro'),
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Cajón 1',
    }),
  ).llave;
  enLaCaja = await enElAparato(llaveDeLaCaja, ROSA);
  sara = await enElAparato(await vincular('comandero', 'Comandero 1'), SARA);
  rosa = await enElAparato(await vincular('comandero', 'Comandero 2'), ROSA);
  llaveDeLaCocina = await vincular('cocina', 'Pantalla de cocina');
  llaveDeLaBarra = await vincular('barra', 'Pantalla de barra');

  const gerente = await api.entrar(ROSA);
  const { seccionId } = await hacer<{ seccionId: string }>(
    'crear_seccion',
    { nombre: 'Todo' },
    gerente,
  );
  const nombres = ['Croquetas', 'Bravas', 'Entrecot', 'Lubina', 'Ensalada', 'Caña'];
  const { creados } = await hacer<{ creados: { platoId: string }[] }>(
    'crear_platos',
    { seccion_id: seccionId, platos: nombres.map((nombre) => ({ nombre, precio_centimos: 900 })) },
    gerente,
  );
  nombres.forEach((n, i) => (plato[n] = creados[i]?.platoId ?? ''));
  await hacer(
    'cambiar_plato',
    { plato_id: plato['Ensalada'], version: 1, alergenos: ['frutos_de_cascara'] },
    gerente,
  );
  for (const [nombre, imprime] of [
    ['Cocina', ['cocina']],
    ['Barra', ['barra']],
  ] as const) {
    await hacer(
      'guardar_impresora',
      {
        nombre,
        modelo: 'Epson TM-T20III',
        direccion: '192.168.77.31:9100',
        imprime,
        tiene_cajon: false,
      },
      enLaCaja,
    );
  }
  await hacer(
    'guardar_la_cocina_y_la_barra',
    {
      aviso_min: 10,
      tarde_min: 20,
      suena: true,
      cocina_sale_en: 'las_dos',
      barra_sale_en: 'las_dos',
    },
    enLaCaja,
  );
  zonaId = (await hacer<{ zonaId: string }>('crear_zona_de_sala', { nombre: 'Salón' }, enLaCaja))
    .zonaId;
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

beforeEach(async () => {
  await losPapeles();
});

describe('lo que cambia de un plato', () => {
  it('su nota: lo de antes tachado y lo nuevo en grande, en papel y en la pantalla', async () => {
    const { cuenta, nombre, ids } = await conEstoMandado([
      { plato: 'Entrecot', nota: 'poco hecho' },
      { plato: 'Lubina' },
    ]);
    await hacer('cambiar_plato_de_la_mesa', { linea_id: ids[0], nota: 'muy hecho' });
    const papeles = await losPapeles();
    expect(papeles).toHaveLength(1);
    expect(papeles[0]?.donde).toBe('Cocina');
    expect(papeles[0]?.textos.slice(1)).toEqual([
      'CAMBIO',
      `MESA ${nombre}`,
      '1 Entrecot',
      'ANTES: poco hecho',
      'AHORA: muy hecho',
      'Sara · Comandero 1',
    ]);
    // La versión de siempre: una caja sin actualizar lo imprime en letra.
    expect(papeles[0]?.papel.version).toBe(1);
    expect(
      papeles[0]?.papel.piezas.find((p) => p.texto?.startsWith('ANTES'))?.siSeDibuja,
    ).toMatchObject({ texto: 'poco hecho', tachado: 'entero' });
    const t = await laTarjeta(cuenta);
    expect(t.avisos).toMatchObject([{ que: 'cambio', quien: 'Sara' }]);
    expect(t.avisos[0]?.hace).toBeLessThan(60);
    expect(suPlato(t, ids[0])).toMatchObject({ nota: 'muy hecho', notaDeAntes: 'poco hecho' });
    expect(suPlato(t, ids[1] ?? '')).toMatchObject({ cambio: false, notaDeAntes: null });
  });

  it('tres veces seguidas: el papel dice cuál es, y se tacha solo lo último', async () => {
    const { cuenta, ids } = await conEstoMandado([{ plato: 'Entrecot', nota: 'poco hecho' }]);
    for (const nota of ['al punto', 'muy hecho', 'poco hecho']) {
      await hacer('cambiar_plato_de_la_mesa', { linea_id: ids[0], nota });
    }
    const papeles = await losPapeles();
    expect(papeles.map((p) => [p.textos[1], ...p.textos.slice(4, 6)])).toEqual([
      ['CAMBIO', 'ANTES: poco hecho', 'AHORA: al punto'],
      ['2.º CAMBIO', 'ANTES: al punto', 'AHORA: muy hecho'],
      ['3.º CAMBIO', 'ANTES: muy hecho', 'AHORA: poco hecho'],
    ]);
    const t = await laTarjeta(cuenta);
    expect(t.avisos).toHaveLength(1);
    expect(suPlato(t, ids[0])).toMatchObject({ nota: 'poco hecho', notaDeAntes: 'muy hecho' });
  });

  it('su pase', async () => {
    const { cuenta, ids } = await conEstoMandado([
      { plato: 'Entrecot', pase: 1 },
      { plato: 'Lubina', pase: 2 },
    ]);
    const lubina = ids[1] ?? '';
    await hacer('cambiar_plato_de_la_mesa', { linea_id: lubina, pase: 1 });
    // El mismo pase otra vez no es un cambio.
    await hacer('cambiar_plato_de_la_mesa', { linea_id: lubina, pase: 1 });
    const papeles = await losPapeles();
    expect(papeles.map((p) => p.textos.slice(3, 6))).toEqual([
      ['1 Lubina', 'ANTES: 2.º', 'AHORA: 1.º'],
    ]);
    expect(suPlato(await laTarjeta(cuenta), lubina)).toMatchObject({ paseDeAntes: 2 });
  });

  it('un plato por otro, en una sola fila; y otra vez, «2.º CAMBIO»', async () => {
    const { cuenta, ids } = await conEstoMandado([{ plato: 'Croquetas' }, { plato: 'Lubina' }]);
    const bravas = crypto.randomUUID();
    await hacer('cambiar_un_plato', {
      linea_id: ids[0],
      por: { id: bravas, plato_id: plato['Bravas'], nota: 'salsa aparte' },
      estaba_hecho: false,
    });
    expect((await losPapeles()).map((p) => [p.textos[1], ...p.textos.slice(3, 6)])).toEqual([
      ['CAMBIO', 'ANTES: 1 Croquetas', 'AHORA: 1 Bravas', '  » salsa aparte'],
    ]);
    const t = await laTarjeta(cuenta);
    expect(t.avisos).toMatchObject([{ que: 'cambio', quien: 'Sara' }]);
    expect(suPlato(t, bravas)).toMatchObject({ cambioDe: '1 Croquetas' });
    expect(suPlato(t, ids[0])).toMatchObject({ enSuLugar: bravas });

    const ensalada = crypto.randomUUID();
    await hacer('cambiar_un_plato', {
      linea_id: bravas,
      por: { id: ensalada, plato_id: plato['Ensalada'] },
      estaba_hecho: false,
    });
    expect((await losPapeles()).map((p) => [p.textos[1], ...p.textos.slice(3, 5)])).toEqual([
      ['2.º CAMBIO', 'ANTES: 1 Bravas', 'AHORA: 1 Ensalada'],
    ]);
  });

  it('si lo de antes ya salió, o era de la barra, para la cocina es un plato nuevo', async () => {
    const { cuenta, ids } = await conEstoMandado([{ plato: 'Croquetas' }, { plato: 'Caña' }]);
    await tachar(ids[0]);
    const bravas = crypto.randomUUID();
    await hacer('cambiar_un_plato', {
      linea_id: ids[0],
      por: { id: bravas, plato_id: plato['Bravas'] },
    });
    const [unico, ...mas] = await losPapeles();
    expect(mas).toEqual([]);
    expect(unico?.textos.join(' ')).toMatch(/1 +Bravas/);
    expect(unico?.textos.join(' ')).not.toMatch(/CAMBIO|ANTES|Croquetas/);
    const t = await laTarjeta(cuenta);
    expect(t.avisos).toEqual([]);
    expect(suPlato(t, bravas)).toMatchObject({ cambioDe: null, nuevo: true });

    const lubina = crypto.randomUUID();
    await hacer('cambiar_un_plato', {
      linea_id: ids[1],
      por: { id: lubina, plato_id: plato['Lubina'] },
      estaba_hecho: false,
    });
    const dos = await losPapeles();
    expect(dos.map((p) => p.donde).sort()).toEqual(['Barra', 'Cocina']);
    expect(dos.find((p) => p.donde === 'Barra')?.textos).toContain('ANULADO');
    expect(dos.find((p) => p.donde === 'Cocina')?.textos.join(' ')).not.toContain('ANTES');
  });

  it('de lo que no se ha mandado y de lo ya servido no se avisa a nadie', async () => {
    const { cuenta, mesa, ids } = await conEstoMandado([{ plato: 'Entrecot', nota: 'poco hecho' }]);
    const sinMandar = crypto.randomUUID();
    await hacer('pedir', {
      cuenta_id: cuenta,
      platos: [{ id: sinMandar, plato_id: plato['Lubina'], pase: 1, nota: 'sin sal' }],
    });
    await hacer('cambiar_plato_de_la_mesa', { linea_id: sinMandar, nota: 'con sal' });
    await tachar(ids[0]);
    await hacer('cambiar_plato_de_la_mesa', { linea_id: ids[0], nota: 'muy hecho' });
    await hacer('cambiar_la_mesa', { cuenta_id: cuenta, nota_para_cocina: 'sin prisa' });
    await hacer('cambiar_las_alergias', { cuenta_id: cuenta, alergenos: ['gluten'] });
    const otra = await unaMesa();
    await hacer('cambiar_de_mesa', { cuenta_id: cuenta, mesa_id: otra.mesa });
    await hacer('cambiar_de_mesa', { cuenta_id: cuenta, mesa_id: mesa });
    expect(await losPapeles()).toEqual([]);
    expect((await laTarjeta(cuenta)).avisos).toEqual([]);
  });
});

describe('lo que cambia de toda la mesa', () => {
  it('la nota para cocina, a la cocina y a la barra si las dos tienen algo por salir', async () => {
    const { cuenta, ids } = await conEstoMandado([{ plato: 'Entrecot' }, { plato: 'Caña' }]);
    await hacer('cambiar_la_mesa', { cuenta_id: cuenta, nota_para_cocina: 'sin prisa' });
    expect((await losPapeles()).map((p) => p.donde).sort()).toEqual(['Barra', 'Cocina']);
    await tachar(ids[1] ?? '', llaveDeLaBarra);
    await hacer('cambiar_la_mesa', { cuenta_id: cuenta, nota_para_cocina: 'primero lo del niño' });
    const papeles = await losPapeles();
    expect(papeles.map((p) => [p.donde, ...p.textos.slice(1, 2), ...p.textos.slice(3, 6)])).toEqual(
      [
        [
          'Cocina',
          '2.º CAMBIO',
          'NOTA PARA COCINA',
          'ANTES: sin prisa',
          'AHORA: primero lo del niño',
        ],
      ],
    );
    expect(await laTarjeta(cuenta)).toMatchObject({ notaDeAntes: 'sin prisa' });
  });

  it('una alergia dicha después de pedir, con el plato que la lleva; y si se quita, tachada', async () => {
    const { cuenta, nombre, ids } = await conEstoMandado([
      { plato: 'Ensalada' },
      { plato: 'Entrecot' },
    ]);
    await hacer('cambiar_las_alergias', { cuenta_id: cuenta, alergenos: ['frutos_de_cascara'] });
    expect((await losPapeles()).map((p) => p.textos.slice(1, 6))).toEqual([
      ['ALERGIA NUEVA', `MESA ${nombre}`, 'FRUTOS SECOS', '1 Ensalada', '  LLEVA FRUTOS SECOS'],
    ]);
    expect((await laTarjeta(cuenta)).avisos).toMatchObject([
      { que: 'alergia', alergias: ['frutos_de_cascara'] },
    ]);
    await hacer('cambiar_las_alergias', { cuenta_id: cuenta, alergenos: [] });
    expect((await losPapeles()).map((p) => p.textos.slice(3, 6))).toEqual([
      ['ALERGIA EN LA MESA', 'ANTES: FRUTOS SECOS', 'AHORA: sin alergias'],
    ]);
    const t = await laTarjeta(cuenta);
    expect(t).toMatchObject({
      avisos: [{ que: 'cambio' }],
      alergiasQuitadas: ['frutos_de_cascara'],
    });
    // Al salir lo último, no queda ningún aviso: la cocina no toca nada.
    for (const id of ids) await tachar(id);
    expect((await laTarjeta(cuenta)).avisos).toEqual([]);
  });

  it('la mesa que cambia de sitio: de la de antes a la nueva, también con un nombre largo', async () => {
    const { cuenta, nombre } = await conEstoMandado([{ plato: 'Entrecot' }]);
    const terraza = await unaMesa('Terraza 12');
    await hacer('cambiar_de_mesa', { cuenta_id: cuenta, mesa_id: terraza.mesa });
    // Otra vez a la misma: no cambia nada.
    await hacer('cambiar_de_mesa', { cuenta_id: cuenta, mesa_id: terraza.mesa });
    const papeles = await losPapeles();
    expect(papeles.map((p) => p.textos.slice(1, 4))).toEqual([
      ['CAMBIO DE MESA', `ANTES: MESA ${nombre}`, 'AHORA: MESA TERRAZA 12'],
    ]);
    expect(
      papeles[0]?.papel.piezas.find((p) => p.siSeDibuja?.tipo === 'cambio_de_mesa'),
    ).toMatchObject({
      siSeDibuja: { de: nombre, a: 'TERRAZA 12' },
    });
    expect(await laTarjeta(cuenta)).toMatchObject({
      titulo: 'Mesa Terraza 12',
      mesaDeAntes: [`Mesa ${nombre}`],
      avisos: [{ que: 'mesa', quien: 'Sara' }],
    });
    // Lo que se pide después ya nace en la nueva: cuando sale lo de antes, no queda aviso.
    await hacer('mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [{ id: crypto.randomUUID(), plato_id: plato['Bravas'], pase: 1 }],
    });
    const deAntes = (await laTarjeta(cuenta)).pases[0]?.platos[0]?.id ?? '';
    await tachar(deAntes);
    expect(await laTarjeta(cuenta)).toMatchObject({ avisos: [], mesaDeAntes: [] });
  });

  it('al juntar, lo que venía de la otra dice dónde va; su nota y su alergia no se pierden', async () => {
    const a = await conEstoMandado([{ plato: 'Ensalada' }]);
    const b = await conEstoMandado([{ plato: 'Entrecot' }]);
    await hacer('cambiar_la_mesa', { cuenta_id: a.cuenta, nota_para_cocina: 'sin prisa' });
    await hacer('cambiar_la_mesa', { cuenta_id: b.cuenta, nota_para_cocina: 'cumpleaños' });
    await hacer('cambiar_las_alergias', { cuenta_id: b.cuenta, alergenos: ['frutos_de_cascara'] });
    await losPapeles();
    await hacer('juntar_mesas', { cuenta_id: a.cuenta, con: b.cuenta });
    expect((await losPapeles()).map((p) => p.textos.slice(1, 5))).toEqual([
      [
        'CAMBIO DE MESA',
        `ANTES: MESA ${b.nombre}`,
        `AHORA: MESA ${a.nombre}`,
        'Sara · Comandero 1',
      ],
      ['ALERGIA NUEVA', `MESA ${a.nombre}`, 'FRUTOS SECOS', '1 Ensalada'],
    ]);
    const t = await laTarjeta(a.cuenta);
    // La alergia, lo primero; el cambio es el de su nota, de antes de juntarlas.
    expect(t.avisos.map((x) => x.que)).toEqual(['alergia', 'cambio', 'mesa']);
    expect(t.mesaDeAntes).toEqual([`Mesa ${b.nombre}`]);
    const [fila] = (
      await base.bd.query<{ nota: string }>(
        'select nota_para_cocina as nota from estook.cuenta where id = $1',
        [a.cuenta],
      )
    ).rows;
    expect(fila?.nota).toBe('sin prisa · cumpleaños');
  });
});

describe('en su orden, una vez y sin parar a nadie', () => {
  it('el cambio va detrás de su plato, aunque traiga una hora de antes', async () => {
    const { mesa, nombre } = await unaMesa();
    const cuenta = crypto.randomUUID();
    const linea = crypto.randomUUID();
    await hacer('abrir_mesa', { cuenta_id: cuenta, mesa_id: mesa, personas: 2 });
    await hacer('mandar_a_cocina', {
      cuenta_id: cuenta,
      platos: [{ id: linea, plato_id: plato['Entrecot'], pase: 1, nota: 'poco hecho' }],
    });
    // Otro camarero, que pidió su cambio un instante antes y esperó su turno.
    pasados -= 9_000;
    await hacer('cambiar_plato_de_la_mesa', { linea_id: linea, nota: 'muy hecho' }, rosa);
    pasados += 9_000;
    // Con la impresora apagada: se da la primera, y el cambio espera a saber si salió.
    const { trabajos } = losDatos<{ trabajos: Trabajo[] }>(
      await api.ejecutar(null, 'la_cola_de_la_caja', { llave: llaveDeLaCaja }),
    );
    expect(trabajos.map((t) => t.papel.piezas.some((p) => p.texto === 'CAMBIO'))).toEqual([
      false,
      true,
    ]);
    // La caja se queda con los dos sin contestar; el siguiente de esa mesa no se adelanta.
    await hacer('cambiar_plato_de_la_mesa', { linea_id: linea, nota: 'al punto' });
    expect(await losPapeles()).toEqual([]);
    pasados += 61_000;
    const todos = await losPapeles();
    expect(todos.map((p) => p.textos.find((t) => /^(2\.º )?CAMBIO$/.test(t)) ?? 'comanda')).toEqual(
      ['comanda', 'CAMBIO', '2.º CAMBIO'],
    );
    expect(todos.every((p) => p.textos.join(' ').includes(`MESA ${nombre}`))).toBe(true);
  });

  it('el mismo toque repetido no saca otro papel', async () => {
    const { ids } = await conEstoMandado([{ plato: 'Entrecot' }]);
    const clave = crypto.randomUUID();
    const orden = { linea_id: ids[0], nota: 'sin sal' };
    losDatos(await api.ejecutar(sara, 'cambiar_plato_de_la_mesa', orden, clave));
    losDatos(await api.ejecutar(sara, 'cambiar_plato_de_la_mesa', orden, clave));
    // Y pedido otra vez de verdad: ya está así.
    losDatos(await api.ejecutar(rosa, 'cambiar_plato_de_la_mesa', orden));
    expect(await losPapeles()).toHaveLength(1);
  });

  it('con la API antes que la migración, el cambio se hace y sale en papel igual', async () => {
    const { cuenta, ids } = await conEstoMandado([{ plato: 'Entrecot', nota: 'poco hecho' }]);
    await base.bd.exec(`
      alter table estook.linea_de_cuenta rename column cambios to cambios_de_despues;
      alter table estook.cuenta rename column cambios to cambios_de_despues;
    `);
    try {
      await hacer('cambiar_plato_de_la_mesa', { linea_id: ids[0], nota: 'muy hecho' });
      await hacer('cambiar_la_mesa', { cuenta_id: cuenta, nota_para_cocina: 'sin prisa' });
      expect(await losPapeles()).toHaveLength(2);
      const t = await laTarjeta(cuenta);
      expect(t.avisos).toMatchObject([{ que: 'cambio', quien: null }]);
      expect(suPlato(t, ids[0])).toMatchObject({ nota: 'muy hecho', cambio: true });
    } finally {
      await base.bd.exec(`
        alter table estook.linea_de_cuenta rename column cambios_de_despues to cambios;
        alter table estook.cuenta rename column cambios_de_despues to cambios;
      `);
    }
  });
});
