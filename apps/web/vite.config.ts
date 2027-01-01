import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { lasLicenciasDeLoQueUsamos } from '../../herramientas/licencias.ts';
import { laPoliticaDeSeguridad } from '../../herramientas/politica-de-seguridad.ts';

/**
 * Estook · web
 *
 * Las cuatro aplicaciones se publican bajo un mismo dominio (decision 0001):
 *   web -> VITE_BASE            carta -> VITE_BASE + carta/
 *   app -> VITE_BASE + app/     admin -> VITE_BASE + admin/
 *
 * VITE_BASE se declara una sola vez en las variables del repositorio, para no
 * tener cuatro sitios donde equivocarse con la barra final.
 */
const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig(({ mode }) => {
  const variables = loadEnv(mode, RAIZ, '');
  const raiz = variables['VITE_BASE'] ?? '/';
  const base = raiz.endsWith('/') ? raiz : `${raiz}/`;

  return {
    base,
    envDir: RAIZ,
    plugins: [
      react(),
      // La politica de seguridad de contenido. Se calcula al construir porque
      // depende de donde este la API, que se decide al construir. Vive entera en
      // herramientas/politica-de-seguridad.mjs, que es su unico dueno.
      laPoliticaDeSeguridad({
        direccionDeLaApi: variables['VITE_API_URL'] ?? '',
        enDesarrollo: mode !== 'production',
      }),
      // Los autores y las licencias de lo que se usa, leídos al construir (0220).
      lasLicenciasDeLoQueUsamos(RAIZ),
    ],
    build: {
      outDir: 'dist',
      sourcemap: true,
      target: 'es2022',
      // Cada página con su HTML de verdad (0042, 0174), para que `estook.com/precios/`
      // exista y Google la lea entera sin esperar a ningún guion.
      rollupOptions: {
        input: {
          portada: fileURLToPath(new URL('./index.html', import.meta.url)),
          precios: fileURLToPath(new URL('./precios/index.html', import.meta.url)),
          descargas: fileURLToPath(new URL('./descargas/index.html', import.meta.url)),
          contacto: fileURLToPath(new URL('./contacto/index.html', import.meta.url)),
          privacidad: fileURLToPath(new URL('./privacidad/index.html', import.meta.url)),
          condiciones: fileURLToPath(new URL('./condiciones/index.html', import.meta.url)),
          contratoDeDatos: fileURLToPath(
            new URL('./contrato-de-datos/index.html', import.meta.url),
          ),
          licencias: fileURLToPath(new URL('./licencias/index.html', import.meta.url)),
        },
      },
      // El presupuesto de B7 se comprueba aparte, en herramientas/presupuesto-tamano.mjs
      chunkSizeWarningLimit: 250,
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 5173, strictPort: true },
  };
});
