import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **«Añadir bebida», por tres caminos** (0190, la parte 3; migración 0167), contra una base de verdad.
 * Antes era «Monta tus bebidas» (0114), que pasa a ser esta misma pantalla en el TPV.
 *
 *   · lo que lee la hoja: las bebidas del almacén con su ración, las botellas, los refrescos, las
 *     dosis de la casa
 *   · **del almacén**, con su ración, en su tipo y con su coste; y el alta en el mismo paso
 *   · **combinado**: la dosis más el refresco de media, y el «¿Con qué?» que resta el elegido
 *   · **elaborada**: los cafés sin escandallos (el kilo de café, el litro de leche, la dosis), y
 *     «Crea la tuya»
 *   · las dosis de la casa (0167), y quién añade: la camarera no
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let barCentro: string;
let llaveDeLaCaja: string;
let llaveDelMovil: string;
let rosa: string;
const producto: Record<string, string> = {};

/** Entrar con el PIN; en un comandero, fichando antes en la caja (0115). */
async function enElAparato(llave: string, correo: string): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llave, base.pinDe(correo, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llave);
}

interface ParaAnadir {
  dosis: { copaMl: number; copaDeVinoMl: number; cafeG: number };
  puede: { anadir: boolean; combinado: boolean; altaEnElAlmacen: boolean; verCostes: boolean };
  delAlmacen: {
    productoId: string;
    nombre: string;
    raciones: { nombre: string; cantidad: number; unidad: string; platoId: string | null }[];
    tipo: { nombre: string; seccionId: string | null } | null;
  }[];
  botellas: { productoId: string; nombre: string; destilado: boolean }[];
  refrescos: { productoId: string; nombre: string; costeMilesimas: number | null }[];
  ingredientes: { productoId: string; nombre: string }[];
  cafes: {
    cafe: { productoId: string } | null;
    leche: { productoId: string } | null;
    lista: { clave: string; platoId: string | null }[];
  };
}

interface Carta {
  secciones: { id: string; nombre: string }[];
  platos: {
    id: string;
    nombre: string;
    seccionId: string | null;
    tieneFicha: boolean;
    vinculadoA: { id: string; racion: string | null } | null;
  }[];
}

const paraAnadir = async (token: string) =>
  losDatos<ParaAnadir>(await api.consultar(token, 'las_bebidas_para_anadir'));
const laCarta = async () => losDatos<Carta>(await api.consultar(rosa, 'mi_carta'));
/** Lo que cuesta cada plato, en céntimos, como lo ve Escandallos. */
const elCosteDe = async (platoId: string) =>
  losDatos<{ platos: { id: string; coste?: { costeCentimos: number | null } }[] }>(
    await api.consultar(rosa, 'mis_fichas'),
  ).platos.find((p) => p.id === platoId)?.coste?.costeCentimos;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  barCentro = await base.localPorCodigo('bar-centro');
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Cajón 1',
    }),
  ).llave;
  rosa = await api.entrar(ROSA);
  const enLaCaja = await enElAparato(llaveDeLaCaja, ROSA);
  llaveDelMovil = losDatos<{ llave: string }>(
    await api.ejecutar(null, 'vincular_con_codigo', {
      codigo: losDatos<{ codigo: string }>(
        await api.ejecutar(enLaCaja, 'sacar_codigo_para_vincular', {
          funcion: 'comandero',
          nombre: 'Móvil de Sara',
          persona_id: await base.personaPorCorreo(SARA),
        }),
      ).codigo,
    }),
  ).llave;
  // El almacén de Bar Centro, con su precio: sin café ni leche, que se dan de alta con los cafés.
  const familia = async (nombre: string) => {
    const ya = await base.bd.query<{ id: string }>(
      `select id::text as id from estook.categoria_de_producto where local_id = $1 and nombre = $2`,
      [barCentro, nombre],
    );
    if (ya.rows[0] !== undefined) return ya.rows[0].id;
    return (
      (
        await base.bd.query<{ id: string }>(
          `insert into estook.categoria_de_producto (local_id, nombre) values ($1, $2) returning id::text as id`,
          [barCentro, nombre],
        )
      ).rows[0]?.id ?? ''
    );
  };
  const conAlcohol = await familia('Bebidas con alcohol');
  const sinAlcohol = await familia('Bebidas sin alcohol');
  await familia('Café e infusiones');
  await familia('Lácteos');
  const poner = async (
    nombre: string,
    categoria: string,
    datos: { unidad_de_uso: 'ml' | 'ud'; formato: string; factor: number; precio_centimos: number },
  ) => {
    producto[nombre] = losDatos<{ productoId: string }>(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre,
        categoria_id: categoria,
        zona: 'sala',
        ...datos,
      }),
    ).productoId;
  };
  // El barril de 30 l a 60 €: 0,2 céntimos el mililitro, la caña de 200 ml cuesta 0,40 €.
  await poner('Cerveza de barril', conAlcohol, {
    unidad_de_uso: 'ml',
    formato: 'Barril 30 l',
    factor: 30_000,
    precio_centimos: 6000,
  });
  // La botella de 70 cl a 14 €: 2 céntimos el mililitro, la dosis de 50 ml cuesta 1 €.
  await poner('Ron Havana 7', conAlcohol, {
    unidad_de_uso: 'ml',
    formato: 'Botella 70 cl',
    factor: 700,
    precio_centimos: 1400,
  });
  await poner('Ginebra Beefeater', conAlcohol, {
    unidad_de_uso: 'ml',
    formato: 'Botella 70 cl',
    factor: 700,
    precio_centimos: 1400,
  });
  await poner('Coca-Cola', sinAlcohol, {
    unidad_de_uso: 'ud',
    formato: 'Lata',
    factor: 1,
    precio_centimos: 60,
  });
  await poner('Tónica', sinAlcohol, {
    unidad_de_uso: 'ud',
    formato: 'Botellín',
    factor: 1,
    precio_centimos: 80,
  });
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('lo que lee la hoja', () => {
  it('las bebidas del almacén con su ración, las botellas, los refrescos y las dosis de la casa', async () => {
    const leido = await paraAnadir(rosa);
    expect(leido.dosis).toEqual({ copaMl: 50, copaDeVinoMl: 150, cafeG: 7 });
    expect(leido.puede).toMatchObject({ anadir: true, combinado: true, altaEnElAlmacen: true });
    const barril = leido.delAlmacen.find((b) => b.nombre === 'Cerveza de barril');
    expect(barril?.raciones[0]).toMatchObject({ nombre: 'Caña', cantidad: 200, unidad: 'ml' });
    expect(barril?.tipo?.nombre).toBe('Cervezas');
    expect(leido.botellas.filter((b) => b.destilado).map((b) => b.nombre)).toEqual([
      'Ginebra Beefeater',
      'Ron Havana 7',
    ]);
    expect(leido.refrescos.map((r) => [r.nombre, r.costeMilesimas])).toEqual([
      ['Coca-Cola', 60_000],
      ['Tónica', 80_000],
    ]);
    // Sin café ni leche en el almacén: se escriben en la hoja y se dan de alta al guardar.
    expect(leido.cafes.cafe).toBeNull();
    expect(leido.cafes.leche).toBeNull();
    // Y la ligera, para el pie de Tipos de bebida.
    expect(losDatos(await api.consultar(rosa, 'las_dosis_de_la_casa'))).toEqual({
      copaMl: 50,
      copaDeVinoMl: 150,
      cafeG: 7,
    });
  });
});

describe('1 · del almacén, con su ración', () => {
  it('la caña, 200 ml del barril, en su tipo y con su coste; y no se repite', async () => {
    const { platoId, seccionId } = losDatos<{ platoId: string; seccionId: string | null }>(
      await api.ejecutar(rosa, 'anadir_del_almacen', {
        producto_id: producto['Cerveza de barril'],
        cantidad: 200,
        unidad: 'ml',
        nombre: 'Caña',
        precio_centimos: 200,
      }),
    );
    const carta = await laCarta();
    const cana = carta.platos.find((p) => p.id === platoId);
    expect(cana?.vinculadoA).toMatchObject({
      id: producto['Cerveza de barril'],
      racion: '200 ml',
    });
    // En su tipo, Cervezas, que se crea si el local no lo tenía.
    expect(cana?.seccionId).toBe(seccionId);
    expect(carta.secciones.find((s) => s.id === seccionId)?.nombre).toBe('Cervezas');
    expect(await elCosteDe(platoId)).toBe(40);
    // La hoja ya la da por puesta.
    expect(
      (await paraAnadir(rosa)).delAlmacen
        .find((b) => b.nombre === 'Cerveza de barril')
        ?.raciones.find((r) => r.nombre === 'Caña')?.platoId,
    ).toBe(platoId);
  });

  it('¿no está en el almacén? Se da de alta en el mismo paso, y desde entonces se descuenta', async () => {
    const { platoId } = losDatos<{ platoId: string }>(
      await api.ejecutar(rosa, 'anadir_del_almacen', {
        nuevo: {
          nombre: 'Mahou botellín',
          contenido_ml: null,
          formato: 'Lata o botellín',
          precio_centimos: 50,
        },
        cantidad: 1,
        unidad: 'ud',
        nombre: 'Mahou',
        precio_centimos: 250,
      }),
    );
    const { rows } = await base.bd.query<{ unidad: string }>(
      `select unidad_de_uso as unidad from estook.producto where local_id = $1 and nombre = 'Mahou botellín'`,
      [barCentro],
    );
    expect(rows).toEqual([{ unidad: 'ud' }]);
    expect(await elCosteDe(platoId)).toBe(50);
  });

  it('o el producto o uno nuevo: ni los dos ni ninguno', async () => {
    expect(
      elFallo(
        await api.ejecutar(rosa, 'anadir_del_almacen', {
          cantidad: 1,
          unidad: 'ud',
          nombre: 'Nada',
          precio_centimos: 100,
        }),
      ),
    ).toBe('faltan_datos');
  });
});

describe('2 · combinado', () => {
  it('la dosis de su botella más el refresco de media, y el «¿Con qué?» que se pide en dos toques', async () => {
    const enLaCaja = await enElAparato(llaveDeLaCaja, ROSA);
    const havana = losDatos<{ platoId: string; seccionId: string | null; grupoId: string }>(
      await api.ejecutar(enLaCaja, 'anadir_combinado', {
        producto_id: producto['Ron Havana 7'],
        nombre: 'Havana 7',
        precio_centimos: 800,
        refrescos: [producto['Coca-Cola'], producto['Tónica']],
        solo_con_hielo: true,
      }),
    );
    // El coste entero: 1 € de ron (50 ml) más 0,70 € de refresco de media (0,60 y 0,80).
    expect(await elCosteDe(havana.platoId)).toBe(170);
    const carta = await laCarta();
    expect(carta.platos.find((p) => p.id === havana.platoId)?.vinculadoA?.racion).toBe('50 ml');
    expect(carta.secciones.find((s) => s.id === havana.seccionId)?.nombre).toBe('Copas y cócteles');

    const grupos = losDatos<{
      grupos: {
        id: string;
        nombre: string;
        minimo: number;
        maximo: number;
        opciones: { nombre: string; anade: { productoId: string } | null }[];
      }[];
    }>(await api.consultar(enLaCaja, 'los_grupos_de_opciones'));
    const conQue = grupos.grupos.find((g) => g.id === havana.grupoId);
    expect(conQue).toMatchObject({ nombre: '¿Con qué?', minimo: 1, maximo: 1 });
    expect(conQue?.opciones.map((o) => o.nombre).sort()).toEqual([
      'Coca-Cola',
      'Solo, con hielo',
      'Tónica',
    ]);

    // Otra copa con lo mismo usa el mismo «¿Con qué?», con su dosis.
    const beefeater = losDatos<{ platoId: string; grupoId: string }>(
      await api.ejecutar(enLaCaja, 'anadir_combinado', {
        producto_id: producto['Ginebra Beefeater'],
        dosis_ml: 60,
        nombre: 'Beefeater',
        precio_centimos: 750,
        refrescos: [producto['Tónica'], producto['Coca-Cola']],
        solo_con_hielo: true,
      }),
    );
    expect(beefeater.grupoId).toBe(havana.grupoId);
    expect(await elCosteDe(beefeater.platoId)).toBe(190);

    // En la sala: un Havana 7 con Coca-Cola, al precio de la copa.
    const sara = await enElAparato(llaveDelMovil, SARA);
    const sala = losDatos<{
      paginas: {
        platos: {
          id: string;
          nombre: string;
          grupos: { opciones: { id: string; nombre: string }[] }[];
        }[];
      }[];
    }>(await api.consultar(sara, 'la_carta_de_la_sala'));
    const enLaSala = sala.paginas.flatMap((g) => g.platos).find((p) => p.nombre === 'Havana 7');
    const cocaCola = enLaSala?.grupos[0]?.opciones.find((o) => o.nombre === 'Coca-Cola')?.id;
    expect(cocaCola).toBeDefined();
    const cuenta = crypto.randomUUID();
    losDatos(await api.ejecutar(sara, 'abrir_mesa', { cuenta_id: cuenta, tipo: 'barra' }));
    losDatos(
      await api.ejecutar(sara, 'pedir', {
        cuenta_id: cuenta,
        platos: [{ id: crypto.randomUUID(), plato_id: enLaSala?.id, opciones: [cocaCola] }],
      }),
    );
    const mesa = losDatos<{
      platos: { nombre: string; precioCentimos: number; opciones: string[] }[];
    }>(await api.consultar(sara, 'la_mesa', { cuenta_id: cuenta }));
    expect(mesa.platos[0]).toMatchObject({
      nombre: 'Havana 7',
      precioCentimos: 800,
      opciones: ['Coca-Cola'],
    });
  });
});

/**
 * **La hoja de la copa** (0199, parte 2, punto 12): su precio, su dosis y sus refrescos. Havana 7 y
 * Beefeater comparten los suyos desde arriba.
 */
describe('cambiar una copa', () => {
  interface LaCopa {
    botella: string | null;
    dosisMl: number | null;
    puedeCambiarLaDosis: boolean;
    grupoId: string | null;
    refrescos: { productoId: string; nombre: string; puesto: boolean; suma: number }[];
    sinRefresco: { nombre: string; puesto: boolean }[];
    tambienEn: string[];
  }
  const elPlatoDe = async (nombre: string) =>
    (await laCarta()).platos.find((p) => p.nombre === nombre)?.id ?? '';
  const laCopa = async (caja: string, plato: string) =>
    losDatos<LaCopa>(await api.consultar(caja, 'la_copa', { plato_id: plato }));
  const losPuestos = (c: LaCopa) => c.refrescos.filter((r) => r.puesto).map((r) => r.nombre);
  const lasOpciones = async (grupoId: string | null) =>
    (
      await base.bd.query<{ id: string; nombre: string; precio: number; anade: string | null }>(
        `select id::text as id, nombre, precio_centimos as precio, anade_producto_id::text as anade
           from estook.opcion_de_grupo where grupo_id = $1 order by orden`,
        [grupoId],
      )
    ).rows;

  it('la copa tiene su hoja; la caña, no', async () => {
    const caja = await enElAparato(llaveDeLaCaja, ROSA);
    const havana = await laCopa(caja, await elPlatoDe('Havana 7'));
    expect(havana).toMatchObject({
      botella: 'Ron Havana 7',
      dosisMl: 50,
      puedeCambiarLaDosis: true,
      tambienEn: ['Beefeater'],
    });
    expect(losPuestos(havana)).toEqual(['Coca-Cola', 'Tónica']);
    expect(havana.sinRefresco).toEqual([{ nombre: 'Solo, con hielo', puesto: true }]);
    const cana = (await laCarta()).platos.find((p) => p.vinculadoA?.racion === '200 ml')?.id ?? '';
    expect(elFallo(await api.consultar(caja, 'la_copa', { plato_id: cana }))).toBe('no_existe');
    const botones = losDatos<{ paginas: { botones: { nombre: string; esCopa: boolean }[] }[] }>(
      await api.consultar(caja, 'la_botonera'),
    ).paginas.flatMap((p) => p.botones);
    expect(botones.find((b) => b.nombre === 'Havana 7')?.esCopa).toBe(true);
    expect(
      botones
        .filter((b) => b.esCopa)
        .map((b) => b.nombre)
        .sort(),
    ).toEqual(['Beefeater', 'Havana 7']);
  });

  it('si comparte los refrescos hay que decir para cuáles; «solo esta» no toca a las demás', async () => {
    losDatos(
      await api.ejecutar(rosa, 'crear_producto', {
        nombre: 'Fanta de naranja',
        categoria_id: (
          await base.bd.query<{ id: string }>(
            `select categoria_id::text as id from estook.producto where id = $1`,
            [producto['Tónica']],
          )
        ).rows[0]?.id,
        zona: 'sala',
        unidad_de_uso: 'ud',
        formato: 'Lata',
        factor: 1,
        precio_centimos: 60,
      }),
    );
    const caja = await enElAparato(llaveDeLaCaja, ROSA);
    const beefeater = await elPlatoDe('Beefeater');
    const havana = await elPlatoDe('Havana 7');
    const antes = await laCopa(caja, beefeater);
    const fanta = antes.refrescos.find((r) => r.nombre === 'Fanta de naranja');
    expect(fanta?.puesto).toBe(false);
    // La tónica suma 1 € en el grupo de las dos: copiarlo no lo pierde.
    await base.bd.query(
      `update estook.opcion_de_grupo set precio_centimos = 100 where grupo_id = $1 and nombre = 'Tónica'`,
      [antes.grupoId],
    );
    const conQue = {
      refrescos: [producto['Tónica'] ?? '', fanta?.productoId ?? ''],
      sin_refresco: ['Solo, con hielo'],
    };
    expect(
      elFallo(
        await api.ejecutar(caja, 'cambiar_la_copa', { plato_id: beefeater, con_que: conQue }),
      ),
    ).toBe('faltan_datos');
    losDatos(
      await api.ejecutar(caja, 'cambiar_la_copa', {
        plato_id: beefeater,
        dosis_ml: 45,
        precio_centimos: 780,
        con_que: { ...conQue, para: 'esta' },
      }),
    );
    const despues = await laCopa(caja, beefeater);
    expect(despues).toMatchObject({ dosisMl: 45, tambienEn: [] });
    expect(despues.grupoId).not.toBe(antes.grupoId);
    expect(losPuestos(despues)).toEqual(['Fanta de naranja', 'Tónica']);
    expect(despues.refrescos.find((r) => r.nombre === 'Tónica')?.suma).toBe(100);
    // La otra copa, como estaba; y lo que lleva cada refresco baja del almacén, una unidad.
    expect(losPuestos(await laCopa(caja, havana))).toEqual(['Coca-Cola', 'Tónica']);
    expect((await lasOpciones(despues.grupoId)).map((o) => [o.nombre, o.anade])).toEqual([
      ['Tónica', producto['Tónica']],
      ['Fanta de naranja', fanta?.productoId],
      ['Solo, con hielo', null],
    ]);
    const { rows } = await base.bd.query<{ precio: number }>(
      'select precio_centimos as precio from estook.plato where id = $1',
      [beefeater],
    );
    expect(rows[0]?.precio).toBe(780);
  });

  it('para todas: cambian juntas, y las opciones que se quedan son las mismas', async () => {
    const caja = await enElAparato(llaveDeLaCaja, ROSA);
    const beefeater = await elPlatoDe('Beefeater');
    const havana = await elPlatoDe('Havana 7');
    const { grupoId } = await laCopa(caja, havana);
    // Beefeater vuelve a compartir los de Havana 7.
    losDatos(
      await api.ejecutar(caja, 'poner_grupos_al_plato', {
        plato_id: beefeater,
        grupo_ids: [grupoId],
      }),
    );
    const antes = await lasOpciones(grupoId);
    const laLinea = async () =>
      (
        await base.bd.query<{ linea: unknown }>(
          `select to_jsonb(l) as linea from estook.linea_de_cuenta l where l.plato_id = $1`,
          [havana],
        )
      ).rows;
    const pedido = await laLinea();
    expect(pedido.length).toBeGreaterThan(0);
    losDatos(
      await api.ejecutar(caja, 'cambiar_la_copa', {
        plato_id: havana,
        con_que: { refrescos: [producto['Tónica']], sin_refresco: [], para: 'todas' },
      }),
    );
    expect(losPuestos(await laCopa(caja, beefeater))).toEqual(['Tónica']);
    const despues = await lasOpciones(grupoId);
    expect(despues).toEqual(antes.filter((o) => o.nombre === 'Tónica'));
    // Lo que ya se había pedido (un Havana 7 con Coca-Cola) no cambia.
    expect(await laLinea()).toEqual(pedido);
  });

  it('sin ningún refresco no se pregunta nada, y se le pueden volver a poner', async () => {
    const caja = await enElAparato(llaveDeLaCaja, ROSA);
    const beefeater = await elPlatoDe('Beefeater');
    losDatos(
      await api.ejecutar(caja, 'cambiar_la_copa', {
        plato_id: beefeater,
        con_que: { refrescos: [], sin_refresco: [], para: 'esta' },
      }),
    );
    expect((await laCopa(caja, beefeater)).grupoId).toBeNull();
    losDatos(
      await api.ejecutar(caja, 'cambiar_la_copa', {
        plato_id: beefeater,
        con_que: { refrescos: [producto['Tónica']], sin_refresco: ['Solo, con hielo'] },
      }),
    );
    const otraVez = await laCopa(caja, beefeater);
    expect(losPuestos(otraVez)).toEqual(['Tónica']);
    expect(otraVez.sinRefresco).toEqual([{ nombre: 'Solo, con hielo', puesto: true }]);
  });

  it('un refresco que no es de este almacén, no; y la camarera tampoco', async () => {
    const caja = await enElAparato(llaveDeLaCaja, ROSA);
    const beefeater = await elPlatoDe('Beefeater');
    const ponerle = (refresco: unknown, token = caja) =>
      api.ejecutar(token, 'cambiar_la_copa', {
        plato_id: beefeater,
        con_que: { refrescos: [refresco], sin_refresco: [] },
      });
    expect(elFallo(await ponerle(crypto.randomUUID()))).toBe('no_existe');
    expect(elFallo(await ponerle(producto['Cerveza de barril']))).toBe('no_existe');
    const sara = await enElAparato(llaveDelMovil, SARA);
    expect(elFallo(await ponerle(producto['Tónica'], sara))).not.toBeNull();
  });
});

describe('las dosis de la casa', () => {
  it('se cambian una vez, también la del café; y la camarera no puede', async () => {
    losDatos(
      await api.ejecutar(rosa, 'cambiar_las_dosis', {
        copa_ml: 40,
        copa_de_vino_ml: 120,
        cafe_g: 8,
      }),
    );
    expect(losDatos(await api.consultar(rosa, 'las_dosis_de_la_casa'))).toEqual({
      copaMl: 40,
      copaDeVinoMl: 120,
      cafeG: 8,
    });
    // La función, a pelo (0167): sin la carta ni los Ajustes del TPV, no.
    const sara = await base.personaPorCorreo(SARA);
    await expect(
      base.comoPersona(sara, () =>
        base.bd.query('select estook.cambiar_las_dosis_de_la_casa($1, p_cafe_g => 9)', [barCentro]),
      ),
    ).rejects.toThrow(/sin_permiso/);
  });
});

describe('3 · elaborada', () => {
  it('los cafés sin escandallos: el kilo de café, el litro de leche y la dosis', async () => {
    const hecho = losDatos<{ puestos: number; conReceta: number; seccionId: string | null }>(
      await api.ejecutar(rosa, 'anadir_cafes', {
        cafes: [
          { clave: 'solo', precio_centimos: 130 },
          { clave: 'con_leche', precio_centimos: 160 },
          { clave: 'te', precio_centimos: 150 },
        ],
        // 20 € el kilo: 2 céntimos el gramo. Y la leche, 1 € el litro.
        kilo_de_cafe_centimos: 2000,
        litro_de_leche_centimos: 100,
      }),
    );
    // El té no tiene su bolsita en el almacén: sin escandallo, no con uno falso.
    expect(hecho).toMatchObject({ puestos: 3, conReceta: 2 });
    const leido = await paraAnadir(rosa);
    expect(leido.cafes.cafe).not.toBeNull();
    expect(leido.cafes.leche).not.toBeNull();
    const carta = await laCarta();
    const solo = carta.platos.find((p) => p.nombre === 'Café solo');
    expect(solo?.seccionId).toBe(hecho.seccionId);
    expect(carta.secciones.find((s) => s.id === hecho.seccionId)?.nombre).toBe(
      'Cafés e infusiones',
    );
    // Con la dosis de la casa, 8 g: 0,16 €.
    expect(await elCosteDe(solo?.id ?? '')).toBe(16);
    expect(carta.platos.find((p) => p.nombre === 'Té')?.tieneFicha).toBe(false);
    // Lo que ya está no se repite.
    expect(
      losDatos(
        await api.ejecutar(rosa, 'anadir_cafes', {
          cafes: [{ clave: 'solo', precio_centimos: 130 }],
        }),
      ),
    ).toMatchObject({ puestos: 0 });
  });

  it('«Crea la tuya»: con lo que lleva del almacén, y su coste', async () => {
    const leche = (await paraAnadir(rosa)).cafes.leche?.productoId ?? '';
    const { platoId } = losDatos<{ platoId: string }>(
      await api.ejecutar(rosa, 'crear_tu_bebida', {
        nombre: 'Batido de vainilla',
        precio_centimos: 350,
        lineas: [{ producto_id: leche, cantidad: 250, unidad: 'ml' }],
      }),
    );
    const carta = await laCarta();
    expect(carta.platos.find((p) => p.id === platoId)?.tieneFicha).toBe(true);
    // 250 ml a 1 € el litro: 0,25 €.
    expect(await elCosteDe(platoId)).toBe(25);
  });
});

describe('quién las añade', () => {
  it('la camarera no; y en un aparato, solo la caja', async () => {
    const sara = await enElAparato(llaveDelMovil, SARA);
    expect(elFallo(await api.consultar(sara, 'las_bebidas_para_anadir'))).toBe('sin_permiso');
    expect(
      elFallo(
        await api.ejecutar(sara, 'anadir_cafes', {
          cafes: [{ clave: 'solo', precio_centimos: 1 }],
        }),
      ),
    ).toBe('sin_permiso');
    expect(elFallo(await api.ejecutar(sara, 'cambiar_las_dosis', { copa_ml: 30 }))).toBe(
      'sin_permiso',
    );
    // En la caja, Rosa sí lo ve: la misma pantalla que en Estook.
    const enLaCaja = await enElAparato(llaveDeLaCaja, ROSA);
    expect((await paraAnadir(enLaCaja)).puede.anadir).toBe(true);
  });
});
