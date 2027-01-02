import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { laParada } from '@estook/dominio';
import { VerifactiNoContesta } from '../../servidor/facturacion/verifacti.ts';
import { elFallo, losDatos } from './despachador.ts';
import { levantarUnBar, MARCOS, type UnBar } from './un-bar-que-cobra.ts';

vi.setConfig({ testTimeout: 60_000 });

/**
 * **Cada dato, una sola vez** (M36, 0281, migración 0221), contra la base de verdad:
 *
 *   · dónde no hay tickets lo dice igual la base que la pantalla, y la base los niega
 *   · con una caja abierta no se pasa a un sitio sin tickets, ni se quita la empresa: espera el cambio, no la mesa
 *   · lo ya emitido se sigue pudiendo devolver
 *   · guardar la empresa rellena la ficha, y la de otra empresa de la cuenta no se pisa
 *   · cambiarla llega a Verifacti; si no contesta, no se guarda a medias
 *   · y con la API delante de la migración, todo va como iba
 *
 * La ficha desde el pago, el IVA y Stripe, en `la-ficha-al-pagar.prueba.ts`.
 */
let bar: UnBar;
let empresa: string;
let organizacion: string;
let rosa: string;

const LA_DE_IKATZ = {
  empresa_id: null as string | null,
  nif: 'B12345674',
  nombre: 'Ikatz Restauración SL',
  calle: 'Calle Mayor',
  numero: '12',
  codigo_postal: '28013',
  municipio: 'Madrid',
};

const enLaEmpresa = (que: string) =>
  bar.comoDuena(`update estook.empresa set ${que} where id = $1`, [empresa]);
const enElLocal = (que: string, valores: unknown[] = []) =>
  bar.comoDuena(`update estook.local set ${que} where id = $1`, [bar.local, ...valores]);
/** Como si no mirase nadie: lo que ya estaba así antes de la 0221. */
async function aLaFuerza(que: () => Promise<unknown>) {
  await bar.comoDuena('set session_replication_role = replica');
  await que();
  await bar.comoDuena('set session_replication_role = default');
}
async function laPuerta(): Promise<string | null> {
  const [fila] = await bar.comoDuena<{ falta: string | null }>(
    `select facturacion.lo_que_falta_para_vender($1::uuid, $2::timestamptz) as falta
       from (select set_config('estook.sistema', 'si', false)) s`,
    [bar.local, bar.ahora().toISOString()],
  );
  await bar.comoDuena(`select set_config('estook.sistema', '', false)`);
  return fila?.falta ?? null;
}
const laFicha = async () =>
  (
    await bar.comoDuena<Record<string, string>>(
      `select nif, nombre, calle, numero, codigo_postal, municipio, provincia
         from estook.datos_fiscales where organizacion_id = $1`,
      [organizacion],
    )
  )[0] ?? null;
const guardar = async (mas: Partial<typeof LA_DE_IKATZ> = {}) =>
  bar.api.ejecutar(await bar.enEstook(), 'guardar_la_empresa', {
    ...LA_DE_IKATZ,
    titular_id: rosa,
    ...mas,
  });
const IMPUESTO = { peninsula_y_baleares: 'iva', canarias: 'igic', ceuta: 'ipsi', melilla: 'ipsi' };
const ponerEn = (territorio: keyof typeof IMPUESTO) =>
  enElLocal(`territorio = '${territorio}', regimen = '${IMPUESTO[territorio]}'`);
const cerrarLaCaja = async (turno: string) =>
  bar.hacerEnLaCaja('cerrar_caja', {
    turno_id: turno,
    contado: { '5000': 2 },
    datafono: null,
    para_manana: 10_000,
  });

beforeAll(async () => {
  bar = await levantarUnBar();
  const [fila] = await bar.comoDuena<{ empresa: string; organizacion: string; rosa: string }>(
    `select empresa_id::text as empresa, organizacion_id::text as organizacion,
            (select id::text from estook.persona where correo = 'rosa@ejemplo.estook.com') as rosa
       from estook.local where id = $1`,
    [bar.local],
  );
  empresa = fila?.empresa ?? '';
  organizacion = fila?.organizacion ?? '';
  rosa = fila?.rosa ?? '';
}, 180_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('dónde no hay tickets', () => {
  it('la base dice lo mismo que la pantalla, en cada caso', async () => {
    const forales = ['no', 'alava', 'gipuzkoa', 'bizkaia', 'navarra'] as const;
    const territorios = ['peninsula_y_baleares', 'canarias', 'ceuta', 'melilla'] as const;
    for (const foral of forales) {
      for (const territorio of territorios) {
        for (const enSii of [true, false]) {
          const [fila] = await bar.comoDuena<{ no: boolean }>(
            `select estook.no_hay_tickets_ahi(
                      jsonb_populate_record(e, jsonb_build_object('foral', $2::text, 'en_sii', $3::boolean, 'de_pruebas', false)),
                      $4::text) as no
               from estook.empresa e where e.id = $1`,
            [empresa, foral, enSii, territorio],
          );
          const pantalla = laParada({
            territorio,
            enSii,
            foral: foral === 'no' ? null : foral,
          });
          expect(fila?.no, `${foral}, ${territorio}, SII ${String(enSii)}`).toBe(pantalla !== null);
        }
      }
    }
  });

  it('sin haber contestado dónde tributa, lo dice su código postal', async () => {
    const no = async (cp: string) =>
      (
        await bar.comoDuena<{ no: boolean }>(
          `select estook.no_hay_tickets_ahi(
                    jsonb_populate_record(e, jsonb_build_object('foral', null, 'en_sii', null, 'de_pruebas', false, 'codigo_postal', $2::text)),
                    'peninsula_y_baleares') as no
             from estook.empresa e where e.id = $1`,
          [empresa, cp],
        )
      )[0]?.no;
    expect(await no('48001')).toBe(true);
    expect(await no('31001')).toBe(true);
    expect(await no('28013')).toBe(false);
    expect(await no('35001')).toBe(false);
  });

  it('el ticket se niega, la puerta lo dice, y lo ya emitido se devuelve', async () => {
    const cobrada = await bar.pedir('barra', [{ plato: 'Hamburguesa' }]);
    const { documentoId } = await bar.cobrar(cobrada, { importe: 1100 });
    const otra = await bar.pedir('barra', [{ plato: 'Hamburguesa' }]);
    // Se ha mudado a Bilbao con todo lo demás en regla.
    await aLaFuerza(() =>
      enLaEmpresa("de_pruebas = false, autorizacion = 'correcta', foral = 'bizkaia'"),
    );
    try {
      expect(await laPuerta()).toBe('sin_tickets_ahi');
      await expect(bar.cobrar(otra, { importe: 1100 })).rejects.toThrow();
      await bar.devolver(documentoId, 'Hamburguesa', 1, 'de_mas');
    } finally {
      await aLaFuerza(() => enLaEmpresa("de_pruebas = true, foral = 'no'"));
    }
    expect(await laPuerta()).toBeNull();
    await bar.cobrar(otra, { importe: 1100 });
  });
});

describe('con una caja abierta', () => {
  it('ni el local ni la empresa se pasan a un sitio sin tickets', async () => {
    await expect(ponerEn('melilla')).rejects.toThrow('hay_una_caja_abierta');
    await aLaFuerza(() => enLaEmpresa("de_pruebas = false, foral = 'no'"));
    await expect(enLaEmpresa("foral = 'bizkaia'")).rejects.toThrow('hay_una_caja_abierta');
    await aLaFuerza(() => enLaEmpresa('de_pruebas = true'));
  });

  it('mudarse a Canarias sí se puede: allí hay tickets', async () => {
    await ponerEn('canarias');
    await ponerEn('peninsula_y_baleares');
  });

  it('la empresa no se quita; con la caja cerrada, sí', async () => {
    const quitar = async () => bar.api.ejecutar(await bar.enEstook(), 'quitar_la_empresa', {});
    expect(elFallo(await quitar())).toBe('hay_una_caja_abierta');
    const [sigue] = await bar.comoDuena<{ empresa: string | null }>(
      'select empresa_id::text as empresa from estook.local where id = $1',
      [bar.local],
    );
    expect(sigue?.empresa).toBe(empresa);
    await cerrarLaCaja(bar.turno);
    losDatos(await quitar());
  });
});

describe('la ficha y la empresa de la facturación', () => {
  it('guardar la empresa rellena la ficha, con el nombre de Hacienda', async () => {
    expect(await laFicha()).toBeNull();
    losDatos(await guardar());
    expect(await laFicha()).toEqual({
      nif: 'B12345674',
      nombre: 'IKATZ RESTAURACION SL',
      calle: 'Calle Mayor',
      numero: '12',
      codigo_postal: '28013',
      municipio: 'Madrid',
      provincia: 'Madrid',
    });
    const mia = await bar.leer<{ empresa: { id: string }; datosFiscales: { calle: string } }>(
      'mi_facturacion',
    );
    empresa = mia.empresa.id;
    expect(mia.datosFiscales.calle).toBe('Calle Mayor');
  });

  it('mudarse en la misma hacienda no obliga a contestar otra vez; a otra, sí', async () => {
    losDatos(
      await bar.api.ejecutar(await bar.enEstook(), 'contestar_donde_tributa', {
        en_sii: false,
        foral: 'no',
      }),
    );
    const foral = async () =>
      (
        await bar.comoDuena<{ foral: string | null }>(
          'select foral from estook.empresa where id = $1',
          [empresa],
        )
      )[0]?.foral;
    losDatos(
      await guardar({ empresa_id: empresa, codigo_postal: '08001', municipio: 'Barcelona' }),
    );
    expect(await foral()).toBe('no');
    losDatos(await guardar({ empresa_id: empresa, codigo_postal: '31001', municipio: 'Pamplona' }));
    expect(await foral()).toBeNull();
    expect(await laFicha()).toMatchObject({ codigo_postal: '31001', provincia: 'Navarra' });
    losDatos(await guardar({ empresa_id: empresa }));
  });

  it('la ficha de otra empresa de la cuenta no se pisa', async () => {
    await bar.comoDuena(
      "update estook.datos_fiscales set nif = 'B84935048', nombre = 'La que paga' where organizacion_id = $1",
      [organizacion],
    );
    losDatos(await guardar({ empresa_id: empresa, numero: '14' }));
    expect(await laFicha()).toMatchObject({ nombre: 'La que paga', numero: '12' });
    await bar.comoDuena(
      "update estook.datos_fiscales set nif = 'B12345674', nombre = 'IKATZ RESTAURACION SL' where organizacion_id = $1",
      [organizacion],
    );
    losDatos(await guardar({ empresa_id: empresa }));
  });

  it('con el alta hecha en Verifacti, el cambio le llega; si no contesta, no se guarda a medias', async () => {
    losDatos(
      await bar.api.ejecutar(await bar.enEstook(), 'contestar_donde_tributa', {
        en_sii: false,
        foral: 'no',
      }),
    );
    losDatos(
      await bar.api.ejecutar(await bar.enEstook(), 'poner_las_series', {
        ticket: 'T-IK',
        factura: 'F-IK',
        rectificativa: 'R-IK',
        otro_programa: false,
      }),
    );
    losDatos(await bar.api.ejecutar(await bar.enEstook(), 'dar_de_alta_en_verifacti', {}));
    losDatos(await guardar({ empresa_id: empresa, calle: 'Calle Nueva', numero: '3' }));
    expect(bar.verifacti.llamadas.at(-1)).toBe(
      'cambiar test B12345674 IKATZ RESTAURACION SL, Calle Nueva 3 28013',
    );
    vi.spyOn(bar.verifacti, 'cambiarLosDatos').mockRejectedValueOnce(
      new VerifactiNoContesta(null, 'TimeoutError'),
    );
    expect(elFallo(await guardar({ empresa_id: empresa, calle: 'Calle Perdida' }))).toBe(
      'verifacti_no_contesta',
    );
    expect(await laFicha()).toMatchObject({ calle: 'Calle Nueva' });
  });

  it('un cocinero ni la lee ni la cambia', async () => {
    expect(elFallo(await bar.api.consultar(await bar.api.entrar(MARCOS), 'mi_facturacion'))).toBe(
      'sin_permiso',
    );
    const visto = await bar.base.comoPersona(
      await bar.base.personaPorCorreo(MARCOS),
      async () => (await bar.base.bd.query('select * from estook.datos_fiscales')).rows.length,
    );
    expect(visto).toBe(0);
    await expect(
      bar.base.comoPersona(await bar.base.personaPorCorreo(MARCOS), () =>
        bar.base.bd.query(
          "insert into estook.datos_fiscales (organizacion_id, nif, nombre, calle, numero, codigo_postal, municipio, provincia) values ($1, 'B84935048', 'X', 'X', '1', '28013', 'Madrid', 'Madrid')",
          [organizacion],
        ),
      ),
    ).rejects.toThrow();
  });
});

describe('quién vende', () => {
  const quien = async () =>
    (
      await bar.comoDuena<{ nif: string }>('select nif from estook.quien_vende_en($1::uuid)', [
        bar.local,
      ])
    )[0]?.nif ?? null;

  it('la empresa del local y, sin ella, la ficha', async () => {
    expect(await quien()).toBe('B12345674');
    await enElLocal('empresa_id = null');
    expect(await quien()).toBe('B12345674');
  });

  it('con otra empresa en la cuenta, no se supone ninguna', async () => {
    await bar.comoDuena(
      "update estook.datos_fiscales set nif = 'B84935048' where organizacion_id = $1",
      [organizacion],
    );
    expect(await quien()).toBeNull();
    await bar.comoDuena(
      "update estook.datos_fiscales set nif = 'B12345674' where organizacion_id = $1",
      [organizacion],
    );
    await enElLocal('empresa_id = $2', [empresa]);
  });
});

describe('con la API desplegada antes de migrar (lección 225)', () => {
  it('sin la 0221, la facturación se lee y se guarda como hasta hoy', async () => {
    await bar.base.bd.exec(
      await readFile(
        new URL('../migraciones/0221_cada_dato_una_sola_vez.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    const mia = await bar.leer<{ empresa: { nif: string }; datosFiscales: unknown }>(
      'mi_facturacion',
    );
    expect(mia).toMatchObject({ empresa: { nif: 'B12345674' }, datosFiscales: null });
    losDatos(await guardar({ empresa_id: empresa, numero: '20' }));
    expect((await bar.leer<{ empresa: { numero: string } }>('mi_facturacion')).empresa.numero).toBe(
      '20',
    );
  });
});
