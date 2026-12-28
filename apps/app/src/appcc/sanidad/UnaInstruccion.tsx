import {
  BotonDelAppcc,
  CaraDe,
  FilaDelControl,
  Momento,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
  usarLaPuerta,
  type TipoDeControl,
} from '@estook/appcc';
import {
  LAS_INSTRUCCIONES,
  type DibujoDeLaInstruccion,
  type InstruccionDelAppcc,
} from '@estook/dominio';
import { IconoEquipo, IconoHecho } from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import type { QuienHaLeido } from './contrato.ts';

const DIBUJO: Readonly<Record<DibujoDeLaInstruccion, TipoDeControl>> = {
  reloj: 'reloj',
  gotas: 'jabon',
  no: 'no',
  enfermo: 'enfermo',
  frio: 'frio',
  tabla: 'tabla',
  limpio: 'limpio',
  alergeno: 'alergeno',
  hablar: 'hablar',
};

/** Cuántas caras caben en una línea del móvil. */
const CARAS = 5;

/** Una instrucción para el equipo (0236, lámina 10): se lee en segundos y se marca como leída. */
export function UnaInstruccion({
  instruccion,
  alCerrar,
}: {
  readonly instruccion: InstruccionDelAppcc;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const { yo } = usarLaPuerta();
  const lectura = usarLectura<QuienHaLeido>('appcc_las_instrucciones');
  const { nombre, segundos, pasos } = LAS_INSTRUCCIONES[instruccion];
  const personas = lectura.data?.leido.find((l) => l.instruccion === instruccion)?.personas ?? [];
  const yaLeida = personas.some((p) => p.personaId === yo?.personaId);

  return (
    <PantallaDeUnTiron
      nombre={nombre}
      paso={[1, 1]}
      titulo={nombre}
      guia={`Se lee en ${String(segundos)} segundos.`}
      alCerrar={alCerrar}
      pie={
        yaLeida ? (
          <BotonDelAppcc alto tono="blanco" onClick={alCerrar}>
            Volver
          </BotonDelAppcc>
        ) : (
          <BotonDelAppcc
            alto
            tono="verde"
            icono={<IconoHecho size={26} />}
            cargando={haciendo}
            onClick={() => {
              void hacer(
                'he_leido_la_instruccion',
                { instruccion },
                `APPCC · Leído: ${nombre}`,
              ).then((hecho) => {
                if (hecho !== null) alCerrar();
              });
            }}
          >
            Leído
          </BotonDelAppcc>
        )
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <TarjetaDeFilas>
        {pasos.map((p) => (
          <FilaDelControl
            key={p.titulo}
            tipo={DIBUJO[p.dibujo]}
            titulo={p.titulo}
            debajo={p.texto}
          />
        ))}
      </TarjetaDeFilas>
      {personas.length > 0 && (
        <>
          <Momento icono={<IconoEquipo size={18} />} titulo="La han leído" />
          <div className="flex items-center gap-[8px]">
            {personas.slice(0, CARAS).map((p) => (
              <CaraDe
                key={p.personaId}
                nombre={p.quien ?? '·'}
                personaId={p.personaId}
                tamano={38}
              />
            ))}
            {personas.length > CARAS && (
              <span className="text-secundario text-texto-suave">
                y {String(personas.length - CARAS)} más
              </span>
            )}
          </div>
        </>
      )}
    </PantallaDeUnTiron>
  );
}
