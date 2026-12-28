import { describe, expect, it } from 'vitest';
import { hoyConDosNeveras, unProblema } from './hoyDePrueba.ts';
import { conLoPendiente, type LoGuardado } from './loPendiente.ts';

/** Sin internet (0236): lo apuntado en el móvil sale hecho y «Por subir», y nunca se inventa nada. */
const MARCOS = { personaId: 'marcos', nombre: 'Marcos' };
const alas = (hora: string) => Date.parse(`2026-12-27T${hora}:00+01:00`);
const pendiente = (comando: string, entrada: unknown, hora = '08:45'): LoGuardado => ({
  comando,
  entrada,
  hechoEn: alas(hora),
});
const con = (pendientes: readonly LoGuardado[], hora = '09:00', datos = hoyConDosNeveras) =>
  conLoPendiente(datos, pendientes, MARCOS, alas(hora));

describe('lo apuntado sin internet', () => {
  it('las neveras salen hechas con su hora, y marcadas por subir', () => {
    const datos = con([
      pendiente('apuntar_en_el_appcc', {
        cosas: [
          { que: 'temperatura', equipo_id: 'n1', bien: true },
          { que: 'temperatura', equipo_id: 'n2', bien: true },
        ],
      }),
    ]);
    expect(datos.tareas[0]).toMatchObject({
      hecha: true,
      bien: true,
      hizo: { quien: 'Marcos', hora: '08:45', porSubir: true },
    });
    expect(datos.tareas[1]?.hecha).toBe(false);
  });

  it('con una sola de las dos, el grupo sigue por hacer', () => {
    const datos = con([
      pendiente('apuntar_en_el_appcc', {
        cosas: [{ que: 'temperatura', equipo_id: 'n1', bien: true }],
      }),
    ]);
    expect(datos.tareas[0]?.hecha).toBe(false);
  });

  it('una nevera por encima de su límite abre su problema, aunque se diga que está bien', () => {
    const datos = con([
      pendiente('apuntar_en_el_appcc', {
        cosas: [{ que: 'temperatura', equipo_id: 'n1', grados: 9, bien: true, problema_id: 'p1' }],
      }),
    ]);
    expect(datos.problemas).toHaveLength(1);
    expect(datos.problemas[0]).toMatchObject({
      titulo: 'Nevera a 9 °C',
      limite: 4,
      resuelto: null,
      medirEn: { hora: '09:15' },
    });
  });

  it('solo se cierra al medir dentro del límite', () => {
    const abierto = { ...hoyConDosNeveras, problemas: [unProblema] };
    const medir = (grados: number, hora: string) =>
      pendiente('medir_de_nuevo', { problema_id: 'p1', grados }, hora);
    expect(con([medir(6, '09:11')], '09:20', abierto).problemas[0]?.resuelto).toBeNull();
    expect(
      con([medir(6, '09:11'), medir(3, '09:41')], '09:50', abierto).problemas[0]?.resuelto,
    ).toMatchObject({ hora: '09:41', minutos: 60 });
  });

  it('lo guardado de ayer no sale hecho hoy, y el problema abierto sí sigue', () => {
    const ayer = {
      ...hoyConDosNeveras,
      problemas: [unProblema],
      tareas: hoyConDosNeveras.tareas.map((t) => ({ ...t, hecha: true })),
    };
    const manana = conLoPendiente(ayer, [], MARCOS, alas('09:00') + 86_400_000);
    expect(manana.dia).toBe('2026-12-28');
    expect(manana.tareas.every((t) => !t.hecha)).toBe(true);
    expect(manana.problemas).toHaveLength(1);
  });

  it('a la una de la madrugada sigue siendo el mismo día', () => {
    const hecho = {
      ...hoyConDosNeveras,
      tareas: hoyConDosNeveras.tareas.map((t) => ({ ...t, hecha: true })),
    };
    const datos = conLoPendiente(hecho, [], MARCOS, alas('09:00') + 16 * 3_600_000);
    expect(datos.dia).toBe('2026-12-27');
    expect(datos.tareas.every((t) => t.hecha)).toBe(true);
  });
});

describe('la cocina sin internet', () => {
  const conCocina = {
    ...hoyConDosNeveras,
    cocina: {
      hace: ['freir'],
      freidoras: [{ id: 'f1', nombre: 'Freidora', cambiadoEl: null }],
      procesos: [],
      etiquetas: [],
    },
  };
  const empezar = pendiente(
    'empezar_un_proceso_del_appcc',
    { id: 'e1', que: 'enfriar', nombre: 'Fondo' },
    '12:00',
  );
  const acabar = (grados: number, hora: string) =>
    pendiente('acabar_el_proceso_del_appcc', { proceso_id: 'e1', grados, problema_id: 'p2' }, hora);

  it('lo que se pone a enfriar cuenta desde que se tocó', () => {
    const [fondo] = con([empezar], '12:30', conCocina).cocina?.procesos ?? [];
    expect(fondo).toMatchObject({ nombre: 'Fondo', limite: 10, fin: null, porSubir: true });
    expect(Date.parse(fondo?.hasta ?? '')).toBe(alas('14:00'));
  });

  it('si llega a tiempo queda bien, y si no, es un problema desde ya', () => {
    const bien = con([empezar, acabar(8, '13:30')], '13:31', conCocina);
    expect(bien.cocina?.procesos[0]?.fin?.como).toBe('bien');
    expect(bien.problemas).toEqual([]);
    const mal = con([empezar, acabar(14, '14:20')], '14:21', conCocina);
    expect(mal.cocina?.procesos[0]?.fin?.como).toBe('mal');
    expect(mal.problemas[0]).toMatchObject({
      id: 'p2',
      titulo: 'Fondo: no se enfrió a tiempo (14 °C)',
      resuelto: null,
    });
  });

  it('el aceite pasado es un problema hasta que se cambia', () => {
    const aceite = (mas: object, hora: string) =>
      pendiente(
        'apuntar_en_el_appcc',
        { cosas: [{ que: 'aceite', freidora_id: 'f1', ...mas }] },
        hora,
      );
    const medido = aceite({ aceite: 'medido', polares: 27, problema_id: 'p3' }, '12:00');
    const antes = con([medido], '12:01', conCocina);
    expect(antes.problemas[0]).toMatchObject({
      titulo: 'Freidora: aceite al 27 %',
      resuelto: null,
    });
    const despues = con([medido, aceite({ aceite: 'cambiado' }, '12:10')], '12:11', conCocina);
    expect(despues.problemas[0]?.resuelto).toMatchObject({ hora: '12:10', minutos: 10 });
    expect(despues.cocina?.freidoras[0]?.cambiadoEl).toBe('2026-12-27');
  });

  it('una etiqueta sale en el día, con su caducidad', () => {
    const datos = con(
      [
        pendiente('etiquetar_en_el_appcc', {
          id: 'et1',
          tipo: 'elaborado',
          nombre: 'Fondo',
          codigo: 'FO-2712',
          dias: 3,
          pegatinas: 1,
        }),
      ],
      '09:00',
      conCocina,
    );
    expect(datos.cocina?.etiquetas[0]).toMatchObject({ caducaEl: '2026-12-30', porSubir: true });
  });
});
