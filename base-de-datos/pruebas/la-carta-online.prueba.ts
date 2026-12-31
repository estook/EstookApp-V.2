import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CREDITOS_DE_FOGON } from '@estook/dominio';
import { modeloDeMentira, type PeticionAFogon } from '../../servidor/ia/modelo.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **La carta online** (M12; la 0185, apartado 6; la 0194; migración 0170), contra la base:
 *
 *   · el QR enseña la carta de Estook con lo de serie, **leída sin sesión y sin nada de dentro**
 *   · lo agotado sale apagado, y se pregunta cada poco sin leer la carta entera
 *   · lo que elige el local se aplica: el diseño, lo oculto, los botones y Para llevar
 *   · la carta subida, solo si la hay; la camarera no cambia nada; **otro negocio no ve nada**
 *   · Fogón traduce lo que falta (un crédito), lo corregido a mano no lo vuelve a tocar, y el reloj
 *     traduce lo nuevo cada hora
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
const SECRETO_DEL_RELOJ = 'el-secreto-del-reloj-de-la-carta-online';

/** Fogón de mentira: «traduce» poniendo delante la lengua que le piden («EN », «CA »…), y lo apunta. */
const LA_LENGUA = { INGLÉS: 'EN', CATALÁN: 'CA', GALLEGO: 'GL', EUSKERA: 'EU' } as const;
function traduceDeMentira(peticion: PeticionAFogon): string {
  const ultimo = peticion.mensajes.at(-1)?.texto ?? '[]';
  const lista = JSON.parse(ultimo) as { i: number; texto: string }[];
  const cual = /del castellano al (\S+)/.exec(peticion.reglas)?.[1] as keyof typeof LA_LENGUA;
  return JSON.stringify({
    traducciones: lista.map((t) => ({ i: t.i, traducido: `${LA_LENGUA[cual]} ${t.texto}` })),
  });
}
const modelo = modeloDeMentira(traduceDeMentira);

const platos: Record<string, string> = {};
let entrantes: string;
let bebidas: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

interface PlatoOnline {
  id: string;
  nombre: string;
  precioCentimos: number | null;
  alergenos: string[];
  agotado: boolean;
  en: { nombre: string; descripcion: string | null } | null;
}
interface CartaOnline {
  diseno: string;
  abre: string;
  secciones: {
    id: string;
    nombre: string;
    en: string | null;
    esBebida: boolean;
    platos: PlatoOnline[];
  }[];
  botones: { reservar: string | null; llamar: string | null; web: string | null; filtro: boolean };
  paraLlevar: { envioCentimos: number | null; pedidoMinimoCentimos: number | null } | null;
  menus: {
    nombre: string;
    en: string | null;
    precioCentimos: number | null;
    partes: { nombre: string; en: string | null; platos: { nombre: string }[] }[];
  }[];
}
interface LaCarta {
  nombre: string;
  online: CartaOnline | null;
}

const laCartaPublica = async () =>
  losDatos<LaCarta>(await api.consultar(null, 'la_carta', { direccion: 'bar-centro' }));

const DE_SERIE = {
  diseno: 'con_fotos',
  abre: 'estook',
  ocultas: [] as string[],
  menu_del_dia: true,
  alergenos: true,
  agotados: true,
  idiomas: true,
  boton_reservar: true,
  boton_alergenos: true,
  boton_llamar: true,
  boton_web: true,
  para_llevar: false,
  envio_centimos: null as number | null,
  pedido_minimo_centimos: null as number | null,
};

beforeAll(async () => {
  base = await levantarBase();
  await base.bd.query(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO_DEL_RELOJ],
  );
  api = montarLaApi(base.bd, { fogon: modelo });
  rosa = await api.entrar('rosa@ejemplo.estook.com');

  entrantes = losDatos<{ seccionId: string }>(
    await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Entrantes' }),
  ).seccionId;
  bebidas = losDatos<{ seccionId: string }>(
    await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Cervezas' }),
  ).seccionId;
  for (const [seccion, lista] of [
    [
      entrantes,
      [
        { nombre: 'Croquetas de jamón', precio_centimos: 950 },
        { nombre: 'Arroz meloso', precio_centimos: 1600 },
      ],
    ],
    [bebidas, [{ nombre: 'Caña', precio_centimos: 280 }]],
  ] as const) {
    const hechos = losDatos<{ creados: { platoId: string; nombre: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', { seccion_id: seccion, platos: lista }),
    );
    for (const p of hechos.creados) platos[p.nombre] = p.platoId;
  }
  await comoDuena(`update estook.plato set alergenos = '{lacteos,gluten}' where id = $1`, [
    platos['Croquetas de jamón'],
  ]);

  const [org] = await comoDuena<{ organizacion_id: string }>(
    `select organizacion_id from estook.local where direccion_de_la_carta = 'bar-centro'`,
  );
  await comoDuena('update plataforma.fogon set encendido = true where unica');
  await comoDuena(
    `insert into plataforma.fogon_del_cliente (organizacion_id, encendido) values ($1, true)
     on conflict (organizacion_id) do update set encendido = true`,
    [org?.organizacion_id],
  );
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('la carta online, sin sesión', () => {
  it('sin tocar nada, el QR enseña la carta de Estook con su precio de sala y sus alérgenos', async () => {
    const carta = await laCartaPublica();
    expect(carta.online?.abre).toBe('estook');
    expect(carta.online?.diseno).toBe('con_fotos');
    const enLaCarta = carta.online?.secciones.find((s) => s.nombre === 'Entrantes');
    const croquetas = enLaCarta?.platos.find((p) => p.nombre === 'Croquetas de jamón');
    expect(croquetas?.precioCentimos).toBe(950);
    // En el orden del reglamento, no en el que se escribieron.
    expect(croquetas?.alergenos).toEqual(['gluten', 'lacteos']);
    // La comida primero; las bebidas, detrás.
    const nombres = carta.online?.secciones.map((s) => s.nombre) ?? [];
    expect(nombres.indexOf('Entrantes')).toBeLessThan(nombres.indexOf('Cervezas'));
  });

  it('una sección recién creada con bebidas va con las bebidas, aunque no diga de qué tipo es', async () => {
    // «Cervezas» se crea sin tipo de bebida: cuenta lo que son sus platos (la Caña, una cerveza).
    // Antes solo miraba el tipo de la sección, y en De noche salía con la comida (18-dic).
    const carta = await laCartaPublica();
    const deBeber = (nombre: string) =>
      carta.online?.secciones.find((s) => s.nombre === nombre)?.esBebida;
    expect(deBeber('Cervezas')).toBe(true);
    expect(deBeber('Entrantes')).toBe(false);
  });

  it('no sale nada de dentro: ni costes, ni recetas, ni quién marcó un agotado', async () => {
    const texto = JSON.stringify(await laCartaPublica());
    for (const palabra of ['coste', 'receta', 'quien', 'marcadoEn', 'organizacion', 'version']) {
      expect(texto).not.toContain(palabra);
    }
  });

  it('lo agotado sale apagado, y se pregunta sin leer la carta entera', async () => {
    const arroz = platos['Arroz meloso'] ?? '';
    losDatos(await api.ejecutar(rosa, 'marcar_agotado', { plato_id: arroz, hasta: 'jornada' }));
    const carta = await laCartaPublica();
    const enLaCarta = carta.online?.secciones.flatMap((s) => s.platos);
    expect(enLaCarta?.find((p) => p.id === arroz)?.agotado).toBe(true);
    expect(
      losDatos<{ agotados: string[] }>(
        await api.consultar(null, 'los_agotados_de_la_carta', { direccion: 'bar-centro' }),
      ).agotados,
    ).toEqual([arroz]);
    losDatos(await api.ejecutar(rosa, 'quitar_agotado', { plato_id: arroz }));
    expect(
      losDatos<{ agotados: string[] }>(
        await api.consultar(null, 'los_agotados_de_la_carta', { direccion: 'bar-centro' }),
      ).agotados,
    ).toEqual([]);
  });

  it('quien no ha tocado nada también dice en qué lenguas sale (0266)', async () => {
    // Sin ellas, la app cree que habla con una API de antes y no enseña los interruptores.
    const { ajustes } = losDatos<{ ajustes: { lenguas: string[] } }>(
      await api.consultar(rosa, 'la_carta_online', {}),
    );
    expect(ajustes.lenguas).toEqual(['es', 'en']);
  });

  it('un plato que no está en la carta no sale', async () => {
    const cana = platos['Caña'] ?? '';
    await comoDuena(`update estook.plato set en_la_carta = false where id = $1`, [cana]);
    const carta = await laCartaPublica();
    await comoDuena(`update estook.plato set en_la_carta = true where id = $1`, [cana]);
    expect(carta.online?.secciones.flatMap((s) => s.platos).some((p) => p.id === cana)).toBe(false);
  });

  it('una dirección que no existe no tiene agotados', async () => {
    expect(
      elFallo(await api.consultar(null, 'los_agotados_de_la_carta', { direccion: 'no-hay-tal' })),
    ).toBe('no_existe');
  });
});

describe('lo que elige el local', () => {
  it('el diseño, lo oculto, los botones y Para llevar se aplican en la carta del QR', async () => {
    const guardados = losDatos<{ diseno: string; ocultas: string[] }>(
      await api.ejecutar(rosa, 'guardar_la_carta_online', {
        ...DE_SERIE,
        diseno: 'clasica',
        // Una sección de otro sitio no se guarda.
        ocultas: [bebidas, '00000000-0000-4000-8000-000000000000'],
        boton_llamar: false,
        para_llevar: true,
        envio_centimos: 200,
        pedido_minimo_centimos: 2000,
      }),
    );
    expect(guardados.ocultas).toEqual([bebidas]);
    const carta = await laCartaPublica();
    expect(carta.online?.diseno).toBe('clasica');
    expect(carta.online?.secciones.map((s) => s.nombre)).not.toContain('Cervezas');
    expect(carta.online?.botones.llamar).toBeNull();
    expect(carta.online?.paraLlevar).toEqual({ envioCentimos: 200, pedidoMinimoCentimos: 2000 });
    const [anotado] = await comoDuena<{ accion: string }>(
      `select accion from estook.auditoria where accion = 'cambiar_la_carta_online' limit 1`,
    );
    expect(anotado?.accion).toBe('cambiar_la_carta_online');
  });

  it('sin carta subida, el QR no puede abrirla', async () => {
    expect(
      elFallo(await api.ejecutar(rosa, 'guardar_la_carta_online', { ...DE_SERIE, abre: 'subida' })),
    ).toBe('faltan_datos');
  });

  it('un envío de mentira no se guarda', async () => {
    expect(
      elFallo(
        await api.ejecutar(rosa, 'guardar_la_carta_online', {
          ...DE_SERIE,
          envio_centimos: -5,
        }),
      ),
    ).toBe('faltan_datos');
  });

  it('la camarera no cambia la carta online', async () => {
    const sara = await api.entrar('sara@ejemplo.estook.com');
    expect(elFallo(await api.ejecutar(sara, 'guardar_la_carta_online', DE_SERIE))).toBe(
      'sin_permiso',
    );
  });

  it('otro negocio no ve la carta de este ni la cambia', async () => {
    const pablo = await api.entrar('pablo@ejemplo.estook.com');
    const suya = losDatos<{ carta: { secciones: { nombre: string }[] } }>(
      await api.consultar(pablo, 'la_carta_online', {}),
    );
    expect(suya.carta.secciones.map((s) => s.nombre)).not.toContain('Entrantes');
    losDatos(
      await api.ejecutar(pablo, 'guardar_la_carta_online', { ...DE_SERIE, diseno: 'de_noche' }),
    );
    expect((await laCartaPublica()).online?.diseno).toBe('clasica');
  });
});

describe('la carta en inglés', () => {
  interface ElIngles {
    textos: {
      entidadId: string;
      campo: string;
      es: string;
      en: string | null;
      corregida: boolean;
    }[];
    faltan: number;
  }
  const elIngles = async () =>
    losDatos<{ ingles: ElIngles }>(await api.consultar(rosa, 'la_carta_online', {})).ingles;

  it('Fogón traduce lo que falta, por un crédito, y sale en la carta del QR', async () => {
    losDatos(await api.ejecutar(rosa, 'guardar_la_carta_online', DE_SERIE));
    expect((await elIngles()).faltan).toBeGreaterThan(0);
    const hecho = losDatos<{ traducidos: number; faltan: number }>(
      await api.ejecutar(rosa, 'traducir_la_carta', {}),
    );
    expect(hecho.traducidos).toBeGreaterThan(0);
    expect(hecho.faltan).toBe(0);
    const [llamada] = await comoDuena<{ creditos: number }>(
      `select creditos from estook.llamada_a_fogon where que = 'traducir_carta'`,
    );
    expect(llamada?.creditos).toBe(1);
    const croquetas = (await laCartaPublica()).online?.secciones
      .flatMap((s) => s.platos)
      .find((p) => p.nombre === 'Croquetas de jamón');
    expect(croquetas?.en?.nombre).toBe('EN Croquetas de jamón');
  });

  it('lo traducido no se vuelve a pedir: sin nada que traducir, Fogón no gasta', async () => {
    const pedidas = modelo.pedidas.length;
    expect(
      losDatos<{ traducidos: number }>(await api.ejecutar(rosa, 'traducir_la_carta', {}))
        .traducidos,
    ).toBe(0);
    expect(modelo.pedidas.length).toBe(pedidas);
  });

  it('lo corregido a mano, Fogón ya no lo toca aunque cambie el plato', async () => {
    const croquetas = platos['Croquetas de jamón'] ?? '';
    losDatos(
      await api.ejecutar(rosa, 'corregir_el_ingles', {
        textos: [
          { entidad: 'plato', entidad_id: croquetas, campo: 'nombre', en: 'Ham croquettes' },
        ],
      }),
    );
    let fila = (await elIngles()).textos.find(
      (t) => t.entidadId === croquetas && t.campo === 'nombre',
    );
    expect(fila).toMatchObject({ en: 'Ham croquettes', corregida: true });

    await comoDuena(`update estook.plato set nombre = 'Croquetas caseras' where id = $1`, [
      croquetas,
    ]);
    losDatos(await api.ejecutar(rosa, 'traducir_la_carta', {}));
    fila = (await elIngles()).textos.find((t) => t.entidadId === croquetas && t.campo === 'nombre');
    expect(fila?.en).toBe('Ham croquettes');
  });

  it('lo que cambia y no se corrigió, se vuelve a traducir', async () => {
    const arroz = platos['Arroz meloso'] ?? '';
    await comoDuena(`update estook.plato set nombre = 'Arroz meloso de setas' where id = $1`, [
      arroz,
    ]);
    expect((await elIngles()).faltan).toBe(1);
    losDatos(await api.ejecutar(rosa, 'traducir_la_carta', {}));
    const fila = (await elIngles()).textos.find(
      (t) => t.entidadId === arroz && t.campo === 'nombre',
    );
    expect(fila?.en).toBe('EN Arroz meloso de setas');
  });

  it('no se corrige un texto que no es de tu carta', async () => {
    expect(
      elFallo(
        await api.ejecutar(rosa, 'corregir_el_ingles', {
          textos: [
            {
              entidad: 'plato',
              entidad_id: '00000000-0000-4000-8000-000000000000',
              campo: 'nombre',
              en: 'Nope',
            },
          ],
        }),
      ),
    ).toBe('no_existe');
  });

  it('todo lo que se le puede pedir a Fogón cabe en la base (la lista vive en dos sitios)', async () => {
    const [restriccion] = await comoDuena<{ definicion: string }>(
      `select pg_get_constraintdef(oid) as definicion from pg_constraint
        where conname = 'llamada_a_fogon_que'`,
    );
    for (const que of Object.keys(CREDITOS_DE_FOGON)) {
      expect(restriccion?.definicion).toContain(`'${que}'`);
    }
  });

  it('el reloj traduce lo nuevo cada hora', async () => {
    const hechos = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: entrantes,
        platos: [{ nombre: 'Patatas bravas', precio_centimos: 700 }],
      }),
    );
    const bravas = hechos.creados[0]?.platoId ?? '';
    // El reloj no trabaja con los locales de ejemplo: los de la semilla, de verdad.
    await comoDuena('update estook.organizacion set es_ejemplo = false');
    await comoDuena('update estook.local set es_ejemplo = false');
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(await api.despachador.latir(quien, SECRETO_DEL_RELOJ)).not.toBeNull();
    const fila = (await elIngles()).textos.find(
      (t) => t.entidadId === bravas && t.campo === 'nombre',
    );
    expect(fila?.en).toBe('EN Patatas bravas');
  });
});

describe('el menú del día (0195)', () => {
  it('sale aparte de la carta, con sus partes, y Fogón traduce también su nombre', async () => {
    losDatos(await api.ejecutar(rosa, 'sirve_menus', { sirve: true }));
    const mis = losDatos<{
      hoy: string;
      menus: { id: string; clase: string; secciones: { id: string; nombre: string }[] }[];
    }>(await api.consultar(rosa, 'mis_menus', {}));
    const menu = mis.menus.find((m) => m.clase === 'del_dia');
    const primeros = menu?.secciones.find((x) => x.nombre === 'Primeros');
    if (menu === undefined || primeros === undefined) throw new Error('sin menú del día');
    // Que se sirva hoy, sea el día que sea en que se pase la prueba.
    await comoDuena(`update estook.menu set dias = '{1,2,3,4,5,6,7}' where id = $1`, [menu.id]);
    losDatos(
      await api.ejecutar(rosa, 'poner_plato_en_el_menu', {
        menu_id: menu.id,
        fecha: mis.hoy,
        seccion_id: primeros.id,
        nuevo: 'Lentejas estofadas',
      }),
    );

    const antes = (await laCartaPublica()).online;
    expect(antes?.menus).toHaveLength(1);
    expect(antes?.menus[0]?.nombre).toBe('Menú del día');
    expect(antes?.menus[0]?.partes[0]?.nombre).toBe('Primeros');
    expect(antes?.menus[0]?.partes[0]?.platos.map((x) => x.nombre)).toEqual(['Lentejas estofadas']);
    // El menú no se mezcla con la carta: sus platos no salen en sus secciones.
    expect(
      antes?.secciones.flatMap((x) => x.platos).some((x) => x.nombre === 'Lentejas estofadas'),
    ).toBe(false);

    losDatos(await api.ejecutar(rosa, 'traducir_la_carta', {}));
    const despues = (await laCartaPublica()).online;
    expect(despues?.menus[0]?.en).toBe('EN Menú del día');
    expect(despues?.menus[0]?.partes[0]?.en).toBe('EN Primeros');

    // Apagado en «Qué se enseña», no sale.
    losDatos(
      await api.ejecutar(rosa, 'guardar_la_carta_online', { ...DE_SERIE, menu_del_dia: false }),
    );
    expect((await laCartaPublica()).online?.menus).toEqual([]);
    losDatos(await api.ejecutar(rosa, 'guardar_la_carta_online', DE_SERIE));
  });
});

describe('en catalán, gallego y euskera (0266)', () => {
  interface Textos {
    textos: { entidad: string; entidadId: string; campo: string; es: string; en: string | null }[];
    faltan: number;
  }
  interface Leida {
    ajustes: { idiomas: boolean; lenguas: string[] };
    ingles: Textos;
    otras: Partial<Record<'ca' | 'gl' | 'eu', Textos>>;
    propuesta: string | null;
  }
  const leer = async () => losDatos<Leida>(await api.consultar(rosa, 'la_carta_online', {}));
  const guardar = async (mas: Record<string, unknown>) =>
    losDatos<{ idiomas: boolean; lenguas: string[] }>(
      await api.ejecutar(rosa, 'guardar_la_carta_online', { ...DE_SERIE, ...mas }),
    );
  const traducirTodo = async () => {
    for (let i = 0; i < 10; i += 1) {
      const hecho = losDatos<{ faltan: number }>(await api.ejecutar(rosa, 'traducir_la_carta', {}));
      if (hecho.faltan === 0) return;
    }
    throw new Error('sigue faltando algo por traducir');
  };
  type Otras = { otras?: Record<string, { nombre: string } | string> };
  const unaCana = async () => {
    const online = (await laCartaPublica()).online as unknown as {
      lenguas: string[];
      secciones: (Otras & { nombre: string; platos: (PlatoOnline & Otras)[] })[];
    };
    return {
      lenguas: online.lenguas,
      cana: online.secciones.flatMap((s) => s.platos).find((p) => p.nombre === 'Caña'),
      seccion: online.secciones.find((s) => s.nombre === 'Cervezas'),
    };
  };

  it('salen las que elige el local, y solo esas llegan al móvil del cliente', async () => {
    expect(await guardar({ idiomas_elegidos: ['eu', 'ca', 'en'] })).toMatchObject({
      idiomas: true,
      lenguas: ['es', 'ca', 'eu', 'en'],
    });
    expect((await leer()).otras.ca?.faltan).toBeGreaterThan(0);
    await traducirTodo();
    const { lenguas, cana, seccion } = await unaCana();
    expect(lenguas).toEqual(['es', 'ca', 'eu', 'en']);
    expect(cana?.otras).toEqual({
      ca: { nombre: 'CA Caña', descripcion: null },
      eu: { nombre: 'EU Caña', descripcion: null },
    });
    expect(cana?.en?.nombre).toBe('EN Caña');
    expect(seccion?.otras).toEqual({ ca: 'CA Cervezas', eu: 'EU Cervezas' });

    // Quitada una, deja de viajar aunque siga traducida.
    await guardar({ idiomas: false, idiomas_elegidos: ['ca'] });
    const sin = await unaCana();
    expect(sin.lenguas).toEqual(['es', 'ca']);
    expect(sin.cana?.en).toBeNull();
    expect(sin.cana?.otras).toEqual({ ca: { nombre: 'CA Caña', descripcion: null } });
  });

  it('una app de antes pone y quita el inglés sin llevarse las demás', async () => {
    expect((await guardar({ idiomas: true })).lenguas).toEqual(['es', 'ca', 'en']);
    expect((await guardar({ idiomas: false })).lenguas).toEqual(['es', 'ca']);
  });

  it('lo corregido en una lengua no toca las otras', async () => {
    const cana = platos['Caña'] ?? '';
    losDatos(
      await api.ejecutar(rosa, 'corregir_el_ingles', {
        lengua: 'ca',
        textos: [{ entidad: 'plato', entidad_id: cana, campo: 'nombre', en: 'Canya' }],
      }),
    );
    await guardar({ idiomas_elegidos: ['ca', 'en'] });
    const leida = await leer();
    const suyo = (t: Textos | undefined) =>
      t?.textos.find((x) => x.entidadId === cana && x.campo === 'nombre')?.en;
    expect(suyo(leida.otras.ca)).toBe('Canya');
    expect(suyo(leida.ingles)).toBe('EN Caña');
  });

  it('propone la de su zona, y no la pone sola', async () => {
    await comoDuena(
      `update estook.local set codigo_postal = '36201' where direccion_de_la_carta = 'bar-centro'`,
    );
    const { propuesta, ajustes } = await leer();
    expect(propuesta).toBe('gl');
    expect(ajustes.lenguas).not.toContain('gl');
  });

  it('si vende online, también las opciones; y al crearse de nuevo no se vuelven a pagar', async () => {
    const sinTienda = (await leer()).ingles.textos.map((t) => t.entidad);
    expect(sinTienda).not.toContain('opcion');
    const [local] = await comoDuena<{ id: string; organizacion_id: string }>(
      `select id, organizacion_id from estook.local where direccion_de_la_carta = 'bar-centro'`,
    );
    await comoDuena(
      `insert into estook.tienda_online (local_id, organizacion_id, empezada_en, empezada_de)
       values ($1, $2, now(), 'todo')`,
      [local?.id, local?.organizacion_id],
    );
    const [grupo] = await comoDuena<{ id: string }>(
      `insert into estook.grupo_de_opciones (local_id, nombre, minimo, maximo)
       values ($1, 'El punto', 1, 1) returning id`,
      [local?.id],
    );
    await comoDuena(
      `insert into estook.grupo_del_plato (local_id, grupo_id, plato_id, orden) values ($1, $2, $3, 0)`,
      [local?.id, grupo?.id, platos['Caña']],
    );
    const nueva = async () =>
      (
        await comoDuena<{ id: string }>(
          `insert into estook.opcion_de_grupo (local_id, grupo_id, nombre, orden)
           values ($1, $2, 'Poco hecho', 0) returning id`,
          [local?.id, grupo?.id],
        )
      )[0]?.id ?? '';
    const primera = await nueva();
    await traducirTodo();
    losDatos(
      await api.ejecutar(rosa, 'corregir_el_ingles', {
        lengua: 'ca',
        textos: [{ entidad: 'opcion', entidad_id: primera, campo: 'nombre', en: 'Poc feta' }],
      }),
    );

    // Guardar un grupo borra sus opciones y las crea otra vez, con otro identificador.
    await comoDuena('delete from estook.opcion_de_grupo where id = $1', [primera]);
    const segunda = await nueva();
    const pedidas = modelo.pedidas.length;
    await traducirTodo();
    expect(modelo.pedidas.length).toBe(pedidas);
    const suya = (await leer()).otras.ca?.textos.find((t) => t.entidadId === segunda);
    expect(suya?.en).toBe('Poc feta');
  });

  it('el reloj traduce a todas, también con el QR abriendo la carta subida si vende online', async () => {
    await comoDuena(
      `update estook.carta_online c set abre = 'subida' from estook.local l
        where l.id = c.local_id and l.direccion_de_la_carta = 'bar-centro'`,
    );
    const hechos = losDatos<{ creados: { platoId: string }[] }>(
      await api.ejecutar(rosa, 'crear_platos', {
        seccion_id: entrantes,
        platos: [{ nombre: 'Gildas', precio_centimos: 300 }],
      }),
    );
    const quien = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
    expect(await api.despachador.latir(quien, SECRETO_DEL_RELOJ)).not.toBeNull();
    const leida = await leer();
    const suyo = (t: Textos | undefined) =>
      t?.textos.find((x) => x.entidadId === hechos.creados[0]?.platoId)?.en;
    expect(suyo(leida.otras.ca)).toBe('CA Gildas');
    expect(suyo(leida.ingles)).toBe('EN Gildas');
  });
});
