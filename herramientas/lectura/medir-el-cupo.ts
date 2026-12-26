/**
 * Lo que cuestan de verdad las 120 fotos y las 30 preguntas del plan de gestión (0231).
 *
 *   node --experimental-strip-types herramientas/lectura/medir-el-cupo.ts
 *
 * **Gasta dinero de verdad** (unos 5 céntimos): hace falta `AI_API_KEY`, en el entorno o en
 * `.env.local`, y no la corre ninguna prueba. Va por el mismo camino que la app, con su base de usar y
 * tirar, y lee lo que queda apuntado en `llamada_a_fogon`. **Si se cambia de modelo, se pasa antes**: el
 * tope de 0,50 € está hecho para el de hoy.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { CUPO_DE_GESTION } from '../../packages/dominio/src/index.ts';
import { modeloDeAnthropic } from '../../servidor/ia/modelo.ts';
import { levantarBase } from '../../base-de-datos/pruebas/entorno.ts';
import { losDatos, montarLaApi } from '../../base-de-datos/pruebas/despachador.ts';
import { lasFotos } from './dibujar.ts';
import { PAPELES } from './papeles.ts';

const PREGUNTAS = [
  '¿Qué tengo que atender hoy?',
  '¿Qué plato me deja más dinero y cuál menos?',
  'Se me ha acabado el tomate y tengo quince reservas esta noche. ¿Qué hago?',
  '¿Cuánto he gastado en género este mes y con qué proveedor?',
  'Dame ideas para un menú del día de esta semana con lo que tengo en cámara.',
];

function laClave(): string | undefined {
  const fichero = join(import.meta.dirname, '..', '..', '.env.local');
  if (process.env['AI_API_KEY'] !== undefined || !existsSync(fichero))
    return process.env['AI_API_KEY'];
  return /^AI_API_KEY=(.+)$/m.exec(readFileSync(fichero, 'utf8'))?.[1];
}

const modelo = modeloDeAnthropic(laClave());
if (modelo === null) throw new Error('Falta AI_API_KEY.');

const base = await levantarBase();
const navegador = await chromium.launch();
try {
  const api = montarLaApi(base.bd, { fogon: modelo });
  const rosa = await api.entrar('rosa@ejemplo.estook.com');
  await base.bd.query('update plataforma.fogon set encendido = true where unica');
  await base.bd.query(
    `insert into plataforma.fogon_del_cliente (organizacion_id, encendido)
     select distinct organizacion_id, true from estook.local
     on conflict (organizacion_id) do update set encendido = true`,
  );
  // Sin el tope del día de la cuenta de ejemplo: aquí se mide, no se limita.
  await base.bd.query(
    `update estook.suscripcion s set plan = 'gestion', estado = 'activa', de_la_casa = false
       from estook.local l where l.codigo = 'bar-centro' and s.organizacion_id = l.organizacion_id`,
  );
  await base.bd.query('update estook.organizacion set es_ejemplo = false');

  const deUnaVez = async (que: string, veces: (() => Promise<unknown>)[]) => {
    await base.bd.query('truncate estook.llamada_a_fogon');
    const salen = await Promise.allSettled(veces.map(async (una) => una()));
    for (const sale of salen) {
      if (sale.status === 'rejected') console.warn(`  ✗ ${String(sale.reason).slice(0, 200)}`);
    }
    const { rows } = await base.bd.query<{ n: number; media: number; mas: number; modelo: string }>(
      `select sum(greatest(1, fotos))::int as n, sum(coste_micro_euros)::float8 / sum(greatest(1, fotos)) as media,
              max(coste_micro_euros::float8 / greatest(1, fotos)) as mas,
              string_agg(distinct modelo, ', ') as modelo from estook.llamada_a_fogon`,
    );
    const { n = 0, media = 0, mas = 0, modelo: cual = '' } = rows[0] ?? {};
    console.warn(
      `${que}: ${String(n)} · media ${(media / 10_000).toFixed(3)} céntimos · la que más ${(mas / 10_000).toFixed(3)} · ${cual}`,
    );
    return { media, mas };
  };

  const papeles = PAPELES.filter((p) => p.tipo !== 'otro');
  const fotos = await Promise.all(papeles.map((p) => lasFotos(navegador, p, 2300)));
  const enFoto = (base64: string) => ({ tipo: 'image/jpeg', base64 });
  // Un albarán de tres hojas cuenta tres fotos: se mide por foto, también lo que cuesta.
  const albaranes = await deUnaVez(
    'Albaranes, por foto',
    fotos.map(
      (hojas) => async () =>
        losDatos(await api.ejecutar(rosa, 'leer_albaran_con_fogon', { fotos: hojas.map(enFoto) })),
    ),
  );

  const cierres = await deUnaVez(
    'Totales del día, por foto',
    [2541, 987.4, 6120.55].map((total) => async () => {
      const pagina = await navegador.newPage({ viewport: { width: 760, height: 1500 } });
      await pagina.setContent(
        `<div style="font:26px 'Courier New';padding:50px;background:#eceae4"><center><b>BAR DE MENTIRA</b><br>INFORME Z Nº 412<br>26/12/2026 00:41</center><br>${['BEBIDAS', 'COMIDA', 'CAFÉS', 'POSTRES'].map((f, i) => `${f} ........ ${((total * (4 - i)) / 10).toFixed(2)}<br>`).join('')}<br>EFECTIVO ....... ${(total * 0.24).toFixed(2)}<br>TARJETA ........ ${(total * 0.76).toFixed(2)}<br>TICKETS ........ 74<br><br><b>TOTAL ......... ${total.toFixed(2)} €</b></div>`,
      );
      const foto = await pagina.screenshot({ type: 'jpeg', quality: 85, fullPage: true });
      losDatos(
        await api.ejecutar(rosa, 'leer_el_cierre_con_fogon', {
          foto: enFoto(foto.toString('base64')),
        }),
      );
    }),
  );
  const preguntas = await deUnaVez(
    'Preguntas',
    PREGUNTAS.map((pregunta) => async () => {
      losDatos(await api.ejecutar(rosa, 'preguntar_a_fogon', { pregunta, donde: '' }));
    }),
  );

  // Un mes: un total cada día, y el resto de las fotos, de albaranes.
  const mes = (cual: 'media' | 'mas') =>
    (30 * cierres[cual] +
      (CUPO_DE_GESTION.fotos - 30) * albaranes[cual] +
      CUPO_DE_GESTION.preguntas * preguntas[cual]) /
    1_000_000;
  console.warn(
    `\nUn mes entero: ${mes('media').toFixed(2)} € de media · ${mes('mas').toFixed(2)} € si todas fueran como la más cara · tope ${(CUPO_DE_GESTION.microEuros / 1_000_000).toFixed(2)} €`,
  );
} finally {
  await navegador.close();
  await base.cerrar();
}
