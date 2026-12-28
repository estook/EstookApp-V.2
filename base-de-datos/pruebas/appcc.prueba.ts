import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { avisarDeLoSinResolver } from '../../servidor/aplicacion/appcc.ts';
import type {
  AppccDeHoy,
  LaRevision,
  ParaConfigurarElAppcc,
  UnDiaDelHistorial,
} from '../../servidor/aplicacion/consultas/appcc.ts';
import { enNombreDelSistema } from '../../servidor/aplicacion/pago.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * El APPCC, entrega 1 (0236), con la API y la base de verdad:
 *
 *   · configurar, y que cambiar el plan no toque los días de antes
 *   · abrir la cocina, y una nevera fuera de su temperatura hasta que vuelve a estar bien
 *   · un trabajador solo ve lo suyo, y quien no tiene nada no lo ve
 *   · lo apuntado no se cambia ni se borra, ni por la base
 *   · el género: se revisa, se deja, o se devuelve y sale del Almacén
 *   · lo hecho sin internet, con su hora; cerrar el día con algo pendiente; y otro local no ve nada
 *
 * Van en orden: es un día. El reloj es el de la prueba.
 */
const HORA = 3_600_000;
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let sara: string;
let luis: string;
let local: string;
let idDe: (correo: string) => string;
let nevera: string;
let congelador: string;
let suelo: string;
// Mañana, a las 08:40 en Madrid (sin importar el cambio de hora: se busca).
const manana = new Date(Date.now() + 24 * HORA).toISOString().slice(0, 10);
const enMadrid = (hora: string) => {
  const utc = new Date(`${manana}T${hora}:00Z`);
  const alli = new Date(utc.toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
  const aqui = new Date(utc.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(utc.getTime() - (alli.getTime() - aqui.getTime()));
};
let ahora = enMadrid('08:40');

const comoDuena = async <T>(consulta: string, parametros: unknown[] = []): Promise<T[]> =>
  (await base.bd.query<T>(consulta, parametros)).rows;
const hoy = async (token: string) =>
  losDatos<AppccDeHoy>(await api.consultar(token, 'appcc_de_hoy'));
const hacer = (
  token: string,
  nombre: string,
  entrada: unknown,
  opciones?: { readonly hechoHaceMs: number },
) => api.ejecutar(token, nombre, entrada, undefined, opciones);
const elDia = async (dia: string) =>
  losDatos<UnDiaDelHistorial>(await api.consultar(rosa, 'appcc_del_dia', { dia }));
const estados = async (mes: string) =>
  losDatos<{ dias: { dia: string; estado: string }[] }>(
    await api.consultar(rosa, 'appcc_del_mes', { mes }),
  ).dias;

const PLAN = {
  forma: 'sencillo',
  apunta_temperaturas: true,
  hace: ['freir'],
  abre_a: '08:40',
  cierra_a: '23:30',
  no_abre_los: [],
  equipos: [
    { nombre: 'Nevera de cocina', sitio: 'cocina', guarda: ['comida_hecha', 'carne'], limite: 4 },
    { nombre: 'Congelador', sitio: 'cocina', guarda: ['congelado'], limite: -18 },
  ],
  zonas: [
    { nombre: 'Suelo y desagües', con_que: 'Lejía alimentaria', cada: 'dia' },
    { nombre: 'Cubos de basura', cada: 'dia' },
  ],
  encargados: [] as { persona_id: string; que: string }[],
};
const elPlanDeAhora = async () => {
  const { propone } = losDatos<ParaConfigurarElAppcc>(
    await api.consultar(rosa, 'appcc_para_configurar'),
  );
  return {
    forma: propone.forma,
    apunta_temperaturas: propone.apuntaTemperaturas,
    hace: propone.hace,
    abre_a: propone.abreA,
    cierra_a: propone.cierraA,
    no_abre_los: propone.noAbreLos,
    equipos: propone.equipos.map((e) => ({
      id: e.id,
      nombre: e.nombre,
      sitio: e.sitio,
      guarda: e.guarda,
      limite: e.limite,
      motivo: e.motivo,
    })),
    zonas: propone.zonas.map((z) => ({
      id: z.id,
      nombre: z.nombre,
      con_que: z.conQue,
      cada: z.cada,
      dia_de_la_semana: z.diaDeLaSemana,
      dia_del_mes: z.diaDelMes,
      pasos: z.pasos,
      persona_id: z.personaId,
    })),
    encargados: propone.encargados.map((e) => ({ persona_id: e.personaId, que: e.que })),
  };
};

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
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('configurarlo', () => {
  it('antes de aprobarlo no hay nada que apuntar, y quien lleva el local lo prepara', async () => {
    expect(await hoy(rosa)).toMatchObject({ listo: true, plan: null, puede: { configura: true } });
    const { propone, version, personas } = losDatos<ParaConfigurarElAppcc>(
      await api.consultar(rosa, 'appcc_para_configurar'),
    );
    expect(version).toBeNull();
    expect(propone.forma).toBe('sencillo');
    expect(propone.equipos.map((e) => e.nombre)).toEqual(['Nevera de cocina', 'Congelador']);
    expect(personas.map((p) => p.nombre)).toEqual(
      expect.arrayContaining(['Rosa', 'Marcos', 'Sara']),
    );
    // El de otra empresa no sale nunca.
    expect(personas.map((p) => p.nombre)).not.toContain('Luis');
  });

  it('ni un cocinero lo configura, ni se le encarga a alguien de otra empresa', async () => {
    expect(elFallo(await hacer(marcos, 'aprobar_el_appcc', PLAN))).toBe('sin_permiso');
    const ajeno = { ...PLAN, encargados: [{ persona_id: idDe('luis'), que: 'abrir' }] };
    expect(elFallo(await hacer(rosa, 'aprobar_el_appcc', ajeno))).toBe('no_existe');
  });

  it('un límite más alto que el de la ley pide el motivo', async () => {
    const alto = { ...PLAN, equipos: [{ ...PLAN.equipos[0], limite: 7 }] };
    expect(elFallo(await hacer(rosa, 'aprobar_el_appcc', alto))).toBe('faltan_datos');
  });

  it('se aprueba, con Marcos para abrir', async () => {
    const plan = { ...PLAN, encargados: [{ persona_id: idDe('marcos'), que: 'abrir' }] };
    expect(losDatos(await hacer(rosa, 'aprobar_el_appcc', plan))).toEqual({ version: 1 });
    const h = await hoy(rosa);
    [nevera, congelador] = h.equipos.map((e) => e.id) as [string, string];
    suelo = h.zonas[0]?.id ?? '';
    expect(h.tareas.map((t) => t.clave)).toEqual([
      'temperaturas:cocina',
      'vistazo',
      ...h.zonas.map((z) => `limpieza:${z.id}`),
    ]);
  });
});

describe('quién lo ve', () => {
  it('Marcos ve lo de abrir y nada más; Sara, que no tiene nada, no lo ve', async () => {
    const suyo = await hoy(marcos);
    expect(suyo.tareas.map((t) => t.tipo)).toEqual(['temperaturas', 'vistazo']);
    expect(suyo.puede).toMatchObject({ apunta: true, lleva: false });
    const permisos = async (token: string) =>
      Object.keys(losDatos<object>(await api.consultar(token, 'mis_permisos')));
    expect(await permisos(marcos)).toContain('accion.apuntar_appcc');
    expect(await permisos(sara)).not.toContain('accion.apuntar_appcc');
    expect(
      elFallo(
        await hacer(sara, 'apuntar_en_el_appcc', { cosas: [{ que: 'vistazo', bien: true }] }),
      ),
    ).toBe('sin_permiso');
    expect(elFallo(await api.consultar(marcos, 'appcc_del_mes', { mes: '2026-12' }))).toBe(
      'sin_permiso',
    );
  });

  it('otra empresa no puede apuntar en una nevera de aquí ni ve nada', async () => {
    const enElSuyo = await hacer(luis, 'apuntar_en_el_appcc', {
      cosas: [{ que: 'temperatura', equipo_id: nevera, grados: 3 }],
    });
    expect(elFallo(enElSuyo)).toBe('no_existe');
    expect((await hoy(luis)).plan).toBeNull();
  });
});

describe('abrir la cocina', () => {
  const problema = crypto.randomUUID();

  it('una nevera a 9 °C abre un problema aunque se diga que está bien, y avisa a Rosa', async () => {
    ahora = enMadrid('08:41');
    const hecho = losDatos<{ problemas: string[] }>(
      await hacer(marcos, 'apuntar_en_el_appcc', {
        cosas: [
          { que: 'temperatura', equipo_id: nevera, grados: 9, bien: true, problema_id: problema },
          { que: 'temperatura', equipo_id: congelador, grados: -19 },
          { que: 'vistazo', bien: true },
        ],
      }),
    );
    expect(hecho.problemas).toEqual([problema]);
    const h = await hoy(rosa);
    expect(h.tareas[0]).toMatchObject({
      hecha: true,
      bien: false,
      hizo: { quien: 'Marcos', hora: '08:41', tarde: false },
    });
    expect(h.problemas).toMatchObject([
      { titulo: 'Nevera de cocina a 9 °C', limite: 4, medirEn: { hora: '09:11' }, resuelto: null },
    ]);
    const avisos = await comoDuena<{ persona_id: string }>(
      `select persona_id::text as persona_id from estook.aviso where tipo = 'appcc.problema' and clave = $1`,
      [problema],
    );
    expect(avisos.map((a) => a.persona_id)).toContain(idDe('rosa'));
    expect(avisos.map((a) => a.persona_id)).not.toContain(idDe('marcos'));
  });

  it('lo que se tira baja del Almacén como merma, y si no quedaba tanto, lo que hay', async () => {
    const { productoId } = losDatos<{ productoId: string }>(
      await hacer(rosa, 'crear_producto', {
        nombre: 'Secreto APPCC',
        formato: 'Kilo',
        factor: 1,
        unidad_de_uso: 'kg',
      }),
    );
    losDatos(
      await hacer(rosa, 'apuntar_entrada', {
        producto_id: productoId,
        cuanto: 3,
        como: 'unidades_de_uso',
      }),
    );
    losDatos(
      await hacer(marcos, 'lo_que_se_hizo_en_el_appcc', {
        problema_id: problema,
        causa: 'La puerta estaba abierta',
        comida: 'tirar',
        tirar: [{ producto_id: productoId, cuanto: 50 }],
      }),
    );
    const [queda] = await comoDuena<{ cantidad: string }>(
      'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
      [productoId],
    );
    expect(Number(queda?.cantidad)).toBe(0);
    expect((await hoy(rosa)).problemas[0]?.pasos.map((p) => p.texto)).toEqual([
      'La puerta estaba abierta',
      'A la basura: Secreto APPCC',
    ]);
  });

  it('medida de nuevo, si sigue mal sigue abierto; y a 3 °C se resuelve solo', async () => {
    ahora = enMadrid('09:00');
    const medir = async (grados: number) =>
      losDatos<{ resuelto: boolean }>(
        await hacer(marcos, 'medir_de_nuevo', { problema_id: problema, grados }),
      ).resuelto;
    expect(await medir(6)).toBe(false);
    ahora = enMadrid('09:13');
    expect(await medir(3)).toBe(true);
    expect((await hoy(rosa)).problemas[0]?.resuelto).toMatchObject({ hora: '09:13', minutos: 32 });
    expect(
      elFallo(await hacer(marcos, 'medir_de_nuevo', { problema_id: problema, grados: 3 })),
    ).toBe('ya_hecho');
  });

  it('corregir apunta otro: los dos se ven, y cuenta el último', async () => {
    const antes = await elDia(manana);
    const mal = antes.registros.find((r) => r.equipoId === congelador);
    const corrige = { registro_id: mal?.id, grados: -20, motivo: 'Leí mal el visor' };
    // Marcos corrige lo suyo; Sara, nada.
    expect(elFallo(await hacer(sara, 'corregir_en_el_appcc', corrige))).toBe('sin_permiso');
    losDatos(await hacer(marcos, 'corregir_en_el_appcc', corrige));
    const { registros } = await elDia(manana);
    const suyos = registros.filter((r) => r.equipoId === congelador);
    expect(suyos.map((r) => r.grados)).toEqual([-19, -20]);
    expect(suyos[0]?.corregidoPor).toBe(suyos[1]?.id);
    expect(elFallo(await hacer(marcos, 'corregir_en_el_appcc', corrige))).toBe('ya_hecho');
  });
});

describe('lo apuntado no se toca', () => {
  it('ni con la base delante: la API no puede cambiarlo ni borrarlo', async () => {
    for (const tabla of ['appcc_registro', 'appcc_problema', 'appcc_paso', 'appcc_plan_aprobado']) {
      const [puede] = await comoDuena<{ cambiar: boolean; borrar: boolean }>(
        `select has_table_privilege('estook_api', 'estook.' || $1, 'update') as cambiar,
                has_table_privilege('estook_api', 'estook.' || $1, 'delete') as borrar`,
        [tabla],
      );
      expect(puede, tabla).toEqual({ cambiar: false, borrar: false });
    }
  });

  it('ni se apunta a nombre de otro', async () => {
    await expect(
      api.porDentro(
        marcos,
        (c) => c.sql`
          insert into estook.appcc_registro (local_id, dia, que, persona_id, hecho_en)
          values (${local}::uuid, ${manana}::date, 'vistazo', ${idDe('rosa')}::uuid, now())
        `,
      ),
    ).rejects.toThrow();
  });
});

describe('la limpieza y lo hecho sin internet', () => {
  it('se guarda con la hora en que se hizo, y dos «Hecho» son uno', async () => {
    ahora = enMadrid('23:50');
    const limpiar = { cosas: [{ que: 'limpieza', zona_id: suelo }] };
    losDatos(await hacer(rosa, 'apuntar_en_el_appcc', limpiar, { hechoHaceMs: 20 * 60_000 }));
    losDatos(await hacer(rosa, 'apuntar_en_el_appcc', limpiar));
    const suyos = (await elDia(manana)).registros.filter((r) => r.zonaId === suelo);
    expect(suyos.map((r) => r.hora)).toEqual(['23:30']);
  });
});

describe('el género', () => {
  let proveedor: string;
  let merluza: string;
  const comprar = async (producto: string) =>
    losDatos<{ albaranId: string }>(
      await hacer(rosa, 'recibir_albaran', {
        proveedor_id: proveedor,
        repetido: true,
        lineas: [{ producto_id: producto, formatos: 2, precio_centimos: 1200 }],
      }),
    ).albaranId;
  const revision = async (token: string, albaran: string) =>
    losDatos<{ revision: LaRevision | null }>(
      await api.consultar(token, 'appcc_del_pedido', { albaran_id: albaran }),
    ).revision;
  const cuanto = async (producto: string) =>
    Number(
      (
        await comoDuena<{ cantidad: string }>(
          'select cantidad::text as cantidad from estook.existencias where producto_id = $1',
          [producto],
        )
      )[0]?.cantidad ?? 0,
    );

  beforeAll(async () => {
    proveedor = losDatos<{ proveedorId: string }>(
      await hacer(rosa, 'crear_proveedor', { nombre: 'Pescados Lonja' }),
    ).proveedorId;
    const [pescados] = await comoDuena<{ id: string }>(
      `select id::text as id from estook.categoria_de_producto where local_id = $1 and nombre like 'Pescado%'`,
      [local],
    );
    merluza = losDatos<{ productoId: string }>(
      await hacer(rosa, 'crear_producto', {
        nombre: 'Merluza APPCC',
        formato: 'Kilo',
        factor: 1,
        unidad_de_uso: 'kg',
        categoria_id: pescados?.id,
      }),
    ).productoId;
  });

  it('al acabar la compra se ofrece, con el límite del pescado; a quien no apunta, no', async () => {
    const albaran = await comprar(merluza);
    expect(await revision(rosa, albaran)).toMatchObject({
      hace: true,
      mide: true,
      limite: { maximo: 4 },
      delicados: ['Merluza APPCC'],
      hecha: false,
    });
    expect(await revision(sara, albaran)).toBeNull();
    expect((await hoy(rosa)).pedidos).toMatchObject([
      { proveedor: 'Pescados Lonja', estado: 'por_revisar' },
    ]);
    // Marcos abre, y no tiene el género: no sale entre lo suyo.
    expect((await hoy(marcos)).pedidos).toEqual([]);

    losDatos(
      await hacer(rosa, 'revisar_el_genero', { albaran_id: albaran, como: 'todo_bien', grados: 3 }),
    );
    expect((await hoy(rosa)).pedidos[0]).toMatchObject({
      estado: 'revisado',
      grados: 3,
      bien: true,
    });
    expect(
      elFallo(await hacer(rosa, 'revisar_el_genero', { albaran_id: albaran, como: 'todo_bien' })),
    ).toBe('ya_hecho');
  });

  it('a 9 °C se devuelve: sale del Almacén y queda resuelto', async () => {
    const habia = await cuanto(merluza);
    const albaran = await comprar(merluza);
    expect(await cuanto(merluza)).toBe(habia + 2);
    const hecho = losDatos<{ devuelto: boolean; problemaId: string }>(
      await hacer(rosa, 'revisar_el_genero', {
        albaran_id: albaran,
        como: 'mal',
        grados: 9,
        hacer: 'devolver',
        productos: [merluza],
      }),
    );
    expect(hecho.devuelto).toBe(true);
    expect(await cuanto(merluza)).toBe(habia);
    const p = (await hoy(rosa)).problemas.find((x) => x.id === hecho.problemaId);
    expect(p).toMatchObject({ titulo: 'Merluza APPCC a 9 °C' });
    expect(p?.resuelto).not.toBeNull();
  });

  it('«No revisar» queda con quién lo decidió', async () => {
    const albaran = await comprar(merluza);
    losDatos(await hacer(rosa, 'revisar_el_genero', { albaran_id: albaran, como: 'sin_revisar' }));
    const suyo = (await hoy(rosa)).pedidos.find((p) => p.albaranId === albaran);
    expect(suyo).toMatchObject({ estado: 'sin_revisar', hizo: { quien: 'Rosa' } });
  });
});

describe('cerrar el día, y el día siguiente', () => {
  const abierto = crypto.randomUUID();
  const pasado = new Date(Date.parse(`${manana}T12:00:00Z`) + 24 * HORA).toISOString().slice(0, 10);

  it('con algo abierto pide el motivo, y el problema sigue abierto', async () => {
    losDatos(
      await hacer(rosa, 'apuntar_en_el_appcc', {
        cosas: [{ que: 'temperatura', equipo_id: nevera, bien: false, problema_id: abierto }],
      }),
    );
    expect(elFallo(await hacer(rosa, 'cerrar_el_appcc', { problemas: [] }))).toBe('faltan_datos');
    losDatos(
      await hacer(rosa, 'cerrar_el_appcc', {
        problemas: [{ problema_id: abierto, motivo: 'Está apagada y vacía' }],
      }),
    );
    expect((await hoy(rosa)).cierre).toMatchObject({ quien: 'Rosa', hora: '23:50' });
  });

  it('a la mañana siguiente sale lo pendiente, y lo que no se hizo es «No registrado»', async () => {
    ahora = new Date(enMadrid('08:40').getTime() + 24 * HORA);
    const h = await hoy(rosa);
    expect(h.dia).toBe(pasado);
    expect(h.problemas.map((p) => p.id)).toEqual([abierto]);
    expect(h.ayer.map((a) => a.nombre)).toEqual(['Cubos de basura']);
    expect(h.tareas.every((t) => !t.hecha)).toBe(true);
    expect((await estados(manana.slice(0, 7))).find((d) => d.dia === manana)?.estado).toBe(
      'no_registrado',
    );
    expect((await elDia(manana)).faltan).toEqual(['Cubos de basura']);
  });

  it('a las 24 horas lo sabe quien lleva el local, una sola vez', async () => {
    const organizaciones = (
      await comoDuena<{ id: string }>(
        'select organizacion_id::text as id from estook.local where id = $1',
        [local],
      )
    ).map((f) => f.id);
    await comoDuena('update estook.local set es_ejemplo = false where id = $1', [local]);
    const mirar = () =>
      api.porDentro(null, (c) =>
        enNombreDelSistema(c, () => avisarDeLoSinResolver(c, organizaciones)),
      );
    expect(await mirar()).toBe(0);
    ahora = new Date(enMadrid('23:55').getTime() + 24 * HORA);
    expect(await mirar()).toBeGreaterThan(0);
    expect(await mirar()).toBe(0);
  });

  it('cambiar el límite no toca los días de antes, y lo de hoy empieza con el nuevo', async () => {
    const plan = await elPlanDeAhora();
    const nuevo = {
      ...plan,
      equipos: plan.equipos.map((e) => (e.id === nevera ? { ...e, limite: 3 } : e)),
    };
    expect(losDatos(await hacer(rosa, 'aprobar_el_appcc', nuevo))).toEqual({ version: 2 });
    const h = await hoy(rosa);
    expect(h.equipos.map((e) => [e.nombre, e.limite])).toEqual([
      ['Nevera de cocina', 3],
      ['Congelador', -18],
    ]);
    expect(h.equipos.map((e) => e.id)).not.toContain(nevera);
    const antes = await elDia(manana);
    expect(antes.registros.find((r) => r.equipoId === nevera)?.limite).toBe(4);
    expect(antes.faltan).toEqual(['Cubos de basura']);
  });

  it('«Hoy no se abre» deja el día cerrado, y no como una falta', async () => {
    losDatos(await hacer(rosa, 'apuntar_en_el_appcc', { cosas: [{ que: 'no_se_abre' }] }));
    ahora = new Date(enMadrid('08:40').getTime() + 48 * HORA);
    expect((await estados(pasado.slice(0, 7))).find((d) => d.dia === pasado)?.estado).toBe(
      'cerrado',
    );
  });
});

describe('con la API puesta y la migración todavía no (lección 225)', () => {
  it('el APPCC no sale, y lo demás sigue igual', async () => {
    for (const cual of [
      '0202_el_appcc_para_sanidad',
      '0201_el_appcc_de_la_cocina',
      '0200_el_appcc_del_dia_a_dia',
    ]) {
      await base.bd.exec(
        readFileSync(new URL(`../migraciones/${cual}.revertir.sql`, import.meta.url), 'utf8'),
      );
    }
    expect(elFallo(await api.consultar(rosa, 'appcc_de_hoy'))).toBe('sin_permiso');
    losDatos(await api.consultar(marcos, 'quien_soy'));
    losDatos(await api.consultar(rosa, 'mis_productos'));
    expect(elFallo(await hacer(rosa, 'aprobar_el_appcc', PLAN))).toBe('sin_permiso');
  });
});
