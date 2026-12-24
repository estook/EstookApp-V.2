/**
 * Mandar y marchar la misma mesa **desde dos aparatos en el mismo instante** (0215).
 *
 * PGlite es una sola conexión y atiende de uno en uno, así que ahí esto no se puede ver. Corre en
 * GitHub, en «Migraciones reversibles», contra un PostgreSQL recién hecho y con las personas de
 * ejemplo. **Nunca contra una base que no esté en este ordenador**: vincula aparatos y vende.
 */
import postgres from 'postgres';
import { tokenDelAparato } from '../../packages/dominio/src/index.ts';
import { huellaDeToken } from '../../servidor/dominio/secretos.ts';
import { api } from '../../servidor/index.ts';
import { CLAVE_DE_EJEMPLO } from '../semillas/claves-de-ejemplo.ts';

const url = process.env['DATABASE_URL'] ?? '';
const enCasa = ['localhost', '127.0.0.1'].includes(URL.canParse(url) ? new URL(url).hostname : '');
if (!enCasa) {
  console.error('Esto solo se pasa contra un PostgreSQL de este ordenador.');
  process.exit(1);
}

const VUELTAS = 25;
const sql = postgres(url, { ssl: false, max: 1, onnotice: () => {} });
let mal = 0;

async function pedir(nombre, entrada, token, clave = crypto.randomUUID()) {
  const respuesta = await api.fetch(
    new Request(`http://localhost/api/v1/comandos/${nombre}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-idempotencia': clave,
        ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(entrada),
    }),
  );
  return respuesta.json();
}

async function bien(nombre, entrada, token) {
  const r = await pedir(nombre, entrada, token);
  if (r.error !== undefined) throw new Error(`${nombre}: ${JSON.stringify(r.error)}`);
  return r.datos;
}

/** Un aparato con alguien dentro, directo a las tablas: aquí no se prueba la puerta. */
async function dentroDe(funcion, nombre, correo) {
  const llave = `prueba-${crypto.randomUUID()}`;
  const turno = `turno-${crypto.randomUUID()}`;
  await sql`
    with l as (
      select id from estook.local where codigo = 'bar-centro'
    ), c as (
      insert into estook.cajon (local_id, nombre)
      select id, ${`Cajón ${crypto.randomUUID().slice(0, 8)}`} from l where ${funcion} = 'caja'
      returning id
    ), t as (
      insert into estook.terminal (local_id, nombre, funcion, huella, cajon_id)
      select l.id, ${nombre}, ${funcion}, ${await huellaDeToken(llave)}, (select id from c) from l
      returning id, local_id
    )
    insert into estook.turno_del_operador (terminal_id, persona_id, local_id, huella)
    select t.id, p.id, t.local_id, ${await huellaDeToken(turno)}
      from t, estook.persona p where p.correo = ${correo}
  `;
  return tokenDelAparato(turno, llave);
}

function apuntar(que, cuantos, debian) {
  const va = cuantos === debian;
  if (!va) mal += 1;
  console.log(`  ${va ? 'OK  ' : 'MAL '} ${que}: ${cuantos} de ${debian}`);
}

/** Cuántas veces ha salido cada plato por la impresora, contando el papel entero. */
async function enElPapel(cuentaId, nombre) {
  const papeles = await sql`
    select papel::text as papel from estook.trabajo_de_impresion where cuenta_id = ${cuentaId}
  `;
  return papeles.reduce((n, p) => n + p.papel.split(nombre).length - 1, 0);
}

try {
  console.log(`Dos aparatos con la misma mesa, ${VUELTAS} veces\n`);
  const caja = await dentroDe('caja', 'La caja de la prueba', 'rosa@ejemplo.estook.com');
  const uno = await dentroDe('comandero', 'Un comandero', 'sara@ejemplo.estook.com');
  const otro = await dentroDe('comandero', 'Otro comandero', 'rosa@ejemplo.estook.com');

  const { token: rosa } = await bien('entrar', {
    correo: 'rosa@ejemplo.estook.com',
    contrasena: CLAVE_DE_EJEMPLO,
  });
  const { seccionId } = await bien('crear_seccion', { nombre: `A la vez ${Date.now()}` }, rosa);
  const { creados } = await bien(
    'crear_platos',
    {
      seccion_id: seccionId,
      platos: ['Croquetas', 'Ensalada', 'Entrecot'].map((nombre) => ({
        nombre: `${nombre} de prueba`,
        precio_centimos: 900,
      })),
    },
    rosa,
  );
  const [croquetas, ensalada, entrecot] = creados.map((c) => c.platoId);
  await bien(
    'guardar_impresora',
    {
      nombre: `Cocina ${Date.now()}`,
      modelo: 'Epson TM-T20III',
      direccion: '192.168.1.50:9100',
      imprime: ['cocina'],
      tiene_cajon: false,
    },
    caja,
  );
  await bien(
    'guardar_la_cocina_y_la_barra',
    {
      aviso_min: 10,
      tarde_min: 20,
      suena: true,
      cocina_sale_en: 'papel',
      barra_sale_en: 'pantalla',
    },
    caja,
  );
  const { zonaId } = await bien('crear_zona_de_sala', { nombre: `Zona ${Date.now()}` }, caja);
  const plato = (platoId, pase) => ({ id: crypto.randomUUID(), plato_id: platoId, pase });

  const veces = { junto: 0, suyo: 0, repetido: 0, marcha: 0, perdido: 0 };
  for (let vuelta = 0; vuelta < VUELTAS; vuelta += 1) {
    const { mesaId } = await bien('crear_mesa', { zona_id: zonaId, plazas: 4 }, caja);
    const cuentaId = crypto.randomUUID();
    await bien('abrir_mesa', { cuenta_id: cuentaId, mesa_id: mesaId, personas: 2 }, uno);
    // Lo que ya estaba apuntado en la mesa lo mandan los dos; cada uno, además, lo suyo.
    await bien('pedir', { cuenta_id: cuentaId, platos: [plato(croquetas, 1)] }, uno);
    const clave = crypto.randomUUID();
    const loDeUno = { cuenta_id: cuentaId, platos: [plato(ensalada, 1)] };
    await Promise.all([
      pedir('mandar_a_cocina', loDeUno, uno, clave),
      // El mismo envío otra vez, sin haber recibido la respuesta.
      pedir('mandar_a_cocina', loDeUno, uno, clave),
      pedir('mandar_a_cocina', { cuenta_id: cuentaId, platos: [plato(entrecot, 2)] }, otro),
    ]);
    veces.junto += await enElPapel(cuentaId, 'Croquetas de prueba');
    veces.repetido += await enElPapel(cuentaId, 'Ensalada de prueba');
    veces.suyo += await enElPapel(cuentaId, 'Entrecot de prueba');

    const marchas = await Promise.all([
      pedir('marchar', { cuenta_id: cuentaId, pase: 2 }, uno),
      pedir('marchar', { cuenta_id: cuentaId, pase: 2 }, otro),
    ]);
    veces.marcha += await enElPapel(cuentaId, 'MARCHA P2');
    // A quien llega segundo se le dice que ya estaba, no que haya fallado.
    if (marchas.some((m) => m.error !== undefined && m.error.detalle?.yaMarchado !== true)) {
      mal += 1;
      console.log('  MAL  marchar a la vez:', JSON.stringify(marchas.map((m) => m.error)));
    }

    // Juntar mientras otro manda: el plato acaba en la mesa que queda, o vuelve a quien lo mandó.
    const { mesaId: otraMesa } = await bien('crear_mesa', { zona_id: zonaId, plazas: 4 }, caja);
    const otraCuenta = crypto.randomUUID();
    await bien('abrir_mesa', { cuenta_id: otraCuenta, mesa_id: otraMesa, personas: 2 }, otro);
    const [, tarde] = await Promise.all([
      pedir('juntar_mesas', { cuenta_id: cuentaId, con: otraCuenta }, uno),
      pedir('mandar_a_cocina', { cuenta_id: otraCuenta, platos: [plato(ensalada, 1)] }, otro),
    ]);
    const [{ n }] = await sql`
      select count(*)::int as n from estook.linea_de_cuenta where cuenta_id = ${otraCuenta}
    `;
    if (tarde.error === undefined && n > 0) veces.perdido += 1;
  }
  apuntar('lo que los dos mandaron, en papel una vez', veces.junto, VUELTAS);
  apuntar('el envío repetido, en papel una vez', veces.repetido, VUELTAS);
  apuntar('lo del segundo camarero, en papel una vez', veces.suyo, VUELTAS);
  apuntar('la marcha, en papel una vez', veces.marcha, VUELTAS);
  apuntar('platos que se quedan en una mesa ya juntada', veces.perdido, 0);
} finally {
  await sql.end();
}

console.log(mal === 0 ? '\nNada sale dos veces.' : `\n${mal} cosa(s) mal.`);
process.exit(mal === 0 ? 0 : 1);
