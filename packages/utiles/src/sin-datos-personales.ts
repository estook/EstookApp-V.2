/**
 * **Sin datos personales** (0082; desde la 0219, también en las apps): lo que se quita de un texto antes de
 * que salga hacia Sentry, el registro de errores.
 */
const QUITADO = '[quitado]';

/**
 * Lo que se quita de un texto antes de que salga hacia Sentry. Va de lo más concreto
 * a lo más general: un token antes que «una ristra de cifras».
 */
const LO_QUE_SE_QUITA: readonly RegExp[] = [
  // Lo que Postgres repite de una fila: «Key (correo)=(ana@bar.es)», «(x, y)=(1, 2)».
  /(\([^()]*\)=)\([^()]*\)/g,
  // Tokens: «Bearer abc…», un JWT, una clave de Stripe o de Resend.
  /\bBearer\s+[\w.~+/=-]+/gi,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
  /\b(?:sk|pk|rk|whsec|re)_[A-Za-z0-9_]{8,}/g,
  // Y la de Anthropic, que va con guiones: «sk-ant-…» (0097).
  /\bsk-ant-[\w-]{8,}/g,
  // Correos.
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  // IBAN: dos letras, dos cifras y el resto, con o sin espacios.
  /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/g,
  // DNI y NIE.
  /\b[XYZ]?\d{7,8}[A-HJ-NP-TV-Z]\b/gi,
  // Teléfonos y cualquier ristra larga de cifras (tarjetas, cuentas): nueve o más.
  /\+?\d(?:[\s.-]?\d){8,}/g,
  // Direcciones IP.
  /\b\d{1,3}(?:\.\d{1,3}){3}\b/g,
];

/** Un texto sin correos, teléfonos, documentos, cuentas, tokens ni valores de filas. */
export function sinDatosPersonales(texto: string): string {
  return LO_QUE_SE_QUITA.reduce(
    (limpio, patron) =>
      limpio.replace(patron, (...partes: string[]) =>
        // En el de Postgres se deja el nombre de la columna: dice qué ha chocado.
        patron === LO_QUE_SE_QUITA[0] ? `${partes[1] ?? ''}(${QUITADO})` : QUITADO,
      ),
    texto,
  );
}
