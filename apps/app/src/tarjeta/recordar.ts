/**
 * El número del DNI del titular, **solo en la memoria de esta pestaña** y solo mientras dura la
 * visita. Estook no lo guarda (0161, 5): si un papel suyo no llega al enviar el alta, al volver
 * a subirlo no hay que escribirlo otra vez. Al recargar, se olvida.
 */
let documento: string | null = null;

export function recordarElDocumento(numero: string): void {
  documento = numero;
}

export function elDocumentoRecordado(): string | null {
  return documento;
}
