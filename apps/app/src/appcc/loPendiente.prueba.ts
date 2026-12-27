import { describe, expect, it } from 'vitest';
import type { Pendiente } from '../sinConexion/cola.ts';
import { hoyConDosNeveras, unProblema } from './hoyDePrueba.ts';
import { conLoPendiente } from './loPendiente.ts';

/** Sin internet (0236): lo apuntado en el móvil sale hecho y «Por subir», y nunca se inventa nada. */
const MARCOS = { personaId: 'marcos', nombre: 'Marcos' };
const alas = (hora: string) => Date.parse(`2026-12-27T${hora}:00+01:00`);
const pendiente = (comando: string, entrada: unknown, hora = '08:45'): Pendiente => ({
  id: `${comando}-${hora}`,
  de: 'marcos',
  comando,
  entrada,
  hechoEn: alas(hora),
  que: 'APPCC',
});
const con = (pendientes: readonly Pendiente[], hora = '09:00', datos = hoyConDosNeveras) =>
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
