import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  IconoAvisos,
  IconoChat,
  IconoFicha,
  IconoInspeccion,
  IconoNegocio,
  IconoPanel,
  type Icono,
} from '@estook/iconos';
import {
  ANCHO_DEL_MENU,
  BarraArribaDelCentroMovil,
  BarraDeAbajoDelCentro,
  BarraDeArribaDelCentro,
  Cargando,
  Deshacer,
  MenuDelCentro,
  SiAlgoFalla,
  usarAtajos,
  type SitioDelCentro,
} from '@estook/ui';
import { avisarDelFallo } from '@estook/utiles/observabilidad';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import {
  usarComoSeLlama,
  usarEntrarEn,
  usarLoDeSuCentro,
  usarLosMios,
  usarMisRestaurantes,
} from '../ganchos/usarElCentro.ts';
import { usarElChatVivo } from '../ganchos/usarElChat.ts';
import { ContextoDelEsqueleto, type LoQueAbreElEsqueleto } from '../ganchos/usarElEsqueleto.tsx';
import { usarElLocalDelAviso } from '../ganchos/usarElLocalDelAviso.ts';
import { usarElMenuAbierto } from '../ganchos/usarElMenuAbierto.ts';
import { usarHayRed } from '../ganchos/usarLaRed.ts';
import { usarElNumeroDelIcono, usarLoDeLaRed } from '../ganchos/usarLoDeLaRed.ts';
import { usarLaCampana } from '../ganchos/usarLosAvisos.ts';
import { EN_QUE_LOCAL } from '../ganchos/usarQueHacer.ts';
import { usarSigoAqui } from '../ganchos/usarSigoAqui.ts';
import { AvisoDeLaCuenta } from '../pago/AvisoDeLaCuenta.tsx';
import {
  Ajustes,
  ElAppccDeTodos,
  ElChat,
  precargarLasPantallas,
} from '../pantallas/lasPantallas.ts';
import { MiCuenta } from '../pantallas/MiCuenta.tsx';
import { BandaDeDemostracion } from '../sesion/BandaDeDemostracion.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LoDeLaRed } from '../sinConexion/LoDeLaRed.tsx';
import { ADondeVas } from './ADondeVas.tsx';
import { AvisosDeTodos } from './AvisosDeTodos.tsx';
import { BuscarRestaurante } from './BuscarRestaurante.tsx';
import { Comparar } from './Comparar.tsx';
import { MiFichaEnTodos } from './MiFichaEnTodos.tsx';
import { Resumen } from './Resumen.tsx';

/**
 * **El Centro de control** (0230): donde está quien lleva más de un restaurante mientras no entra en uno.
 * Sustituye a «¿Dónde estás hoy?» y a la lista del conjunto (M4).
 */
export function ElCentro() {
  return (
    <Routes>
      <Route element={<Marco />}>
        <Route index element={<Resumen />} />
        <Route
          path="appcc"
          element={
            <SiEsSuyo que="appcc">
              <ElAppccDeTodos />
            </SiEsSuyo>
          }
        />
        <Route
          path="comparar"
          element={
            <SiEsSuyo que="comparar">
              <Comparar />
            </SiEsSuyo>
          }
        />
        <Route path="avisos" element={<AvisosDeTodos />} />
        <Route path="chat" element={<ElChat />} />
        <Route path="chat/:canal" element={<ElChat />} />
        <Route path="mi-ficha" element={<MiFichaEnTodos />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="ajustes/:seccion" element={<Ajustes />} />
        {/* Lo de dentro de un restaurante, sin haber entrado en ninguno: primero se elige. */}
        <Route path="*" element={<AlResumen />} />
      </Route>
    </Routes>
  );
}

/** Con el restaurante en la dirección (un aviso del móvil), el marco ya está entrando en él. */
function AlResumen() {
  const { search } = useLocation();
  return new URLSearchParams(search).has(EN_QUE_LOCAL) ? null : <Navigate replace to="/" />;
}

/** Lo que no está en su menú tampoco se abre por su dirección: un enlace de otro lleva al inicio. */
function SiEsSuyo({
  que,
  children,
}: {
  readonly que: 'appcc' | 'comparar';
  readonly children: ReactNode;
}) {
  const lleva = usarLoDeSuCentro();
  const { isPending, fetchStatus } = usarMisRestaurantes();
  // Sin saberlo (sin señal, o no contesta), la pantalla dice lo que le pasa.
  if (lleva === null) {
    return isPending && fetchStatus === 'fetching' ? <Cargando que="tus restaurantes" /> : children;
  }
  return lleva[que] ? children : <Navigate replace to="/" />;
}

const NOMBRES: Readonly<Record<string, string>> = {
  appcc: 'APPCC',
  comparar: 'Comparar',
  avisos: 'Avisos',
  chat: 'Chat',
  'mi-ficha': 'Mi ficha',
  ajustes: 'Ajustes',
};

function Marco() {
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const { yo } = usarSesion();
  const ancho = usarElAncho();
  const hayRed = usarHayRed();
  const entrarEn = usarEntrarEn();
  const mios = usarLosMios();
  const { nombre } = usarComoSeLlama();
  const restaurantes = usarMisRestaurantes().data?.restaurantes;
  const campana = usarLaCampana();
  const chat = usarElChatVivo();
  const [menuAbierto, setMenuAbierto] = usarElMenuAbierto();
  const [miCuenta, setMiCuenta] = useState(false);
  const [aDonde, setADonde] = useState<'nada' | 'elegir' | 'buscar'>('nada');
  const cambiando = usarElLocalDelAviso();

  usarSigoAqui();
  usarLoDeLaRed();
  usarElNumeroDelIcono(campana.sinLeer + chat.sinLeer);
  useEffect(() => {
    precargarLasPantallas();
  }, []);

  const [, primero = '', segundo = ''] = pathname.split('/');
  const donde = primero === '' ? 'resumen' : primero;
  const llevaCifras = nombre === 'Centro de control';
  const lleva = usarLoDeSuCentro();
  const sitio = (id: string, comoSeLlama: string, icono: Icono, cuantos = 0): SitioDelCentro => ({
    id,
    nombre: comoSeLlama,
    icono,
    cuantos,
  });
  const sitios = [
    sitio('resumen', llevaCifras ? 'Resumen' : 'Inicio', IconoPanel),
    ...(lleva?.appcc === true ? [sitio('appcc', 'APPCC', IconoInspeccion)] : []),
    ...((lleva?.comparar ?? (llevaCifras && mios.length > 1))
      ? [sitio('comparar', 'Comparar', IconoNegocio)]
      : []),
    sitio('avisos', 'Avisos', IconoAvisos, campana.sinLeer),
    sitio('chat', 'Chat', IconoChat, chat.sinLeer),
    ...(llevaCifras ? [] : [sitio('mi-ficha', 'Mi ficha', IconoFicha)]),
  ];

  // Primero los que necesitan atención, como en el Resumen; mientras no se sabe, por su orden.
  const enOrden = useMemo(() => {
    const de = new Map(mios.map((l) => [l.id, l]));
    const sabidos = (restaurantes ?? []).flatMap((r) => {
      const l = de.get(r.id);
      return l === undefined
        ? []
        : [{ ...l, necesitaAtencion: r.atencion.length > 0, avisos: r.avisos }];
    });
    const faltan = mios
      .filter((l) => !sabidos.some((s) => s.id === l.id))
      .map((l) => ({ ...l, necesitaAtencion: false, avisos: 0 }));
    return [...sabidos, ...faltan];
  }, [mios, restaurantes]);

  const ir = (id: string) => {
    void navegar(id === 'resumen' ? '/' : `/${id}`);
  };
  const entrar = useCallback(
    (id: string) => {
      void entrarEn(id);
    },
    [entrarEn],
  );
  const verTodos = () => {
    void navegar('/');
    // Tras pintar el Resumen, si se venía de otra pantalla.
    setTimeout(() => {
      document.getElementById('todos-los-restaurantes')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  usarAtajos({
    alBuscar: () => {
      setADonde('buscar');
    },
    alIrAApp: (numero) => {
      const elegido = sitios[numero - 1];
      if (elegido !== undefined) ir(elegido.id);
    },
  });

  const loQueAbre = useMemo<LoQueAbreElEsqueleto>(
    () => ({
      abrirElBuscador: () => {
        setADonde('buscar');
      },
      abrirFogon: () => undefined,
      abrirLosAvisos: () => {
        void navegar('/avisos');
      },
      abrirMiCuenta: () => {
        setMiCuenta(true);
      },
    }),
    [navegar],
  );

  const persona = yo?.nombre ?? '';
  const foto = yo?.foto ?? null;
  const abrirMiCuenta = () => {
    setMiCuenta(true);
  };
  const aqui = NOMBRES[donde];

  return (
    <ContextoDelEsqueleto.Provider value={loQueAbre}>
      <div className="min-h-dvh bg-fondo">
        <MenuDelCentro
          nombre={nombre}
          sitios={sitios}
          donde={donde}
          alIr={ir}
          restaurantes={enOrden}
          alEntrar={entrar}
          alVerTodos={verTodos}
          enAjustes={donde === 'ajustes'}
          alIrAAjustes={() => {
            void navegar('/ajustes');
          }}
          abierto={menuAbierto}
          alCambiarAbierto={setMenuAbierto}
          persona={persona}
          fotoDeLaPersona={foto}
          alAbrirMiCuenta={abrirMiCuenta}
        />
        <div
          className="transition-[padding] duration-[--normal] ease-curva lg:pl-[var(--ancho-del-menu)]"
          style={
            {
              '--ancho-del-menu': menuAbierto ? ANCHO_DEL_MENU.abierto : ANCHO_DEL_MENU.plegado,
            } as CSSProperties
          }
        >
          <BandaDeDemostracion />
          <BarraDeArribaDelCentro
            izquierda={<Migas nombre={nombre} aqui={aqui} />}
            buscador={
              ancho === 'ordenador' && mios.length > 0 ? (
                <BuscarRestaurante sitios={enOrden} alEntrar={entrar} />
              ) : null
            }
            avisos={campana.sinLeer}
            chat={chat.sinLeer}
            alAbrirAvisos={() => {
              void navegar('/avisos');
            }}
            alAbrirChat={() => {
              void navegar('/chat');
            }}
            persona={persona}
            fotoDeLaPersona={foto}
            alAbrirMiCuenta={abrirMiCuenta}
          />
          <BarraArribaDelCentroMovil
            nombre={nombre}
            alAbrirElSelector={() => {
              setADonde('elegir');
            }}
            alBuscar={
              mios.length === 0
                ? null
                : () => {
                    setADonde('buscar');
                  }
            }
            persona={persona}
            fotoDeLaPersona={foto}
            alAbrirMiCuenta={abrirMiCuenta}
          />
          <main className="mx-auto w-full max-w-[112rem] px-[14px] pb-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom)+20px)] pt-e4 md:px-e5 md:pt-[22px] lg:px-e6 lg:pb-e6 lg:pt-e5">
            {/* En el Resumen sin señal ya se dice, con lo último que se supo. */}
            {(hayRed || donde !== 'resumen') && <LoDeLaRed />}
            <div className="mb-e3 empty:hidden">
              <AvisoDeLaCuenta
                enAjustesDeSuscripcion={pathname.startsWith('/ajustes/suscripcion')}
              />
            </div>
            <SiAlgoFalla
              clave={pathname}
              alFallar={(fallo) => {
                avisarDelFallo(fallo, pathname);
              }}
            >
              <Suspense
                fallback={
                  <div className="py-e6">
                    <Cargando que="la pantalla" />
                  </div>
                }
              >
                {cambiando ? <Cargando que="tu restaurante" /> : <Outlet />}
              </Suspense>
            </SiAlgoFalla>
          </main>
        </div>
        {!(donde === 'chat' && segundo !== '') && (
          <BarraDeAbajoDelCentro nombre={nombre} sitios={sitios} donde={donde} alIr={ir} />
        )}

        <ADondeVas
          abierta={aDonde !== 'nada'}
          buscando={aDonde === 'buscar'}
          alCerrar={() => {
            setADonde('nada');
          }}
          nombre={nombre}
          sitios={enOrden}
          alEntrar={entrar}
          alIrAlCentro={() => {
            void navegar('/');
          }}
        />
        <MiCuenta
          abierta={miCuenta}
          alCerrar={() => {
            setMiCuenta(false);
          }}
          alIrAAjustes={() => {
            void navegar('/ajustes');
          }}
          alIrAMiAcceso={() => {
            void navegar('/ajustes/cuenta');
          }}
          alIrAMiFicha={() => {
            void navegar('/mi-ficha');
          }}
          alCambiarDeLocal={entrar}
        />
        <Deshacer />
      </div>
    </ContextoDelEsqueleto.Provider>
  );
}

/** «Centro de control / Comparar». */
function Migas({
  nombre,
  aqui,
}: {
  readonly nombre: string;
  readonly aqui: string | undefined;
}): ReactNode {
  if (aqui === undefined) return <span className="font-bold text-texto">{nombre}</span>;
  return (
    <span className="flex items-center gap-e2">
      <span>{nombre}</span>
      <span aria-hidden>/</span>
      <span className="font-bold text-texto">{aqui}</span>
    </span>
  );
}
