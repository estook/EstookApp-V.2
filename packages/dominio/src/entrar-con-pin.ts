/**
 * Entrar en Estook con el PIN (0200, Richi, 19-dic; y desde la 0228, para todos).
 *
 * Quien tiene PIN y correo entra en Estook con los dos, además de con contraseña o Google.
 * Un PIN son seis cifras tecleadas delante de los compañeros, así que:
 *
 *   · **antes que el PIN, un código al correo**: sin abrir ese correo no se puede probar ni
 *     un PIN, ni bloquearle el suyo a nadie desde fuera
 *   · **la plantilla lo escribe la primera vez en cada aparato; quien lleva un local, cada
 *     vez que inicia sesión** (0228): ve el dinero y los datos de todos
 *   · **diez fallos** y ese PIN deja de abrir Estook hasta que se saque uno nuevo. En el
 *     TPV y para fichar sigue valiendo: en servicio no se para a nadie
 */
export const ENTRAR_CON_PIN = {
  /** Fallos seguidos antes de que el PIN deje de abrir Estook (Richi, 26-dic; antes, seis). */
  intentos: 10,
  /** Lo que vale el código del correo. Y, a quien se le pide cada vez, lo que tiene para poner su PIN. */
  minutosDelCodigo: 10,
  /** Veces que se puede fallar un código antes de pedir otro. */
  intentosDelCodigo: 5,
  /** Los de una dirección en una hora: en un local entran todos por la misma wifi. */
  codigosPorHoraDesdeUnaDireccion: 30,
  /** Los que le llegan a una persona en una hora: más, no se manda ninguno. */
  codigosPorHoraAUnaPersona: 5,
  /** Sin entrar en ese tiempo, el aparato vuelve a pedir el código. */
  diasDelAparato: 90,
} as const;

/** Los puestos a los que un aparato ya confirmado no les vuelve a pedir el código. */
const CON_EL_CODIGO_UNA_VEZ: readonly string[] = [
  'camarero',
  'cocinero',
  'jefe_de_sala',
  'jefe_de_cocina',
];

/**
 * Si a alguien con estos puestos se le pide el código **cada vez** que entra con su PIN. Basta
 * con uno: a quien es jefe de sala en un local y gerente en otro, siempre. Se le pasan **todos**
 * sus puestos de hoy, en todas partes; con solo el de un local, la respuesta engaña.
 */
export function pideElCodigoCadaVez(puestos: readonly string[]): boolean {
  return puestos.length === 0 || puestos.some((p) => !CON_EL_CODIGO_UNA_VEZ.includes(p));
}
