import type { ReactNode } from 'react';
import { Boton, ErrorEnCristiano, Hoja } from '@estook/ui';
import { usarElPermisoDelCentro } from '../ganchos/usarElPermisoDelCentro.ts';
import { Icono, IconoEnSuColor, type Dibujo, type Tono } from '../iconos.tsx';
import { quienLoPermitio } from '../logica/quienLlegaALaCaja.ts';
import type { UnAparato } from '../datos/tipos.ts';

/**
 * **La caja de centro, con permiso** (0211; maqueta aprobada el 23-dic). La caja de centro guarda los PIN
 * del equipo, cifrados, para entrar sin internet, y los demás aparatos se conectan a ella. Una caja nueva
 * **lo pide aquí**, en Ajustes del TPV › Aparatos, y un encargado lo permite una sola vez. En la sala y en
 * la cocina no sale nada: en servicio no se para a nadie.
 */

/** «Caja terraza · Pide ser la caja de centro», arriba de la lista, con «Revisar». */
export function PideSerElCentro({
  aparato,
  alRevisar,
}: {
  readonly aparato: UnAparato;
  readonly alRevisar: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-e4 gap-y-e3 rounded-mayor border border-atencion/45 bg-atencion-suave p-e4">
      <span
        aria-hidden
        className="grid size-[46px] shrink-0 place-items-center rounded-grande bg-atencion/20 text-atencion"
      >
        <Icono dibujo="candado" lado={25} />
      </span>
      <span className="flex min-w-[10em] flex-1 flex-col">
        <span className="text-seccion font-bold [overflow-wrap:break-word]">{aparato.nombre}</span>
        <span className="text-secundario text-texto-suave">Pide ser la caja de centro</span>
      </span>
      <span className="w-full @min-[27em]:w-auto">
        <Boton tono="secundario" tamano="l" ancho onClick={alRevisar}>
          <b>Revisar</b>
        </Boton>
      </span>
    </li>
  );
}

function LoQueHace({
  dibujo,
  tono,
  children,
}: {
  readonly dibujo: Dibujo;
  readonly tono: Tono;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-e4">
      <IconoEnSuColor dibujo={dibujo} tono={tono} />
      <span className="min-w-0 flex-1 text-cuerpo font-semibold [overflow-wrap:break-word]">
        {children}
      </span>
    </li>
  );
}

/** «¿Caja terraza, caja de centro?»: qué guarda, quién va a ella y cuál deja de serlo. */
export function PermitirElCentro({
  aparato,
  laDeAhora,
  alCerrar,
}: {
  readonly aparato: UnAparato;
  /** La que lo es hoy, que deja de serlo: solo hay una. */
  readonly laDeAhora: UnAparato | null;
  readonly alCerrar: () => void;
}) {
  const { ocupado, error, hacer } = usarElPermisoDelCentro(aparato);
  return (
    <Hoja abierta enMedio titulo={`¿${aparato.nombre}, caja de centro?`} alCerrar={alCerrar}>
      <div className="flex flex-col gap-e4 pt-e1">
        <ul className="flex flex-col gap-e4">
          <LoQueHace dibujo="candado" tono="naranja">
            Guarda los PIN del equipo, cifrados, para entrar sin internet.
          </LoQueHace>
          <LoQueHace dibujo="movil" tono="azul">
            Los comanderos y la cocina se conectan a ella.
          </LoQueHace>
          {laDeAhora !== null && (
            <LoQueHace dibujo="cambio" tono="verde">
              {laDeAhora.nombre} deja de serlo: solo hay una.
            </LoQueHace>
          )}
        </ul>
        {error !== null && <ErrorEnCristiano error={error} />}
        <div className="grid grid-cols-1 gap-e3 min-[421px]:grid-cols-2">
          <Boton tono="secundario" tamano="l" ancho onClick={alCerrar}>
            <b>Ahora no</b>
          </Boton>
          <Boton
            tono="principal"
            tamano="l"
            ancho
            cargando={ocupado}
            onClick={() => {
              void hacer('permitir_la_caja_de_centro').then((hecho) => {
                if (hecho) alCerrar();
              });
            }}
          >
            <b>Permitir</b>
          </Boton>
        </div>
        <details className="text-secundario text-texto-suave">
          <summary className="flex min-h-toque cursor-pointer items-center font-bold text-info">
            Si no lo permites
          </summary>
          {aparato.nombre} cobra igual. Sin internet, en ella solo entra quien ya entró ese día.
        </details>
      </div>
    </Hoja>
  );
}

/** En su ficha: «Caja de centro · Permitida por Rosa el 23 de diciembre», con «Quitar». */
export function ElPermisoDelCentro({ aparato }: { readonly aparato: UnAparato }) {
  const { ocupado, error, hacer } = usarElPermisoDelCentro(aparato);
  const permiso = aparato.permisoDelCentro ?? null;
  if (permiso === null) return error === null ? null : <ErrorEnCristiano error={error} />;
  return (
    <section className="flex flex-col gap-e3">
      <div className="flex flex-wrap items-center gap-x-e4 gap-y-e3 rounded-mayor bg-superficie p-e4">
        <IconoEnSuColor dibujo="candado" tono="verde" />
        <span className="flex min-w-[10em] flex-1 flex-col">
          <span className="text-seccion font-bold">Caja de centro</span>
          <span className="text-secundario text-texto-suave">{quienLoPermitio(permiso)}</span>
        </span>
        <span className="w-full @min-[27em]:w-auto">
          <Boton
            tono="secundario"
            tamano="l"
            ancho
            cargando={ocupado}
            textoCargando="Quitando"
            onClick={() => void hacer('quitar_la_caja_de_centro')}
          >
            <b>Quitar</b>
          </Boton>
        </span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
    </section>
  );
}
