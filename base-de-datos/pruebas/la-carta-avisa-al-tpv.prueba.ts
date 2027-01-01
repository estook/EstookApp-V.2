import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { alSegundoDeMentira } from '../../servidor/infraestructura/al-segundo.ts';
import {
  LO_QUE_NO_MIRA_EL_TPV,
  TABLAS_DE_LA_CARTA,
} from '../../servidor/aplicacion/la-carta-avisa.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, migraciones, reversiones, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * **Lo que cambia en la Carta se ve en Estook TPV** (0197, migración 0172; lección 342), contra una
 * base de verdad. Richi, 18-dic: «cambié "Specials" por "Hamburguesa" y en el TPV sigue "Specials"».
 *
 *   · el nombre de la sección manda en su página del TPV, salvo si el local le puso otro allí
 *   · las páginas que ya se habían quedado con el nombre de antes, arregladas al migrar
 *   · **todo lo que cambia la carta avisa a la caja y a los comanderos al momento**, y lo que no la
 *     cambia (pedir, cobrar, la cocina) no los hace releerla
 *   · **ninguna tabla nueva de la carta se queda sin avisar**: lo que lee el TPV, contra la lista
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const alSegundo = alSegundoDeMentira();

const ROSA = 'rosa@ejemplo.estook.com';
const SARA = 'sara@ejemplo.estook.com';

let barCentro: string;
let rosa: string;
let llaveDeLaCaja: string;
let enLaCaja: string;
let temaDeLaCaja: string;
let temaDelComandero: string;
let especiales: string;
let smash: string;
let patatas: string;

interface LaCarta {
  paginas: { id: string; nombre: string; platos: { id: string; precioCentimos: number }[] }[];
}
const lasPaginas = async () =>
  losDatos<LaCarta>(await api.consultar(enLaCaja, 'la_carta_de_la_sala')).paginas;
const losNombres = async () => (await lasPaginas()).map((g) => g.nombre);

async function crearPlatos(seccionId: string, platos: [string, number][]): Promise<string[]> {
  return losDatos<{ creados: { platoId: string }[] }>(
    await api.ejecutar(rosa, 'crear_platos', {
      seccion_id: seccionId,
      platos: platos.map(([nombre, precio_centimos]) => ({ nombre, precio_centimos })),
    }),
  ).creados.map((p) => p.platoId);
}

/** La empresa de pruebas y sus series: sin poder hacer tickets, la caja no se abre (0275). */
async function conLaFacturacion() {
  await base.bd.query(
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
  losDatos(
    await api.ejecutar(rosa, 'poner_las_series', {
      ticket: 'T-AV',
      factura: 'F-AV',
      rectificativa: 'R-AV',
      otro_programa: false,
    }),
  );
}

const crearSeccion = async (nombre: string) =>
  losDatos<{ seccionId: string }>(await api.ejecutar(rosa, 'crear_seccion', { nombre })).seccionId;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { alSegundo, facturacion: verifactiDeMentira() });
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
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  enLaCaja = tokenDelAparato(dentro.turno, llaveDeLaCaja);
  losDatos(
    await api.ejecutar(null, 'vincular_con_codigo', {
      codigo: losDatos<{ codigo: string }>(
        await api.ejecutar(enLaCaja, 'sacar_codigo_para_vincular', {
          funcion: 'comandero',
          nombre: 'Móvil de Sara',
          persona_id: await base.personaPorCorreo(SARA),
        }),
      ).codigo,
    }),
  );
  // Y una pantalla de cocina, que no enseña la carta: no tiene por qué enterarse.
  losDatos(
    await api.ejecutar(null, 'vincular_con_codigo', {
      codigo: losDatos<{ codigo: string }>(
        await api.ejecutar(enLaCaja, 'sacar_codigo_para_vincular', {
          funcion: 'cocina',
          nombre: 'Cocina',
        }),
      ).codigo,
    }),
  );
  const temas = await base.bd.query<{ funcion: string; tema: string }>(
    `select funcion, tema_al_segundo as tema from estook.terminal
      where local_id = $1 and retirado_en is null`,
    [barCentro],
  );
  temaDeLaCaja = temas.rows.find((t) => t.funcion === 'caja')?.tema ?? '';
  temaDelComandero = temas.rows.find((t) => t.funcion === 'comandero')?.tema ?? '';
  expect([temaDeLaCaja, temaDelComandero]).not.toContain('');

  especiales = await crearSeccion('Specials');
  [smash = '', patatas = ''] = await crearPlatos(especiales, [
    ['Smash', 1000],
    ['Patatas bravas', 600],
  ]);
  losDatos(await api.ejecutar(enLaCaja, 'montar_la_botonera', { camino: 'toda_la_carta' }));
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('el nombre de una sección, el mismo en Estook y en el TPV', () => {
  it('«Specials» pasa a «Hamburguesa» en la Carta, y en el TPV también', async () => {
    expect(await losNombres()).toEqual(['Specials']);
    losDatos(
      await api.ejecutar(rosa, 'cambiar_seccion', {
        seccion_id: especiales,
        nombre: 'Hamburguesa',
      }),
    );
    expect(await losNombres()).toEqual(['Hamburguesa']);
  });

  it('la que el local llama de otra forma en el TPV se queda con su nombre', async () => {
    const [pagina] = await lasPaginas();
    losDatos(
      await api.ejecutar(enLaCaja, 'cambiar_pagina_del_tpv', {
        pagina_id: pagina?.id,
        nombre: 'Burgers',
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'cambiar_seccion', { seccion_id: especiales, nombre: 'Smash' }),
    );
    expect(await losNombres()).toEqual(['Burgers']);
    // Y vuelve a seguir a la carta en cuanto se llama como su sección.
    losDatos(
      await api.ejecutar(enLaCaja, 'cambiar_pagina_del_tpv', {
        pagina_id: pagina?.id,
        nombre: 'Smash',
      }),
    );
    losDatos(
      await api.ejecutar(rosa, 'cambiar_seccion', {
        seccion_id: especiales,
        nombre: 'Hamburguesas de la casa y sus patatas',
      }),
    );
    // Los nombres del TPV caben en 30 letras, como al crear la página.
    expect(await losNombres()).toEqual(['Hamburguesas de la casa y sus ']);
    losDatos(
      await api.ejecutar(rosa, 'cambiar_seccion', {
        seccion_id: especiales,
        nombre: 'Hamburguesa',
      }),
    );
    expect(await losNombres()).toEqual(['Hamburguesa']);
  });

  it('al migrar, la que se quedó con el nombre de antes se pone al día; la de nombre propio, no', async () => {
    const la = async (cuales: typeof migraciones) => {
      const m = (await cuales()).find((x) => x.nombre.startsWith('0172'));
      if (m === undefined) throw new Error('Sin la 0172');
      return m.sql;
    };
    const propia = await crearSeccion('Vinos');
    await crearPlatos(propia, [['Rioja', 350]]);
    await base.bd.exec(await la(reversiones));
    // Como estaba: la sección cambia y su página no se entera.
    losDatos(
      await api.ejecutar(rosa, 'cambiar_seccion', { seccion_id: especiales, nombre: 'Burgers' }),
    );
    losDatos(await api.ejecutar(rosa, 'cambiar_seccion', { seccion_id: propia, nombre: 'Copas' }));
    await base.bd.query(
      `update estook.pagina_del_tpv set nombre = 'La bodega' where seccion_id = $1`,
      [propia],
    );
    expect(await losNombres()).toEqual(['Hamburguesa', 'La bodega']);
    await base.bd.exec(await la(migraciones));
    expect(await losNombres()).toEqual(['Burgers', 'La bodega']);
  });
});

describe('lo que cambia la carta avisa al TPV al momento', () => {
  /** Los aparatos que se enteran de que la carta ha cambiado. */
  const aQuienAvisa = async (token: string, nombre: string, entrada: unknown) => {
    alSegundo.toques.length = 0;
    const datos = losDatos<Record<string, unknown>>(await api.ejecutar(token, nombre, entrada));
    const temas = alSegundo.toques
      .filter((t) => t.canalId === `carta:${barCentro}`)
      .map((t) => t.tema);
    return { datos, temas: temas.sort() };
  };

  it('las secciones, los platos, el precio, lo agotado, el orden, los menús, las opciones, archivar…', async () => {
    const losDos = [temaDeLaCaja, temaDelComandero].sort();
    const avisa = async (token: string, nombre: string, entrada: unknown) => {
      const { datos, temas } = await aQuienAvisa(token, nombre, entrada);
      expect(temas, nombre).toEqual(losDos);
      return datos;
    };
    const tipo = await avisa(rosa, 'crear_seccion', { nombre: 'Cervezas' });
    await avisa(rosa, 'cambiar_seccion', {
      seccion_id: tipo['seccionId'],
      categoria_fiscal: 'bebida_alcoholica',
    });
    await avisa(rosa, 'ordenar_secciones', { secciones: [tipo['seccionId'], especiales] });
    // **El precio**, que es lo que más importa.
    const version = async () =>
      Number(
        (
          await base.bd.query<{ version: number }>(
            `select version from estook.plato where id = $1`,
            [smash],
          )
        ).rows[0]?.version,
      );
    await avisa(rosa, 'cambiar_plato', {
      plato_id: smash,
      version: await version(),
      precio_centimos: 1200,
    });
    expect(
      (await lasPaginas()).flatMap((g) => g.platos).find((p) => p.id === smash)?.precioCentimos,
    ).toBe(1200);
    await avisa(enLaCaja, 'cambiar_precio_desde_el_tpv', {
      plato_id: smash,
      precio_centimos: 1250,
    });
    await avisa(rosa, 'ordenar_platos', { seccion_id: especiales, platos: [patatas, smash] });
    await avisa(rosa, 'marcar_agotado', { plato_id: patatas, hasta: 'jornada' });
    await avisa(rosa, 'quitar_agotado', { plato_id: patatas });
    await avisa(rosa, 'archivar_plato', { plato_id: patatas });
    await avisa(rosa, 'recuperar_plato', { plato_id: patatas });
    await avisa(enLaCaja, 'guardar_grupo_de_opciones', {
      nombre: 'Guarnición',
      minimo: 1,
      maximo: 1,
      opciones: [{ nombre: 'Ensalada' }, { nombre: 'Patatas' }],
      plato_id: smash,
    });
    await avisa(rosa, 'sirve_menus', { sirve: true });
    const menu = await avisa(rosa, 'crear_menu', { nombre: 'Menú de grupo' });
    await avisa(rosa, 'cambiar_menu', {
      menu_id: menu['menuId'],
      version: 1,
      precio_centimos: 1400,
    });
    await avisa(rosa, 'archivar_menu', { menu_id: menu['menuId'] });
    // Lo del TPV que va por una función de la base, también.
    await avisa(enLaCaja, 'lo_nuevo_entra_solo', { si: false });
    await avisa(enLaCaja, 'lo_nuevo_entra_solo', { si: true });
  });

  it('abrir, pedir y mandar no hacen releer la carta', async () => {
    const cuenta = crypto.randomUUID();
    const grupo = losDatos<{
      paginas: { platos: { id: string; grupos: { opciones: { id: string }[] }[] }[] }[];
    }>(await api.consultar(enLaCaja, 'la_carta_de_la_sala'))
      .paginas.flatMap((g) => g.platos)
      .find((p) => p.id === smash)?.grupos[0];
    for (const [nombre, entrada] of [
      ['abrir_mesa', { cuenta_id: cuenta, tipo: 'barra' }],
      [
        'pedir',
        {
          cuenta_id: cuenta,
          platos: [
            { id: crypto.randomUUID(), plato_id: smash, opciones: [grupo?.opciones[0]?.id ?? ''] },
          ],
        },
      ],
      ['mandar_a_cocina', { cuenta_id: cuenta }],
    ] as const) {
      expect((await aQuienAvisa(enLaCaja, nombre, entrada)).temas, nombre).toEqual([]);
    }
  });

  it('lo que no se llega a guardar no avisa', async () => {
    alSegundo.toques.length = 0;
    elFallo(
      await api.ejecutar(rosa, 'cambiar_seccion', {
        seccion_id: crypto.randomUUID(),
        nombre: 'Nada',
      }),
    );
    expect(alSegundo.toques).toEqual([]);
  });

  it('cada tabla que lee la carta del TPV está en la lista de las que avisan', async () => {
    const leido: string[] = [];
    const deVerdad = base.bd.query.bind(base.bd);
    const espia = vi.spyOn(base.bd, 'query').mockImplementation(((texto: string, ...resto) => {
      leido.push(texto);
      return deVerdad(texto, ...(resto as []));
    }) as typeof base.bd.query);
    losDatos(await api.consultar(enLaCaja, 'la_carta_de_la_sala'));
    espia.mockRestore();
    const tablas = new Set(
      leido.flatMap((t) =>
        [...t.matchAll(/\b(?:from|join)\s+(?:only\s+)?estook\.([a-z_]+)\b(?!\s*\()/gi)].map(
          (m) => m[1] ?? '',
        ),
      ),
    );
    expect(tablas.has('plato')).toBe(true);
    const sinDecidir = [...tablas].filter(
      (t) => !TABLAS_DE_LA_CARTA.has(t) && !(t in LO_QUE_NO_MIRA_EL_TPV),
    );
    expect(sinDecidir).toEqual([]);
  });
});

describe('lo que cambia la caja avisa a los demás aparatos al momento (0225)', () => {
  const PIN_DE_SARA = () => base.pinDe(SARA, 'bar-centro');
  const aQuienAvisa = async (token: string, nombre: string, entrada: unknown) => {
    alSegundo.toques.length = 0;
    losDatos(await api.ejecutar(token, nombre, entrada));
    return alSegundo.toques
      .filter((t) => t.canalId === `caja:${barCentro}`)
      .map((t) => t.tema)
      .sort();
  };

  it('abrir, meter, sacar, cambio, entregar, cerrar y explicar; pedir, no', async () => {
    const losDos = [temaDeLaCaja, temaDelComandero].sort();
    const avisa = async (nombre: string, entrada: unknown, token = enLaCaja) => {
      expect(await aQuienAvisa(token, nombre, entrada), nombre).toEqual(losDos);
    };
    await base.bd.query(
      `insert into estook.ajustes_del_tpv (local_id, caja_la_abren) values ($1, 'todos')
       on conflict (local_id) do update set caja_la_abren = 'todos'`,
      [barCentro],
    );
    await conLaFacturacion();
    const [mia, laDeSara] = [crypto.randomUUID(), crypto.randomUUID()];
    await avisa('abrir_caja', { turno_id: mia, contado: { '5000': 3 } });
    for (const [que, mas] of [
      ['meter', { motivo: 'Cambio del banco', importe: 2000 }],
      ['sacar', { motivo: 'Un proveedor', importe: 1000 }],
      ['cambio', {}],
    ] as const) {
      await avisa('mover_dinero', { movimiento_id: crypto.randomUUID(), que, ...mas });
    }
    expect(
      await aQuienAvisa(enLaCaja, 'abrir_mesa', { cuenta_id: crypto.randomUUID(), tipo: 'barra' }),
    ).toEqual([]);
    await avisa('entregar_la_caja', {
      turno_id: mia,
      nuevo_turno_id: laDeSara,
      contado: { '5000': 3 },
      pin: PIN_DE_SARA(),
    });
    await avisa('cerrar_caja', {
      turno_id: laDeSara,
      contado: { '5000': 2 },
      datafono: null,
      para_manana: 10000,
    });
    await avisa('explicar_la_diferencia', { turno_id: laDeSara, motivo: 'no_se_sabe' });
  });
});
