/**
 * Los documentos de Estook, de muestra y con el mismo motor que Cloudflare (0068).
 *
 *   pnpm documentos:muestra
 *
 * Las pruebas usan un motor de mentira que no dibuja nada, así que **para ver de
 * verdad cómo queda un documento** está esto: pinta cada plantilla de
 * `packages/documentos` con datos inventados y la imprime con el Chromium que ya usa
 * el proyecto para las pruebas de pantalla, que es el mismo navegador que tiene
 * Cloudflare Browser Run. Deja los PDF en `.muestras/`, que no se sube al repositorio.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import {
  cartelDeEnvases,
  documentoDelInforme,
  documentoDelMenu,
  documentoDelRegistro,
  documentoParaSanidad,
  hojaDeUnLote,
  pieDelDocumento,
} from '../packages/documentos/src/index.ts';

const DESTINO = fileURLToPath(new URL('../.muestras/', import.meta.url));
mkdirSync(DESTINO, { recursive: true });

const MARCA = { nombreDelLocal: 'Bar de Ejemplo', color: '#1E6B52', logo: null };
const HECHO = 'Hecho el 30 de septiembre de 2026, 19:40';

const muestras = [
  {
    nombre: 'tu-semana',
    apaisado: false,
    pie: 'Tu semana · Bar de Ejemplo · del 21 al 27 de septiembre',
    html: documentoDelInforme({
      marca: MARCA,
      titulo: 'Tu semana',
      periodo: 'del 21 al 27 de septiembre',
      comparado: 'frente a la semana anterior',
      hechoEl: HECHO,
      cifras: [
        { nombre: 'Ventas', valor: '8.430,00 €', cambio: '+12 %', bueno: true },
        { nombre: 'Ticket medio', valor: '18,40 €', cambio: '+3 %', bueno: true },
        { nombre: 'Food cost', valor: '31,2 %', cambio: '+1,4 puntos', bueno: false },
        { nombre: 'Merma', valor: '142,00 €', cambio: '−8 %', bueno: true },
        { nombre: 'Horas del equipo', valor: '286 h', cambio: 'igual', bueno: null },
        { nombre: 'Coste de personal', valor: '3.120,00 €', cambio: '+2 %', bueno: false },
      ],
      frases: [
        'Lo mejor: las ventas, 8.430,00 €, un 12 % más que la semana anterior.',
        'Lo peor: el food cost, 31,2 %, 1,4 puntos más que la semana anterior.',
        'Fuera de objetivo: food cost, 31,2 %, con objetivo 30 %.',
      ],
      semaforo: [
        {
          nombre: 'Food cost',
          valor: '31,2 %',
          objetivo: 'objetivo 30 %',
          semaforo: 'rojo',
          porque: 'La merluza ha subido un 18 % desde el lunes.',
        },
        {
          nombre: 'Personal',
          valor: '29 %',
          objetivo: 'objetivo 32 %',
          semaforo: 'verde',
          porque: null,
        },
        {
          nombre: 'Merma',
          valor: '3,6 %',
          objetivo: 'objetivo 4 %',
          semaforo: 'ambar',
          porque: null,
        },
      ],
    }),
  },
  {
    nombre: 'registro-de-jornada',
    apaisado: true,
    pie: 'Registro de jornada · Bar de Ejemplo · septiembre de 2026',
    html: documentoDelRegistro({
      marca: MARCA,
      periodo: 'del mar 1 sep al mié 30 sep',
      hechoEl: HECHO,
      pausaCuenta: false,
      huella: '3f5e0c1d9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d',
      filas: [
        {
          persona: 'Ana Ruiz',
          fecha: 'lun 28 sep',
          entrada: '09:58',
          salida: '17:04',
          pausas: '30 min',
          trabajado: '6 h 36 min',
          desde: 'Móvil, a 12 m',
          aMano: null,
          correccion: null,
        },
        {
          persona: 'Omar Sanz',
          fecha: 'vie 25 sep',
          entrada: '20:00',
          salida: '00:30 (+1)',
          pausas: '—',
          trabajado: '4 h 30 min',
          desde: 'Aparato del local',
          aMano: null,
          correccion: {
            veces: 1,
            original: '20:00 – sin salida',
            motivo: 'Se fue sin fichar la salida',
            quienYCuando: 'Carla Soto, el sáb 26 sep',
          },
        },
        {
          persona: 'Omar Sanz',
          fecha: 'sáb 26 sep',
          entrada: '13:02',
          salida: '17:00',
          pausas: '—',
          trabajado: '3 h 58 min',
          desde: 'Aparato del local',
          aMano: null,
          correccion: null,
        },
      ],
      totales: [
        { persona: 'Ana Ruiz', dias: 1, trabajado: '6 h 36 min' },
        { persona: 'Omar Sanz', dias: 2, trabajado: '8 h 28 min' },
      ],
    }),
  },
];

// El menú del día (M10 · 2, 0104): el cartel en A3, sin pie, y la hoja en A4.
const MENU = {
  marca: MARCA,
  hechoEl: HECHO,
  nombre: 'Menú del día',
  dia: 'Jueves 22 de octubre',
  precio: '13,50 €',
  secciones: [
    {
      nombre: 'Primeros',
      platos: [
        { nombre: 'Lentejas estofadas', suplemento: null },
        { nombre: 'Ensalada mixta', suplemento: null },
        { nombre: 'Crema de calabaza', suplemento: null },
      ],
    },
    {
      nombre: 'Segundos',
      platos: [
        { nombre: 'Pollo asado con patatas', suplemento: null },
        { nombre: 'Merluza a la romana', suplemento: null },
        { nombre: 'Entrecot a la brasa', suplemento: '+4,00 €' },
      ],
    },
    {
      nombre: 'Postre o café',
      platos: [
        { nombre: 'Flan casero', suplemento: null },
        { nombre: 'Fruta del tiempo', suplemento: null },
      ],
    },
    { nombre: 'Bebida', platos: [{ nombre: 'Agua, vino o caña', suplemento: null }] },
  ],
  incluye: 'Pan incluido',
  nota: 'IVA incluido',
};
muestras.push(
  {
    nombre: 'cartel-del-menu',
    apaisado: false,
    sinPie: true,
    pie: 'Menú del día · Bar de Ejemplo',
    html: documentoDelMenu(MENU, 'cartel'),
  },
  {
    nombre: 'menu-del-dia',
    apaisado: false,
    pie: 'Menú del día · Bar de Ejemplo',
    html: documentoDelMenu(MENU, 'hoja'),
  },
);

// El cartel de los envases (0278), con un nombre de los largos y un color en el que el blanco no se leería.
muestras.push(
  ...['A4', 'A5'].map((papel) => ({
    nombre: `cartel-de-los-envases-${papel.toLowerCase()}`,
    apaisado: false,
    sinPie: true,
    pie: '',
    html: cartelDeEnvases({
      marca: {
        nombreDelLocal: 'Restaurante Asador La Marina de Santa Eulalia',
        color: '#F7C600',
        logo: null,
      },
      hechoEl: HECHO,
      cobraElEnvase: true,
      papel,
    }),
  })),
);

// Los del APPCC (0239): el de Sanidad, con su portada, y el expediente de un producto retirado.
const FILA = {
  cuando: null,
  hora: null,
  titulo: 'Cámara de carne',
  debajo: null,
  dato: null,
  como: 'bien',
  estado: 'Bien',
  quien: 'N. P.',
  partes: [],
};
const DIAS = Array.from({ length: 60 }, (_, i) => ({
  dia: `${String((i % 30) + 1)} dic`,
  grados: i === 38 ? 6.5 : 2 + (i % 4) * 0.5,
}));
const APPCC_HECHO = 'Hecho el 27 de diciembre de 2026 a las 12:31';
muestras.push(
  {
    nombre: 'appcc-para-sanidad',
    apaisado: false,
    pie: 'Autocontrol · Bar de Ejemplo',
    html: documentoParaSanidad({
      marca: MARCA,
      hechoEl: APPCC_HECHO,
      periodo: 'Del 27 de septiembre al 27 de diciembre de 2026',
      apartados: [
        {
          titulo: 'Problemas y cómo se resolvieron',
          bloques: [
            {
              titulo: 'Problemas',
              debajo: null,
              grafica: null,
              vacio: 'Ninguno',
              filas: [
                {
                  ...FILA,
                  titulo: 'Congelador a –9 °C',
                  cuando: '4 dic',
                  hora: '10:04',
                  partes: [
                    { que: 'Qué pasó', texto: 'Límite –18 °C. Se fue la luz.' },
                    { que: 'Qué se hizo', texto: 'Se tiraron 4 kg de helado.' },
                  ],
                  estado: 'A –19 °C a las 12:30',
                },
              ],
            },
          ],
        },
        {
          titulo: 'Registros de temperatura',
          bloques: [
            {
              titulo: 'Cámara de carne',
              debajo: 'Límite 4 °C',
              grafica: { limite: 4, puntos: DIAS },
              vacio: 'Ningún registro',
              filas: DIAS.map((d) => ({
                ...FILA,
                cuando: d.dia,
                hora: '10:06',
                dato: `${String(d.grados).replace('.', ',')} °C`,
                ...(d.grados > 4 ? { como: 'mal', estado: 'Pasado' } : {}),
              })),
            },
          ],
        },
      ],
    }),
  },
  {
    nombre: 'appcc-producto-retirado',
    apaisado: false,
    pie: 'Producto retirado · Bar de Ejemplo',
    html: hojaDeUnLote({
      marca: MARCA,
      hechoEl: APPCC_HECHO,
      titulo: 'Producto retirado: Merluza',
      datos: [
        ['Lote', 'PL-88121'],
        ['Proveedor', 'Pescados Lonja'],
        ['Albarán', '4471'],
        ['Llegó', '24 dic, 8 kg'],
      ],
      hecho: [{ nombre: 'Fondo de pescado', dia: '25 dic', codigo: 'E-104', cantidad: '3 l' }],
      platos: [
        { nombre: 'Merluza en salsa verde', servidos: '13' },
        { nombre: 'Croquetas de merluza', servidos: null },
      ],
      retirada: {
        abierta: '27 dic a las 12:31',
        quien: 'Lucía',
        aviso: 'El proveedor',
        pasos: [
          {
            paso: 'Quitarlo de la venta',
            dice: '2 platos fuera de la carta',
            quien: 'Lucía',
            cuando: '27 dic, 12:32',
          },
        ],
        texto: 'Comunicación de un alimento retirado\nLote: PL-88121',
      },
    }),
  },
);

const navegador = await chromium.launch();
for (const muestra of muestras) {
  const pagina = await navegador.newPage();
  await pagina.setContent(muestra.html, { waitUntil: 'load' });
  const pdf = await pagina.pdf({
    format: 'A4',
    landscape: muestra.apaisado,
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: muestra.sinPie !== true,
    headerTemplate: '<span></span>',
    footerTemplate: pieDelDocumento(muestra.pie),
  });
  await pagina.close();
  const donde = `${DESTINO}${muestra.nombre}.pdf`;
  writeFileSync(donde, pdf);
  console.log(`  ${muestra.nombre}.pdf  ${(pdf.length / 1024).toFixed(0)} KB`);
}
await navegador.close();
console.log(`\n  En ${DESTINO}`);
