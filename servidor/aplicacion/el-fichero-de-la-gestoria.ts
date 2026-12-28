import {
  comoSeDiceElTipo,
  elFicheroDeA3,
  elTrimestre,
  esDeUnPrograma,
  laHojaDeHolded,
  laHojaDeSage,
  lasHojasDeContasol,
  loQueSuma,
  type Casilla,
  type CuentasDeLaGestoria,
  type FormatoDeLaGestoria,
  type LoDeLaGestoria,
  type ProgramaDeLaGestoria,
  type UnaHoja,
  type UnTrimestre,
} from '@estook/dominio';
import { documentoDeLaGestoria, unCalc, unExcel, unZip, type UnFichero } from '@estook/documentos';
import { FalloDeAplicacion, type Contexto } from './contrato.ts';
import { enBase64, hacerElPdf, hechoEl, laMarcaDelLocal } from './documentos.ts';
import type { LoDelTrimestre } from './la-gestoria.ts';

/**
 * El fichero que se descarga o se manda a la gestoría (0243).
 *
 *   excel   un libro con una hoja por cosa: lo abre cualquiera
 *   pdf     esas mismas hojas, en papel
 *   a3, sage, contasol, holded   un ZIP con el fichero de su programa, el Excel con todo y un LÉEME con dónde se
 *           importa: el programa solo lee facturas, y los cobros y las horas también hacen falta
 */
export interface ElFichero {
  readonly nombre: string;
  readonly tipo: string;
  readonly base64: string;
}

const TIPO_DE_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** «4.º trimestre de 2026». */
export const comoSeDiceElTrimestre = (t: UnTrimestre) =>
  `${String(t.numero)}.º trimestre de ${String(t.anio)}`;

const varios = (n: number, una: string, muchas: string) =>
  `${n.toLocaleString('es-ES')} ${n === 1 ? una : muchas}`;

/**
 * **Lo que hay que mirar antes de presentar nada**: lo que falta o no se sabe, dicho. Lo leen quien lo manda, en
 * la pantalla, y la gestoría, en el papel. Vacío si todo está.
 */
export function loQueHayQueMirar(d: LoDelTrimestre, que: readonly LoDeLaGestoria[]): string[] {
  const { emitido, comprado, cobrado, horas } = d;
  const avisos: string[] = [];
  if (que.includes('iva')) {
    if (emitido.deprueba) {
      avisos.push('Los tickets y las facturas son de prueba: no valen ante Hacienda.');
    }
    if (emitido.sinAceptar > 0) {
      avisos.push(
        `${varios(emitido.sinAceptar, 'documento no está aceptado', 'documentos no están aceptados')} por Hacienda y no se cuentan: hay que corregirlos en Tickets y facturas.`,
      );
    }
    if (emitido.deOtroTrimestre.length > 0) {
      avisos.push(
        `${emitido.deOtroTrimestre.join(', ')}: sustituye a un ticket o a una factura de un trimestre anterior, que ya se contó. No suma otra vez.`,
      );
    }
    if (cobrado.some((c) => c.plataformas !== 0)) {
      avisos.push(
        'Lo vendido por Uber Eats y Glovo está en los cobros, pero no en el IVA por tipos: hay que añadirlo con lo que manda cada plataforma.',
      );
    }
    const deOtraCaja = cobrado.filter((c) => c.aMano).length;
    if (emitido.documentos === 0 && cobrado.length > 0) {
      avisos.push(
        'No hay tickets de Estook TPV: el IVA de las ventas lo tiene la caja con la que se cobró.',
      );
    } else if (deOtraCaja > 0) {
      avisos.push(
        `${varios(deOtraCaja, 'día se cerró', 'días se cerraron')} a mano: sus ventas están en los cobros, sin su IVA por tipos.`,
      );
    }
  }
  if (que.includes('compras')) {
    if (comprado.sinSuIva > 0) {
      avisos.push(
        `${varios(comprado.sinSuIva, 'factura de compra no tiene', 'facturas de compra no tienen')} claro su IVA por tipos: hay que mirarlo en el papel.`,
      );
    }
    if (comprado.sinFactura.length > 0) {
      avisos.push(
        `${varios(comprado.sinFactura.length, 'albarán está', 'albaranes están')} sin factura. Sin ella no se puede deducir su IVA.`,
      );
    }
    if (comprado.sinNif > 0) {
      avisos.push(
        `${varios(comprado.sinNif, 'factura de compra es', 'facturas de compra son')} de un proveedor sin su NIF en Estook.`,
      );
    }
  }
  if (que.includes('horas')) {
    const sinCerrar = horas.reduce((s, h) => s + h.sinCerrar, 0);
    if (sinCerrar > 0) {
      avisos.push(
        `${varios(sinCerrar, 'fichaje no tiene', 'fichajes no tienen')} la salida y no suman horas.`,
      );
    }
  }
  return avisos;
}

// ── Las hojas ────────────────────────────────────────────────────────────────

const importe = (c: number | null): Casilla => (c === null ? null : { centimos: c });
const losMeses = (t: UnTrimestre) =>
  [2, 1, 0].map((n) =>
    new Date(Date.UTC(t.anio, t.numero * 3 - 1 - n, 15)).toLocaleDateString('es-ES', {
      month: 'long',
      timeZone: 'UTC',
    }),
  );
const conMayuscula = (x: string) => x.charAt(0).toLocaleUpperCase('es-ES') + x.slice(1);
/** «152:30»: horas y minutos, que es como se pasan a la nómina. */
function enHoras(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  return `${String(Math.floor(minutos / 60))}:${String(minutos % 60).padStart(2, '0')}`;
}

export function lasHojas(
  d: LoDelTrimestre,
  t: UnTrimestre,
  que: readonly LoDeLaGestoria[],
): readonly UnaHoja[] {
  const { emitido, comprado, cobrado, horas } = d;
  const hojas: UnaHoja[] = [];
  const total = (cuales: readonly number[]) => ({ centimos: cuales.reduce((s, x) => s + x, 0) });

  if (que.includes('iva')) {
    const lado = (nombre: string, bases: LoDelTrimestre['emitido']['iva']): Casilla[][] => [
      ...bases.map((b): Casilla[] => [
        nombre,
        comoSeDiceElTipo(b.tipo),
        importe(b.base),
        importe(b.cuota),
        importe(b.base + b.cuota),
      ]),
      [
        `Total del ${nombre}`,
        null,
        total(bases.map((b) => b.base)),
        total(bases.map((b) => b.cuota)),
        importe(loQueSuma(bases)),
      ],
    ];
    hojas.push({
      nombre: 'IVA por tipos',
      filas: [
        ['Qué', 'Tipo', 'Base', 'IVA', 'Total'],
        ...lado('IVA repercutido', emitido.iva),
        ...lado('IVA soportado', comprado.iva),
      ],
    });
    hojas.push({
      nombre: 'Ventas emitidas',
      filas: [
        [
          'Fecha',
          'Qué',
          'Número',
          'Hasta',
          'Tickets',
          'Cliente',
          'NIF',
          'Tipo',
          'Base',
          'IVA',
          'Total',
        ],
        ...emitido.ventas.flatMap((v) =>
          v.bases.map((b): Casilla[] => [
            { fecha: v.fecha },
            v.que === 'tickets' ? 'Tickets del día' : v.que === 'abono' ? 'Abono' : 'Factura',
            v.numero,
            v.tickets?.ultimo ?? null,
            v.tickets?.cuantos ?? null,
            v.nombre,
            v.nif,
            comoSeDiceElTipo(b.tipo),
            importe(b.base),
            importe(b.cuota),
            importe(b.base + b.cuota),
          ]),
        ),
      ],
    });
  }

  if (que.includes('cobros')) {
    // Solo las columnas que se han usado: un local sin cheques no necesita la suya vacía.
    const columnas = (
      [
        ['tarjeta', 'Tarjeta'],
        ['efectivo', 'Efectivo'],
        ['bizum', 'Bizum'],
        ['cheque', 'Cheque'],
        ['plataformas', 'Uber Eats y Glovo'],
        ['otros', 'Sin detallar'],
      ] as const
    ).filter(([id], i) => i < 3 || cobrado.some((c) => c[id] !== 0));
    const suma = (c: LoDelTrimestre['cobrado'][number]) =>
      columnas.reduce((s, [id]) => s + c[id], 0);
    hojas.push({
      nombre: 'Cobros, con IVA',
      filas: [
        ['Día', ...columnas.map(([, nombre]) => nombre), 'Total'],
        ...cobrado.map((c): Casilla[] => [
          { fecha: c.fecha },
          ...columnas.map(([id]) => importe(c[id])),
          importe(suma(c)),
        ]),
        ...(cobrado.length === 0
          ? []
          : [
              [
                'Total',
                ...columnas.map(([id]) => total(cobrado.map((c) => c[id]))),
                total(cobrado.map(suma)),
              ] satisfies Casilla[],
            ]),
      ],
    });
  }

  if (que.includes('compras')) {
    const deCada = new Map<
      string,
      { nif: string | null; base: number; iva: number; cuantas: number }
    >();
    for (const c of comprado.facturas) {
      const suyo = deCada.get(c.nombre) ?? { nif: c.nif, base: 0, iva: 0, cuantas: 0 };
      suyo.base += c.base;
      suyo.iva += c.total === null ? 0 : c.total - c.base;
      suyo.cuantas += 1;
      deCada.set(c.nombre, suyo);
    }
    hojas.push({
      nombre: 'Compras por proveedor',
      filas: [
        ['Proveedor', 'NIF', 'Facturas', 'Base', 'IVA', 'Total'],
        ...[...deCada]
          .sort(([, a], [, b]) => b.base - a.base)
          .map(([nombre, s]): Casilla[] => [
            nombre,
            s.nif,
            s.cuantas,
            importe(s.base),
            importe(s.iva),
            importe(s.base + s.iva),
          ]),
      ],
    });
    hojas.push({
      nombre: 'Facturas de compra',
      filas: [
        ['Fecha', 'Qué', 'Número', 'Proveedor', 'NIF', 'Tipo', 'Base', 'IVA', 'Total'],
        ...comprado.facturas.flatMap((c): Casilla[][] => {
          const principio: Casilla[] = [
            { fecha: c.fecha },
            c.abono ? 'Abono' : 'Factura',
            c.numero,
            c.nombre,
            c.nif,
          ];
          return c.bases === null
            ? [
                [
                  ...principio,
                  'Sin saber',
                  importe(c.base),
                  importe(c.total === null ? null : c.total - c.base),
                  importe(c.total),
                ],
              ]
            : c.bases.map((b) => [
                ...principio,
                comoSeDiceElTipo(b.tipo),
                importe(b.base),
                importe(b.cuota),
                importe(b.base + b.cuota),
              ]);
        }),
      ],
    });
    if (comprado.sinFactura.length > 0) {
      hojas.push({
        nombre: 'Albaranes sin factura',
        filas: [
          ['Fecha', 'Proveedor', 'Número', 'Base'],
          ...comprado.sinFactura.map((a): Casilla[] => [
            { fecha: a.fecha },
            a.proveedor,
            a.numero,
            importe(a.base),
          ]),
        ],
      });
    }
  }

  if (que.includes('horas')) {
    hojas.push({
      nombre: 'Horas del equipo',
      filas: [
        ['Persona', ...losMeses(t).map(conMayuscula), 'Total'],
        ...horas.map((h): Casilla[] => [
          h.persona,
          ...h.meses.map(enHoras),
          enHoras(h.meses.reduce((s, x) => s + x, 0)),
        ]),
      ],
    });
  }
  return hojas;
}

// ── El fichero ───────────────────────────────────────────────────────────────

const NOMBRE_DEL_PROGRAMA: Readonly<Record<ProgramaDeLaGestoria, string>> = {
  a3: 'A3',
  sage: 'Sage 50',
  contasol: 'Contasol',
  holded: 'Holded',
};

/** Dónde se importa en cada uno, de su propia documentación. */
const DONDE_SE_IMPORTA: Readonly<Record<ProgramaDeLaGestoria, string>> = {
  a3: 'SUENLACE.DAT se importa en a3asesor eco o con: Utilidades › Importar/Exportar › Enlace contable. El botón «Chequeo» lo revisa antes de importarlo.',
  sage: 'facturas.xlsx se importa en Sage 50 con su complemento «Importador Excel de facturas en asientos». El tipo de IVA lo pone Sage con las equivalencias de su configuración.',
  contasol:
    'IVR.ods lleva las ventas e IVS.ods, las compras, si las hay. Se importan en Contasol con la importación de Excel y Calc. Los datos empiezan en la primera fila, sin cabecera.',
  holded:
    'libro-diario.xlsx se importa en Holded: Menú › Importar › Libro diario. Son asientos: si las facturas ya están en Holded, se duplicarían.',
};

function losDelPrograma(
  programa: ProgramaDeLaGestoria,
  d: LoDelTrimestre,
  que: readonly LoDeLaGestoria[],
  cuentas: CuentasDeLaGestoria,
): readonly UnFichero[] {
  const lo = {
    ventas: que.includes('iva') ? d.emitido.ventas : [],
    compras: que.includes('compras') ? d.comprado.facturas : [],
    cuentas,
  };
  // Un fichero sin nada dentro da error al importarlo, y no diría por qué.
  if (lo.ventas.length === 0 && lo.compras.every((c) => c.bases === null)) {
    throw new FalloDeAplicacion('faltan_datos', {
      campos: ['formato'],
      porque: `Este trimestre no tiene ventas ni facturas de compra que pasar a ${NOMBRE_DEL_PROGRAMA[programa]}. Elige Excel: lleva lo demás.`,
    });
  }
  switch (programa) {
    case 'a3':
      return [{ nombre: 'SUENLACE.DAT', contenido: new TextEncoder().encode(elFicheroDeA3(lo)) }];
    case 'sage':
      return [{ nombre: 'facturas.xlsx', contenido: unExcel([laHojaDeSage(lo)]) }];
    case 'contasol': {
      const { repercutido, soportado } = lasHojasDeContasol(lo);
      return [
        { nombre: 'IVR.ods', hoja: repercutido },
        { nombre: 'IVS.ods', hoja: soportado },
      ]
        .filter(({ hoja }) => hoja.filas.length > 0)
        .map(({ nombre, hoja }) => ({ nombre, contenido: unCalc([hoja]) }));
    }
    case 'holded':
      return [{ nombre: 'libro-diario.xlsx', contenido: unExcel([laHojaDeHolded(lo)]) }];
  }
}

const sinTildes = (texto: string) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const diaLargo = (fecha: string) =>
  new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

export async function elFicheroDeLaGestoria(
  contexto: Contexto,
  localId: string,
  pedido: {
    readonly trimestre: string;
    readonly formato: FormatoDeLaGestoria;
    readonly que: readonly LoDeLaGestoria[];
    /** Hasta hoy, si el trimestre no ha acabado. */
    readonly hasta: string;
  },
  datos: LoDelTrimestre,
  cuentas: CuentasDeLaGestoria,
): Promise<ElFichero> {
  const t = elTrimestre(pedido.trimestre);
  const marca = await laMarcaDelLocal(contexto, localId);
  const avisos = loQueHayQueMirar(datos, pedido.que);
  const hojas = lasHojas(datos, t, pedido.que);
  const nombre = `${datos.emitido.deprueba && pedido.que.includes('iva') ? 'prueba-' : ''}${sinTildes(marca.nombreDelLocal)}-${String(t.anio)}-t${String(t.numero)}`;
  const suPeriodo = `Del ${diaLargo(t.desde)} al ${diaLargo(pedido.hasta)}`;

  if (pedido.formato === 'pdf') {
    return hacerElPdf(
      contexto,
      documentoDeLaGestoria({
        marca,
        trimestre: comoSeDiceElTrimestre(t),
        debajo: suPeriodo,
        hechoEl: hechoEl(contexto.ahora, marca.zonaHoraria),
        hojas,
        avisos,
      }),
      // Once columnas en las ventas: tumbado caben sin partirse.
      {
        nombre: `${nombre}.pdf`,
        apaisado: true,
        pie: `${marca.nombreDelLocal} · ${comoSeDiceElTrimestre(t)}`,
      },
    );
  }

  const excel = unExcel([
    ...hojas,
    ...(avisos.length === 0
      ? []
      : [{ nombre: 'Para revisar', filas: [['Para revisar'], ...avisos.map((a) => [a])] }]),
  ]);
  if (!esDeUnPrograma(pedido.formato)) {
    return { nombre: `${nombre}.xlsx`, tipo: TIPO_DE_EXCEL, base64: enBase64(excel) };
  }
  const leeme = [
    `${marca.nombreDelLocal} · ${comoSeDiceElTrimestre(t)}`,
    suPeriodo,
    '',
    `Para ${NOMBRE_DEL_PROGRAMA[pedido.formato]}`,
    DONDE_SE_IMPORTA[pedido.formato],
    `Las cuentas: clientes ${cuentas.clientes}, proveedores ${cuentas.proveedores}, ventas ${cuentas.ventas}, compras ${cuentas.compras}, IVA repercutido ${cuentas.ivaDeVentas} e IVA soportado ${cuentas.ivaDeCompras}.`,
    '',
    `En ${nombre}.xlsx está todo, también los cobros y las horas, que el programa no lee.`,
    ...(avisos.length === 0 ? [] : ['', 'Para revisar', ...avisos.map((a) => `- ${a}`)]),
    '',
    'Estook prepara los datos. Los impuestos los presenta la gestoría.',
  ].join('\r\n');
  return {
    nombre: `${nombre}-${pedido.formato}.zip`,
    tipo: 'application/zip',
    base64: enBase64(
      unZip([
        ...losDelPrograma(pedido.formato, datos, pedido.que, cuentas),
        { nombre: `${nombre}.xlsx`, contenido: excel },
        // Con su marca de UTF-8, que el Bloc de notas lo lea con sus tildes.
        { nombre: 'LEEME.txt', contenido: new TextEncoder().encode(`\uFEFF${leeme}\r\n`) },
      ]),
    ),
  };
}
