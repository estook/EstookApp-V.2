import { createServer, type Server, type Socket } from 'node:net';
import postgres from 'postgres';
import { afterEach, describe, expect, it } from 'vitest';
import { comoSeManda, enUnSoloViaje } from './un-solo-viaje.ts';

/**
 * **Cada consulta, en un solo viaje a la base** (0205).
 *
 * Se mira **lo que sale por el cable**, con una base de mentira que habla lo justo del idioma de
 * Postgres y tarda en contestar. Si una versión nueva de `postgres.js` cambia por dentro y vuelve a
 * preguntar los tipos antes de cada consulta, esto se pone en rojo: en la pantalla no se vería nada
 * roto, solo más lento.
 */
const TARDA_MS = 25;

/** La base de mentira. `antesDeContestar` cuenta los valores recibidos sin haber contestado aún. */
async function baseDeMentira(): Promise<{
  readonly url: string;
  readonly alEmpezar: () => void;
  readonly antesDeContestar: () => number;
  readonly cerrar: () => Promise<void>;
}> {
  let mirando = false;
  let contestado = false;
  let valores = 0;
  const enchufes = new Set<Socket>();
  const mensaje = (tipo: string, cuerpo: Buffer) => {
    const largo = Buffer.alloc(4);
    largo.writeInt32BE(cuerpo.length + 4);
    return Buffer.concat([Buffer.from(tipo), largo, cuerpo]);
  };
  const LISTA = (estado: string) => mensaje('Z', Buffer.from(estado));
  const RESPUESTAS: Readonly<Record<string, readonly Buffer[]>> = {
    P: [mensaje('1', Buffer.alloc(0))],
    // Sin parámetros que describir y sin columnas que devolver.
    D: [mensaje('t', Buffer.from([0, 0])), mensaje('n', Buffer.alloc(0))],
    B: [mensaje('2', Buffer.alloc(0))],
    E: [mensaje('C', Buffer.from('SELECT 0\0'))],
    S: [LISTA('T')],
    Q: [mensaje('C', Buffer.from('BEGIN\0')), LISTA('T')],
  };
  const servidor: Server = createServer((enchufe) => {
    enchufes.add(enchufe);
    let queda = Buffer.alloc(0);
    let saludado = false;
    enchufe.on('error', () => undefined);
    enchufe.on('data', (trozo: Buffer) => {
      queda = Buffer.concat([queda, trozo]);
      const salida: Buffer[] = [];
      if (!saludado) {
        saludado = true;
        queda = Buffer.alloc(0);
        salida.push(mensaje('R', Buffer.from([0, 0, 0, 0])), LISTA('I'));
      }
      while (queda.length >= 5 && queda.length >= queda.readInt32BE(1) + 1) {
        const tipo = String.fromCharCode(queda[0] ?? 0);
        queda = queda.subarray(queda.readInt32BE(1) + 1);
        if (tipo === 'B' && mirando && !contestado) valores += 1;
        salida.push(...(RESPUESTAS[tipo] ?? []));
      }
      setTimeout(() => {
        if (mirando) contestado = true;
        if (!enchufe.destroyed) enchufe.write(Buffer.concat(salida));
      }, TARDA_MS);
    });
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
  const donde = servidor.address();
  const puerto = typeof donde === 'object' && donde !== null ? donde.port : 0;
  return {
    url: `postgres://yo@127.0.0.1:${String(puerto)}/base`,
    alEmpezar: () => {
      mirando = true;
      contestado = false;
      valores = 0;
    },
    antesDeContestar: () => valores,
    cerrar: async () => {
      for (const e of enchufes) e.destroy();
      await new Promise<void>((listo) => {
        servidor.close(() => {
          listo();
        });
      });
    },
  };
}

const porCerrar: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const cerrar of porCerrar.splice(0).reverse()) await cerrar();
});

/** Cuántas de tres consultas llegan con sus valores antes de que la base conteste nada. */
async function cuantasSalenDeUnaVez(
  envolver: (sql: postgres.TransactionSql) => postgres.TransactionSql,
  donde: 'fuera' | 'en un punto de guardado' = 'fuera',
): Promise<number> {
  const base = await baseDeMentira();
  const conexion = postgres(base.url, {
    max: 1,
    prepare: false,
    ssl: false,
    fetch_types: false,
    onnotice: () => undefined,
  });
  porCerrar.push(base.cerrar, () => conexion.end({ timeout: 0 }));
  let salieron = -1;
  await conexion.begin(async (deLaLibreria) => {
    const pedirlas = async (sql: postgres.TransactionSql) => {
      base.alEmpezar();
      await Promise.all([
        sql`select ${'uno'}::text`,
        sql`select ${2}::integer`,
        sql.unsafe('select $1::text', ['tres']),
      ]);
      salieron = base.antesDeContestar();
    };
    const sql = envolver(deLaLibreria);
    await (donde === 'fuera' ? pedirlas(sql) : sql.savepoint(pedirlas));
  });
  return salieron;
}

describe('cada consulta, en un solo viaje', () => {
  it('tres a la vez salen juntas, con sus valores, sin esperar a la base', async () => {
    expect(await cuantasSalenDeUnaVez(enUnSoloViaje)).toBe(3);
  });

  it('y dentro de un punto de guardado, igual', async () => {
    expect(await cuantasSalenDeUnaVez(enUnSoloViaje, 'en un punto de guardado')).toBe(3);
  });

  it('la librería sola no lo hace: pregunta antes (si un día lo hace, esto sobra)', async () => {
    expect(await cuantasSalenDeUnaVez((sql) => sql)).toBe(0);
  });
});

describe('cómo se manda cada valor', () => {
  it('las listas, como las escribe Postgres, también con comillas y barras', () => {
    expect(comoSeManda([])).toBe('{}');
    expect(comoSeManda(['a', 'b,c', 'd"e', 'f\\g', null, ''])).toBe(
      '{"a","b,c","d\\"e","f\\\\g",null,""}',
    );
    expect(comoSeManda([1, 2.5])).toBe('{"1","2.5"}');
    expect(comoSeManda([new Date('2026-12-22T10:00:00Z')])).toBe('{"2026-12-22T10:00:00.000Z"}');
  });

  it('lo demás pasa tal cual', () => {
    const fecha = new Date('2026-12-22T10:00:00Z');
    const bytes = new Uint8Array([1]);
    for (const valor of ['x', 1, true, null, undefined, 5n, fecha, bytes]) {
      expect(comoSeManda(valor)).toBe(valor);
    }
  });

  it('un objeto suelto, o un hueco en una lista, falla a las claras', () => {
    expect(() => comoSeManda({ a: 1 })).toThrow(/JSON\.stringify/);
    expect(() => comoSeManda(['a', undefined])).toThrow(/sin definir/);
  });
});
