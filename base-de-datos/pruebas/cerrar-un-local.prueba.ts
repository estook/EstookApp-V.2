import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fechaEnElLocal } from '@estook/dominio';
import { PORQUE_ES_EL_UNICO } from '../../servidor/aplicacion/comandos/cerrar-un-local.ts';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { pagosDeMentira } from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Cerrar un local: la cuenta** (0234, migración 0199). Contra Postgres de verdad y el Stripe de mentira:
 *
 *   · la cuota baja al acabar lo pagado, con la cuenta de verdad: de tres a dos se pierde el 5 %
 *   · dos a la vez, con una bajada, una baja o una Pausa pedidas, subiendo o sumando otro local
 *   · los días gratis, la tarjeta que falla, y los avisos repetidos
 *   · el único que queda no se cierra: es darse de baja
 *   · solo quien lleva la cuenta: lo niegan el servidor y la base
 *
 * Lo del servicio, los cobros sin internet y ver lo suyo, en `cerrar-un-local-en-servicio.prueba.ts`.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const correo = correoEnMemoria();
const ahora = new Date(Date.now());
const pagos = pagosDeMentira('http://localhost/api', () => ahora.getTime());
const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });
const SECRETO = 'el-reloj-de-cerrar';

const comoDuena = async <T>(consulta: string, valores: unknown[] = []): Promise<T[]> =>
  (await base.bd.query<T>(consulta, valores)).rows;

interface Restaurante {
  id: string;
  nombre: string;
  como: string;
  dia: string | null;
  queda: string | null;
}
interface LaMia {
  estado: string;
  plan: string;
  intervalo: string;
  locales: number;
  localesActivos: number;
  cancelaAlAcabar: boolean;
  periodoHasta: string;
  pide: {
    plan: string;
    intervalo: string;
    locales: number;
    el: string;
    soloPorCerrar: boolean;
  } | null;
  restaurantes: Restaurante[] | null;
}
const laMia = async (token: string) =>
  losDatos<LaMia>(await api.consultar(token, 'mi_suscripcion'));
const como = async (token: string) =>
  Object.fromEntries((await laMia(token)).restaurantes?.map((r) => [r.nombre, r.como]) ?? []);
const queLleguen = () => pagos.queLleguenLosAvisos();
const losCobros = async (org: string) =>
  (
    await comoDuena<{ importe: number }>(
      `select importe from plataforma.cobro where organizacion_id = $1 order by cobrado_en, id`,
      [org],
    )
  ).map((c) => c.importe);

let numero = 0;
async function cuenta(
  cuantos: number,
  { intervalo = 'mes', gratis = 0 }: { intervalo?: string; gratis?: number } = {},
) {
  numero += 1;
  const n = String(numero);
  const para = `cierra-${n}@correo-de-prueba.com`;
  losDatos(
    await api.ejecutarDesde(`10.8.0.${n}`, null, 'pedir_codigo_de_registro', {
      nombre: 'Lucía',
      negocio: 'Uno',
      correo: para,
      contrasena: 'Una frase que me sé, 1',
      aceptaCondiciones: true,
    }),
  );
  const ultimo = [...correo.mandados].reverse().find((c) => c.para === para);
  const codigo = ultimo?.asunto.match(/^(\d{6}) es tu código/)?.[1] ?? '';
  const { token } = losDatos<{ token: string }>(
    await api.ejecutar(null, 'confirmar_registro', { correo: para, codigo }),
  );
  const [fila] = await comoDuena<{ org: string }>(
    `select m.organizacion_id::text as org from estook.membresia m
       join estook.persona p on p.id = m.persona_id where p.correo = $1`,
    [para],
  );
  const org = fila?.org ?? '';
  if (gratis > 0) {
    await comoDuena(
      `update estook.suscripcion set dias_de_prueba = $2 where organizacion_id = $1`,
      [org, gratis],
    );
  }
  const { url } = losDatos<{ url: string }>(
    await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo, locales: cuantos }),
  );
  const sesion = new URL(url).searchParams.get('sesion') ?? '';
  await pagos.pagar(sesion);
  losDatos(await api.ejecutar(token, 'volver_del_pago', { sesion }));
  for (const nombre of ['Dos', 'Tres', 'Cuatro', 'Cinco'].slice(0, cuantos - 1)) {
    losDatos(await api.ejecutar(token, 'crear_local', { nombre }));
  }
  await queLleguen();
  const suyos = (await laMia(token)).restaurantes ?? [];
  const id = (nombre: string) => suyos.find((r) => r.nombre === nombre)?.id ?? '';
  return { token, org, id };
}
const cerrar = (token: string, local: string) =>
  api.ejecutar(token, 'cerrar_un_local', { local_id: local });
const noCerrar = (token: string, local: string) =>
  api.ejecutar(token, 'no_cerrar_un_local', { local_id: local });
const abrir = (token: string, local: string) =>
  api.ejecutar(token, 'volver_a_abrir_un_local', { local_id: local });
const latir = () => api.despachador.latir(quien(), SECRETO);

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { correo, pagos, ahora: () => ahora });
  pagos.enganchar((cuerpo, firma) => api.despachador.avisoDeStripe(quien(), cuerpo, firma));
  await comoDuena(
    `update plataforma.reloj set huella = encode(sha256(convert_to($1, 'UTF8')), 'hex')`,
    [SECRETO],
  );
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('cerrar un local: lo que se paga', () => {
  it('de tres a dos: se enseña lo de verdad, no se cobra nada, y ese día se cierra y baja', async () => {
    const { token, org, id } = await cuenta(3);
    const visto = losDatos<{
      noSePuede: string | null;
      dia: string;
      ahora: { locales: number; cuota: number };
      despues: { locales: number; cuota: number };
    }>(await api.consultar(token, 'que_pasa_al_cerrar', { local_id: id('Tres') }));
    // Tres por 69 € con el 5 % menos; con dos ya no hay descuento.
    expect(visto).toMatchObject({
      noSePuede: null,
      ahora: { locales: 3, cuota: 19_665 },
      despues: { locales: 2, cuota: 13_800 },
    });
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto', Tres: 'abierto' });

    expect(losDatos(await cerrar(token, id('Tres')))).toMatchObject({
      dia: visto.dia,
      cerrado: false,
    });
    await queLleguen();
    const pedida = await laMia(token);
    expect(pedida).toMatchObject({
      locales: 3,
      pide: { plan: 'pro', intervalo: 'mes', locales: 2, soloPorCerrar: true },
    });
    expect(pedida.restaurantes?.find((r) => r.nombre === 'Tres')).toMatchObject({
      como: 'se_cierra',
      dia: visto.dia,
      queda: null,
    });
    expect(await losCobros(org)).toEqual([]);

    await pagos.cobrar(org);
    expect(await laMia(token)).toMatchObject({ locales: 2, pide: null });
    await latir();
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto', Tres: 'cerrado' });
    expect(await losCobros(org)).toEqual([16_698]);
    // El reloj, al día siguiente, no vuelve a cobrar el cerrado.
    await comoDuena(`update plataforma.reloj set diario_el = null`).catch(() => undefined);
    await latir();
    await queLleguen();
    expect(await laMia(token)).toMatchObject({ locales: 2, localesActivos: 2, pide: null });
    expect(await losCobros(org)).toEqual([16_698]);
  });

  it('pagando al año, lo mismo: la cuota baja al acabar el año', async () => {
    const { token, id } = await cuenta(2, { intervalo: 'ano' });
    losDatos(await cerrar(token, id('Dos')));
    expect(await laMia(token)).toMatchObject({
      intervalo: 'ano',
      locales: 2,
      pide: { intervalo: 'ano', locales: 1 },
    });
    await queLleguen();
  });

  it('se echa atrás y todo queda como estaba, sin cobrar', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    losDatos(await noCerrar(token, id('Dos')));
    await queLleguen();
    expect(await laMia(token)).toMatchObject({ locales: 2, pide: null });
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto' });
    // Dos veces, tampoco pasa nada.
    losDatos(await noCerrar(token, id('Dos')));
    expect(await losCobros(org)).toEqual([]);
    await pagos.cobrar(org);
    await latir();
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto' });
  });

  it('dos a la vez: se restan los dos, y dejar uno deja el otro', async () => {
    const { token, org, id } = await cuenta(4);
    const dos = await Promise.all([cerrar(token, id('Tres')), cerrar(token, id('Cuatro'))]);
    expect(dos.map((r) => r.estado)).toEqual(['ok', 'ok']);
    expect(await laMia(token)).toMatchObject({ locales: 4, pide: { locales: 2 } });
    losDatos(await noCerrar(token, id('Tres')));
    expect(await laMia(token)).toMatchObject({ locales: 4, pide: { locales: 3 } });
    // Pedirlo dos veces no resta dos.
    expect(elFallo(await cerrar(token, id('Cuatro')))).toBe('ya_hecho');
    await queLleguen();
    await pagos.cobrar(org);
    await latir();
    expect(await como(token)).toMatchObject({ Tres: 'abierto', Cuatro: 'cerrado' });
    expect((await laMia(token)).locales).toBe(3);
  });

  it('el único que queda no se cierra: es darse de baja, y se dice', async () => {
    const { token, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    expect(
      losDatos(await api.consultar(token, 'que_pasa_al_cerrar', { local_id: id('Uno') })),
    ).toMatchObject({ esElUnico: true, noSePuede: PORQUE_ES_EL_UNICO });
    expect(elFallo(await cerrar(token, id('Uno')))).toBe('faltan_datos');
    // Ni por la base, a pelo.
    await expect(
      api.porDentro(token, (c) =>
        Promise.resolve(c.sql`select estook.cambiar_el_cierre(${id('Uno')}::uuid, 'pedir', now())`),
      ),
    ).rejects.toThrow('Es el único local que queda.');
    await queLleguen();
  });

  it('en los días gratis se cierra hoy, y el primer cobro ya va sin él', async () => {
    const { token, org, id } = await cuenta(2, { gratis: 14 });
    expect(
      losDatos(await api.consultar(token, 'que_pasa_al_cerrar', { local_id: id('Dos') })),
    ).toMatchObject({ dia: null, enPrueba: true, despues: { locales: 1, cuota: 6_900 } });
    expect(losDatos(await cerrar(token, id('Dos')))).toEqual({ dia: null, cerrado: true });
    await queLleguen();
    expect(await laMia(token)).toMatchObject({ estado: 'prueba', locales: 1, pide: null });
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'cerrado' });
    // Y volver a abrirlo en los días gratis no cobra.
    losDatos(await abrir(token, id('Dos')));
    await queLleguen();
    expect(await laMia(token)).toMatchObject({ locales: 2 });
    expect(await losCobros(org)).toEqual([]);
  });

  it('volver a abrirlo cobra hoy la diferencia, y si la tarjeta no pasa sigue cerrado', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    await queLleguen();
    await pagos.cobrar(org);
    await latir();
    expect(await como(token)).toMatchObject({ Dos: 'cerrado' });
    const visto = losDatos<{ hoy: number }>(
      await api.consultar(token, 'cuanto_se_cobra', { que: 'un_local_mas' }),
    );
    expect(visto.hoy).toBeGreaterThan(0);
    const antes = await losCobros(org);

    pagos.laTarjetaPasa(org, false);
    expect(elFallo(await abrir(token, id('Dos')))).toBe('pago_no_pasa');
    expect(await como(token)).toMatchObject({ Dos: 'cerrado' });

    pagos.laTarjetaPasa(org, true);
    losDatos(await abrir(token, id('Dos')));
    await queLleguen();
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto' });
    expect(await losCobros(org)).toHaveLength(antes.length + 1);
    expect((await laMia(token)).locales).toBe(2);
  });
});

describe('cerrar un local con otra cosa pedida', () => {
  it('con una bajada pedida van las dos el mismo día, y quitar la bajada no quita el cierre', async () => {
    const { token, id } = await cuenta(3, { intervalo: 'ano' });
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    losDatos(await cerrar(token, id('Tres')));
    expect(await laMia(token)).toMatchObject({
      pide: { intervalo: 'mes', locales: 2, soloPorCerrar: false },
    });
    losDatos(await api.ejecutar(token, 'quitar_el_cambio_pedido', {}));
    expect(await laMia(token)).toMatchObject({
      intervalo: 'ano',
      pide: { intervalo: 'ano', locales: 2, soloPorCerrar: true },
    });
    expect(await como(token)).toMatchObject({ Tres: 'se_cierra' });
    await queLleguen();
  });

  it('pedir la bajada después del cierre cuenta con él', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'gestion', intervalo: 'mes' }));
    expect(await laMia(token)).toMatchObject({ pide: { plan: 'gestion', locales: 1 } });
    await queLleguen();
    await pagos.cobrar(org);
    await latir();
    expect(await laMia(token)).toMatchObject({ plan: 'gestion', locales: 1 });
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'cerrado' });
  });

  it('con la baja pedida no hace falta: se dice, y no se toca nada', async () => {
    const { token, id } = await cuenta(2);
    losDatos(await api.ejecutar(token, 'cancelar_la_suscripcion', {}));
    expect(elFallo(await cerrar(token, id('Dos')))).toBe('faltan_datos');
    expect(await laMia(token)).toMatchObject({ cancelaAlAcabar: true, pide: null });
    await queLleguen();
  });

  it('pedir la baja con un cierre pedido: acaban todos ese día, y el cierre se quita', async () => {
    const { token, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    losDatos(await api.ejecutar(token, 'cancelar_la_suscripcion', {}));
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto' });
    losDatos(await api.ejecutar(token, 'reanudar_la_suscripcion', {}));
    expect(await laMia(token)).toMatchObject({ cancelaAlAcabar: false, locales: 2, pide: null });
    await queLleguen();
  });

  it('con la Pausa pedida: ese día se cierra, y al volver se paga por los que siguen', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pausa', intervalo: 'mes' }));
    losDatos(await cerrar(token, id('Dos')));
    expect(await laMia(token)).toMatchObject({ pide: { plan: 'pausa', locales: 1 } });
    await queLleguen();
    await pagos.cobrar(org);
    await latir();
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'cerrado' });
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    await queLleguen();
    expect(await laMia(token)).toMatchObject({ plan: 'pro', locales: 1 });
  });

  it('subir a pagar al año con un cierre pedido se niega: pagaría un año del que cierra', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    const aAnual = { plan: 'pro', intervalo: 'ano' };
    expect(elFallo(await api.ejecutar(token, 'cambiar_de_plan', aAnual))).toBe('faltan_datos');
    expect(elFallo(await api.consultar(token, 'cuanto_se_cobra', { que: 'plan', ...aAnual }))).toBe(
      'faltan_datos',
    );
    await queLleguen();
    expect(await losCobros(org)).toEqual([]);
    expect(await como(token)).toMatchObject({ Dos: 'se_cierra' });
  });

  it('subir de Gestión a Pro con un cierre pedido: entra hoy, y el cierre sigue', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'gestion', intervalo: 'mes' }));
    await queLleguen();
    await pagos.cobrar(org);
    expect((await laMia(token)).plan).toBe('gestion');
    losDatos(await cerrar(token, id('Dos')));
    losDatos(
      await api.ejecutar(token, 'cambiar_de_plan', {
        plan: 'pro',
        intervalo: 'mes',
        factura: { nif: 'B12345674', nombre: 'Bar Uno SL', direccion: 'Calle Mayor, 1, Madrid' },
      }),
    );
    await queLleguen();
    expect(await laMia(token)).toMatchObject({
      plan: 'pro',
      locales: 2,
      pide: { plan: 'pro', locales: 1, soloPorCerrar: true },
    });
    expect(await como(token)).toMatchObject({ Dos: 'se_cierra' });
  });

  it('sumar un local con un cierre pedido: se cobra hoy, y el otro se cierra igual', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Nuevo' }));
    await queLleguen();
    expect(await losCobros(org)).toHaveLength(1);
    expect(await laMia(token)).toMatchObject({ locales: 3, pide: { locales: 2 } });
    await pagos.cobrar(org);
    await latir();
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'cerrado', Nuevo: 'abierto' });
    expect((await laMia(token)).locales).toBe(2);
  });

  it('con el cobro fallido se puede cerrar, y sigue debiendo', async () => {
    const { token, org, id } = await cuenta(2);
    await pagos.fallarElCobro(org);
    losDatos(await cerrar(token, id('Dos')));
    await queLleguen();
    expect(await como(token)).toMatchObject({ Dos: 'se_cierra' });
    expect(losDatos<{ como: string }>(await api.consultar(token, 'mi_suscripcion')).como).toBe(
      'impago',
    );
  });

  it('los avisos de Stripe, repetidos o tarde, dicen siempre lo mismo', async () => {
    const { token, org, id } = await cuenta(2);
    losDatos(await cerrar(token, id('Dos')));
    await queLleguen();
    const antes = await laMia(token);
    for (let i = 0; i < 3; i += 1) {
      await comoDuena(
        `with _ as (select set_config('estook.sistema', 'si', false))
         select estook.poner_los_cierres_al_dia($1::uuid) from _`,
        [org],
      );
    }
    await comoDuena(`select set_config('estook.sistema', '', false)`);
    expect(await laMia(token)).toEqual(antes);
  });
});

describe('con un local cerrado, los demás siguen igual', () => {
  it('se puede crear otro con el mismo nombre', async () => {
    const { token, id } = await cuenta(2, { gratis: 14 });
    losDatos(await cerrar(token, id('Dos')));
    losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Dos' }));
    const { restaurantes } = await laMia(token);
    expect(
      restaurantes
        ?.filter((r) => r.nombre === 'Dos')
        .map((r) => r.como)
        .sort(),
    ).toEqual(['abierto', 'cerrado']);
    await queLleguen();
  });

  it('por su web no se reserva desde el día que se cierra, y hasta entonces sí', async () => {
    const { token, id } = await cuenta(2);
    const [local] = await comoDuena<{ direccion: string }>(
      `select direccion_de_la_carta as direccion from estook.local where id = $1`,
      [id('Dos')],
    );
    await comoDuena(
      `insert into estook.ajuste_de_reservas (local_id, encendidas, servicios)
       values ($1, true, '[{"nombre":"Cena","desde":"20:00","hasta":"22:30"}]'::jsonb)`,
      [id('Dos')],
    );
    const web = () =>
      api.consultar(null, 'la_web_de_reservas', { direccion: local?.direccion ?? '' });
    expect((await web()).estado).toBe('ok');
    losDatos(await cerrar(token, id('Dos')));
    // El día es el del local: de madrugada, en UTC todavía es el de antes.
    const dia = fechaEnElLocal(
      new Date((await laMia(token)).restaurantes?.find((r) => r.nombre === 'Dos')?.dia ?? ''),
      'Europe/Madrid',
    );
    const { ultimoDia } = losDatos<{ ultimoDia: string }>(await web());
    expect(ultimoDia < dia).toBe(true);
    expect(
      losDatos(
        await api.consultar(null, 'horas_en_la_web', {
          direccion: local?.direccion ?? '',
          dia,
          comensales: '2',
        }),
      ),
    ).toMatchObject({ cerrado: true });
    await queLleguen();
  });
});

describe('solo lo cierra quien lleva la cuenta', () => {
  it('lo niega el servidor a quien no la lleva', async () => {
    const sara = await api.entrar('sara@ejemplo.estook.com');
    const local = await base.localPorCodigo('bar-centro');
    for (const que of ['cerrar_un_local', 'no_cerrar_un_local', 'volver_a_abrir_un_local']) {
      expect(elFallo(await api.ejecutar(sara, que, { local_id: local }))).toBe('sin_permiso');
    }
    expect(elFallo(await api.consultar(sara, 'que_pasa_al_cerrar', { local_id: local }))).toBe(
      'sin_permiso',
    );
  });

  it('y a otra empresa: ni lo ve', async () => {
    const mia = await cuenta(2);
    const otra = await cuenta(2);
    expect(elFallo(await cerrar(otra.token, mia.id('Dos')))).toBe('no_existe');
    expect(await como(mia.token)).toEqual({ Uno: 'abierto', Dos: 'abierto' });
    // Ni llamando a la función de la base desde su sesión.
    await expect(
      api.porDentro(otra.token, (c) =>
        Promise.resolve(
          c.sql`select estook.cambiar_el_cierre(${mia.id('Dos')}::uuid, 'pedir', now())`,
        ),
      ),
    ).rejects.toThrow();
  });

  it('y lo niega la base, aunque la API escriba en la tabla a pelo', async () => {
    const { token, id } = await cuenta(2);
    const aPelo = (
      hacer: (c: Parameters<Parameters<typeof api.porDentro>[1]>[0]) => Promise<unknown>,
    ) => expect(api.porDentro(token, hacer)).rejects.toThrow();
    await aPelo((c) =>
      Promise.resolve(c.sql`update estook.local set activo = false where id = ${id('Dos')}::uuid`),
    );
    await aPelo((c) =>
      Promise.resolve(
        c.sql`update estook.local set cierra_el = now() where id = ${id('Dos')}::uuid`,
      ),
    );
    // Y cerrarlo de golpe, sin esperar al día, solo lo hace el sistema.
    await aPelo((c) =>
      Promise.resolve(c.sql`select estook.cambiar_el_cierre(${id('Dos')}::uuid, 'cerrar')`),
    );
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto' });
  });
});

describe('la API, antes que la migración', () => {
  it('la suscripción se ve y se cambia como siempre, y no se ofrece cerrar', async () => {
    const { token, id } = await cuenta(2);
    const sql = (cual: string) =>
      readFileSync(new URL(`../migraciones/0199_cerrar_un_local${cual}`, import.meta.url), 'utf8');
    await base.bd.exec(sql('.revertir.sql'));
    try {
      expect(await laMia(token)).toMatchObject({ locales: 2, restaurantes: null });
      expect(elFallo(await cerrar(token, id('Dos')))).toBe('no_existe');
      losDatos(await api.ejecutar(token, 'crear_local', { nombre: 'Tres' }));
      losDatos(await api.consultar(token, 'quien_soy'));
      losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'gestion', intervalo: 'mes' }));
      losDatos(await api.ejecutar(token, 'quitar_el_cambio_pedido', {}));
      await latir();
      await queLleguen();
    } finally {
      await base.bd.exec(sql('.sql'));
    }
    expect(await como(token)).toEqual({ Uno: 'abierto', Dos: 'abierto', Tres: 'abierto' });
  });
});
