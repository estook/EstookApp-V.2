import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  COMO_DE_SIEMPRE,
  abrirElCajonEnPapel,
  elCambioEnPapel,
  laComandaEnPapel,
  type ComoSeLeHabla,
  type PapelCompuesto,
} from '@estook/dominio';
import type { Dibujo, PapelParaDibujar } from '@estook/impresion';
import { ElAyudante, type ColaDeWindows, type PuertoUsb } from './el-ayudante.ts';
import { dondeEstaLaMac, laColaDelUsb, lasMacsDeArp } from './huella.ts';
import { laQueYaEsta, loQueHayEnWindows } from './buscar-en-windows.ts';
import { LosCaminos, type LosCaminosDeFuera } from './los-caminos.ts';
import { unaVuelta, type LoQueSeApunta, type TrabajoParaLaCaja } from './la-cola.ts';

/**
 * **Impresoras de todas las marcas** (la caja 1.10.0, decisión 0179): la huella, lo que se encuentra
 * en Windows, cada camino y la que se vuelve a encontrar sola. Sin Windows ni impresoras: el ayudante
 * y la red son de mentira.
 */

function unaComanda(): PapelCompuesto {
  return laComandaEnPapel({
    sitio: 'cocina',
    que: 'nueva',
    copia: false,
    mesa: 'Mesa 4',
    personas: 2,
    camarero: 'Sara',
    hora: '13:42',
    alergiasDeLaMesa: [],
    notaDeLaMesa: null,
    pases: [
      {
        numero: 1,
        espera: false,
        lineas: [
          {
            cantidad: 2,
            nombre: 'Caña',
            opciones: [],
            nota: null,
            pesoGramos: null,
            alergenos: [],
          },
        ],
      },
    ],
    motivo: null,
    quien: null,
    aparato: 'Comandero',
  });
}

const como = (cambios: Partial<ComoSeLeHabla>): ComoSeLeHabla => ({
  ...COMO_DE_SIEMPRE,
  ...cambios,
});

/** Un ayudante y una red de mentira que apuntan todo lo que les llega. */
function deMentira(sabeDibujar = true) {
  const visto: { que: string; donde: string; bytes?: Uint8Array }[] = [];
  const ayudante: NonNullable<LosCaminosDeFuera['ayudante']> = {
    crudo: (cola, bytes) => {
      visto.push({ que: 'crudo', donde: cola, bytes });
      return Promise.resolve({ salio: true, porque: null });
    },
    estado: (cola) => {
      visto.push({ que: 'estado', donde: cola });
      return Promise.resolve('lista');
    },
    dibujar: (papel: PapelParaDibujar) => {
      visto.push({ que: 'dibujar', donde: '' });
      if (!sabeDibujar) return Promise.resolve(null);
      return Promise.resolve(
        papel.trozos.map((): Dibujo => ({ anchoEnBytes: 2, filas: Uint8Array.from([1, 2, 3, 4]) })),
      );
    },
    pagina: (cola) => {
      visto.push({ que: 'pagina', donde: cola });
      return Promise.resolve({ salio: true, porque: null });
    },
    pegatina: (p) => {
      visto.push({ que: 'pegatina', donde: `${String(p.ancho)}x${String(p.alto)}` });
      return Promise.resolve(
        sabeDibujar ? { anchoEnBytes: 1, filas: Uint8Array.from([0x80]) } : null,
      );
    },
    pegatinaPagina: (cola, _escrita, tamano, cuantas) => {
      visto.push({
        que: 'pegatina_pagina',
        donde: `${cola} ${String(tamano.anchoMm)}x${String(tamano.altoMm)} x${String(cuantas)}`,
      });
      return Promise.resolve({ salio: true, porque: null });
    },
    serie: (puerto, bytes) => {
      visto.push({ que: 'serie', donde: puerto, bytes });
      return Promise.resolve({ salio: true, porque: null, leido: Uint8Array.from([0x14]) });
    },
    opos: (nombre, accion) => {
      visto.push({ que: `opos_${accion}`, donde: nombre });
      return Promise.resolve({ salio: true, porque: null, abierto: true });
    },
  };
  const fuera: LosCaminosDeFuera = {
    ayudante,
    mandarPorLaRed: (direccion, bytes) => {
      visto.push({ que: 'red', donde: direccion, bytes });
      return Promise.resolve({ salio: true, porque: null });
    },
    papelPorLaRed: () => Promise.resolve('bien'),
    contestaEnLaRed: () => Promise.resolve(true),
    unBytePorLaRed: (direccion) => {
      visto.push({ que: 'byte', donde: direccion });
      return Promise.resolve(0x16);
    },
  };
  return { visto, caminos: new LosCaminos(fuera) };
}

const empiezaPor = (b: Uint8Array | undefined, ...cabeza: number[]) =>
  b !== undefined && cabeza.every((x, i) => b[i] === x);

describe('la huella: que se reconozcan siempre', () => {
  it('lee la tabla ARP de Windows, en castellano y en inglés', () => {
    const tabla = lasMacsDeArp(
      [
        'Interfaz: 192.168.1.20 --- 0x7',
        '  Dirección de Internet          Dirección física      Tipo',
        '  192.168.1.1           a4-2b-b0-11-22-33     dinámico',
        '  192.168.1.50          00-26-ab-9f-10-2e     dinámico',
        '  192.168.1.255         ff-ff-ff-ff-ff-ff     estático',
        '  Internet Address      Physical Address      Type',
        '  10.0.0.7              00:11:62:AA:BB:CC     dynamic',
      ].join('\r\n'),
    );
    expect(tabla.get('192.168.1.50')).toBe('00:26:ab:9f:10:2e');
    expect(tabla.get('10.0.0.7')).toBe('00:11:62:aa:bb:cc');
    expect(tabla.has('Interfaz:')).toBe(false);
  });

  it('encuentra la IP nueva de su MAC entre las que contestan', () => {
    const tabla = new Map([
      ['192.168.1.50', '00:26:ab:00:00:01'],
      ['192.168.1.77', '00:26:ab:9f:10:2e'],
    ]);
    expect(
      dondeEstaLaMac('00:26:ab:9f:10:2e', tabla, ['192.168.1.50:9100', '192.168.1.77:9100']),
    ).toBe('192.168.1.77:9100');
    expect(dondeEstaLaMac('00:26:ab:ff:ff:ff', tabla, ['192.168.1.50:9100'])).toBeNull();
  });

  it('encuentra la cola de una USB enchufada en otro puerto; dos iguales sin número, no adivina', () => {
    const colas: ColaDeWindows[] = [
      {
        nombre: 'EPSON TM-T20III',
        puerto: 'USB001',
        controlador: 'EPSON',
        desconectada: true,
        estado: 'no_responde',
      },
      {
        nombre: 'EPSON TM-T20III (Copia 1)',
        puerto: 'USB002',
        controlador: 'EPSON',
        desconectada: false,
        estado: 'lista',
      },
      {
        nombre: 'POS-80',
        puerto: 'USB003',
        controlador: 'POS-80',
        desconectada: false,
        estado: 'lista',
      },
      {
        nombre: 'POS-80 (2)',
        puerto: 'USB004',
        controlador: 'POS-80',
        desconectada: false,
        estado: 'lista',
      },
    ];
    const puertos: PuertoUsb[] = [
      { puerto: 'USB001', vid: '04b8', pid: '0e28', serie: 'X5E1234', conectado: false },
      { puerto: 'USB002', vid: '04b8', pid: '0e28', serie: 'X5E1234', conectado: true },
      { puerto: 'USB003', vid: '0416', pid: '5011', serie: null, conectado: true },
      { puerto: 'USB004', vid: '0416', pid: '5011', serie: null, conectado: true },
    ];
    expect(laColaDelUsb({ vid: '04b8', pid: '0e28', serie: 'X5E1234' }, colas, puertos)).toBe(
      'EPSON TM-T20III (Copia 1)',
    );
    expect(laColaDelUsb({ vid: '0416', pid: '5011', serie: null }, colas, puertos)).toBeNull();
  });
});

describe('lo que se encuentra en Windows', () => {
  it('colas, USB sin controlador, puertos serie y Bluetooth, y cajones OPOS; sin PDF ni fax', () => {
    const encontradas = loQueHayEnWindows(
      [
        {
          nombre: 'Microsoft Print to PDF',
          puerto: 'PORTPROMPT:',
          controlador: 'Microsoft Print To PDF',
          desconectada: false,
          estado: 'lista',
        },
        {
          nombre: 'Fax',
          puerto: 'SHRFAX:',
          controlador: 'Microsoft Shared Fax Driver',
          desconectada: false,
          estado: 'lista',
        },
        {
          nombre: 'Star TSP100 Cutter',
          puerto: 'USB001',
          controlador: 'Star TSP100 Cutter (TSP143)',
          desconectada: false,
          estado: 'lista',
        },
        {
          nombre: 'HP LaserJet de la oficina',
          puerto: 'WSD-1234',
          controlador: 'HP Universal Printing PCL 6',
          desconectada: false,
          estado: 'lista',
        },
      ],
      [
        { puerto: 'USB001', vid: '0519', pid: '0003', serie: '1234', conectado: true },
        { puerto: 'USB002', vid: '0416', pid: '5011', serie: null, conectado: true },
        { puerto: 'USB003', vid: '04b8', pid: '0202', serie: null, conectado: false },
      ],
      [
        { puerto: 'COM3', nombre: 'Standard Serial over Bluetooth link (COM3)' },
        { puerto: 'COM5', nombre: 'USB Cash Drawer (COM5)' },
      ],
      ['CashDrawer1'],
      [
        {
          id: 'ya',
          direccion: 'otra',
          camino: 'usb',
          como: { huella: { usb: { vid: '0519', pid: '0003', serie: '1234' } } },
        },
      ],
    );
    expect(encontradas.map((e) => [e.camino, e.direccion, e.clase, e.idioma])).toEqual([
      ['usb', 'Star TSP100 Cutter', 'impresora', 'star_grafico'],
      ['windows', 'HP LaserJet de la oficina', 'impresora', 'controlador'],
      ['usb', 'USB002', 'impresora', 'escpos'],
      ['serie', 'COM3', 'impresora', 'escpos'],
      ['serie', 'COM5', 'cajon', 'escpos'],
      ['opos', 'CashDrawer1', 'cajon', 'escpos'],
    ]);
    // La Star ya estaba dada de alta (por su huella, aunque cambió de cola).
    expect(encontradas[0]?.yaDadaDeAlta).toBe('ya');
    // La china por USB, sin cola: «sin controlador», y se le pregunta «¿Qué ves?».
    expect(encontradas[2]).toMatchObject({
      sinControlador: true,
      conocida: false,
      modelo: 'Impresora USB genérica',
    });
    expect(encontradas[3]?.modelo).toBe('Bluetooth (COM3)');
  });

  it('la ya dada de alta se reconoce por su dirección o por su MAC', () => {
    const suyas = [
      { id: 'a', direccion: '192.168.1.50:9100' },
      {
        id: 'b',
        direccion: '192.168.1.60:9100',
        camino: 'red',
        como: { huella: { mac: '00:26:ab:9f:10:2e' } },
      },
    ];
    expect(laQueYaEsta(suyas, 'red', '192.168.1.50:9100', {})).toBe('a');
    expect(laQueYaEsta(suyas, 'red', '192.168.1.99:9100', { mac: '00:26:ab:9f:10:2e' })).toBe('b');
    expect(laQueYaEsta(suyas, 'usb', '192.168.1.50:9100', {})).toBeNull();
  });
});

describe('cada impresora por su camino', () => {
  it('ESC/POS por la red, como siempre; por USB, en crudo por su cola', async () => {
    const { visto, caminos } = deMentira();
    await caminos.mandar({ direccion: '192.168.1.50:9100', anchoMm: 80 }, unaComanda());
    await caminos.mandar({ direccion: 'POS-80', anchoMm: 80, camino: 'usb' }, unaComanda());
    expect(visto.map((v) => [v.que, v.donde])).toEqual([
      ['red', '192.168.1.50:9100'],
      ['crudo', 'POS-80'],
    ]);
    // ESC @ al empezar y ESC t con la 858.
    expect(empiezaPor(visto[1]?.bytes, 0x1b, 0x40)).toBe(true);
  });

  it('una Star TSP100 va como imagen (la dibuja el ayudante) y empieza en modo imagen de Star', async () => {
    const { visto, caminos } = deMentira();
    const salio = await caminos.mandar(
      {
        direccion: 'Star TSP100',
        anchoMm: 80,
        camino: 'usb',
        como: como({ idioma: 'star_grafico', letras: 'imagen' }),
      },
      unaComanda(),
    );
    expect(salio.salio).toBe(true);
    expect(visto.map((v) => v.que)).toEqual(['dibujar', 'crudo']);
    // ESC * r A: entrar en modo imagen.
    expect(empiezaPor(visto[1]?.bytes, 0x1b, 0x2a, 0x72, 0x41)).toBe(true);
  });

  it('un cambio se dibuja tachado; **si no se puede dibujar, sale en letra** y no se pierde (0218)', async () => {
    const cambio = elCambioEnPapel({
      sitio: 'cocina',
      hora: '14:07',
      mesa: 'Mesa 7',
      cambio: { que: 'mesa', antes: 'Mesa 4', ahora: 'Mesa 7' },
      vez: 1,
      quien: 'Lucía',
      aparato: 'Comandero 1',
    });
    const cocina = { direccion: '192.168.1.50:9100', anchoMm: 80, como: como({ imagenes: true }) };
    const bien = deMentira();
    expect((await bien.caminos.mandar(cocina, cambio)).salio).toBe(true);
    expect(bien.visto.map((v) => v.que)).toEqual(['dibujar', 'red']);

    const mal = deMentira(false);
    expect((await mal.caminos.mandar(cocina, cambio)).salio).toBe(true);
    expect(mal.visto.map((v) => v.que)).toEqual(['dibujar', 'red']);
    expect(Buffer.from(mal.visto[1]?.bytes ?? []).toString('latin1')).toContain('ANTES: MESA 4');

    // La que no ha pasado su prueba, en letra y sin intentarlo.
    const sinProbar = deMentira();
    await sinProbar.caminos.mandar({ direccion: '192.168.1.50:9100', anchoMm: 80 }, cambio);
    expect(sinProbar.visto.map((v) => v.que)).toEqual(['red']);
  });

  it('la de oficina, por su controlador; el cajón OPOS solo se abre', async () => {
    const { visto, caminos } = deMentira();
    await caminos.mandar(
      { direccion: 'HP', anchoMm: 80, camino: 'windows', como: como({ idioma: 'controlador' }) },
      unaComanda(),
    );
    const opos = { direccion: 'CashDrawer1', anchoMm: 80, camino: 'opos' as const };
    expect((await caminos.mandar(opos, unaComanda())).salio).toBe(false);
    expect((await caminos.mandar(opos, abrirElCajonEnPapel())).salio).toBe(true);
    expect(await caminos.elCajon(opos)).toBe('abierto');
    expect(visto.map((v) => [v.que, v.donde])).toEqual([
      ['pagina', 'HP'],
      ['opos_abrir', 'CashDrawer1'],
      ['opos_como', 'CashDrawer1'],
    ]);
  });

  it('a un cajón suelto por el puerto serie no se le pregunta nada: se abriría', async () => {
    const { visto, caminos } = deMentira();
    const cajon = {
      direccion: 'COM5',
      anchoMm: 80,
      camino: 'serie' as const,
      clase: 'cajon' as const,
    };
    expect(await caminos.comoEsta(cajon)).toBe('bien');
    expect(await caminos.elSensor(cajon)).toBeNull();
    expect(visto).toHaveLength(0);
    await caminos.mandar(cajon, abrirElCajonEnPapel());
    expect(visto.map((v) => v.que)).toEqual(['serie']);
  });

  it('el sensor del cajón, con lo aprendido: alto o bajo según el cajón', async () => {
    const { caminos } = deMentira();
    const red = { direccion: '192.168.1.50:9100', anchoMm: 80 };
    // La red contesta 0x16: el bit 0x04 encendido.
    expect(await caminos.elCajon(red)).toBeNull();
    expect(
      await caminos.elCajon({
        ...red,
        como: como({ cajon: { patilla: '2', sensor: 'abierto_alto' } }),
      }),
    ).toBe('abierto');
    expect(
      await caminos.elCajon({
        ...red,
        como: como({ cajon: { patilla: '2', sensor: 'abierto_bajo' } }),
      }),
    ).toBe('cerrado');
  });
});

describe('la que el router cambió de dirección', () => {
  it('no responde, se vuelve a encontrar por su huella, se imprime allí y se le dice a la API', async () => {
    const apuntado: LoQueSeApunta[] = [];
    const nuevas: [string, string][] = [];
    const mandadas: string[] = [];
    const trabajo: TrabajoParaLaCaja = {
      id: 't1',
      tipo: 'comanda',
      papel: unaComanda(),
      impresora: {
        id: 'cocina',
        nombre: 'Cocina',
        direccion: '192.168.1.50:9100',
        anchoMm: 80,
        camino: 'red',
        como: como({ huella: { mac: '00:26:ab:9f:10:2e' } }),
      },
      reserva: null,
    };
    await unaVuelta({
      leerLaCola: () =>
        Promise.resolve({ trabajos: [trabajo], temaAlSegundo: null, impresoras: [] }),
      apuntar: (lo) => {
        apuntado.push(lo);
        return Promise.resolve();
      },
      comoEsta: (i) =>
        Promise.resolve(i.direccion === '192.168.1.77:9100' ? 'bien' : 'no_responde'),
      mandar: (i) => {
        mandadas.push(i.direccion);
        return Promise.resolve({ salio: true, porque: null });
      },
      volverAEncontrar: () => Promise.resolve('192.168.1.77:9100'),
      apuntarLaDireccion: (id, direccion) => {
        nuevas.push([id, direccion]);
        return Promise.resolve();
      },
    });
    expect(mandadas).toEqual(['192.168.1.77:9100']);
    expect(nuevas).toEqual([['cocina', '192.168.1.77:9100']]);
    expect(apuntado[0]?.trabajos[0]).toMatchObject({ salio: true, por_la_reserva: false });
    expect(apuntado[0]?.impresoras).toEqual([{ id: 'cocina', estado: 'lista' }]);
  });
});

describe('el ayudante', () => {
  /** Un ayudante de mentira en Node: contesta cada orden con su id, y se para con «adios». */
  const SCRIPT = `
    process.stdout.write(JSON.stringify({ listo: true, version: 1 }) + '\\n');
    let resto = '';
    process.stdin.on('data', (t) => {
      resto += t;
      let fin;
      while ((fin = resto.indexOf('\\n')) >= 0) {
        const orden = JSON.parse(resto.slice(0, fin));
        resto = resto.slice(fin + 1);
        if (orden.que === 'adios') process.exit(0);
        if (orden.que === 'puertos') {
          process.stdout.write(JSON.stringify({ id: orden.id, ok: true, puertos: [{ puerto: 'COM3', nombre: 'COM3' }] }) + '\\n');
        } else if (orden.que === 'callado') {
          // No contesta.
        } else {
          process.stdout.write(JSON.stringify({ id: orden.id, ok: false, porque: 'No sé hacer «' + orden.que + '»' }) + '\\n');
        }
      }
    });
  `;
  const arrancar = () => spawn(process.execPath, ['-e', SCRIPT]);

  it('contesta cada orden por su id, no se cuelga si no contesta y se vuelve a arrancar si se para', async () => {
    let arrancado = 0;
    const ayudante = new ElAyudante('ayudante', () => {
      arrancado += 1;
      return arrancar();
    });
    try {
      expect(await ayudante.puertos()).toEqual([{ puerto: 'COM3', nombre: 'COM3' }]);
      expect(await ayudante.pedir({ que: 'otra' })).toMatchObject({
        ok: false,
        porque: 'No sé hacer «otra»',
      });
      expect(await ayudante.pedir({ que: 'callado' }, 200)).toEqual({
        ok: false,
        porque: 'No responde',
      });
      expect(await ayudante.pedir({ que: 'adios' }, 2_000)).toEqual({
        ok: false,
        porque: 'El ayudante se paró',
      });
      expect(await ayudante.puertos()).toHaveLength(1);
      expect(arrancado).toBe(2);
    } finally {
      ayudante.parar();
    }
  });

  it('sin el ayudante, todo contesta que no, sin romperse', async () => {
    const ayudante = new ElAyudante('C:\\no-existe\\estook-ayudante.exe');
    expect(await ayudante.impresoras()).toEqual({ colas: [], puertosUsb: [] });
    expect(await ayudante.crudo('POS-80', Uint8Array.from([1]))).toMatchObject({ salio: false });
  });
});
