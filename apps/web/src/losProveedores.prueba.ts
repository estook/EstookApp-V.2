import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOS_PROVEEDORES } from './losProveedores.ts';

/**
 * **El contrato de datos no se puede quedar viejo** (0274). Dice a cada restaurante con qué empresas
 * trabajamos, y cambiarlo pide avisar con 30 días: si el servidor empieza a hablar con una nueva y nadie la
 * apunta, el contrato miente. Aquí se leen las direcciones del servidor y se mira que cada una tenga dueño.
 */
const DE_QUIEN_ES: Readonly<Record<string, string | null>> = {
  'api.resend.com': 'Resend',
  'api.stripe.com': 'Stripe',
  'api.cloudflare.com': 'Cloudflare',
  // Por su dominio: su dirección entera solo puede estar en `servidor/facturacion` (Anexo 2, regla 4).
  'verifacti.com': 'Verifacti',
  'api.tapaya.com': 'Tapaya',
  'api.sandbox.tapaya.com': 'Tapaya',
  'api.glovoapp.com': 'Uber Eats y Glovo',
  'stageapi.glovoapp.com': 'Uber Eats y Glovo',
  'api.uber.com': 'Uber Eats y Glovo',
  'auth.uber.com': 'Uber Eats y Glovo',
  'login.uber.com': 'Uber Eats y Glovo',
  'test-api.uber.com': 'Uber Eats y Glovo',
  'sandbox-login.uber.com': 'Uber Eats y Glovo',
  'accounts.google.com': 'Google',
  'oauth2.googleapis.com': 'Google',
  'places.googleapis.com': 'Google',
  'maps.google.com': 'Google',
  // Solo su declaración responsable, en PDF: no se le manda nada.
  'storage.googleapis.com': 'Verifacti',
  'www.cartociudad.es': 'CartoCiudad',
  // Ni son de otra empresa ni reciben nada: las nuestras, y las de un ejemplo o un comentario.
  'estook.com': null,
  'www.estook.com': null,
  'developers.cloudflare.com': null,
  'ejemplo.estook.com': null,
  'inventado.com': null,
};

/** El dueño de una dirección: la suya, o la de su dominio. Sin ninguna de las dos, no se sabe. */
function elDueno(direccion: string): string | null | undefined {
  if (direccion in DE_QUIEN_ES) return DE_QUIEN_ES[direccion];
  const dominio = direccion.split('.').slice(-2).join('.');
  return DE_QUIEN_ES[dominio];
}

const SERVIDOR = new URL('../../../servidor/', import.meta.url);

function losFicheros(carpeta: string): readonly string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name === 'dist') return [];
    const ruta = join(carpeta, e.name);
    if (e.isDirectory()) return losFicheros(ruta);
    return /\.ts$/.test(e.name) && !/(\.prueba|-de-mentira)\.ts$/.test(e.name) ? [ruta] : [];
  });
}

describe('las empresas del contrato de datos', () => {
  const nombres = new Set(LOS_PROVEEDORES.map((p) => p.nombre));

  it('están todas las que usa el servidor', () => {
    const raiz = decodeURIComponent(SERVIDOR.pathname).replace(/^\/([A-Za-z]:)/, '$1');
    const direcciones = new Set(
      losFicheros(raiz).flatMap((f) =>
        [...readFileSync(f, 'utf8').matchAll(/['"`]https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/g)].map(
          (m) => m[1] ?? '',
        ),
      ),
    );
    expect(direcciones.size).toBeGreaterThan(10);
    const sinDueno = [...direcciones].filter(
      (d) => elDueno(d) === undefined && !d.endsWith('.supabase.co'),
    );
    expect(sinDueno, 'hay una empresa nueva: se apunta aquí y en losProveedores.ts').toEqual([]);
    for (const d of direcciones) {
      const dueno = elDueno(d);
      if (dueno != null) expect(nombres, d).toContain(dueno);
    }
  });

  it('están también las que se usan con su librería o al publicar', () => {
    for (const n of ['Supabase', 'Anthropic', 'Sentry', 'GitHub', 'Formspree']) {
      expect(nombres).toContain(n);
    }
  });

  it('quien trata datos fuera de Europa por nuestro encargo dice con qué garantía', () => {
    for (const p of LOS_PROVEEDORES.filter((q) => q.papel === 'subencargado')) {
      const fuera = /Estados Unidos|Singapur/.test(p.quien);
      expect(p.garantia !== null, p.nombre).toBe(fuera);
    }
  });
});
