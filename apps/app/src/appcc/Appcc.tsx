import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Cargando } from '@estook/ui';
import { IconoAnadir, IconoInspeccion } from '@estook/iconos';
import { usarElHuecoDeLosBotones } from '../ganchos/laCabecera.ts';
import { usarElAppccDeHoy } from '../ganchos/usarElAppcc.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { PantallaDeUnTiron, type ParaConfigurar } from '@estook/appcc';
import { Alergenos } from './Alergenos.tsx';
import { Configurar } from './Configurar.tsx';
import { Historial } from './Historial.tsx';
import { EnGrande } from './EnGrande.tsx';
import { CargandoHoy, Hoy } from './Hoy.tsx';
import { LaPuerta } from './LaPuerta.tsx';
import { Papeles } from './sanidad/Papeles.tsx';
import { ParaSanidad } from './sanidad/ParaSanidad.tsx';

/** El APPCC (0236): Hoy, los alérgenos, los papeles, el historial, configurarlo y lo que se le enseña a Sanidad. */
export function Appcc({ vista }: { readonly vista: string }) {
  return (
    <LaPuerta>
      <ElAppcc vista={vista} />
    </LaPuerta>
  );
}

function ElAppcc({ vista }: { readonly vista: string }) {
  const hoy = usarElAppccDeHoy();
  const navegar = useNavigate();
  const [apuntando, setApuntando] = useState(false);
  const [configurando, setConfigurando] = useState(false);
  const [paraSanidad, setParaSanidad] = useState(false);
  const datos = hoy.datos;
  const conPlan = datos?.plan != null;

  if (datos === undefined) {
    return hoy.isError ? (
      <EnGrande
        tipo="nube"
        titulo="No se ha podido cargar"
        frase="Lo que hayas apuntado hoy está guardado."
        boton={{
          nombre: 'Volver a intentarlo',
          alPulsar: () => {
            void hoy.refetch();
          },
        }}
      />
    ) : (
      <CargandoHoy />
    );
  }

  return (
    <>
      {conPlan && datos.puede.apunta && (
        <LosBotones
          alEnsenar={
            datos.puede.lleva
              ? () => {
                  setParaSanidad(true);
                }
              : null
          }
          alApuntar={() => {
            setApuntando(true);
            // Lo que se apunta sale en Hoy: desde las otras vistas, se va allí.
            if (vista !== 'hoy') void navegar('/servicio/appcc/hoy');
          }}
        />
      )}
      {!datos.listo ? (
        <EnGrande
          tipo="sanidad"
          titulo="El APPCC llega enseguida"
          frase="Se está preparando en este local. Prueba dentro de un rato."
        />
      ) : !conPlan ? (
        datos.puede.configura ? (
          <EnGrande
            tipo="sanidad"
            titulo="Prepara el control de tu cocina"
            frase="Estook ya ha propuesto las neveras y la limpieza. Falta revisarlo."
            boton={{
              nombre: 'Revisar y empezar',
              alPulsar: () => {
                setConfigurando(true);
              },
            }}
            debajo="Unos 5 minutos"
          />
        ) : (
          <EnGrande
            tipo="sanidad"
            titulo="El APPCC no está configurado"
            frase="Lo prepara quien dirige el local. Cuando esté, aquí sale lo de cada día."
          />
        )
      ) : vista === 'alergenos' ? (
        <Alergenos lleva={datos.puede.lleva && datos.puede.apunta} />
      ) : vista === 'papeles' ? (
        <Papeles />
      ) : vista === 'historial' ? (
        <Historial datos={datos} />
      ) : (
        <Hoy
          datos={datos}
          apuntando={apuntando}
          alCerrarApuntar={() => {
            setApuntando(false);
          }}
          alConfigurar={() => {
            setConfigurando(true);
          }}
        />
      )}
      {paraSanidad && (
        <ParaSanidad
          hoy={datos.dia}
          alCerrar={() => {
            setParaSanidad(false);
          }}
        />
      )}
      {configurando && (
        <AlConfigurar
          alCerrar={() => {
            setConfigurando(false);
          }}
        />
      )}
    </>
  );
}

/** Arriba, siempre a la vista: lo que se le enseña a Sanidad, para quien lo lleva, y «Apuntar». */
function LosBotones({
  alEnsenar,
  alApuntar,
}: {
  readonly alEnsenar: (() => void) | null;
  readonly alApuntar: () => void;
}) {
  const hueco = usarElHuecoDeLosBotones('en-linea');
  if (hueco === null) return null;
  return createPortal(
    <span className="flex items-center gap-[10px]">
      {alEnsenar !== null && (
        <button
          type="button"
          onClick={alEnsenar}
          aria-label="Para Sanidad"
          className="inline-flex size-[46px] items-center justify-center gap-[8px] rounded-redondo border border-borde-fuerte/60 bg-superficie font-bold lg:h-[46px] lg:w-auto lg:px-[20px]"
        >
          <IconoInspeccion size={21} />
          <span className="max-lg:hidden">Para Sanidad</span>
        </button>
      )}
      <button
        type="button"
        onClick={alApuntar}
        aria-label="Apuntar"
        className="inline-flex size-[46px] items-center justify-center gap-[8px] rounded-redondo bg-[linear-gradient(180deg,#ff922b,#ff7a00)] font-bold text-[#111c1f] shadow-[0_6px_16px_rgb(255_122_0/0.25)] lg:h-[46px] lg:w-auto lg:px-[20px]"
      >
        <IconoAnadir size={22} />
        <span className="max-lg:hidden">Apuntar</span>
      </button>
    </span>,
    hueco,
  );
}

function AlConfigurar({ alCerrar }: { readonly alCerrar: () => void }) {
  const lectura = usarLectura<ParaConfigurar>('appcc_para_configurar');
  if (lectura.data !== undefined) return <Configurar datos={lectura.data} alCerrar={alCerrar} />;
  return (
    <PantallaDeUnTiron nombre="Configurar el APPCC" paso={[1, 5]} alCerrar={alCerrar} pie={null}>
      {lectura.isError ? (
        <EnGrande
          tipo="nube"
          titulo="No se ha podido cargar"
          frase="Prueba otra vez dentro de un momento."
          boton={{
            nombre: 'Volver a intentarlo',
            alPulsar: () => {
              void lectura.refetch();
            },
          }}
        />
      ) : (
        <Cargando que="la propuesta" />
      )}
    </PantallaDeUnTiron>
  );
}
