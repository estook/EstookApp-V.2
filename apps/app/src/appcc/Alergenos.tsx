import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BotonDelAppcc, LosAlergenos, Nota } from '@estook/appcc';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoDescargar, IconoImprimir } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { ErrorEnCristiano } from '@estook/ui';
import { bajarElDocumento, type UnDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';

/** Los alérgenos en Gestión (0236, lámina 8): los de siempre, con el cartel y la hoja en PDF. */
export function Alergenos({ lleva }: { readonly lleva: boolean }) {
  const { cliente, permisos } = usarSesion();
  const navegar = useNavigate();
  const [bajando, setBajando] = useState<'cartel' | 'hoja' | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [bajado, setBajado] = useState<string | null>(null);

  async function bajar(forma: 'cartel' | 'hoja') {
    setBajando(forma);
    setError(null);
    setBajado(null);
    const respuesta = await cliente.consultar<UnDocumento>('appcc_alergenos_en_pdf', { forma });
    setBajando(null);
    if (respuesta.ok) setBajado(bajarElDocumento(respuesta.datos).name);
    else setError(respuesta.error);
  }

  return (
    <div className="flex flex-col gap-[14px]">
      {error !== null && <ErrorEnCristiano error={error} />}
      {bajado !== null && <Nota>Descargado: {bajado}</Nota>}
      <LosAlergenos
        {...(lleva
          ? {
              botones: (
                <>
                  <BotonDelAppcc
                    tono="blanco"
                    icono={<IconoImprimir size={20} />}
                    cargando={bajando === 'cartel'}
                    disabled={bajando !== null}
                    onClick={() => {
                      void bajar('cartel');
                    }}
                  >
                    Cartel
                  </BotonDelAppcc>
                  <BotonDelAppcc
                    tono="blanco"
                    icono={<IconoDescargar size={20} />}
                    cargando={bajando === 'hoja'}
                    disabled={bajando !== null}
                    onClick={() => {
                      void bajar('hoja');
                    }}
                  >
                    Hoja en PDF
                  </BotonDelAppcc>
                </>
              ),
            }
          : {})}
        {...(puedeEditar(permisos, 'app.carta')
          ? {
              alPonerlosEnLaFicha: (platoId: string) => {
                void navegar(`/carta/carta/por-secciones?plato=${platoId}`);
              },
            }
          : {})}
      />
    </div>
  );
}
