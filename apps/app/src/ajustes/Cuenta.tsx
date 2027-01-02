import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CORREO_DE_AYUDA,
  HORARIO_DE_AYUDA,
  IDIOMAS,
  NOMBRE_DEL_IDIOMA,
  TELEFONO_DE_AYUDA,
  TELEFONO_DE_AYUDA_PARA_LLAMAR,
  fechaEnLetra,
  type FechaOperativa,
  type Idioma,
} from '@estook/dominio';
import { IconoFlechaDerecha } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Aviso, Avatar, Boton, Cargando, ErrorEnCristiano, Etiqueta } from '@estook/ui';
import { EnlaceComoBoton } from '../compras/Comun.tsx';
import { usarMiAcceso, type DatosDeMiAcceso } from '../ganchos/usarMiAcceso.ts';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import {
  ActivarDobleFactor,
  CambiarMiClave,
  QuitarDobleFactor,
} from '../pantallas/HojasDeMiAcceso.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarLaHojaAbierta } from '../ganchos/usarLaHojaAbierta.ts';
import { Filas, type DeLaSeccion } from './Filas.tsx';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { AlPie, Caja, Que } from './piezas.tsx';
import { Radios } from './Opciones.tsx';

/**
 * **Ajustes › Tu cuenta** (0272): cómo entras tú, y quién más está dentro con tu cuenta.
 *
 * ── Los secretos se enseñan una vez, y se dice que una vez ───────────────────
 *
 * El PIN nuevo y los códigos de respaldo salen una sola vez: lo guardado es su huella, y si se pudieran
 * volver a consultar no protegerían nada. Decirlo evita la llamada de «¿dónde vuelvo a ver mi PIN?».
 */
export function Cuenta({ ajustes, sabe }: DeLaSeccion) {
  const { yo } = usarSesion();
  const navegar = useNavigate();
  const { abierto, cerrar } = usarLaHojaAbierta('cuenta', ajustes);
  const acceso = usarMiAcceso();
  const local = yo?.local ?? null;
  const datos = acceso.data;

  // El PIN es de cada local: la fila lo dice, para que nadie busque en este el del otro.
  const suyos = ajustes.map((a) =>
    a.id === 'pin' && local !== null ? { ...a, nombre: `Tu PIN en ${local.nombre}` } : a,
  );
  const deEntrar = suyos.filter((a) => DE_ENTRAR.includes(a.id));
  const delResto = suyos.filter((a) => !DE_ENTRAR.includes(a.id));
  const hoja = suyos.find((a) => a.id === abierto?.id) ?? null;

  return (
    <>
      <Caja>
        <button
          type="button"
          className="aj-fila"
          onClick={() => {
            void navegar('/mi-ficha');
          }}
        >
          <span aria-hidden>
            <Avatar nombre={yo?.nombre ?? ''} foto={yo?.foto ?? null} tamano={46} />
          </span>
          <Que titulo={`${yo?.nombre ?? ''} ${yo?.apellidos ?? ''}`.trim()} debajo={yo?.correo} />
          <span className="aj-chip va">Mi ficha</span>
          <IconoFlechaDerecha size={18} className="aj-flecha" aria-hidden />
        </button>
      </Caja>
      <Filas ajustes={deEntrar} sabe={sabe} pone={loQuePone(datos, local?.id ?? null)} />
      <Filas
        ajustes={delResto}
        sabe={sabe}
        rojas={['salir']}
        pone={{
          idioma: NOMBRE_DEL_IDIOMA[yo?.idioma ?? 'es'],
          ayuda: conMayuscula(HORARIO_DE_AYUDA),
        }}
      />
      {hoja !== null && (
        <LaHojaDeLaCuenta ajuste={hoja} acceso={acceso} localId={local?.id} alCerrar={cerrar} />
      )}
    </>
  );
}

const DE_ENTRAR: readonly string[] = ['mi-acceso', 'pin', 'doble-factor', 'sesiones'];

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** El día de un instante que ya viene del servidor: se corta y se pinta (regla 10). */
function elDia(instante: string | null): string {
  return instante === null ? '' : fechaEnLetra(instante.slice(0, 10) as FechaOperativa);
}

function loQuePone(
  datos: DatosDeMiAcceso | undefined,
  localId: string | null,
): Readonly<Record<string, string | undefined>> {
  if (datos === undefined) return {};
  const { contrasena, pines, dobleFactor, sesiones } = datos;
  const pin = pines.find((p) => p.localId === localId);
  const otras = sesiones.length - 1;
  return {
    'mi-acceso': contrasena.laPusoOtraPersona
      ? 'Te la dio otra persona: ponte la tuya'
      : !contrasena.puesta
        ? 'Todavía no tienes ninguna'
        : contrasena.cambiadaEn === null
          ? undefined
          : `Cambiada el ${elDia(contrasena.cambiadaEn)}`,
    pin:
      pin === undefined
        ? 'El PIN es de cada local'
        : pin.creadoEn === null
          ? 'Todavía no tienes'
          : pin.bloqueadoHasta !== null
            ? 'Bloqueado un rato por fallar cinco veces'
            : datos.elPinAbreEstook === true
              ? 'Para el TPV, fichar y entrar'
              : 'Para el TPV y fichar',
    'doble-factor': dobleFactor.activo
      ? 'Activado'
      : dobleFactor.loExigeLaOrganizacion
        ? 'Sin activar, y tu negocio lo pide'
        : 'Sin activar',
    sesiones: otras <= 0 ? 'Solo en este' : `En este y en ${String(otras)} más`,
  };
}

function LaHojaDeLaCuenta({
  ajuste,
  acceso,
  localId,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly acceso: ReturnType<typeof usarMiAcceso>;
  readonly localId: string | undefined;
  readonly alCerrar: () => void;
}) {
  const { refrescar } = usarSesion();
  const datos = acceso.data;
  const volverAPreguntar = async () => {
    await acceso.refetch();
    await refrescar();
  };
  const hecho = () => {
    alCerrar();
    void volverAPreguntar();
  };

  switch (ajuste.id) {
    case 'idioma':
      return <ElIdioma ajuste={ajuste} alCerrar={alCerrar} />;
    case 'ayuda':
      return <LaAyuda ajuste={ajuste} alCerrar={alCerrar} />;
    case 'salir':
      return <Salir ajuste={ajuste} alCerrar={alCerrar} />;
    default:
      break;
  }

  if (datos === undefined) {
    return (
      <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
        {acceso.isError ? (
          <Aviso tono="mal" titulo="No se ha podido leer cómo entras">
            Vuelve a intentarlo en un momento.
          </Aviso>
        ) : (
          <Cargando que="tu acceso" lineas={3} />
        )}
      </HojaDelAjuste>
    );
  }

  switch (ajuste.id) {
    case 'mi-acceso':
      return (
        <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
          {datos.contrasena.laPusoOtraPersona && (
            <div className="mb-e4">
              <Aviso tono="atencion" titulo="La que tienes te la dio otra persona">
                Ponte una tuya: mientras no lo hagas, la sabe alguien más.
              </Aviso>
            </div>
          )}
          <CambiarMiClave
            yaTiene={datos.contrasena.puesta}
            // Sin contraseña todavía y con PIN: se pide el PIN (0083).
            conPin={!datos.contrasena.puesta && datos.pines.some((p) => p.creadoEn !== null)}
            alHecho={hecho}
          />
        </HojaDelAjuste>
      );
    case 'pin':
      return (
        <ElPin
          ajuste={ajuste}
          datos={datos}
          localId={localId}
          alCerrar={alCerrar}
          alCambiar={volverAPreguntar}
        />
      );
    case 'doble-factor':
      return <ElDobleFactor ajuste={ajuste} datos={datos} alCerrar={alCerrar} alHecho={hecho} />;
    default:
      return (
        <LasSesiones
          ajuste={ajuste}
          datos={datos}
          alCerrar={alCerrar}
          alCambiar={volverAPreguntar}
        />
      );
  }
}

// ── El PIN ───────────────────────────────────────────────────────────────────

function ElPin({
  ajuste,
  datos,
  localId,
  alCerrar,
  alCambiar,
}: {
  readonly ajuste: Ajuste;
  readonly datos: DatosDeMiAcceso;
  readonly localId: string | undefined;
  readonly alCerrar: () => void;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente, yo } = usarSesion();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [poniendo, setPoniendo] = useState(false);
  /** El PIN recién generado. Se enseña hasta que se cierra, y no vuelve. */
  const [nuevo, setNuevo] = useState<{ local: string; pin: string } | null>(null);
  // El de este local, lo primero; los de los demás donde trabaja, debajo.
  const aqui = datos.pines.find((p) => p.localId === localId);
  const otros = datos.pines.filter((p) => p !== aqui);

  async function ponerme(pin: DatosDeMiAcceso['pines'][number]) {
    setError(null);
    setPoniendo(true);
    const respuesta = await cliente.ejecutar<{ pin: string }>('regenerar_pin', {
      persona_id: yo?.personaId ?? '',
      local_id: pin.localId,
    });
    setPoniendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setNuevo({ local: pin.local, pin: respuesta.datos.pin });
    await alCambiar();
  }

  /** El mismo en todos sus locales de esta empresa (0284): quien lleva cinco no apunta cinco. */
  async function ponermeElMismo() {
    setError(null);
    setPoniendo(true);
    const respuesta = await cliente.ejecutar<{ pin: string }>('crear_mi_pin', {});
    setPoniendo(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setNuevo({ local: 'todos tus restaurantes', pin: respuesta.datos.pin });
    await alCambiar();
  }

  if (nuevo !== null) {
    return (
      <HojaDelAjuste ajuste={ajuste} pie="guardar" sinAhoraNo alCerrar={alCerrar}>
        <p className="text-secundario text-texto-suave">
          Tu PIN nuevo en {nuevo.local}. <strong>Se enseña una sola vez</strong>: lo que se guarda
          no permite volver a leerlo. Si se te olvida, se genera otro.
        </p>
        <p className="my-e4 text-center font-mono text-[2.5rem] tracking-[0.2em] text-texto">
          {nuevo.pin}
        </p>
        <AlPie>
          <Boton tono="principal" onClick={alCerrar}>
            Ya lo tengo apuntado
          </Boton>
        </AlPie>
      </HojaDelAjuste>
    );
  }

  const sinPin = aqui?.creadoEn === null;
  return (
    <HojaDelAjuste
      ajuste={ajuste}
      pie={aqui === undefined ? 'nada' : 'guardar'}
      alCerrar={alCerrar}
    >
      <div className="flex flex-col gap-e4">
        {error !== null && <ErrorEnCristiano error={error} />}
        {datos.pines.length === 0 ? (
          <p className="text-secundario text-texto-suave">
            No trabajas en ningún local todavía: el PIN es de cada local.
          </p>
        ) : (
          <>
            {aqui !== undefined && (
              <Aviso
                tono="info"
                titulo={sinPin ? 'Todavía no tienes PIN' : `Tu PIN es solo de ${aqui.local}`}
              >
                {sinPin
                  ? `Con él fichas y entras en Estook TPV. Es solo de ${aqui.local}.`
                  : 'En otro local tendrías otro. Al ponerte uno nuevo, el de antes deja de valer.'}
              </Aviso>
            )}
            <p className="text-secundario text-texto-suave">
              {datos.elPinAbreEstook === true &&
                (datos.codigoCadaVez === true
                  ? 'También abre Estook con tu correo. Por tu puesto, cada vez que entres con él te mandaremos antes un código al correo. '
                  : 'También abre Estook con tu correo. La primera vez en cada aparato te mandaremos antes un código al correo. ')}
              Se enseña una sola vez: apúntatelo.
            </p>
            {otros.length > 0 && (
              <ul className="aj-enlista" aria-label="Tu PIN en otros locales">
                <li className="largo">
                  <Que titulo="Todos mis restaurantes" debajo="Un solo PIN para todos" />
                  <Boton
                    tamano="s"
                    disabled={poniendo}
                    onClick={() => {
                      void ponermeElMismo();
                    }}
                  >
                    El mismo en todos
                  </Boton>
                </li>
                {otros.map((pin) => (
                  <li key={pin.localId}>
                    <Que
                      titulo={pin.local}
                      debajo={
                        pin.creadoEn === null
                          ? 'Todavía no tienes'
                          : `Desde el ${elDia(pin.creadoEn)}`
                      }
                    />
                    <Boton
                      tamano="s"
                      disabled={poniendo}
                      onClick={() => {
                        void ponerme(pin);
                      }}
                    >
                      {pin.creadoEn === null ? 'Ponerme un PIN' : 'Uno nuevo'}
                    </Boton>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {aqui !== undefined && (
          <AlPie>
            <Boton
              tono="principal"
              cargando={poniendo}
              textoCargando="Poniéndolo"
              onClick={() => {
                void ponerme(aqui);
              }}
            >
              {sinPin ? 'Ponerme un PIN' : 'Ponerme un PIN nuevo'}
            </Boton>
          </AlPie>
        )}
      </div>
    </HojaDelAjuste>
  );
}

// ── El doble factor ──────────────────────────────────────────────────────────

function ElDobleFactor({
  ajuste,
  datos,
  alCerrar,
  alHecho,
}: {
  readonly ajuste: Ajuste;
  readonly datos: DatosDeMiAcceso;
  readonly alCerrar: () => void;
  readonly alHecho: () => void;
}) {
  const [quitando, setQuitando] = useState(false);
  const { activo, loExigeLaOrganizacion, codigosDeRespaldoQueQuedan } = datos.dobleFactor;
  return (
    <HojaDelAjuste
      ajuste={ajuste}
      pie={activo && !quitando ? 'nada' : 'guardar'}
      alCerrar={alCerrar}
    >
      {!activo ? (
        <div className="flex flex-col gap-e4">
          {loExigeLaOrganizacion && (
            <Aviso tono="atencion" titulo="Tu negocio lo exige">
              Actívalo cuando puedas: es la forma de que nadie entre con tu cuenta aunque sepa tu
              contraseña.
            </Aviso>
          )}
          <ActivarDobleFactor
            empezadoSinTerminar={datos.dobleFactor.empezadoSinTerminar}
            alHecho={alHecho}
          />
        </div>
      ) : quitando ? (
        <QuitarDobleFactor alHecho={alHecho} />
      ) : (
        <div className="flex flex-col gap-e4">
          <Aviso tono="bien" titulo="Activado">
            Al entrar se te pide el código de tu aplicación. Te quedan {codigosDeRespaldoQueQuedan}{' '}
            códigos de respaldo.
          </Aviso>
          {loExigeLaOrganizacion ? (
            <p className="text-secundario text-texto-suave">
              Tu negocio lo exige, así que no se puede quitar.
            </p>
          ) : (
            <ul className="aj-enlista">
              <li>
                <Que titulo="Quitar el doble factor" debajo="Se pide tu contraseña" />
                <Boton
                  tamano="s"
                  onClick={() => {
                    setQuitando(true);
                  }}
                >
                  Quitarlo
                </Boton>
              </li>
            </ul>
          )}
        </div>
      )}
    </HojaDelAjuste>
  );
}

// ── Las sesiones ─────────────────────────────────────────────────────────────

/** Cuántas se enseñan: una sesión dura treinta días, y quien entra a diario acumula decenas iguales. */
const LAS_PRIMERAS = 5;

function LasSesiones({
  ajuste,
  datos,
  alCerrar,
  alCambiar,
}: {
  readonly ajuste: Ajuste;
  readonly datos: DatosDeMiAcceso;
  readonly alCerrar: () => void;
  readonly alCambiar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [todas, setTodas] = useState(false);
  const [cerrando, setCerrando] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const { sesiones } = datos;

  async function cerrarla(cual: string, entrada: Record<string, unknown>) {
    setError(null);
    setCerrando(cual);
    const respuesta = await cliente.ejecutar('cerrar_sesion', entrada);
    if (!respuesta.ok) setError(respuesta.error);
    else await alCambiar();
    setCerrando(null);
  }

  return (
    <HojaDelAjuste
      ajuste={ajuste}
      pie={sesiones.length > 1 ? 'guardar' : 'nada'}
      alCerrar={alCerrar}
    >
      <div className="flex flex-col gap-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        <ul className="aj-enlista" aria-label="Mis sesiones">
          {(todas ? sesiones : sesiones.slice(0, LAS_PRIMERAS)).map((sesion) => (
            <li key={sesion.id}>
              <Que
                titulo={sesion.local ?? 'Sin local elegido'}
                debajo={`Entró con ${sesion.entroCon === 'pin' ? 'PIN' : 'contraseña'} · última vez el ${elDia(sesion.ultimaActividadEn)}`}
              />
              {sesion.esLaDeAhora ? (
                <Etiqueta tono="bien">Esta</Etiqueta>
              ) : (
                <Boton
                  tamano="s"
                  disabled={cerrando !== null}
                  cargando={cerrando === sesion.id}
                  textoCargando="Cerrando"
                  onClick={() => {
                    void cerrarla(sesion.id, { sesion_id: sesion.id });
                  }}
                >
                  Cerrar
                </Boton>
              )}
            </li>
          ))}
        </ul>
        {!todas && sesiones.length > LAS_PRIMERAS && (
          <div>
            <Boton
              tono="texto"
              onClick={() => {
                setTodas(true);
              }}
            >
              Ver las {sesiones.length} sesiones
            </Boton>
          </div>
        )}
        {sesiones.length > 1 && (
          <p className="text-secundario text-texto-suave">
            Si has perdido el móvil, ciérralo aquí y queda fuera al momento. La de este aparato no
            se cierra.
          </p>
        )}
        <AlPie fuera={null}>
          <Boton
            tono="peligro"
            disabled={cerrando !== null}
            cargando={cerrando === 'las_demas'}
            textoCargando="Cerrando"
            onClick={() => {
              void cerrarla('las_demas', { todas_las_demas: true });
            }}
          >
            Cerrar las demás
          </Boton>
        </AlPie>
      </div>
    </HojaDelAjuste>
  );
}

// ── Idioma, ayuda y salir ────────────────────────────────────────────────────

/**
 * El idioma de la persona: se guarda en su cuenta, no en el aparato. **Estook está hoy en castellano**, y los
 * demás lo dicen (Richi, 1-ene: que se vea aunque no funcione todavía).
 */
function ElIdioma({ ajuste, alCerrar }: { ajuste: Ajuste; alCerrar: () => void }) {
  const { yo, cliente, refrescar } = usarSesion();
  const [guardando, setGuardando] = useState<Idioma | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  async function elegir(idioma: Idioma) {
    setError(null);
    setGuardando(idioma);
    const respuesta = await cliente.ejecutar('cambiar_mi_idioma', { idioma });
    if (!respuesta.ok) setError(respuesta.error);
    else await refrescar();
    setGuardando(null);
  }

  return (
    <HojaDelAjuste ajuste={ajuste} pie="listo" alCerrar={alCerrar}>
      <div className="flex flex-col gap-e3">
        {error !== null && <ErrorEnCristiano error={error} />}
        <Radios
          etiqueta="Idioma"
          opciones={IDIOMAS.map((idioma) => ({
            valor: idioma,
            nombre: NOMBRE_DEL_IDIOMA[idioma],
            explica: idioma === 'es' ? 'El de Estook hoy' : 'Próximamente',
          }))}
          valor={guardando ?? yo?.idioma ?? 'es'}
          disabled={guardando !== null}
          alElegir={(idioma) => {
            void elegir(idioma);
          }}
        />
        <p className="text-secundario text-texto-suave">
          Elige el tuyo y te lo guardamos. De momento, Estook está en castellano.
        </p>
      </div>
    </HojaDelAjuste>
  );
}

function LaAyuda({ ajuste, alCerrar }: { ajuste: Ajuste; alCerrar: () => void }) {
  return (
    <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
      <div className="flex flex-col gap-e3">
        <ul className="aj-enlista">
          <li>
            <Que titulo="Escríbenos" debajo={CORREO_DE_AYUDA} />
            <EnlaceComoBoton href={`mailto:${CORREO_DE_AYUDA}`}>Escribir</EnlaceComoBoton>
          </li>
          <li>
            <Que titulo="Llámanos" debajo={TELEFONO_DE_AYUDA} />
            <EnlaceComoBoton href={TELEFONO_DE_AYUDA_PARA_LLAMAR}>Llamar</EnlaceComoBoton>
          </li>
        </ul>
        <p className="text-secundario text-texto-suave">Te atendemos {HORARIO_DE_AYUDA}.</p>
      </div>
    </HojaDelAjuste>
  );
}

function Salir({ ajuste, alCerrar }: { ajuste: Ajuste; alCerrar: () => void }) {
  const { salir } = usarSesion();
  return (
    <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
      <p className="text-cuerpo">
        ¿Salir de Estook en este aparato? Para volver hará falta tu contraseña o tu PIN.
      </p>
      <AlPie>
        <Boton
          tono="principal"
          onClick={() => {
            // Al volver a entrar se sigue en Tu cuenta, sin esta hoja abierta otra vez.
            alCerrar();
            void salir();
          }}
        >
          Salir
        </Boton>
      </AlPie>
    </HojaDelAjuste>
  );
}
