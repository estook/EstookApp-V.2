import type { ErrorDeLaApi, Respuesta } from '@estook/cliente-api';

/**
 * **Guardar al momento sin perder nada** (lección 345).
 *
 * En una pantalla que guarda cada cambio entero y al tocarlo, si se cambian dos cosas seguidas la
 * respuesta de la primera llega cuando ya está hecha la segunda. Si se pinta esa respuesta, la
 * segunda se borra de la pantalla, y el guardado siguiente manda ya el dato viejo.
 *
 * Aquí los cambios se suman a **lo último que se quiere**, se mandan de uno en uno, y solo la
 * respuesta del último se pinta. Los de en medio no se mandan: el último ya los lleva dentro.
 */
export interface GuardadoEnOrden<T> {
  /** Lo que ha leído la pantalla. `false`: hay algo sin guardar y no se pinta encima. */
  leido: (datos: T) => boolean;
  /** Suma el cambio, lo pinta y lo guarda. */
  cambiar: (parte: Partial<T>, avisos: AvisosDelGuardado<T>) => Promise<void>;
}

export interface AvisosDelGuardado<T> {
  readonly mandar: (todo: T) => Promise<Respuesta<T>>;
  readonly pintar: (todo: T) => void;
  readonly alGuardar: () => void;
  readonly alFallar: (error: ErrorDeLaApi) => void;
}

export function guardarEnOrden<T extends object>(): GuardadoEnOrden<T> {
  let enLaBase: T | null = null;
  let loUltimo: T | null = null;
  let vuelta = 0;
  let acabada = 0;
  let cola: Promise<void> = Promise.resolve();

  return {
    leido(datos) {
      if (vuelta !== acabada) return false;
      enLaBase = datos;
      loUltimo = datos;
      return true;
    },
    cambiar(parte, { mandar, pintar, alGuardar, alFallar }) {
      if (loUltimo === null) return Promise.resolve();
      const todo: T = { ...loUltimo, ...parte };
      loUltimo = todo;
      vuelta += 1;
      const mia = vuelta;
      pintar(todo);
      const guardarlo = async () => {
        // Hay otro cambio detrás, y lleva este dentro.
        if (mia !== vuelta) return;
        const hecho = await mandar(todo);
        if (hecho.ok) enLaBase = hecho.datos;
        if (mia !== vuelta) return;
        acabada = mia;
        loUltimo = enLaBase;
        if (enLaBase !== null) pintar(enLaBase);
        if (hecho.ok) alGuardar();
        else alFallar(hecho.error);
      };
      cola = cola.then(guardarlo, guardarlo);
      return cola;
    },
  };
}
