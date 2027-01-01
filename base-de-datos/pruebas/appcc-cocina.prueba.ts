import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hacerLoProgramado } from '../../servidor/aplicacion/al-movil.ts';
import type { LaTabletDelAppcc } from '../../servidor/aplicacion/comandos/appcc-tablet.ts';
import type { AppccDeHoy, UnDiaDelHistorial } from '../../servidor/aplicacion/consultas/appcc.ts';
import type {
  LoDeLaCocina,
  LosAlergenosDelLocal,
} from '../../servidor/aplicacion/consultas/appcc-cocina.ts';
import { enNombreDelSistema } from '../../servidor/aplicacion/pago.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * El APPCC, entrega 2 (0238), con la API y la base de verdad:
 *
 *   · enfriar, recalentar, descongelar y el anisakis: cuándo está bien, cuándo no y cuándo sigue
 *   · el aceite, y que cambiarlo resuelva el problema del viejo
 *   · etiquetar: de qué se hizo, cuánto dura, sus alérgenos y por dónde sale
 *   · los alérgenos revisados, y qué ha cambiado desde entonces
 *   · la tablet: a nombre de quien toca su cara, con sus permisos, y el PIN solo para dar por resuelto
 *
 * Van en orden: es un día. El reloj es el de la prueba.
 */
const HORA = 3_600_000;
const MIN = 60_000;
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let sara: string;
let luis: string;
let local: string;
let idDe: (correo: string) => string;
let nevera: string;
let freidora: string;
const inicio = new Date(Math.ceil(Date.now() / (24 * HORA)) * 24 * HORA + 9 * HORA);
let ahora = inicio;
const alas = (minutos: number) => {
  ahora = new Date(inicio.getTime() + minutos * MIN);
};

const comoDuena = async <T>(consulta: string, parametros: unknown[] = []): Promise<T[]> =>
  (await base.bd.query<T>(consulta, parametros)).rows;
const hoy = async (token: string) =>
  losDatos<AppccDeHoy>(await api.consultar(token, 'appcc_de_hoy'));
const hacer = (
  token: string | null,
  nombre: string,
  entrada: unknown,
  opciones?: { readonly hechoHaceMs: number },
) => api.ejecutar(token, nombre, entrada, undefined, opciones);
const empezar = (token: string, entrada: object) =>
  hacer(token, 'empezar_un_proceso_del_appcc', entrada);
const acabar = (token: string, entrada: object) =>
  hacer(token, 'acabar_el_proceso_del_appcc', entrada);

const PLAN = () => ({
  forma: 'sencillo',
  apunta_temperaturas: true,
  hace: ['freir', 'cocinar_para_otro_dia', 'pescado_crudo'],
  abre_a: '08:40',
  cierra_a: '23:30',
  no_abre_los: [],
  equipos: [{ nombre: 'Nevera de cocina', sitio: 'cocina', guarda: ['comida_hecha'], limite: 4 }],
  zonas: [{ nombre: 'Suelo y desagües', cada: 'dia' }],
  encargados: [{ persona_id: idDe('marcos'), que: 'cocina' }],
  freidoras: [{ nombre: 'Freidora 1' }],
});

let platoDelCaldo: string;
let hueso: string;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { ahora: () => ahora });
  rosa = await api.entrar('rosa@ejemplo.estook.com');
  marcos = await api.entrar('marcos@ejemplo.estook.com');
  sara = await api.entrar('sara@ejemplo.estook.com');
  luis = await api.entrar('luis@ejemplo.estook.com');
  const personas = await comoDuena<{ id: string; correo: string }>(
    'select id::text as id, correo::text as correo from estook.persona',
  );
  idDe = (correo) => personas.find((p) => p.correo === `${correo}@ejemplo.estook.com`)?.id ?? '';
  local =
    (
      await comoDuena<{ id: string }>(
        `select m.local_id::text as id from estook.membresia m where m.persona_id = $1 and m.local_id is not null`,
        [idDe('rosa')],
      )
    )[0]?.id ?? '';
  const producto = losDatos<{ productoId: string }>(
    await hacer(rosa, 'crear_producto', {
      nombre: 'Hueso de jamón',
      formato: 'Kilo',
      factor: 1,
      unidad_de_uso: 'kg',
    }),
  );
  hueso = producto.productoId;
  // Dos platos en la carta: uno con lo que dice su ficha y otro sin nada.
  await comoDuena(
    `insert into estook.plato (local_id, nombre, precio_centimos, alergenos)
     values ($1, 'Croquetas de jamón', 900, '{gluten,lacteos}'), ($1, 'Caldo de la casa', 400, '{}')`,
    [local],
  );
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('configurarlo', () => {
  it('con su freidora y con Marcos en la cocina, que ve lo de la cocina', async () => {
    losDatos(await hacer(rosa, 'aprobar_el_appcc', PLAN()));
    const h = await hoy(marcos);
    nevera = h.equipos[0]?.id ?? '';
    expect(h.cocina?.freidoras).toMatchObject([{ nombre: 'Freidora 1', cambiadoEl: null }]);
    freidora = h.cocina?.freidoras[0]?.id ?? '';
    expect(h.tareas.map((t) => t.tipo)).toContain('aceite');
    expect((await hoy(rosa)).cocina).not.toBeNull();
    // Sin nada en el APPCC, tampoco nada de la cocina.
    expect(
      elFallo(await empezar(sara, { id: crypto.randomUUID(), que: 'enfriar', nombre: 'Fondo' })),
    ).toBe('sin_permiso');
  });
});

describe('lo que lleva su tiempo', () => {
  const fondo = crypto.randomUUID();

  it('enfriar: dos horas, y se avisa un cuarto de hora antes a quien lo empezó', async () => {
    const { hasta } = losDatos<{ hasta: string }>(
      await empezar(marcos, { id: fondo, que: 'enfriar', nombre: 'Fondo de pescado' }),
    );
    expect(Date.parse(hasta) - inicio.getTime()).toBe(120 * MIN);
    const programado = await comoDuena<{ cuando: Date; persona_id: string }>(
      `select cuando, persona_id::text as persona_id from estook.al_movil_programado where tipo = 'appcc.tiempo'`,
    );
    expect(programado).toHaveLength(1);
    expect(programado[0]?.persona_id).toBe(idDe('marcos'));
    expect(new Date(programado[0]?.cuando ?? 0).getTime() - inicio.getTime()).toBe(105 * MIN);
    alas(106);
    await api.porDentro(null, (c) => enNombreDelSistema(c, () => hacerLoProgramado(c)));
    const avisos = await comoDuena<{ persona_id: string; titulo: string }>(
      `select persona_id::text as persona_id, titulo from estook.aviso where tipo = 'appcc.tiempo'`,
    );
    expect(avisos).toEqual([
      { persona_id: idDe('marcos'), titulo: 'Mide Fondo de pescado: se está enfriando' },
    ]);
  });

  it('a 20 °C con tiempo por delante, sigue; a 8 °C, está bien, y no se acaba dos veces', async () => {
    const pronto = await acabar(marcos, { proceso_id: fondo, grados: 20 });
    expect(elFallo(pronto)).toBe('faltan_datos');
    alas(110);
    expect(losDatos(await acabar(marcos, { proceso_id: fondo, grados: 8 }))).toMatchObject({
      como: 'bien',
      problemaId: null,
    });
    expect(elFallo(await acabar(marcos, { proceso_id: fondo, grados: 8 }))).toBe('ya_hecho');
    expect((await hoy(marcos)).cocina?.procesos[0]?.fin).toMatchObject({ como: 'bien', grados: 8 });
  });

  it('pasadas las dos horas sin bajar de 10 °C, abre un problema', async () => {
    const id = crypto.randomUUID();
    losDatos(await empezar(marcos, { id, que: 'enfriar', nombre: 'Salsa' }));
    alas(110 + 121);
    const mal = losDatos<{ como: string; problemaId: string }>(
      await acabar(marcos, { proceso_id: id, grados: 14 }),
    );
    expect(mal.como).toBe('mal');
    expect((await hoy(rosa)).problemas).toMatchObject([
      { id: mal.problemaId, deQue: 'proceso', titulo: 'Salsa: no se enfrió a tiempo (14 °C)' },
    ]);
  });

  it('el anisakis no se da por hecho antes de sus 24 horas', async () => {
    const id = crypto.randomUUID();
    losDatos(await empezar(marcos, { id, que: 'anisakis', nombre: 'Boquerones', congelador: -20 }));
    expect(elFallo(await acabar(marcos, { proceso_id: id, grados: -21 }))).toBe('faltan_datos');
    losDatos(await acabar(marcos, { proceso_id: id, quitar: true }));
  });

  it('descongelar pide un día de esta semana, y otra empresa no lo toca', async () => {
    const id = crypto.randomUUID();
    const lejos = new Date(ahora.getTime() + 20 * 24 * HORA).toISOString().slice(0, 10);
    expect(
      elFallo(await empezar(marcos, { id, que: 'descongelar', nombre: 'Merluza', para_el: lejos })),
    ).toBe('faltan_datos');
    losDatos(
      await empezar(marcos, { id, que: 'descongelar', nombre: 'Merluza', equipo_id: nevera }),
    );
    expect((await hoy(marcos)).cocina?.procesos.find((p) => p.id === id)).toMatchObject({
      donde: 'Nevera de cocina',
      fin: null,
    });
    expect(['no_existe', 'faltan_datos', 'sin_permiso']).toContain(
      elFallo(await acabar(luis, { proceso_id: id, grados: 2 })),
    );
    losDatos(await acabar(marcos, { proceso_id: id, grados: 3 }));
  });
});

describe('el aceite', () => {
  it('a más del 25 % abre un problema, y cambiarlo lo resuelve solo', async () => {
    const problema = crypto.randomUUID();
    losDatos(
      await hacer(marcos, 'apuntar_en_el_appcc', {
        cosas: [
          {
            que: 'aceite',
            freidora_id: freidora,
            aceite: 'medido',
            polares: 27,
            problema_id: problema,
          },
        ],
      }),
    );
    expect((await hoy(rosa)).problemas.map((p) => p.deQue)).toContain('aceite');
    losDatos(
      await hacer(marcos, 'apuntar_en_el_appcc', {
        cosas: [{ que: 'aceite', freidora_id: freidora, aceite: 'cambiado' }],
      }),
    );
    const h = await hoy(rosa);
    expect(h.problemas.find((p) => p.id === problema)?.resuelto ?? 'ya no sale').not.toBeNull();
    expect(h.cocina?.freidoras[0]?.cambiadoEl).toBe(h.dia);
  });
});

describe('etiquetar', () => {
  it('lo que se puede etiquetar sale de los Escandallos, la Carta y el Almacén, sin precios', async () => {
    const cocina = losDatos<LoDeLaCocina>(await api.consultar(marcos, 'appcc_para_la_cocina'));
    expect(cocina.elaboraciones.length).toBeGreaterThan(0);
    expect(cocina.elaboraciones.find((e) => e.nombre === 'Fondo de pescado')?.cuando).toMatch(
      /^Hoy/,
    );
    expect(cocina.productos.map((p) => p.id)).toContain(hueso);
    expect(JSON.stringify(cocina)).not.toMatch(/coste|precio/i);
    expect(elFallo(await api.consultar(sara, 'appcc_para_la_cocina'))).toBe('sin_permiso');
  });

  it('los alérgenos y los lotes salen de la ficha; el huevo crudo, 24 horas y 8 °C', async () => {
    const cocina = losDatos<LoDeLaCocina>(await api.consultar(marcos, 'appcc_para_la_cocina'));
    const conFicha = cocina.elaboraciones.find((e) => e.platoId !== null && e.alergenos.length > 0);
    expect(conFicha).toBeDefined();
    const id = crypto.randomUUID();
    const sale = losDatos<{ salePor: unknown }>(
      await hacer(marcos, 'etiquetar_en_el_appcc', {
        id,
        tipo: 'elaborado',
        nombre: conFicha?.nombre,
        plato_id: conFicha?.platoId,
        codigo: 'PR-1',
        dias: 3,
        pegatinas: 2,
      }),
    );
    // Sin impresora en este local, se dice, y no se deja nada en una cola que nadie recoge.
    expect(sale.salePor).toBeNull();
    const h = await hoy(marcos);
    expect(h.cocina?.etiquetas.find((e) => e.id === id)?.alergenos).toEqual(conFicha?.alergenos);

    const mayonesa = crypto.randomUUID();
    losDatos(
      await hacer(marcos, 'etiquetar_en_el_appcc', {
        id: mayonesa,
        tipo: 'elaborado',
        nombre: 'Mayonesa',
        codigo: 'MA-1',
        con_huevo_crudo: true,
        alergenos: ['huevos'],
        pegatinas: 0,
      }),
    );
    const suya = (await hoy(marcos)).cocina?.etiquetas.find((e) => e.id === mayonesa);
    expect(suya).toMatchObject({ conHora: true, limite: 8, alergenos: ['huevos'] });
    expect(Date.parse(suya?.caducaEn ?? '') - Date.parse(suya?.hechoEn ?? '')).toBe(24 * HORA);
  });

  it('la muestra se guarda siete días aunque se diga menos', async () => {
    const id = crypto.randomUUID();
    losDatos(
      await hacer(marcos, 'etiquetar_en_el_appcc', {
        id,
        tipo: 'muestra',
        nombre: 'Paella de la boda',
        codigo: 'PA-1',
        dias: 2,
        pegatinas: 0,
      }),
    );
    const e = (await hoy(marcos)).cocina?.etiquetas.find((x) => x.id === id);
    expect(Date.parse(e?.caducaEl ?? '') - Date.parse(e?.dia ?? '')).toBe(7 * 24 * HORA);
    expect(e?.limite).toBe(4);
  });

  it('con la impresora de la cocina, sale por ella y se puede volver a imprimir', async () => {
    const [caja] = await comoDuena<{ id: string }>(
      `select id::text as id from estook.terminal where local_id = $1 and funcion = 'caja' limit 1`,
      [local],
    );
    const terminal =
      caja?.id ??
      (
        await comoDuena<{ id: string }>(
          `insert into estook.cajon (local_id, nombre, creado_por) values ($1, 'Cajón APPCC', $2) returning id::text as id`,
          [local, idDe('rosa')],
        ).then(([c]) =>
          comoDuena<{ id: string }>(
            `insert into estook.terminal (local_id, nombre, funcion, huella, creado_por, cajon_id)
             values ($1, 'Caja APPCC', 'caja', repeat('a', 64), $2, $3) returning id::text as id`,
            [local, idDe('rosa'), c?.id],
          ),
        )
      )[0]?.id;
    const imprime = async (nombre: string, que: string, como: object) =>
      comoDuena(
        `insert into estook.impresora (local_id, terminal_id, nombre, direccion, imprime, como, creada_por)
         values ($1, $2, $3, '192.168.1.60:9100', array[$4]::text[], $5::jsonb, $6)`,
        [local, terminal, nombre, que, JSON.stringify(como), idDe('rosa')],
      );
    await imprime('Cocina', 'cocina', {});
    const id = crypto.randomUUID();
    const etiqueta = { tipo: 'abierto', nombre: 'Nata', codigo: 'NA-1', dias: 2, pegatinas: 2 };
    expect(
      losDatos(await hacer(marcos, 'etiquetar_en_el_appcc', { ...etiqueta, id })),
    ).toMatchObject({
      salePor: { nombre: 'Cocina', deQue: 'tickets' },
    });
    await imprime('Pegatinas', 'etiquetas', {
      idioma: 'brother_ql',
      pegatina: { anchoMm: 62, altoMm: 40 },
    });
    expect(
      losDatos(
        await hacer(marcos, 'volver_a_imprimir_la_etiqueta', { etiqueta_id: id, pegatinas: 1 }),
      ),
    ).toMatchObject({ salePor: { nombre: 'Pegatinas', deQue: 'pegatinas' } });
    const cola = await comoDuena<{ version: number; cuantas: number | null }>(
      `select (papel ->> 'version')::int as version, (papel -> 'pegatina' ->> 'cuantas')::int as cuantas
         from estook.trabajo_de_impresion where tipo = 'etiqueta' order by creado_en`,
    );
    expect(cola).toEqual([
      { version: 1, cuantas: null },
      { version: 3, cuantas: 1 },
    ]);
  });
});

describe('los alérgenos', () => {
  it('Marcos los ve y Rosa los revisa; al cambiar la ficha, se dice qué ha cambiado', async () => {
    const ver = async (token: string) =>
      losDatos<LosAlergenosDelLocal>(await api.consultar(token, 'appcc_los_alergenos'));
    const antes = await ver(marcos);
    expect(antes.puedeRevisar).toBe(false);
    expect(antes.platos.length).toBeGreaterThan(0);
    platoDelCaldo = antes.platos.find((p) => !p.alergenos.includes('mostaza'))?.id ?? '';
    const revisar = {
      platos: antes.platos.map((p) => ({
        plato_id: p.id,
        trazas: p.id === platoDelCaldo ? ['mostaza'] : [],
      })),
    };
    expect(elFallo(await hacer(marcos, 'revisar_los_alergenos', revisar))).toBe('sin_permiso');
    losDatos(await hacer(rosa, 'revisar_los_alergenos', revisar));
    const bien = await ver(marcos);
    expect(bien.platos.every((p) => p.revisado !== null && p.cambios.length === 0)).toBe(true);
    expect(bien.platos.find((p) => p.id === platoDelCaldo)?.trazas).toEqual(['mostaza']);
    expect(bien.ultima?.quien).toBe('Rosa');
    // Revisado y sin ninguno es «No lleva ninguno»: la tienda online no lo vuelve a preguntar (0275).
    const sinNinguno = bien.platos
      .filter((p) => p.alergenos.length === 0)
      .map((p) => p.id)
      .sort();
    const losDichos = async () =>
      (
        await comoDuena<{ id: string }>(
          'select id::text as id from estook.plato where sin_alergenos and activo and local_id = $1',
          [local],
        )
      )
        .map((p) => p.id)
        .sort();
    expect(sinNinguno.length).toBeGreaterThan(0);
    expect(await losDichos()).toEqual(sinNinguno);
    // Y lo revisado antes de la 0218 también cuenta: al ponerla, sale lo mismo.
    for (const cual of ['.revertir', '']) {
      await base.bd.exec(
        readFileSync(
          new URL(`../migraciones/0218_las_puertas_de_la_ley${cual}.sql`, import.meta.url),
          'utf8',
        ),
      );
    }
    expect(await losDichos()).toEqual(sinNinguno);
    await comoDuena(
      `update estook.plato set alergenos = array_append(alergenos, 'mostaza'), sin_alergenos = false
        where id = $1`,
      [platoDelCaldo],
    );
    const cambiado = (await ver(marcos)).platos.find((p) => p.id === platoDelCaldo);
    expect(cambiado?.cambios).toEqual(['Han cambiado los alérgenos de su ficha']);
    // Lo que ya lo lleva no es una traza.
    expect(cambiado?.trazas).toEqual([]);
  });

  it('el cartel y la hoja, en PDF y solo para quien lleva el APPCC', async () => {
    expect(elFallo(await api.consultar(marcos, 'appcc_alergenos_en_pdf', { forma: 'hoja' }))).toBe(
      'sin_permiso',
    );
  });
});

describe('la tablet de cocina', () => {
  let llave: string;
  const enLaTablet = (quien: string, operacion: string, entrada: unknown, pin?: string) =>
    hacer(null, 'hacer_en_la_tablet_del_appcc', {
      llave,
      persona_id: idDe(quien),
      operacion,
      entrada,
      ...(pin === undefined ? {} : { pin }),
    });
  const tablet = async () =>
    losDatos<LaTabletDelAppcc>(await hacer(null, 'la_tablet_del_appcc', { llave }));

  it('la pone Rosa, y enseña el día entero con las caras de quien apunta', async () => {
    expect(elFallo(await hacer(marcos, 'poner_el_appcc_en_esta_tablet', {}))).toBe('sin_permiso');
    llave = losDatos<{ llave: string }>(
      await hacer(rosa, 'poner_el_appcc_en_esta_tablet', {}),
    ).llave;
    const t = await tablet();
    expect(t.aparato.nombre).toBe('Tablet de cocina');
    expect(t.personas.map((p) => [p.nombre, p.lleva])).toEqual(
      expect.arrayContaining([
        ['Rosa', true],
        ['Marcos', false],
      ]),
    );
    expect(t.personas.map((p) => p.nombre)).not.toContain('Sara');
    expect(t.personas.map((p) => p.nombre)).not.toContain('Luis');
    expect(t.hoy.tareas.map((x) => x.tipo)).toEqual(
      expect.arrayContaining(['temperaturas', 'limpieza', 'aceite']),
    );
  });

  it('lo que se apunta queda a nombre de quien toca su cara, con sus permisos', async () => {
    losDatos(
      await enLaTablet('marcos', 'apuntar_en_el_appcc', {
        cosas: [{ que: 'temperatura', equipo_id: nevera, grados: 3 }],
      }),
    );
    expect((await tablet()).hoy.tareas.find((t) => t.tipo === 'temperaturas')?.hizo?.quien).toBe(
      'Marcos',
    );
    // Sara no tiene nada en el APPCC, y Luis es de otra empresa: su cara no vale.
    for (const quien of ['sara', 'luis']) {
      expect(
        elFallo(
          await enLaTablet(quien, 'apuntar_en_el_appcc', {
            cosas: [{ que: 'vistazo', bien: true }],
          }),
        ),
      ).toBe('sin_permiso');
    }
    expect(elFallo(await enLaTablet('marcos', 'cerrar_el_appcc', { problemas: [] }))).toBe(
      'sin_permiso',
    );
    // Ni lo que no está en la lista.
    expect(elFallo(await enLaTablet('rosa', 'aprobar_el_appcc', PLAN()))).toBe('faltan_datos');
  });

  it('dar por resuelto un problema pide el PIN de esa persona', async () => {
    const problema = (await tablet()).hoy.problemas.find((p) => p.resuelto === null)?.id;
    const entrada = { problema_id: problema, que_se_hizo: 'Se tiró la salsa' };
    const pin = (quien: string) => base.pinDe(`${quien}@ejemplo.estook.com`, 'bar-centro');
    expect(elFallo(await enLaTablet('rosa', 'resolver_el_problema', entrada))).toBe('faltan_datos');
    expect(elFallo(await enLaTablet('rosa', 'resolver_el_problema', entrada, pin('marcos')))).toBe(
      'sin_permiso',
    );
    losDatos(await enLaTablet('rosa', 'resolver_el_problema', entrada, pin('rosa')));
    expect((await tablet()).hoy.problemas.filter((p) => p.resuelto === null)).toEqual([]);
  });

  it('entra en todos los planes: en Gestión se pone y sigue, y los aparatos del TPV no', async () => {
    const alta = (funcion: string) =>
      comoDuena(
        `insert into estook.terminal (local_id, nombre, funcion, huella, creado_por)
         select l.id, 'La de Gestión', $1, gen_random_uuid()::text, $2::uuid
           from estook.terminal t join estook.local l on l.id = t.local_id
          where t.funcion = 'appcc' and t.retirado_en is null`,
        [funcion, idDe('rosa')],
      );
    const laEmpresa = `(select l.organizacion_id from estook.terminal t join estook.local l on l.id = t.local_id
                         where t.funcion = 'appcc' and t.retirado_en is null limit 1)`;
    const poner = async (plan: string, casa: boolean, ejemplo: boolean) => {
      await comoDuena(
        `update estook.suscripcion set plan = $1, de_la_casa = $2 where organizacion_id = ${laEmpresa}`,
        [plan, casa],
      );
      await comoDuena(`update estook.organizacion set es_ejemplo = $1 where id = ${laEmpresa}`, [
        ejemplo,
      ]);
    };
    const [antes] = await comoDuena<{ plan: string; casa: boolean; ejemplo: boolean }>(
      `select s.plan, s.de_la_casa as casa, o.es_ejemplo as ejemplo
         from estook.suscripcion s join estook.organizacion o on o.id = s.organizacion_id
        where o.id = ${laEmpresa}`,
    );
    if (antes === undefined) throw new Error('Bar Centro no tiene plan');
    await poner('gestion', false, false);
    try {
      expect((await tablet()).aparato.nombre).toBe('Tablet de cocina');
      await expect(alta('comandero')).rejects.toThrow(/gestion_no_lo_lleva/);
      const otra = losDatos<{ llave: string; nombre: string }>(
        await hacer(rosa, 'poner_el_appcc_en_esta_tablet', {}),
      );
      expect(otra.nombre).toBe('Tablet de cocina 2');
      await comoDuena(`delete from estook.terminal where funcion = 'appcc' and nombre = $1`, [
        otra.nombre,
      ]);
    } finally {
      await poner(antes.plan, antes.casa, antes.ejemplo);
    }
  });

  it('su llave solo abre el APPCC, y al quitarla deja de valer', async () => {
    expect(
      elFallo(
        await hacer(null, 'entrar_con_pin', {
          llave,
          pin: base.pinDe('rosa@ejemplo.estook.com', 'bar-centro'),
        }),
      ),
    ).toBe('sin_permiso');
    expect(elFallo(await hacer(null, 'latir_el_aparato', { llave }))).toBe('sin_permiso');
    const [t] = await comoDuena<{ id: string }>(
      `select id::text as id from estook.terminal where funcion = 'appcc' and retirado_en is null`,
    );
    expect(elFallo(await hacer(marcos, 'quitar_la_tablet_del_appcc', { terminal_id: t?.id }))).toBe(
      'sin_permiso',
    );
    losDatos(await hacer(rosa, 'quitar_la_tablet_del_appcc', { terminal_id: t?.id }));
    expect(elFallo(await hacer(null, 'la_tablet_del_appcc', { llave }))).toBe('aparato_retirado');
  });
});

describe('lo apuntado no se toca, y se ve en su día', () => {
  it('la API no puede cambiar ni borrar una etiqueta ni un proceso', async () => {
    for (const tabla of [
      'appcc_etiqueta',
      'appcc_proceso',
      'appcc_proceso_fin',
      'appcc_plato_revisado',
    ]) {
      const puede = await comoDuena<{ cambiar: boolean; borrar: boolean }>(
        `select has_table_privilege('estook_api', $1, 'update') as cambiar,
                has_table_privilege('estook_api', $1, 'delete') as borrar`,
        [`estook.${tabla}`],
      );
      expect(puede, tabla).toEqual([{ cambiar: false, borrar: false }]);
    }
  });

  it('el historial del día enseña los procesos, las etiquetas y el aceite', async () => {
    const { dia } = await hoy(rosa);
    const d = losDatos<UnDiaDelHistorial>(await api.consultar(rosa, 'appcc_del_dia', { dia }));
    expect(d.procesos.length).toBeGreaterThan(3);
    expect(d.etiquetas.map((e) => e.nombre)).toContain('Mayonesa');
    expect(d.registros.some((r) => r.que === 'aceite')).toBe(true);
  });
});

describe('con la API puesta y la migración 0201 todavía no (lección 225)', () => {
  it('lo del día a día sigue igual, y la cocina no sale', async () => {
    await base.bd.exec(
      readFileSync(
        new URL('../migraciones/0201_el_appcc_de_la_cocina.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    const h = await hoy(rosa);
    expect(h.cocina).toBeNull();
    expect(h.tareas.map((t) => t.tipo)).not.toContain('aceite');
    losDatos(
      await hacer(rosa, 'apuntar_en_el_appcc', {
        cosas: [{ que: 'temperatura', equipo_id: nevera, grados: 2 }],
      }),
    );
    losDatos(await hacer(rosa, 'aprobar_el_appcc', PLAN()));
    expect(
      elFallo(await empezar(rosa, { id: crypto.randomUUID(), que: 'enfriar', nombre: 'X' })),
    ).toBe('fallo_nuestro');
  });
});
