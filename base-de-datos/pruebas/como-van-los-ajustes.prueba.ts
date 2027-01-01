import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { glovoDeMentira } from '../../servidor/infraestructura/glovo-de-mentira.ts';
import { firmarComoUber, laFirmaEsDeUber, type Uber } from '../../servidor/infraestructura/uber.ts';
import type { ComoVanLosAjustes } from '../../servidor/aplicacion/consultas/como-van-los-ajustes.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **Cómo van los Ajustes** (0272, migración 0217), contra la base:
 *
 *   · lo que hay puesto de verdad, y cada trozo solo a quien lo lleva;
 *   · «Ahora no»: lo opcional se aparta y se queda apuntado en el local; lo obligatorio no se puede;
 *   · Uber Eats, desconectado sin pedirlo: se apunta, se avisa una vez, y se olvida al decir que ya no;
 *   · Glovo se conecta y se suelta también desde Estook, con el mismo código;
 *   · **sin la 0217** (la API se despliega antes, lección 225) se lee igual y nada falla.
 */
const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const ELENA = 'elena@ejemplo.estook.com'; // dirección de Grupo Costa
const SARA = 'sara@ejemplo.estook.com'; // camarera de Bar Centro
const SECRETO_DE_UBER = 'el-secreto-de-uber-de-los-ajustes';

const { glovo } = glovoDeMentira();
/** Uber, con lo justo: firma sus avisos y deja soltar la tienda. */
const sueltas: string[] = [];
const uber = {
  entorno: 'pruebas',
  laFirmaEsSuya: (cuerpo: string, cabecera: string | null) =>
    laFirmaEsDeUber(cuerpo, cabecera, SECRETO_DE_UBER),
  desactivar: (tienda: string) => {
    sueltas.push(tienda);
    return Promise.resolve();
  },
} as unknown as Uber;

function preparar() {
  const lo = {} as { base: BaseDePrueba; api: ApiDePrueba; barCentro: string; rosa: string };
  const levantar = async () => {
    lo.base = await levantarBase();
    lo.api = montarLaApi(lo.base.bd, { uber, glovo });
    lo.barCentro = await lo.base.localPorCodigo('bar-centro');
    lo.rosa = await lo.api.entrar(ROSA);
  };
  return { lo, levantar };
}

const van = async (api: ApiDePrueba, token: string) =>
  losDatos<ComoVanLosAjustes>(await api.consultar(token, 'como_van_los_ajustes', {}));

async function conectarUber(base: BaseDePrueba, local: string) {
  await base.bd.query(
    `insert into estook.tienda_de_uber (local_id, tienda_id, entorno, nombre, conectada_en)
     values ($1, 'tienda-del-bar', 'pruebas', 'Bar Centro Delivery', now())`,
    [local],
  );
}

/** Uber avisa de que la tienda ya no es de Estook, como cuando se la queda otro programa. */
async function uberLaSuelta(api: ApiDePrueba) {
  const q = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
  const cuerpo = JSON.stringify({
    event_id: crypto.randomUUID(),
    event_type: 'store.deprovisioned',
    event_time: Math.floor(Date.now() / 1000),
    meta: { resource_id: 'tienda-del-bar', user_id: 'tienda-del-bar', status: 'pos' },
    resource_href: 'https://test-api.uber.com/v1/delivery/store/tienda-del-bar',
  });
  const recibido = await api.despachador.avisoDeUber(
    q,
    cuerpo,
    await firmarComoUber(cuerpo, SECRETO_DE_UBER),
  );
  expect(recibido.porAtender).not.toBeNull();
  if (recibido.porAtender !== null) {
    await api.despachador.atenderElAvisoDeUber(q, recibido.porAtender);
  }
}

describe('cómo van los Ajustes', () => {
  const { lo, levantar } = preparar();
  beforeAll(levantar, 180_000);
  afterAll(async () => {
    await lo.base.cerrar();
  });
  const lasFilas = async <T>(texto: string, valores: unknown[] = []) =>
    (await lo.base.bd.query<T>(texto, valores)).rows;

  it('dice lo que hay puesto, y lo cambia al ponerlo', async () => {
    const antes = await van(lo.api, lo.rosa);
    expect(antes.ejemplo).toBe(true);
    expect(antes.conPin).toBe(true);
    expect(antes.local?.conLogo).toBe(false);
    await lasFilas(
      `update estook.local set telefono = '942000000', direccion = 'Calle del Puerto 12',
              google_id = 'ficha', google_valoracion = 4.6, google_resenas = 812,
              logo_clave = 'un-logo', logo_puesto_en = now(),
              es_ejemplo = false where id = $1`,
      [lo.barCentro],
    );
    const ahora = await van(lo.api, lo.rosa);
    expect(ahora.ejemplo).toBe(false);
    expect(ahora.local).toMatchObject({
      telefono: '942000000',
      direccion: 'Calle del Puerto 12',
      google: { nota: 4.6, resenas: 812 },
      conLogo: true,
    });
  });

  it('cada trozo, a quien lo lleva: la gerente no ve el pago, y la camarera no la pide', async () => {
    const gerente = await van(lo.api, lo.rosa);
    expect(gerente.cobro).toBeNull();
    expect(gerente.canales).not.toBeNull();
    // De fábrica, la facturación es de la dirección. A la gerente de Bar Centro se la dieron: sin eso, nada.
    expect(gerente.facturacion?.como).toMatchObject({ estado: 'en_marcha', paso: 1 });
    await lasFilas(
      `delete from estook.recorte_de_permiso where permiso = 'accion.alta_de_facturacion'
         and local_id = $1`,
      [lo.barCentro],
    );
    expect((await van(lo.api, lo.rosa)).facturacion).toBeNull();
    // La dirección de una cadena entra sin local y elige uno, como en la app.
    const elena = await lo.api.entrar(ELENA);
    const suLocal = await lo.base.localPorCodigo('bar-puerto');
    losDatos(await lo.api.ejecutar(elena, 'cambiar_de_contexto', { local_id: suLocal }));
    const direccion = await van(lo.api, elena);
    expect(direccion.facturacion).not.toBeNull();
    const sara = await lo.api.entrar(SARA);
    expect(elFallo(await lo.api.consultar(sara, 'como_van_los_ajustes', {}))).toBe('sin_permiso');
  });

  it('«Ahora no» aparta lo opcional, y lo obligatorio no se puede apartar', async () => {
    const deja = (ajuste: string) =>
      lo.api.ejecutar(lo.rosa, 'dejar_un_ajuste_para_otro_dia', { ajuste });
    losDatos(await deja('tu-marca'));
    losDatos(await deja('tu-marca'));
    losDatos(await deja('carta-online'));
    expect([...(await van(lo.api, lo.rosa)).paraOtroDia].sort()).toEqual([
      'carta-online',
      'tu-marca',
    ]);
    expect(elFallo(await deja('facturacion'))).toBe('faltan_datos');
    const sara = await lo.api.entrar(SARA);
    expect(
      elFallo(await lo.api.ejecutar(sara, 'dejar_un_ajuste_para_otro_dia', { ajuste: 'google' })),
    ).toBe('sin_permiso');
  });

  it('Uber Eats, desconectado sin pedirlo: se dice desde cuándo y se avisa una vez', async () => {
    await conectarUber(lo.base, lo.barCentro);
    expect((await van(lo.api, lo.rosa)).canales?.uber).toEqual({
      abierto: true,
      tienda: 'Bar Centro Delivery',
      soltadaEn: null,
    });
    await uberLaSuelta(lo.api);
    const uberAhora = (await van(lo.api, lo.rosa)).canales?.uber;
    expect(uberAhora?.tienda).toBeNull();
    expect(uberAhora?.soltadaEn).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const avisos = await lasFilas<{ titulo: string; ir: string }>(
      `select a.titulo, a.ir from estook.aviso a join estook.persona p on p.id = a.persona_id
        where a.tipo = 'uber.desconectado' and p.correo = $1`,
      [ROSA],
    );
    expect(avisos).toEqual([
      { titulo: 'Uber Eats se ha desconectado', ir: '/ajustes/canales#uber-eats' },
    ]);
  });

  it('al decir que ya no se usa, deja de salir; y soltarla uno mismo no avisa', async () => {
    losDatos(await lo.api.ejecutar(lo.rosa, 'desconectar_uber', {}));
    expect((await van(lo.api, lo.rosa)).canales?.uber.soltadaEn).toBeNull();

    await conectarUber(lo.base, lo.barCentro);
    losDatos(await lo.api.ejecutar(lo.rosa, 'desconectar_uber', {}));
    expect(sueltas).toEqual(['tienda-del-bar']);
    // Uber también avisa de lo que suelta el local: eso no es una avería.
    await uberLaSuelta(lo.api);
    expect((await van(lo.api, lo.rosa)).canales?.uber.soltadaEn).toBeNull();
    const avisos = await lasFilas(
      `select distinct clave from estook.aviso where tipo = 'uber.desconectado'`,
    );
    expect(avisos).toHaveLength(1);
  });

  it('Glovo se conecta y se suelta desde Estook, con el código de siempre', async () => {
    const conectar = async () =>
      losDatos<{ codigo: string }>(await lo.api.ejecutar(lo.rosa, 'conectar_glovo', {})).codigo;
    const codigo = await conectar();
    expect(codigo).toMatch(/^EST-/);
    expect(await conectar()).toBe(codigo);
    expect((await van(lo.api, lo.rosa)).canales?.glovo).toEqual({
      abierto: true,
      conectada: true,
      activa: false,
    });
    losDatos(await lo.api.ejecutar(lo.rosa, 'guardar_lo_de_glovo', { aceptar_solos: true }));
    losDatos(await lo.api.ejecutar(lo.rosa, 'desconectar_glovo', {}));
    expect((await van(lo.api, lo.rosa)).canales?.glovo.conectada).toBe(false);
    const sara = await lo.api.entrar(SARA);
    expect(elFallo(await lo.api.ejecutar(sara, 'conectar_glovo', {}))).toBe('sin_permiso');
  });

  it('sin Pro no se pide nada de Estook TPV, ni la noche en que la caja sigue hasta el cierre', async () => {
    const ponerElPlan = async (plan: string) => {
      const suya = `(select organizacion_id from estook.local where id = $1)`;
      await lasFilas(`update estook.organizacion set es_ejemplo = false where id = ${suya}`, [
        lo.barCentro,
      ]);
      await lasFilas(
        `update estook.suscripcion set plan = $2, estado = 'activa', de_la_casa = false
          where organizacion_id = ${suya}`,
        [lo.barCentro, plan],
      );
    };
    await ponerElPlan('pro');
    const conPro = await van(lo.api, lo.rosa);
    expect(conPro.aparatos).not.toBeNull();
    expect(conPro.canales).not.toBeNull();

    await ponerElPlan('esencial');
    const [fila] = await lasFilas<{ sigue: boolean }>(
      `select coalesce(s.tpv_hasta > now(), false) as sigue from estook.suscripcion s
         join estook.local l on l.organizacion_id = s.organizacion_id where l.id = $1`,
      [lo.barCentro],
    );
    // La caja sigue hasta acabar el servicio (0232), y aun así no hay nada suyo que poner en marcha.
    expect(fila?.sigue).toBe(true);
    const sinPro = await van(lo.api, lo.rosa);
    expect(sinPro.aparatos).toBeNull();
    expect(sinPro.pedidosOnline).toBeNull();
    expect(sinPro.canales).toBeNull();
    expect(sinPro.facturacion).toBeNull();
  });
});

describe('con la API desplegada antes de la 0217', () => {
  const { lo, levantar } = preparar();
  beforeAll(async () => {
    await levantar();
    await lo.base.bd.exec(
      await readFile(
        new URL('../migraciones/0217_los_ajustes_nuevos.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
  }, 180_000);
  afterAll(async () => {
    await lo.base.cerrar();
  });

  it('se lee igual, sin nada apartado, y Uber se suelta como antes', async () => {
    expect((await van(lo.api, lo.rosa)).paraOtroDia).toEqual([]);
    await conectarUber(lo.base, lo.barCentro);
    await uberLaSuelta(lo.api);
    expect((await van(lo.api, lo.rosa)).canales?.uber).toEqual({
      abierto: true,
      tienda: null,
      soltadaEn: null,
    });
    await conectarUber(lo.base, lo.barCentro);
    losDatos(await lo.api.ejecutar(lo.rosa, 'desconectar_uber', {}));
  });
});
