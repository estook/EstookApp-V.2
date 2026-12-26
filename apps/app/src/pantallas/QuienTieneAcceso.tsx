import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { puedeEditar } from '@estook/permisos';
// El mismo generador que usa `bd:cuenta-de-verdad`: una lista de palabras
// copiada es una lista que se desincroniza (regla 6).
import { claveDeUnSoloUso, entraConPin } from '@estook/dominio';
import {
  Aviso,
  Avatar,
  Boton,
  Botones,
  Cargando,
  EstadoVacio,
  ErrorEnCristiano,
  Hoja,
  Tarjeta,
  TodaviaNo,
  clases,
} from '@estook/ui';
import { IconoFlechaAbajo } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { Invitar } from './Invitar.tsx';
import { usarQueHacer } from '../ganchos/usarQueHacer.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FichaDePersona } from '../equipo/FichaDePersona.tsx';
import { usarPersonaAbierta } from '../ganchos/usarPersonaAbierta.ts';
import { ultimaVez } from '../equipo/contrato.ts';

/**
 * Equipo · Personas (M4, rehecha en M6½).
 *
 * ── Lo que cambia ───────────────────────────────────────────────────────────
 *
 *   · **«Dentro» ya no existe.** Decía «dentro» a quien entró una vez hace tres
 *     meses, y se leía como «está trabajando». Ahora dice **en línea** si tiene la
 *     aplicación abierta, y si no, **cuándo se le vio por última vez**. Quien fue
 *     invitado y no ha entrado sigue marcado: «nunca ha entrado».
 *   · **Los botones de acceso van en un desplegable.** «PIN nuevo», «Contraseña
 *     nueva» y «Retirar» ocupaban tres botones por fila, que en un móvil son tres
 *     líneas por persona. Son cosas que se hacen una vez al año: un botón,
 *     «Acceso», y dentro las tres.
 *   · **Retirar pregunta antes.** Deja a alguien sin poder entrar al momento, así
 *     que no puede estar a un toque sin confirmar.
 *   · **Pulsar a una persona abre su ficha**: sus horas, su horario, sus fichajes
 *     y —a quien pueda verlo— lo que cobra.
 *
 * ── Los tres estados, que siguen siendo los de siempre ──────────────────────
 *
 *   dentro         tiene acceso y ha entrado alguna vez
 *   sin_estrenar   se le invitó y no ha entrado. **Su PIN sigue valiendo**
 *   fuera          se le retiró el acceso. Sigue en el histórico, y se reactiva
 *
 * Lo que cambia es **cómo se dice**, no qué son.
 */
interface Acceso {
  readonly personaId: string;
  readonly membresiaId: string;
  readonly nombre: string;
  readonly apellidos: string | null;
  /** Nulo si no tiene (0057); sin él si quien mira no puede verlo. */
  readonly correo?: string | null;
  readonly rol: string;
  readonly rolNombre: string;
  readonly alcance: string;
  readonly estado: 'dentro' | 'sin_estrenar' | 'fuera';
  readonly desde: string;
  readonly hasta: string | null;
  readonly tienePin: boolean;
  readonly ultimoAccesoEn: string | null;
  readonly enLinea: boolean;
  /** Si está por debajo de quien mira: a un igual no se le toca el acceso (M7, repaso). */
  readonly puedoGestionar: boolean;
  /** Su foto, firmada, si tiene (la experiencia, 0083). */
  readonly foto?: string | null;
}

/** Cómo está alguien, en palabras y con su color. Nunca solo color (B8). */
function comoEsta(acceso: Acceso): { texto: string; tono: 'bien' | 'atencion' | 'neutro' } {
  if (acceso.estado === 'fuera') return { texto: 'Acceso retirado', tono: 'neutro' };
  if (acceso.estado === 'sin_estrenar') return { texto: 'Nunca ha entrado', tono: 'atencion' };
  if (acceso.enLinea) return { texto: 'En línea', tono: 'bien' };
  return { texto: ultimaVez(acceso.ultimoAccesoEn), tono: 'neutro' };
}

/**
 * Qué estados enseña cada vista.
 *
 * «Con acceso» lleva los dos primeros y no solo el primero: **quien fue invitado y
 * no ha entrado tiene acceso** —su PIN vale—, y dejarlo fuera hacía que alguien
 * desapareciera de la lista justo después de invitarlo.
 */
const ESTADOS_DE_LA_VISTA: Readonly<Record<string, readonly Acceso['estado'][]>> = {
  'con-acceso': ['dentro', 'sin_estrenar'],
  'sin-entrar-todavia': ['sin_estrenar'],
  retirados: ['fuera'],
};

/** Cómo entra en Estook quien, con su puesto, no entra con el PIN. */
function PonerseLaContrasena() {
  return (
    <>
      En Estook entra con Google o con contraseña: se la pone al entrar, en «He olvidado mi
      contraseña», y le llega un correo.
    </>
  );
}

const deSuPuesto = (acceso: Acceso) => ({
  sinCorreo: acceso.correo === null,
  abreEstook: acceso.correo !== null && entraConPin([acceso.rol]),
});

export function QuienTieneAcceso({ vista }: { readonly vista: string }) {
  const { cliente, yo, permisos } = usarSesion();
  const localId = yo?.local?.id ?? '';
  const persona = usarPersonaAbierta();

  const consulta = useQuery({
    queryKey: ['quien_tiene_acceso', localId],
    enabled: localId !== '',
    queryFn: async (): Promise<Acceso[]> => {
      const respuesta = await cliente.consultar<Acceso[]>('quien_tiene_acceso', {
        local_id: localId,
      });
      if (!respuesta.ok) throw new Error(respuesta.error.codigo);
      return respuesta.datos;
    },
  });

  const [invitando, setInvitando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  /** De quién se está tocando el acceso: la hoja del desplegable. */
  const [gestionando, setGestionando] = useState<Acceso | null>(null);
  const [claveReciente, setClaveReciente] = useState<{ nombre: string; clave: string } | null>(
    null,
  );
  const [recienInvitada, setRecienInvitada] = useState<{
    personaId?: string;
    nombre: string;
    pin: string | null;
    yaExistia: boolean;
    /** Sin correo (0057): su PIN es para la pantalla de fichar, no para entrar. */
    sinCorreo?: boolean;
    /** Con su puesto, el PIN abre también Estook (0200). */
    abreEstook?: boolean;
  } | null>(null);

  // «Esconder un boton no protege nada» (principio 7): esto no es la protección,
  // que la ponen las políticas de M1. Es para no enseñar un botón que va a decir
  // que no.
  const puedeInvitar = puedeEditar(permisos, 'accion.invitar_personas');
  // Rellenar la ficha del trabajador (0153): quien lleva los datos del equipo.
  const puedeRellenarFichas = puedeEditar(permisos, 'dato.datos_del_equipo');

  usarQueHacer('invitar', () => {
    if (puedeInvitar) setInvitando(true);
  });

  async function retirar(acceso: Acceso) {
    setError(null);
    const respuesta = await cliente.ejecutar('retirar_acceso', {
      persona_id: acceso.personaId,
      membresia_id: acceso.membresiaId,
    });
    setGestionando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await consulta.refetch();
  }

  /** Un móvil perdido con Estook abierto: se cierra sin echar a nadie del equipo (0226). */
  async function cerrarEnSusAparatos(acceso: Acceso): Promise<boolean> {
    setError(null);
    const respuesta = await cliente.ejecutar('cerrar_en_sus_aparatos', {
      persona_id: acceso.personaId,
      organizacion_id: yo?.organizacion?.id ?? '',
    });
    if (!respuesta.ok) {
      setGestionando(null);
      setError(respuesta.error);
      return false;
    }
    await consulta.refetch();
    return true;
  }

  async function pinNuevo(acceso: Acceso) {
    setError(null);
    const respuesta = await cliente.ejecutar<{ pin: string }>('regenerar_pin', {
      persona_id: acceso.personaId,
      local_id: localId,
    });
    setGestionando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setRecienInvitada({
      nombre: acceso.nombre,
      pin: respuesta.datos.pin,
      yaExistia: false,
      ...deSuPuesto(acceso),
    });
    await consulta.refetch();
  }

  /**
   * Darle una contraseña nueva a alguien.
   *
   * Sin proveedor de correo, **esta es la forma de volver a entrar**: no hay «he
   * olvidado mi contraseña» que mande un enlace. Se genera aquí, se enseña una vez
   * y nace con «hay que cambiarla», así que muere en cuanto la persona entra.
   */
  async function claveNueva(acceso: Acceso) {
    setError(null);
    const clave = claveDeUnSoloUso();
    const respuesta = await cliente.ejecutar('poner_clave_a', {
      persona_id: acceso.personaId,
      organizacion_id: yo?.organizacion?.id ?? '',
      nueva: clave,
    });
    setGestionando(null);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setClaveReciente({ nombre: acceso.nombre, clave });
    await consulta.refetch();
  }

  async function reactivar(acceso: Acceso) {
    setError(null);
    const respuesta = await cliente.ejecutar<{ pin: string | null }>('reactivar_persona', {
      persona_id: acceso.personaId,
      organizacion_id: yo?.organizacion?.id ?? '',
      rol: acceso.rol,
      ...(acceso.alcance === 'local' ? { local_id: localId } : {}),
    });
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setRecienInvitada({
      nombre: acceso.nombre,
      pin: respuesta.datos.pin,
      yaExistia: true,
      ...deSuPuesto(acceso),
    });
    await consulta.refetch();
  }

  if (localId === '') {
    return (
      <TodaviaNo
        que="Los accesos"
        queHabra="Quién puede entrar en este local, con qué rol y desde cuándo."
        modulo="M4. Antes hay que estar dentro de un local"
      />
    );
  }

  if (consulta.isLoading)
    return <Cargando que="quién tiene acceso" forma="lista-cara" lineas={5} />;

  const accesos = consulta.data ?? [];

  /**
   * El botón de la derecha de cada persona: «Acceso», «Reactivar» o quién lo lleva.
   * Fuera de la fila que se pulsa, para que abrirlo no abra también su ficha.
   */
  const accionDe = (a: Acceso) =>
    !puedeInvitar ? null : !a.puedoGestionar && a.personaId !== yo?.personaId ? (
      // «Que los gerentes, o gente del mismo nivel, no se puedan echar entre ellos.»
      // No se enseña un botón que va a decir que no.
      <span className="hidden text-etiqueta text-texto-tenue sm:inline">
        Lo lleva quien está por encima
      </span>
    ) : a.estado === 'fuera' ? (
      <BotonPequeno
        alPulsar={() => {
          void reactivar(a);
        }}
      >
        Reactivar
      </BotonPequeno>
    ) : (
      // Un botón, y dentro las tres cosas: el PIN, la contraseña y retirar.
      <BotonPequeno
        alPulsar={() => {
          setGestionando(a);
        }}
        conFlecha
      >
        Acceso
      </BotonPequeno>
    );

  const sinEstrenar = accesos.filter((a) => a.estado === 'sin_estrenar').length;
  const deLaVista = ESTADOS_DE_LA_VISTA[vista];
  const alaVista =
    deLaVista === undefined ? accesos : accesos.filter((a) => deLaVista.includes(a.estado));

  return (
    <div className="flex flex-col gap-e4">
      {error && <ErrorEnCristiano error={error} />}

      {sinEstrenar > 0 && vista !== 'sin-entrar-todavia' && (
        <Aviso
          tono="atencion"
          titulo={`${sinEstrenar} ${sinEstrenar === 1 ? 'persona no ha entrado' : 'personas no han entrado'} nunca`}
        >
          Su PIN sigue valiendo. Si lo han perdido, dales uno nuevo desde «Acceso».
        </Aviso>
      )}

      <Tarjeta
        titulo={comoSeCuentaElEquipo(alaVista.length, vista)}
        accion={
          puedeInvitar ? (
            <Boton
              tono="principal"
              onClick={() => {
                setInvitando(true);
              }}
            >
              Invitar
            </Boton>
          ) : undefined
        }
        pegado
      >
        {/*
          ── La lista, como en el «después» de Richi (la experiencia, 0083) ──────

          Antes era una tabla de cuatro columnas en el ordenador y, en el móvil, una
          tarjeta por persona con «Rol», «Última vez» y «Acceso» en tres líneas: cuatro
          personas ya no cabían en la pantalla. Ahora cada persona es **una línea**: su
          cara, su nombre y, debajo, cómo está y su puesto («En línea / Dirección»); a
          la derecha, su botón. Se pulsa la línea y se abre su ficha.
        */}
        <ListaDePersonas
          titulo="Quién tiene acceso"
          personas={alaVista}
          alAbrir={(a) => {
            persona.abrir(a.personaId);
          }}
          accionDe={accionDe}
          cuandoNoHay={
            vista === 'sin-entrar-todavia' ? (
              <EstadoVacio
                compacto
                dibujo="todo-en-orden"
                acento="var(--color-app-equipo)"
                titulo="Han entrado todos"
                frase="Nadie se ha quedado con un PIN sin estrenar."
                sinAccionPorque="Quien se invite aparecerá aquí hasta que entre la primera vez."
              />
            ) : vista === 'retirados' ? (
              <EstadoVacio
                compacto
                dibujo="archivo"
                acento="var(--color-app-equipo)"
                titulo="No has retirado el acceso a nadie"
                frase="Aquí aparece quien se fue, con su historial entero, para poder devolvérselo."
                sinAccionPorque="Se retira desde «Acceso», en cada persona."
              />
            ) : (
              <TodaviaNo
                que="El equipo"
                queHabra="Las personas que pueden entrar en este local, con su rol y su estado."
                modulo="M4. Invita a la primera con el botón de arriba"
              />
            )
          }
        />
      </Tarjeta>

      {/* ── El desplegable de «Acceso», como hoja ─────────────────────────── */}
      {gestionando !== null && (
        <GestionarAcceso
          acceso={gestionando}
          esYo={gestionando.personaId === yo?.personaId}
          alCerrar={() => {
            setGestionando(null);
          }}
          alPin={() => {
            void pinNuevo(gestionando);
          }}
          alClave={() => {
            void claveNueva(gestionando);
          }}
          alCerrarlo={() => cerrarEnSusAparatos(gestionando)}
          alRetirar={() => {
            void retirar(gestionando);
          }}
        />
      )}

      {invitando && (
        <Invitar
          alCerrar={() => {
            setInvitando(false);
          }}
          alHecho={(quien) => {
            setInvitando(false);
            setRecienInvitada(quien);
            void consulta.refetch();
          }}
        />
      )}

      {recienInvitada && (
        <Hoja
          abierta
          titulo={`El PIN de ${recienInvitada.nombre}`}
          alCerrar={() => {
            setRecienInvitada(null);
          }}
        >
          {recienInvitada.yaExistia && (
            <div className="mb-e3">
              <Aviso tono="info" titulo="Ya estaba en Estook">
                Se le ha devuelto el acceso con su historial de siempre.
              </Aviso>
            </div>
          )}

          {recienInvitada.pin === null ? (
            <p className="text-secundario text-texto-suave">
              Este rol es de toda la organización, así que no tiene PIN de un local todavía: se lo
              pone en Mi acceso. <PonerseLaContrasena />
            </p>
          ) : (
            <>
              <p className="text-secundario text-texto-suave">
                Dáselo en mano: <strong>solo se enseña esta vez.</strong>{' '}
                {recienInvitada.abreEstook === true
                  ? 'Con él ficha, usa Estook TPV y, con su correo, entra en Estook desde su móvil.'
                  : 'Con él ficha y usa Estook TPV.'}
              </p>
              <p className="my-e4 text-center font-mono text-[2.5rem] tracking-[0.2em] text-texto">
                {recienInvitada.pin}
              </p>
              {recienInvitada.sinCorreo === true && (
                <p className="mb-e4 text-secundario text-texto-suave">
                  Como no tiene correo, <strong>no entra en la app</strong>: entra en los aparatos
                  del local, tecleando este PIN. Si un día da su correo, se le pone en su ficha y ya
                  puede entrar desde su móvil.
                </p>
              )}
              {recienInvitada.sinCorreo !== true && recienInvitada.abreEstook !== true && (
                <p className="mb-e4 text-secundario text-texto-suave">
                  <PonerseLaContrasena />
                </p>
              )}
            </>
          )}

          {/*
            La Ampliación 3 (0153): al dar de alta a alguien, Estook pregunta al momento
            por su ficha del trabajador. Se rellena con su contrato (Fogón lo lee) o a mano.
          */}
          {recienInvitada.personaId !== undefined && puedeRellenarFichas && (
            <div className="mb-e3 flex flex-col gap-e2 rounded-medio bg-fondo p-e3">
              <p className="text-cuerpo">
                <strong>¿Rellenamos su ficha?</strong> Sube su contrato y Fogón la rellena en un
                momento, o escríbela a mano. De ella salen sus vacaciones.
              </p>
              <Boton
                tono="secundario"
                ancho
                onClick={() => {
                  const quien = recienInvitada.personaId;
                  setRecienInvitada(null);
                  if (quien !== undefined) persona.abrirParaRellenar(quien);
                }}
              >
                Rellenar su ficha
              </Boton>
            </div>
          )}

          <Boton
            tono="principal"
            ancho
            onClick={() => {
              setRecienInvitada(null);
            }}
          >
            Hecho
          </Boton>
        </Hoja>
      )}

      {claveReciente && (
        <Hoja
          abierta
          titulo={`La contraseña de ${claveReciente.nombre}`}
          alCerrar={() => {
            setClaveReciente(null);
          }}
        >
          <p className="text-secundario text-texto-suave">
            Dísela en mano o por teléfono. <strong>Solo se enseña esta vez.</strong> Al entrar se le
            pedirá que ponga una suya.
          </p>
          <p className="my-e4 rounded-medio border border-borde bg-fondo px-e3 py-e3 text-center font-mono text-cuerpo tracking-wide text-texto">
            {claveReciente.clave}
          </p>
          <Boton
            tono="principal"
            ancho
            onClick={() => {
              setClaveReciente(null);
            }}
          >
            Hecho
          </Boton>
        </Hoja>
      )}

      <FichaDePersona personaId={persona.abierta} alCerrar={persona.cerrar} />
    </div>
  );
}

/**
 * El acceso de una persona · lo que antes eran tres botones en cada fila.
 *
 * Cerrar Estook en sus aparatos y retirar **preguntan antes**: no se deshacen con otro
 * toque. Retirar deja a alguien sin poder entrar; cerrar, no (0226).
 */
function GestionarAcceso({
  acceso,
  esYo,
  alCerrar,
  alPin,
  alClave,
  alCerrarlo,
  alRetirar,
}: {
  readonly acceso: Acceso;
  readonly esYo: boolean;
  readonly alCerrar: () => void;
  readonly alPin: () => void;
  readonly alClave: () => void;
  /** Dice si se ha cerrado de verdad. */
  readonly alCerrarlo: () => Promise<boolean>;
  readonly alRetirar: () => void;
}) {
  const [seguro, setSeguro] = useState<'cerrar' | 'cerrado' | 'retirar' | null>(null);
  const mejorNo = (
    <Boton
      tono="texto"
      onClick={() => {
        setSeguro(null);
      }}
    >
      Mejor no
    </Boton>
  );

  return (
    <Hoja abierta alCerrar={alCerrar} titulo={`El acceso de ${acceso.nombre}`}>
      <div className="flex flex-col gap-e2">
        {seguro === null ? (
          <>
            <Boton ancho tono="secundario" onClick={alPin}>
              Darle un PIN nuevo
            </Boton>
            {/*
              En tu propia fila no sale: el servidor lo rechaza a propósito —«para
              cambiar la tuya, usa Mi acceso»—, así que aquí solo serviría para
              llevarse un error.
            */}
            {!esYo && (
              <Boton ancho tono="secundario" onClick={alClave}>
                Darle una contraseña nueva
              </Boton>
            )}
            {/* Sin echarlo (0226): ha perdido el móvil y Estook estaba abierto. */}
            {!esYo && (
              <Boton
                ancho
                tono="secundario"
                onClick={() => {
                  setSeguro('cerrar');
                }}
              >
                Cerrar Estook en sus aparatos
              </Boton>
            )}
            {/*
              A uno mismo no se le retira el acceso desde aquí: lo hace quien está
              por encima, y el servidor lo dice igual si alguien lo intenta.
            */}
            {!esYo && (
              <Boton
                ancho
                tono="peligro"
                onClick={() => {
                  setSeguro('retirar');
                }}
              >
                Retirar el acceso
              </Boton>
            )}
          </>
        ) : seguro === 'cerrar' ? (
          <Aviso
            tono="atencion"
            titulo={`¿Cerrar Estook en los aparatos de ${acceso.nombre}?`}
            accion={
              <Botones>
                {mejorNo}
                <Boton
                  tono="peligro"
                  onClick={() => {
                    void alCerrarlo().then((cerrado) => {
                      if (cerrado) setSeguro('cerrado');
                    });
                  }}
                >
                  Sí, cerrarlo
                </Boton>
              </Botones>
            }
          >
            Se cierra ahora mismo en su móvil y en cualquier otro sitio donde lo tenga abierto.
            Sigue en el equipo y vuelve a entrar con su PIN o su contraseña. El TPV del local no se
            toca.
          </Aviso>
        ) : seguro === 'cerrado' ? (
          <Aviso
            tono="bien"
            titulo="Cerrado en sus aparatos"
            esNoticia
            accion={
              <Boton tono="texto" onClick={alPin}>
                Darle un PIN nuevo
              </Boton>
            }
          >
            Si el móvil no aparece, dale también un PIN nuevo.
          </Aviso>
        ) : (
          <Aviso
            tono="atencion"
            titulo={`¿Seguro que quieres retirarle el acceso a ${acceso.nombre}?`}
            accion={
              <Botones>
                {mejorNo}
                <Boton tono="peligro" onClick={alRetirar}>
                  Sí, retirarlo
                </Boton>
              </Botones>
            }
          >
            Deja de poder entrar ahora mismo y se le cierran las sesiones. Su historial se queda, y
            se le puede devolver cuando quieras.
          </Aviso>
        )}
      </div>
    </Hoja>
  );
}

/** Cómo se cuenta el equipo según lo que se esté mirando. */
function comoSeCuentaElEquipo(cuantos: number, vista: string): string {
  const cosa = cuantos === 1 ? 'persona' : 'personas';
  if (vista === 'sin-entrar-todavia') return `${cuantos} ${cosa} sin entrar todavía`;
  if (vista === 'retirados') return `${cuantos} ${cosa} con el acceso retirado`;
  return `${cuantos} ${cosa} con acceso`;
}

/** Las personas, una por línea, con su cara, cómo están y su puesto. */
function ListaDePersonas({
  titulo,
  personas,
  alAbrir,
  accionDe,
  cuandoNoHay,
}: {
  readonly titulo: string;
  readonly personas: readonly Acceso[];
  readonly alAbrir: (acceso: Acceso) => void;
  readonly accionDe: (acceso: Acceso) => ReactNode;
  readonly cuandoNoHay: ReactNode;
}) {
  if (personas.length === 0) return <div className="px-e4 pb-e4">{cuandoNoHay}</div>;
  return (
    <ul aria-label={titulo} className="flex flex-col px-e2 pb-e2 @min-[22rem]:px-e3">
      {personas.map((a) => {
        const nombre = `${a.nombre} ${a.apellidos ?? ''}`.trim();
        const como = comoEsta(a);
        return (
          <li
            key={a.membresiaId}
            className="flex items-center gap-e3 border-t border-borde/70 py-e2 first:border-t-0"
          >
            <button
              type="button"
              onClick={() => {
                alAbrir(a);
              }}
              className="flex min-h-[56px] min-w-0 flex-1 items-center gap-e3 rounded-grande px-e2 text-left transition-colors duration-[--rapido] hover:bg-fondo"
            >
              <Avatar nombre={nombre} tamano={44} foto={a.foto ?? null} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-cuerpo font-semibold">{nombre}</span>
                <span className="flex min-w-0 items-center gap-e1 text-secundario text-texto-suave">
                  {como.tono === 'bien' && (
                    <span aria-hidden className="size-2 shrink-0 rounded-redondo bg-bien" />
                  )}
                  <span
                    className={clases(
                      'shrink-0',
                      como.tono === 'bien' && 'font-medium text-bien',
                      como.tono === 'atencion' && 'font-medium text-atencion',
                    )}
                  >
                    {como.texto}
                  </span>
                  <span aria-hidden className="text-texto-tenue">
                    /
                  </span>
                  <span className="truncate">{a.rolNombre}</span>
                </span>
              </span>
            </button>
            <div className="shrink-0 pr-e1">{accionDe(a)}</div>
          </li>
        );
      })}
    </ul>
  );
}

/** El botón pequeño y redondeado de la derecha de cada persona. */
function BotonPequeno({
  alPulsar,
  conFlecha = false,
  children,
}: {
  readonly alPulsar: () => void;
  readonly conFlecha?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      className="inline-flex h-10 items-center gap-e1 rounded-medio border border-borde-fuerte/70 bg-superficie px-e3 text-secundario font-medium transition-colors duration-[--rapido] hover:border-borde-fuerte hover:bg-fondo"
    >
      {children}
      {conFlecha && <IconoFlechaAbajo size={15} />}
    </button>
  );
}
