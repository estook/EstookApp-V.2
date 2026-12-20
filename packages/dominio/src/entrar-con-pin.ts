/**
 * Entrar en Estook con el PIN (0200, Richi, 19-dic).
 *
 * La plantilla entra con su correo y el PIN del local, además de con contraseña o Google.
 * Un PIN son seis cifras tecleadas delante de los compañeros, así que:
 *
 *   · **en un aparato nuevo, primero, un código al correo**: sin abrir ese correo no se
 *     puede probar ni un PIN, ni bloquearle el suyo a nadie desde fuera
 *   · **seis fallos** y ese PIN deja de abrir Estook hasta que se saque uno nuevo. En el
 *     TPV y para fichar sigue valiendo: en servicio no se para a nadie
 *   · **quien lleva un local, no**: ve el dinero y los datos de todos, y entra con su
 *     contraseña o con Google
 */
export const ENTRAR_CON_PIN = {
  /** Fallos seguidos antes de que el PIN deje de abrir Estook. */
  intentos: 6,
  /** Lo que vale el código del correo. */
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

/** Los puestos que entran en Estook con su PIN. Los demás, con contraseña o con Google. */
export const PUESTOS_QUE_ENTRAN_CON_PIN: readonly string[] = [
  'camarero',
  'cocinero',
  'jefe_de_sala',
  'jefe_de_cocina',
];

/**
 * Si alguien con estos puestos entra con PIN. **Tienen que serlo todos**: quien es camarera
 * en un local y gerente en otro no puede entrar al segundo por la puerta floja.
 */
export function entraConPin(puestos: readonly string[]): boolean {
  return puestos.length > 0 && puestos.every((p) => PUESTOS_QUE_ENTRAN_CON_PIN.includes(p));
}
