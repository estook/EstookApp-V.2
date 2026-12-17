import { useEffect, useState } from 'react';
import { esPequenaParaUber, type LaCartaEnUber } from '../carta/laCartaEnUber.ts';

/**
 * Los platos que van a Uber con la foto pequeña: se miden aquí, en el navegador, con la misma foto que
 * se sube (la base no guarda su tamaño). Una foto que no carga no avisa: no se sabe.
 */
export function usarLasFotosPequenas(carta: LaCartaEnUber): ReadonlySet<string> {
  const [pequenas, setPequenas] = useState<ReadonlySet<string>>(new Set());
  const fotos = carta.secciones
    .flatMap((s) => s.platos)
    .filter((p) => p.va && typeof p.foto === 'string')
    .map((p) => [p.id, sinFirma(p.foto ?? '')] as const);
  const clave = fotos.map(([id, foto]) => `${id}=${foto}`).join('|');
  useEffect(() => {
    let vigente = true;
    const enlaces = new Map(
      carta.secciones.flatMap((s) => s.platos).map((p) => [p.id, p.foto ?? null]),
    );
    void Promise.all(
      fotos.map(
        ([id]) =>
          new Promise<string | null>((resolver) => {
            const enlace = enlaces.get(id) ?? null;
            if (enlace === null) {
              resolver(null);
              return;
            }
            const imagen = new Image();
            imagen.onload = () => {
              resolver(esPequenaParaUber(imagen.naturalWidth, imagen.naturalHeight) ? id : null);
            };
            imagen.onerror = () => {
              resolver(null);
            };
            imagen.src = enlace;
          }),
      ),
    ).then((ids) => {
      if (vigente) setPequenas(new Set(ids.filter((id): id is string => id !== null)));
    });
    return () => {
      vigente = false;
    };
    // Solo cuando cambia qué foto lleva cada plato: la firma del enlace cambia en cada lectura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);
  return pequenas;
}

function sinFirma(enlace: string): string {
  return enlace.split('?')[0] ?? enlace;
}
