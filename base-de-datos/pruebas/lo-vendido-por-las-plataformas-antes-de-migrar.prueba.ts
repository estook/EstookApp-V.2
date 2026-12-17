import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { tokenDelAparato } from '@estook/dominio';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import {
  CLAVE_DE_GLOVO_DE_MENTIRA,
  glovoDeMentira,
  unPedidoDeGlovo,
} from '../../servidor/infraestructura/glovo-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/acceso.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { entrarFichando, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

vi.setConfig({ testTimeout: 30_000 });

/**
 * **Lo vendido por las plataformas antes de la 0169** (lección 225): Richi despliega la API y migra
 * después. En ese rato, lo de siempre no puede fallar: aceptar y cancelar un pedido de Glovo, cobrar,
 * el día de la Jornada y cerrar la caja. Sin la 0169, las plataformas no salen en el día (como antes).
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let barCentro: string;
let llaveDeLaCaja: string;
let codigo: string;
const ROSA = 'rosa@ejemplo.estook.com';
const { glovo } = glovoDeMentira();

const comoDuena = async <T>(texto: string, valores: unknown[] = []) =>
  (await base.bd.query<T>(texto, valores)).rows;

async function enLaCaja(): Promise<string> {
  const dentro = losDatos<{ turno: string }>(
    await entrarFichando(api, llaveDeLaCaja, base.pinDe(ROSA, 'bar-centro'), llaveDeLaCaja),
  );
  return tokenDelAparato(dentro.turno, llaveDeLaCaja);
}

async function avisar(tipo: 'pedido' | 'cancelado', cuerpo: unknown) {
  const q = { tokenDeSesion: null, correlacionId: crypto.randomUUID() };
  const recibido = await api.despachador.avisoDeGlovo(
    q,
    tipo,
    JSON.stringify(cuerpo),
    CLAVE_DE_GLOVO_DE_MENTIRA,
  );
  if (recibido.porAtender !== null) {
    await api.despachador.atenderElAvisoDeGlovo(q, recibido.porAtender);
  }
}

beforeAll(async () => {
  base = await levantarBase();
  const revertir = await readFile(
    new URL('../migraciones/0169_lo_vendido_por_las_plataformas.revertir.sql', import.meta.url),
    'utf8',
  );
  await base.bd.exec(revertir);
  api = montarLaApi(base.bd, { facturacion: verifactiDeMentira(), pdf: pdfDeMentira(), glovo });
  barCentro = await base.localPorCodigo('bar-centro');
  await comoDuena(
    `insert into estook.suscripcion (organizacion_id, estado, de_la_casa)
     select organizacion_id, 'activa', true from estook.local where id = $1
     on conflict (organizacion_id) do update set de_la_casa = true`,
    [barCentro],
  );
  const admin = losDatos<{ token: string }>(
    await api.ejecutar(null, 'entrar_en_admin', {
      correo: ADMIN_DE_EJEMPLO,
      contrasena: CLAVE_DE_EJEMPLO,
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'superar_doble_factor', {
      codigo: await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now())),
    }),
  );
  losDatos(
    await api.ejecutar(admin.token, 'admin_poner_la_empresa_de_pruebas', { local_id: barCentro }),
  );
  const rosa = await api.entrar(ROSA);
  losDatos(
    await api.ejecutar(rosa, 'poner_las_series', {
      ticket: 'T-AM',
      factura: 'F-AM',
      rectificativa: 'R-AM',
      otro_programa: false,
    }),
  );
  llaveDeLaCaja = losDatos<{ llave: string }>(
    await api.ejecutar(rosa, 'vincular_el_primer_aparato', {
      local_id: barCentro,
      funcion: 'caja',
      nombre: 'Caja 1',
      cajon_nuevo: 'Caja 1',
    }),
  ).llave;
  losDatos(
    await api.ejecutar(await enLaCaja(), 'abrir_caja', {
      turno_id: crypto.randomUUID(),
      contado: { '5000': 3 },
    }),
  );
  codigo = losDatos<{ codigo: string }>(
    await api.ejecutar(await enLaCaja(), 'conectar_glovo', {}),
  ).codigo;
}, 180_000);

afterAll(async () => {
  await base.cerrar();
});

describe('Lo vendido por las plataformas con la API desplegada antes de migrar', () => {
  it('la base de verdad no tiene la 0169', async () => {
    const { rows } = await base.bd.query<{ hay: boolean }>(
      `select to_regprocedure('estook.lo_de_las_plataformas(uuid, date, date)') is not null as hay`,
    );
    expect(rows[0]?.hay).toBe(false);
  });

  it('un pedido de Glovo se acepta y se cancela como siempre', async () => {
    await avisar('pedido', unPedidoDeGlovo('8001', codigo));
    await avisar('pedido', unPedidoDeGlovo('8002', codigo));
    for (const id of ['8001', '8002']) {
      losDatos(await api.ejecutar(await enLaCaja(), 'aceptar_pedido_de_glovo', { pedido_id: id }));
    }
    await avisar('cancelado', {
      order_id: 8002,
      store_id: codigo,
      cancel_reason: 'USER_ERROR',
      payment_strategy: 'PAY_PRODUCTS',
    });
    expect(
      await comoDuena(
        `select g.id, c.anulada_en is not null as anulada from estook.pedido_de_glovo g
           join estook.cuenta c on c.id = g.cuenta_id order by g.id`,
      ),
    ).toEqual([
      { id: '8001', anulada: false },
      { id: '8002', anulada: true },
    ]);
  });

  it('el día de la Jornada se lee, sin las plataformas, y la caja se cierra', async () => {
    const [{ fecha } = { fecha: '' }] = await comoDuena<{ fecha: string }>(
      `select to_char(((now() at time zone zona_horaria) - hora_de_corte::interval)::date,
                      'YYYY-MM-DD') as fecha
         from estook.local where id = $1`,
      [barCentro],
    );
    const dia = losDatos<{ total: number; vendido: number; plataformas: unknown[] }>(
      await api.consultar(await api.entrar(ROSA), 'un_dia_de_caja', { fecha }),
    );
    expect(dia.plataformas).toEqual([]);
    expect(dia.vendido).toBe(dia.total);
    const [turno] = await comoDuena<{ id: string }>(
      `select id from estook.turno_de_caja where local_id = $1 and cerrada_en is null`,
      [barCentro],
    );
    losDatos(
      await api.ejecutar(await enLaCaja(), 'cerrar_caja', {
        turno_id: turno?.id ?? '',
        contado: { '5000': 3 },
        datafono: null,
        para_manana: 15000,
      }),
    );
  });
});
