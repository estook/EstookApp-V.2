import { usarMiMovil } from '../ganchos/usarMiMovil.ts';
import { usarComoEstaEsteMovil } from '../ganchos/usarComoEstaEsteMovil.ts';
import { usarMisAvisosElegidos } from '../ganchos/usarMisAvisosElegidos.ts';
import { CuandoSuenaElMovil, EsteMovil } from '../pantallas/EsteMovil.tsx';
import { TusAvisos } from '../pantallas/TusAvisos.tsx';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';

/** **Ajustes › Avisos** (0272): este aparato, cuándo suena y qué avisos te llegan. Solo lo de quien mira. */
export function Avisos({ ajustes, sabe }: DeLaSeccion) {
  const miMovil = usarMiMovil();
  const elegidos = usarMisAvisosElegidos();
  const { como, mirar } = usarComoEstaEsteMovil(miMovil.data);
  // Sin avisos al móvil en Estook, no hay nada que pueda sonar. Se quita cuando se sabe, que casi nunca pasa:
  // ponerla al saberlo empujaba la fila de debajo justo cuando se iba a tocar.
  const conMovil = elegidos.data?.hayMovil !== false;
  const suyos = ajustes.filter((a) => a.id !== 'cuando-suena' || conMovil);
  const { abierto, cerrar } = usarLaHojaAbierta('avisos', suyos);

  const cuandoSuena = miMovil.data?.cuandoSuena;
  const encendidos = elegidos.data?.avisos.filter((a) => a.enLaApp).length;
  return (
    <>
      <Filas
        ajustes={suyos}
        sabe={sabe}
        pone={{
          'este-movil':
            como === null
              ? undefined
              : como === 'activo'
                ? 'Recibe tus avisos'
                : como === 'bloqueado'
                  ? 'Los avisos están bloqueados'
                  : como === 'sin_activar' || como === 'instala_primero'
                    ? 'Todavía no los recibe'
                    : 'Aquí no llegan avisos',
          'cuando-suena':
            cuandoSuena === undefined
              ? undefined
              : cuandoSuena.modo === 'en_mi_turno'
                ? 'Solo en tu turno'
                : // En una línea también en un iPhone SE: en dos, al llegar empujaba la fila de debajo.
                  `De ${cuandoSuena.hasta} a ${cuandoSuena.desde}`,
          'mis-avisos':
            encendidos === undefined
              ? undefined
              : encendidos === 1
                ? 'Uno encendido'
                : `${String(encendidos)} encendidos`,
        }}
      />
      {abierto !== null && (
        <HojaDelAjuste
          ajuste={abierto}
          // La tabla lleva cuatro columnas: con la hoja estrecha, los nombres se parten.
          amplia={abierto.id === 'mis-avisos'}
          pie={abierto.id === 'este-movil' ? 'nada' : 'listo'}
          alCerrar={cerrar}
        >
          {abierto.id === 'este-movil' ? (
            <EsteMovil datos={miMovil.data} como={como} mirar={mirar} />
          ) : abierto.id === 'cuando-suena' ? (
            <CuandoSuenaElMovil datos={miMovil.data} />
          ) : (
            <TusAvisos />
          )}
        </HojaDelAjuste>
      )}
    </>
  );
}
