import { useState } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * Abrir un documento privado de una persona (su contrato, una nómina): la ventana se abre al tocar y
 * se le pone el enlace firmado cuando llega, que caduca a los cinco minutos (0127).
 */
export function usarAbrirUnDocumento() {
  const { cliente } = usarSesion();
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function abrir(documentoId: string) {
    setAbriendo(true);
    setError(null);
    // Si se abriera después de esperar, el navegador del móvil la bloquearía como una ventana
    // que salta sola.
    const ventana = window.open('', '_blank');
    const respuesta = await cliente.consultar<{ enlace: string }>('abrir_un_documento_de_persona', {
      documento_id: documentoId,
    });
    setAbriendo(false);
    if (!respuesta.ok) {
      ventana?.close();
      setError(respuesta.error);
      return;
    }
    if (ventana === null) window.location.assign(respuesta.datos.enlace);
    else ventana.location.href = respuesta.datos.enlace;
  }

  return { abrir, abriendo, error };
}
