import type { LaCartaDeLaSala, LaMesa } from '../datos/tipos.ts';
import { platosPedidos } from '../logica/comanda.ts';
import { comoSeGuarda, loQueEsCadaPlato } from '../logica/elIva.ts';
import { elPase } from '../logica/laCuenta.ts';
import { hayCaja, pasarLoQueFalta } from '../sinInternet/laCaja.ts';
import { anadirALaCola, laCola } from '../sinInternet/laCola.ts';
import { leerLaCopia, leerLaMesa } from '../sinInternet/laCopia.ts';
import {
  laHoraDeAhora,
  laMarchaParaLaCaja,
  loMandadoParaLaCaja,
} from '../sinInternet/paraLaCaja.ts';
import type { Envio } from './losEnvios.ts';

/**
 * **Lo de esa mesa, a la cola de sin internet**, en su orden: como si se hubiera mandado sin internet. Los
 * platos llevan su número: si el primer intento llegó, Estook no los pide otra vez.
 */
export async function guardarSinInternet(
  envios: readonly Envio[],
  aparato: string,
): Promise<boolean> {
  const carta = leerLaCopia<LaCartaDeLaSala>('la_carta');
  const alergenosDe = (platoId: string): readonly string[] =>
    carta?.paginas.flatMap((p) => p.platos).find((p) => p.id === platoId)?.alergenos ?? [];
  const claves: string[] = [];
  for (const envio of envios) {
    const mesa = leerLaMesa<LaMesa>(envio.cuentaId) ?? envio.deMomento;
    const suyo = {
      hechoEn: envio.hechoEn,
      quien: envio.quien,
      con: { turno: envio.turno },
      cuentaId: envio.cuentaId,
    };
    const donde = { hora: laHoraDeAhora(envio.hechoEn), aparato };
    if (envio.que === 'marchar') {
      const pase = envio.pase ?? 1;
      claves.push(envio.id);
      anadirALaCola({
        ...suyo,
        id: envio.id,
        nombre: 'marchar',
        entrada: envio.entrada,
        que: `${envio.titulo} · marchar ${elPase(pase)}`,
        ...(mesa === undefined
          ? {}
          : { paraLaCaja: laMarchaParaLaCaja(envio.id, mesa, pase, laCola(), donde) }),
      });
      continue;
    }
    if (envio.lineas.length > 0) {
      const lineas = envio.lineas
        .filter((l) => l.parteDe === null)
        .map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, precioCentimos: l.precioCentimos }));
      anadirALaCola({
        ...suyo,
        id: crypto.randomUUID(),
        nombre: 'pedir',
        entrada: { cuenta_id: envio.cuentaId, platos: envio.entrada['platos'] },
        que: `${envio.titulo} · ${platosPedidos(lineas)}`,
        lineas,
        platos: envio.lineas.map((l) => comoSeGuarda(l, loQueEsCadaPlato(carta))),
      });
    }
    const clave = crypto.randomUUID();
    const paraLaCaja =
      mesa === undefined
        ? null
        : loMandadoParaLaCaja(clave, mesa, envio.lineas, laCola(), donde, alergenosDe);
    claves.push(clave);
    anadirALaCola({
      ...suyo,
      id: clave,
      nombre: 'mandar_a_cocina',
      entrada: { cuenta_id: envio.cuentaId },
      que: `${envio.titulo} · mandar a cocina`,
      ...(paraLaCaja === null ? {} : { paraLaCaja }),
    });
  }
  if (hayCaja()) await pasarLoQueFalta();
  return claves.every((id) => laCola().some((c) => c.id === id && c.enLaCaja === true));
}
