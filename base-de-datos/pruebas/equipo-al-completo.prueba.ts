import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { almacenEnMemoria } from '../../servidor/infraestructura/almacen.ts';
import { lasSemanasDelMes } from '../../servidor/aplicacion/consultas/horas-del-mes.ts';
import { levantarBase, type BaseDePrueba } from './entorno.ts';
import { elFallo, losDatos, montarLaApi, type ApiDePrueba } from './despachador.ts';

/**
 * Equipo (decisión 0204; migración 0180).
 *
 *   · unas vacaciones aprobadas no cambian sin el acuerdo de la persona: se le proponen, y mientras
 *     siguen siendo las que eran, en Turnos y en su saldo
 *   · con su acuerdo, o si está de baja, cambian en el momento; las empezadas guardan lo ya disfrutado
 *   · cada fecha que se cruza queda escrita, con quién la propuso
 *   · la propia nómina se sube (solo el documento); una mal puesta se pasa a su persona o se quita
 *   · las horas del mes frente al contrato: las vacaciones no se deben y lo sin cerrar no suma
 */
let base: BaseDePrueba;
let api: ApiDePrueba;
let ahora = new Date('2026-12-22T10:00:00Z');
const paginas: string[] = [];

const ROSA = 'rosa@ejemplo.estook.com'; // gerente de Bar Centro
const MARCOS = 'marcos@ejemplo.estook.com'; // cocinero
const SARA = 'sara@ejemplo.estook.com'; // camarera

let rosa: string;
let sara: string;
let marcos: string;
let rosaId: string;
let saraId: string;
let marcosId: string;
let centro: string;

async function comoDuena<T>(consulta: string, parametros: unknown[] = []): Promise<T[]> {
  const { rows } = await base.bd.query<T>(consulta, parametros);
  return rows;
}

async function idDe(correo: string): Promise<string> {
  const [fila] = await comoDuena<{ id: string }>(
    'select id::text as id from estook.persona where correo = $1',
    [correo],
  );
  return fila?.id ?? '';
}

async function ponerFicha(personaId: string, horas: number | null) {
  losDatos(
    await api.ejecutar(rosa, 'guardar_la_ficha_del_trabajador', {
      persona_id: personaId,
      origen: 'a_mano',
      laboral: {
        incorporacion: '2024-03-12',
        contrato: 'indefinido',
        jornada: 'completa',
        horas_semanales: horas,
        categoria: 'Camarera',
        convenio: null,
        vacaciones_al_ano: 30,
        vacaciones_en: 'naturales',
        pendientes_anteriores: 0,
      },
    }),
  );
}

async function laFila(id: string) {
  const [fila] = await comoDuena<{
    desde: string;
    hasta: string;
    dias: number;
    estado: string;
    cambio: string | null;
  }>(
    `select to_char(desde, 'YYYY-MM-DD') as desde, to_char(hasta, 'YYYY-MM-DD') as hasta,
            dias::float as dias, estado, cambio
       from estook.solicitud_de_vacaciones where id = $1`,
    [id],
  );
  return fila;
}

async function enTurnos(personaId: string): Promise<string[]> {
  const filas = await comoDuena<{ que: string }>(
    `select to_char(desde, 'YYYY-MM-DD') || ' ' || to_char(hasta, 'YYYY-MM-DD') as que
       from estook.solicitud_de_vacaciones
      where persona_id = $1 and estado = 'aprobada' order by desde`,
    [personaId],
  );
  return filas.map((f) => f.que);
}

/** Pone unas vacaciones aprobadas a alguien, y devuelve su número. */
async function aprobadas(personaId: string, desde: string, hasta: string): Promise<string> {
  return losDatos<{ solicitudId: string }>(
    await api.ejecutar(rosa, 'pedir_vacaciones', { persona_id: personaId, desde, hasta }),
  ).solicitudId;
}

async function ultimoAviso(personaId: string): Promise<string | undefined> {
  const [aviso] = await comoDuena<{ titulo: string }>(
    `select titulo from estook.aviso where persona_id = $1 and tipo like 'vacaciones.%'
      order by creado_en desc limit 1`,
    [personaId],
  );
  return aviso?.titulo;
}

const UN_PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(300, 32)]).toString('base64');

beforeAll(async () => {
  base = await levantarBase();
  api = montarLaApi(base.bd, {
    almacen: almacenEnMemoria(),
    ahora: () => ahora,
    pdf: {
      quien: 'de mentira',
      hacer: (html: string) => {
        paginas.push(html);
        return Promise.resolve(new TextEncoder().encode('%PDF-1.4'));
      },
    },
  });
  centro = await base.localPorCodigo('bar-centro');
  rosa = await api.entrar(ROSA);
  sara = await api.entrar(SARA);
  marcos = await api.entrar(MARCOS);
  rosaId = await idDe(ROSA);
  saraId = await idDe(SARA);
  marcosId = await idDe(MARCOS);
  await comoDuena(`update estook.membresia set desde = '2024-03-12'`);
  await ponerFicha(saraId, 20);
  await ponerFicha(marcosId, 40);
}, 120_000);

afterAll(async () => {
  await base.cerrar();
});

describe('cambiar unas vacaciones ya aprobadas', () => {
  it('se le proponen otras fechas, y las suyas siguen hasta que diga que sí', async () => {
    const id = await aprobadas(saraId, '2027-08-09', '2027-08-22');
    const hecho = losDatos<{ hecho: string }>(
      await api.ejecutar(rosa, 'cambiar_vacaciones', {
        solicitud_id: id,
        que: 'fechas',
        desde: '2027-08-23',
        hasta: '2027-09-05',
        motivo: 'Son las fiestas',
      }),
    );
    expect(hecho.hecho).toBe('propuesto');
    expect(await laFila(id)).toMatchObject({
      desde: '2027-08-09',
      estado: 'aprobada',
      cambio: 'fechas',
    });
    expect(await enTurnos(saraId)).toEqual(['2027-08-09 2027-08-22']);
    expect(await ultimoAviso(saraId)).toContain('te propone otras fechas');

    const equipo = losDatos<{
      enNegociacion: { id: string; pasos: { que: string; quien: string; esSuyo: boolean }[] }[];
    }>(await api.consultar(rosa, 'las_vacaciones_del_equipo', {}));
    expect(equipo.enNegociacion.map((v) => v.id)).toEqual([id]);
    expect(equipo.enNegociacion[0]?.pasos).toMatchObject([
      { que: 'pone', quien: 'Rosa', esSuyo: false },
      { que: 'propone', quien: 'Rosa', esSuyo: false, desde: '2027-08-23' },
    ]);

    losDatos(
      await api.ejecutar(sara, 'contestar_la_propuesta', {
        solicitud_id: id,
        respuesta: 'aceptar',
      }),
    );
    expect(await laFila(id)).toMatchObject({
      desde: '2027-08-23',
      hasta: '2027-09-05',
      dias: 14,
      estado: 'aprobada',
      cambio: null,
    });
    expect(await ultimoAviso(rosaId)).toBe('Sara está de acuerdo con lo que le propusiste');
  });

  it('si prefiere seguir con las suyas, no cambia nada', async () => {
    const id = await aprobadas(marcosId, '2027-05-03', '2027-05-09');
    losDatos(await api.ejecutar(rosa, 'cambiar_vacaciones', { solicitud_id: id, que: 'anular' }));
    expect(await ultimoAviso(marcosId)).toContain('te pide anular');
    losDatos(
      await api.ejecutar(marcos, 'contestar_la_propuesta', {
        solicitud_id: id,
        respuesta: 'rechazar',
      }),
    );
    expect(await laFila(id)).toMatchObject({
      desde: '2027-05-03',
      hasta: '2027-05-09',
      estado: 'aprobada',
      cambio: null,
    });
    expect(await ultimoAviso(rosaId)).toContain('prefiere seguir');
  });

  it('ya hablado, se anulan en el momento y los días vuelven', async () => {
    const id = await aprobadas(marcosId, '2027-06-07', '2027-06-13');
    losDatos(
      await api.ejecutar(rosa, 'cambiar_vacaciones', {
        solicitud_id: id,
        que: 'anular',
        de_acuerdo: true,
      }),
    );
    expect((await laFila(id))?.estado).toBe('anulada');
    expect(await enTurnos(marcosId)).toEqual(['2027-05-03 2027-05-09']);
    // Y lo que ya no está aprobado no se vuelve a cambiar.
    expect(
      elFallo(
        await api.ejecutar(rosa, 'cambiar_vacaciones', {
          solicitud_id: id,
          que: 'anular',
          de_acuerdo: true,
        }),
      ),
    ).toBe('ya_hecho');
  });

  it('unas empezadas guardan lo disfrutado, y se mueve el resto', async () => {
    const id = await aprobadas(marcosId, '2026-12-22', '2027-01-03');
    ahora = new Date('2026-12-24T10:00:00Z');
    losDatos(
      await api.ejecutar(rosa, 'cambiar_vacaciones', {
        solicitud_id: id,
        que: 'fechas',
        desde: '2027-02-08',
        hasta: '2027-02-17',
        de_acuerdo: true,
      }),
    );
    ahora = new Date('2026-12-22T10:00:00Z');
    expect(await laFila(id)).toMatchObject({ desde: '2026-12-22', hasta: '2026-12-24', dias: 3 });
    expect(await enTurnos(marcosId)).toEqual([
      '2026-12-22 2026-12-24',
      '2027-02-08 2027-02-17',
      '2027-05-03 2027-05-09',
    ]);
  });

  it('de baja, recupera los días que coinciden, sin tener que aceptarlo', async () => {
    const id = await aprobadas(marcosId, '2027-07-05', '2027-07-18');
    losDatos(
      await api.ejecutar(rosa, 'cambiar_vacaciones', {
        solicitud_id: id,
        que: 'baja',
        desde: '2027-07-08',
      }),
    );
    expect(await laFila(id)).toMatchObject({ hasta: '2027-07-07', dias: 3, estado: 'aprobada' });
    expect(await ultimoAviso(marcosId)).toBe('Recuperas días de vacaciones');
    // El motivo, solo él y quien lleva sus vacaciones: ni Turnos ni una compañera.
    const deSara = losDatos<{ solicitudes: { id: string }[] }>(
      await api.consultar(sara, 'mis_vacaciones', {}),
    );
    expect(deSara.solicitudes.some((s) => s.id === id)).toBe(false);
    const turnos = await comoDuena<{ columnas: string }>(
      `select pg_get_function_result('estook.vacaciones_aprobadas(uuid, date, date)'::regprocedure) as columnas`,
    );
    expect(turnos[0]?.columnas).toBe('TABLE(persona_id uuid, desde date, hasta date)');
  });

  it('nadie cambia las suyas ni las de quien no lleva', async () => {
    const id = await aprobadas(marcosId, '2027-10-04', '2027-10-05');
    for (const sesion of [marcos, sara]) {
      expect(
        elFallo(
          await api.ejecutar(sesion, 'cambiar_vacaciones', {
            solicitud_id: id,
            que: 'anular',
            de_acuerdo: true,
          }),
        ),
      ).toBe('sin_permiso');
    }
    expect(
      elFallo(
        await api.ejecutar(sara, 'contestar_la_propuesta', {
          solicitud_id: id,
          respuesta: 'aceptar',
        }),
      ),
    ).toBe('no_existe');
  });
});

describe('una petición que se negocia', () => {
  it('la persona contesta con otras, y se ve cada fecha que se ha cruzado', async () => {
    const id = losDatos<{ solicitudId: string }>(
      await api.ejecutar(sara, 'pedir_vacaciones', { desde: '2027-03-01', hasta: '2027-03-03' }),
    ).solicitudId;
    const proponer = (desde: string, hasta: string) =>
      api.ejecutar(rosa, 'responder_vacaciones', {
        solicitud_id: id,
        respuesta: 'proponer',
        desde,
        hasta,
      });
    losDatos(await proponer('2027-03-08', '2027-03-10'));
    losDatos(
      await api.ejecutar(sara, 'contestar_la_propuesta', {
        solicitud_id: id,
        respuesta: 'otras',
        desde: '2027-03-15',
        hasta: '2027-03-17',
        nota: 'La otra semana tengo examen',
      }),
    );
    expect(await laFila(id)).toMatchObject({ desde: '2027-03-15', dias: 3, estado: 'pedida' });

    // Quien la propone puede dejarla, y la petición vuelve a estar por contestar.
    losDatos(await proponer('2027-03-22', '2027-03-24'));
    losDatos(await api.ejecutar(rosa, 'cambiar_vacaciones', { solicitud_id: id, que: 'dejarlo' }));
    const equipo = losDatos<{
      pendientes: { id: string; pasos: { que: string; esSuyo: boolean }[] }[];
    }>(await api.consultar(rosa, 'las_vacaciones_del_equipo', {}));
    const suya = equipo.pendientes.find((p) => p.id === id);
    expect(suya?.pasos.map((p) => p.que)).toEqual([
      'pide',
      'propone',
      'pide',
      'propone',
      'deja_la_propuesta',
    ]);
    expect(suya?.pasos.map((p) => p.esSuyo)).toEqual([true, false, true, false, false]);
  });

  it('las cerradas salen aparte, con las que no fueron', async () => {
    const equipo = losDatos<{ anteriores: { estado: string }[]; proximas: unknown[] }>(
      await api.consultar(rosa, 'las_vacaciones_del_equipo', {}),
    );
    expect(equipo.anteriores.map((v) => v.estado)).toContain('anulada');
    expect(equipo.proximas.length).toBeGreaterThan(3);
  });
});

describe('las nóminas de todo el equipo', () => {
  const subir = (sesion: string, personaId: string, mas: Record<string, unknown> = {}) =>
    api.ejecutar(sesion, 'guardar_una_nomina', {
      persona_id: personaId,
      mes: '2026-11',
      fichero: { mime: 'application/pdf', base64: UN_PDF },
      ...mas,
    });
  const deNoviembre = async () => {
    const lo = losDatos<{
      equipo: { personaId: string }[];
      noLlevan: string[];
      meses: {
        mes: string;
        nominas: { personaId: string; documentoId: string }[];
        faltan: { personaId: string; sinFicha: boolean }[];
      }[];
    }>(await api.consultar(rosa, 'las_nominas_del_equipo', {}));
    const mes = lo.meses.find((m) => m.mes === '2026-11');
    return {
      tienen: (mes?.nominas ?? []).map((n) => n.personaId).sort(),
      faltan: (mes?.faltan ?? []).map((n) => n.personaId).sort(),
      nominas: mes?.nominas ?? [],
      sinFicha: (mes?.faltan ?? []).filter((n) => n.sinFicha).map((n) => n.personaId),
      noLlevan: lo.noLlevan,
    };
  };

  it('salen todos, también quien no tiene ficha y quien mira', async () => {
    const mes = await deNoviembre();
    expect(mes.faltan).toEqual([marcosId, rosaId, saraId].sort());
    expect(mes.sinFicha).toEqual([rosaId]);
  });

  it('un gerente sube la suya: solo el documento', async () => {
    losDatos(await subir(rosa, rosaId));
    expect((await deNoviembre()).tienen).toEqual([rosaId]);
    expect(elFallo(await subir(rosa, rosaId, { poner_al_dia: { categoria: 'Jefa' } }))).toBe(
      'sin_permiso',
    );
    // Y quien no lleva los datos del equipo, tampoco la suya.
    expect(elFallo(await subir(sara, saraId))).toBe('sin_permiso');
  });

  it('una mal puesta pasa a su persona, y una repetida se quita', async () => {
    const id = losDatos<{ documentoId: string }>(await subir(rosa, saraId)).documentoId;
    losDatos(
      await api.ejecutar(rosa, 'recolocar_una_nomina', { documento_id: id, persona_id: marcosId }),
    );
    expect((await deNoviembre()).tienen).toEqual([marcosId, rosaId].sort());
    expect(
      elFallo(await api.consultar(sara, 'abrir_un_documento_de_persona', { documento_id: id })),
    ).toBe('no_existe');
    losDatos(await api.consultar(marcos, 'abrir_un_documento_de_persona', { documento_id: id }));

    // Nadie más la mueve ni la quita, ni la propia persona.
    for (const sesion of [marcos, sara]) {
      expect(
        elFallo(
          await api.ejecutar(sesion, 'recolocar_una_nomina', {
            documento_id: id,
            persona_id: null,
          }),
        ),
      ).toBe('sin_permiso');
    }
    losDatos(
      await api.ejecutar(rosa, 'recolocar_una_nomina', { documento_id: id, persona_id: null }),
    );
    expect((await deNoviembre()).tienen).toEqual([rosaId]);
    // Quitada, no la ve nadie: ni quien la tuvo, ni quien la quitó.
    for (const sesion of [marcos, rosa]) {
      expect(
        elFallo(await api.consultar(sesion, 'abrir_un_documento_de_persona', { documento_id: id })),
      ).toBe('no_existe');
    }
  });

  it('en la base, una compañera no mueve nóminas ni preguntándole directamente', async () => {
    const id = losDatos<{ documentoId: string }>(await subir(rosa, marcosId)).documentoId;
    const [fila] = await comoDuena<{ quitadas: number }>(
      `select count(*)::int as quitadas from estook.documento_de_persona
        where id = $1 and quitada_en is null`,
      [id],
    );
    expect(fila?.quitadas).toBe(1);
    await comoDuena(`select set_config('estook.persona_id', $1, false)`, [saraId]);
    const movida = await comoDuena(`select * from estook.recolocar_la_nomina($1, null)`, [id]);
    await comoDuena(`select set_config('estook.persona_id', '', false)`);
    expect(movida).toEqual([]);
  });

  it('quien no lleva nómina deja de salir como que le falta, y se puede deshacer', async () => {
    const poner = (lleva: boolean) =>
      api.ejecutar(rosa, 'poner_quien_lleva_nomina', { persona_id: saraId, lleva });
    losDatos(await poner(false));
    expect(await deNoviembre()).toMatchObject({ faltan: [], noLlevan: [saraId] });
    losDatos(await poner(true));
    expect(await deNoviembre()).toMatchObject({ faltan: [saraId], noLlevan: [] });
    expect(
      elFallo(
        await api.ejecutar(sara, 'poner_quien_lleva_nomina', {
          persona_id: marcosId,
          lleva: false,
        }),
      ),
    ).toBe('sin_permiso');
  });
});

describe('las horas del mes', () => {
  interface Hora {
    personaId: string;
    minutos: number;
    sinCerrar: number;
    diasDeVacaciones: number;
    delContrato: number | null;
    diferencia: number | null;
    semanas: { desde: string; hasta: string; minutos: number }[];
  }
  const fichar = (personaId: string, dia: string, entra: string, sale: string | null) =>
    comoDuena(
      `insert into estook.fichaje (persona_id, local_id, fecha_operativa, entro_en, salio_en,
                                   entro_sin_donde, salio_sin_donde)
       values ($1, $2, $3, $4, $5::timestamptz, 'aparato_del_local',
               case when $5::timestamptz is null then null else 'aparato_del_local' end)`,
      [personaId, centro, dia, `${dia}T${entra}:00Z`, sale === null ? null : `${dia}T${sale}:00Z`],
    );
  const deNoviembre = async (sesion: string, consulta: string) =>
    losDatos<{ mes: string; personas: Hora[] }>(await api.consultar(sesion, consulta, {}));

  it('las semanas van de lunes a domingo, cortadas por el mes', () => {
    expect(lasSemanasDelMes('2026-11-01', '2026-11-30').map((s) => s.desde)).toEqual([
      '2026-11-01',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
  });

  it('frente a su contrato, sin las vacaciones, y lo sin cerrar no suma', async () => {
    await comoDuena(
      `delete from estook.fichaje where fecha_operativa between '2026-11-01' and '2026-11-30'`,
    );
    await fichar(saraId, '2026-11-02', '10:00', '15:00');
    await fichar(saraId, '2026-11-10', '10:00', '15:30');
    await fichar(saraId, '2026-11-20', '10:00', null);
    await comoDuena(
      `insert into estook.solicitud_de_vacaciones
         (organizacion_id, local_id, persona_id, desde, hasta, dias, estado)
       select organizacion_id, id, $2, '2026-11-24', '2026-12-02', 9, 'aprobada'
         from estook.local where id = $1`,
      [centro, saraId],
    );
    const lo = await deNoviembre(rosa, 'las_horas_del_mes');
    expect(lo.mes).toBe('2026-11');
    const suya = lo.personas.find((p) => p.personaId === saraId);
    // 20 h a la semana, por 23 días (30 menos 7 de vacaciones): 65 h 43 min.
    expect(suya).toMatchObject({
      minutos: 630,
      sinCerrar: 1,
      diasDeVacaciones: 7,
      delContrato: 3943,
      diferencia: -3313,
    });
    expect(suya?.semanas.map((s) => s.minutos)).toEqual([0, 300, 330, 0, 0, 0]);
  });

  it('cada uno ve las suyas, y las del equipo solo quien lo lleva', async () => {
    const mias = await deNoviembre(sara, 'mis_horas_del_mes');
    expect(mias.personas.map((p) => p.personaId)).toEqual([saraId]);
    expect(elFallo(await api.consultar(sara, 'las_horas_del_mes', {}))).toBe('sin_permiso');
    expect(elFallo(await api.consultar(rosa, 'las_horas_del_mes', { mes: '2027-02' }))).toBe(
      'faltan_datos',
    );
  });

  it('el papel: el suyo lo saca cualquiera, el de otro no', async () => {
    const papel = (sesion: string, de?: string) =>
      api.consultar(sesion, 'resumen_de_horas', {
        mes: '2026-11',
        ...(de === undefined ? {} : { persona_id: de }),
      });
    paginas.length = 0;
    expect(losDatos<{ nombre: string }>(await papel(sara, saraId)).nombre).toBe(
      'resumen-de-horas-2026-11.pdf',
    );
    expect(paginas[0]).toContain('10 h 30 min');
    expect(paginas[0]).toContain('sin 7 días de vacaciones');
    expect(paginas[0]).toContain('Hay un fichaje sin la hora de salida');
    expect(paginas[0]).toContain('lo dice la gestoría');
    expect(elFallo(await papel(sara, marcosId))).toBe('sin_permiso');
    expect(elFallo(await papel(sara))).toBe('sin_permiso');

    losDatos(await papel(rosa));
    expect(paginas[1]?.match(/class="hoja"/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('en Fichajes, las vacaciones tampoco se deben', async () => {
    await comoDuena(`delete from estook.fichaje where persona_id = $1 and salio_en is null`, [
      saraId,
    ]);
    const lo = losDatos<{ filas: { personaId: string; frenteAlContrato: number | null }[] }>(
      await api.consultar(rosa, 'resumen_del_equipo', { desde: '2026-11-01', hasta: '2026-11-30' }),
    );
    const suya = lo.filas.find((f) => f.personaId === saraId);
    // Lo mismo que dice el resumen del mes.
    expect(suya?.frenteAlContrato).toBe(-3313);
  });
});

describe('la API nueva, antes de migrar (lección 225)', () => {
  it('sin la 0180, pedir, contestar y las nóminas van como siempre', async () => {
    await base.bd.exec(
      await readFile(
        new URL('../migraciones/0180_equipo_vacaciones_y_nominas.revertir.sql', import.meta.url),
        'utf8',
      ),
    );
    const id = losDatos<{ solicitudId: string }>(
      await api.ejecutar(sara, 'pedir_vacaciones', { desde: '2027-11-08', hasta: '2027-11-09' }),
    ).solicitudId;
    losDatos(
      await api.ejecutar(rosa, 'responder_vacaciones', { solicitud_id: id, respuesta: 'aprobar' }),
    );
    const mias = losDatos<{ solicitudes: { id: string; estado: string; pasos: unknown[] }[] }>(
      await api.consultar(sara, 'mis_vacaciones', {}),
    );
    expect(mias.solicitudes.find((s) => s.id === id)).toMatchObject({
      estado: 'aprobada',
      pasos: [],
    });
    losDatos(await api.consultar(rosa, 'las_vacaciones_del_equipo', {}));
    losDatos(await api.consultar(rosa, 'las_nominas_del_equipo', {}));
    losDatos(await api.consultar(rosa, 'las_horas_del_mes', {}));
    losDatos(
      await api.ejecutar(rosa, 'guardar_una_nomina', {
        persona_id: saraId,
        mes: '2026-10',
        fichero: { mime: 'application/pdf', base64: UN_PDF },
      }),
    );
    // Lo nuevo dice que falta, sin romperse.
    expect(
      elFallo(
        await api.ejecutar(rosa, 'cambiar_vacaciones', {
          solicitud_id: id,
          que: 'anular',
          de_acuerdo: true,
        }),
      ),
    ).toBe('todavia_no_disponible');
  });
});
