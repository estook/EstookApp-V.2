import { Suspense, lazy, useState } from 'react';
import { ProveedorDelChat } from './chat/ProveedorDelChat.tsx';
import { QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import {
  Cargando,
  EstadoVacio,
  ProveedorDeDeshacer,
  usarAnclaAbajo,
  usarElColorDeLaApp,
  usarModoCocina,
  usarTamanoDeLetra,
  usarTema,
} from '@estook/ui';
import { cacheDeLaApp } from './datos/cacheDeLaApp.ts';
import { Esqueleto } from './Esqueleto.tsx';
import { Panel } from './panel/Panel.tsx';
import { PantallaDeApp } from './pantallas/PantallaDeApp.tsx';
// Las pantallas, aparte del paquete inicial (0084): se traen al entrar o en segundo plano.
import { Ajustes, ElChat, ElHorario, MiFicha } from './pantallas/lasPantallas.ts';
// Mis fichajes, en el paquete inicial: es de lo que se abre sin señal (0084).
import { MisFichajes } from './equipo/MisFichajes.tsx';
import { ElegirPlan } from './sesion/ElegirPlan.tsx';
import { usarLaVueltaDelPago } from './ganchos/usarLaVueltaDelPago.ts';
import { laDireccionDeAhora } from './pantallas/direccionesViejas.ts';
import { SinEntrar } from './sesion/SinEntrar.tsx';
import { SinServidor } from './sesion/SinServidor.tsx';
import { CambioDeCorreo } from './sesion/CambioDeCorreo.tsx';
import { EnlaceDeAcceso } from './sesion/EnlaceDeAcceso.tsx';
import { LaInvitacion } from './sesion/LaInvitacion.tsx';
import { MiPrimerPin } from './sesion/MiPrimerPin.tsx';
import { elEnlaceDelCorreo } from './sesion/enlaceDelCorreo.ts';
import { esLaPantallaDelAparato } from './aparato/llaveDelAparato.ts';
import { PantallaDelAparato } from './aparato/PantallaDelAparato.tsx';
import { esLaTabletDeCocina } from './appcc/laTabletDeCocina.ts';
import {
  CuentaParada,
  ElegirOrganizacion,
  PedirDobleFactor,
  PonerMiContrasena,
} from './sesion/Puerta.tsx';
import { ProveedorDeSesion } from './sesion/ProveedorDeSesion.tsx';
import { usarSesion } from './sesion/Sesion.tsx';
import { appsVisibles, puedeVer } from '@estook/permisos';
import { ElArranque } from './sesion/ElArranque.tsx';

/**
 * El Centro de control (0230), aparte y sin precargar: quien lleva un solo restaurante no lo baja. No va en
 * `lasPantallas` porque él las usa, y sería un círculo.
 */
const ElCentro = lazy(async () => ({
  default: (await import('./centro/ElCentro.tsx')).ElCentro,
}));

/** Lo que ve una gestoría (0243), aparte: solo la baja ella. */
const LaVistaDeLaGestoria = lazy(async () => ({
  default: (await import('./negocio/LaVistaDeLaGestoria.tsx')).LaVistaDeLaGestoria,
}));

/** La tablet de la pared, aparte: solo la baja ella. */
const PantallaDeLaTablet = lazy(async () => ({
  default: (await import('./appcc/PantallaDeLaTablet.tsx')).PantallaDeLaTablet,
}));

/**
 * El alta, **aparte del paquete inicial**.
 *
 * Son dos mil doscientas lineas —seis pasos, la importacion del equipo, el
 * recorte del logo— que se usan **una vez por local, y nunca mas**. Iban dentro
 * del paquete que se descarga al abrir la aplicacion, asi que todo el mundo se
 * bajaba el alta cada manana para no verla.
 *
 * Y el momento en que se necesita es el unico en el que da igual esperar medio
 * segundo: quien acaba de crear su negocio esta empezando algo, no mirando si
 * hay algo bajo minimo antes del servicio.
 */
const ElAlta = lazy(async () => {
  const modulo = await import('./alta/ElAlta.tsx');
  return { default: modulo.ElAlta };
});

function ConElChat() {
  return (
    <Suspense
      fallback={
        <div className="p-e4">
          <Cargando que="el chat" />
        </div>
      }
    >
      <ElChat />
    </Suspense>
  );
}

/**
 * La aplicacion entera (M3, con la puerta de M4).
 *
 * ── Por que `HashRouter` y no el normal ──────────────────────────────────────
 *
 * Estook se publica hoy en GitHub Pages (decision 0001), que sirve **ficheros**:
 * no sabe reescribir `/app/almacen/resumen` a `index.html`, asi que abrir un
 * enlace profundo, o recargar dentro de una app, daria un 404. Con la almohadilla
 * la direccion es `/app/#/almacen/resumen`, el servidor solo ve `/app/` y siempre
 * encuentra la pagina.
 *
 * No es para siempre: el dia que haya `estook.com` con un servidor que reescriba,
 * se cambia por `BrowserRouter` y las direcciones se quedan mas limpias. Esta
 * escrito en `docs/decisiones/0008`.
 *
 * ── Los tres proveedores, en este orden ──────────────────────────────────────
 *
 *   TanStack Query   la cache de lo que dice el servidor
 *     Sesion         quien ha entrado, donde esta y que puede
 *       Deshacer     la barra de diez segundos, una sola para toda la app
 *
 * Deshacer va dentro del todo y **fuera del enrutador** a proposito: si estuviera
 * dentro de una pantalla, navegar despues de hacer algo se llevaria por delante
 * la barra. Y navegar justo despues de hacer algo es cuando uno se da cuenta de
 * que no queria hacerlo.
 */
// La caché, en `datos/cacheDeLaApp.ts` desde I (0070): se recupera antes de pintar.
const cache = cacheDeLaApp;

export function Aplicacion() {
  // El tema, lo primero de todo y **fuera de la sesión**: la pantalla de entrar
  // también se ve, y verla en claro y que se vuelva oscura al entrar sería
  // exactamente el parpadeo que este gancho existe para evitar.
  usarTema();

  // Y los otros dos ajustes del aparato, por lo mismo y en el mismo sitio.
  //
  // **Solo los llamaba Ajustes**, así que la letra grande y el modo cocina se
  // ponían al abrir Ajustes y se perdían al volver a abrir la aplicación: la
  // tableta del pase arrancaba cada mañana con los botones pequeños aunque lo
  // tuviera guardado. Lo cazó la prueba del modo cocina, que recarga la página
  // como se enciende una tableta. El de la letra llevaba así desde M3.
  usarTamanoDeLetra();
  usarModoCocina();

  // Lo pegado abajo, en el borde de la pantalla aunque el iPhone se líe con su
  // visor al cerrar el teclado (repaso del 25-sep, `anclaAbajo.ts`).
  usarAnclaAbajo();

  // Los enlaces del correo (el cambio de correo, A2; la contraseña y el PIN, 0109) van
  // antes que todo: se abren desde el correo, haya quien haya dentro, y no preguntan
  // quién eres.
  const [enlaceDelCorreo] = useState(() => elEnlaceDelCorreo(window.location.hash));
  // El aparato del local para fichar (0068), también antes que todo: **no es
  // nadie**, y no tiene que pasar por la puerta de quien entra.
  const [esElAparato] = useState(() => esLaPantallaDelAparato(window.location.hash));
  // Y la tablet de la cocina con el APPCC (0238), que tampoco es nadie.
  const [esLaTablet] = useState(() => esLaTabletDeCocina(window.location.hash));
  if (enlaceDelCorreo !== null) {
    const { que, token } = enlaceDelCorreo;
    // Unirse a quien lleva la empresa (0284).
    if (que === 'invitacion') return <LaInvitacion token={token} />;
    // Los de recuperar el acceso (0109) y los del cambio de correo (A2).
    return que === 'contrasena' || que === 'pin' ? (
      <EnlaceDeAcceso enlace={{ que, token }} />
    ) : (
      <CambioDeCorreo enlace={{ que, token }} />
    );
  }
  if (esElAparato) return <PantallaDelAparato />;
  if (esLaTablet) {
    return (
      <Suspense fallback={null}>
        <PantallaDeLaTablet />
      </Suspense>
    );
  }

  return (
    <QueryClientProvider client={cache}>
      {/*
        Deshacer **por fuera** de la sesion, y no al reves.

        La barra de abajo es de la aplicacion entera y no sabe quien ha entrado,
        asi que puede vivir mas arriba. Y tiene que vivir mas arriba desde que la
        sesion la usa: cambiar de local se avisa por esa barra cuando falla, y un
        proveedor no puede leer a uno que tiene dentro.
      */}
      <ProveedorDeDeshacer>
        <ProveedorDeSesion>
          <Puerta />
        </ProveedorDeSesion>
      </ProveedorDeDeshacer>
    </QueryClientProvider>
  );
}

/**
 * Quien entra, y a donde (M4).
 *
 * **Aqui esta el cambio mas grande que M4 le hace a M3**: hasta ahora la
 * aplicacion se pintaba entera desde el primer instante. Ahora, antes de pintar
 * el esqueleto, hay que saber quien es y a donde va.
 *
 * ── Y por que el orden de estos `if` no es negociable ────────────────────────
 *
 * Cada uno tapa al siguiente, y esa es su gracia. Quien tiene el segundo factor
 * pendiente **no ve el Panel por debajo**, ni un parpadeo. Si se pintaran a la
 * vez y se tapara con una capa encima, los datos ya estarian en la pantalla y
 * bastaria con quitar la capa desde el navegador.
 *
 * No es que esto proteja nada por si solo —lo que protege es que el servidor no
 * envia nada con la sesion a medias— pero una aplicacion que ensena por debajo lo
 * que dice que esta tapando acaba ensenandolo de verdad el dia que alguien
 * cambie el orden.
 */
function Puerta() {
  const { yo, cargando, hayApi, sinServidor } = usarSesion();
  // Mientras se enseña su PIN, que solo sale una vez, nada lo quita de delante (0284).
  const [viendoSuPin, setViendoSuPin] = useState(false);

  /*
    El color del local, si lo tiene encendido (migración 0026).

    Va aquí y no más arriba porque hasta que no se sabe quién ha entrado no se
    sabe en qué local está, y el color es del local. Antes de eso —en la pantalla
    de entrar— la aplicación es naranja, que es lo correcto: ahí todavía no eres
    de ningún sitio.

    Y va **antes de los `if`**, que en React no es un detalle: un gancho no puede
    quedarse sin llamar según por dónde salga la función.
  */
  usarElColorDeLaApp(yo?.local?.colorEnLaApp === true ? yo.local.colorDeMarca : null);

  // La vuelta de Stripe (0048): se confirma el pago antes de decidir a dónde se va.
  const confirmandoElPago = usarLaVueltaDelPago();

  // Sin API no hay a quien preguntar. Se dice, en la propia pantalla de entrar.
  if (!hayApi) return <SinEntrar />;

  // El mismo logo que la página mientras llega el código: sin parpadeo (18-oct).
  if (cargando) return <ElArranque que="tu sesión" />;

  // Hay sesión guardada y el servidor no contesta: no es «entra otra vez».
  if (sinServidor) return <SinServidor />;

  // Sin nadie dentro: entrar o crear cuenta, y la vuelta de Google (0042).
  if (yo === null) return <SinEntrar />;

  if (confirmandoElPago) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-fondo">
        <Cargando que="tu pago" />
      </main>
    );
  }

  // 1 · El segundo factor, antes que nada: la sesion esta a medias y el servidor
  //     no va a contestar a nada mas.
  if (yo.faltaDobleFactor) return <PedirDobleFactor />;

  // 2 · La contrasena que puso otra persona.
  if (yo.debeCambiarClave) return <PonerMiContrasena />;

  // Sin ningún restaurante todavía (0230): el Centro de control dice qué falta y a quién pedírselo.
  const sinRestaurantes =
    yo.organizacion !== null &&
    yo.destino === 'cuenta_parada' &&
    (yo.cuenta?.como === 'al_dia' || yo.cuenta?.como === 'prueba') &&
    !yo.locales.some((l) => l.organizacionId === yo.organizacion?.id);
  // Quien lleva más de uno y no ha entrado en ninguno. El servidor lo dice de dos formas, según su
  // alcance, y una app de antes las distingue: aquí son la misma pantalla.
  const enElCentro =
    yo.destino === 'vista_de_cadena' || yo.destino === 'elegir_local' || sinRestaurantes;

  // 3 · Y las cuatro paradas de la resolucion de destino.
  if (yo.destino === 'cuenta_parada' && !sinRestaurantes)
    return <CuentaParada porque={yo.porque} />;
  // Sin pago no hay app (0048): toda cuenta nueva, y la que tiene una prueba vieja que
  // ya acabó, elige su plan y paga antes de entrar. Lo cumple el servidor.
  if (yo.destino === 'elegir_plan') return <ElegirPlan />;
  if (yo.destino === 'elegir_organizacion') return <ElegirOrganizacion />;

  // Quien se ha unido por correo crea su PIN antes de empezar, o lo deja para luego (0284).
  const conLocal = yo.locales.some((l) => l.organizacionId === yo.organizacion?.id);
  if (viendoSuPin || (yo.organizacion?.faltaSuPin === true && conLocal)) {
    return <MiPrimerPin alCrearlo={setViendoSuPin} />;
  }

  // La quinta comprobacion, que M4 dejo apuntada y M5 llena: «si no ha terminado
  // el onboarding, sigue por donde ibas». Hasta hoy este destino existia en el
  // dominio y **caia al Panel**, porque no habia alta a la que llevar.
  if (yo.destino === 'onboarding') {
    return (
      <Suspense
        fallback={
          <main className="flex min-h-dvh items-center justify-center bg-fondo">
            <Cargando que="el alta de tu local" />
          </main>
        }
      >
        <ElAlta />
      </Suspense>
    );
  }

  // Quien solo es la gestoría de este local: tiene lo suyo y ninguna app.
  const esLaGestoria =
    puedeVer(yo.permisos, 'app.gestoria') && appsVisibles(yo.permisos).length === 0;

  return (
    <ProveedorDelChat>
      {/*
        Sin transiciones: desde la 7, al pulsar un sitio se queda la pantalla de antes hasta que llega
        la nueva, y parece que no ha hecho nada. Aquí se cambia al momento (0205).
      */}
      <HashRouter useTransitions={false}>
        {enElCentro ? (
          <Suspense fallback={<ElArranque que="tus restaurantes" />}>
            <ElCentro />
          </Suspense>
        ) : esLaGestoria ? (
          <Suspense fallback={<ElArranque que="el trimestre" />}>
            <LaVistaDeLaGestoria />
          </Suspense>
        ) : (
          <Routes>
            <Route element={<Esqueleto />}>
              <Route index element={<Panel />} />
              {/* La lista del conjunto de antes (M4): ahora se vuelve con el botón del Centro de control. */}
              <Route path="cadena" element={<Navigate replace to="/" />} />
              <Route path="ajustes" element={<Ajustes />} />
              <Route path="ajustes/:seccion" element={<Ajustes />} />
              {/* Lo suyo, para cualquiera: tenga o no la app Equipo (0068). */}
              <Route path="mis-fichajes" element={<MisFichajes />} />
              {/* Mi ficha (la Ampliación 3 · 2, 0153): sus nóminas, sus vacaciones y su contrato. */}
              <Route path="mi-ficha" element={<MiFicha />} />
              {/* El horario de la semana (0069): a donde lleva el aviso y «Mi turno». */}
              <Route path="horario" element={<ElHorario />} />
              {/* El chat del equipo (C1 · 0073): la lista y cada conversación. */}
              <Route path="chat" element={<ConElChat />} />
              <Route path="chat/:canal" element={<ConElChat />} />
              {/*
            App -> destino -> vista.

            Siguen siendo **tres niveles** de los de B5 (app -> pantalla ->
            ficha): la vista no es un piso, es la misma pantalla mirada de otra
            forma —«Mes / Semana / Día», «Todo / Bajo mínimo»— y va en la
            direccion para que el enlace se pueda copiar y para que volver atras
            devuelva a la vista de antes. La ficha sigue abriendose encima, en
            panel lateral, sin cambiar de direccion.
          */}
              {/* Lo de antes del 25-sep: «Inventario» es ahora Almacén (0049). */}
              <Route path="inventario/*" element={<ALaDireccionDeAhora />} />
              {/* Las mermas eran una vista de Movimientos: ahora, destino propio (26-sep). */}
              <Route path="almacen/movimientos/mermas" element={<ALaDireccionDeAhora />} />
              {/* Las pestañas del libro son una, con su filtro, y «Desviación» es «Consumo» (9-oct). «Ventas» volvió a ser pestaña (0203). */}
              {['todo', 'entradas', 'salidas', 'ajustes', 'desviacion'].map((viejo) => (
                <Route
                  key={viejo}
                  path={`almacen/movimientos/${viejo}`}
                  element={<ALaDireccionDeAhora />}
                />
              ))}
              {/* Los albaranes, dentro de Pedidos (0083). */}
              <Route path="almacen/compras/albaranes" element={<ALaDireccionDeAhora />} />
              {/* Sin pestaña de elaboraciones desde el 16-oct (0090). */}
              <Route path="escandallos/elaboraciones" element={<ALaDireccionDeAhora />} />
              {/* Las incidencias, dentro de Fichajes (0204). */}
              <Route path="equipo/incidencias/*" element={<ALaDireccionDeAhora />} />
              {/* Tickets y facturas, de Servicio a Negocio (0145). */}
              <Route path="servicio/ventas" element={<ALaDireccionDeAhora />} />
              <Route path="servicio/ventas/:cual" element={<ALaDireccionDeAhora />} />
              {/* Jornadas en una pantalla, y los cierres en el menú (0240). Empleados, según quién. */}
              <Route path="servicio/jornada/:cual" element={<ALaDireccionDeAhora />} />
              <Route path="servicio/empleados" element={<LoDeEmpleados />} />
              {/* Negocio, con Resumen y Dinero (0242): lo de Ventas y lo de Informes, en su sitio nuevo. */}
              <Route path="negocio/ventas" element={<ALaDireccionDeAhora />} />
              <Route path="negocio/ventas/:cual" element={<ALaDireccionDeAhora />} />
              <Route path="negocio/informes" element={<ALaDireccionDeAhora />} />
              <Route path="negocio/informes/:cual" element={<ALaDireccionDeAhora />} />
              <Route path=":app" element={<PantallaDeApp />} />
              <Route path=":app/:destino" element={<PantallaDeApp />} />
              <Route path=":app/:destino/:vista" element={<PantallaDeApp />} />
              <Route path="*" element={<NoEstaAqui />} />
            </Route>
          </Routes>
        )}
      </HashRouter>
    </ProveedorDelChat>
  );
}

/** Una dirección de antes del 25-sep, llevada a la de ahora sin dejar rastro en el historial. */
function ALaDireccionDeAhora() {
  const { pathname, search } = useLocation();
  const ahora = laDireccionDeAhora(pathname) ?? '/';
  // Si la nueva ya lleva su `?` (el filtro del historial), lo de antes se le suma con `&`.
  const resto = search === '' ? '' : ahora.includes('?') ? `&${search.slice(1)}` : search;
  return <Navigate replace to={`${ahora}${resto}`} />;
}

/**
 * Servicio › Empleados ya no está (0240): lo de todos va en Negocio › Personal, de quien pone los objetivos;
 * y a cada uno, lo suyo le sale en su Panel.
 */
function LoDeEmpleados() {
  const { permisos } = usarSesion();
  return puedeVer(permisos, 'app.negocio') && puedeVer(permisos, 'accion.poner_objetivos') ? (
    <ALaDireccionDeAhora />
  ) : (
    <Navigate replace to="/" />
  );
}

/**
 * Cuando la direccion no lleva a ningun sitio.
 *
 * «Nunca una pantalla en blanco» (B4). Tambien vale para un 404: dice que ha
 * pasado y da la salida.
 */
function NoEstaAqui() {
  return (
    <EstadoVacio
      dibujo="perdido"
      titulo="Esta dirección no lleva a ningún sitio"
      frase="Puede que el enlace esté mal copiado, o que sea de una pantalla que todavía no existe."
      accion={
        <Link
          to="/"
          className="inline-flex min-h-toque items-center rounded-medio border border-borde-fuerte bg-superficie px-e4 text-cuerpo font-medium hover:bg-fondo"
        >
          Volver al Panel
        </Link>
      }
    />
  );
}
