import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { X509Certificate } from 'node:crypto';
import { TLSSocket } from 'node:tls';
import forge from 'node-forge';
import postgres from 'postgres';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { comoSeCifra, RAIZ_DE_SUPABASE } from '../herramientas/como-se-cifra.mjs';

vi.setConfig({ testTimeout: 60_000 });

/**
 * Las herramientas de la base **comprueban quién contesta** antes de decir la contraseña (0221). Aquí
 * contesta un impostor: habla como Postgres y enseña un certificado hecho por él.
 */
const SUPABASE = 'postgresql://postgres:x@aws-0-eu-west-1.pooler.supabase.com:5432/postgres';

let loQueOyo = '';
const abiertos = new Set<Socket>();
const impostor = createServer((socket) => {
  abiertos.add(socket);
  socket.on('error', () => undefined);
  socket.once('data', () => {
    // «¿Hablas cifrado?» «Sí.»
    socket.write('S');
    const tls = new TLSSocket(socket, { isServer: true, ...suCertificado });
    tls.on('error', () => undefined);
    tls.on('data', (d: Buffer) => {
      loQueOyo += d.toString('latin1');
      // «Dime la contraseña, sin cifrar.»
      if (!loQueOyo.includes('la-contrasena')) tls.write(Buffer.from([82, 0, 0, 0, 8, 0, 0, 0, 3]));
    });
  });
});
let suCertificado: { key: string; cert: string };
let puerto = 0;

beforeAll(async () => {
  const claves = forge.pki.rsa.generateKeyPair(2048);
  const c = forge.pki.createCertificate();
  c.publicKey = claves.publicKey;
  c.serialNumber = '01';
  c.validity.notBefore = new Date(Date.now() - 60_000);
  c.validity.notAfter = new Date(Date.now() + 3_600_000);
  const nombre = [{ name: 'commonName', value: '*.pooler.supabase.com' }];
  c.setSubject(nombre);
  c.setIssuer(nombre);
  c.sign(claves.privateKey, forge.md.sha256.create());
  suCertificado = {
    key: forge.pki.privateKeyToPem(claves.privateKey),
    cert: forge.pki.certificateToPem(c),
  };
  await new Promise<void>((listo) => impostor.listen(0, '127.0.0.1', listo));
  puerto = (impostor.address() as AddressInfo).port;
}, 30_000);

afterAll(() => {
  for (const s of abiertos) s.destroy();
  impostor.close();
});

const conectar = async (ssl: ReturnType<typeof comoSeCifra> | 'require') => {
  const sql = postgres(`postgresql://postgres:la-contrasena@127.0.0.1:${String(puerto)}/postgres`, {
    ssl,
    max: 1,
    connect_timeout: 3,
    onnotice: () => undefined,
  });
  try {
    await sql`select 1`;
    return 'dentro';
  } catch (fallo) {
    return (fallo as { code?: string }).code ?? 'fallo';
  } finally {
    await sql.end({ timeout: 0 });
  }
};

it('con «require» el impostor se queda con la contraseña: por eso no vale', async () => {
  loQueOyo = '';
  await conectar('require');
  expect(loQueOyo).toContain('la-contrasena');
});

it('comprobando el certificado, no se conecta y no dice nada', async () => {
  loQueOyo = '';
  expect(await conectar(comoSeCifra(SUPABASE))).toMatch(/CERT|SIGNED/);
  expect(loQueOyo).toBe('');
});

it('fuera de este ordenador se comprueba siempre, y la raíz es la de Supabase y está viva', () => {
  expect(comoSeCifra('postgresql://p:x@localhost:5432/estook')).toBe(false);
  expect(comoSeCifra(SUPABASE)).toMatchObject({ rejectUnauthorized: true, ca: RAIZ_DE_SUPABASE });
  expect(comoSeCifra('postgresql://p:x@db.abc.supabase.co:5432/postgres')).toMatchObject({
    ca: RAIZ_DE_SUPABASE,
  });
  // Quien se llama parecido no es Supabase.
  expect(comoSeCifra('postgresql://p:x@supabase.com.malo.es:5432/postgres')).toEqual({
    rejectUnauthorized: true,
  });
  const raiz = new X509Certificate(RAIZ_DE_SUPABASE);
  expect(raiz.subject).toContain('Supabase Root 2021 CA');
  // Un año antes de que caduque, esta prueba lo recuerda.
  expect(new Date(raiz.validTo).getTime()).toBeGreaterThan(Date.now() + 365 * 86_400_000);
});

it('ninguna herramienta se conecta sin comprobarlo', () => {
  const carpeta = join(import.meta.dirname, '..', 'herramientas');
  const sinComprobar = readdirSync(carpeta)
    .filter((f) => f.endsWith('.mjs'))
    .filter((f) => /ssl:.*'(require|prefer|allow)'/.test(readFileSync(join(carpeta, f), 'utf8')));
  expect(sinComprobar).toEqual([]);
});
