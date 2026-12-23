import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { elFallo, entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';

/**
 * **La caja de centro, con permiso** (0211, migración 0183). La caja de centro guarda los PIN del
 * equipo, cifrados, para comprobarlos sin internet. Hasta aquí bastaba con que una caja **dijera** en su
 * latido que hacía de centro para que se le dieran; ahora los recibe la que un encargado ha permitido en
 * Ajustes del TPV › Aparatos, y solo hay una por local.
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let barCentro: string;
let principal: Vinculado;
let terraza: Vinculado;
let tablet: Vinculado;

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const SARA = 'sara@ejemplo.estook.com'; // camarera

interface Vinculado {
  readonly llave: string;
  readonly aparato: { readonly terminalId: string };
}

interface UnAparato {
  readonly id: string;
  readonly esElCentro: boolean;
  readonly pideSerElCentro?: boolean;
  readonly permisoDelCentro?: { readonly por: string | null; readonly en: string } | null;
}

const latir = (cual: Vinculado, mas: Record<string, unknown> = {}) =>
  api.ejecutar(null, 'latir_el_aparato', { llave: cual.llave, ...mas });
const diceQueEsElCentro = async (cual: Vinculado, ip: string) =>
  losDatos(await latir(cual, { centro: [`192.168.1.${ip}:47100`] }));
const losPin = (cual: Vinculado) => api.ejecutar(null, 'los_pin_del_centro', { llave: cual.llave });

async function dentro(cual: Vinculado, correo: string): Promise<string> {
  const { turno } = losDatos<{ turno: string }>(
    await entrarFichando(api, cual.llave, base.pinDe(correo, 'bar-centro'), principal.llave),
  );
  return tokenDelAparato(turno, cual.llave);
}

async function permitir(cual: Vinculado, correo = ROSA) {
  return api.ejecutar(await dentro(principal, correo), 'permitir_la_caja_de_centro', {
    terminal_id: cual.aparato.terminalId,
  });
}

async function quitar(cual: Vinculado, correo = ROSA) {
  return api.ejecutar(await dentro(principal, correo), 'quitar_la_caja_de_centro', {
    terminal_id: cual.aparato.terminalId,
  });
}

async function enAparatos(cual: Vinculado): Promise<UnAparato | undefined> {
  const { aparatos } = losDatos<{ aparatos: UnAparato[] }>(
    await api.consultar(await dentro(principal, ROSA), 'los_aparatos'),
  );
  return aparatos.find((a) => a.id === cual.aparato.terminalId);
}

const dondeEstaElCentro = async () =>
  losDatos<{ elCentro: { direcciones: string[] } | null }>(await latir(tablet)).elCentro
    ?.direcciones ?? null;

async function vincular(que: Record<string, unknown>): Promise<Vinculado> {
  const { codigo } = losDatos<{ codigo: string }>(
    await api.ejecutar(await dentro(principal, ROSA), 'sacar_codigo_para_vincular', que),
  );
  return losDatos<Vinculado>(await api.ejecutar(null, 'vincular_con_codigo', { codigo }));
}

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd);
  barCentro = await base.localPorCodigo('bar-centro');
  principal = losDatos<Vinculado>(
    await api.ejecutar(await api.entrar(ROSA), 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja principal',
      cajon_nuevo: 'Cajón 1',
    }),
  );
  terraza = await vincular({ funcion: 'caja', nombre: 'Caja terraza', cajon_nuevo: 'Cajón 2' });
  tablet = await vincular({ funcion: 'comandero', nombre: 'Tablet' });
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('una caja nueva lo pide, y un encargado lo permite', () => {
  it('decir que se es el centro no basta: sin permiso no recibe los PIN, ni los demás van a ella', async () => {
    await diceQueEsElCentro(terraza, '30');
    expect(elFallo(await losPin(terraza))).toBe('sin_permiso');
    expect(await dondeEstaElCentro()).toBeNull();
    expect(await enAparatos(terraza)).toMatchObject({
      pideSerElCentro: true,
      esElCentro: false,
      permisoDelCentro: null,
    });
    // La que no ha dicho nada (una caja en el navegador) no pide nada.
    expect(await enAparatos(principal)).toMatchObject({ pideSerElCentro: false });
  });

  it('una camarera no lo permite, y a quien no lo pide no se le da', async () => {
    expect(elFallo(await permitir(terraza, SARA))).toBe('sin_permiso');
    expect(elFallo(await permitir(principal))).toBe('faltan_datos');
    expect(elFallo(await permitir(tablet))).toBe('faltan_datos');
    expect(elFallo(await losPin(terraza))).toBe('sin_permiso');
  });

  it('Rosa lo permite una vez: recibe los PIN, los demás van a ella y queda quién fue', async () => {
    losDatos(await permitir(terraza));
    expect(
      losDatos<{ personas: unknown[] }>(await losPin(terraza)).personas.length,
    ).toBeGreaterThan(0);
    expect(await dondeEstaElCentro()).toEqual(['192.168.1.30:47100']);
    const suya = await enAparatos(terraza);
    expect(suya).toMatchObject({ pideSerElCentro: false, esElCentro: true });
    expect(suya?.permisoDelCentro?.por).toBe('Rosa');
    expect(Date.parse(suya?.permisoDelCentro?.en ?? '')).not.toBeNaN();
  });

  it('otra caja que diga que es el centro no le quita el sitio, aunque lo diga después', async () => {
    await diceQueEsElCentro(principal, '20');
    expect(await dondeEstaElCentro()).toEqual(['192.168.1.30:47100']);
    expect(elFallo(await losPin(principal))).toBe('sin_permiso');
  });

  it('solo hay una: al permitir otra, la de antes deja de recibirlos', async () => {
    losDatos(await permitir(principal));
    expect(elFallo(await losPin(terraza))).toBe('sin_permiso');
    losDatos(await losPin(principal));
    expect(await dondeEstaElCentro()).toEqual(['192.168.1.20:47100']);
    // Y la base no deja dos aunque alguien se salte la API.
    await expect(
      base.bd.query(`update estook.terminal set centro_permitido_en = now() where id = $1`, [
        terraza.aparato.terminalId,
      ]),
    ).rejects.toThrow(/terminal_un_solo_centro/);
  });

  it('se quita, y una camarera no lo quita', async () => {
    expect(elFallo(await quitar(principal, SARA))).toBe('sin_permiso');
    losDatos(await quitar(principal));
    expect(elFallo(await losPin(principal))).toBe('sin_permiso');
    expect(await dondeEstaElCentro()).toBeNull();
    expect(await enAparatos(principal)).toMatchObject({
      pideSerElCentro: true,
      permisoDelCentro: null,
    });
  });

  it('si pasa a ser un comandero, el permiso no le espera por si vuelve a ser caja', async () => {
    losDatos(await permitir(terraza));
    const rosa = await dentro(principal, ROSA);
    const ser = async (que: Record<string, unknown>) =>
      losDatos(
        await api.ejecutar(rosa, 'cambiar_aparato', {
          terminal_id: terraza.aparato.terminalId,
          nombre: 'Caja terraza',
          ...que,
        }),
      );
    await ser({ funcion: 'comandero' });
    const { rows } = await base.bd.query<{ permitido: Date | null }>(
      `select centro_permitido_en as permitido from estook.terminal where id = $1`,
      [terraza.aparato.terminalId],
    );
    expect(rows[0]?.permitido).toBeNull();
  });

  it('un aparato de otro local no se permite desde aquí', async () => {
    const { rows } = await base.bd.query<{ id: string }>(
      `insert into estook.terminal (local_id, nombre, funcion, huella, centro_en, centro_visto_en, cajon_id)
       select l.id, 'De otro', 'caja', repeat('b', 64), array['192.168.9.9:47100'], now(), c.id
         from estook.local l
         cross join lateral (select id from estook.cajon where local_id = $1 limit 1) c
        where l.id <> $1 limit 1
       returning id::text as id`,
      [barCentro],
    );
    expect(
      elFallo(
        await api.ejecutar(await dentro(principal, ROSA), 'permitir_la_caja_de_centro', {
          terminal_id: rows[0]?.id,
        }),
      ),
    ).toBe('no_existe');
  });
});

describe('al migrar, y con la API desplegada antes que la migración', () => {
  const fichero = async (nombre: string) =>
    readFile(new URL(`../migraciones/${nombre}`, import.meta.url), 'utf8');

  it('sin la migración todo sigue como estaba; y al ponerla, la que ya lo era sigue siéndolo', async () => {
    await base.bd.exec(await fichero('0183_la_caja_de_centro_con_permiso.revertir.sql'));
    // La API nueva con la base de antes: la caja recibe los PIN y Aparatos se lee, sin pedir nada.
    await diceQueEsElCentro(principal, '20');
    losDatos(await losPin(principal));
    expect(await dondeEstaElCentro()).toEqual(['192.168.1.20:47100']);
    expect(await enAparatos(principal)).toMatchObject({ esElCentro: true, pideSerElCentro: false });

    await base.bd.exec(await fichero('0183_la_caja_de_centro_con_permiso.sql'));
    losDatos(await losPin(principal));
    const suya = await enAparatos(principal);
    expect(suya).toMatchObject({ esElCentro: true, pideSerElCentro: false });
    // Nadie lo permitió: ya lo era.
    expect(suya?.permisoDelCentro).toMatchObject({ por: null });
  });
});
