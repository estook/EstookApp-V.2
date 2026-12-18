import type { AjustesDeLaCartaOnline, LaCartaOnlineEntera } from '@estook/dominio';

/**
 * **Lo que devuelve el servidor de la carta online** (M12, la 0194): `la_carta_online`. La misma forma
 * que `servidor/aplicacion/comandos/la-carta-online.ts`.
 */
export interface TextoEnIngles {
  readonly entidad: 'plato' | 'seccion_de_carta' | 'seccion_de_menu' | 'menu';
  readonly entidadId: string;
  readonly campo: 'nombre' | 'descripcion';
  readonly es: string;
  readonly en: string | null;
  /** Una persona la dio por buena o la escribió. */
  readonly revisada: boolean;
  /** La escribió una persona: Fogón ya no la toca. */
  readonly corregida: boolean;
}

export interface LaCartaOnlineDelLocal {
  /** La 0170 en la base: sin ella, la pantalla enseña lo de antes. */
  readonly abierta: boolean;
  readonly puedeEditar: boolean;
  readonly ajustes: AjustesDeLaCartaOnline;
  readonly carta: LaCartaOnlineEntera;
  readonly tieneCartaSubida: boolean;
  readonly ingles: {
    readonly textos: readonly TextoEnIngles[];
    readonly faltan: number;
  };
  readonly fogon: boolean;
}

/** Los ajustes como los pide `guardar_la_carta_online`. */
export function paraGuardar(a: AjustesDeLaCartaOnline) {
  return {
    diseno: a.diseno,
    abre: a.abre,
    ocultas: [...a.ocultas],
    menu_del_dia: a.menuDelDia,
    alergenos: a.alergenos,
    agotados: a.agotados,
    idiomas: a.idiomas,
    boton_reservar: a.botonReservar,
    boton_alergenos: a.botonAlergenos,
    boton_llamar: a.botonLlamar,
    boton_web: a.botonWeb,
    para_llevar: a.paraLlevar,
    envio_centimos: a.envioCentimos,
    pedido_minimo_centimos: a.pedidoMinimoCentimos,
  };
}

/** Cuántos de los cinco del pie están encendidos («4 de 5 encendidos, con Para llevar»). */
export function losBotonesEnCorto(a: AjustesDeLaCartaOnline): string {
  const encendidos = [
    a.botonReservar,
    a.botonAlergenos,
    a.botonLlamar,
    a.botonWeb,
    a.paraLlevar,
  ].filter(Boolean).length;
  return `${String(encendidos)} de 5 encendidos${a.paraLlevar ? ', con Para llevar' : ''}`;
}
