import { useId, useState, type FormEvent } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Boton, Campo, ErrorEnCristiano } from '@estook/ui';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarSesion, type QuienSoy } from '../sesion/Sesion.tsx';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { AlPie, FilaConInterruptor } from './piezas.tsx';
import { PropietariosYManagers } from './PropietariosYManagers.tsx';
import { cuantosLaLlevan, type QuienLlevaLaEmpresa } from './quienLaLleva.ts';

type LaOrganizacion = NonNullable<QuienSoy['organizacion']>;

/**
 * **Ajustes › Empresa y seguridad** (M4 y la 0142): lo que vale para todos los locales. Quién la lleva (0284), el nombre, exigir el
 * doble factor a todos y el correo con el que se vuelve a entrar el día que se pierda el acceso.
 *
 * Solo sale a quien lleva la empresa entera (0137), y **no es lo que protege**: lo protege la política de la
 * base sobre `estook.organizacion`. La versión es el control optimista: si otra persona lo cambia a la vez,
 * el servidor para y lo dice en vez de pisarlo.
 */
export function Organizacion({ ajustes, sabe, soloMirar }: DeLaSeccion) {
  const { yo } = usarSesion();
  const { abierto, cerrar } = usarLaHojaAbierta('organizacion', ajustes);
  const organizacion = yo?.organizacion ?? null;
  const quien = usarLectura<QuienLlevaLaEmpresa>(
    'quien_lleva_la_empresa',
    {},
    ajustes.some((a) => a.id === 'propietarios-y-managers'),
  );
  if (organizacion === null) return null;
  const elDobleFactor = ajustes.find((a) => a.id === 'acceso-de-la-organizacion');
  const deFila = ajustes.filter((a) => a !== elDobleFactor);
  return (
    <>
      <Filas
        ajustes={deFila}
        sabe={sabe}
        pone={{
          'propietarios-y-managers':
            quien.data === undefined ? undefined : cuantosLaLlevan(quien.data),
          'nombre-del-negocio': organizacion.nombre,
          'correo-de-recuperacion': organizacion.correoDeRecuperacion ?? undefined,
        }}
      >
        {elDobleFactor !== undefined && (
          <DobleFactorParaTodos ajuste={elDobleFactor} organizacion={organizacion} />
        )}
      </Filas>
      {abierto?.id === 'propietarios-y-managers' && (
        <PropietariosYManagers
          ajuste={abierto}
          la={quien.data}
          falla={quien.isError}
          soloMirar={soloMirar}
          alCerrar={cerrar}
        />
      )}
      {abierto?.id === 'nombre-del-negocio' && (
        <UnCampo
          ajuste={abierto}
          organizacion={organizacion}
          etiqueta="Cómo se llama tu negocio"
          ayuda="El que ven tus locales y tu equipo. Cada local tiene además su nombre, en Datos y marca; la razón social está en Facturación."
          guardado={organizacion.nombre}
          comando="cambiar_nombre_del_negocio"
          campo="nombre"
          obligatorio
          alCerrar={cerrar}
        />
      )}
      {abierto?.id === 'correo-de-recuperacion' && (
        <UnCampo
          ajuste={abierto}
          organizacion={organizacion}
          etiqueta="Correo de recuperación"
          ayuda="Para volver a entrar si el negocio se queda sin nadie que pueda administrarlo. Se puede quitar si hay una segunda persona con ese acceso."
          tipo="correo"
          guardado={organizacion.correoDeRecuperacion ?? ''}
          comando="poner_correo_de_recuperacion"
          campo="correo"
          alCerrar={cerrar}
        />
      )}
    </>
  );
}

function UnCampo({
  ajuste,
  organizacion,
  etiqueta,
  ayuda,
  tipo,
  guardado,
  comando,
  campo,
  obligatorio = false,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly organizacion: LaOrganizacion;
  readonly etiqueta: string;
  readonly ayuda: string;
  readonly tipo?: 'correo';
  readonly guardado: string;
  readonly comando: 'cambiar_nombre_del_negocio' | 'poner_correo_de_recuperacion';
  readonly campo: 'nombre' | 'correo';
  /** Vacío no vale. Sin esto, vacío es quitarlo. */
  readonly obligatorio?: boolean;
  readonly alCerrar: () => void;
}) {
  const { cliente, refrescar } = usarSesion();
  const suFormulario = useId();
  const [texto, setTexto] = useState(guardado);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const limpio = texto.trim();

  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (limpio === guardado) {
      alCerrar();
      return;
    }
    setGuardando(true);
    setError(null);
    const respuesta = await cliente.ejecutar(comando, {
      organizacion_id: organizacion.id,
      [campo]: limpio === '' ? null : limpio,
      version: organizacion.version,
    });
    if (!respuesta.ok) {
      setError(respuesta.error);
      setGuardando(false);
      return;
    }
    await refrescar();
    alCerrar();
  }

  return (
    <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
      <form
        id={suFormulario}
        className="flex flex-col gap-e3"
        onSubmit={(evento) => {
          void guardar(evento);
        }}
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <Campo
          etiqueta={etiqueta}
          ayuda={ayuda}
          {...(tipo === undefined ? {} : { tipo })}
          value={texto}
          onChange={(evento) => {
            setTexto(evento.currentTarget.value);
          }}
        />
        <AlPie>
          <Boton
            type="submit"
            form={suFormulario}
            tono="principal"
            cargando={guardando}
            textoCargando="Guardando"
            disabled={obligatorio && limpio === ''}
          >
            Guardar
          </Boton>
        </AlPie>
      </form>
    </HojaDelAjuste>
  );
}

/**
 * Exigirlo a todos. A quien todavía no lo tenga **se le deja entrar**, porque desde fuera no podría
 * activarlo, y la aplicación se lo pide nada más entrar.
 */
function DobleFactorParaTodos({
  ajuste,
  organizacion,
}: {
  readonly ajuste: Ajuste;
  readonly organizacion: LaOrganizacion;
}) {
  const { cliente, refrescar } = usarSesion();
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** A cuánta gente le cae encima, o a cuánta se le deja de pedir. Se dice antes de que llamen. */
  const [aCuantos, setACuantos] = useState<{ exige: boolean; cuantos: number } | null>(null);

  async function exigir(exige: boolean) {
    setCambiando(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ aQuienLeFalta: number; aQuienSeLeQuita: number }>(
      'exigir_doble_factor',
      { organizacion_id: organizacion.id, exigir: exige, version: organizacion.version },
    );
    if (!respuesta.ok) setError(respuesta.error);
    else {
      setACuantos({
        exige,
        cuantos: exige ? respuesta.datos.aQuienLeFalta : respuesta.datos.aQuienSeLeQuita,
      });
      await refrescar();
    }
    setCambiando(false);
  }

  return (
    <FilaConInterruptor
      ajuste={ajuste}
      pone="Nadie entra sin el código de su aplicación. A quien no lo tenga se le pide nada más entrar"
      puesto={organizacion.exigeDobleFactor}
      disabled={cambiando}
      alCambiar={(puesto) => {
        void exigir(puesto);
      }}
    >
      {(error !== null || (aCuantos !== null && aCuantos.cuantos > 0)) && (
        <div className="px-e4 pb-e4">
          {error !== null ? (
            <ErrorEnCristiano error={error} />
          ) : (
            aCuantos !== null &&
            (aCuantos.exige ? (
              <Aviso
                tono="atencion"
                titulo={`Le falta a ${String(aCuantos.cuantos)} ${aCuantos.cuantos === 1 ? 'persona' : 'personas'}`}
              >
                Mañana te van a preguntar. Merece la pena avisarlas antes.
              </Aviso>
            ) : (
              <Aviso
                tono="bien"
                titulo={`Se le deja de pedir a ${String(aCuantos.cuantos)} ${aCuantos.cuantos === 1 ? 'persona' : 'personas'}`}
              >
                Lo activaron porque era obligatorio. Quien lo puso por su cuenta lo sigue teniendo.
              </Aviso>
            ))
          )}
        </div>
      )}
    </FilaConInterruptor>
  );
}
