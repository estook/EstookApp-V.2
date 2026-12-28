import { useState } from 'react';
import { ErrorEnCristiano } from '@estook/ui';
import { IconoAtencion, IconoHecho } from '@estook/iconos';
import { QueHaPasado } from './AlgoVaMal.tsx';
import { oMenos, tipoDelEquipo } from './comoSeDice.ts';
import type { AppccDeHoy, ElProblemaDeAhora } from './contrato.ts';
import { losGrados } from './losGrados.ts';
import {
  BotonDelAppcc,
  FilaDelControl,
  FlechaDeSeguir,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  VisorYTeclado,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from './puerta.tsx';

/** Una temperatura suelta: se elige la nevera y se pone el número. */
export function MedirUno({
  datos,
  alCerrar,
}: {
  readonly datos: AppccDeHoy;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [cual, setCual] = useState<string | null>(
    datos.equipos.length === 1 ? (datos.equipos[0]?.id ?? null) : null,
  );
  const [escrito, setEscrito] = useState('');
  const [problema, setProblema] = useState<ElProblemaDeAhora | null>(null);
  const equipo = datos.equipos.find((e) => e.id === cual);
  if (problema !== null) return <QueHaPasado problema={problema} alAcabar={alCerrar} />;
  if (equipo === undefined) {
    return (
      <PantallaDeUnTiron
        nombre="Una temperatura"
        paso={[1, 2]}
        titulo="¿Cuál se ha medido?"
        alCerrar={alCerrar}
        pie={null}
      >
        <TarjetaDeFilas>
          {datos.equipos.map((e) => (
            <FilaDelControl
              key={e.id}
              tipo={tipoDelEquipo(e)}
              titulo={e.nombre}
              debajo={oMenos(e.limite)}
              aLaDerecha={<FlechaDeSeguir />}
              alPulsar={() => {
                setCual(e.id);
              }}
            />
          ))}
        </TarjetaDeFilas>
      </PantallaDeUnTiron>
    );
  }
  const grados = losGrados(escrito);
  const alta = grados !== null && grados > equipo.limite;
  return (
    <PantallaDeUnTiron
      nombre="Una temperatura"
      paso={datos.equipos.length === 1 ? [1, 1] : [2, 2]}
      titulo={equipo.nombre}
      guia="Mira el visor y pon lo que marca."
      alCerrar={alCerrar}
      alVolver={
        datos.equipos.length === 1
          ? undefined
          : () => {
              setCual(null);
              setEscrito('');
            }
      }
      pie={
        <BotonDelAppcc
          alto
          tono={alta ? 'naranja' : 'verde'}
          icono={alta ? <IconoAtencion size={26} /> : <IconoHecho size={26} />}
          cargando={haciendo}
          disabled={grados === null}
          onClick={() => {
            void (async () => {
              const id = crypto.randomUUID();
              const hecho = await hacer(
                'apuntar_en_el_appcc',
                {
                  cosas: [
                    {
                      que: 'temperatura',
                      equipo_id: equipo.id,
                      grados,
                      ...(alta ? { problema_id: id } : {}),
                    },
                  ],
                },
                `APPCC · ${equipo.nombre}`,
              );
              if (hecho === null) return;
              if (!alta) {
                alCerrar();
                return;
              }
              setProblema({
                id,
                deQue: 'equipo',
                nombre: equipo.nombre,
                hora: null,
                grados,
                limite: equipo.limite,
                equipoId: equipo.id,
              });
            })();
          }}
        >
          {alta ? '¿Qué ha pasado?' : 'Guardar'}
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <VisorYTeclado
        titulo={equipo.nombre}
        limite={equipo.limite}
        escrito={escrito}
        bajoCero={equipo.limite < 0}
        alEscribir={setEscrito}
      />
    </PantallaDeUnTiron>
  );
}
