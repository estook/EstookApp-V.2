/**
 * Mide lo que acierta la IA al leer albaranes y tiques (0199, apartado 18).
 *
 *   node --experimental-strip-types herramientas/lectura/medir.ts [lado] [papel …]
 *
 * **Gasta dinero de verdad** (unos 3 céntimos la tanda entera): hace falta `AI_API_KEY`, en el
 * entorno o en `.env.local`, y no la corre ninguna prueba. Al acabar dice lo que ha costado.
 * Con `GUARDAR=1` deja lo copiado en `copiado/`, que es lo que comprueba `lectura.prueba.ts`
 * sin gastar. Con `SOLO_FOTOS=carpeta` solo dibuja los papeles, sin llamar a nadie.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { costeEnMicroEuros } from '../../packages/dominio/src/index.ts';
import { modeloDeAnthropic } from '../../servidor/ia/modelo.ts';
import {
  FORMA_DEL_ALBARAN,
  REGLAS_DEL_ALBARAN,
  TOKENS_DEL_ALBARAN,
  albaranCopiado,
  losProductosParaLeer,
} from '../../servidor/aplicacion/leer-albaran.ts';
import { corregir } from './corregir.ts';
import { lasFotos } from './dibujar.ts';
import { ALMACEN, PAPELES } from './papeles.ts';

const AQUI = import.meta.dirname;
const [ladoDicho, ...cuales] = process.argv.slice(2);
const lado = Number(ladoDicho ?? 2300);
const veces = Number(process.env['VECES'] ?? 1);
const papeles = PAPELES.filter((p) => cuales.length === 0 || cuales.includes(p.clave)).flatMap(
  (p) => Array.from({ length: veces }, () => p),
);

const navegador = await chromium.launch();
const soloFotos = process.env['SOLO_FOTOS'];
if (soloFotos !== undefined) {
  mkdirSync(soloFotos, { recursive: true });
  for (const papel of papeles) {
    const fotos = await lasFotos(navegador, papel, lado);
    fotos.forEach((f, i) => {
      writeFileSync(
        join(soloFotos, `${papel.clave}-${String(i + 1)}.jpg`),
        Buffer.from(f, 'base64'),
      );
    });
  }
  await navegador.close();
  process.exit(0);
}

function laClave(): string | undefined {
  const fichero = join(AQUI, '..', '..', '.env.local');
  if (process.env['AI_API_KEY'] !== undefined || !existsSync(fichero))
    return process.env['AI_API_KEY'];
  return /^AI_API_KEY=(.+)$/m.exec(readFileSync(fichero, 'utf8'))?.[1];
}
const modelo = modeloDeAnthropic(laClave());
if (modelo === null) throw new Error('Falta AI_API_KEY.');

let gastado = 0;
const total = {
  lineas: 0,
  bien: 0,
  preguntadas: 0,
  calladas: 0,
  avisaElPapel: 0,
  proveedores: 0,
  proveedoresBien: 0,
};

async function unPapel(papel: (typeof PAPELES)[number]): Promise<string> {
  if (modelo === null) return '';
  const fotos = await lasFotos(navegador, papel, lado);
  const empieza = Date.now();
  const contesta = await modelo.pedir({
    reglas: REGLAS_DEL_ALBARAN,
    resumen: losProductosParaLeer(papel.proveedor, ALMACEN),
    mensajes: [{ rol: 'user', texto: `Son ${String(fotos.length)} hojas. Copia lo que pone.` }],
    hastaTokens: TOKENS_DEL_ALBARAN,
    forma: FORMA_DEL_ALBARAN,
    fotos: fotos.map((base64) => ({ tipo: 'image/jpeg' as const, base64 })),
  });
  const coste = costeEnMicroEuros(contesta.modelo, contesta.tokens);
  gastado += coste;
  const copiado = albaranCopiado.parse(JSON.parse(contesta.texto));
  if (process.env['GUARDAR'] === '1') {
    mkdirSync(join(AQUI, 'copiado'), { recursive: true });
    writeFileSync(
      join(AQUI, 'copiado', `${papel.clave}.json`),
      `${JSON.stringify(copiado, null, 2)}\n`,
    );
  }
  const nota = corregir(papel, copiado, fotos.length);
  total.lineas += nota.lineas;
  total.bien += nota.bien;
  total.preguntadas += nota.preguntadas;
  total.avisaElPapel += nota.avisaElPapel.length;
  total.calladas += nota.calladas.length + nota.faltanCalladas.length;
  if (papel.tipo !== 'otro') {
    total.proveedores += 1;
    if (nota.delProveedor.length === 0) total.proveedoresBien += 1;
  }
  return [
    `\n■ ${papel.clave} · ${papel.que}`,
    `  ${String(nota.bien)} bien · ${String(nota.preguntadas)} preguntadas · ${String(nota.calladas.length + nota.faltanCalladas.length)} MAL SIN AVISAR · de ${String(nota.lineas)} · suma: ${nota.revisado.suma} · papel: ${nota.revisado.dudas.join(', ') || 'sin dudas'}`,
    `  ${((Date.now() - empieza) / 1000).toFixed(1)} s · ${(coste / 10_000).toFixed(3)} céntimos · ${String(contesta.tokens.entrada + contesta.tokens.cacheLeidos + contesta.tokens.cacheEscritos)} + ${String(contesta.tokens.salida)} tokens`,
    ...nota.calladas.map((t) => `  ✗ CALLADA ${t}`),
    ...nota.avisaElPapel.map((t) => `  ! avisa el papel ${t}`),
    ...nota.faltanCalladas.map((t) => `  ✗ CALLADA ${t}`),
    ...nota.malCopiadas.map((t) => `  · mal copiada ${t}`),
    ...nota.delProveedor.map((t) => `  ✗ proveedor: ${t}`),
    ...nota.nombres.map((t) => `  + nuevo: ${t}`),
    ...nota.revisado.lineas
      .filter((l) => l.dudas.length > 0)
      .map((l) => `  ? ${l.texto}: ${l.dudas.join(', ')}`),
  ].join('\n');
}

// De ocho en ocho: rápido, y sin que Anthropic frene.
for (let i = 0; i < papeles.length; i += 8) {
  const salen = await Promise.all(
    papeles
      .slice(i, i + 8)
      .map((p) =>
        unPapel(p).catch(
          (fallo: unknown) => `\n■ ${p.clave}: FALLA ${String(fallo).slice(0, 400)}`,
        ),
      ),
  );
  console.warn(salen.join('\n'));
}
await navegador.close();
console.warn(
  `\n══ ${String(lado)} px · ${String(total.lineas)} líneas · ${String(total.bien)} bien · ${String(total.preguntadas)} preguntadas · ${String(total.avisaElPapel)} mal y avisa el papel · ${String(total.calladas)} MAL SIN AVISAR · proveedor bien en ${String(total.proveedoresBien)} de ${String(total.proveedores)} · ${(gastado / 10_000).toFixed(2)} céntimos`,
);
