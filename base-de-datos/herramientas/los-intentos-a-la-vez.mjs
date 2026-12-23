/**
 * Los topes de intentos, **con treinta a la vez** (0208).
 *
 * PGlite es una sola conexión y atiende de uno en uno, así que ahí esto no se puede ver. Corre en
 * GitHub, en «Migraciones reversibles», contra un PostgreSQL recién hecho y con las personas de
 * ejemplo. **Nunca contra una base que no esté en este ordenador**: para cuentas y aparatos.
 */
import postgres from 'postgres';
import { derivar, huellaDeToken } from '../../servidor/dominio/secretos.ts';
import { codigoEn } from '../../servidor/dominio/doble-factor.ts';
import { api } from '../../servidor/index.ts';
import {
  ADMIN_DE_EJEMPLO,
  CLAVE_DE_EJEMPLO,
  SECRETO_DEL_ADMIN_DE_EJEMPLO,
} from '../semillas/claves-de-ejemplo.ts';

const url = process.env['DATABASE_URL'] ?? '';
const enCasa = ['localhost', '127.0.0.1'].includes(URL.canParse(url) ? new URL(url).hostname : '');
if (!enCasa) {
  console.error('Esto solo se pasa contra un PostgreSQL de este ordenador.');
  process.exit(1);
}

const A_LA_VEZ = 30;
const sql = postgres(url, { ssl: false, max: 1, onnotice: () => {} });
let mal = 0;

async function pedir(nombre, entrada, token) {
  const respuesta = await api.fetch(
    new Request(`http://localhost/api/v1/comandos/${nombre}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-idempotencia': crypto.randomUUID(),
        ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(entrada),
    }),
  );
  return respuesta.json();
}

/** Los treinta a la vez, y cuántos llegaron a comparar: los que no se pararon antes. */
async function probar(que, tope, seParaCon, intento) {
  const respuestas = await Promise.all(Array.from({ length: A_LA_VEZ }, (_, i) => intento(i)));
  const codigos = respuestas.map((r) => r.error?.codigo ?? 'ha entrado');
  const cuantos = Object.fromEntries(
    [...new Set(codigos)].map((c) => [c, codigos.filter((x) => x === c).length]),
  );
  const compararon = codigos.filter((c) => c !== seParaCon).length;
  const bien = compararon === tope;
  if (!bien) mal += 1;
  console.log(`  ${bien ? 'OK  ' : 'MAL '} ${que}: ${compararon} de ${tope} ·`, cuantos);
}

try {
  console.log(`Treinta intentos a la vez\n`);
  await probar('la contraseña de quien tiene cuenta', 5, 'demasiados_intentos', (i) =>
    pedir('entrar', { correo: 'marcos@ejemplo.estook.com', contrasena: `no es esta ${i}` }),
  );
  await probar('y la de un correo sin cuenta, igual', 5, 'demasiados_intentos', (i) =>
    pedir('entrar', { correo: 'nadie@ejemplo.estook.com', contrasena: `no es esta ${i}` }),
  );

  const dentro = await pedir('entrar_en_admin', {
    correo: ADMIN_DE_EJEMPLO,
    contrasena: CLAVE_DE_EJEMPLO,
  });
  const bueno = await codigoEn(SECRETO_DEL_ADMIN_DE_EJEMPLO, new Date(Date.now()));
  const malos = Array.from({ length: A_LA_VEZ }, (_, i) =>
    String((Number(bueno) + 1000 + i) % 1_000_000).padStart(6, '0'),
  );
  await probar('el segundo factor', 5, 'demasiados_intentos', (i) =>
    pedir('superar_doble_factor', { codigo: malos[i] }, dentro.datos?.token),
  );

  const llave = `prueba-${crypto.randomUUID()}`;
  await sql`
    insert into estook.terminal (local_id, nombre, funcion, huella)
    select id, 'La tablet de la prueba', 'fichar', ${await huellaDeToken(llave)}
      from estook.local where codigo = 'bar-centro'
  `;
  await probar('el PIN en un aparato', 10, 'aparato_parado', (i) =>
    pedir('quien_ficha_aqui', { llave, pin: String(100_100 + i) }),
  );

  const codigo = '907351';
  await sql`delete from estook.codigo_para_vincular where huella = ${await huellaDeToken(codigo)}`;
  await sql`
    insert into estook.codigo_para_vincular
      (local_id, funcion, nombre, huella, creado_por, creado_en, caduca_en)
    select l.id, 'fichar', 'Otra tablet', ${await huellaDeToken(codigo)}, p.id, now(),
           now() + interval '10 minutes'
      from estook.local l, estook.persona p
     where l.codigo = 'bar-centro' and p.correo = 'rosa@ejemplo.estook.com'
  `;
  const vinculados = await Promise.all(
    [1, 2, 3].map(() => pedir('vincular_con_codigo', { codigo })),
  );
  const cuantos = vinculados.filter((r) => r.datos?.llave !== undefined).length;
  if (cuantos !== 1) mal += 1;
  console.log(`  ${cuantos === 1 ? 'OK  ' : 'MAL '} un código vincula un aparato: ${cuantos} de 1`);

  // El código de registro contesta lo mismo parado que mal, así que se mira de otra forma: con el
  // candado cogido desde fuera, el intento **espera** en vez de comparar.
  const correo = 'registro-a-la-vez@ejemplo.estook.com';
  await sql`delete from estook.registro_pendiente where correo = ${correo}`;
  await sql`
    insert into estook.registro_pendiente
      (correo, nombre, negocio, derivada, huella_del_codigo, caduca_en)
    values (${correo}, 'Prueba', 'Prueba', ${await derivar('no se usa')}, ${await derivar('123456')},
            now() + interval '10 minutes')
  `;
  let contestado = false;
  let intento;
  await sql.begin(async (dentroDeUna) => {
    await dentroDeUna`
      select pg_advisory_xact_lock(hashtextextended(${`intentos:registro:${correo}`}, 0))
    `;
    intento = pedir('confirmar_registro', { correo, codigo: '000000' }).then((r) => {
      contestado = true;
      return r;
    });
    await new Promise((listo) => setTimeout(listo, 1500));
    if (contestado) mal += 1;
    console.log(`  ${contestado ? 'MAL ' : 'OK  '} el código de registro espera su turno`);
  });
  await intento;
} finally {
  await sql.end();
}

console.log(mal === 0 ? '\nNinguna puerta deja pasar de más.' : `\n${mal} puerta(s) mal.`);
process.exit(mal === 0 ? 0 : 1);
