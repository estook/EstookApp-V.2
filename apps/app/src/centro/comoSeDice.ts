import {
  comoCambiaEnPorcentaje,
  conQueSeCompara,
  cuantosAbiertos,
  enumerar,
  fechaEnLetra,
  fechaOperativa,
  frenteAlObjetivo,
  LO_QUE_SE_BUSCA_EN_LOS_DOS,
  masDias,
  nombreDelDia,
  VENDE_MENOS_DESDE,
  type PeriodoDelCentro,
} from '@estook/dominio';
import type { LaCifraDelGrupo, MisRestaurantes, UnRestaurante } from './contrato.ts';

/** Cómo se dice cada cosa del Centro de control (0230): los textos de la maqueta, con sus casos. */

export type Tono = 'bien' | 'atencion' | 'mal' | null;

export interface Detalle {
  readonly texto: string;
  readonly tono: Tono;
}

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** «Viernes, 25 de diciembre». */
export function elDiaEnLetra(hoy: string): string {
  const dia = fechaOperativa(hoy);
  return `${conMayuscula(nombreDelDia(dia))}, ${fechaEnLetra(dia).replace(/ de \d+$/, '')}`;
}

/** «Del lunes 21 al viernes 25 de diciembre», o el día solo si es uno. */
export function losDiasEnLetra(desde: string, hasta: string): string {
  const [d, h] = [fechaOperativa(desde), fechaOperativa(hasta)];
  const corta = (f: typeof d) => fechaEnLetra(f).replace(/ de \d+$/, '');
  if (d === h) return `Hoy, ${nombreDelDia(d)} ${corta(d)}`;
  const mismoMes = desde.slice(0, 7) === hasta.slice(0, 7);
  const primero = mismoMes ? String(Number(desde.slice(8))) : corta(d);
  return `Del ${nombreDelDia(d)} ${primero} al ${nombreDelDia(h)} ${corta(h)}`;
}

/** «31,3 %»: siempre con su decimal, para que la columna quede derecha. */
export function enPorcentaje(puntos: number): string {
  return `${puntos.toFixed(1).replace('.', ',')} %`;
}

/** «30 %», «32,5 %»: un objetivo se dice sin decimales de más. */
export function elObjetivoEnLetra(puntos: number): string {
  return `${String(puntos).replace('.', ',')} %`;
}

export function vendidoEn(periodo: PeriodoDelCentro): string {
  return { hoy: 'Vendido hoy', semana: 'Vendido esta semana', mes: 'Vendido este mes' }[periodo];
}

/** «Frente a su viernes normal». */
export function frenteASu(periodo: PeriodoDelCentro, hoy: string): string {
  const con = {
    hoy: `${nombreDelDia(fechaOperativa(hoy))} normal`,
    semana: 'semana normal',
    mes: 'mes normal',
  }[periodo];
  return `Frente a su ${con}`;
}

/** Verde si vende más, rojo desde el 10 % menos, y lo de en medio, sin color: es un día normal. */
export function elTonoDelCambio(cambio: number): Tono {
  if (cambio > 0) return 'bien';
  return cambio <= VENDE_MENOS_DESDE ? 'mal' : null;
}

/** Debajo de lo vendido por todos: con qué se compara, o de qué hora es lo de quien no manda nada. */
export function elDetalleDeLoVendido(
  datos: MisRestaurantes,
  como: 'entero' | 'corto' | 'minimo',
): Detalle {
  const sinNoticias = datos.restaurantes.filter((r) => r.ahora.sinNoticiasDesde !== null);
  const uno = sinNoticias[0];
  if (uno !== undefined) {
    return {
      texto:
        sinNoticias.length === 1
          ? `Con ${uno.nombre} hasta las ${uno.ahora.sinNoticiasDesde ?? ''}`
          : `Sin lo último de ${String(sinNoticias.length)}`,
      tono: null,
    };
  }
  const cambio = datos.grupo.ventas?.cambio ?? null;
  if (cambio === null) return { texto: 'Todavía no hay con qué comparar', tono: null };
  const con = conQueSeCompara(datos.periodo, fechaOperativa(datos.hoy));
  const conQue =
    como === 'entero'
      ? con
      : como === 'corto'
        ? con.replace(' a esta hora', '')
        : con.replace(' normal a esta hora', '').replace(' normal hasta hoy', '');
  return {
    texto: `${comoCambiaEnPorcentaje(cambio)} que ${conQue}`,
    tono: elTonoDelCambio(cambio),
  };
}

export function deCuandoEs(datos: MisRestaurantes): string {
  return {
    esta_semana: 'esta semana',
    la_semana_pasada: 'la semana pasada',
    este_mes: 'este mes',
  }[datos.grupo.de];
}

/** «1,3 puntos sobre tu objetivo», «Objetivo: 30 %» en tablet, o que todavía no se sabe. */
export function elDetalleDelObjetivo(
  cifra: LaCifraDelGrupo | null,
  como: 'entero' | 'corto',
): Detalle {
  if (cifra === null) return { texto: 'Todavía sin datos', tono: null };
  if (cifra.objetivo === null) return { texto: 'Sin objetivo puesto', tono: null };
  const frente = frenteAlObjetivo(cifra.valor, cifra.objetivo);
  return {
    texto: como === 'corto' ? `Objetivo: ${elObjetivoEnLetra(cifra.objetivo)}` : frente.texto,
    tono: frente.como,
  };
}

/** Género y personal juntos: menos del 60 % es lo que se busca. */
export function losDosJuntos(
  datos: MisRestaurantes,
  como: 'entero' | 'corto' = 'entero',
): { readonly valor: number; readonly detalle: Detalle } | null {
  const { genero, personal } = datos.grupo;
  if (genero === null || personal === null) return null;
  const valor = genero.valor + personal.valor;
  const bien = valor < LO_QUE_SE_BUSCA_EN_LOS_DOS;
  return {
    valor,
    detalle: bien
      ? { texto: `Se busca menos del ${String(LO_QUE_SE_BUSCA_EN_LOS_DOS)} %`, tono: 'bien' }
      : {
          texto: `${como === 'corto' ? 'Se busca' : 'Lo que se busca:'} menos del ${String(LO_QUE_SE_BUSCA_EN_LOS_DOS)} %`,
          tono: null,
        },
  };
}

/** «14:20 · 4 abiertos y 1 que abre a las 19:00», o «14:20 · Los dos abiertos». */
export function comoEstanTodos(datos: MisRestaurantes): string {
  const { restaurantes } = datos;
  if (restaurantes.length === 2 && restaurantes.every((r) => r.ahora.abierto === true)) {
    return `${datos.hora} · Los dos abiertos`;
  }
  const abiertos = cuantosAbiertos(restaurantes.map((r) => r.ahora));
  return abiertos === null ? datos.hora : `${datos.hora} · ${abiertos}`;
}

/** «Viernes, 25 de diciembre · 18 de 20 con el total de ayer» (0232, lámina 13). Con dos, solo el día. */
export function cuantosConElDeAyer(datos: MisRestaurantes): string {
  const cuantos = datos.restaurantes.length;
  const dia = elDiaEnLetra(datos.hoy);
  return cuantos <= 2 || datos.conElDeAyer === undefined
    ? dia
    : `${dia} · ${String(datos.conElDeAyer)} de ${String(cuantos)} con el total de ayer`;
}

/** Lo que se dice en vez de la comparación: aún no ha abierto, de qué hora es, o que no se sabe. */
export function porQueNoSeCompara(r: UnRestaurante): string {
  if (r.ahora.sinNoticiasDesde !== null) return `A las ${r.ahora.sinNoticiasDesde}`;
  if (r.ventas?.sinAbrir === true) {
    return r.ahora.abreALas === null && r.ahora.abierto === false
      ? 'Hoy no abre'
      : 'Aún no ha abierto';
  }
  return 'Sin datos de antes';
}

/** Se ha pasado de su objetivo más de lo que se deja pasar: en rojo, y en negrita para quien no lo ve. */
export function seHaPasado(valor: number | null, objetivo: number | null): boolean {
  return valor !== null && objetivo !== null && frenteAlObjetivo(valor, objetivo).como === 'mal';
}

/** «domingo, 12:00», «mañana, 12:00», «el 4 de enero, 12:00». */
export function cuandoEsElTurno(turno: { dia: string; entra: string }, hoy: string): string {
  const [dia, h] = [fechaOperativa(turno.dia), fechaOperativa(hoy)];
  const cual =
    dia === masDias(h, 1)
      ? 'mañana'
      : dia < masDias(h, 7)
        ? nombreDelDia(dia)
        : `el ${fechaEnLetra(dia).replace(/ de \d+$/, '')}`;
  return `${cual}, ${turno.entra}`;
}

/** El aviso de quien no manda nada: «Bar Norte no manda nada desde las 13:52». */
export function quienNoMandaNada(
  restaurantes: readonly UnRestaurante[],
): { readonly titulo: string; readonly frase: string } | null {
  const suyos = restaurantes.filter((r) => r.ahora.sinNoticiasDesde !== null);
  const uno = suyos[0];
  if (uno === undefined) return null;
  return suyos.length === 1
    ? {
        titulo: `${uno.nombre} no manda nada desde las ${uno.ahora.sinNoticiasDesde ?? ''}`,
        frase:
          'Puede ser su internet: su caja sigue cobrando sin él. Lo que ves suyo es de esa hora.',
      }
    : {
        titulo: `${enumerar(suyos.map((r) => r.nombre))} no mandan nada`,
        frase:
          'Puede ser su internet: su caja sigue cobrando sin él. Lo que ves suyo es de la última hora que mandaron.',
      };
}
