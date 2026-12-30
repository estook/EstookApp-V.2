import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ClienteApi } from '@estook/cliente-api';
import { minutosDelBloqueo, tokenDelAparato } from '@estook/dominio';
import { Boton, Cargando, EstadoVacio } from '@estook/ui';
import {
  crearClienteDelTpv,
  DIRECCION_DE_LA_API,
  guardarLaLlave,
  hayApi,
  LA_VERSION,
  leerLaLlave,
} from '../datos/cliente.ts';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import type { AparatoVinculado, Dentro, ElAparatoPorDentro, YoEnElTpv } from '../datos/tipos.ts';
import { DONDE, FalloDeLaSala } from '../ganchos/usarLaSala.ts';
import { irA, laDireccion } from '../navegar.ts';
import { ContextoDeSesion, type SesionDeLaSala } from '../sesion/Sesion.tsx';
import { ElPin } from './ElPin.tsx';
import { LaPantallaDeCocina } from '../cocina/LaPantallaDeCocina.tsx';
import { GiraElAparato } from '../inicio/GiraElAparato.tsx';
import { usarElBloqueo } from '../ganchos/usarElBloqueo.ts';
import { Vincular } from './Vincular.tsx';
import { YaNoEstaVinculado } from './YaNoEstaVinculado.tsx';
import { borrarLasCopias, guardarLaCopia, leerLaCopia } from '../sinInternet/laCopia.ts';
import { anadirALaCola, laCola, loQueEspera, vaciarLaCola } from '../sinInternet/laCola.ts';
import { LaFranjaDeLosEnvios } from '../envios/LaFranjaDeLosEnvios.tsx';
import { losEnvios, vaciarLosEnvios } from '../envios/losEnvios.ts';
import { conLosEnviosDelante, esperarALoQueVaDeCamino } from '../envios/loQueVaDelante.ts';
import { usarElMensajero } from '../ganchos/usarLosEnvios.ts';
import { usarElRepartoDeAqui } from '../ganchos/usarElReparto.ts';
import { ElReparto } from '../reparto/ElReparto.tsx';
import { cambiarElReparto, empezarAqui, olvidarElReparto } from '../reparto/elRepartoDeAqui.ts';
import { SeguirConElReparto } from '../reparto/SeguirConElReparto.tsx';
import { guardarSuYo, olvidarATodos } from '../sinInternet/quienEntroHoy.ts';
import { usarSubirLoGuardado } from '../ganchos/usarSubirLoGuardado.ts';
import { usarLaCajaDeCentro } from '../ganchos/usarLaCajaDeCentro.ts';
import { olvidarLosTachados } from '../cocina/losTachados.ts';
import { elCaminoAlCentro, esteSistema, llegamosALaCaja } from '../sinInternet/laCaja.ts';
import {
  guardarQuienEstaDentro,
  leerQuienEstaDentro,
  olvidarQuienEstaDentro,
} from './quienEstaDentro.ts';

/**
 * La puerta de Estook TPV (T1 · La puerta, decisión 0107; Anexo 11.3 y 11.4).
 *
 *   sin llave       → Vincular este aparato (el código, o el correo en el primero)
 *   con llave       → su latido cada minuto; si ya no vale, «ya no está vinculado»
 *     · fichar      → ya no se usa (0115): se ficha en la caja; lo dice, y cómo cambiarlo
 *     · cocina      → la pantalla de cocina, sin PIN (0116)
 *     · caja o comandero, sin nadie dentro → el PIN
 *     · con alguien dentro → lo de dentro, con su turno, hasta que se bloquea
 *     · repartiendo (0255) → su reparto, sin PIN: su llave solo abre sus entregas
 *     · reparto (0256) → el móvil que solo reparte: el PIN de su dueño, y su reparto. Nada más
 *
 * **No entra con la sesión de Estook**, y no lleva a Estook: un aparato vinculado no es
 * una puerta a la gestión. **El turno se guarda en la pestaña** (la Ampliación, 0153, fallo 4): al
 * recargar se sigue dentro si el bloqueo no habría saltado ya; si no, el PIN (`quienEstaDentro.ts`).
 */
/** Adónde se entra directo desde un botón de la puerta (0144, 0145 y 0148); lo demás, a la sala. */
const LO_QUE_SE_TOCA_EN_LA_PUERTA = /^(caja\/(abrir|cerrar)|cobro\/[0-9a-f-]{36}|rapida|facturas)$/;

export function LaPuerta({ children }: { readonly children: ReactNode }) {
  const [llave, setLlave] = useState<string | null>(() => leerLaLlave());
  /** Desvinculado desde otro aparato: el nombre del local, para decirlo. */
  const [desvinculado, setDesvinculado] = useState<{ readonly local: string | null } | null>(null);

  const alVincular = useCallback((vinculado: AparatoVinculado) => {
    guardarLaLlave(vinculado.llave);
    setLlave(vinculado.llave);
  }, []);

  const alDesvincular = useCallback((local: string | null) => {
    // En la caja para Windows (0119), el programa deja de imprimir la cola de esta caja.
    laCajaParaWindows()?.desconectar();
    // Nada del local se queda en un aparato que ya no es suyo (T5 · 2 · 1).
    borrarLasCopias();
    olvidarATodos();
    vaciarLaCola();
    vaciarLosEnvios();
    olvidarElReparto();
    olvidarLosTachados();
    guardarLaLlave(null);
    setLlave(null);
    setDesvinculado({ local });
  }, []);

  if (!hayApi) {
    return (
      <Pantalla>
        <EstadoVacio
          esLaPagina
          titulo="Estook TPV no tiene servidor"
          frase="Esta construcción no sabe dónde está la API. En estook.com/tpv/ sí."
          dibujo="perdido"
          sinAccionPorque="Sin servidor no hay nada que hacer desde aquí."
        />
      </Pantalla>
    );
  }
  if (desvinculado !== null) {
    return (
      <YaNoEstaVinculado
        local={desvinculado.local}
        alVincular={() => {
          setDesvinculado(null);
        }}
      />
    );
  }
  if (llave === null) return <Vincular alVincular={alVincular} />;
  return (
    <ConLlave key={llave} llave={llave} alDesvincular={alDesvincular}>
      {children}
    </ConLlave>
  );
}

/** La versión que dice el latido: la de la web, y la del programa si está dentro (0119). */
function laVersion(): string {
  const caja = laCajaParaWindows();
  return (caja === null ? LA_VERSION : `${LA_VERSION} · caja ${caja.version}`).slice(0, 40);
}

function Pantalla({ children }: { readonly children: ReactNode }) {
  return (
    <main className="flex min-h-pantalla items-center justify-center bg-fondo p-e5 text-texto">
      <div className="w-full max-w-[32rem]">{children}</div>
    </main>
  );
}

/** El aparato, con su latido: cada minuto dice «en línea», su versión y lo de su pantalla. */
function ConLlave({
  llave,
  alDesvincular,
  children,
}: {
  readonly llave: string;
  readonly alDesvincular: (local: string | null) => void;
  readonly children: ReactNode;
}) {
  const cliente = useMemo(() => crearClienteDelTpv({ token: () => null }), []);
  const [dentro, setDentro] = useState<Dentro | null>(() => leerQuienEstaDentro(llave));
  // **Lo guardado sin internet sube solo** al volver (T5 · 2 · 1). Si sube la entrada de quien
  // está dentro sin turno, pasa a su turno de verdad sin volver a teclear.
  const subirAhora = usarSubirLoGuardado(
    llave,
    (entradaId, real) => {
      setDentro((ahora) => (ahora?.sinInternet === entradaId ? real : ahora));
    },
    // **Lo de la caja lo sube quien esté dentro** si el turno de quien cobró ya no vale (0157).
    () => (dentro !== null && dentro.sinInternet === undefined ? dentro.turno : null),
  );

  // **Dentro de la caja para Windows** (T5 · 1, 0119): el programa imprime la cola de esta
  // caja con su llave, también bloqueada. Si no es una caja, la API se lo dice y no hace nada.
  useEffect(() => {
    laCajaParaWindows()?.conectar({ api: DIRECCION_DE_LA_API, llave, supabase: DONDE });
  }, [llave]);
  const local = useRef<string | null>(null);

  const latido = useQuery({
    queryKey: ['latido', llave],
    queryFn: async () => {
      // **La caja de centro** (0123): la caja dice dónde escucha; los demás, si llegan a ella.
      const centro = await laCajaParaWindows()
        ?.elCentro?.()
        .catch(() => null);
      // **Para Aparatos** (0124): qué es este aparato y cómo llega a la caja; la caja, si va por
      // wifi o por cable.
      const camino = await elCaminoAlCentro();
      const por = centro?.windows?.red?.por;
      const respuesta = await cliente.ejecutar<ElAparatoPorDentro>('latir_el_aparato', {
        llave,
        version: laVersion(),
        sistema: esteSistema(),
        ...(centro?.escucha === true && centro.direcciones.length > 0
          ? { centro: centro.direcciones, ...(por === undefined ? {} : { centro_por: por }) }
          : {}),
        ...(llegamosALaCaja() === true ? { llega_al_centro: true } : {}),
        ...(camino === null ? {} : { camino_al_centro: camino }),
      });
      if (respuesta.ok) {
        guardarLaCopia('aparato', respuesta.datos);
        return respuesta.datos;
      }
      // **Sin internet, el aparato abre con lo que sabía de sí mismo** (T5 · 2 · 1).
      const guardado =
        respuesta.error.codigo === 'sin_conexion'
          ? leerLaCopia<ElAparatoPorDentro>('aparato')
          : undefined;
      if (guardado !== undefined) return guardado;
      throw new FalloDeLaSala(respuesta.error);
    },
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: (veces, fallo) =>
      !(
        fallo instanceof FalloDeLaSala &&
        ['aparato_retirado', 'estook_tpv_es_de_pro', 'local_cerrado'].includes(fallo.error.codigo)
      ) && veces < 2,
  });

  const aparato = latido.data;
  // **El móvil del reparto** (0255), en lugar del comandero. Al volver, dentro solo si el bloqueo no habría
  // saltado ya: en la calle nadie toca el comandero, y su turno no se queda abierto detrás.
  const reparto = usarElRepartoDeAqui();
  const repartiendo = reparto?.abierto === true && aparato?.funcion === 'comandero';
  const repartia = useRef(repartiendo);
  useLayoutEffect(() => {
    if (repartia.current && !repartiendo) setDentro(leerQuienEstaDentro(llave));
    repartia.current = repartiendo;
  }, [repartiendo, llave]);
  if (aparato !== undefined) local.current = aparato.local.nombre;
  usarLaCajaDeCentro(aparato, llave);
  // **Lo mandado a la cocina sigue su camino** (0215), también bloqueado o recién recargado.
  usarElMensajero(llave, aparato?.nombre ?? '');
  // Entrar cierra el turno de quien estaba: lo que mandó tiene que llegar antes.
  const antesDeEntrar = useCallback(async () => {
    await esperarALoQueVaDeCamino();
    await subirAhora();
  }, [subirAhora]);
  const retirado =
    latido.error instanceof FalloDeLaSala && latido.error.error.codigo === 'aparato_retirado';

  useEffect(() => {
    if (retirado) alDesvincular(local.current);
  }, [retirado, alDesvincular]);

  const alSalir = useCallback(() => {
    olvidarQuienEstaDentro(llave);
    setDentro(null);
    void latido.refetch();
  }, [latido, llave]);

  // **Un local cerrado** (0234), igual: no se desvincula ni se borra nada, y lo que se cobró sin internet
  // sigue subiendo. Si lo vuelven a abrir, el aparato vuelve solo.
  //
  // **Estook TPV es de Pro** (0120): si el local no lo tiene, el aparato espera vinculado y sin
  // borrar nada, aunque guarde lo de antes; vuelve solo en cuanto el local pase a Pro.
  if (
    latido.error instanceof FalloDeLaSala &&
    ['estook_tpv_es_de_pro', 'local_cerrado'].includes(latido.error.error.codigo)
  ) {
    return (
      <Pantalla>
        <EstadoVacio
          esLaPagina
          titulo={latido.error.error.quePasa}
          frase={latido.error.error.queSePuedeHacer}
          dibujo="local"
          sinAccionPorque={
            latido.error.error.codigo === 'local_cerrado'
              ? 'No se desvincula: si se vuelve a abrir, este aparato sigue como estaba.'
              : 'El plan lo cambia quien lleva la suscripción, en Estook.'
          }
        />
      </Pantalla>
    );
  }

  if (aparato === undefined) {
    if (latido.isLoading || retirado) {
      return (
        <Pantalla>
          <Cargando que="el aparato" />
        </Pantalla>
      );
    }
    return (
      <Pantalla>
        <EstadoVacio
          esLaPagina
          titulo="No llegamos a Estook"
          frase="Puede ser la conexión. Se vuelve a probar solo."
          dibujo="perdido"
          accion={
            <Boton
              tono="principal"
              onClick={() => {
                void latido.refetch();
              }}
            >
              Volver a probar
            </Boton>
          }
        />
      </Pantalla>
    );
  }

  if (aparato.funcion === 'fichar') {
    // **El aparato para fichar ya no se usa** (0115): se ficha en la caja o en Estook.
    return (
      <Pantalla>
        <EstadoVacio
          esLaPagina
          titulo="Ahora se ficha en la caja"
          frase="Con el botón naranja «Fichar» de la caja, o en Estook con el móvil. Para usar este aparato como comandero, quítalo en la caja (Ajustes del TPV › Aparatos) y vincúlalo otra vez."
          dibujo="local"
          sinAccionPorque="Este aparato ya no sirve para fichar."
        />
      </Pantalla>
    );
  }
  // **Las pantallas de cocina y de barra, sin PIN y siempre encendidas** (T4, 0116 y 0117):
  // valen por su llave.
  if (aparato.funcion === 'cocina' || aparato.funcion === 'barra') {
    return <LaPantallaDeCocina llave={llave} aparato={aparato} />;
  }

  // **El móvil que solo reparte** (0256): su PIN da la llave del reparto, y no hay nada más que abrir.
  if (aparato.funcion === 'reparto') {
    return (
      <>
        <GiraElAparato />
        {reparto === null ? (
          <ElPin
            llave={llave}
            aparato={aparato}
            antesDeEntrar={antesDeEntrar}
            alDesvincularse={() => {
              alDesvincular(local.current);
            }}
            alEntrar={({ turno, persona }) => {
              empezarAqui({
                turno,
                personaId: persona.id,
                nombre: persona.nombre,
                elegidos: [],
              });
            }}
          />
        ) : (
          <ElReparto aqui={reparto} soloReparte />
        )}
      </>
    );
  }

  if (repartiendo) {
    return (
      <>
        <GiraElAparato />
        <ElReparto aqui={reparto} />
      </>
    );
  }

  if (dentro === null) {
    // La puerta también: el móvil en vertical y la tablet en horizontal (Richi, 6-dic).
    return (
      <>
        <GiraElAparato />
        {/* Lo que no llegó a la cocina se sabe también bloqueado (0215). */}
        <div className="fixed inset-x-e3 top-e3 z-20 mx-auto flex max-w-[34rem] flex-col gap-[8px] empty:hidden">
          <LaFranjaDeLosEnvios enLaPuerta />
          {reparto !== null && aparato.funcion === 'comandero' && (
            <SeguirConElReparto
              nombre={reparto.nombre}
              alSeguir={() => {
                cambiarElReparto(() => ({ abierto: true }));
              }}
            />
          )}
        </div>
        <ElPin
          llave={llave}
          aparato={aparato}
          antesDeEntrar={antesDeEntrar}
          alDesvincularse={() => {
            alDesvincular(local.current);
          }}
          alEntrar={(nuevo) => {
            // **Todos a la sala** (la entrada nueva, 26-oct): ya no hay inicio de baldosas. Salvo
            // quien tocó «Abrir caja» o «Cerrar caja» al lado de Fichar (0144): entra directo a
            // hacerlo, que es para lo que tecleó su PIN. Y quien tocó un cobro pendiente (0145), a cobrarlo.
            // Y desde el rediseño (0148), la venta rápida y los tickets, los otros botones de la puerta.
            if (!LO_QUE_SE_TOCA_EN_LA_PUERTA.test(laDireccion())) irA('');
            setDentro(nuevo);
          }}
        />
      </>
    );
  }
  return (
    <ConTurno key={dentro.turno} llave={llave} aparato={aparato} dentro={dentro} alSalir={alSalir}>
      {children}
    </ConTurno>
  );
}

/** Quien tecleó su PIN, con su turno, hasta que se bloquea o entra otro. */
function ConTurno({
  llave,
  aparato,
  dentro,
  alSalir,
  children,
}: {
  readonly llave: string;
  readonly aparato: ElAparatoPorDentro;
  readonly dentro: Dentro;
  readonly alSalir: () => void;
  readonly children: ReactNode;
}) {
  const cache = useQueryClient();
  const salir = useRef(alSalir);
  salir.current = alSalir;
  const sinTurno = dentro.sinInternet;
  const seSubeCon = useMemo(
    () => (sinTurno === undefined ? { turno: dentro.turno } : { entrada: sinTurno }),
    [sinTurno, dentro.turno],
  );
  const cliente = useMemo(
    () =>
      conLosEnviosDelante(
        crearClienteDelTpv({
          token: () => (sinTurno === undefined ? tokenDelAparato(dentro.turno, llave) : null),
          // El turno ya no vale (lo acabó otro aparato, o lo desvincularon): al PIN, y el
          // latido dirá si sigue vinculado. **Quien entró sin internet no tiene turno todavía**:
          // no se le echa por eso; su turno llega al subir su entrada.
          alCaducar: () => {
            if (sinTurno === undefined) salir.current();
          },
        }),
      ),
    [dentro.turno, sinTurno, llave],
  );

  const yo = useQuery({
    queryKey: ['yo_en_el_tpv', sinTurno ?? dentro.turno],
    queryFn: async () => {
      const respuesta = await cliente.consultar<YoEnElTpv>('yo_en_el_tpv');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
    // Sin internet, lo que se sabía de él al entrar con internet (`quienEntroHoy.ts`).
    enabled: sinTurno === undefined,
    ...(dentro.yo === undefined ? {} : { initialData: dentro.yo }),
  });
  useEffect(() => {
    if (sinTurno === undefined && yo.data !== undefined) guardarSuYo(yo.data);
  }, [sinTurno, yo.data]);

  const bloquear = useCallback(() => {
    // **Bloqueado sin internet**, el turno se cierra al subir, detrás de lo suyo (T5 · 2 · 1).
    const guardarElBloqueo = () => {
      anadirALaCola({
        id: crypto.randomUUID(),
        nombre: 'bloquear',
        entrada: {},
        hechoEn: Date.now(),
        quien: { id: dentro.persona.id, nombre: dentro.persona.nombre },
        con: seSubeCon,
        que: `${dentro.persona.nombre} · bloquea`,
      });
    };
    const mandarElBloqueo = (con: ClienteApi) => {
      if (sinTurno !== undefined || loQueEspera(laCola()).length > 0) {
        guardarElBloqueo();
        return;
      }
      void con.ejecutar('bloquear', {}).then((respuesta) => {
        if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion') guardarElBloqueo();
      });
    };
    if (losEnvios().pendientes.length === 0) mandarElBloqueo(cliente);
    else {
      // **Se bloquea ya, y el turno se cierra detrás de lo que mandó** (0215): cerrado antes, no
      // llegaría a la cocina. Con su propio cliente: si entretanto entró otro, no le toca la sesión.
      const suyo = crearClienteDelTpv({ token: () => tokenDelAparato(dentro.turno, llave) });
      void esperarALoQueVaDeCamino().then(() => {
        mandarElBloqueo(suyo);
      });
    }
    // Lo de quien estaba no se le enseña al siguiente: se vacía lo leído.
    cache.removeQueries({ queryKey: ['sala'] });
    cache.removeQueries({ queryKey: ['yo_en_el_tpv'] });
    salir.current();
  }, [cliente, cache, sinTurno, seSubeCon, dentro.persona, dentro.turno, llave]);

  const minutos = minutosDelBloqueo(aparato.funcion, aparato.esPersonal, aparato.bloqueo);
  usarElBloqueo(minutos, bloquear);

  // **Para recargar sin el PIN** (0153, fallo 4): quién está dentro y su último toque, en la pestaña.
  // Se apunta como mucho cada cinco segundos; al bloquearse o salir, se olvida (`alSalir`).
  useEffect(() => {
    guardarQuienEstaDentro(llave, dentro, minutos);
    let ultimo = Date.now();
    const tocado = () => {
      const ahora = Date.now();
      if (ahora - ultimo < 5_000) return;
      ultimo = ahora;
      guardarQuienEstaDentro(llave, dentro, minutos, ahora);
    };
    const eventos = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
    for (const evento of eventos) window.addEventListener(evento, tocado, { passive: true });
    return () => {
      for (const evento of eventos) window.removeEventListener(evento, tocado);
    };
  }, [llave, dentro, minutos]);

  const datos = yo.data;
  const valor = useMemo<SesionDeLaSala | null>(
    () =>
      datos === undefined
        ? null
        : {
            yo: {
              personaId: datos.persona.id,
              nombre: datos.persona.nombre,
              local: datos.local,
              permisos: datos.permisos,
            },
            cliente,
            aparato,
            datos,
            bloquear,
            refrescar: () => {
              void yo.refetch();
            },
            seSubeCon,
          },
    [datos, cliente, aparato, bloquear, yo, seSubeCon],
  );

  if (valor === null) {
    return (
      <Pantalla>
        {yo.isLoading ? (
          <Cargando que="tu turno" />
        ) : (
          <EstadoVacio
            esLaPagina
            titulo="No llegamos a Estook"
            frase="Puede ser la conexión. Vuelve a probar, o bloquea y entra otra vez."
            dibujo="perdido"
            accion={
              <Boton tono="principal" onClick={bloquear}>
                Bloquear
              </Boton>
            }
          />
        )}
      </Pantalla>
    );
  }
  return <ContextoDeSesion.Provider value={valor}>{children}</ContextoDeSesion.Provider>;
}
