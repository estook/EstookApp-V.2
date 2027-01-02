/**
 * Lo que el servidor **ya ha decidido**: preguntarlo otra vez contesta lo mismo, y mientras tanto la pantalla
 * se quedaba en «Cargando» para acabar diciendo «vuelve a intentarlo» a quien no le toca.
 */
const NO_SE_REPITE: readonly string[] = [
  'sin_sesion',
  'sin_permiso',
  'local_ajeno',
  'no_existe',
  'faltan_datos',
];

/** El código del servidor, venga como venga el fallo: el mensaje de un `Error` o un fallo de la API entero. */
export function elCodigoDelFallo(fallo: unknown): string | null {
  if (typeof fallo !== 'object' || fallo === null) return null;
  const { error, message } = fallo as { error?: { codigo?: unknown }; message?: unknown };
  if (typeof error?.codigo === 'string') return error.codigo;
  return typeof message === 'string' ? message : null;
}

/** Si merece la pena volver a preguntar: la cobertura, sí; un «no te toca», no. */
export function sePuedeRepetir(fallo: unknown): boolean {
  const codigo = elCodigoDelFallo(fallo);
  return codigo === null || !NO_SE_REPITE.includes(codigo);
}
