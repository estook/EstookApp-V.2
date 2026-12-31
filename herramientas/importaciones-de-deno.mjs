/**
 * Quita comentarios sin romper las cadenas.
 *
 * Hace falta de verdad: este codigo esta lleno de comentarios que citan
 * importaciones («el catalogo de `@estook/permisos` manda»), y un buscador tonto
 * las contaria como si fueran codigo.
 */
export function sinComentarios(texto) {
  let fuera = '';
  let i = 0;
  while (i < texto.length) {
    const dos = texto.slice(i, i + 2);
    if (dos === '//') {
      while (i < texto.length && texto[i] !== '\n') i += 1;
      continue;
    }
    if (dos === '/*') {
      i += 2;
      while (i < texto.length && texto.slice(i, i + 2) !== '*/') i += 1;
      i += 2;
      continue;
    }
    const c = texto[i];
    if (c === '"' || c === "'" || c === '`') {
      fuera += c;
      i += 1;
      while (i < texto.length && texto[i] !== c) {
        if (texto[i] === '\\') {
          fuera += texto.slice(i, i + 2);
          i += 2;
          continue;
        }
        fuera += texto[i];
        i += 1;
      }
      fuera += c;
      i += 1;
      continue;
    }
    fuera += c;
    i += 1;
  }
  return fuera;
}

/**
 * Lo que importa un fichero: `from`, `import 'x'` e `import('x')`.
 *
 * Lo que se importa **nunca lleva espacios**: sin mirarlo, la frase `'Who you are buying from',` de la
 * tienda online parecia una importacion, hasta la comilla siguiente (0265).
 *
 * Es Node pelado a proposito: el despliegue de la API lo usa sin instalar ninguna libreria.
 */
export function importacionesDe(texto) {
  const limpio = sinComentarios(texto);
  const encontradas = new Set();
  for (const m of limpio.matchAll(/\bfrom\s*['"]([^'"\s]+)['"]/g)) encontradas.add(m[1]);
  for (const m of limpio.matchAll(/\bimport\s*\(\s*['"]([^'"\s]+)['"]/g)) encontradas.add(m[1]);
  for (const m of limpio.matchAll(/^\s*import\s+['"]([^'"\s]+)['"]/gm)) encontradas.add(m[1]);
  return [...encontradas];
}
