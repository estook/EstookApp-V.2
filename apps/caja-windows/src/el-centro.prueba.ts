import { pbkdf2Sync } from 'node:crypto';
import { createServer } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import {
  abrirElSobre,
  cerrarElSobre,
  elTicketDeLaCaja,
  laClaveConLaCaja,
  laHuellaDeLaLlave,
  type LoQueSePasaPorLaCaja,
  type LosPinDelCentro,
  type FechaOperativa,
  type PapelCompuesto,
} from '@estook/dominio';
import { ElCentro, type LoQueSabeElCentro, type ManosDelCentro } from './el-centro.ts';
import type { CobroParaFirmar, TicketFirmadoSinInternet } from './el-firmador.ts';

/**
 * **La caja de centro, sin internet** (T5 · 2 · 2, 0123): un comandero de mentira le habla en
 * http al 127.0.0.1 con sus sobres cerrados, como lo haría por el wifi del local. La impresora
 * es de mentira: se apunta lo que le llegaría.
 */

const ORIGEN = 'https://estook.com';
const CAJA = '00000000-0000-4000-8000-0000000000ca';
const COMANDERO = '00000000-0000-4000-8000-00000000c0de';
const OTRO_LOCAL = '00000000-0000-4000-8000-0000000000aa';
const LA_IMPRESORA = '192.168.1.50:9100';

const SABE: LoQueSabeElCentro = {
  caja: CAJA,
  aparatos: [COMANDERO],
  cocinaSaleEn: 'papel',
  barraSaleEn: 'pantalla',
  impresoras: [{ direccion: LA_IMPRESORA, anchoMm: 80, imprime: ['cocina', 'caja'] }],
};

function loMandado(id: string): LoQueSePasaPorLaCaja {
  return {
    que: 'nueva',
    id,
    mesa: {
      cuentaId: '11111111-1111-4111-8111-111111111111',
      titulo: 'Mesa 4',
      tipo: 'mesa',
      personas: 2,
      camarero: 'Lucía',
      camareroId: null,
      notaParaCocina: null,
      paraLas: null,
      porPases: true,
      alergias: [],
    },
    platos: [
      {
        id: '22222222-2222-4222-8222-222222222222',
        nombre: 'Croquetas',
        cantidad: 2,
        nota: null,
        opciones: [],
        pesoGramos: null,
        alergenos: [],
        destino: 'cocina',
        pase: 1,
        delMenu: false,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        nombre: 'Caña',
        cantidad: 1,
        nota: null,
        opciones: [],
        pesoGramos: null,
        alergenos: [],
        destino: 'barra',
        pase: null,
        delMenu: false,
      },
    ],
    esperan: [],
    hora: '21:38',
    aparato: 'Móvil de Lucía',
  };
}

interface Mentira {
  readonly manos: ManosDelCentro;
  readonly impreso: { direccion: string; papel: PapelCompuesto }[];
  disco: string | null;
  saleBien: boolean;
}

function unasManos(): Mentira {
  const m: Mentira = {
    impreso: [],
    disco: null,
    saleBien: true,
    manos: {
      imprimir: ({ direccion }, papel) => {
        if (!m.saleBien) return Promise.resolve({ salio: false, porque: 'No responde' });
        m.impreso.push({ direccion, papel });
        return Promise.resolve({ salio: true, porque: null });
      },
      guardar: (texto) => {
        m.disco = texto;
      },
      leer: () => m.disco,
      ahora: () => Date.now(),
    },
  };
  return m;
}

const encendidos: ElCentro[] = [];
afterEach(() => {
  for (const c of encendidos.splice(0)) c.parar();
});

async function unCentro(m = unasManos()) {
  const huella = await laHuellaDeLaLlave('la-llave-de-la-caja-de-pruebas-0123456789');
  const centro = new ElCentro([ORIGEN], '1.1.0', m.manos);
  centro.saber(huella, SABE);
  await centro.empezar(0, '127.0.0.1');
  encendidos.push(centro);
  const donde = `http://127.0.0.1:${String(centro.elPuerto())}`;
  const clave = await laClaveConLaCaja(huella, COMANDERO);
  const hablar = async (cuerpo: unknown, quien = COMANDERO, conClave = clave) => {
    const sobre = await cerrarElSobre(conClave, quien, cuerpo);
    const respuesta = await fetch(`${donde}/`, { method: 'POST', body: sobre });
    if (!respuesta.ok) return { estado: respuesta.status, cuerpo: null, sobre };
    const abierto = await abrirElSobre(conClave, await respuesta.text());
    return { estado: respuesta.status, cuerpo: abierto?.cuerpo as Record<string, unknown>, sobre };
  };
  return { centro, m, donde, huella, hablar };
}

describe('la caja de centro', () => {
  it('contesta «¿estás ahí?» sin decir nada del local', async () => {
    const { donde } = await unCentro();
    const respuesta = await fetch(`${donde}/hola`, { headers: { origin: ORIGEN } });
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('access-control-allow-origin')).toBe(ORIGEN);
    expect(await respuesta.json()).toEqual({ estook: 'caja', version: '1.1.0', lista: true });
  });

  it('solo deja pedir desde Estook TPV: otra web no recibe permiso', async () => {
    const { donde } = await unCentro();
    const ajena = await fetch(`${donde}/`, {
      method: 'OPTIONS',
      headers: { origin: 'https://otra-web.example' },
    });
    expect(ajena.headers.get('access-control-allow-origin')).toBeNull();
    const suya = await fetch(`${donde}/`, { method: 'OPTIONS', headers: { origin: ORIGEN } });
    expect(suya.headers.get('access-control-allow-private-network')).toBe('true');
  });

  it('lo mandado sin internet sale en la impresora de cocina, una vez, y lo de la barra no', async () => {
    const { hablar, m } = await unCentro();
    const primera = await hablar({
      que: 'pasar',
      lo: loMandado('aaaaaaaa-0000-4000-8000-000000000001'),
    });
    expect(primera.cuerpo).toEqual({ ok: true, enPapel: 1, repetido: false });
    expect(m.impreso).toHaveLength(1);
    expect(m.impreso[0]?.direccion).toBe(LA_IMPRESORA);
    const textos = JSON.stringify(m.impreso[0]?.papel);
    expect(textos).toContain('MESA 4');
    expect(textos).toContain('Croquetas');
    expect(textos).not.toContain('Caña');

    // El comandero no oyó la respuesta y lo vuelve a mandar: no sale otra vez.
    const otraVez = await hablar({
      que: 'pasar',
      lo: loMandado('aaaaaaaa-0000-4000-8000-000000000001'),
    });
    expect(otraVez.cuerpo).toEqual({ ok: true, enPapel: 0, repetido: true });
    expect(m.impreso).toHaveLength(1);
  });

  it('se lo da a la pantalla de cocina', async () => {
    const { hablar } = await unCentro();
    await hablar({ que: 'pasar', lo: loMandado('aaaaaaaa-0000-4000-8000-000000000002') });
    const cocina = await hablar({ que: 'la_cocina' });
    const llegado = cocina.cuerpo?.['llegado'] as { id: string; llegoEn: string }[];
    expect(llegado.map((l) => l.id)).toEqual(['aaaaaaaa-0000-4000-8000-000000000002']);
    expect(Number.isNaN(Date.parse(llegado[0]?.llegoEn ?? ''))).toBe(false);
  });

  it('no contesta a un aparato de otro local, ni a un sobre repetido, ni a uno tocado', async () => {
    const { hablar, huella, donde } = await unCentro();
    const deOtro = await hablar(
      { que: 'hola' },
      OTRO_LOCAL,
      await laClaveConLaCaja(huella, OTRO_LOCAL),
    );
    expect(deOtro.estado).toBe(401);

    const bueno = await hablar({ que: 'hola' });
    expect(bueno.cuerpo).toEqual({ ok: true });
    const repetido = await fetch(`${donde}/`, { method: 'POST', body: bueno.sobre });
    expect(repetido.status).toBe(401);

    // Con la clave de otro aparato, diciendo ser el comandero: no se abre.
    const conOtraClave = await hablar(
      { que: 'hola' },
      COMANDERO,
      await laClaveConLaCaja(huella, CAJA),
    );
    expect(conOtraClave.estado).toBe(401);
  });

  it('lo que no sale se queda para la vuelta siguiente, y sobrevive a cerrar el programa', async () => {
    const m = unasManos();
    m.saleBien = false;
    const { hablar, centro } = await unCentro(m);
    await hablar({ que: 'pasar', lo: loMandado('aaaaaaaa-0000-4000-8000-000000000003') });
    expect(centro.comoEsta().porImprimir).toBe(1);
    centro.parar();

    const otraVez = new ElCentro([ORIGEN], '1.1.0', m.manos);
    expect(otraVez.loLlegado().map((l) => l.id)).toEqual(['aaaaaaaa-0000-4000-8000-000000000003']);
    expect(otraVez.comoEsta().porImprimir).toBe(1);
  });

  it('al desvincular la caja no queda nada del local en el disco', async () => {
    const { hablar, centro, m } = await unCentro();
    await hablar({ que: 'pasar', lo: loMandado('aaaaaaaa-0000-4000-8000-000000000004') });
    centro.olvidar();
    expect(m.disco).not.toContain('Mesa 4');
    const despues = await hablar({ que: 'hola' });
    expect(despues.estado).toBe(401);
  });
});

// ── T5 · 2 · 2 · 2 · Los PIN y Aparatos (0124) ───────────────────────────────

/** La huella como la guarda Estook, con pocas vueltas para que la prueba no tarde. */
function laHuellaDelPin(pin: string): string {
  const sal = Buffer.from('6f1c2e9a0b7d4c3e8f5a1b2c3d4e5f60', 'utf8');
  const resultado = pbkdf2Sync(pin, sal, 1000, 32, 'sha256');
  return `pbkdf2-sha256$1000$${sal.toString('base64url')}$${resultado.toString('base64url')}`;
}

const ANA = 'aaaaaaaa-1111-4000-8000-00000000a0a0';
const LUIS = 'aaaaaaaa-1111-4000-8000-00000000b0b0';

function lasPersonas(pausasEnUso = true): LosPinDelCentro {
  return {
    pausasEnUso,
    personas: [
      {
        id: ANA,
        nombre: 'Ana G.',
        iniciales: 'AN',
        huella: laHuellaDelPin('482913'),
        paradoHasta: null,
        permisos: { 'accion.tomar_nota': 'ver_y_editar', 'accion.fichar': 'ver_y_editar' },
        fichaje: 'fuera',
        desde: null,
      },
      {
        id: LUIS,
        nombre: 'Luis',
        iniciales: 'LU',
        huella: laHuellaDelPin('730561'),
        paradoHasta: null,
        permisos: { 'accion.tomar_nota': 'ver_y_editar', 'accion.fichar': 'ver_y_editar' },
        fichaje: 'dentro',
        desde: '2026-11-02T18:00:00.000Z',
      },
    ],
  };
}

describe('la caja de centro comprueba el PIN de cualquiera', () => {
  it('un comandero entra con el PIN de cualquiera del local: quién es, qué puede y si fichó', async () => {
    const { centro, hablar } = await unCentro();
    centro.saberLasPersonas(lasPersonas());
    const dicho = await hablar({ que: 'pin', pin: '482913' });
    expect(dicho.cuerpo).toMatchObject({
      ok: true,
      persona: { id: ANA, nombre: 'Ana G.', iniciales: 'AN' },
      permisos: { 'accion.tomar_nota': 'ver_y_editar', 'accion.fichar': 'ver_y_editar' },
      fichaje: 'fuera',
      pausasEnUso: true,
      // Luis toma nota y está fichado: a él se le pueden pasar las mesas.
      companeros: [{ id: LUIS, nombre: 'Luis' }],
    });
    // Nunca viaja una huella de vuelta.
    expect(JSON.stringify(dicho.cuerpo)).not.toContain('pbkdf2');
  });

  it('sin las personas guardadas, o con un PIN que no es de nadie, no entra nadie', async () => {
    const { centro, hablar } = await unCentro();
    expect((await hablar({ que: 'pin', pin: '482913' })).cuerpo).toEqual({
      ok: false,
      porque: 'sin_personas',
    });
    centro.saberLasPersonas(lasPersonas());
    expect((await hablar({ que: 'pin', pin: '111222' })).cuerpo).toEqual({
      ok: false,
      porque: 'pin_desconocido',
    });
  });

  it('si deja de ser la de centro, los PIN del equipo no se quedan en su disco; lo demás sigue', async () => {
    const { centro, hablar, m } = await unCentro();
    centro.saberLasPersonas(lasPersonas());
    expect(m.disco).toContain('pbkdf2');
    centro.olvidarLasPersonas();
    expect(m.disco).not.toContain('pbkdf2');
    expect(m.disco).not.toContain('Ana');
    expect((await hablar({ que: 'pin', pin: '482913' })).cuerpo).toEqual({
      ok: false,
      porque: 'sin_personas',
    });
    expect((await hablar({ que: 'hola' })).cuerpo).toEqual({ ok: true });
  });

  it('diez fallos seguidos paran ese aparato cinco minutos; la caja sigue', async () => {
    const m = unasManos();
    let ahora = Date.parse('2026-11-02T21:00:00Z');
    const conReloj: Mentira = { ...m, manos: { ...m.manos, ahora: () => ahora } };
    const { centro, hablar, huella } = await unCentro(conReloj);
    centro.saberLasPersonas(lasPersonas());
    for (let i = 0; i < 10; i += 1) await hablar({ que: 'pin', pin: '000111' });
    expect((await hablar({ que: 'pin', pin: '482913' })).cuerpo).toEqual({
      ok: false,
      porque: 'aparato_parado',
    });
    const desdeLaCaja = await hablar(
      { que: 'pin', pin: '482913' },
      CAJA,
      await laClaveConLaCaja(huella, CAJA),
    );
    expect(desdeLaCaja.cuerpo).toMatchObject({ ok: true });
    ahora += 5 * 60 * 1000 + 1;
    expect((await hablar({ que: 'pin', pin: '482913' })).cuerpo).toMatchObject({ ok: true });
  });

  it('los fallos de un día cuentan aunque entre medias se acierte; pasados cincuenta, se espera', async () => {
    const m = unasManos();
    let ahora = Date.parse('2026-11-02T21:00:00Z');
    const conReloj: Mentira = { ...m, manos: { ...m.manos, ahora: () => ahora } };
    const { centro, hablar } = await unCentro(conReloj);
    centro.saberLasPersonas(lasPersonas());
    const elSuyo = () => hablar({ que: 'pin', pin: '482913' });
    for (let i = 0; i < 50; i += 1) {
      if (i % 9 === 8) expect((await elSuyo()).cuerpo).toMatchObject({ ok: true });
      await hablar({ que: 'pin', pin: '000111' });
    }
    expect((await elSuyo()).cuerpo).toMatchObject({ ok: true });
    await hablar({ que: 'pin', pin: '000111' });
    expect((await elSuyo()).cuerpo).toEqual({ ok: false, porque: 'aparato_parado' });
    ahora += 10_001;
    expect((await elSuyo()).cuerpo).toMatchObject({ ok: true });
    // Al día siguiente, de cero.
    ahora += 24 * 60 * 60 * 1000;
    await hablar({ que: 'pin', pin: '000111' });
    expect((await elSuyo()).cuerpo).toMatchObject({ ok: true });
  });

  it('un PIN parado en Estook por fallarlo sigue parado en la caja', async () => {
    const { centro, hablar } = await unCentro();
    const lista = lasPersonas();
    centro.saberLasPersonas({
      ...lista,
      personas: lista.personas.map((p) =>
        p.id === ANA ? { ...p, paradoHasta: new Date(Date.now() + 60_000).toISOString() } : p,
      ),
    });
    expect((await hablar({ que: 'pin', pin: '482913' })).cuerpo).toEqual({
      ok: false,
      porque: 'demasiados_intentos',
    });
  });

  it('se ficha en la caja, no en un comandero; y lo fichado vale para entrar en el comandero', async () => {
    const { centro, hablar, huella } = await unCentro();
    centro.saberLasPersonas(lasPersonas());
    const claveDeLaCaja = await laClaveConLaCaja(huella, CAJA);
    const enLaCaja = (cuerpo: unknown) => hablar(cuerpo, CAJA, claveDeLaCaja);

    expect((await hablar({ que: 'fichar', pin: '482913', accion: 'entrada' })).cuerpo).toEqual({
      ok: false,
    });
    const entrada = await enLaCaja({ que: 'fichar', pin: '482913', accion: 'entrada' });
    expect(entrada.cuerpo).toMatchObject({ ok: true, fichaje: 'dentro' });
    expect(Number.isNaN(Date.parse(String(entrada.cuerpo?.['desde'])))).toBe(false);
    expect((await hablar({ que: 'pin', pin: '482913' })).cuerpo).toMatchObject({
      fichaje: 'dentro',
    });

    // Entrar otra vez estando dentro no toca; la pausa, sí; y la salida, también desde la pausa.
    const otraEntrada = await enLaCaja({ que: 'fichar', pin: '482913', accion: 'entrada' });
    expect(otraEntrada.cuerpo).toMatchObject({ ok: false, porque: 'no_toca', fichaje: 'dentro' });
    const pausa = await enLaCaja({ que: 'fichar', pin: '482913', accion: 'pausa' });
    expect(pausa.cuerpo).toMatchObject({ ok: true, fichaje: 'en_pausa' });
    const salida = await enLaCaja({ que: 'fichar', pin: '482913', accion: 'salida' });
    expect(salida.cuerpo).toMatchObject({ ok: true, fichaje: 'fuera', desde: null });
  });

  it('quien no ficha en su puesto no ficha tampoco sin internet, como en Estook', async () => {
    const { centro, hablar, huella } = await unCentro();
    const lista = lasPersonas();
    centro.saberLasPersonas({
      ...lista,
      personas: lista.personas.map((p) =>
        p.id === ANA ? { ...p, permisos: { 'accion.tomar_nota': 'ver_y_editar' as const } } : p,
      ),
    });
    const entrada = await hablar(
      { que: 'fichar', pin: '482913', accion: 'entrada' },
      CAJA,
      await laClaveConLaCaja(huella, CAJA),
    );
    expect(entrada.cuerpo).toEqual({ ok: false, porque: 'sin_permiso' });
  });

  it('sin pausas en el local no hay pausa', async () => {
    const { centro, hablar, huella } = await unCentro();
    centro.saberLasPersonas(lasPersonas(false));
    const pausa = await hablar(
      { que: 'fichar', pin: '730561', accion: 'pausa' },
      CAJA,
      await laClaveConLaCaja(huella, CAJA),
    );
    expect(pausa.cuerpo).toMatchObject({ ok: false, porque: 'no_toca' });
  });

  it('las personas sobreviven a cerrar el programa, y al desvincular no queda ninguna huella', async () => {
    const m = unasManos();
    const { centro } = await unCentro(m);
    centro.saberLasPersonas(lasPersonas());
    centro.parar();
    const otraVez = new ElCentro([ORIGEN], '1.2.0', m.manos);
    expect(otraVez.conoceLasPersonas()).toBe(true);
    otraVez.olvidar();
    expect(m.disco).not.toContain('pbkdf2');
    expect(otraVez.conoceLasPersonas()).toBe(false);
  });

  it('dos «empezar» a la vez (el programa y la pantalla al arrancar) son uno: sin «puerto ocupado»', async () => {
    // Un puerto libre, fijo para los dos, como el 47100 de verdad.
    const libre = await new Promise<number>((resolver) => {
      const prueba = createServer().listen(0, '127.0.0.1', () => {
        const donde = prueba.address();
        prueba.close(() => {
          resolver(typeof donde === 'object' && donde !== null ? donde.port : 0);
        });
      });
    });
    const centro = new ElCentro([ORIGEN], '1.2.0', unasManos().manos);
    encendidos.push(centro);
    await Promise.all([centro.empezar(libre, '127.0.0.1'), centro.empezar(libre, '127.0.0.1')]);
    expect(centro.comoEsta()).toMatchObject({ escucha: true, porque: null });
  });

  it('solo por dentro no dice dónde está, y al abrirse a la red sigue en su puerto', async () => {
    const { centro, hablar } = await unCentro();
    expect(centro.comoEsta()).toMatchObject({
      escucha: true,
      soloPorDentro: true,
      direcciones: [],
    });
    const puerto = centro.elPuerto();
    // En la prueba, «la red» es otra vez el propio PC: Windows no tiene que preguntar nada.
    await centro.abrirALaRed('127.0.0.1');
    expect(centro.elPuerto()).toBe(puerto);
    expect((await hablar({ que: 'hola' })).cuerpo).toEqual({ ok: true });
  });
});

/** **M20C · 2 · Lo cobrado sin internet** (0157): el libro de la caja y el justificante. */
describe('la caja de centro, al cobrar sin internet', () => {
  const CUENTA = '44444444-4444-4444-8444-444444444444';
  const QUIEN = { id: '55555555-5555-4555-8555-555555555555', nombre: 'Saioa' };
  const CON_EL_JUSTIFICANTE: LoQueSabeElCentro = {
    ...SABE,
    elJustificante: {
      empresa: { local: 'IKATZ', nombre: 'Ikatz, S.L.', nif: 'B12345678', domicilio: 'Mayor 12' },
      impuesto: { regimen: 'iva', tipo: 0.1 },
      pruebas: false,
    },
  };

  function unCobro(id: string, justificante: string, extra: Record<string, unknown> = {}) {
    return {
      id,
      justificante,
      cuentaId: CUENTA,
      titulo: 'Mesa 9',
      camarero: 'Saioa',
      lineas: [{ cantidad: 2, nombre: 'Croquetas', importeCentimos: 1800 }],
      totalCentimos: 1800,
      pagos: [{ forma: 'efectivo', importe: 1800 }],
      propina: 0,
      propinaAlBote: true,
      liberada: true,
      turnoId: null,
      pendienteId: null,
      cuando: '29/11/2026 21:14',
      cobradoEn: '2026-11-29T20:14:00.000Z',
      aparato: 'Caja 1',
      quien: QUIEN,
      ...extra,
    };
  }

  async function conLaCaja(m = unasManos()) {
    const c = await unCentro(m);
    c.centro.saber(c.huella, CON_EL_JUSTIFICANTE);
    const deLaCaja = await laClaveConLaCaja(c.huella, CAJA);
    const laCaja = (cuerpo: unknown) => c.hablar(cuerpo, CAJA, deLaCaja);
    return { ...c, laCaja };
  }

  it('lo guarda en su disco, saca el justificante con el cajón y lo dice', async () => {
    const { laCaja, m } = await conLaCaja();
    await laCaja({ que: 'mi_caja', turno: '66666666-6666-4666-8666-666666666666' });
    const r = await laCaja({
      que: 'cobrar',
      lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000c1', 'J-4F7A2C91B0'),
    });
    expect(r.cuerpo).toMatchObject({
      ok: true,
      repetido: false,
      impreso: true,
      turnoId: '66666666-6666-4666-8666-666666666666',
    });
    expect(m.impreso).toHaveLength(1);
    const papel = m.impreso[0]?.papel;
    expect(papel?.piezas[0]).toEqual({ tipo: 'cajon' });
    expect(JSON.stringify(papel)).toContain('NO ES UNA FACTURA');
    expect(JSON.stringify(papel)).toContain('estook.com/factura/J-4F7A2C91B0');
    expect(m.disco).toContain('J-4F7A2C91B0');
  });

  it('repetido no saca otro; la misma mesa desde otro aparato no se cobra dos veces', async () => {
    const { laCaja, hablar, m } = await conLaCaja();
    const lo = unCobro('aaaaaaaa-0000-4000-8000-0000000000c2', 'J-00000000A2');
    await laCaja({ que: 'cobrar', lo });
    const otraVez = await laCaja({ que: 'cobrar', lo });
    expect(otraVez.cuerpo).toMatchObject({ ok: true, repetido: true });
    expect(m.impreso).toHaveLength(1);
    const desdeElComandero = await hablar({
      que: 'cobrar',
      lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000c3', 'J-00000000A3', {
        aparato: 'Móvil de Mikel',
        pagos: [{ forma: 'tarjeta', importe: 1800 }],
      }),
    });
    expect(desdeElComandero.cuerpo).toMatchObject({
      ok: false,
      porque: 'ya_cobrada',
      por: 'Saioa',
    });
  });

  it('sin la impresora, lo guarda igual, lo reintenta y la pantalla recibe el papel', async () => {
    const m = unasManos();
    m.saleBien = false;
    const { laCaja } = await conLaCaja(m);
    const r = await laCaja({
      que: 'cobrar',
      lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000c4', 'J-00000000A4'),
    });
    expect(r.cuerpo).toMatchObject({ ok: true, impreso: false });
    expect(JSON.stringify(r.cuerpo?.['papel'])).toContain('J-00000000A4');
    const libro = await laCaja({ que: 'lo_cobrado' });
    expect((libro.cuerpo?.['cobros'] as unknown[]).length).toBe(1);
  });

  it('el efectivo que deja un comandero sale en la caja; una vez cobrado, no se cobra otra', async () => {
    const { laCaja, hablar } = await conLaCaja();
    const dejado = {
      id: 'bbbbbbbb-0000-4000-8000-0000000000d1',
      cuentaId: CUENTA,
      titulo: 'Mesa 3',
      camarero: 'Mikel',
      lineas: [{ cantidad: 1, nombre: 'Chuletón', importeCentimos: 3770 }],
      totalCentimos: 3770,
      enEfectivo: 3770,
      yaPagado: [],
      que: 'toda',
      lineasIds: [],
      parte: null,
      de: null,
      liberada: true,
      cuando: '29/11/2026 21:20',
      dejadoEn: '2026-11-29T20:20:00.000Z',
      aparato: 'Móvil de Mikel',
      quien: { id: QUIEN.id, nombre: 'Mikel' },
    };
    expect((await hablar({ que: 'dejar', lo: dejado })).cuerpo).toMatchObject({ ok: true });
    const libro = await laCaja({ que: 'lo_cobrado' });
    expect((libro.cuerpo?.['dejados'] as unknown[]).length).toBe(1);
    const cobro = unCobro('aaaaaaaa-0000-4000-8000-0000000000c5', 'J-00000000A5', {
      totalCentimos: 3770,
      lineas: dejado.lineas,
      pagos: [{ forma: 'efectivo', importe: 3770 }],
      pendienteId: dejado.id,
    });
    expect((await laCaja({ que: 'cobrar', lo: cobro })).cuerpo).toMatchObject({ ok: true });
    const otro = {
      ...cobro,
      id: 'aaaaaaaa-0000-4000-8000-0000000000c6',
      justificante: 'J-00000000A6',
    };
    expect((await laCaja({ que: 'cobrar', lo: otro })).cuerpo).toMatchObject({
      ok: false,
      porque: 'ya_cobrada',
    });
  });

  it('sin los datos del justificante (una API de antes), no cobra: lo dice', async () => {
    const { hablar } = await unCentro();
    const r = await hablar({
      que: 'cobrar',
      lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000c7', 'J-00000000A7', {
        pagos: [{ forma: 'tarjeta', importe: 1800 }],
      }),
    });
    expect(r.cuerpo).toEqual({ ok: false, porque: 'sin_facturacion' });
  });

  it('un comandero no reimprime ni dice qué caja está abierta: eso es de la caja', async () => {
    const { hablar } = await conLaCaja();
    expect((await hablar({ que: 'reimprimir', id: 'x' })).cuerpo).toEqual({ ok: false });
    expect((await hablar({ que: 'mi_caja', turno: 'x' })).cuerpo).toEqual({ ok: false });
  });

  // ── En «sin envío», el ticket de verdad (T6 · 3, 0159) ──

  /** Un firmador de mentira: firma con el número siguiente, o no puede (nulo), o falla. */
  function conElFirmador(como: 'firma' | 'no_puede' | 'falla') {
    const m = unasManos();
    const pedidos: CobroParaFirmar[] = [];
    let numero = 0;
    const firmarSinInternet = (c: CobroParaFirmar): Promise<TicketFirmadoSinInternet | null> => {
      pedidos.push(c);
      if (como === 'falla') return Promise.reject(new Error('Sin el certificado.'));
      if (como === 'no_puede') return Promise.resolve(null);
      numero += 1;
      const ticket = elTicketDeLaCaja({
        lineas: c.lineas,
        totalCentimos: c.totalCentimos,
        impuesto: c.impuesto,
        serie: 'T-IKA-C-2026-',
        numero,
        fecha: '2026-11-29' as FechaOperativa,
      });
      if (ticket === null) return Promise.resolve(null);
      const n = `T-IKA-C-2026-${String(numero).padStart(6, '0')}`;
      return Promise.resolve({
        ticket,
        numero: n,
        qr: `https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQRNoVerifactu?nif=B12345678&numserie=${n}`,
      });
    };
    return { m: { ...m, manos: { ...m.manos, firmarSinInternet } } as Mentira, pedidos, base: m };
  }

  it('en «sin envío» sale el ticket firmado, no el justificante; repetido, el mismo', async () => {
    const f = conElFirmador('firma');
    const { laCaja } = await conLaCaja(f.m);
    const lo = unCobro('aaaaaaaa-0000-4000-8000-0000000000d1', 'J-00000000D1');
    const r = await laCaja({ que: 'cobrar', lo });
    expect(r.cuerpo).toMatchObject({
      ok: true,
      repetido: false,
      impreso: true,
      ticket: 'T-IKA-C-2026-000001',
    });
    expect(f.pedidos).toEqual([
      {
        justificante: 'J-00000000D1',
        lineas: [{ cantidad: 2, nombre: 'Croquetas', importeCentimos: 1800 }],
        totalCentimos: 1800,
        impuesto: { regimen: 'iva', tipo: 0.1 },
        donde: 'Mesa 9 · Saioa',
      },
    ]);
    const papel = JSON.stringify(f.base.impreso[0]?.papel);
    expect(f.base.impreso[0]?.papel.piezas[0]).toEqual({ tipo: 'cajon' });
    expect(papel).toContain('T-IKA-C-2026-000001');
    expect(papel).toContain('ValidarQRNoVerifactu');
    expect(papel).not.toContain('NO ES UNA FACTURA');
    expect(papel).not.toContain('VERI*FACTU');
    expect(papel).toContain('IVA 10 %');

    // El aparato reintenta: el mismo ticket, sin firmar otro ni imprimirlo otra vez.
    const otraVez = await laCaja({ que: 'cobrar', lo });
    expect(otraVez.cuerpo).toMatchObject({
      ok: true,
      repetido: true,
      ticket: 'T-IKA-C-2026-000001',
    });
    expect(f.pedidos).toHaveLength(1);
    expect(f.base.impreso).toHaveLength(1);

    // Reimprimirlo sale igual, con «COPIA».
    await laCaja({ que: 'reimprimir', id: lo.id });
    const copia = JSON.stringify(f.base.impreso[1]?.papel);
    expect(copia).toContain('COPIA');
    expect(copia).toContain('T-IKA-C-2026-000001');
  });

  it('a partes, lo consumido en la mesa va en el papel y no en lo que se firma (0220)', async () => {
    const consumido = {
      donde: 'mesa',
      platos: [{ cantidad: 1, nombre: 'Lubina', importeCentimos: 3600 }],
    };
    for (const como of ['firma', 'no_puede'] as const) {
      const f = conElFirmador(como);
      const { laCaja } = await conLaCaja(f.m);
      const lo = unCobro('aaaaaaaa-0000-4000-8000-0000000000d5', 'J-00000000D5', { consumido });
      expect((await laCaja({ que: 'cobrar', lo })).cuerpo).toMatchObject({ ok: true });
      expect(JSON.stringify(f.pedidos)).not.toContain('Lubina');
      const papel = JSON.stringify(f.base.impreso[0]?.papel);
      expect(papel).toContain('LO CONSUMIDO EN LA MESA');
      expect(papel).toContain('1 Lubina');
      // Reimprimirlo, igual: la caja lo guarda con el cobro.
      await laCaja({ que: 'reimprimir', id: lo.id });
      expect(JSON.stringify(f.base.impreso[1]?.papel)).toContain('1 Lubina');
    }
  });

  it('si la caja no puede firmar, o el firmador falla, sale el justificante como siempre', async () => {
    for (const como of ['no_puede', 'falla'] as const) {
      const f = conElFirmador(como);
      const { laCaja } = await conLaCaja(f.m);
      const r = await laCaja({
        que: 'cobrar',
        lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000d2', 'J-00000000D2'),
      });
      expect(r.cuerpo).toMatchObject({ ok: true, impreso: true, ticket: null });
      expect(JSON.stringify(f.base.impreso[0]?.papel)).toContain('NO ES UNA FACTURA');
    }
  });

  it('dos cobros de la misma mesa a la vez: uno firma y el otro no la cobra otra vez', async () => {
    const f = conElFirmador('firma');
    const { laCaja, hablar } = await conLaCaja(f.m);
    const [a, b] = await Promise.all([
      laCaja({
        que: 'cobrar',
        lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000d3', 'J-00000000D3'),
      }),
      hablar({
        que: 'cobrar',
        lo: unCobro('aaaaaaaa-0000-4000-8000-0000000000d4', 'J-00000000D4', {
          aparato: 'Móvil de Mikel',
          pagos: [{ forma: 'tarjeta', importe: 1800 }],
        }),
      }),
    ]);
    const cuerpos = [a.cuerpo, b.cuerpo];
    expect(cuerpos.filter((c) => c?.['ok'] === true)).toHaveLength(1);
    expect(cuerpos.filter((c) => c?.['porque'] === 'ya_cobrada')).toHaveLength(1);
    expect(f.pedidos).toHaveLength(1);
  });
});
