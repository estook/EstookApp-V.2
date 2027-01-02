import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CUENTAS_DE_FABRICA, elTrimestreDe, fechaEnElLocal, otroTrimestre } from '@estook/dominio';
import { elFallo, losDatos } from './despachador.ts';
import { dondeSonLas, levantarUnBar, ROSA, SARA, type UnBar } from './un-bar-que-cobra.ts';

/**
 * **La gestoría** (0243), contra la base y por la API entera:
 *
 *   · el IVA de lo emitido es el de lo vendido: con una factura canjeada, un abono, una corrección y un anulado
 *   · los cobros son los de la caja, y no cuentan dos veces un día
 *   · las compras, con el IVA de su papel; lo que no se sabe, se dice y no se reparte a ojo
 *   · lo ve quien lleva la empresa y su gestoría, y nadie más; mandarlo, solo quien la lleva
 */
const PABLO = 'pablo@ejemplo.estook.com'; // dueño de Casa Lola, otra empresa
const ASESORIA = 'asesoria@ejemplo.estook.com';
const EMPRESA = {
  clase: 'empresa',
  nombre: 'Ejemplo Norte',
  identificador: 'B84935048',
  domicilio: 'Pol. Ugaldeguren 4, Zamudio',
} as const;

interface LaGestoria {
  readonly trimestre: { id: string; enCurso: boolean; anterior: string; siguiente: string | null };
  readonly hay: Record<'iva' | 'cobros' | 'compras' | 'horas', boolean>;
  readonly avisos: Record<'iva' | 'cobros' | 'compras' | 'horas', readonly string[]>;
  readonly formatos: readonly string[];
  readonly mia: {
    correo: string | null;
    cuentas: Record<string, string | null>;
    enviado: { de: string; por: string | null } | null;
  };
  readonly puedeEnviar: boolean;
}

let bar: UnBar;
/**
 * En este local siempre es mediodía, así que el día del calendario y el de su jornada son el mismo. De madrugada no lo
 * son: a la una de la noche del 2 de enero la caja sigue en el 1, y la prueba cerraba a mano justo el día de sus tickets
 * (lección 458).
 */
const ZONA = dondeSonLas(12);
const hoy = () => fechaEnElLocal(bar.ahora(), ZONA);
const laGestoria = (trimestre?: string) =>
  bar.leer<LaGestoria>('la_gestoria', trimestre === undefined ? {} : { trimestre });

/** Los ficheros de un ZIP sin comprimir, por su nombre. */
function abrir(base64: string): Map<string, Buffer> {
  const zip = Buffer.from(base64, 'base64');
  const dentro = new Map<string, Buffer>();
  let i = 0;
  while (zip.readUInt32LE(i) === 0x04034b50) {
    const largo = zip.readUInt32LE(i + 18);
    const nombre = zip.readUInt16LE(i + 26);
    const empieza = i + 30 + nombre + zip.readUInt16LE(i + 28);
    dentro.set(
      zip.subarray(i + 30, i + 30 + nombre).toString('utf8'),
      zip.subarray(empieza, empieza + largo),
    );
    i = empieza + largo;
  }
  return dentro;
}

const bajar = (formato: string, que = 'iva,cobros,compras,horas', trimestre?: string) =>
  bar.leer<{ nombre: string; tipo: string; base64: string }>('el_trimestre_en_un_fichero', {
    formato,
    que,
    ...(trimestre === undefined ? {} : { trimestre }),
  });

/** Las filas de una hoja del Excel, por su nombre, con cada casilla en texto y sin su IVA de más. */
async function laHoja(nombre: string, trimestre?: string): Promise<string[][]> {
  const libro = abrir((await bajar('excel', undefined, trimestre)).base64);
  const nombres = [
    ...(libro.get('xl/workbook.xml')?.toString('utf8') ?? '').matchAll(/<sheet name="([^"]*)"/g),
  ].map((m) => m[1]);
  const cual = nombres.indexOf(nombre);
  expect(cual, `${nombre}, en ${nombres.join(' | ')}`).toBeGreaterThanOrEqual(0);
  const xml = libro.get(`xl/worksheets/sheet${String(cual + 1)}.xml`)?.toString('utf8') ?? '';
  return [...xml.matchAll(/<row[^>]*>(.*?)<\/row>/gs)].map((fila) =>
    // Una casilla vacía no se escribe: cada una va en su columna, por su letra.
    [...(fila[1] ?? '').matchAll(/<c r="([A-Z]+)\d+"[^>]*?(?:\/>|>(.*?)<\/c>)/gs)].reduce<string[]>(
      (casillas, c) => {
        casillas[(c[1] ?? 'A').charCodeAt(0) - 65] = (c[2] ?? '').replace(/<[^>]*>/g, '');
        return casillas;
      },
      [],
    ),
  );
}

const delIva = async (que: string, trimestre?: string) =>
  (await laHoja('IVA por tipos', trimestre))
    .filter((f) => f[0] === que)
    .map((f) => [Number(f[2]), Number(f[3])]);

const unTicket = async (importe = 1100, plato = 'Hamburguesa') =>
  bar.cobrar(await bar.pedir('mesa', [{ plato }]), { importe });

beforeAll(async () => {
  bar = await levantarUnBar({ zonaHoraria: ZONA });
  await bar.comoDuena('delete from estook.linea_de_cierre');
  await bar.comoDuena('delete from estook.cierre_de_caja where local_id = $1', [bar.local]);
  // Rosa lleva la empresa, como quien se da de alta, y tiene su gestoría.
  await bar.comoDuena(
    `update estook.membresia set rol = 'direccion', alcance = 'organizacion', local_id = null
      where persona_id = $1`,
    [await bar.base.personaPorCorreo(ROSA)],
  );
  await bar.comoDuena(
    `insert into estook.membresia (persona_id, organizacion_id, alcance, rol)
     select $1, organizacion_id, 'organizacion', 'gestoria' from estook.local where id = $2`,
    [await bar.base.personaPorCorreo(ASESORIA), bar.local],
  );
  await bar.enEstook();
}, 120_000);

afterAll(async () => {
  await bar.base.cerrar();
});

describe('sin nada todavía', () => {
  it('lo dice, y se puede mirar el trimestre de antes', async () => {
    const g = await laGestoria();
    expect(g.trimestre).toMatchObject({
      id: elTrimestreDe(hoy()).id,
      enCurso: true,
      siguiente: null,
    });
    expect(g.hay.iva).toBe(false);
    expect(g.mia).toEqual({ correo: null, cuentas: CUENTAS_DE_FABRICA, enviado: null });
    expect(g.puedeEnviar).toBe(true);
    expect(g.formatos).toEqual(['excel', 'pdf', 'a3', 'sage', 'contasol', 'holded']);
    // Para un programa no sale un fichero vacío: se dice.
    expect(
      elFallo(
        await bar.api.consultar(await bar.enEstook(), 'el_trimestre_en_un_fichero', {
          formato: 'sage',
          que: 'iva,compras',
        }),
      ),
    ).toBe('faltan_datos');
    const antes = await laGestoria(g.trimestre.anterior);
    expect(antes.trimestre).toMatchObject({ enCurso: false, siguiente: g.trimestre.id });
    // Un trimestre que no ha empezado, o mal escrito, no.
    const rosa = await bar.enEstook();
    for (const trimestre of [otroTrimestre(g.trimestre.id, 1).id, '2026-T5']) {
      expect(elFallo(await bar.api.consultar(rosa, 'la_gestoria', { trimestre }))).toBe(
        'faltan_datos',
      );
    }
  });
});

describe('el IVA de las ventas', () => {
  // Uno detrás de otro, sobre la misma mesa: en un solo paso se comía el tope de tiempo (lección 422).
  let mesa: Awaited<ReturnType<typeof bar.cobrar>>;

  it('es el de lo emitido: los tickets, cada uno con su tipo', async () => {
    // 33,00 € al 10 %: 30,00 de base.
    mesa = await bar.cobrar(
      await bar.pedir('mesa', [
        { plato: 'Hamburguesa', cantidad: 2 },
        { plato: 'Caña', cantidad: 5 },
      ]),
      {
        importe: 3300,
        pagos: [
          { forma: 'efectivo', importe: 1300, entregado: 2000 },
          { forma: 'tarjeta', importe: 2000 },
        ],
      },
    );
    // Una botella para llevar va al 21 %: 10,00 de base.
    await bar.cobrar(await bar.pedir('para_llevar', [{ plato: 'Botella' }]), { importe: 1210 });
    expect(await delIva('IVA repercutido')).toEqual([
      [30, 3],
      [10, 2.1],
    ]);
  });

  it('una factura en lugar del ticket vende lo mismo, una sola vez', async () => {
    // Y ya con su cliente.
    const canjeado = await unTicket();
    const conEl = await delIva('IVA repercutido');
    await bar.hacer('hacer_factura_de_tickets', {
      ticket_ids: [canjeado.documentoId],
      cliente: EMPRESA,
    });
    expect(await delIva('IVA repercutido')).toEqual(conEl);
    expect(conEl[0]).toEqual([40, 4]);
  });

  it('una caña devuelta resta, y lo anulado también', async () => {
    await bar.devolver(mesa.documentoId, 'Caña', 1, 'de_mas');
    const anulado = await unTicket();
    await bar.haciendaDiceQueSi(anulado.documentoId);
    await bar.hacer('anular_el_documento', {
      documento_id: anulado.documentoId,
      motivo: 'duplicado',
    });
    const conSuAnulado = [
      [38, 3.8],
      [10, 2.1],
    ];
    expect(await delIva('IVA repercutido')).toEqual(conSuAnulado);
    // Y sigue igual cuando Hacienda lo confirma.
    const suAnulacion = bar.verifacti.registros.findLast((x) => x.operacion !== 'Alta');
    bar.verifacti.decirHacienda(suAnulacion?.uuid ?? '', 'Anulado');
    bar.adelantar(3);
    await bar.api.despachador.repasarDocumentos(
      { tokenDeSesion: null, correlacionId: crypto.randomUUID() },
      'el-reloj-de-las-pruebas',
    );
    expect(await delIva('IVA repercutido')).toEqual(conSuAnulado);
  });

  it('cuadra con lo vendido en el Resumen, y los cobros con lo que ha entrado', async () => {
    const r = await bar.leer<{ ahora: { vendido: number } }>('el_resumen', { periodo: 'dia' });
    expect(r.ahora.vendido).toBe(4800);
    const cobros = await laHoja('Cobros, con IVA');
    expect(cobros[0]).toEqual(['Día', 'Tarjeta', 'Efectivo', 'Bizum', 'Total']);
    // 48,00 más su IVA: 5,90.
    expect(Number(cobros.at(-1)?.at(-1))).toBe(53.9);
    expect(cobros).toHaveLength(3);
  });

  it('los tickets de un día van juntos; la factura y el abono, por su lado', async () => {
    const ventas = await laHoja('Ventas emitidas');
    expect(ventas.slice(1).map((f) => f[1])).toEqual([
      'Factura',
      'Abono',
      'Tickets del día',
      'Tickets del día',
    ]);
    const factura = ventas.find((f) => f[1] === 'Factura');
    expect(factura?.[6]).toBe('B84935048');
    // Dos: el canjeado va en su factura y el anulado no va.
    expect(ventas.find((f) => f[1] === 'Tickets del día')?.[4]).toBe('2');
  });

  it('corregir los datos de una factura no la cuenta dos veces', async () => {
    const antes = await delIva('IVA repercutido');
    const hecha = await bar.hacer<{ documentoId: string }>('hacer_factura_a_mano', {
      cliente: EMPRESA,
      lineas: [{ nombre: 'Comida de empresa', cantidad: 1, importe: 11_000, tipo: 0.1 }],
      cobrada: true,
    });
    const conElla = await delIva('IVA repercutido');
    expect(conElla[0]?.[0]).toBe((antes[0]?.[0] ?? 0) + 100);
    await bar.hacer('corregir_los_datos', {
      documento_id: hecha.documentoId,
      cliente: { ...EMPRESA, domicilio: 'Otra calle 5, Bilbao' },
    });
    expect(await delIva('IVA repercutido')).toEqual(conElla);
    // Y va como factura, no como abono: es la buena.
    expect((await laHoja('Ventas emitidas')).filter((f) => f[1] === 'Factura')).toHaveLength(2);
  });

  it('lo que Hacienda no acepta no suma, y se dice', async () => {
    const antes = await delIva('IVA repercutido');
    const malo = await unTicket();
    await bar.haciendaDiceQueNo(malo.documentoId);
    expect(await delIva('IVA repercutido')).toEqual(antes);
    const { avisos } = await laGestoria();
    expect(avisos.iva.join(' ')).toContain('1 documento no está aceptado por Hacienda');
    expect(avisos.iva.join(' ')).toContain('son de prueba');
  });
});

describe('las compras', () => {
  it('con el IVA de su papel; lo que no se sabe, se dice', async () => {
    const { proveedorId } = await bar.hacer<{ proveedorId: string }>('crear_proveedor', {
      nombre: 'Carnes de la Gestoría',
      cif: 'B00000042',
    });
    const fecha = hoy();
    const factura = async (numero: string, base: number, total: number | null) => {
      const { albaranId } = await bar.hacer<{ albaranId: string }>('recibir_albaran', {
        proveedor_id: proveedorId,
        numero: `ALB-${numero}`,
        lineas: [
          {
            producto_id: bar.producto['Carne'],
            formatos: 1,
            precio_centimos: base,
            importe_centimos: base,
          },
        ],
      });
      if (total === 0) return;
      await bar.hacer('registrar_factura', {
        proveedor_id: proveedorId,
        fecha,
        numero,
        base_centimos: base,
        total_centimos: total,
        albaranes: [albaranId],
      });
    };
    await factura('A-1', 20_000, 22_000);
    await factura('A-2', 5_000, null);
    // Y uno que todavía no trae la suya: su IVA no se deduce, y se dice.
    await factura('A-3', 1_000, 0);
    expect(await delIva('IVA soportado')).toEqual([[200, 20]]);
    const suyas = (await laHoja('Facturas de compra')).slice(1);
    expect(suyas.map((f) => [f[2], f[5]])).toEqual([
      ['A-1', '10 %'],
      ['A-2', 'Sin saber'],
    ]);
    const deCada = (await laHoja('Compras por proveedor')).find((f) =>
      f[0]?.startsWith('Carnes de la'),
    );
    expect(deCada?.slice(1, 4)).toEqual(['B00000042', '2', '250.00']);
    const avisos = (await laGestoria()).avisos.compras.join(' ');
    expect(avisos).toContain('1 factura de compra no tiene claro su IVA');
    expect(avisos).toContain('sin factura. Sin ella no se puede deducir su IVA');
  });
});

describe('los ficheros', () => {
  it('cada programa lleva el suyo, el Excel con todo y dónde se importa', async () => {
    for (const [formato, suyos] of [
      ['sage', ['facturas.xlsx']],
      ['contasol', ['IVR.ods', 'IVS.ods']],
      ['holded', ['libro-diario.xlsx']],
    ] as const) {
      const f = await bajar(formato);
      expect(f.nombre).toMatch(new RegExp(`^prueba-bar-centro-\\d{4}-t\\d-${formato}\\.zip$`));
      const dentro = [...abrir(f.base64).keys()];
      expect(dentro).toEqual([...suyos, expect.stringMatching(/\.xlsx$/), 'LEEME.txt']);
    }
    const pdf = await bajar('pdf');
    expect(pdf.nombre).toMatch(/\.pdf$/);
  });

  it('A3 pide antes el código de la empresa, y con él sale su fichero de 512', async () => {
    const rosa = await bar.enEstook();
    const pedir = () =>
      bar.api.consultar(rosa, 'el_trimestre_en_un_fichero', { formato: 'a3', que: 'iva,compras' });
    expect(elFallo(await pedir())).toBe('faltan_datos');
    await bar.hacer('guardar_mi_gestoria', {
      correo: null,
      cuentas: { ...CUENTAS_DE_FABRICA, empresa: '00042', ventas: '7000001' },
    });
    const dat = abrir(losDatos<{ base64: string }>(await pedir()).base64)
      .get('SUENLACE.DAT')
      ?.toString('latin1');
    expect((dat ?? '').length % 512).toBe(0);
    expect(dat?.slice(0, 6)).toBe('500042');
    expect(dat).toContain('7000001');
  });

  it('sin elegir nada, o con cobros solos para un programa, lo dice', async () => {
    const rosa = await bar.enEstook();
    for (const [formato, que] of [
      ['excel', ''],
      ['excel', 'nominas'],
      ['sage', 'cobros,horas'],
    ] as const) {
      expect(
        elFallo(await bar.api.consultar(rosa, 'el_trimestre_en_un_fichero', { formato, que })),
        `${formato} ${que}`,
      ).toBe('faltan_datos');
    }
  });
});

describe('enviarlo', () => {
  const pedido = { formato: 'excel', que: ['iva', 'cobros'] };

  it('a la gestoría, con copia a quien lo manda, y queda apuntado', async () => {
    const rosa = await bar.enEstook();
    // Sin su correo todavía, no.
    expect(elFallo(await bar.api.ejecutar(rosa, 'enviar_a_mi_gestoria', pedido))).toBe(
      'faltan_datos',
    );
    await bar.hacer('guardar_mi_gestoria', {
      correo: 'gestoria@correo-de-prueba.com',
      cuentas: { ...CUENTAS_DE_FABRICA, empresa: null },
    });
    expect(await bar.hacer('enviar_a_mi_gestoria', pedido)).toEqual({
      enviadoA: 'gestoria@correo-de-prueba.com',
      copiaA: ROSA,
    });
    const [suyo, copia] = bar.correo.mandados.slice(-2);
    expect(suyo?.para).toBe('gestoria@correo-de-prueba.com');
    expect(copia?.para).toBe(ROSA);
    expect(suyo?.asunto).toMatch(/^Bar Centro · \d\.º trimestre de \d{4}$/);
    expect(suyo?.adjuntos?.[0]?.nombre).toMatch(/\.xlsx$/);
    const { mia, trimestre } = await laGestoria();
    expect(mia.enviado).toMatchObject({ de: trimestre.id, por: 'Rosa' });
  });
});

describe('un día cerrado a mano', () => {
  it('está en los cobros, y se dice que no está en el IVA, aunque se sepa su tarjeta y su efectivo', async () => {
    const { trimestre } = await laGestoria();
    const { desde } = elTrimestreDe(hoy());
    // Uno en el trimestre de antes, que no tiene ni un ticket, y otro en este, que sí. **Nunca hoy**, que es
    // cuando se hacen los tickets de esta prueba: el día 2 de cada trimestre, el de este es el 1.
    const esHoy = Date.parse(hoy()) - Date.parse(desde) === 24 * 60 * 60_000;
    await bar.comoDuena(
      `insert into estook.cierre_de_caja (local_id, fecha_operativa, total_centimos, tarjeta_centimos, efectivo_centimos)
       values ($1, $2::date - 1, 50000, 30000, 20000), ($1, $2::date + $3::int, 50000, 30000, 20000)`,
      [bar.local, desde, esHoy ? 0 : 1],
    );
    expect((await laGestoria(trimestre.anterior)).avisos.iva.join(' ')).toContain(
      'No hay tickets de Estook TPV',
    );
    expect((await laGestoria()).avisos.iva).toContain(
      '1 día se cerró a mano: sus ventas están en los cobros, sin su IVA por tipos.',
    );
  });
});

describe('quién lo ve', () => {
  beforeAll(async () => {
    // Seis horas fichadas de Sara, y el código de la empresa en A3.
    await bar.comoDuena(
      `insert into estook.fichaje (local_id, persona_id, fecha_operativa, entro_en, salio_en, entro_sin_donde, salio_sin_donde)
       select $1, $2, ($3::timestamptz at time zone '${ZONA}')::date,
              $3::timestamptz - interval '6 hours', $3::timestamptz, 'no_la_da', 'no_la_da'`,
      [bar.local, await bar.base.personaPorCorreo(SARA), bar.ahora().toISOString()],
    );
    await bar.comoDuena(
      "update estook.gestoria_del_local set empresa = '00123' where local_id = $1",
      [bar.local],
    );
  });

  it('la gestoría lo mira y lo descarga, pero no lo manda ni cambia nada', async () => {
    const token = await bar.api.entrar(ASESORIA);
    // También lleva los papeles de otro negocio: elige este.
    const [suya] = await bar.comoDuena<{ id: string }>(
      'select organizacion_id::text as id from estook.local where id = $1',
      [bar.local],
    );
    losDatos(
      await bar.api.ejecutar(token, 'cambiar_de_contexto', {
        organizacion_id: suya?.id,
        local_id: bar.local,
      }),
    );
    const g = losDatos<LaGestoria>(await bar.api.consultar(token, 'la_gestoria'));
    expect(g.puedeEnviar).toBe(false);
    // Ve **lo mismo** que quien lleva la empresa: si la base le tapara algo, saldría un trimestre a medias.
    const deRosa = await laGestoria();
    expect(g.hay).toEqual({ iva: true, cobros: true, compras: true, horas: true });
    expect(g.avisos).toEqual(deRosa.avisos);
    for (const formato of ['excel', 'a3', 'sage', 'contasol', 'holded']) {
      const que = 'iva,cobros,compras,horas';
      const suyo = losDatos<{ base64: string }>(
        await bar.api.consultar(token, 'el_trimestre_en_un_fichero', { formato, que }),
      );
      const [ella, rosa] = [abrir(suyo.base64), abrir((await bajar(formato, que)).base64)];
      expect([...ella.keys()], formato).toEqual([...rosa.keys()]);
      for (const [nombre, dentro] of rosa) {
        expect(ella.get(nombre)?.equals(dentro), `${formato} · ${nombre}`).toBe(true);
      }
    }
    // De un fichaje solo le llegan las horas: ni la fila ni dónde se fichó.
    await bar.base.comoPersona(await bar.base.personaPorCorreo(ASESORIA), async () => {
      const { rows } = await bar.base.bd.query('select * from estook.fichaje');
      expect(rows).toEqual([]);
    });
    for (const [comando, datos] of [
      ['guardar_mi_gestoria', { correo: null, cuentas: CUENTAS_DE_FABRICA }],
      ['enviar_a_mi_gestoria', { formato: 'excel', que: ['iva'] }],
    ] as const) {
      expect(elFallo(await bar.api.ejecutar(token, comando, datos)), comando).toBe('sin_permiso');
    }
  });

  it('una camarera no, y otra empresa ve la suya, nunca esta', async () => {
    const sara = await bar.api.entrar(SARA);
    for (const [consulta, datos] of [
      ['la_gestoria', {}],
      ['el_trimestre_en_un_fichero', { formato: 'excel', que: 'iva' }],
    ] as const) {
      expect(elFallo(await bar.api.consultar(sara, consulta, datos)), consulta).toBe('sin_permiso');
    }
    const pablo = await bar.base.personaPorCorreo(PABLO);
    await bar.base.comoPersona(pablo, async () => {
      const { rows } = await bar.base.bd.query('select * from estook.gestoria_del_local');
      expect(rows).toEqual([]);
    });
    await bar.base.comoPersona(await bar.base.personaPorCorreo(SARA), async () => {
      const { rows } = await bar.base.bd.query('select * from estook.gestoria_del_local');
      expect(rows).toEqual([]);
    });
  });

  it('sin la tabla todavía, se descarga igual y al guardar lo dice (lección 225)', async () => {
    await bar.comoDuena('alter table estook.gestoria_del_local rename to gestoria_aparte');
    try {
      expect((await laGestoria()).mia.correo).toBeNull();
      expect((await bajar('excel')).nombre).toMatch(/\.xlsx$/);
      expect(
        elFallo(
          await bar.api.ejecutar(await bar.enEstook(), 'guardar_mi_gestoria', {
            correo: null,
            cuentas: CUENTAS_DE_FABRICA,
          }),
        ),
      ).toBe('todavia_no_disponible');
    } finally {
      await bar.comoDuena('alter table estook.gestoria_aparte rename to gestoria_del_local');
    }
  });
});

describe('un ticket de un trimestre y su factura en el siguiente', () => {
  it('ni el trimestre cerrado ni el nuevo cambian: la factura es de cuando se comió', async () => {
    const deAntes = (await laGestoria()).trimestre.id;
    const ticket = await unTicket();
    const cerrado = await delIva('IVA repercutido', deAntes);
    // Al décimo día del siguiente, se pase la prueba el día que se pase.
    const suDesde = Date.parse(`${otroTrimestre(deAntes, 1).desde}T12:00:00Z`);
    bar.adelantar(Math.ceil((suDesde - bar.ahora().getTime()) / 60_000) + 10 * 24 * 60);
    await bar.enEstook();
    const factura = await bar.hacer<{ documentoId: string; numero: string }>(
      'hacer_factura_de_tickets',
      { ticket_ids: [ticket.documentoId], cliente: EMPRESA },
    );
    const g = await laGestoria();
    expect(g.trimestre.anterior).toBe(deAntes);
    expect(await delIva('IVA repercutido', deAntes)).toEqual(cerrado);
    expect((await laHoja('Ventas emitidas', deAntes)).map((f) => f[2])).toContain(factura.numero);
    expect(await delIva('IVA repercutido')).toEqual([]);

    // Corregirle los datos, igual: lo vendido es lo mismo.
    await bar.hacer('corregir_los_datos', {
      documento_id: factura.documentoId,
      cliente: { ...EMPRESA, domicilio: 'Otra calle 5, Bilbao' },
    });
    expect(await delIva('IVA repercutido', deAntes)).toEqual(cerrado);
    expect(await delIva('IVA repercutido')).toEqual([]);
  });
});
