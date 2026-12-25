import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import type { LoQueVaAlMovil } from '../../servidor/infraestructura/movil.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnaCaja } from './un-servicio-de-verdad.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * Los PIN fallados **en un día**, aunque entre medias se acierte (0221): quien intercala el suyo no
 * puede seguir probando otros sin freno, y quien administra Estook se entera. Y un día normal, con
 * sus dedos mojados, ni se nota.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
const alMovil: LoQueVaAlMovil[] = [];
let dentro: string;
let suPin: string;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    facturacion: verifactiDeMentira(),
    movil: {
      clavePublica: 'x',
      mandar: (_s, carga) => {
        alMovil.push(carga);
        return Promise.resolve('entregado');
      },
    },
  });
  const caja = await montarUnaCaja(api, base, {
    local: 'bar-centro',
    quien: 'rosa@ejemplo.estook.com',
    series: 'BC',
  });
  dentro = await caja.enLaCaja('sara@ejemplo.estook.com');
  suPin = base.pinDe('sara@ejemplo.estook.com', 'bar-centro');
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

const probar = (pin: string) => api.ejecutar(dentro, 'quien_cobra_con_este_pin', { pin });
const laParada = async () =>
  (
    await base.bd.query<{ segundos: number | null }>(
      `select extract(epoch from parado_hasta - now())::int as segundos
         from estook.terminal where nombre = 'Caja de BC'`,
    )
  ).rows[0]?.segundos ?? 0;
const queYaPaso = () => base.bd.query(`update estook.terminal set parado_hasta = null`);

/** Falla `cuantos`, metiendo el suyo cada nueve, como haría quien prueba. */
let n = 0;
async function fallar(cuantos: number): Promise<number> {
  let paradas = 0;
  for (let i = 0; i < cuantos; i++) {
    if (i % 9 === 8) losDatos(await probar(suPin));
    expect(elFallo(await probar(String(200_000 + n)))).toBe('pin_desconocido');
    n += 1;
    if ((await laParada()) > 0) {
      paradas += 1;
      await queYaPaso();
    }
  }
  return paradas;
}

it('en un día normal no se para nunca: cincuenta fallos, con aciertos entre medias', async () => {
  expect(await fallar(50)).toBe(0);
});

it('a partir de ahí, cada fallo hace esperar unos segundos, y acertar no lo borra', async () => {
  expect(elFallo(await probar('299999'))).toBe('pin_desconocido');
  const segundos = await laParada();
  expect(segundos).toBeGreaterThan(5);
  expect(segundos).toBeLessThanOrEqual(10);
  expect(elFallo(await probar(suPin))).toBe('aparato_parado');
  // Lo que no pide PIN sigue: el servicio no se para.
  losDatos(await api.consultar(dentro, 'la_caja', {}));
  await queYaPaso();
  losDatos(await probar(suPin));
  expect(await fallar(8)).toBe(8);
});

it('con muchos más, un minuto', async () => {
  await base.bd.query(
    `update estook.terminal set fallos_del_dia = 150 where nombre = 'Caja de BC'`,
  );
  await probar('299998');
  expect(await laParada()).toBeGreaterThan(50);
  await queYaPaso();
});

it('al día siguiente se empieza de cero', async () => {
  await base.bd.query(
    `update estook.terminal set fallos_desde = now() - interval '25 hours' where nombre = 'Caja de BC'`,
  );
  // Lo de los diez seguidos no es de aquí: acierta antes.
  losDatos(await probar(suPin));
  await probar('299997');
  expect(await laParada()).toBe(0);
});

it('quien administra Estook recibe un aviso, y uno al día', async () => {
  const { rows } = await base.bd.query<{ persona_id: string }>(
    `select persona_id from plataforma.administrador where quitado_en is null limit 1`,
  );
  await base.bd.query(
    `insert into estook.movil_suscrito (persona_id, direccion, p256dh, auth)
     values ($1, 'https://fcm.googleapis.com/fcm/send/admin', $2, $3)`,
    [rows[0]?.persona_id, 'B'.repeat(87), 'a'.repeat(22)],
  );
  await base.bd.query(
    `insert into plataforma.reloj (url, huella)
     values ('https://x.test', encode(sha256('el-secreto'::bytea), 'hex'))
     on conflict (unica) do update set huella = excluded.huella`,
  );
  const late = () => api.despachador.latir({ correlacionId: 'x' } as never, 'el-secreto');
  const deEsto = () => alMovil.filter((m) => m.titulo === 'Muchos intentos fallidos en Estook');

  // Los de hoy no llegan al tope: no se avisa por unos dedos mojados.
  await late();
  expect(deEsto()).toHaveLength(0);

  await base.bd.query(`update plataforma.intento_fallido set cuantos = 200`);
  await late();
  await late();
  expect(deEsto()).toHaveLength(1);
  expect(deEsto()[0]?.detalle).toMatch(/\d+ PIN o contraseñas/);
});
