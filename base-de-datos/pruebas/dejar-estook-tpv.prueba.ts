import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { elFallo, losDatos } from './despachador.ts';
import { levantarUnBar, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **El servicio de ese día se acaba** (0232, migración 0198). Lo pagado acaba a la hora a la que se
 * contrató, que puede ser un sábado a las 21:14. Estook TPV sigue hasta la hora de corte, y lo cobrado antes
 * sin internet entra aunque suba después.
 */
let bar: UnBar;
const UNA_HORA = 60 * 60_000;

const poner = (plan: string, estado = 'activa') =>
  bar.comoDuena(
    `update estook.suscripcion set plan = $1, estado = $2::estook.estado_de_suscripcion
      where organizacion_id = (select organizacion_id from estook.local where id = $3)`,
    [plan, estado, bar.local],
  );
const hastaCuando = async () =>
  (
    await bar.comoDuena<{ hasta: string | null; de_corte: boolean | null; minutos: number | null }>(
      `select s.tpv_hasta::text as hasta,
              (s.tpv_hasta at time zone l.zona_horaria)::time = l.hora_de_corte as de_corte,
              extract(epoch from s.tpv_hasta - now())::float / 60 as minutos
         from estook.local l join estook.suscripcion s on s.organizacion_id = l.organizacion_id
        where l.id = $1`,
      [bar.local],
    )
  )[0];
/** Como si el servicio de ese día hubiera acabado hace dos horas. */
const pasaLaNoche = () =>
  bar.comoDuena(
    `update estook.suscripcion set tpv_hasta = now() - interval '2 hours' where tpv_hasta is not null`,
  );
const unaMesaPorCobrar = () => bar.pedir('mesa', [{ plato: 'Hamburguesa' }]);
const cobrarSinInternet = (token: string, cuenta: string, hace: number) => {
  const cobroId = crypto.randomUUID();
  return bar.api.ejecutar(
    token,
    'cobrar',
    {
      cobro_id: cobroId,
      cuenta_id: cuenta,
      que: 'toda',
      importe: 1100,
      pagos: [{ forma: 'tarjeta', importe: 1100 }],
      justificante: `J-${cobroId.replaceAll('-', '').slice(0, 10).toUpperCase()}`,
    },
    cobroId,
    { hechoHaceMs: hace },
  );
};

beforeAll(async () => {
  bar = await levantarUnBar();
  await bar.comoDuena(
    `update estook.organizacion set es_ejemplo = false
      where id = (select organizacion_id from estook.local where id = $1)`,
    [bar.local],
  );
  await bar.comoDuena(
    `update estook.suscripcion set de_la_casa = false
      where organizacion_id = (select organizacion_id from estook.local where id = $1)`,
    [bar.local],
  );
  await poner('pro');
}, 240_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('dejar Pro con el comedor lleno', () => {
  for (const [como, plan, estado] of [
    ['pasa a Gestión', 'gestion', 'activa'],
    ['pasa a la Pausa', 'pausa', 'activa'],
    ['se da de baja', 'pro', 'solo_lectura'],
  ] as const) {
    it(`${como}: la mesa abierta se cobra, y se abre otra, hasta la hora de corte`, async () => {
      const cuenta = await unaMesaPorCobrar();
      await poner(plan, estado);
      const hasta = await hastaCuando();
      expect(hasta?.de_corte).toBe(true);
      expect(hasta?.minutos).toBeGreaterThan(0);
      expect(hasta?.minutos).toBeLessThanOrEqual(24 * 60);

      expect((await bar.cobrar(cuenta, { importe: 1100 })).queda).toBe(0);
      await bar.cobrar(await unaMesaPorCobrar(), { importe: 1100 });

      await poner('pro');
      expect((await hastaCuando())?.hasta).toBeNull();
    });
  }

  it('acabado el servicio, se cierra', async () => {
    const [enMarcha, porSubir, tarde] = [
      await unaMesaPorCobrar(),
      await unaMesaPorCobrar(),
      await unaMesaPorCobrar(),
    ];
    const token = await bar.enLaCaja();
    await poner('gestion');
    await pasaLaNoche();
    expect(elFallo(await cobrarSinInternet(token, enMarcha, 0))).toBe('estook_tpv_es_de_pro');

    // Cobrada sin internet dentro del servicio: su ticket ya se dio, y entra.
    const { documentoId } = losDatos<{ documentoId: string }>(
      await cobrarSinInternet(token, porSubir, 3 * UNA_HORA),
    );
    expect(documentoId).not.toBeNull();
    // Y hecha después, no.
    expect(elFallo(await cobrarSinInternet(token, tarde, UNA_HORA))).toBe('estook_tpv_es_de_pro');
  });

  it('una mesa que se abrió sin internet también sube, con el plan de gestión ya puesto', async () => {
    await poner('pro');
    const token = await bar.enLaCaja();
    await poner('gestion');
    await pasaLaNoche();
    const abrir = (hace: number | null) =>
      bar.api.ejecutar(
        token,
        'abrir_mesa',
        { cuenta_id: crypto.randomUUID(), tipo: 'para_llevar', por_pases: false },
        undefined,
        { hechoHaceMs: hace },
      );
    expect((await abrir(3 * UNA_HORA)).estado).toBe('ok');
    expect(elFallo(await abrir(null))).toBe('estook_tpv_es_de_pro');
  });

  it('un día que cobró Estook TPV no se pone a mano, aunque no se cerrara: lo suyo ya está', async () => {
    const token = await bar.enEstook();
    const { hoy } = losDatos<{ hoy: string }>(
      await bar.api.consultar(token, 'las_cuentas', { periodo: 'semana' }),
    );
    for (const dia of [
      { fecha: hoy, total_centimos: 90_000 },
      { fecha: hoy, total_centimos: 0, no_se_abrio: true },
    ]) {
      expect(elFallo(await bar.api.ejecutar(token, 'poner_los_totales', { dias: [dia] }))).toBe(
        'ya_hecho',
      );
    }
  });

  it('a quien ya estaba cerrado por no pagar no se le abre otra noche', async () => {
    await poner('pro');
    await bar.comoDuena(
      `update estook.suscripcion set estado = 'impago', impago_desde = now() - interval '8 days'
        where organizacion_id = (select organizacion_id from estook.local where id = $1)`,
      [bar.local],
    );
    await poner('pro', 'solo_lectura');
    expect((await hastaCuando())?.hasta).toBeNull();
  });
});
