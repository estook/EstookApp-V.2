import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { pagosDeMentira } from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **El día que se pone la clave de Stripe de verdad** (0222). Hasta ese día se paga con tarjetas de
 * prueba. Quien pagó así no ha pagado: elige plan otra vez y empieza de cero. Quien es de la casa no
 * nota nada. Y si hay que volver a la clave de prueba, quien ya paga de verdad sigue trabajando.
 */
let base: BaseDePrueba;
const correo = correoEnMemoria();
const dePrueba = pagosDeMentira('http://localhost/api');
const deVerdad = pagosDeMentira('http://localhost/api', () => Date.now(), 'real');
let conPrueba: ApiDePrueba;
let conReal: ApiDePrueba;
const quien = () => ({ tokenDeSesion: null, correlacionId: crypto.randomUUID() });

let direccion = 0;
async function cuentaNueva(para: string, negocio: string): Promise<string> {
  direccion += 1;
  losDatos(
    await conPrueba.ejecutarDesde(`10.8.0.${String(direccion)}`, null, 'pedir_codigo_de_registro', {
      nombre: 'Lucía',
      negocio,
      correo: para,
      contrasena: 'Una frase que me sé, 1',
      aceptaCondiciones: true,
    }),
  );
  const ultimo = [...correo.mandados].reverse().find((c) => c.para === para);
  const codigo = ultimo?.asunto.match(/^(\d{6}) es tu código/)?.[1] ?? '';
  return losDatos<{ token: string }>(
    await conPrueba.ejecutar(null, 'confirmar_registro', { correo: para, codigo }),
  ).token;
}

async function pagar(api: ApiDePrueba, pagos: typeof dePrueba, token: string): Promise<void> {
  const { url } = losDatos<{ url: string }>(
    await api.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
  );
  const sesion = new URL(url).searchParams.get('sesion') ?? '';
  await pagos.pagar(sesion);
  losDatos(await api.ejecutar(token, 'volver_del_pago', { sesion }));
}

const comoEsta = async (api: ApiDePrueba, token: string) =>
  losDatos<{ cuenta: { como: string } }>(await api.consultar(token, 'quien_soy')).cuenta.como;

async function laFila(para: string) {
  const { rows } = await base.bd.query<{
    organizacion_id: string;
    estado: string;
    stripe_modo: string | null;
    stripe_suscripcion: string | null;
    prueba_hasta: string | null;
  }>(
    `select s.organizacion_id, s.estado::text as estado, s.stripe_modo, s.stripe_suscripcion,
            s.prueba_hasta::text as prueba_hasta
       from estook.suscripcion s
       join estook.membresia m on m.organizacion_id = s.organizacion_id
       join estook.persona p on p.id = m.persona_id where p.correo = $1`,
    [para],
  );
  const fila = rows[0];
  if (fila === undefined) throw new Error(`${para} no tiene suscripción`);
  return fila;
}

beforeAll(async () => {
  base = await levantarBase();
  conPrueba = montarLaApi(base.bd, { correo, pagos: dePrueba });
  conReal = montarLaApi(base.bd, { correo, pagos: deVerdad });
  dePrueba.enganchar((c, f) => conPrueba.despachador.avisoDeStripe(quien(), c, f));
  deVerdad.enganchar((c, f) => conReal.despachador.avisoDeStripe(quien(), c, f));
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('quien pagó con una tarjeta de prueba', () => {
  const CORREO = 'de-prueba@negocio.es';
  let token: string;

  it('con la clave de prueba está al día; con la de verdad, elige plan otra vez', async () => {
    token = await cuentaNueva(CORREO, 'El De Prueba');
    await pagar(conPrueba, dePrueba, token);
    expect(await comoEsta(conPrueba, token)).toBe('al_dia');
    expect(await comoEsta(conReal, token)).toBe('sin_pagar');
    // Y al entrar, también: la puerta del servidor no la deja pasar.
    const otra = losDatos<{ token: string }>(
      await conReal.ejecutar(null, 'entrar', {
        correo: CORREO,
        contrasena: 'Una frase que me sé, 1',
      }),
    ).token;
    expect(elFallo(await conReal.consultar(otra, 'mis_productos'))).toBe('cuenta_sin_pagar');
  });

  it('abrir la página de pago y no pagar no la deja dentro gratis', async () => {
    losDatos(await conReal.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }));
    expect(await laFila(CORREO)).toMatchObject({
      estado: 'pendiente_de_pago',
      stripe_modo: 'real',
      stripe_suscripcion: null,
    });
    expect(await comoEsta(conReal, token)).toBe('sin_pagar');
  });

  it('paga de verdad y queda al día', async () => {
    await pagar(conReal, deVerdad, token);
    expect(await comoEsta(conReal, token)).toBe('al_dia');
  });

  it('si se vuelve a la clave de prueba, quien paga de verdad sigue trabajando', async () => {
    expect(await comoEsta(conPrueba, token)).toBe('al_dia');
    const antes = await laFila(CORREO);
    // Ni paga dos veces, ni un aviso de su suscripción de prueba le cambia la suya.
    expect(
      elFallo(
        await conPrueba.ejecutar(token, 'empezar_a_pagar', { plan: 'pro', intervalo: 'mes' }),
      ),
    ).toBe('pago_no_disponible');
    await dePrueba.cobrar(antes.organizacion_id);
    await dePrueba.fallarElCobro(antes.organizacion_id);
    expect(await laFila(CORREO)).toEqual(antes);
  });
});

it('los días gratis que se gastaron en una prueba vuelven a darse', async () => {
  const CORREO = 'con-dias@negocio.es';
  const token = await cuentaNueva(CORREO, 'El De Los Días');
  const { organizacion_id } = await laFila(CORREO);
  await base.bd.query(
    `update estook.suscripcion set dias_de_prueba = 14 where organizacion_id = $1`,
    [organizacion_id],
  );
  await pagar(conPrueba, dePrueba, token);
  expect(await comoEsta(conReal, token)).toBe('sin_pagar');
  await pagar(conReal, deVerdad, token);
  expect(await laFila(CORREO)).toMatchObject({ estado: 'prueba', stripe_modo: 'real' });
  expect((await laFila(CORREO)).prueba_hasta).not.toBeNull();
});

it('quien es de la casa no nota nada', async () => {
  const CORREO = 'la-casa@negocio.es';
  const token = await cuentaNueva(CORREO, 'La Casa');
  await pagar(conPrueba, dePrueba, token);
  const { organizacion_id } = await laFila(CORREO);
  await base.bd.query(
    `update estook.suscripcion set de_la_casa = true where organizacion_id = $1`,
    [organizacion_id],
  );
  expect(await comoEsta(conReal, token)).toBe('al_dia');
});
