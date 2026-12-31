import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { loQueTeQueda, tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { uberDeMentira } from '../../servidor/infraestructura/uber-de-mentira.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **Carta online › Uber Eats** (M29 · 2; decisiones 0190 y 0192, migración 0168), contra la base y
 * con el Uber de mentira:
 *
 *   · sin Uber conectado, la pestaña no sale (y no se puede subir nada)
 *   · la primera vez: la carta que hay en Uber se junta por el nombre; su precio queda fijo, lo que
 *     no está en Estook se crea y lo de Estook que no estaba en Uber queda fuera
 *   · la regla del precio (+ 15 %, a 0,10 €), y lo que te queda con la comisión
 *   · sin horario no se sube; el horario se pone en la caja; subir manda la carta entera y deja
 *     cada plato «Subido»; un precio cambiado vuelve a «Sin subir»
 *   · lo agotado va solo a Uber al marcarlo y al quitarlo, y el recordatorio ya no nombra a Uber
 *   · si Uber no contesta, no queda nada a medias
 *   · «Guardar» el horario lo sube solo: cambia el horario y **nada más** de la carta (0199, parte 2)
 *   · otro local no ve nada de esto
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let sinUber: ApiDePrueba;
let lo: ReturnType<typeof uberDeMentira>['lo'];
const TIENDA = 'tienda-de-uber-del-bar-centro';
const ROSA = 'rosa@ejemplo.estook.com';
const PABLO = 'pablo@ejemplo.estook.com'; // gerente de Casa Lola, otra empresa

let barCentro: string;
let llaveDeLaCaja: string;
let rosa: string;
let croquetas: string;
let chuleton: string;
let ensalada: string;

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

interface PlatoEnUber {
  id: string;
  nombre: string;
  version: number;
  precio: number | null;
  aMano: boolean;
  teQueda: number | null;
  va: boolean;
  como: string;
}
interface LaCarta {
  conectada: boolean;
  empezada: boolean;
  comision: number | null;
  regla: { porcentaje: number; redondeo: number };
  horario: { vale: unknown; enCorto: string[] } | null;
  subida: { en: string } | null;
  secciones: { nombre: string; platos: PlatoEnUber[] }[];
  cambios: { tipo: string; platoId?: string }[];
}

const laCarta = async (token = rosa, a: ApiDePrueba = api) =>
  losDatos<LaCarta>(await a.consultar(token, 'la_carta_en_uber', {}));
const elPlato = (carta: LaCarta, id: string) =>
  carta.secciones.flatMap((s) => s.platos).find((p) => p.id === id);

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

const HORARIO = [
  [
    { abre: '13:00', cierra: '16:00' },
    { abre: '20:00', cierra: '23:30' },
  ],
  [{ abre: '13:00', cierra: '16:00' }],
  [],
  [],
  [{ abre: '20:00', cierra: '00:30' }],
  [],
  [],
];

beforeAll(async () => {
  base = await levantarBase();
  const deMentira = uberDeMentira({
    vuelta: 'https://api.ejemplo.estook.com/uber/vuelta',
    tiendas: [],
  });
  lo = deMentira.lo;
  const facturacion = verifactiDeMentira();
  const pdf = pdfDeMentira();
  api = montarLaApi(base.bd, { facturacion, pdf, uber: deMentira.uber });
  sinUber = montarLaApi(base.bd, { facturacion, pdf });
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
  rosa = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosa, 'poner_las_series', {
      ticket: 'T-UC',
      factura: 'F-UC',
      rectificativa: 'R-UC',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  rosa = await api.entrar(ROSA);
  const { seccionId } = losDatos<{ seccionId: string }>(
    await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Para Uber' }),
  );
  const creados = losDatos<{ creados: { platoId: string; nombre: string }[] }>(
    await api.ejecutar(rosa, 'crear_platos', {
      seccion_id: seccionId,
      platos: [
        { nombre: 'Croquetas de jamón', precio_centimos: 950 },
        { nombre: 'Chuletón a la brasa', precio_centimos: 4800 },
      ],
    }),
  ).creados;
  croquetas = creados.find((c) => c.nombre === 'Croquetas de jamón')?.platoId ?? '';
  chuleton = creados.find((c) => c.nombre === 'Chuletón a la brasa')?.platoId ?? '';
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Carta online › Uber Eats', () => {
  it('sin Uber conectado, la pestaña no sale y no se sube nada', async () => {
    expect((await laCarta(rosa, sinUber)).conectada).toBe(false);
    expect((await laCarta()).conectada).toBe(false);
    expect(elFallo(await api.ejecutar(rosa, 'subir_la_carta_a_uber', {}))).toBe('no_existe');
  });

  it('la primera vez: trae la carta de Uber y la junta por el nombre', async () => {
    await comoDuena(
      `insert into estook.tienda_de_uber (local_id, tienda_id, entorno, nombre)
       values ($1, $2, 'pruebas', 'Bar Centro en Uber')`,
      [barCentro, TIENDA],
    );
    const carta = await laCarta();
    expect(carta.conectada).toBe(true);
    expect(carta.empezada).toBe(false);

    const hay = losDatos<{
      platos: {
        id: string;
        nombre: string;
        seccion: string | null;
        precio: number;
        platoId: string | null;
        como: string;
      }[];
    }>(await api.consultar(rosa, 'la_carta_que_hay_en_uber', {}));
    const deCroquetas = hay.platos.find((p) => p.nombre === 'Croquetas de jamón');
    expect(deCroquetas).toMatchObject({ platoId: croquetas, como: 'igual' });
    expect(hay.platos.find((p) => p.nombre === 'Tarta de la abuela')?.como).toBe('nuevo');

    const hecho = losDatos<{ juntados: number; creados: number; fuera: number }>(
      await api.ejecutar(rosa, 'empezar_la_carta_en_uber', {
        de: 'plataforma',
        platos: hay.platos
          .filter((p) => p.como !== 'dudoso')
          .map((p) => ({
            nombre: p.nombre,
            seccion: p.seccion,
            precio: p.precio,
            plato_id: p.platoId,
          })),
      }),
    );
    expect(hecho.creados).toBeGreaterThanOrEqual(1);

    const despues = await laCarta();
    expect(despues.empezada).toBe(true);
    // Su precio de Uber queda fijo, y lo que no estaba en Uber, fuera.
    expect(elPlato(despues, croquetas)).toMatchObject({ precio: 1090, aMano: true, va: true });
    expect(elPlato(despues, chuleton)).toMatchObject({ va: false, como: 'fuera' });
    // Lo nuevo se crea en la sección que tiene en Uber, y la sección, si no la había.
    const postres = despues.secciones.find((s) => s.nombre === 'Postres');
    const tarta = postres?.platos.find((p) => p.nombre === 'Tarta de la abuela');
    expect(tarta).toMatchObject({ precio: 590, aMano: true });
  });

  it('la regla sube el de sala, y lo que te queda descuenta la comisión', async () => {
    const { seccionId } = losDatos<{ seccionId: string }>(
      await api.ejecutar(rosa, 'crear_seccion', { nombre: 'Ensaladas' }),
    );
    ensalada =
      losDatos<{ creados: { platoId: string }[] }>(
        await api.ejecutar(rosa, 'crear_platos', {
          seccion_id: seccionId,
          platos: [{ nombre: 'Ensalada de tomate', precio_centimos: 950 }],
        }),
      ).creados[0]?.platoId ?? '';
    losDatos(
      await api.ejecutar(rosa, 'guardar_la_regla_de_uber', { porcentaje: 15, redondeo: 10 }),
    );
    // **Un plato nuevo no se pone a la venta solo** (0265): se marca en «Elegir platos».
    expect(elPlato(await laCarta(), ensalada)).toMatchObject({ va: false, como: 'fuera' });
    expect(
      losDatos(await api.ejecutar(rosa, 'poner_platos_en_uber', { platos: [ensalada], va: true })),
    ).toEqual({ cambiados: 1 });
    const carta = await laCarta();
    expect(carta.regla).toEqual({ porcentaje: 15, redondeo: 10 });
    const deEnsalada = elPlato(carta, ensalada);
    expect(deEnsalada).toMatchObject({ precio: 1090, aMano: false, como: 'sin_subir' });
    expect(deEnsalada?.teQueda).toBe(loQueTeQueda(1090, carta.comision));
  });

  it('sin horario no se sube; el horario se pone en la caja', async () => {
    expect(elFallo(await api.ejecutar(rosa, 'subir_la_carta_a_uber', {}))).toBe('faltan_datos');
    // El local de prueba no está en Google: el de Google no se puede encender.
    expect(
      elFallo(
        await api.ejecutar(await enLaCaja(), 'guardar_el_horario_de_uber', {
          de_google: true,
          horario: null,
        }),
      ),
    ).toBe('faltan_datos');
    // Y desde Estook no: es de los Ajustes del TPV.
    expect(
      elFallo(
        await api.ejecutar(rosa, 'guardar_el_horario_de_uber', {
          de_google: false,
          horario: HORARIO,
        }),
      ),
    ).not.toBeNull();
    const horario = losDatos<{ deGoogle: boolean; enCorto: string[] }>(
      await api.ejecutar(await enLaCaja(), 'guardar_el_horario_de_uber', {
        de_google: false,
        horario: HORARIO,
      }),
    );
    expect(horario.deGoogle).toBe(false);
    expect(horario.enCorto[0]).toBe('Lunes 13:00–16:00 · 20:00–23:30');
    // Sin la carta subida todavía: se guarda y va con la primera (0199, parte 2).
    expect(horario).toMatchObject({ enUber: 'sin_carta', noHaSubido: null });
    expect(lo.subidas).toEqual([]);
    const integraciones = losDatos<{ horarioEnUber: { enCorto: string[] } | null }>(
      await api.consultar(await enLaCaja(), 'las_integraciones', {}),
    );
    expect(integraciones.horarioEnUber?.enCorto[0]).toBe('Lunes 13:00–16:00 · 20:00–23:30');
  });

  it('subir manda la carta entera, y cada plato queda «Subido»', async () => {
    const antes = await laCarta();
    expect(antes.cambios.some((c) => c.tipo === 'nuevo' && c.platoId === ensalada)).toBe(true);
    const hecho = losDatos<{ platos: number }>(
      await api.ejecutar(rosa, 'subir_la_carta_a_uber', {}),
    );
    expect(hecho.platos).toBeGreaterThanOrEqual(3);
    const subida = lo.subidas.at(-1);
    expect(subida?.tienda).toBe(TIENDA);
    const json = subida?.carta as {
      menus: { service_availability: { day_of_week: string }[] }[];
      items: { id: string; price_info: { price: number } }[];
    };
    // El viernes pasa de medianoche: el sábado empieza a las 00:00.
    expect(json.menus[0]?.service_availability.map((d) => d.day_of_week)).toEqual([
      'monday',
      'tuesday',
      'friday',
      'saturday',
    ]);
    expect(json.items.find((i) => i.id === ensalada)?.price_info.price).toBe(1090);
    expect(json.items.some((i) => i.id === chuleton)).toBe(false);

    const despues = await laCarta();
    expect(despues.subida).not.toBeNull();
    expect(despues.cambios).toEqual([]);
    expect(elPlato(despues, ensalada)?.como).toBe('subido');
  });

  it('un precio cambiado vuelve a «Sin subir», con su cambio', async () => {
    const plato = elPlato(await laCarta(), ensalada);
    losDatos(
      await api.ejecutar(rosa, 'cambiar_plato', {
        plato_id: ensalada,
        version: plato?.version ?? 1,
        precios: { uber_eats: 1150 },
      }),
    );
    const carta = await laCarta();
    expect(elPlato(carta, ensalada)).toMatchObject({
      precio: 1150,
      aMano: true,
      como: 'sin_subir',
    });
    expect(carta.cambios).toEqual([
      { tipo: 'precio', platoId: ensalada, nombre: 'Ensalada de tomate', antes: 1090, ahora: 1150 },
    ]);
  });

  it('lo agotado va solo a Uber, y el recordatorio ya no lo pide', async () => {
    const hecho = losDatos<{ recordatorio: string }>(
      await api.ejecutar(rosa, 'marcar_agotado', { plato_id: croquetas, hasta: 'sin_fecha' }),
    );
    expect(hecho.recordatorio).not.toContain('Uber');
    expect(lo.agotados.at(-1)).toEqual({ tienda: TIENDA, plato: croquetas, hasta: 'sin fecha' });
    expect(elPlato(await laCarta(), croquetas)?.como).toBe('agotado');

    // Marcarlo otra vez igual no se lo vuelve a decir a Uber.
    const cuantos = lo.agotados.length;
    losDatos(
      await api.ejecutar(rosa, 'marcar_agotado', { plato_id: croquetas, hasta: 'sin_fecha' }),
    );
    expect(lo.agotados.length).toBe(cuantos);

    losDatos(await api.ejecutar(rosa, 'quitar_agotado', { plato_id: croquetas }));
    expect(lo.agotados.at(-1)).toEqual({ tienda: TIENDA, plato: croquetas, hasta: null });
  });

  it('si Uber no contesta al agotar, lo vuelve a intentar el reloj', async () => {
    lo.noContesta = true;
    losDatos(
      await api.ejecutar(rosa, 'marcar_agotado', { plato_id: croquetas, hasta: 'sin_fecha' }),
    );
    const cuantos = lo.agotados.length;
    lo.noContesta = false;
    await comoDuena(
      `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
      ['el-secreto-del-reloj'],
    );
    const repaso = await api.despachador.repasarUber(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      'el-secreto-del-reloj',
    );
    expect(repaso).not.toBeNull();
    expect(lo.agotados.length).toBe(cuantos + 1);
    expect(lo.agotados.at(-1)?.plato).toBe(croquetas);
    losDatos(await api.ejecutar(rosa, 'quitar_agotado', { plato_id: croquetas }));
  });

  it('si Uber no contesta al subir, no queda nada a medias', async () => {
    const antes = await laCarta();
    lo.noContesta = true;
    expect(elFallo(await api.ejecutar(rosa, 'subir_la_carta_a_uber', {}))).toBe('uber_no_contesta');
    lo.noContesta = false;
    const despues = await laCarta();
    expect(despues.subida).toEqual(antes.subida);
    expect(despues.cambios).toEqual(antes.cambios);
  });

  it('guardar el horario lo sube solo, y cambia el horario y nada más de la carta', async () => {
    // Hay un precio sin subir (11,50 €) y un plato agotado: los dos se quedan como están.
    losDatos(
      await api.ejecutar(rosa, 'marcar_agotado', { plato_id: croquetas, hasta: 'sin_fecha' }),
    );
    const antes = await laCarta();
    expect(elPlato(antes, ensalada)?.como).toBe('sin_subir');
    type LaDeUber = {
      menus: Record<string, unknown>[];
      items: { id: string; price_info: { price: number }; suspension_info?: unknown }[];
    };
    const enUber = structuredClone(lo.enLaTienda.get(TIENDA)) as LaDeUber;
    const cuantas = lo.subidas.length;

    const nuevo = HORARIO.map((d, i) => (i === 2 ? [{ abre: '12:00', cierra: '16:30' }] : d));
    const caja = await enLaCaja();
    const hecho = losDatos<{ enUber: string; noHaSubido: string | null }>(
      await api.ejecutar(caja, 'guardar_el_horario_de_uber', { de_google: false, horario: nuevo }),
    );
    expect(hecho).toMatchObject({ enUber: 'al_dia', noHaSubido: null });
    expect(lo.subidas.length).toBe(cuantas + 1);
    const subida = lo.subidas.at(-1)?.carta as LaDeUber;
    expect(subida.menus[0]?.['service_availability']).toContainEqual({
      day_of_week: 'wednesday',
      time_periods: [{ start_time: '12:00', end_time: '16:30' }],
    });
    // Quitado el horario, la carta es la que ya había en Uber, letra por letra.
    const sinElHorario = (c: LaDeUber) => ({
      ...c,
      menus: c.menus.map(({ service_availability: _, ...m }) => m),
    });
    expect(sinElHorario(subida)).toEqual(sinElHorario(enUber));
    expect(subida.items.find((i) => i.id === ensalada)?.price_info.price).toBe(1090);
    expect(subida.items.find((i) => i.id === croquetas)?.suspension_info).toBeDefined();

    // En Carta online: lo sin subir sigue sin subir, y la subida es la de siempre.
    const despues = await laCarta();
    expect(despues.cambios).toEqual(antes.cambios);
    expect(despues.subida).toEqual(antes.subida);

    // Guardar lo mismo no se lo vuelve a mandar a Uber.
    losDatos(
      await api.ejecutar(caja, 'guardar_el_horario_de_uber', { de_google: false, horario: nuevo }),
    );
    expect(lo.subidas.length).toBe(cuantas + 1);
    losDatos(await api.ejecutar(rosa, 'quitar_agotado', { plato_id: croquetas }));
  });

  it('si Uber falla, el horario queda guardado y «Reintentar» lo sube', async () => {
    const caja = await enLaCaja();
    const cuantas = lo.subidas.length;
    lo.noContesta = true;
    const hecho = losDatos<{ enUber: string; noHaSubido: string | null; enCorto: string[] }>(
      await api.ejecutar(caja, 'guardar_el_horario_de_uber', {
        de_google: false,
        horario: HORARIO,
      }),
    );
    lo.noContesta = false;
    expect(hecho.enUber).toBe('sin_subir');
    expect(hecho.noHaSubido).toContain('Uber no ha contestado');
    const guardado = losDatos<{ horarioEnUber: { enUber: string; propio: unknown } | null }>(
      await api.consultar(caja, 'las_integraciones', {}),
    );
    expect(guardado.horarioEnUber).toMatchObject({ enUber: 'sin_subir', propio: HORARIO });
    expect((await laCarta()).cambios.some((c) => c.tipo === 'horario')).toBe(true);

    const otraVez = losDatos<{ enUber: string; noHaSubido: string | null }>(
      await api.ejecutar(caja, 'guardar_el_horario_de_uber', { de_google: false, horario: null }),
    );
    expect(otraVez).toMatchObject({ enUber: 'al_dia', noHaSubido: null });
    expect(lo.subidas.length).toBe(cuantas + 1);
    expect((await laCarta()).cambios.some((c) => c.tipo === 'horario')).toBe(false);
  });

  it('si en Uber hay otra carta, no se toca y lo dice', async () => {
    const laNuestra = lo.enLaTienda.get(TIENDA);
    lo.enLaTienda.set(TIENDA, {
      menus: [{ id: 'otro-menu', service_availability: [] }],
      categories: [],
      items: [{ id: 'x' }],
    });
    const cuantas = lo.subidas.length;
    const semana = HORARIO.map((d, i) => (i === 3 ? [{ abre: '13:00', cierra: '16:00' }] : d));
    const hecho = losDatos<{ enUber: string; noHaSubido: string | null }>(
      await api.ejecutar(await enLaCaja(), 'guardar_el_horario_de_uber', {
        de_google: false,
        horario: semana,
      }),
    );
    expect(hecho.enUber).toBe('sin_subir');
    expect(hecho.noHaSubido).toContain('no es la que subió Estook');
    expect(lo.subidas.length).toBe(cuantas);
    lo.enLaTienda.set(TIENDA, laNuestra);
  });

  it('otro local no ve nada de esto, ni toca sus platos', async () => {
    const pablo = await api.entrar(PABLO);
    expect((await laCarta(pablo)).conectada).toBe(false);
    expect(
      elFallo(
        await api.ejecutar(pablo, 'poner_platos_en_uber', { platos: [croquetas], va: false }),
      ),
    ).toBe('no_existe');
    expect(elPlato(await laCarta(), croquetas)?.va).toBe(true);
  });
});
