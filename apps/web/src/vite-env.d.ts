/// <reference types="vite/client" />

/** Los autores y las licencias de lo que se usa, leídos al construir (`herramientas/licencias.ts`). */
declare module 'virtual:licencias' {
  /** Un `LasLicencias`: aquí no se puede importar su tipo, y lo dice quien lo usa. */
  const licencias: unknown;
  export default licencias;
}
