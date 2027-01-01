import { LAS_MODALIDADES, type PasoDeFacturacion } from '@estook/dominio';
import type { MiFacturacion } from './contrato.ts';

/** Los cinco pasos del alta (T6 · 1, decisión 0126): si están hechos, y qué se lee debajo de cada uno. */

/** Por cuál va: el 6, con el alta lista. */
function enQuePaso(lo: MiFacturacion): number {
  return lo.como.estado === 'lista' ? 6 : lo.como.paso;
}

/**
 * Si un paso está hecho, **por lo suyo** y no por dónde va el alta: con la empresa de pruebas, el
 * alta en Verifacti y la autorización vienen hechas aunque falten las series.
 */
export function estaHecho(lo: MiFacturacion, paso: PasoDeFacturacion): boolean {
  const e = lo.empresa;
  if (e === null) return false;
  switch (paso) {
    case 1:
      return true;
    case 2:
      return e.dePruebas || (e.enSii !== null && e.foral !== null && lo.como.estado !== 'parada');
    case 3:
      return (
        lo.series.ticket !== null &&
        lo.series.factura !== null &&
        lo.series.rectificativa !== null &&
        lo.otroPrograma !== null
      );
    case 4:
      return e.modalidad === 'fuera_sii' || e.enVerifacti;
    case 5:
      return e.dePruebas || e.modalidad === 'fuera_sii' || e.autorizacion.estado === 'correcta';
  }
}

/** Lo que se lee debajo de cada paso: lo guardado, o lo que falta. */
export function detalleDelPaso(lo: MiFacturacion, paso: PasoDeFacturacion): string {
  const e = lo.empresa;
  switch (paso) {
    case 1:
      return e === null ? 'NIF, nombre y domicilio' : `${e.nombre} · ${e.nif}`;
    case 2: {
      const impuesto = lo.territorio === 'canarias' ? 'IGIC' : 'IVA';
      if (e?.dePruebas === true) return `${impuesto} · La empresa de pruebas: no se pregunta`;
      return e === null || e.enSii === null || e.foral === null
        ? 'Dos preguntas: el SII y si tu domicilio fiscal es foral'
        : `${impuesto} · ${LAS_MODALIDADES[e.modalidad].nombre}`;
    }
    case 3:
      return lo.series.ticket === null
        ? 'Tickets, facturas y correcciones'
        : `${lo.series.ticket}, ${lo.series.factura ?? '—'} y ${lo.series.rectificativa ?? '—'}`;
    case 4:
      if (e?.modalidad === 'fuera_sii') return 'No hace falta: tu empresa está en el SII';
      if (e?.modalidad === 'sin_envio')
        return 'Sin envío no pasa por Verifacti: firma la caja del local';
      return e?.enVerifacti === true ? 'Hecha' : 'Con un botón';
    case 5:
      if (e === null) return 'La firma el titular';
      if (e.dePruebas) return 'La empresa de pruebas: no se firma';
      if (e.modalidad === 'fuera_sii') return 'No hace falta: tu empresa está en el SII';
      if (e.autorizacion.estado === 'correcta') {
        return e.autorizacion.firmante === null
          ? 'Firmada'
          : `Firmada por ${e.autorizacion.firmante}`;
      }
      if (e.autorizacion.estado === 'pendiente') return 'Esperando la firma';
      return `La firma ${e.titular?.nombre ?? 'el titular'}`;
  }
}

/**
 * Por qué no se puede abrir un paso todavía, o por qué no hay nada que hacer en él. Nulo: se puede.
 */
export function porQueNoSeAbre(
  lo: MiFacturacion,
  paso: PasoDeFacturacion,
): {
  readonly tono: 'info' | 'bien' | 'atencion';
  readonly titulo: string;
  readonly porque: string;
} | null {
  const e = lo.empresa;
  const hecho = estaHecho(lo, paso);
  if (e?.dePruebas === true && (paso === 2 || paso === 5)) {
    return {
      tono: 'info',
      titulo: 'La empresa de pruebas de Verifacti',
      porque:
        paso === 2
          ? 'La ha puesto Estook para probar: dónde tributa no se pregunta.'
          : 'Es de Verifacti, así que no se firma: la autorización ante Hacienda es cosa suya.',
    };
  }
  if (lo.como.estado === 'parada' && paso >= 3) {
    return {
      tono: lo.como.parada.todaviaNo ? 'info' : 'atencion',
      titulo: lo.como.parada.titulo,
      porque: lo.como.parada.porque,
    };
  }
  if (e !== null && paso >= 4 && e.modalidad !== 'verifactu') {
    return { tono: 'info', titulo: 'Este paso no te hace falta', porque: detalleDelPaso(lo, paso) };
  }
  if (paso === 4 && e?.enVerifacti === true) {
    return {
      tono: 'bien',
      titulo: 'Hecha',
      porque: 'Estook prepara cada ticket y Verifacti lo lleva a Hacienda.',
    };
  }
  if (hecho || enQuePaso(lo) >= paso) return null;
  if (paso === 5) {
    return {
      tono: 'info',
      titulo: 'Es el último paso',
      porque:
        'La firma el titular con su móvil. En una sociedad, se sube el modelo firmado con certificado.',
    };
  }
  if (paso === 4) {
    return {
      tono: 'info',
      titulo: 'Primero, los tres pasos de antes',
      porque: 'Después se hace con un botón.',
    };
  }
  return {
    tono: 'info',
    titulo: paso === 2 ? 'Primero, los datos de tu empresa' : 'Primero, los dos pasos de antes',
    porque: 'Van por orden: cada uno usa lo que pones en el anterior.',
  };
}
