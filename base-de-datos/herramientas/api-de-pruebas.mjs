/**
 * La API de verdad, contra un Postgres efimero, para las pruebas de extremo a extremo.
 *
 *   pnpm api:pruebas
 *
 * ── Por que hace falta esto ──────────────────────────────────────────────────
 *
 * Hasta M3 las pruebas de extremo a extremo no necesitaban servidor: la
 * aplicacion se pintaba con un perfil de muestra elegido a mano. M4 tira ese
 * andamio, asi que **sin API no hay forma de entrar**, y sin entrar no se puede
 * comprobar ni una de las cosas que M3 dejo probadas.
 *
 * Las tres opciones eran: pedir Docker (que no todas las maquinas tienen, y una
 * prueba que solo corre en una maquina acaba sin correr en ninguna), apuntar a
 * Supabase (que dejaria las pruebas dependiendo de la red y escribiendo en la
 * base de datos de verdad), o esta: **la API entera, tal cual, contra PGlite**.
 *
 * Es la misma decision que ya se tomo para las pruebas de base de datos. Y lo
 * importante: **no es una imitacion de la API**. Es `crearApi(crearDespachador(…))`
 * con los mismos comandos, las mismas politicas de seguridad y las mismas
 * puertas. Lo unico distinto es donde vive el Postgres.
 *
 * ── El adaptador, que es lo unico raro de aqui ───────────────────────────────
 *
 * `servidor/infraestructura/postgres.ts` habla con `postgres.js`, que usa
 * plantillas etiquetadas; PGlite habla con texto y parametros numerados. Lo traduce
 * `el-sql-de-pglite.mjs`, el mismo de la bateria, que ademas **se porta como
 * `postgres.js` cuando una consulta falla** (leccion 225).
 *
 * ── Y por que vive aqui, al lado de `comprobar-api.mjs` ──────────────────────
 *
 * Porque `.npmrc` dice `node-linker=isolated`: «sin alzado de dependencias, una
 * app solo puede importar lo que declara». PGlite lo declara `base-de-datos`, asi
 * que este fichero tiene que estar aqui para poder importarlo. Hono y Zod los
 * declara `servidor`, y se resuelven dentro de sus propios ficheros.
 */
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { comoPostgres, elSqlDePglite } from './el-sql-de-pglite.mjs';
import { crearLaCola } from './la-cola-de-pglite.mjs';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearApi } from '../../servidor/api/index.ts';
import { crearDespachador } from '../../servidor/aplicacion/index.ts';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { callejeroDeMentira } from '../../servidor/infraestructura/cartociudad.ts';
import { lugaresDeMentira } from '../../servidor/infraestructura/google.ts';
import { correoEnMemoria } from '../../servidor/infraestructura/correo.ts';
import { identidadDeMentira } from '../../servidor/infraestructura/identidad-de-google.ts';
import { pagosDeMentira } from '../../servidor/infraestructura/pagos-de-mentira.ts';
import { pdfDeMentira } from '../../servidor/infraestructura/pdf.ts';
import { movilDeMentira } from '../../servidor/infraestructura/movil.ts';
import { alSegundoDeMentira } from '../../servidor/infraestructura/al-segundo.ts';
import { modeloDeMentira } from '../../servidor/ia/modelo.ts';
import { verifactiDeMentira } from '../../servidor/facturacion/verifacti-de-mentira.ts';
import { glovoDeMentira } from '../../servidor/infraestructura/glovo-de-mentira.ts';
import { uberDeMentira } from '../../servidor/infraestructura/uber-de-mentira.ts';
import {
  soloPorInternet,
  tapayaPorInternet,
} from '../../servidor/infraestructura/tapaya-de-mentira.ts';
import { laFirmaDelAviso } from '../../servidor/aplicacion/emitir.ts';
import { anotar, recordar } from '../../servidor/infraestructura/idempotencia.ts';
import { resolverLaSesion } from '../../servidor/infraestructura/quien-llama.ts';
import { claveDelPrecio } from '../../packages/dominio/src/suscripcion.ts';
import { sembrarAcceso } from '../semillas/acceso.ts';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const PUERTO = Number(process.env['PUERTO_API_DE_PRUEBAS'] ?? 5177);

// El mismo control que crea `migrar.mjs` antes de aplicar nada.
const CONTROL = `
  create schema if not exists estook;
  create table if not exists estook.migracion (
    numero integer primary key, nombre text not null,
    huella text not null, aplicada_en timestamptz not null default now()
  );
  alter table estook.migracion enable row level security;
`;

async function ficheros(carpeta, filtro) {
  const nombres = (await readdir(join(RAIZ, carpeta))).filter(filtro).sort();
  return Promise.all(nombres.map((n) => readFile(join(RAIZ, carpeta, n), 'utf8')));
}

const bd = new PGlite({ extensions: { pg_trgm, btree_gist } });
await bd.exec(CONTROL);
for (const sql of await ficheros(
  'migraciones',
  (f) => f.endsWith('.sql') && !f.endsWith('.revertir.sql'),
)) {
  await bd.exec(sql);
}
for (const sql of await ficheros('semillas', (f) => f.endsWith('.sql'))) await bd.exec(sql);

// Un mes de caja y de horas en Bar Centro, **solo si se pide**, para mirar las
// gráficas (0083). Ninguna prueba lo pide: dan por hecho un Bar Centro sin historia.
if (process.env['CON_HISTORIA'] === '1') {
  await bd.exec(await readFile(join(RAIZ, 'herramientas', 'historia-de-ejemplo.sql'), 'utf8'));
  console.log('Con la historia de ejemplo: un mes de caja y de horas en Bar Centro');
}

const acceso = await sembrarAcceso(
  async (consulta, parametros) => ({ rows: (await bd.query(consulta, parametros)).rows }),
  // PGlite otra vez: la base entera muere al parar el servidor.
  { donde: 'efimera' },
);

/**
 * Las peticiones, de una en una, porque PGlite es una sola conexión; y sin leer para un
 * navegador que ya se ha ido. El porqué de las dos cosas, en `la-cola-de-pglite.mjs`.
 */
const { deUnaEnUna, paraQuienLee } = crearLaCola();

const puertos = {
  enTransaccion(quien, hacer) {
    return deUnaEnUna(() => unaTransaccion(quien, hacer));
  },

  async recordar(contexto, clave, comando, entrada) {
    const recuerdo = await recordar(contexto.sql, clave, comando, entrada);
    return recuerdo.estado === 'repetida'
      ? { estado: 'repetida', respuesta: recuerdo.respuesta }
      : { estado: recuerdo.estado };
  },

  async anotar(contexto, clave, comando, entrada, respuesta) {
    const organizaciones = await contexto.sql`
      select organizacion_id from estook.organizaciones_visibles() limit 1
    `;
    const laOrganizacion = organizaciones[0]?.organizacion_id;
    if (!laOrganizacion) return;
    await anotar(
      contexto.sql,
      clave,
      comando,
      entrada,
      laOrganizacion,
      contexto.personaId,
      respuesta,
      200,
    );
  },
};

/** Los ficheros de M5, en memoria: mueren con el servidor, como la base. */
const almacen = almacenEnMemoria();

// Google de mentira (M7, entrega 5): la API de pruebas no tiene clave, y sin
// esto no se podría probar desde la pantalla buscar y elegir el local. Contesta
// siempre lo mismo y no sale a internet.
const google = lugaresDeMentira();
/** El callejero de las pruebas (0257): las calles de la maqueta, sin preguntar a nadie de fuera. */
const callejero = callejeroDeMentira();

// 0042 · el correo, en memoria, para que las pruebas de pantalla lean el código;
// y un Google de mentira, cuyo código dice quién es.
const correo = correoEnMemoria();
const identidadDeGoogle = identidadDeMentira();

// 0068 · los PDF, con un motor de mentira: no llama a Cloudflare, y guarda las páginas
// que le mandan. Para ver cómo queda un documento de verdad, `pnpm documentos:muestra`.
const pdf = pdfDeMentira();

// 0070 · los avisos al móvil, de mentira: guarda lo que se manda y no sale a internet.
const movil = movilDeMentira();

// 0073 · lo que llega al segundo en el chat, de mentira: guarda los toques.
const alSegundo = alSegundoDeMentira();

// 0097 · Fogón, de mentira: contesta sin llamar a ningún modelo y no gasta nada.
const fogon = modeloDeMentira();

// 0126 · Verifacti, de mentira: Hacienda conoce unos pocos NIF y la firma espera a firmarse.
const facturacion = verifactiDeMentira();

// 0184 · Glovo, de mentira: los pedidos se avisan con su clave de pruebas y apunta lo que se le dice.
const { glovo } = glovoDeMentira();

// 0183 · Uber Eats, de mentira: «entrar en Uber» vuelve al momento con un código de mentira, y
// los pedidos que se avisan firmados (con su secreto de pruebas) contestan el de la maqueta.
const { uber } = uberDeMentira({
  vuelta: `http://localhost:${PUERTO}/api/uber/vuelta`,
  tiendas: [
    {
      id: 'tienda-de-pruebas-centro',
      nombre: 'IKATZ Centro',
      calle: null,
      ciudad: null,
      codigoPostal: null,
    },
    {
      id: 'tienda-de-pruebas-norte',
      nombre: 'IKATZ Norte',
      calle: null,
      ciudad: null,
      codigoPostal: null,
    },
  ],
});
// 0267 · Tapaya, de mentira: cobra por internet en los locales que se le digan (`/api/pruebas/tapaya/`).
const tapaya = tapayaPorInternet();
const cuentasConTapaya = [];
// El secreto de los avisos: sin él no se aceptaría el que manda `/api/pruebas/hacienda`.
const SECRETO_DE_LOS_AVISOS = 'el-secreto-de-los-avisos-de-pruebas';
process.env['VERIFACTI_SECRETO_DE_LOS_AVISOS'] = SECRETO_DE_LOS_AVISOS;

/**
 * El Stripe de mentira (0048): guarda en memoria y avisa firmado, por el mismo
 * camino que Stripe. Su página de pago es `/api/pruebas/stripe/pagar`, más abajo.
 * La app vuelve a `localhost:5174/app/`, que es donde la sirven las pruebas: con su carpeta, como la de verdad. Sin ella
 * había un salto más, y Safari en Windows pierde lo de detrás de la `#` en el segundo.
 */
process.env['APP_URL'] = process.env['APP_URL'] ?? 'http://localhost:5174/app/';
const pagos = pagosDeMentira(`http://localhost:${PUERTO}/api`);

/**
 * Una transaccion, con el orden de la decision 0005 y el de `postgres.ts`:
 * disfraz, sesion, identidad. Cambiarlo aqui haria que las pruebas comprobaran
 * otra cosa distinta de lo que hace la API de verdad.
 */
async function unaTransaccion(quien, hacer) {
  await bd.exec('begin');
  let transaccion;
  try {
    // El disfraz y el hilo, juntos; y quién es, declarado al averiguarlo (0090).
    await bd.query(
      "select set_config('role', 'estook_api', true), set_config('estook.correlacion_id', $1, true)",
      [quien.correlacionId],
    );

    // Quién llama, con el mismo lector que la API de verdad (`quien-llama.ts`). Hasta
    // T1 esto era una copia a mano de la fila, y **una copia que se olvidó un campo
    // dejó escribir a una visita de demostración** (M5) y casi deja pasar una sesión
    // de la app al admin (0041). Con el token de Estook TPV eran seis copias: ahora,
    // ninguna.
    const sesion =
      quien.tokenDeSesion === null
        ? null
        : await resolverLaSesion(
            async (texto, valores) => (await bd.query(texto, [...valores])).rows,
            quien.tokenDeSesion,
          );

    if (sesion === null) await bd.query("select set_config('estook.persona_id', '', true)");

    // El `sql` de la transacción, que se porta como `postgres.js` (lección 225).
    transaccion = elSqlDePglite(bd);
    const salida = await hacer({
      sql: transaccion.sql,
      personaId: sesion?.personaId ?? null,
      sesion,
      // El almacen de M5, en memoria: la API de pruebas no tiene credenciales de
      // Supabase, y sin puerto no se podria probar el alta con su logo.
      almacen,
      google,
      callejero,
      correo,
      identidadDeGoogle,
      pagos,
      pdf,
      movil,
      alSegundo,
      fogon,
      facturacion,
      uber,
      glovo,
      cobroConTarjeta: soloPorInternet(tapaya.porInternet, cuentasConTapaya),
      correlacionId: quien.correlacionId,
      desde: quien.desde ?? null,
      ahora: new Date(Date.now()),
    });

    // Como `postgres.js`: una consulta que falló fuera de un punto de guardado tira la
    // transacción entera, aunque el código la recogiera.
    const sinRecoger = transaccion.sinRecoger();
    if (sinRecoger !== null) throw sinRecoger.fallo;

    await bd.exec('commit');
    return salida;
  } catch (fallo) {
    await bd.exec('rollback');
    throw comoPostgres(fallo, transaccion?.sinRecoger() ?? null);
  }
}

const api = crearApi(crearDespachador(puertos));

// Los avisos del Stripe de mentira entran por la puerta de verdad, firmados.
pagos.enganchar((cuerpo, firma) =>
  api.fetch(
    new Request(`http://localhost:${PUERTO}/api/stripe/aviso`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'stripe-signature': firma },
      body: cuerpo,
    }),
  ),
);

/** La organización que lleva alguien, por su correo: para que una prueba haga fallar su cobro. */
async function laOrganizacionDe(correoDeQuien) {
  const { rows } = await deUnaEnUna(() =>
    bd.query(
      `select m.organizacion_id from estook.membresia m join estook.persona p on p.id = m.persona_id
        where p.correo = $1 and m.rol = 'direccion' order by m.desde desc limit 1`,
      [correoDeQuien.toLowerCase()],
    ),
  );
  return rows[0]?.organizacion_id ?? null;
}

// ── El cuaderno de a bordo: qué operación llama alguien, y con qué resultado ──
//
// «Una consulta que ninguna prueba llama es una consulta rota que todavía no
//  sabes que lo está» (ESTADO, cómo trabajamos). La pantalla «Hoy» de M6 estaba
// escrita, registrada en el catálogo, llamada desde la pantalla y devolviendo un
// 500 a todo el mundo desde el primer día. Eso salió de casualidad, leyendo los
// errores que la API escupía mientras corrían OTRAS pruebas.
//
// Contar los nombres a mano no vale: las pruebas de extremo a extremo pulsan
// botones, y el nombre del comando no aparece por ningún lado. La única forma de
// saber qué se ha llamado de verdad es apuntarlo aquí, mientras corre.
//
// Se escribe el fichero en cada petición, y no al terminar, porque a este
// servidor lo mata Playwright con una señal: un `beforeExit` no llegaría nunca.
const CUADERNO = new URL('../../pruebas/.cobertura-del-catalogo.json', import.meta.url);
const llamadas = new Map();

function apuntar(camino, estado) {
  const trozos = (camino.split('?')[0] ?? '').split('/').filter(Boolean);
  const i = trozos.findIndex((t) => t === 'consultas' || t === 'comandos');
  if (i < 0) return;

  const que = trozos[i] === 'consultas' ? 'consulta' : 'comando';
  const clave = que + ':' + (trozos[i + 1] ?? '');

  const antes = llamadas.get(clave) ?? { veces: 0, bien: 0, mal: 0 };
  antes.veces += 1;
  if (estado < 400) antes.bien += 1;
  else antes.mal += 1;
  llamadas.set(clave, antes);

  try {
    writeFileSync(CUADERNO, JSON.stringify(Object.fromEntries(llamadas), null, 2));
  } catch {
    // Si no se puede escribir, las pruebas siguen. La cobertura es información,
    // no una condición para que el servidor funcione.
  }
}

const servidor = createServer((peticion, respuesta) => {
  const cuerpo = [];
  peticion.on('data', (trozo) => cuerpo.push(trozo));
  peticion.on('end', () => {
    const url = `http://localhost:${PUERTO}${peticion.url ?? '/'}`;

    // 0042 · el último correo mandado a una dirección, para que las pruebas de
    // pantalla lean el código como lo leería una persona en su bandeja. **Solo
    // existe en esta API de pruebas**: la de verdad manda los correos por Resend y
    // no guarda ninguno.
    const pedido = new URL(url);

    // 0048 · el Stripe de mentira: abrir su página de pago es pagar, y vuelve a la
    // app como vuelve Stripe. Y lo que en Stripe pasa solo: un cobro que falla, uno
    // que entra. **Solo existe aquí.**
    if (pedido.pathname.startsWith('/api/pruebas/stripe/')) {
      const que = pedido.pathname.slice('/api/pruebas/stripe/'.length);
      const hecho = (async () => {
        if (que === 'pagar') {
          return { a: await pagos.pagar(pedido.searchParams.get('sesion') ?? '') };
        }
        if (que === 'portal') return { a: pedido.searchParams.get('vuelta') ?? '/' };
        const organizacion = await laOrganizacionDe(pedido.searchParams.get('correo') ?? '');
        if (organizacion === null) throw new Error('Nadie lleva una cuenta con ese correo.');
        if (que === 'fallar') await pagos.fallarElCobro(organizacion);
        else if (que === 'cobrar') await pagos.cobrar(organizacion);
        // 0223 · El banco rechaza, o vuelve a aprobar, lo que se cobra al cambiar.
        else if (que === 'tarjeta')
          pagos.laTarjetaPasa(organizacion, pedido.searchParams.get('pasa') === 'si');
        // A4 (0077) · devolver parte de lo último cobrado.
        else if (que === 'devolver')
          await pagos.devolver(organizacion, Number(pedido.searchParams.get('centimos') ?? 0));
        // 0160 · Esencial está «próximamente» y no se contrata: una cuenta Esencial de las
        // pruebas es **la de un cliente de antes**. Stripe le cambia el precio y avisa, como
        // en producción, y el aviso pone el plan.
        else if (que === 'plan') {
          const plan = pedido.searchParams.get('plan') ?? 'esencial';
          const { rows } = await deUnaEnUna(() =>
            bd.query(
              `select stripe_suscripcion, coalesce(locales_pagados, 1) as locales
                 from estook.suscripcion where organizacion_id = $1`,
              [organizacion],
            ),
          );
          const fila = rows[0];
          if (fila?.stripe_suscripcion == null) throw new Error('Esa cuenta todavía no paga.');
          const intervalo = pedido.searchParams.get('intervalo') ?? 'mes';
          await pagos.cambiarSuscripcion(fila.stripe_suscripcion, {
            precio: `price_${claveDelPrecio(plan, intervalo, Number(fila.locales))}`,
            sinCobrar: true,
          });
        } else throw new Error(`No sé hacer «${que}».`);
        return { a: null };
      })();
      hecho
        .then(({ a }) => {
          if (a === null) {
            respuesta.writeHead(200, { 'content-type': 'application/json' });
            respuesta.end('{"datos":{"hecho":true}}');
          } else {
            respuesta.writeHead(302, { location: a });
            respuesta.end();
          }
        })
        .catch((fallo) => {
          respuesta.writeHead(400, { 'content-type': 'application/json' });
          respuesta.end(
            JSON.stringify({ error: { codigo: 'faltan_datos', quePasa: String(fallo) } }),
          );
        });
      return;
    }

    // 0267 · El Tapaya de mentira: dar de alta un local ya aprobado, y pagar en su página. **Solo existe aquí.**
    if (pedido.pathname.startsWith('/api/pruebas/tapaya/')) {
      const que = pedido.pathname.slice('/api/pruebas/tapaya/'.length);
      const hecho = (async () => {
        if (que === 'aprobar') {
          const { rows } = await deUnaEnUna(() =>
            bd.query(
              `with el as (
                 select l.id, l.organizacion_id, o.codigo,
                        (select m.persona_id from estook.membresia m
                          where m.organizacion_id = o.id limit 1) as persona
                   from estook.local l join estook.organizacion o on o.id = l.organizacion_id
                  where l.direccion_de_la_carta = $1
               ), alta as (
                 insert into estook.cobro_con_tarjeta
                   (local_id, organizacion_id, estado, tapaya_comercio, entorno, empezado_por, internet,
                    activado_en)
                 select id, organizacion_id, 'activado', 'comercio-' || id, 'pruebas', persona, 'activado',
                        now()
                   from el
               ) select codigo from el`,
              [pedido.searchParams.get('direccion') ?? ''],
            ),
          );
          if (rows[0] === undefined) throw new Error('No hay ningún local con esa dirección.');
          cuentasConTapaya.push(rows[0].codigo);
          return {};
        }
        const id = pedido.searchParams.get('pedido') ?? '';
        const suyo = tapaya.elDe(id);
        if (que === 'pagar') tapaya.paga(id);
        else if (que !== 'mirar') throw new Error(`No sé hacer «${que}».`);
        return {
          estado: suyo.estado,
          cobrado: suyo.cobrado,
          devuelto: suyo.devuelto,
          vuelve: suyo.que.vuelve,
          noPaga: suyo.que.noPaga,
        };
      })();
      hecho
        .then((datos) => {
          respuesta.writeHead(200, { 'content-type': 'application/json' });
          respuesta.end(JSON.stringify({ datos }));
        })
        .catch((fallo) => {
          respuesta.writeHead(400, { 'content-type': 'application/json' });
          respuesta.end(JSON.stringify({ error: String(fallo) }));
        });
      return;
    }

    // 0097 · Fogón encendido para la organización de una persona (y el general, que
    // sin él nadie lo tiene), sin pasar por el admin, que pide su segundo factor. Solo
    // esa organización: las demás pruebas, que corren a la vez, lo siguen viendo apagado.
    // **Solo existe aquí.**
    if (pedido.pathname === '/api/pruebas/fogon') {
      const encendido = pedido.searchParams.get('encendido') === '1';
      const correo = (pedido.searchParams.get('correo') ?? '').toLowerCase();
      // En la cola, como todo: con una sola conexión, escribir fuera de ella se colaba en
      // la transacción de otra petición, con su disfraz de la app, y no se guardaba.
      deUnaEnUna(async () => {
        await bd.query('update plataforma.fogon set encendido = true where unica and $1', [
          encendido,
        ]);
        await bd.query(
          `insert into plataforma.fogon_del_cliente (organizacion_id, encendido)
           select distinct m.organizacion_id, $1::boolean
             from estook.membresia m join estook.persona p on p.id = m.persona_id
            where lower(p.correo) = $2
           on conflict (organizacion_id) do update set encendido = excluded.encendido`,
          [encendido, correo],
        );
      })
        .then(() => {
          respuesta.writeHead(200, { 'content-type': 'application/json' });
          respuesta.end(JSON.stringify({ encendido }));
        })
        .catch((fallo) => {
          respuesta.writeHead(500, { 'content-type': 'application/json' });
          respuesta.end(JSON.stringify({ error: String(fallo) }));
        });
      return;
    }

    // 0140 · lo que dice Hacienda de un documento, **por el mismo camino que de verdad**: un aviso
    // firmado de Verifacti. Sin esto, en la pantalla no se podría ver nunca un «Correcto», un
    // rechazo ni una anulación. **Solo existe aquí.**
    if (pedido.pathname === '/api/pruebas/hacienda') {
      const numero = pedido.searchParams.get('numero') ?? '';
      const operacion = pedido.searchParams.get('operacion') ?? 'Alta';
      const estado = pedido.searchParams.get('estado') ?? 'Correcto';
      const mensaje = pedido.searchParams.get('mensaje');
      const registro = facturacion.registros.findLast(
        (r) => `${r.serie}${r.numero}` === numero && r.operacion === operacion,
      );
      if (registro === undefined) {
        respuesta.writeHead(404, { 'content-type': 'application/json' });
        respuesta.end(JSON.stringify({ error: `Verifacti no tiene ${operacion} de ${numero}` }));
        return;
      }
      facturacion.decirHacienda(
        registro.uuid,
        estado,
        mensaje === null ? undefined : '1100',
        mensaje ?? undefined,
      );
      const aviso = JSON.stringify([
        {
          uuid: registro.uuid,
          estado,
          ...(mensaje === null ? {} : { codigo_error: '1100', mensaje_error: mensaje }),
        },
      ]);
      laFirmaDelAviso(aviso, SECRETO_DE_LOS_AVISOS)
        .then((firma) =>
          api.fetch(
            new Request(`http://localhost:${PUERTO}/api/avisos/verifacti`, {
              method: 'POST',
              headers: {
                'x-webhook-signature': firma,
                'x-webhook-id': crypto.randomUUID(),
                'content-type': 'application/json',
              },
              body: aviso,
            }),
          ),
        )
        .then(async (salida) => {
          respuesta.writeHead(salida.status, { 'content-type': 'application/json' });
          respuesta.end(await salida.text());
        })
        .catch((fallo) => {
          respuesta.writeHead(500, { 'content-type': 'application/json' });
          respuesta.end(JSON.stringify({ error: String(fallo) }));
        });
      return;
    }

    if (pedido.pathname === '/api/pruebas/ultimo-correo') {
      const para = (pedido.searchParams.get('para') ?? '').toLowerCase();
      const ultimo = [...correo.mandados].reverse().find((c) => c.para === para) ?? null;
      respuesta.writeHead(ultimo ? 200 : 404, { 'content-type': 'application/json' });
      respuesta.end(JSON.stringify(ultimo));
      return;
    }

    const entrada = new Request(url, {
      method: peticion.method,
      headers: peticion.headers,
      ...(peticion.method === 'GET' || peticion.method === 'HEAD'
        ? {}
        : { body: Buffer.concat(cuerpo) }),
    });

    // Si el navegador corta una lectura (ha abierto otra pantalla), no se lee para nadie.
    const seHaIdo = () => respuesta.destroyed && !respuesta.writableEnded;
    const atender = () => api.fetch(entrada);
    const esLectura = pedido.pathname.includes('/consultas/');

    Promise.resolve(esLectura ? paraQuienLee(seHaIdo, atender) : atender())
      .then(async (salida) => {
        apuntar(peticion.url ?? '/', salida.status);
        respuesta.writeHead(salida.status, Object.fromEntries(salida.headers));
        respuesta.end(Buffer.from(await salida.arrayBuffer()));
      })
      .catch((fallo) => {
        apuntar(peticion.url ?? '/', 500);
        respuesta.writeHead(500, { 'content-type': 'application/json' });
        respuesta.end(
          JSON.stringify({ error: { codigo: 'fallo_nuestro', quePasa: String(fallo) } }),
        );
      });
  });
});

/**
 * Que no se cierre la conexion por debajo de quien la esta usando.
 *
 * Node cierra las conexiones **reutilizables** a los cinco segundos de estar
 * quietas. Y aqui estan quietas mucho: las peticiones van de una en una porque
 * PGlite es una sola conexion, asi que con las pruebas en paralelo hay clientes
 * esperando su turno con el socket abierto y sin mandar nada.
 *
 * Cuando les toca, mandan por un socket que el servidor acaba de cerrar y se
 * llevan un `ECONNRESET` — que en la prueba sale como «no se ha podido entrar» o
 * como un tiempo agotado, sin nada que ver con lo que se estaba probando. Es un
 * rojo del banco de pruebas disfrazado de rojo del producto, que es la peor clase.
 *
 * Dos minutos, muy por encima de lo que cualquier cliente aguanta, y las
 * cabeceras un poco mas para que el cierre lo decida siempre el cliente.
 */
servidor.keepAliveTimeout = 120_000;
servidor.headersTimeout = 125_000;

/**
 * Y si un cliente se va a mitad, se le contesta y se sigue.
 *
 * Recargar una pagina corta las peticiones que estuvieran en vuelo. Sin esto,
 * Node responde a esos sockets rotos por su cuenta y ademas puede tumbar el
 * proceso con un error sin capturar, que se lleva por delante **toda** la tanda.
 */
servidor.on('clientError', (_fallo, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  else socket.destroy();
});

servidor.listen(PUERTO, () => {
  console.log(`API de pruebas en http://localhost:${PUERTO}`);
  console.log(`  contrasena de las personas de ejemplo: «estook en desarrollo»`);
  for (const { correo, local, pin } of acceso.pines) {
    console.log(`  PIN ${pin}  ${correo.split('@')[0]} en ${local}`);
  }
});
