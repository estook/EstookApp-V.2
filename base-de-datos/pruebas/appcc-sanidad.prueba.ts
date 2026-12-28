import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { masDias, fechaOperativa } from '@estook/dominio';
import { avisarDeLosPapeles } from '../../servidor/aplicacion/appcc-sanidad.ts';
import { APARTADOS_PARA_SANIDAD } from '../../servidor/aplicacion/appcc-para-sanidad.ts';
import type { PapelLeido } from '../../servidor/aplicacion/comandos/appcc-sanidad.ts';
import type {
  AppccDeLosLocales,
  AppccEnElPanel,
  ElLoteEntero,
  ElPlanParaLeer,
  ElRepasoDelMes,
  LaRetirada,
  LoParaSanidad,
  LosPapelesDelAppcc,
  QuienHaLeido,
  UnaHojaDeCalculo,
} from '../../servidor/aplicacion/consultas/appcc-sanidad.ts';
import type { AppccDeHoy } from '../../servidor/aplicacion/consultas/appcc.ts';
import { enNombreDelSistema } from '../../servidor/aplicacion/pago.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { modeloDeMentira } from '../../servidor/ia/modelo.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * El APPCC, entrega 3 (0239), con la API y la base de verdad:
 *
 *   · los papeles: quién los pone y los ve, cuáles faltan, cuáles caducan, y un solo aviso de cada uno
 *   · lo que lee Fogón de un papel, que no guarda nada
 *   · el plan: qué cambia al poner un plato con pescado crudo, y aprobarlo
 *   · de un lote al plato, y retirarlo paso a paso, bajando del Almacén **ese lote y no otro**
 *   · lo que se le enseña a Sanidad, en la pantalla, en papel y en la hoja de cálculo
 *   · el Panel, y varios locales a la vez
 *
 * Lo servido de un lote de verdad, cobrando, está en `lo-vendido-baja.prueba.ts`.
 */
const HORA = 3_600_000;
const DIA = 24 * HORA;
let base: BaseDePrueba;
let api: ApiDePrueba;
let rosa: string;
let marcos: string;
let sara: string;
let luis: string;
let local: string;
let idDe: (correo: string) => string;
const inicio = new Date(Math.ceil(Date.now() / DIA) * DIA + 9 * HORA);
const ahora = inicio;
let hoy: string;
let loQueLee = '{}';

const comoDuena = async <T>(texto: string, valores: unknown[] = []): Promise<T[]> =>
  (await base.bd.query<T>(texto, valores)).rows;
const hacer = (token: string, nombre: string, entrada: unknown) =>
  api.ejecutar(token, nombre, entrada);
const leer = async <T>(token: string, nombre: string, entrada: Record<string, string> = {}) =>
  losDatos<T>(await api.consultar(token, nombre, entrada));
const papeles = (token = rosa) => leer<LosPapelesDelAppcc>(token, 'appcc_los_papeles');
const elPlan = () => leer<ElPlanParaLeer>(rosa, 'appcc_el_plan');
const ponerPapel = (token: string, mas: object) =>
  hacer(token, 'guardar_papel_del_appcc', {
    id: crypto.randomUUID(),
    que: 'plagas',
    fecha: hoy,
    ...mas,
  });
const UN_PDF = Buffer.from(`%PDF-1.4\n${' '.repeat(200)}`).toString('base64');

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    ahora: () => ahora,
    almacen: almacenEnMemoria(),
    pdf: pdfDeMentira(),
    fogon: modeloDeMentira(() => loQueLee),
  });
  rosa = await api.entrar('rosa@ejemplo.estook.com');
  marcos = await api.entrar('marcos@ejemplo.estook.com');
  sara = await api.entrar('sara@ejemplo.estook.com');
  luis = await api.entrar('luis@ejemplo.estook.com');
  const personas = await comoDuena<{ id: string; correo: string }>(
    'select id::text as id, correo::text as correo from estook.persona',
  );
  idDe = (correo) => personas.find((p) => p.correo === `${correo}@ejemplo.estook.com`)?.id ?? '';
  local = await base.localPorCodigo('bar-centro');
  await comoDuena('update plataforma.fogon set encendido = true where unica');
  await comoDuena(
    `insert into plataforma.fogon_del_cliente (organizacion_id, encendido)
     select organizacion_id, true from estook.local where id = $1
     on conflict (organizacion_id) do update set encendido = true`,
    [local],
  );
  hoy = inicio.toISOString().slice(0, 10);
  losDatos(
    await hacer(rosa, 'aprobar_el_appcc', {
      forma: 'sencillo',
      apunta_temperaturas: true,
      hace: ['freir'],
      abre_a: '08:40',
      cierra_a: '23:30',
      no_abre_los: [],
      equipos: [
        { nombre: 'Nevera de cocina', sitio: 'cocina', guarda: ['comida_hecha'], limite: 4 },
      ],
      zonas: [{ nombre: 'Suelo y desagües', cada: 'dia' }],
      encargados: [{ persona_id: idDe('marcos'), que: 'cocina' }],
      freidoras: [{ nombre: 'Freidora 1' }],
    }),
  );
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('los papeles', () => {
  it('recién aprobado: falta lo que pide la ley, y lo demás sale sin poner, no en rojo', async () => {
    const p = await papeles();
    const como = Object.fromEntries(p.delLocal.map((x) => [x.que, x.estado.como]));
    expect(como).toEqual({
      registro_sanitario: 'falta',
      plagas: 'sin_poner',
      aceite_usado: 'falta',
      termometro: 'sin_poner',
      limpieza: 'sin_poner',
      agua: 'sin_poner',
    });
    expect(p.delEquipo.map((e) => e.nombre)).toContain('Marcos');
    expect(p.delEquipo.every((e) => e.estado.como === 'falta')).toBe(true);
    expect(p.plan).toMatchObject({ version: 1, hayQueRevisarlo: false });
  });

  it('se guarda con su fichero, y el enlace solo lo ve quien lo lleva', async () => {
    losDatos(
      await ponerPapel(rosa, {
        de: 'Desinsecta',
        fichero: { tipo: 'application/pdf', base64: UN_PDF },
      }),
    );
    const suyo = (await papeles()).delLocal.find((x) => x.que === 'plagas');
    expect(suyo).toMatchObject({ estado: { como: 'al_dia' }, papeles: [{ de: 'Desinsecta' }] });
    expect(suyo?.papeles[0]?.enlace).toBeTruthy();
    expect(JSON.stringify(suyo)).not.toContain('"clave"');
    expect(elFallo(await api.consultar(sara, 'appcc_los_papeles', {}))).toBe('sin_permiso');
    expect(elFallo(await ponerPapel(sara, {}))).toBe('sin_permiso');
  });

  it('ni un fichero que no es lo que dice, ni una fecha que no ha llegado, ni la formación de otro bar', async () => {
    const falso = Buffer.from('<html>'.repeat(40)).toString('base64');
    expect(
      elFallo(await ponerPapel(rosa, { fichero: { tipo: 'application/pdf', base64: falso } })),
    ).toBe('faltan_datos');
    expect(elFallo(await ponerPapel(rosa, { fecha: masDias(fechaOperativa(hoy), 2) }))).toBe(
      'faltan_datos',
    );
    expect(elFallo(await ponerPapel(rosa, { que: 'formacion', persona_id: idDe('luis') }))).toBe(
      'no_existe',
    );
    expect(elFallo(await ponerPapel(rosa, { que: 'formacion' }))).toBe('faltan_datos');
  });

  it('otra empresa no los ve ni los quita; quien los lleva, sí, y queda quién lo hizo', async () => {
    const id = (await papeles()).delLocal.find((x) => x.que === 'plagas')?.papeles[0]?.id;
    const visto = await api.porDentro(
      luis,
      (c) => c.sql<{ n: number }[]>`select count(*)::int as n from estook.appcc_papel`,
    );
    expect(visto[0]?.n).toBe(0);
    expect(['no_existe', 'faltan_datos', 'sin_permiso', 'fallo_nuestro']).toContain(
      elFallo(await hacer(luis, 'quitar_papel_del_appcc', { papel_id: id })),
    );
    losDatos(await hacer(rosa, 'quitar_papel_del_appcc', { papel_id: id }));
    expect(elFallo(await hacer(rosa, 'quitar_papel_del_appcc', { papel_id: id }))).toBe(
      'no_existe',
    );
    const [fila] = await comoDuena<{ quien: string }>(
      'select quitado_por::text as quien from estook.appcc_papel where id = $1',
      [id],
    );
    expect(fila?.quien).toBe(idDe('rosa'));
  });

  it('lo que caduca se avisa una vez, y con uno nuevo ya puesto, ninguna', async () => {
    losDatos(
      await ponerPapel(rosa, {
        que: 'registro_sanitario',
        caduca_el: masDias(fechaOperativa(hoy), 12),
      }),
    );
    expect((await papeles()).delLocal.find((x) => x.que === 'registro_sanitario')?.estado).toEqual({
      como: 'caduca',
      dias: 12,
    });
    await comoDuena('update estook.local set es_ejemplo = false where id = $1', [local]);
    const [org] = await comoDuena<{ id: string }>(
      'select organizacion_id::text as id from estook.local where id = $1',
      [local],
    );
    const avisar = () =>
      api.porDentro(null, (c) =>
        enNombreDelSistema(c, () => avisarDeLosPapeles(c, [org?.id ?? ''])),
      );
    expect(await avisar()).toBeGreaterThan(0);
    expect(await avisar()).toBe(0);
    const avisos = await comoDuena<{ titulo: string }>(
      `select distinct titulo from estook.aviso where tipo = 'appcc.papel'`,
    );
    expect(avisos).toHaveLength(1);
    expect(avisos[0]?.titulo).toContain('Registro sanitario');
  });
});

describe('Fogón lee un papel', () => {
  const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
  const FOTO = { tipo: 'image/jpeg', base64: JPEG.toString('base64') };
  const leido = async (papel: object) => {
    loQueLee = JSON.stringify({
      que: 'formacion',
      de: 'Formación Hostelera',
      persona: '',
      fecha: '03/11/2026',
      caduca: '',
      detalle: '',
      ...papel,
    });
    return hacer(rosa, 'leer_papel_del_appcc_con_fogon', { fotos: [FOTO] });
  };

  it('dice qué es, sus fechas y de quién, y no guarda nada', async () => {
    const antes = await comoDuena<{ n: number }>(
      'select count(*)::int as n from estook.appcc_papel',
    );
    const p = losDatos<PapelLeido>(await leido({ persona: 'MARCOS PÉREZ LÓPEZ' }));
    expect(p).toMatchObject({
      que: 'formacion',
      fecha: '2026-11-03',
      caducaEl: null,
      personaId: idDe('marcos'),
    });
    expect(
      await comoDuena<{ n: number }>('select count(*)::int as n from estook.appcc_papel'),
    ).toEqual(antes);
  });

  it('una fecha imposible queda vacía, y un nombre de fuera no se le pone a nadie', async () => {
    const p = losDatos<PapelLeido>(await leido({ persona: 'OTRA PERSONA', fecha: '31/02/2026' }));
    expect(p).toMatchObject({ fecha: null, personaId: null, persona: 'OTRA PERSONA' });
  });
});

describe('las instrucciones', () => {
  it('las lee quien hace algo del APPCC, una vez, y se ve quién', async () => {
    expect(
      elFallo(await hacer(sara, 'he_leido_la_instruccion', { instruccion: 'lavarse_las_manos' })),
    ).toBe('sin_permiso');
    losDatos(await hacer(marcos, 'he_leido_la_instruccion', { instruccion: 'lavarse_las_manos' }));
    losDatos(await hacer(marcos, 'he_leido_la_instruccion', { instruccion: 'lavarse_las_manos' }));
    const q = await leer<QuienHaLeido>(marcos, 'appcc_las_instrucciones');
    expect(q.leido).toMatchObject([
      {
        instruccion: 'lavarse_las_manos',
        personas: [{ personaId: idDe('marcos'), quien: 'Marcos' }],
      },
    ]);
  });
});

describe('el plan', () => {
  it('un plato con pescado crudo cambia el plan, y al aprobarlo se pasa a controlar', async () => {
    expect((await elPlan()).cambios).toEqual([]);
    await comoDuena(
      `insert into estook.plato (local_id, nombre, precio_centimos)
       values ($1, 'Tartar de atún', 1600), ($1, 'Tartar de tomate', 900)`,
      [local],
    );
    const p = await elPlan();
    expect(p.cambios).toMatchObject([{ peligros: ['anisakis'], plato: 'Tartar de atún' }]);
    expect(p.pasaAHacer).toEqual(['pescado_crudo']);
    expect((await papeles()).plan?.hayQueRevisarlo).toBe(true);
    expect(elFallo(await hacer(marcos, 'aprobar_los_cambios_del_appcc', { version: 1 }))).toBe(
      'sin_permiso',
    );
    losDatos(await hacer(rosa, 'aprobar_los_cambios_del_appcc', { version: 1 }));
    // La de antes ya no vale: alguien lo aprobó.
    expect(elFallo(await hacer(rosa, 'aprobar_los_cambios_del_appcc', { version: 1 }))).toBe(
      'ya_hecho',
    );
    expect(await elPlan()).toMatchObject({ version: 2, cambios: [], pasaAHacer: [] });
    expect((await papeles()).delLocal.map((x) => x.que)).toContain('anisakis');
  });

  it('decir que un plato no lo lleva lo quita, y se recuerda', async () => {
    await comoDuena(
      `insert into estook.plato (local_id, nombre, precio_centimos) values ($1, 'Ceviche de coliflor', 1100)`,
      [local],
    );
    const p = await elPlan();
    const cambio = p.cambios.find((c) => c.plato === 'Ceviche de coliflor');
    losDatos(
      await hacer(rosa, 'aprobar_los_cambios_del_appcc', {
        version: p.version,
        no_llevan: [{ plato: cambio?.plato, peligro: cambio?.peligros[0] }],
      }),
    );
    expect((await elPlan()).cambios).toEqual([]);
  });
});

describe('de un lote al plato, y retirarlo', () => {
  let merluza: string;
  let malo: string;
  let bueno: string;
  const cuantoQueda = async (id: string) =>
    Number(
      (
        await comoDuena<{ queda: string }>(
          'select queda::text as queda from estook.lote where id = $1',
          [id],
        )
      )[0]?.queda,
    );
  const elLote = (id: string) => leer<ElLoteEntero>(rosa, 'appcc_el_lote', { lotes: id });

  beforeAll(async () => {
    const { proveedorId } = losDatos<{ proveedorId: string }>(
      await hacer(rosa, 'crear_proveedor', { nombre: 'Pescados Lonja' }),
    );
    merluza = losDatos<{ productoId: string }>(
      await hacer(rosa, 'crear_producto', {
        nombre: 'Merluza',
        formato: 'Kilo',
        factor: 1,
        unidad_de_uso: 'kg',
      }),
    ).productoId;
    for (const [codigo, dias] of [
      ['PL-88121', 5],
      ['PL-70000', 2],
    ] as const) {
      losDatos(
        await hacer(rosa, 'recibir_albaran', {
          proveedor_id: proveedorId,
          repetido: true,
          lineas: [
            {
              producto_id: merluza,
              formatos: 4,
              precio_centimos: 1200,
              lote: codigo,
              caduca_el: masDias(fechaOperativa(hoy), dias),
            },
          ],
        }),
      );
    }
    const lotes = await comoDuena<{ id: string; codigo: string }>(
      'select id::text as id, codigo from estook.lote where producto_id = $1',
      [merluza],
    );
    malo = lotes.find((l) => l.codigo === 'PL-88121')?.id ?? '';
    bueno = lotes.find((l) => l.codigo === 'PL-70000')?.id ?? '';
    // Con un plato que la lleva en su receta.
    const [plato] = await comoDuena<{ id: string }>(
      `insert into estook.plato (local_id, nombre, precio_centimos)
       values ($1, 'Merluza al horno', 1500) returning id::text as id`,
      [local],
    );
    losDatos(
      await hacer(rosa, 'guardar_ficha', {
        plato_id: plato?.id,
        version: 0,
        lineas: [{ producto_id: merluza, cantidad: 0.2, unidad: 'kg' }],
        pasos: [],
      }),
    );
  });

  it('se busca por su código, su producto o su proveedor, sin un precio', async () => {
    for (const texto of ['88121', 'merluza', 'lonja']) {
      const { lotes } = await leer<{ lotes: { id: string }[] }>(rosa, 'appcc_buscar_un_lote', {
        texto,
      });
      expect(lotes.map((l) => l.id)).toContain(malo);
    }
    const l = await elLote(malo);
    expect(l).toMatchObject({
      producto: 'Merluza',
      codigo: 'PL-88121',
      proveedor: 'Pescados Lonja',
      queda: 4,
      llegada: { dia: hoy, cantidad: 4 },
      platos: [{ nombre: 'Merluza al horno', servidos: 0, agotado: false }],
      retirada: null,
    });
    expect(JSON.stringify(l)).not.toMatch(/precio|coste|centimos/i);
    expect(elFallo(await api.consultar(sara, 'appcc_buscar_un_lote', { texto: 'merluza' }))).toBe(
      'sin_permiso',
    );
  });

  it('paso a paso: fuera de la carta, y a la basura ese lote y no el que antes caduca', async () => {
    const id = crypto.randomUUID();
    losDatos(await hacer(rosa, 'retirar_un_producto', { id, lotes: [malo], aviso: 'proveedor' }));
    expect(
      elFallo(
        await hacer(rosa, 'retirar_un_producto', {
          id: crypto.randomUUID(),
          lotes: [malo],
          aviso: 'nuestro',
        }),
      ),
    ).toBe('ya_hecho');
    const paso = (nombre: string, como: string, mas: object = {}) =>
      hacer(rosa, 'paso_de_la_retirada', { retirada_id: id, paso: nombre, como, ...mas });
    const r = await leer<LaRetirada>(rosa, 'appcc_la_retirada', { retirada_id: id });
    expect(r.avisoParaSanidad).toContain('PL-88121');
    expect(elFallo(await paso('expediente', 'hecho'))).toBe('faltan_datos');

    const platoId = r.contenido.platos[0]?.platoId;
    expect(losDatos(await paso('venta', 'hecho', { platos: [platoId] }))).toMatchObject({
      texto: '1 plato fuera de la carta',
    });
    expect((await elLote(malo)).platos[0]?.agotado).toBe(true);
    expect(elFallo(await paso('venta', 'hecho'))).toBe('ya_hecho');
    losDatos(await paso('apartar', 'hecho'));
    losDatos(await paso('sanidad', 'no_hace_falta'));
    expect(elFallo(await paso('destino', 'hecho'))).toBe('faltan_datos');
    expect(losDatos(await paso('destino', 'destruido'))).toMatchObject({
      texto: '4 kg a la basura',
    });
    // Del bueno, que caduca antes, no se ha tocado nada.
    expect(await cuantoQueda(malo)).toBe(0);
    expect(await cuantoQueda(bueno)).toBe(4);
    losDatos(await paso('expediente', 'hecho'));
    const hoja = losDatos<{ nombre: string }>(
      await api.consultar(rosa, 'appcc_hoja_en_pdf', { retirada_id: id }),
    );
    expect(hoja.nombre).toBe('retirada-pl-88121.pdf');
    expect((await elLote(malo)).retirada).toBeNull();
  });

  it('devolverlo al proveedor baja ese lote', async () => {
    const id = crypto.randomUUID();
    losDatos(await hacer(rosa, 'retirar_un_producto', { id, lotes: [bueno], aviso: 'nuestro' }));
    expect(
      losDatos(
        await hacer(rosa, 'paso_de_la_retirada', {
          retirada_id: id,
          paso: 'destino',
          como: 'devuelto',
        }),
      ),
    ).toMatchObject({ texto: '4 kg devueltos a Pescados Lonja' });
    expect(await cuantoQueda(bueno)).toBe(0);
  });
});

describe('para Sanidad', () => {
  const fechas = () => ({ desde: masDias(fechaOperativa(hoy), -30), hasta: hoy });

  it('los diez apartados, con iniciales y no con nombres, y solo para quien lo lleva', async () => {
    const s = await leer<LoParaSanidad>(rosa, 'appcc_para_sanidad', fechas());
    expect(s.apartados.map((a) => a.clave)).toEqual([...APARTADOS_PARA_SANIDAD]);
    for (const apartado of APARTADOS_PARA_SANIDAD) {
      const uno = await leer<LoParaSanidad>(rosa, 'appcc_para_sanidad', { ...fechas(), apartado });
      expect(uno.apartado?.clave).toBe(apartado);
      if (apartado !== 'plan') expect(JSON.stringify(uno.apartado)).not.toContain('Marcos');
    }
    expect(elFallo(await api.consultar(sara, 'appcc_para_sanidad', fechas()))).toBe('sin_permiso');
  });

  it('en papel y en la hoja de cálculo, y nunca más de dos años', async () => {
    const pdf = losDatos<{ nombre: string }>(
      await api.consultar(rosa, 'appcc_para_sanidad_en_pdf', fechas()),
    );
    expect(pdf.nombre).toMatch(/^para-sanidad-.*\.pdf$/);
    const hoja = await leer<UnaHojaDeCalculo>(rosa, 'appcc_para_sanidad_en_hoja', fechas());
    const texto = Buffer.from(hoja.base64, 'base64').toString('utf8');
    expect(texto.startsWith('\uFEFF')).toBe(true);
    expect(texto).toContain('PL-88121');
    expect(
      elFallo(await api.consultar(rosa, 'appcc_para_sanidad', { desde: '2020-01-01', hasta: hoy })),
    ).toBe('faltan_datos');
  });
});

describe('el repaso del mes, el Panel y varios locales', () => {
  it('el mes que acaba se repasa una vez', async () => {
    const mes = hoy.slice(0, 7);
    const antes = await leer<ElRepasoDelMes>(rosa, 'appcc_el_repaso', { mes });
    expect(antes.hecho).toBeNull();
    if (!antes.sePuede) {
      expect(elFallo(await hacer(rosa, 'repasar_el_mes_del_appcc', { mes }))).toBe('faltan_datos');
      return;
    }
    losDatos(await hacer(rosa, 'repasar_el_mes_del_appcc', { mes }));
    expect(elFallo(await hacer(rosa, 'repasar_el_mes_del_appcc', { mes }))).toBe('ya_hecho');
    const despues = await leer<ElRepasoDelMes>(rosa, 'appcc_el_repaso', { mes });
    expect(despues.hecho).toMatchObject({ quien: 'Rosa' });
  });

  it('en el Panel, la semana y los papeles son de quien lo lleva', async () => {
    const deRosa = await leer<AppccEnElPanel>(rosa, 'appcc_en_el_panel');
    expect(deRosa.semana).toHaveLength(7);
    expect(deRosa.papeles?.faltan).toBeGreaterThan(0);
    for (const quien of [marcos, sara]) {
      expect(elFallo(await api.consultar(quien, 'appcc_en_el_panel', {}))).toBe('sin_permiso');
    }
  });

  it('por locales: el que no lo ha preparado no sale en rojo', async () => {
    for (const cuando of ['hoy', '30_dias']) {
      const g = await leer<AppccDeLosLocales>(rosa, 'appcc_de_los_locales', { cuando });
      expect(g.locales.map((l) => l.localId)).toContain(local);
      expect(g.papeles.some((p) => p.que === 'formacion')).toBe(true);
    }
    expect(elFallo(await api.consultar(sara, 'appcc_de_los_locales', { cuando: 'hoy' }))).toBe(
      'sin_permiso',
    );
  });
});

describe('en Hoy sale lo que no puede esperar', () => {
  it('las instrucciones sin leer, a quien le tocan; y al leerlas, se van', async () => {
    const antes = await leer<AppccDeHoy>(marcos, 'appcc_de_hoy');
    const [primera] = antes.porLeer;
    if (primera !== undefined) {
      losDatos(await hacer(marcos, 'he_leido_la_instruccion', { instruccion: primera }));
    }
    const despues = await leer<AppccDeHoy>(marcos, 'appcc_de_hoy');
    expect(despues.porLeer).not.toContain(primera);
    // A quien solo apunta no se le dice que se está retirando un producto: no lo lleva.
    expect(despues.retiradas).toEqual([]);
  });
});

describe('con la API puesta y la migración 0202 todavía no (lección 225)', () => {
  it('el día a día y la cocina siguen igual, y Papeles dice que llega enseguida', async () => {
    await base.bd.exec(
      readFileSync(
        new URL('../migraciones/0202_el_appcc_para_sanidad.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    const h = await leer<AppccDeHoy>(rosa, 'appcc_de_hoy');
    expect(h.tareas.length).toBeGreaterThan(0);
    expect(h).toMatchObject({ porLeer: [], retiradas: [] });
    expect(await papeles()).toMatchObject({ listo: false });
    expect((await leer<AppccEnElPanel>(rosa, 'appcc_en_el_panel')).papeles).toBeNull();
    const g = await leer<AppccDeLosLocales>(rosa, 'appcc_de_los_locales', { cuando: 'hoy' });
    expect(g.papeles).toEqual([]);
    expect(g.locales.length).toBeGreaterThan(0);
  });
});
