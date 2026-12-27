/**
 * Las iniciales y el color del avatar (`Avatar`, en `Tarjeta.tsx`).
 *
 * El color sale del nombre, no al azar, para que la misma persona salga siempre
 * del mismo color. Son los acentos de las apps, que ya estan elegidos para
 * distinguirse entre si.
 *
 * El acento va en el **aro** y no en el relleno: con relleno, las iniciales en
 * blanco dan 3,5:1 sobre el acento de Almacén y 4,1 sobre el de Servicio, por
 * debajo del 4,5:1 que pide B8. Con el aro, las iniciales van en charcoal sobre
 * blanco (16:1) y el color sigue identificando a la persona igual de bien.
 */
const COLORES = [
  'var(--color-app-almacen)',
  'var(--color-app-escandallos)',
  'var(--color-app-carta)',
  'var(--color-app-calendario)',
  'var(--color-app-equipo)',
  'var(--color-app-servicio)',
  'var(--color-app-negocio)',
  'var(--color-app-cuaderno)',
] as const;

export function inicialesDe(nombre: string): string {
  const trozos = nombre.trim().split(/\s+/).filter(Boolean);
  const primera = trozos[0]?.[0] ?? '?';
  const segunda = trozos.length > 1 ? (trozos[trozos.length - 1]?.[0] ?? '') : '';
  return `${primera}${segunda}`.toUpperCase();
}

/** Las de un restaurante (0230): siempre dos, para que «Grao» y «Goya» no sean la misma letra. */
export function inicialesDelRestaurante(nombre: string): string {
  const suyas = inicialesDe(nombre);
  return suyas.length > 1 ? suyas : nombre.trim().slice(0, 2).toUpperCase() || suyas;
}

export function colorDe(nombre: string): string {
  let suma = 0;
  for (const letra of nombre) suma = (suma + letra.charCodeAt(0)) % 1024;
  return COLORES[suma % COLORES.length] ?? COLORES[0];
}

/**
 * El color de cada restaurante cuando salen varios juntos (0230): **todos distintos** mientras haya colores,
 * para que se reconozcan de un vistazo. Las iniciales van en blanco encima: todos llegan a 4,5:1.
 */
const COLORES_DE_RESTAURANTE = [
  '#b23a6e',
  '#0c7a7c',
  '#8a5a36',
  '#2c6e9b',
  '#6b4fbb',
  '#8e3b9e',
  '#187648',
  '#a8431f',
] as const;

/**
 * Qué color le toca a cada uno. Sale de su nombre y, si ya está cogido, el siguiente libre: añadir un
 * restaurante no cambia el color de los que ya estaban si se dan en el orden en que se abrieron.
 */
export function coloresDeLosRestaurantes(
  locales: readonly { readonly id: string; readonly nombre: string }[],
): ReadonlyMap<string, string> {
  const total = COLORES_DE_RESTAURANTE.length;
  const dados = new Map<string, string>();
  let cogidos = new Set<number>();
  for (const local of locales) {
    let suma = 0;
    for (const letra of local.nombre) suma = (suma * 31 + letra.charCodeAt(0)) % 9973;
    let cual = suma % total;
    if (cogidos.size === total) cogidos = new Set();
    while (cogidos.has(cual)) cual = (cual + 1) % total;
    cogidos.add(cual);
    dados.set(local.id, COLORES_DE_RESTAURANTE[cual] ?? COLORES_DE_RESTAURANTE[0]);
  }
  return dados;
}
