import { comoSeLeeElPeso, elNombreDelPase, lasAlergiasQueLleva } from '@estook/dominio';
import type { EstadoDelPlato, LaMesa, PlatoDeLaCuenta } from '../datos/tipos.ts';
import type { Borrador, LineaNueva } from './comanda.ts';
import { elPaseDeLaComida } from './losPases.ts';
import { lasUnidadesPagadas } from './loPagado.ts';

/**
 * Cómo se lee la cuenta de una mesa en la pantalla (0106), en el orden en que se come:
 *
 *   1. **Bebidas**, lo de la barra.
 *   2. **Los menús**: cuántos y a cuánto (lo que se cobra).
 *   3. **P1, P2… y el postre**, cada uno con cómo va: en espera, en marcha o ha salido todo.
 *   4. **Lo nuevo**, sin mandar, abajo, que es lo que el camarero tiene entre manos.
 *
 * Lo quitado sale tachado en su sitio, con su motivo: nadie tiene que preguntar dónde
 * fue a parar el pollo.
 */

export interface LineaALaVista {
  readonly id: string;
  readonly nombre: string;
  readonly cantidad: number;
  /** Lo de la línea entera: cantidad por precio. Nulo en los platos de un menú sin suplemento. */
  readonly importeCentimos: number | null;
  readonly nota: string | null;
  /** Lo elegido y lo que pesó, para leerlo debajo: «Patatas · doble de queso», «120 g». */
  readonly detalle: string | null;
  readonly delMenu: boolean;
  /** La línea del menú, la que se cobra: no se cocina, así que no lleva nota. */
  readonly esMenu: boolean;
  readonly destino: 'cocina' | 'barra' | 'ninguno';
  readonly salio: boolean;
  /** A qué hora salió: «✓ 21:33» (0117). */
  readonly salioEn: string | null;
  /** Lo que lleva de la alergia de la mesa (0117): «⚠ gluten». */
  readonly lleva: readonly string[];
  readonly quitada: string | null;
  readonly vuelve: string | null;
  readonly pase: number | null;
  /** Sin mandar: se puede cambiar o quitar sin pedir permiso a nadie. */
  readonly nueva: boolean;
  /** Pedida y guardada en la API pero sin mandar (desde otro aparato). */
  readonly guardada: boolean;
  /** Para cambiarlo por otro (0132): su plato, y el menú de su línea si es de un menú. */
  readonly platoId: string | null;
  readonly menuDelPlato: string | null;
  /** Cómo va, como lo dice Estook; nulo en lo de la tablet sin mandar. */
  readonly estado: EstadoDelPlato | null;
  /** El plato nuevo de un cambio: lo de antes, «1 Croquetas» (0132). */
  readonly cambioDe: string | null;
  /** Lo marcó servido la sala (0132): el pase sale «Servido» en la comanda (0162). */
  readonly servida: boolean;
  /**
   * **Las unidades ya pagadas** (0167): todas, «Pagado» en dorado y atenuada; unas, «1 de 4
   * pagadas». Sin él, nada pagado.
   */
  readonly pagadas?: number;
}

export type ComoVaElPase = 'en_espera' | 'en_marcha' | 'ha_salido';

export interface GrupoDeLaCuenta {
  readonly clave: string;
  readonly titulo: string;
  readonly como: ComoVaElPase | null;
  readonly lineas: readonly LineaALaVista[];
}

/** «Patatas · doble de queso», «120 g»: lo elegido y lo que pesó, o nada. */
export function elDetalle(opciones: readonly string[], pesoGramos: number | null): string | null {
  const partes = [...(pesoGramos === null ? [] : [comoSeLeeElPeso(pesoGramos)]), ...opciones];
  return partes.length === 0 ? null : partes.join(' · ');
}

export function deLaApi(
  p: PlatoDeLaCuenta,
  alergias: readonly string[],
  menuDe: (lineaId: string) => string | null,
): LineaALaVista {
  return {
    id: p.id,
    nombre: p.nombre,
    cantidad: p.cantidad,
    importeCentimos:
      p.parteDe !== null && p.precioCentimos === 0 ? null : p.precioCentimos * p.cantidad,
    nota: p.nota,
    detalle: elDetalle(p.opciones ?? [], p.pesoGramos ?? null),
    delMenu: p.parteDe !== null,
    esMenu: p.menuId !== null && p.parteDe === null,
    destino: p.destino,
    salio: p.estado === 'salio',
    salioEn: p.estado === 'salio' ? p.salioEn : null,
    lleva: lasAlergiasQueLleva(p.alergenos ?? [], alergias),
    quitada: p.estado === 'quitado' ? (p.motivoDeQuitar ?? '') : null,
    vuelve: p.vuelve,
    pase: p.pase,
    nueva: false,
    guardada: p.estado === 'sin_mandar',
    platoId: p.platoId,
    menuDelPlato: p.parteDe === null ? null : menuDe(p.parteDe),
    estado: p.estado,
    cambioDe: p.cambioDe ?? null,
    servida: p.servidoEnSala === true,
  };
}

export function delBorrador(l: LineaNueva): LineaALaVista {
  return {
    id: l.id,
    nombre: l.nombre,
    cantidad: l.cantidad,
    importeCentimos:
      l.parteDe !== null && l.precioCentimos === 0 ? null : l.precioCentimos * l.cantidad,
    nota: l.nota,
    detalle: elDetalle(
      (l.opciones ?? []).map((o) => o.nombre),
      l.pesoGramos ?? null,
    ),
    delMenu: l.parteDe !== null,
    esMenu: l.menuId !== null && l.parteDe === null,
    destino: l.destino,
    salio: false,
    salioEn: null,
    // Lo nuevo se avisó al tocarlo: la línea del borrador no lleva lo que lleva el plato.
    lleva: [],
    quitada: null,
    vuelve: null,
    pase: l.pase,
    nueva: true,
    guardada: false,
    platoId: l.platoId,
    menuDelPlato: null,
    estado: null,
    cambioDe: null,
    servida: false,
  };
}

/** «P1», «P2»… y «Postre» (0163): lo mismo que la cocina y el papel. */
export function elPase(numero: number): string {
  return elNombreDelPase(numero);
}

const COMO_VA: Record<ComoVaElPase, string> = {
  en_espera: 'en espera',
  en_marcha: 'en marcha',
  ha_salido: 'ha salido todo',
};

export function losGruposDeLaCuenta(
  mesa: LaMesa | undefined,
  borrador: Borrador,
): GrupoDeLaCuenta[] {
  const platos = mesa?.platos ?? [];
  const yaMandados = platos.filter((p) => p.estado !== 'sin_mandar');
  const grupos: GrupoDeLaCuenta[] = [];
  const alergias = mesa?.alergias ?? [];
  const menuDe = (lineaId: string) => platos.find((x) => x.id === lineaId)?.menuId ?? null;
  // Lo pagado de cada plato (0167), para decirlo en dorado.
  const pagadas = mesa === undefined ? new Map<string, number>() : lasUnidadesPagadas(mesa);
  const deLaApiConAlergias = (p: PlatoDeLaCuenta): LineaALaVista => {
    const linea = deLaApi(p, alergias, menuDe);
    const cuantas = pagadas.get(p.id);
    return cuantas === undefined ? linea : { ...linea, pagadas: cuantas };
  };

  const bebidas = yaMandados.filter((p) => p.destino === 'barra' && p.parteDe === null);
  if (bebidas.length > 0) {
    grupos.push({
      clave: 'bebidas',
      titulo: 'Bebidas',
      como: null,
      lineas: bebidas.map(deLaApiConAlergias),
    });
  }

  const menus = yaMandados.filter((p) => p.menuId !== null && p.parteDe === null);
  if (menus.length > 0) {
    grupos.push({
      clave: 'menus',
      titulo: 'Menús',
      como: null,
      lineas: menus.map(deLaApiConAlergias),
    });
  }

  const numeros = [
    ...new Set(
      yaMandados.flatMap((p) => (p.destino === 'cocina' && p.pase !== null ? [p.pase] : [])),
    ),
  ].sort((a, b) => a - b);
  for (const numero of numeros) {
    const pase = mesa?.pases.find((p) => p.numero === numero);
    const como: ComoVaElPase =
      pase === undefined || pase.marchadoEn === null
        ? 'en_espera'
        : pase.haSalido
          ? 'ha_salido'
          : 'en_marcha';
    grupos.push({
      clave: `pase-${numero}`,
      titulo: `${elPase(numero)} · ${COMO_VA[como]}`,
      como,
      lineas: yaMandados
        .filter((p) => p.destino === 'cocina' && p.pase === numero)
        .map(deLaApiConAlergias),
    });
  }

  // Las bebidas de un menú van con su menú en la barra: se ven con las bebidas.
  const bebidasDelMenu = yaMandados.filter((p) => p.destino === 'barra' && p.parteDe !== null);
  if (bebidasDelMenu.length > 0) {
    const primero = grupos.find((g) => g.clave === 'bebidas');
    const lineas = [...(primero?.lineas ?? []), ...bebidasDelMenu.map(deLaApiConAlergias)];
    if (primero === undefined) {
      grupos.unshift({ clave: 'bebidas', titulo: 'Bebidas', como: null, lineas });
    } else {
      grupos[grupos.indexOf(primero)] = { ...primero, lineas };
    }
  }

  const nuevas = [
    ...platos.filter((p) => p.estado === 'sin_mandar').map(deLaApiConAlergias),
    ...borrador.map(delBorrador),
  ];
  if (nuevas.length > 0) {
    grupos.push({ clave: 'nuevo', titulo: 'Nuevo · sin mandar', como: null, lineas: nuevas });
  }
  return grupos;
}

/**
 * Qué pase se pide por defecto al tocar un plato de comida (0163): el último abierto con algo, o el
 * primero abierto; nunca uno que la cocina ya tiene. Lo cambia con un toque.
 */
export function elPaseDeFabrica(mesa: LaMesa | undefined, borrador: Borrador): number {
  return elPaseDeLaComida(mesa, borrador);
}
