import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  CODIGO_PARA_VINCULAR,
  NOMBRE_DE_LA_FUNCION,
  type FuncionDelAparato,
} from '@estook/dominio';
import { ErrorEnCristiano } from '@estook/ui';
import type { CodigoParaVincular, LosAparatos, QueSera } from '../datos/tipos.ts';
import { usarElCodigo } from '../ganchos/usarElCodigo.ts';
import { ElegirQueSera } from '../puerta/ElegirQueSera.tsx';
import { BotonDelReparto, HojaDelReparto } from '../reparto/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';

export function ElQrDelCodigo({
  camino,
}: {
  readonly camino: { readonly d: string; readonly lado: number };
}) {
  return (
    <svg
      role="img"
      aria-label="El QR para vincular el aparato nuevo"
      viewBox={`0 0 ${String(camino.lado)} ${String(camino.lado)}`}
      className="size-40 shrink-0 rounded-grande"
    >
      {/* Negro sobre blanco en cualquier tema, como el QR de la carta: es lo que lee una cámara. */}
      <rect width={camino.lado} height={camino.lado} fill="#fff" />
      <path d={camino.d} fill="#000" />
    </svg>
  );
}

/**
 * **Añadir un aparato** (Anexo 11.3; la maqueta del reparto, 0256), en una hoja encima de donde se pidió:
 * qué va a ser y de quién, y sale el código con su QR. La abren «Aparatos» y Ajustes › Reparto, que ya entra
 * en «Reparto». **El código se enseña una vez**: aquí no se guarda.
 */
export function AnadirUnAparato({
  datos,
  empiezaEn,
  alCerrar,
}: {
  readonly datos: LosAparatos;
  readonly empiezaEn?: 'caja' | 'reparto';
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [hecho, setHecho] = useState<{
    readonly codigo: CodigoParaVincular;
    readonly nombre: string;
    readonly funcion: FuncionDelAparato;
  } | null>(null);

  async function sacar(que: QueSera) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<CodigoParaVincular>('sacar_codigo_para_vincular', que);
    setOcupado(false);
    if (respuesta.ok)
      setHecho({ codigo: respuesta.datos, nombre: que.nombre, funcion: que.funcion });
    else setError(respuesta.error);
  }

  if (hecho !== null) {
    return (
      <ElCodigoNuevo
        codigo={hecho.codigo}
        nombre={hecho.nombre}
        funcion={hecho.funcion}
        alAcabar={() => {
          void cache.invalidateQueries({ queryKey: ['los_aparatos'] });
          alCerrar();
        }}
      />
    );
  }
  return (
    <ElegirQueSera
      cajones={datos.cajones}
      personas={datos.personas}
      reparten={datos.reparten ?? null}
      conMovilDeReparto={
        new Set(
          datos.aparatos
            .filter((a) => a.funcion === 'reparto' && a.dueno !== null)
            .map((a) => a.dueno?.id ?? ''),
        )
      }
      losQueHay={datos.aparatos.map((a) => a.nombre)}
      {...(empiezaEn === undefined ? {} : { empiezaEn })}
      textoDelBoton="Sacar el código"
      ocupado={ocupado}
      alElegir={(que) => void sacar(que)}
      envolver={(cuerpo, boton) => (
        <HojaDelReparto
          titulo="Añadir un aparato"
          debajo="¿Qué va a ser?"
          mediana
          alCerrar={alCerrar}
          pie={
            <>
              <BotonDelReparto tono="gris" alPulsar={alCerrar}>
                Cancelar
              </BotonDelReparto>
              {boton}
            </>
          }
        >
          <div className="flex flex-col gap-e5">
            {error !== null && <ErrorEnCristiano error={error} />}
            {cuerpo}
          </div>
        </HojaDelReparto>
      )}
    />
  );
}

function ElCodigoNuevo({
  codigo,
  nombre,
  funcion,
  alAcabar,
}: {
  readonly codigo: CodigoParaVincular;
  readonly nombre: string;
  readonly funcion: FuncionDelAparato;
  readonly alAcabar: () => void;
}) {
  const { camino, quedan } = usarElCodigo(codigo);
  return (
    <HojaDelReparto
      titulo={nombre}
      debajo={NOMBRE_DE_LA_FUNCION[funcion]}
      alCerrar={alAcabar}
      pie={
        <BotonDelReparto tono="naranja" alPulsar={alAcabar}>
          Hecho
        </BotonDelReparto>
      }
    >
      <div className="flex items-center gap-e5 max-sm:flex-col max-sm:items-start">
        {camino !== null && <ElQrDelCodigo camino={camino} />}
        <div className="flex min-w-0 flex-col gap-e1 font-semibold">
          <p>
            Apunta con la cámara del móvil, o entra en{' '}
            <b className="font-extrabold">estook.com/tpv</b> y escribe:
          </p>
          <span
            className="whitespace-nowrap letra-[38px] font-extrabold tracking-[0.1em] tabular-nums"
            aria-label={`Código ${codigo.codigo.split('').join(' ')}`}
          >
            {codigo.codigo.slice(0, 3)} {codigo.codigo.slice(3)}
          </span>
          <p className="text-texto-tenue">
            {quedan > 0
              ? 'Vale diez minutos, una vez.'
              : `Ha caducado: saca otro (dura ${String(CODIGO_PARA_VINCULAR.minutos)} minutos).`}
          </p>
        </div>
      </div>
    </HojaDelReparto>
  );
}
