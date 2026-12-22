import { useQuery } from '@tanstack/react-query';
import { LADO_DE_LA_FOTO_PARA_FOGON } from '@estook/dominio';
import { paginasParaFogon } from '../carta/paginasDeLaCarta.ts';
import type { UnaFactura } from '../compras/contrato.ts';
import { comoImagen } from '../compras/papelDeFactura.ts';

/** El PDF, desde el almacén de ficheros. La API de pruebas lo da ya dentro del enlace. */
async function loQueHayEn(enlace: string): Promise<BlobPart> {
  if (enlace.startsWith('data:')) {
    return Uint8Array.from(atob(enlace.slice(enlace.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  }
  const respuesta = await fetch(enlace);
  if (!respuesta.ok) throw new Error('El papel no se ha podido bajar.');
  return respuesta.blob();
}

/** Las hojas de una factura guardada, para verlas aquí. Las de un PDF se pintan en el aparato. */
export function usarLasHojasGuardadas(
  papel: UnaFactura['papel'],
  hacenFalta: boolean,
): { readonly hojas: readonly string[] | null; readonly noSePueden: boolean } {
  const lectura = useQuery({
    // El enlace cambia en cada lectura y las hojas no: se guardan por su factura y su página.
    queryKey: ['hojas_de_la_factura', ...papel.map((p) => `${p.nombre}·${String(p.pagina)}`)],
    enabled: hacenFalta && papel.length > 0,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async () => {
      const hojas: string[] = [];
      for (const p of papel) {
        if (p.tipo !== 'application/pdf') {
          hojas.push(p.enlace);
          continue;
        }
        const fichero = new File([await loQueHayEn(p.enlace)], p.nombre, { type: p.tipo });
        const paginas = await paginasParaFogon([fichero], 12, LADO_DE_LA_FOTO_PARA_FOGON);
        hojas.push(...paginas.map(comoImagen));
      }
      return hojas;
    },
  });
  return { hojas: lectura.data ?? null, noSePueden: lectura.isError };
}
