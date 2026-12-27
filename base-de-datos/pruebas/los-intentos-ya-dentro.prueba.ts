import { afterAll, beforeAll, expect, it } from 'vitest';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { VUELTAS_DE_UNA_CONTRASENA } from '../../servidor/dominio/secretos.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/claves-de-ejemplo.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnaCaja } from './un-servicio-de-verdad.ts';

/**
 * Los intentos de **quien ya está dentro** (0208): una sesión abierta y olvidada no puede servir para
 * adivinar la contraseña, el código del móvil ni el PIN de un encargado. Los de a la vez, que aquí no
 * se pueden ver, en `herramientas/los-intentos-a-la-vez.mjs`.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira() });
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

const comoSeGuardo = async (correo: string) => {
  const { rows } = await base.bd.query<{ derivada: string }>(
    `select c.derivada from estook.credencial c join estook.persona p on p.id = c.persona_id
      where p.correo = $1`,
    [correo],
  );
  return rows[0]?.derivada ?? '';
};

it('al entrar, la contraseña se guarda con las vueltas de hoy, y sigue siendo la misma', async () => {
  const LUIS = 'luis@ejemplo.estook.com';
  expect(await comoSeGuardo(LUIS)).toContain('$210000$');
  await api.entrar(LUIS);
  const deHoy = await comoSeGuardo(LUIS);
  expect(deHoy).toContain(`$${String(VUELTAS_DE_UNA_CONTRASENA)}$`);
  await api.entrar(LUIS);
  expect(await comoSeGuardo(LUIS)).toBe(deHoy);
});

it('cambiar la contraseña: cinco veces mal la de ahora, y se para', async () => {
  const token = await api.entrar('vera@ejemplo.estook.com');
  const probar = (actual: string) =>
    api.ejecutar(token, 'cambiar_mi_clave', { actual, nueva: 'Una frase nueva de prueba, 1' });
  for (let i = 0; i < 5; i++) expect(elFallo(await probar('no es esta'))).toBe('no_cuadra');
  expect(elFallo(await probar(CLAVE_DE_EJEMPLO))).toBe('demasiados_intentos');
});

it('quitar el segundo factor: lo mismo', async () => {
  const token = await api.entrar('nuria@ejemplo.estook.com');
  const probar = (contrasena: string) => api.ejecutar(token, 'quitar_doble_factor', { contrasena });
  for (let i = 0; i < 5; i++) expect(elFallo(await probar('no es esta'))).toBe('no_cuadra');
  expect(elFallo(await probar(CLAVE_DE_EJEMPLO))).toBe('demasiados_intentos');
});

it('el PIN de un encargado, con alguien dentro de la caja: a los diez, el aparato se para', async () => {
  const caja = await montarUnaCaja(api, base, {
    local: 'bar-centro',
    quien: 'rosa@ejemplo.estook.com',
    series: 'BC',
  });
  const dentro = await caja.enLaCaja('sara@ejemplo.estook.com');
  const probar = (pin: string) => api.ejecutar(dentro, 'quien_cobra_con_este_pin', { pin });
  for (let i = 0; i < 10; i++) {
    expect(elFallo(await probar(String(100_100 + i)))).toBe('pin_desconocido');
  }
  expect(elFallo(await probar(base.pinDe('rosa@ejemplo.estook.com', 'bar-centro')))).toBe(
    'aparato_parado',
  );
  // Y lo que no pide PIN sigue: el servicio no se para.
  expect((await api.consultar(dentro, 'la_caja', {})).estado).toBe('ok');
});

// La última: deja parada la cuenta del admin de ejemplo, que las demás necesitan.
it('el código que pide el admin antes de lo delicado: lo mismo', async () => {
  const { token } = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  const codigo = () => codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now()));
  losDatos(await api.ejecutar(token, 'superar_doble_factor', { codigo: await codigo() }));
  const dar = async (elCodigo: string) =>
    elFallo(
      await api.ejecutar(token, 'admin_dar_acceso', {
        correo: 'nadie-todavia@ejemplo.estook.com',
        nombre: 'Prueba',
        nivel: 'total',
        codigo: elCodigo,
      }),
    );
  const malo = String((Number(await codigo()) + 1000) % 1_000_000).padStart(6, '0');
  for (let i = 0; i < 5; i++) expect(await dar(malo)).toBe('faltan_datos');
  expect(await dar(await codigo())).toBe('demasiados_intentos');
});
