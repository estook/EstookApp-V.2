import { Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { appsVisibles, puedeVer } from '@estook/permisos';
import { IconoAtras } from '@estook/iconos';
import {
  ANCHO_DEL_MENU,
  BarraArribaMovil,
  BarraDeApp,
  BarraDeArribaDelOrdenador,
  BarraMovil,
  MenuDelOrdenador,
  Deshacer,
  Cargando,
  RuedaDeApps,
  SiAlgoFalla,
  appPorPermiso,
  laAppParaQuien,
  laAppParaElLocal,
  destinoPorId,
  dondeEntra,
  rutaDe,
  usarAtajos,
  usarDeshacer,
  type App,
} from '@estook/ui';
import { BuscadorUniversal } from './buscar/BuscadorUniversal.tsx';
import { VentanaDeFogon } from './fogon/Fogon.tsx';
import { BotonDeHacer, HojaDeHacer } from './acciones/BotonDeHacer.tsx';
import { EN_QUE_LOCAL, usarQueHacer } from './ganchos/usarQueHacer.ts';
import { AbrirLaRueda } from './ganchos/usarLaRueda.ts';
import { ContextoDelEsqueleto, type LoQueAbreElEsqueleto } from './ganchos/usarElEsqueleto.tsx';
import { MiCuenta } from './pantallas/MiCuenta.tsx';
import { usarSesion } from './sesion/Sesion.tsx';
import { usarSigoAqui } from './ganchos/usarSigoAqui.ts';
import { AvisoDeLaCuenta } from './pago/AvisoDeLaCuenta.tsx';
import { LosAvisos } from './avisos/LosAvisos.tsx';
import { usarLaCampana } from './ganchos/usarLosAvisos.ts';
import { usarElChatVivo } from './ganchos/usarElChat.ts';
import { avisarDelFallo } from '@estook/utiles/observabilidad';
import { LoDeLaRed } from './sinConexion/LoDeLaRed.tsx';
import { usarElNumeroDelIcono, usarLoDeLaRed } from './ganchos/usarLoDeLaRed.ts';
import { precargarLasPantallas } from './pantallas/lasPantallas.ts';

/**
 * El esqueleto · Parte B5 del Plan.
 *
 * Lo que envuelve a todas las pantallas: la barra de arriba en escritorio, la de
 * abajo en movil, la rueda, el buscador universal y la barra de deshacer.
 *
 * Las dos barras **no son la misma con condiciones**. En movil, dentro de una
 * app la barra de abajo pasa a ser la de esa app, y eso es lo que hace que se
 * sienta una aplicacion aparte (Manifiesto). En escritorio la barra de arriba es
 * siempre la misma, con las ocho apps y sus desplegables.
 *
 * Las apps que el rol no tiene no aparecen **en ningun sitio**: ni en la rueda,
 * ni en la barra de escritorio, ni respondiendo a su atajo. Se filtran una sola
 * vez aqui, con `appsVisibles()`, para que no haya dos listas que puedan
 * discrepar.
 */
const DONDE_SE_GUARDA_EL_MENU = 'estook.menu';

function leerElMenu(): boolean {
  try {
    const guardado = window.localStorage.getItem(DONDE_SE_GUARDA_EL_MENU);
    if (guardado === 'abierto') return true;
    if (guardado === 'plegado') return false;
  } catch {
    /* sin almacenamiento, se decide por el ancho */
  }
  return window.innerWidth >= 1280;
}

export function Esqueleto() {
  const navegar = useNavigate();
  const { pathname } = useLocation();
  const { permisos, yo, salir, cambiarDeSitio } = usarSesion();
  const sirveMenus = yo?.local?.sirveMenus ?? null;
  const { sePuedeDeshacer } = usarDeshacer();
  // Mientras se vea la app, cuenta como «en línea» para su equipo (0042).
  usarSigoAqui();
  // Con lo primero pintado, el código de las demás pantallas, en segundo plano (0084).
  useEffect(() => {
    precargarLasPantallas();
  }, []);

  /**
   * El menú del ordenador, abierto o plegado (la experiencia, 0083). Se recuerda en
   * el aparato; la primera vez, abierto si la pantalla es ancha y plegado en una de
   * portátil, donde cada centímetro es para el trabajo.
   */
  const [menuAbierto, setMenuAbierto] = useState(leerElMenu);
  useEffect(() => {
    try {
      window.localStorage.setItem(DONDE_SE_GUARDA_EL_MENU, menuAbierto ? 'abierto' : 'plegado');
    } catch {
      /* en navegación privada no se recuerda, y no pasa nada */
    }
  }, [menuAbierto]);

  const [ruedaAbierta, setRuedaAbierta] = useState(false);
  const abrirLaRueda = useCallback(() => {
    setRuedaAbierta(true);
  }, []);
  const [buscadorAbierto, setBuscadorAbierto] = useState(false);
  /**
   * Tu cuenta, la hoja de detras del avatar.
   *
   * La lleva el esqueleto y no cada barra porque el avatar de arriba en
   * escritorio y el de arriba en movil abren **lo mismo**. Y porque desde ella se
   * cambia de local, que es una operacion de la sesion entera.
   */
  const [miCuentaAbierta, setMiCuentaAbierta] = useState(false);
  /**
   * Fogón, abierto o cerrado.
   *
   * Lo lleva el esqueleto y no la burbuja a propósito: la burbuja y el atajo
   * `Ctrl+J` abren **lo mismo**, y dos ventanas distintas para lo mismo acabarían
   * diciendo cosas distintas.
   */
  const [fogonAbierto, setFogonAbierto] = useState(false);
  /**
   * La hoja del botón «+» (entrega O, mejora 6). Se abre con el botón y con
   * `?hacer=fichar`, que es a donde llevan «Fichar» del buscador, de Fogón y de lo
   * de hoy: fichar va arriba del todo de esta hoja.
   */
  const [haciendo, setHaciendo] = useState(false);
  /**
   * La campana (entrega R, 0052): el número se pregunta cada minuto con la app a la
   * vista, y la lista, al abrirla.
   */
  const campana = usarLaCampana();
  const sinLeer = campana.sinLeer;
  // Los de los otros locales (0199): en su nombre al cambiar de local, y en el número del icono.
  const enOtros = campana.enOtros ?? [];
  const sinLeerEnOtros = enOtros.reduce((n, l) => n + l.sinLeer, 0);
  // El chat (C1 · 0073): lo que no se ha leído, para el número de su botón.
  const chat = usarElChatVivo();
  const [avisosAbiertos, setAvisosAbiertos] = useState(false);
  usarQueHacer('fichar', () => {
    setHaciendo(true);
  });
  // Un aviso del móvil que junta varios lleva aquí: a la campana (0070).
  usarQueHacer('avisos', () => {
    setAvisosAbiertos(true);
  });
  // El aviso de la revisión de Fogón (0098) abre Fogón con la revisión desplegada.
  const [conLaRevision, setConLaRevision] = useState(false);
  usarQueHacer('revision-de-fogon', () => {
    setConLaRevision(true);
    setFogonAbierto(true);
  });
  // Sin señal y lo hecho sin ella; y el número del icono: la campana (0070) y, desde
  // C1 (0073), también lo que no se ha leído del chat, igual que el aviso del móvil.
  usarLoDeLaRed();
  usarElNumeroDelIcono(sinLeer + sinLeerEnOtros + chat.sinLeer);

  const misApps = useMemo(
    () =>
      appsVisibles(permisos)
        .map((permiso) => appPorPermiso(permiso))
        .filter((app): app is App => app !== undefined)
        // Sin las pestañas que no son suyas: Compras y Mermas, a la cocina (19-oct).
        .map((app) => laAppParaQuien(app, (permiso) => puedeVer(permisos, permiso)))
        // Y sin lo que el local dice que no usa: Menús, si no los sirve (0103).
        .map((app) => laAppParaElLocal(app, sirveMenus === false ? ['carta/menus'] : [])),
    [permisos, sirveMenus],
  );

  // De la direccion a donde se esta: `/{app}/{destino}/{vista}`. La vista **no
  // es un nivel de profundidad** —es la misma pantalla mirada de otra forma— asi
  // que el esqueleto solo necesita los dos primeros trozos.
  const [, primero = '', segundo = ''] = pathname.split('/');
  const appActiva = misApps.find((app) => app.id === primero) ?? null;
  const enPanel = primero === '';
  const enAjustes = primero === 'ajustes';

  // Lo de la izquierda de la barra de arriba del ordenador: dónde estás, en corto.
  // En el Panel, «Panel» (0084): el local ya sale en el menú y en el saludo, y
  // repetirlo una tercera vez era ruido.
  const destinoDeAhora =
    appActiva === null
      ? undefined
      : segundo === ''
        ? dondeEntra(appActiva)
        : destinoPorId(appActiva, segundo);
  const dondeEstoy = enPanel ? (
    'Panel'
  ) : appActiva !== null ? (
    <span className="flex items-center gap-e2">
      <span>{appActiva.nombre}</span>
      {destinoDeAhora !== undefined && (
        <>
          <span aria-hidden className="text-texto-tenue">
            /
          </span>
          <span className="font-medium text-texto">{destinoDeAhora.nombre}</span>
        </>
      )}
    </span>
  ) : enAjustes ? (
    'Ajustes'
  ) : primero === 'chat' ? (
    'Chat'
  ) : null;

  const irAApp = useCallback(
    (app: App, destinoId?: string) => {
      // `rutaDe` sabe donde entra cada app —su primer destino **construido**— y
      // le pone su primera vista si tiene vistas. Antes esto se calculaba aqui, y
      // por eso entrar en una app podia caer en una pestana vacia.
      const destino = destinoId === undefined ? undefined : destinoPorId(app, destinoId);
      void navegar(rutaDe(app, destino));
    },
    [navegar],
  );

  usarAtajos({
    alBuscar: () => {
      setBuscadorAbierto(true);
    },
    alAbrirFogon: () => {
      setFogonAbierto(true);
    },
    alIrAApp: (numero) => {
      // «⌘1–⌘8 apps», en el orden de la rueda **de quien mira**: si solo tiene
      // cuatro, ⌘1 a ⌘4 son las suyas y ⌘5 no hace nada.
      const app = misApps[numero - 1];
      if (app) irAApp(app);
    },
  });

  // ── El contexto: en que local se esta, y como se cambia (M4) ───────────────

  const suOrganizacion = yo?.organizacion?.id;
  const susLocales = useMemo(
    () =>
      (yo?.locales ?? [])
        .filter((local) => local.organizacionId === suOrganizacion)
        .map((local) => ({
          id: local.id,
          nombre: local.nombre,
          sinLeer: campana.enOtros?.find((l) => l.localId === local.id)?.sinLeer ?? 0,
        })),
    [yo?.locales, suOrganizacion, campana.enOtros],
  );

  const localDeAhora = yo?.local?.id ?? null;

  /**
   * **El aviso del móvil, en su local** (0199): la dirección dice de cuál es. Si se está en otro, se
   * cambia antes de enseñar nada: ese pedido en este local no existe.
   */
  const [parametros, ponerParametros] = useSearchParams();
  const localDelAviso = parametros.get(EN_QUE_LOCAL);
  const hayQueCambiar =
    localDelAviso !== null &&
    localDelAviso !== localDeAhora &&
    yo?.locales.some((l) => l.id === localDelAviso) === true;
  useEffect(() => {
    if (localDelAviso === null) return;
    const limpios = new URLSearchParams(parametros);
    limpios.delete(EN_QUE_LOCAL);
    void (async () => {
      if (hayQueCambiar && !(await cambiarDeSitio({ local: localDelAviso }))) {
        void navegar('/', { replace: true });
        return;
      }
      ponerParametros(limpios, { replace: true });
    })();
    // Una vez por aviso: lo que decide es el local que trae, no la identidad de lo demás.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localDelAviso]);

  const cambiarDeLocal = useCallback(
    async (id: string) => {
      const desdeDonde = localDeAhora;

      // El servidor decide: se le pide el cambio y se vuelve a preguntar quien
      // eres. Si ese local no fuera suyo, la resolucion no lo elegiria y volveria
      // a preguntar donde esta, en vez de dejarle en un sitio que no es el suyo.
      //
      // Y **si no ha salido bien no se navega**. Irse al Panel despues de un
      // cambio que no ocurrio es lo mismo que decir que ocurrio: la barra de
      // arriba seguiria poniendo el local de antes, pero nadie mira la barra
      // despues de haber elegido en ella.
      if (!(await cambiarDeSitio({ local: id }))) return;
      void navegar('/');

      // **Y se puede deshacer.** Cambiar de local es exactamente lo que se hace
      // sin querer con el movil en la mano, y la consecuencia es la que el
      // Manifiesto (28) da como razon de que el selector exista: apuntar una
      // merma en el local equivocado. Diez segundos para volver.
      if (desdeDonde !== null && desdeDonde !== id) {
        const nombre = susLocales.find((local) => local.id === id)?.nombre ?? 'otro local';
        sePuedeDeshacer({
          que: `Ahora estas en ${nombre}`,
          deshacer: async () => {
            // Se espera y se deja que falle hacia arriba: la barra de deshacer
            // sabe decir «no se ha podido deshacer», y lo peor aqui seria que
            // volver al local de antes fallara en silencio.
            if (!(await cambiarDeSitio({ local: desdeDonde }))) {
              throw new Error('no se ha podido volver al local anterior');
            }
          },
        });
      }
    },
    [cambiarDeSitio, navegar, localDeAhora, susLocales, sePuedeDeshacer],
  );

  /**
   * «Una flecha permanente "← Zona Norte" que devuelve al consolidado desde
   *  cualquier pantalla, en un toque» (Roles, 2.2).
   *
   * Solo sale a quien tiene un conjunto al que volver: quien lleva un solo local
   * no tiene consolidado, y una flecha que lleva a una pantalla de un elemento es
   * una promesa vacia.
   */
  // La condición es **la misma** que la tercera comprobación de `aDondeEntra`, y
  // por eso el alcance viene del servidor en vez de deducirse aquí: si se
  // dedujera, la flecha podría salir donde la resolución no manda al consolidado.
  const tieneConjunto = (yo?.organizacion?.alcance ?? 'local') !== 'local' && susLocales.length > 1;
  // Sin local, el Panel **es** el conjunto: la flecha volvía a la misma pantalla (26-sep).
  const enElConjunto = primero === 'cadena' || yo?.local === null || yo?.local === undefined;

  const volverAlConjunto =
    tieneConjunto && !enElConjunto ? (
      <button
        type="button"
        onClick={() => {
          void navegar('/cadena');
        }}
        className="inline-flex min-h-toque items-center gap-e1 rounded-medio text-secundario text-texto-suave hover:text-texto"
      >
        <IconoAtras size={16} />
        {yo.organizacion?.nombre}
      </button>
    ) : null;

  /**
   * La barra de la demostración (M5).
   *
   * «Modo demostración aparte, con un restaurante ficticio entero. **Se entra y
   *  se sale sin dejar rastro**» (Manifiesto 8).
   *
   * ── Por qué esto tiene que verse ─────────────────────────────────────────
   *
   * Durante un tiempo la aplicación **no sabía** que estaba en una demostración:
   * el servidor paraba las escrituras, que es lo que protege de verdad, pero la
   * pantalla enseñaba los mismos botones de guardar que a cualquiera. Quien
   * pulsaba uno se llevaba un error en la cara sin que nadie le hubiera avisado
   * de nada, y eso convierte una demostración en una aplicación rota.
   *
   * Va arriba del todo y en toda la pantalla a propósito: es una condición de la
   * sesión entera, no de la pantalla que se esté mirando. Y lleva su propia
   * salida, porque quien está mirando un escaparate no busca «cerrar sesión».
   */
  const laDemostracion =
    yo?.esDemostracion !== true ? null : (
      <div className="flex flex-wrap items-center justify-center gap-e2 bg-texto px-e3 py-e2 text-center">
        <span className="text-secundario font-medium text-superficie">
          Estás viendo una demostración. Puedes trastear: no se guarda nada.
        </span>
        <button
          type="button"
          onClick={() => {
            void salir();
          }}
          className="min-h-toque rounded-medio bg-superficie px-e3 text-secundario font-semibold text-texto"
        >
          Salir de la demostración
        </button>
      </div>
    );

  const loQueAbre = useMemo<LoQueAbreElEsqueleto>(
    () => ({
      abrirElBuscador: () => {
        setBuscadorAbierto(true);
      },
      abrirFogon: () => {
        setFogonAbierto(true);
      },
      abrirLosAvisos: () => {
        setAvisosAbiertos(true);
      },
      abrirMiCuenta: () => {
        setMiCuentaAbierta(true);
      },
    }),
    [],
  );

  return (
    <ContextoDelEsqueleto.Provider value={loQueAbre}>
      <div className="min-h-dvh bg-fondo">
        <MenuDelOrdenador
          apps={misApps}
          appActiva={appActiva?.id ?? null}
          destinoActivo={
            appActiva === null
              ? null
              : segundo === ''
                ? (dondeEntra(appActiva)?.id ?? null)
                : segundo
          }
          enPanel={enPanel}
          enAjustes={enAjustes}
          abierto={menuAbierto}
          alCambiarAbierto={setMenuAbierto}
          alIrAApp={irAApp}
          alIrAlPanel={() => {
            void navegar('/');
          }}
          alIrAAjustes={() => {
            void navegar('/ajustes');
          }}
          alAbrirMiCuenta={() => {
            setMiCuentaAbierta(true);
          }}
          local={
            yo?.local
              ? {
                  id: yo.local.id,
                  nombre: yo.local.nombre,
                  logo: yo.local.logo,
                  colorDeMarca: yo.local.colorDeMarca,
                }
              : null
          }
          organizacion={yo?.organizacion?.nombre ?? ''}
          locales={susLocales}
          alCambiarDeLocal={(id) => {
            void cambiarDeLocal(id);
          }}
          persona={yo?.nombre ?? ''}
          fotoDeLaPersona={yo?.foto ?? null}
        />

        {/*
          Todo lo de la derecha del menú se aparta lo que mide el menú, y se anima con
          él. En el móvil no hay menú y no se aparta nada.
        */}
        <div
          className="transition-[padding] duration-[--normal] ease-curva lg:pl-[var(--ancho-del-menu)]"
          style={
            {
              '--ancho-del-menu': menuAbierto ? ANCHO_DEL_MENU.abierto : ANCHO_DEL_MENU.plegado,
            } as CSSProperties
          }
        >
          {laDemostracion}
          <BarraDeArribaDelOrdenador
            izquierda={dondeEstoy}
            alBuscar={() => {
              setBuscadorAbierto(true);
            }}
            avisos={sinLeer}
            alAbrirAvisos={() => {
              setAvisosAbiertos(true);
            }}
            chatSinLeer={chat.sinLeer}
            alAbrirChat={() => {
              void navegar('/chat');
            }}
            persona={yo?.nombre ?? ''}
            fotoDeLaPersona={yo?.foto ?? null}
            alAbrirMiCuenta={() => {
              setMiCuentaAbierta(true);
            }}
          />

          {/*
        La barra de arriba en movil: la misma de escritorio **menos Ajustes**.
        Ajustes no esta porque sale abajo en la barra de movil, y dentro de una app
        —donde la barra de abajo es la de esa app— se llega por el avatar. Lo demas
        —buscar, avisos, chat y Fogon— si esta: son las herramientas transversales,
        y tenerlas solo en el ordenador era tenerlas para quien menos las necesita.
      */}
          <BarraArribaMovil
            local={
              yo?.local
                ? {
                    id: yo.local.id,
                    nombre: yo.local.nombre,
                    logo: yo.local.logo,
                    colorDeMarca: yo.local.colorDeMarca,
                  }
                : null
            }
            locales={susLocales}
            alCambiarDeLocal={(id) => {
              void cambiarDeLocal(id);
            }}
            alIrAlPanel={() => {
              void navegar('/');
            }}
            persona={yo?.nombre ?? ''}
            fotoDeLaPersona={yo?.foto ?? null}
            alBuscar={() => {
              setBuscadorAbierto(true);
            }}
            avisos={sinLeer}
            alAbrirAvisos={() => {
              setAvisosAbiertos(true);
            }}
            alAbrirChat={() => {
              void navegar('/chat');
            }}
            chatSinLeer={chat.sinLeer}
            alAbrirMiCuenta={() => {
              setMiCuentaAbierta(true);
            }}
            enPanel={enPanel}
          />

          {/*
        El hueco de abajo es el alto de la barra de movil, para que la ultima
        linea de cualquier pantalla no quede debajo de ella. En escritorio no hay
        barra abajo, asi que no hace falta.
      */}
          {/*
          ── Hasta dónde se estira en una pantalla grande ───────────────────

          «En el ordenador sobra mucho espacio: el panel está en un cuadrado en
          el medio.» Y era verdad: 76rem son 1.216 px, así que en un monitor de
          1.920 se quedaban 350 px en blanco a cada lado.

          Se estira, y **hasta un punto**: una línea de texto de dos metros no se
          lee, y por eso el tope sigue existiendo. Lo que cambia es dónde está, y
          cambia solo en las pantallas que de verdad son grandes; en un TPV de
          1.280 no se mueve nada.
        */}
          {/*
          Abajo se deja el sitio de la barra de abajo y **de la burbuja de Fogón**
          (56 px y su margen), para que al llegar al final nada quede debajo de ella.
          En escritorio no hay barra de abajo, pero desde el 23-sep sí hay burbuja.
        */}
          <main className="mx-auto w-full max-w-[112rem] px-e3 pb-[calc(var(--alto-barra-movil)+env(safe-area-inset-bottom)+56px+var(--spacing-e3)*2)] pt-e4 lg:px-e6 lg:pb-[calc(56px+var(--spacing-e5)+var(--spacing-e4))] lg:pt-e5">
            {volverAlConjunto !== null && <div className="mb-e3">{volverAlConjunto}</div>}
            {/* Sin conexión, y lo hecho sin ella (0070): arriba, en cada pantalla. */}
            <LoDeLaRed />
            {/* Un cobro fallido o solo lectura (0048): arriba de todo, en cada pantalla. */}
            <div className="mb-e3 empty:hidden">
              <AvisoDeLaCuenta
                enAjustesDeSuscripcion={pathname.startsWith('/ajustes/suscripcion')}
              />
            </div>
            {/*
            La red de debajo de cada pantalla (entrega V): si un trozo no llega o algo
            se rompe, las barras siguen y solo esta pantalla dice qué ha pasado.
            Cambiar de pantalla lo olvida.
          */}
            <SiAlgoFalla
              clave={pathname}
              alFallar={(fallo) => {
                avisarDelFallo(fallo, pathname);
              }}
            >
              <AbrirLaRueda.Provider value={abrirLaRueda}>
                {/* Mientras llega el código de una pantalla (0084): casi nunca, porque se
                    precarga; y si llega tarde, lo dice en su sitio y las barras siguen. */}
                <Suspense
                  fallback={
                    <div className="py-e6">
                      <Cargando que="la pantalla" />
                    </div>
                  }
                >
                  {hayQueCambiar ? <Cargando que="tu otro local" /> : <Outlet />}
                </Suspense>
              </AbrirLaRueda.Provider>
            </SiAlgoFalla>
          </main>
        </div>

        {appActiva === null ? (
          <BarraMovil
            enPanel={enPanel}
            enAjustes={enAjustes}
            alIrAlPanel={() => {
              void navegar('/');
            }}
            alIrAAjustes={() => {
              void navegar('/ajustes');
            }}
            alAbrirLaRueda={() => {
              setRuedaAbierta(true);
            }}
          />
        ) : (
          <BarraDeApp
            app={appActiva}
            destinoActivo={segundo === '' ? (dondeEntra(appActiva)?.id ?? '') : segundo}
            alIrADestino={(id) => {
              irAApp(appActiva, id);
            }}
            alAbrirLaRueda={() => {
              setRuedaAbierta(true);
            }}
          />
        )}

        <RuedaDeApps
          abierta={ruedaAbierta}
          alCerrar={() => {
            setRuedaAbierta(false);
          }}
          apps={misApps}
          appActiva={appActiva?.id ?? null}
          alElegir={(app) => {
            irAApp(app);
          }}
          alIrAlPanel={() => {
            void navegar('/');
          }}
        />

        <BuscadorUniversal
          abierto={buscadorAbierto}
          alCerrar={() => {
            setBuscadorAbierto(false);
          }}
          apps={misApps}
        />

        {/*
        El botón «+» (entrega O, 0047): lo que más se hace, a un toque, en el sitio
        donde estaba la burbuja de Fogón. Fogón va dentro, arriba y en su banner, y
        en escritorio también `Ctrl+J`. La ventana de Fogón sabe en qué pantalla estás.
      */}
        {/* Dentro del chat no: taparía el botón de mandar, que va en el mismo sitio. */}
        {primero !== 'chat' && (
          <BotonDeHacer
            alPulsar={() => {
              setHaciendo(true);
            }}
          />
        )}

        <HojaDeHacer
          abierta={haciendo}
          alCerrar={() => {
            setHaciendo(false);
          }}
          alAbrirFogon={() => {
            setFogonAbierto(true);
          }}
        />

        <VentanaDeFogon
          abierta={fogonAbierto}
          conLaRevision={conLaRevision}
          alCerrar={() => {
            setFogonAbierto(false);
            setConLaRevision(false);
          }}
        />

        <LosAvisos
          abierta={avisosAbiertos}
          alCerrar={() => {
            setAvisosAbiertos(false);
          }}
        />

        {/*
        Tu cuenta · lo que hay detras del avatar, en los dos aparatos. Sustituye
        al icono de Ajustes que estaba dos veces —arriba y abajo en movil, y dos
        veces pegado en escritorio— y ademas resuelve lo que el desplegable de la
        barra no podia: cambiar de local con seis locales de nombre largo.
      */}
        <MiCuenta
          abierta={miCuentaAbierta}
          alCerrar={() => {
            setMiCuentaAbierta(false);
          }}
          alIrAAjustes={() => {
            void navegar('/ajustes');
          }}
          alIrAMiAcceso={() => {
            void navegar('/ajustes/cuenta#mi-acceso');
          }}
          alIrAMiFicha={() => {
            void navegar('/mi-ficha');
          }}
          alCambiarDeLocal={(id) => {
            void cambiarDeLocal(id);
          }}
        />

        <Deshacer />
      </div>
    </ContextoDelEsqueleto.Provider>
  );
}
