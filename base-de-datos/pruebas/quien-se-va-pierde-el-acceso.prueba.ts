import { afterAll, beforeAll, expect, it } from 'vitest';
import { losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { montarUnaCaja } from './un-servicio-de-verdad.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';

/**
 * **Quien se va, o cambia de puesto, lo nota en la petición siguiente** (la auditoría a fondo, puntos 2.5
 * y 2.7): con la sesión ya abierta en su móvil, sin esperar a que caduque y sin volver a entrar.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero

const q = async (t: string, p: unknown[] = []) =>
  (await base.bd.query<Record<string, unknown>>(t, p)).rows;

/** Cuántas consultas de la app le contestan, de las que no piden nada para preguntarse. */
async function loQueLee(token: string): Promise<string[]> {
  const salida: string[] = [];
  for (const nombre of ['mi_carta', 'el_tablon', 'mis_canales', 'mis_locales']) {
    const r = await api.consultar(token, nombre, {});
    // Una lista vacía no es leer nada.
    if (r.estado === 'ok' && JSON.stringify(r.datos) !== '[]') salida.push(nombre);
  }
  return salida;
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira() });
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

it('a quien se le retira el acceso, su sesión abierta deja de valer', async () => {
  const sara = await base.personaPorCorreo(SARA);
  const suya = await api.entrar(SARA);
  expect((await loQueLee(suya)).length).toBeGreaterThan(0);
  // Y con su turno abierto en la caja del local.
  const caja = await montarUnaCaja(api, base, { local: 'bar-centro', quien: ROSA, series: 'BC' });
  const enLaCaja = await caja.enLaCaja(SARA);
  expect((await api.consultar(enLaCaja, 'la_caja', {})).estado).toBe('ok');

  const [puesto] = await q(`select id::text as id from estook.membresia where persona_id = $1`, [
    sara,
  ]);
  losDatos(
    await api.ejecutar(await api.entrar(ROSA), 'retirar_acceso', {
      persona_id: sara,
      membresia_id: puesto?.['id'],
    }),
  );
  expect(await loQueLee(suya)).toEqual([]);
  expect((await api.consultar(suya, 'quien_soy', {})).estado).toBe('fallo');
  await expect(api.entrar(SARA)).rejects.toThrow();
  expect((await api.consultar(enLaCaja, 'la_caja', {})).estado).toBe('fallo');
  await expect(caja.enLaCaja(SARA)).rejects.toThrow();
  expect(await q(`select 1 from estook.pin where persona_id = $1`, [sara])).toEqual([]);
});

it('si baja de puesto con la sesión abierta, deja de poder lo de antes al momento', async () => {
  const rosa = await base.personaPorCorreo(ROSA);
  const suya = await api.entrar(ROSA);
  const barCentro = await base.localPorCodigo('bar-centro');
  const accesos = () => api.consultar(suya, 'quien_tiene_acceso', { local_id: barCentro });
  expect((await accesos()).estado).toBe('ok');
  await q(`update estook.membresia set rol = 'camarero' where persona_id = $1`, [rosa]);
  const marcos = await base.personaPorCorreo(MARCOS);
  const intento = await api.ejecutar(suya, 'regenerar_pin', {
    persona_id: marcos,
    local_id: barCentro,
  });
  expect(intento).toMatchObject({ estado: 'fallo', codigo: 'sin_permiso' });
  // Ve con quién trabaja, pero ni un correo ni a nadie a quien pueda gestionar.
  const ahora = losDatos<{ correo?: string; puedoGestionar: boolean }[]>(await accesos());
  expect(ahora.filter((p) => p.puedoGestionar || p.correo !== undefined)).toEqual([]);
});

it('nadie da, ni devolviendo un acceso, un puesto de toda la empresa si no es de toda ella', async () => {
  const vera = await api.entrar('vera@ejemplo.estook.com'); // gerente de un solo local de la cadena
  const [org] = await q(
    `select id::text as id from estook.organizacion where codigo = 'grupo-costa'`,
  );
  const nuria = await base.personaPorCorreo('nuria@ejemplo.estook.com');
  for (const rol of ['rrhh', 'gestoria', 'direccion', 'administrador_de_cuenta', 'area_manager']) {
    const [hay] = await q(`select 1 as si from estook.rol where codigo = $1`, [rol]);
    if (hay === undefined) continue;
    const r = await api.ejecutar(vera, 'reactivar_persona', {
      persona_id: nuria,
      organizacion_id: org?.['id'],
      rol,
    });
    expect(r.estado, `${rol}: ${JSON.stringify(r)}`).toBe('fallo');
  }
  const altos = await q(
    `select rol from estook.membresia where persona_id = $1 and alcance <> 'local'`,
    [nuria],
  );
  expect(altos).toEqual([]);
});
