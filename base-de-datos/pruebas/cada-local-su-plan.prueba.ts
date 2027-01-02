import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { planPorCodigo, type CodigoDePlan } from '@estook/dominio';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { pagosDeMentira } from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Cada local con su plan** (0286, migración 0224). Contra Postgres de verdad y el Stripe de mentira:
 *
 *   · se pagan dos con planes distintos, se elige por cuál se empieza y el otro espera, ya pagado
 *   · subir uno entra hoy; bajar o pausar otro espera, y lo de uno no toca lo del otro
 *   · añadir, cerrar, volver a abrir, «Solo tengo estos», pagar al año y volver de la Pausa
 *   · **cada uno ve solo lo suyo**: el de Gestión no abre Estook TPV aunque el otro sí
 *   · la factura cuadra con lo que se enseñó, y el reparto por plan con lo cobrado
 *   · solo lo cambia quien lleva la cuenta: lo niegan el servidor y la base
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const correo = correoEnMemoria();
const ahora = new Date(Date.now());
const pagos = pagosDeMentira('http://localhost/api', () => ahora.getTime());
const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });
const SECRETO = 'el-reloj-de-los-planes';

const comoDuena = async <T>(consulta: string, valores: unknown[] = []): Promise<T[]> =>
  (await base.bd.query<T>(consulta, valores)).rows;

interface Uno {
  localId: string | null;
  nombre: string | null;
  plan: string;
  pasaA: string | null;
  seAcaba: boolean;
  cuota: number | null;
  enMarcha: boolean;
  noPuedePausar: string | null;
  pausa: { vuelveSola: string; vuelveA: string } | null;
}
interface LaMia {
  estado: string;
  plan: string;
  intervalo: string;
  locales: number;
  cuota: number;
  porPlan: Record<string, number> | null;
  cadaLocal: Uno[] | null;
  pide: {
    plan: string;
    porPlan: Record<string, number> | null;
    cuota: number;
    soloPorCerrar: boolean;
  } | null;
}
interface Costaria {
  cuando: string;
  hoy: number;
  siguiente: { importe: number } | null;
  quita: string | null;
  momento: number;
}
const laMia = async (token: string) =>
  losDatos<LaMia>(await api.consultar(token, 'mi_suscripcion'));
/** «Uno pro», «Dos gestion>pausa», «· pro» el que está pagado y sin empezar. */
const cadaUno = async (token: string) =>
  ((await laMia(token)).cadaLocal ?? []).map(
    (u) =>
      `${u.nombre ?? '·'} ${u.plan}${u.seAcaba ? '>fin' : u.pasaA === null ? '' : `>${u.pasaA}`}`,
  );
const costaria = async (token: string, entrada: Record<string, unknown>) =>
  losDatos<Costaria | null>(await api.consultar(token, 'cuanto_se_cobra', entrada));
const queLleguen = () => pagos.queLleguenLosAvisos();
const losCobros = async (org: string) =>
  comoDuena<{ importe: number; sin_iva: number; partes: unknown }>(
    `select importe, sin_iva, partes from plataforma.cobro where organizacion_id = $1
      order by cobrado_en, id`,
    [org],
  );
const latir = () => api.despachador.latir(quien(), SECRETO);
/** Lo que cuesta un local al mes, sin IVA. */
const precio = (plan: CodigoDePlan) => planPorCodigo(plan)?.alMesPorLocal ?? 0;
const PRO = precio('pro');
const GESTION = precio('gestion');
/** La cuota con el 21 % de IVA. */
const conIva = (importe: number) => Math.trunc(importe * 1.21 + 0.5);

let numero = 0;
async function cuenta(
  planes: readonly CodigoDePlan[],
  { intervalo = 'mes', gratis = 0 }: { intervalo?: string; gratis?: number } = {},
) {
  numero += 1;
  const n = String(numero);
  const para = `cada-uno-${n}@correo-de-prueba.com`;
  losDatos(
    await api.ejecutarDesde(`10.9.0.${n}`, null, 'pedir_codigo_de_registro', {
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
    await api.ejecutar(token, 'empezar_a_pagar', {
      plan: planes[0],
      intervalo,
      locales: planes.length,
      planes,
    }),
  );
  const sesion = new URL(url).searchParams.get('sesion') ?? '';
  const cobrado = pagos.elPago(sesion);
  await pagos.pagar(sesion);
  losDatos(await api.ejecutar(token, 'volver_del_pago', { sesion }));
  await queLleguen();
  const [uno] = await comoDuena<{ id: string }>(
    `select id::text as id from estook.local where organizacion_id = $1`,
    [org],
  );
  return { token, org, para, uno: uno?.id ?? '', cobrado };
}
const preparar = async (token: string, nombre: string, plan?: CodigoDePlan) =>
  losDatos<{ localId: string }>(
    await api.ejecutar(token, 'crear_local', { nombre, ...(plan === undefined ? {} : { plan }) }),
  ).localId;
const cambiar = (token: string, local: string | null, plan: CodigoDePlan, mas = {}) =>
  api.ejecutar(token, 'cambiar_el_plan_de_un_local', { local_id: local, plan, ...mas });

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

describe('dos locales, cada uno con su plan', () => {
  it('se pagan juntos en una factura, se elige por cuál se empieza y el otro espera pagado', async () => {
    const { token, org, cobrado } = await cuenta(['pro', 'gestion']);
    expect(cobrado?.lineas.map((l) => l.cantidad)).toEqual([1, 1]);
    const suya = await laMia(token);
    expect(suya).toMatchObject({
      estado: 'activa',
      plan: 'pro',
      locales: 2,
      porPlan: { pro: 1, gestion: 1 },
      cuota: PRO + GESTION,
    });
    expect(await cadaUno(token)).toEqual(['Uno pro', '· gestion']);

    // Empieza por el de Gestión: el de Pro espera, y se paga lo mismo.
    losDatos(await api.ejecutar(token, 'empezar_por_este_plan', { plan: 'gestion' }));
    expect(await cadaUno(token)).toEqual(['Uno gestion', '· pro']);
    losDatos(await api.ejecutar(token, 'empezar_por_este_plan', { plan: 'pro' }));
    expect(elFallo(await api.ejecutar(token, 'empezar_por_este_plan', { plan: 'esencial' }))).toBe(
      'no_existe',
    );

    // Y prepararlo coge el que está pagado: ni se cobra nada ni sube la cuota.
    await preparar(token, 'Dos');
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
    expect((await laMia(token)).cuota).toBe(PRO + GESTION);

    await pagos.cobrar(org);
    await queLleguen();
    const [cobro] = (await losCobros(org)).slice(-1);
    expect(cobro).toMatchObject({
      importe: conIva(PRO + GESTION),
      sin_iva: PRO + GESTION,
      partes: [
        { plan: 'pro', locales: 1, sin_iva: PRO },
        { plan: 'gestion', locales: 1, sin_iva: GESTION },
      ],
    });
  });

  it('cada uno ve solo lo suyo: el de Gestión no abre Estook TPV, y el de Pro sí', async () => {
    const { token, uno } = await cuenta(['pro', 'gestion']);
    const dos = await preparar(token, 'Dos');
    const enEl = async (local: string) => {
      losDatos(await api.ejecutar(token, 'cambiar_de_contexto', { local_id: local }));
      const yo = losDatos<{ cuenta: { enGestion: boolean; conEstookTpv: boolean } | null }>(
        await api.consultar(token, 'quien_soy'),
      );
      return { enGestion: yo.cuenta?.enGestion, conEstookTpv: yo.cuenta?.conEstookTpv };
    };
    const caja = (local: string) =>
      api.ejecutar(token, 'vincular_el_primer_aparato', {
        local_id: local,
        funcion: 'caja',
        nombre: 'Caja',
      });
    expect(await enEl(dos)).toEqual({ enGestion: true, conEstookTpv: false });
    expect(elFallo(await caja(dos))).toBe('estook_tpv_es_de_pro');
    expect(elFallo(await api.consultar(token, 'la_cocina'))).toBe('estook_tpv_es_de_pro');
    expect(await enEl(uno)).toEqual({ enGestion: false, conEstookTpv: true });
    losDatos(await caja(uno));
  });

  it('con todos en el mismo, la cuenta es la de siempre', async () => {
    const { token } = await cuenta(['pro', 'pro']);
    expect(await laMia(token)).toMatchObject({ plan: 'pro', locales: 2, porPlan: null });
    expect(await cadaUno(token)).toEqual(['Uno pro', '· pro']);
    await preparar(token, 'Dos');
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos pro']);
  });
});

describe('cambiar el plan de uno', () => {
  it('subir entra hoy y cobra lo que se enseñó; bajar el otro espera, y no se estorban', async () => {
    const { token, org, uno } = await cuenta(['pro', 'gestion']);
    const dos = await preparar(token, 'Dos');

    // Bajar el de Pro: hoy nada, y ese día los dos en Gestión.
    const baja = await costaria(token, { que: 'plan_de_un_local', local_id: uno, plan: 'gestion' });
    expect(baja).toMatchObject({ cuando: 'al_acabar', hoy: 0, quita: null });
    expect(baja?.siguiente?.importe).toBe(conIva(2 * GESTION));
    expect(losDatos(await cambiar(token, uno, 'gestion'))).toMatchObject({ cuando: 'al_acabar' });
    expect(await cadaUno(token)).toEqual(['Uno pro>gestion', 'Dos gestion']);

    // Subir el otro: entra hoy, y la bajada del primero sigue pedida.
    const sube = await costaria(token, { que: 'plan_de_un_local', local_id: dos, plan: 'pro' });
    expect(sube).toMatchObject({ cuando: 'hoy', quita: null });
    expect(sube?.siguiente?.importe).toBe(conIva(PRO + GESTION));
    losDatos(await cambiar(token, dos, 'pro', { momento: sube?.momento }));
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro>gestion', 'Dos pro']);
    expect((await losCobros(org)).at(-1)?.importe).toBe(sube?.hoy);

    // Y el día que toca, cada uno pasa al suyo.
    await pagos.cobrar(org);
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno gestion', 'Dos pro']);
    expect(await laMia(token)).toMatchObject({ porPlan: { pro: 1, gestion: 1 }, pide: null });
  });

  it('elegir el que tiene quita lo pedido, y quitarlo todo también', async () => {
    const { token, uno } = await cuenta(['pro', 'gestion']);
    const dos = await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'gestion'));
    expect(losDatos(await cambiar(token, uno, 'pro'))).toMatchObject({ cuando: 'igual' });
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
    expect((await laMia(token)).pide).toBeNull();

    losDatos(await cambiar(token, uno, 'gestion'));
    losDatos(await api.ejecutar(token, 'quitar_el_cambio_pedido', {}));
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
    expect(dos).not.toBe('');
  });

  it('si la tarjeta no pasa no cambia nada, tampoco lo que había pedido otro', async () => {
    const { token, org, uno } = await cuenta(['pro', 'gestion']);
    const dos = await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'gestion'));
    pagos.laTarjetaPasa(org, false);
    expect(elFallo(await cambiar(token, dos, 'pro'))).toBe('pago_no_pasa');
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro>gestion', 'Dos gestion']);
    pagos.laTarjetaPasa(org, true);
  });

  it('al que está pagado y sin empezar también se le cambia', async () => {
    const { token } = await cuenta(['pro', 'gestion']);
    losDatos(await cambiar(token, null, 'pro', { sin_empezar: 'gestion' }));
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro', '· pro']);
    expect(await laMia(token)).toMatchObject({ porPlan: null, cuota: 2 * PRO });
  });

  it('de una cuenta con todos en Pro se baja uno solo, y el otro sigue', async () => {
    const { token, org, uno } = await cuenta(['pro', 'pro']);
    await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'gestion'));
    expect(await cadaUno(token)).toEqual(['Uno pro>gestion', 'Dos pro']);
    expect(await laMia(token)).toMatchObject({
      porPlan: null,
      pide: { porPlan: { pro: 1, gestion: 1 }, cuota: PRO + GESTION },
    });
    await pagos.cobrar(org);
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno gestion', 'Dos pro']);
  });

  it('en los días gratis todo entra hoy y no se cobra nada', async () => {
    const { token, org, uno } = await cuenta(['pro', 'gestion'], { gratis: 14 });
    losDatos(await cambiar(token, uno, 'gestion'));
    await queLleguen();
    expect(await laMia(token)).toMatchObject({ plan: 'gestion', porPlan: null, pide: null });
    expect(await losCobros(org)).toEqual([]);
  });
});

describe('la Pausa de uno solo', () => {
  it('empieza al acabar lo pagado, el otro sigue, y se vuelve pagando lo que queda', async () => {
    const { token, org, uno } = await cuenta(['pro', 'gestion']);
    await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'pausa'));
    expect(await cadaUno(token)).toEqual(['Uno pro>pausa', 'Dos gestion']);
    await pagos.cobrar(org);
    await queLleguen();
    const enPausa = await laMia(token);
    expect(enPausa).toMatchObject({
      porPlan: { pausa: 1, gestion: 1 },
      cuota: precio('pausa') + GESTION,
    });
    expect(enPausa.cadaLocal?.[0]).toMatchObject({ plan: 'pausa', pausa: { vuelveA: 'pro' } });

    losDatos(await cambiar(token, uno, 'pro'));
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
    // Y no se puede otra vez en doce meses.
    expect((await laMia(token)).cadaLocal?.[0]?.noPuedePausar).toMatch(/una vez al año/);
  });

  it('pagando al año no se pausa uno suelto, y se dice qué hacer', async () => {
    const { token, uno } = await cuenta(['pro', 'gestion'], { intervalo: 'ano' });
    await preparar(token, 'Dos');
    expect(elFallo(await cambiar(token, uno, 'pausa'))).toBe('faltan_datos');
  });

  it('con los dos en Pausa por separado, cada uno vuelve al que tenía', async () => {
    const { token, org, uno } = await cuenta(
      ['pro', 'pay', 'gestion'].slice(0, 1) as CodigoDePlan[],
    );
    losDatos(await api.ejecutar(token, 'anadir_un_local', { plan: 'pro' }));
    const dos = await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'pausa'));
    losDatos(await cambiar(token, dos, 'pausa'));
    await pagos.cobrar(org);
    await queLleguen();
    expect(await laMia(token)).toMatchObject({
      plan: 'pausa',
      porPlan: null,
      cuota: 2 * precio('pausa'),
    });
    losDatos(await cambiar(token, dos, 'pro'));
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pausa', 'Dos pro']);
  });
});

describe('uno más, uno menos', () => {
  it('añadir se paga hoy con su plan y queda sin empezar; lo pedido para otro sigue', async () => {
    const { token, org, uno } = await cuenta(['pro', 'gestion']);
    await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'gestion'));
    const visto = await costaria(token, { que: 'un_local_mas', plan: 'gestion' });
    expect(visto).toMatchObject({ cuando: 'hoy', quita: null });
    losDatos(
      await api.ejecutar(token, 'anadir_un_local', { plan: 'gestion', momento: visto?.momento }),
    );
    await queLleguen();
    expect((await losCobros(org)).at(-1)?.importe).toBe(visto?.hoy);
    expect(await cadaUno(token)).toEqual(['Uno pro>gestion', 'Dos gestion', '· gestion']);
  });

  it('en una cuenta de un solo plan se añade otro distinto', async () => {
    const { token } = await cuenta(['pro']);
    losDatos(await api.ejecutar(token, 'anadir_un_local', { plan: 'gestion' }));
    expect(await laMia(token)).toMatchObject({
      porPlan: { pro: 1, gestion: 1 },
      cuota: PRO + GESTION,
    });
    await preparar(token, 'Dos');
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
  });

  it('«Solo tengo estos» deja de pagar el que no ha empezado, al acabar lo pagado', async () => {
    const { token, org } = await cuenta(['pro', 'gestion']);
    expect(await costaria(token, { que: 'solo_estos' })).toMatchObject({ cuando: 'al_acabar' });
    losDatos(await api.ejecutar(token, 'ajustar_mi_cuota_a_mis_locales', {}));
    expect(await cadaUno(token)).toEqual(['Uno pro', '· gestion>fin']);
    // Si al final lo prepara, se queda.
    await preparar(token, 'Dos');
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);
    await pagos.cobrar(org);
    expect((await laMia(token)).cuota).toBe(PRO + GESTION);
  });

  it('cerrar uno quita el suyo ese día; echarse atrás lo deja; y volver a abrirlo, en su plan', async () => {
    const { token, org } = await cuenta(['pro', 'gestion']);
    const dos = await preparar(token, 'Dos');
    const visto = losDatos<{ ahora: { cuota: number }; despues: { cuota: number; plan: string } }>(
      await api.consultar(token, 'que_pasa_al_cerrar', { local_id: dos }),
    );
    expect(visto).toMatchObject({
      ahora: { cuota: PRO + GESTION },
      despues: { cuota: PRO, plan: 'pro' },
    });
    losDatos(await api.ejecutar(token, 'cerrar_un_local', { local_id: dos }));
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion>fin']);
    expect((await laMia(token)).pide).toMatchObject({ soloPorCerrar: true, cuota: PRO });
    // Uno que se cierra no cambia de plan, y pagar al año cobraría también su año.
    expect(elFallo(await cambiar(token, dos, 'pro'))).toBe('ya_hecho');
    losDatos(await api.ejecutar(token, 'no_cerrar_un_local', { local_id: dos }));
    expect(await cadaUno(token)).toEqual(['Uno pro', 'Dos gestion']);

    losDatos(await api.ejecutar(token, 'cerrar_un_local', { local_id: dos }));
    await pagos.cobrar(org);
    await latir();
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro']);
    expect(await laMia(token)).toMatchObject({ porPlan: null, cuota: PRO });
    losDatos(await api.ejecutar(token, 'volver_a_abrir_un_local', { local_id: dos }));
    await queLleguen();
    expect((await laMia(token)).locales).toBe(2);
  });

  it('pagar al año vale para los dos, cada uno en el suyo; y volver al mes espera', async () => {
    const { token, org } = await cuenta(['pro', 'gestion']);
    await preparar(token, 'Dos');
    const visto = await costaria(token, { que: 'plan', plan: 'pro', intervalo: 'ano' });
    expect(visto).toMatchObject({ cuando: 'hoy' });
    losDatos(
      await api.ejecutar(token, 'cambiar_de_plan', {
        plan: 'pro',
        intervalo: 'ano',
        momento: visto?.momento,
      }),
    );
    await queLleguen();
    expect((await losCobros(org)).at(-1)?.importe).toBe(visto?.hoy);
    expect(await laMia(token)).toMatchObject({ intervalo: 'ano', porPlan: { pro: 1, gestion: 1 } });
    losDatos(await api.ejecutar(token, 'cambiar_de_plan', { plan: 'pro', intervalo: 'mes' }));
    expect(await laMia(token)).toMatchObject({
      intervalo: 'ano',
      pide: { porPlan: { pro: 1, gestion: 1 }, cuota: PRO + GESTION },
    });
  });
});

describe('quién y qué', () => {
  it('lo niega la base, aunque la API escriba en la tabla a pelo', async () => {
    const { token, uno, org } = await cuenta(['pro', 'gestion']);
    expect(token).not.toBe('');
    await expect(
      base.bd.transaction(async (tx) => {
        await tx.exec(`set local role estook_api`);
        await tx.query(`update estook.local set plan = 'pay' where id = $1`, [uno]);
      }),
    ).resolves.toBeUndefined();
    const [queda] = await comoDuena<{ plan: string }>(
      `select plan from estook.local where id = $1`,
      [uno],
    );
    expect(queda?.plan).toBe('pro');
    await expect(
      base.bd.transaction(async (tx) => {
        await tx.exec(`set local role estook_api`);
        await tx.query(`select estook.poner_los_planes($1, $2::jsonb)`, [
          org,
          JSON.stringify([{ id: uno, plan: 'pay', pide: null }]),
        ]);
      }),
    ).rejects.toThrow(/quien lleva la cuenta/);
  });

  it('los avisos de Stripe, repetidos o tarde, dejan lo mismo', async () => {
    const { token, uno } = await cuenta(['pro', 'gestion']);
    await preparar(token, 'Dos');
    losDatos(await cambiar(token, uno, 'gestion'));
    await queLleguen();
    await latir();
    await queLleguen();
    expect(await cadaUno(token)).toEqual(['Uno pro>gestion', 'Dos gestion']);
  });
});
