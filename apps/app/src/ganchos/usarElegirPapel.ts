import { useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { prepararLosFicheros, type FicheroDeLaFactura } from '../compras/papelDeFactura.ts';

export interface ElegirPapel {
  readonly preparando: boolean;
  readonly noSeAbre: string | null;
  readonly elegir: (como: 'ficheros' | 'camara') => void;
  readonly documentos: RefObject<HTMLInputElement>;
  readonly foto: RefObject<HTMLInputElement>;
  readonly alElegir: (camara: boolean) => (e: ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Elegir el papel de una factura, de ficheros o con la cámara, y prepararlo (0199, 25). Lo usan los
 * tres sitios donde se adjunta: al subirla, al escribir sus datos y en su ficha.
 */
export function usarElegirPapel(
  ficheros: readonly FicheroDeLaFactura[],
  alCambiar: (ficheros: readonly FicheroDeLaFactura[]) => void,
): ElegirPapel {
  const documentos = useRef<HTMLInputElement>(null);
  const foto = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const [noSeAbre, setNoSeAbre] = useState<string | null>(null);

  async function anadir(elegidos: readonly File[], camara: boolean) {
    if (elegidos.length === 0) return;
    setNoSeAbre(null);
    setPreparando(true);
    try {
      const nuevos = await prepararLosFicheros(elegidos, camara, ficheros.length);
      alCambiar([...ficheros, ...nuevos]);
    } catch (fallo) {
      setNoSeAbre(fallo instanceof Error ? fallo.message : 'No se ha podido abrir ese fichero.');
    } finally {
      setPreparando(false);
    }
  }

  return {
    preparando,
    noSeAbre,
    documentos,
    foto,
    elegir: (como) => {
      (como === 'camara' ? foto : documentos).current?.click();
    },
    alElegir: (camara) => (e) => {
      const elegidos = Array.from(e.currentTarget.files ?? []);
      // Se vacía: elegir el mismo fichero otra vez tiene que volver a añadirlo.
      e.currentTarget.value = '';
      void anadir(elegidos, camara);
    },
  };
}
