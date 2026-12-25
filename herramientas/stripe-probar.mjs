/**
 * `.\estook.cmd stripe:probar` · Estook contra el Stripe de prueba de verdad (0222).
 *
 * El de mentira de las pruebas contesta lo que creemos que contesta Stripe. Este habla con Stripe: crea
 * los productos, los precios, el IVA y el aviso en un entorno vacío, que es lo que pasa el primer día con
 * la clave real, y adelanta el reloj de Stripe para ver cobros, impagos y bajas sin esperar un mes.
 *
 * Lee `STRIPE_CLAVE_DE_PRUEBA` de `.env.local`. **Solo admite claves de prueba**, y no lee ni pasa la
 * contraseña de la base: usa una de usar y tirar.
 */
import { spawnSync } from 'node:child_process';

const clave = (process.env.STRIPE_CLAVE_DE_PRUEBA ?? '').trim();

if (clave === '') {
  console.log(
    'Falta la clave. En el fichero .env.local de esta carpeta, una línea nueva:\n\n' +
      '  STRIPE_CLAVE_DE_PRUEBA=la clave secreta del entorno de prueba, la que empieza por sk_test_\n\n' +
      'No la mandes por el chat. Los pasos, en docs/pasos/pasos-de-stripe-de-verdad.md',
  );
  process.exit(1);
}
if (!/^(sk|rk)_test_/.test(clave)) {
  console.log(
    'Esa clave no es de prueba. Esto crea clientes y cobros, así que solo funciona con una que empiece por sk_test_.\nNo se ha hecho nada.',
  );
  process.exit(1);
}

const LO_DE_VERDAD = ['DATABASE_URL', 'CLAVE_DE_SERVICIO', 'STRIPE_SECRET_KEY'];
const entorno = Object.fromEntries(
  Object.entries(process.env).filter(([nombre]) => !LO_DE_VERDAD.includes(nombre)),
);

console.log('Hablando con el Stripe de prueba. Tarda unos cinco minutos.\n');
const { status } = spawnSync(
  process.execPath,
  [
    'node_modules/vitest/vitest.mjs',
    'run',
    'base-de-datos/pruebas/stripe-de-prueba.prueba.ts',
    '--reporter=verbose',
  ],
  { stdio: 'inherit', env: entorno },
);
console.log(
  status === 0
    ? '\nTodo bien: Estook y Stripe se entienden de punta a punta.'
    : '\nAlgo no ha salido. Manda una foto de lo que está en rojo: no se ha cobrado nada a nadie.',
);
process.exit(status ?? 1);
