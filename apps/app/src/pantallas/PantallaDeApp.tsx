import { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { appsVisibles, puedeEditar, puedeVer } from '@estook/permisos';
import {
  EstrellaDeLasApps,
  acentoParaTexto,
  destinosConstruidos,
  Tarjeta,
  TodaviaNo,
  Vistas,
  appPorId,
  clases,
  comoSeLlamaElModulo,
  destinoPorId,
  laAppEnGestion,
  laDireccionEnGestion,
  laDireccionFueraDeGestion,
  dondeEntraEnElDestino,
  rutaDe,
  vistasQueSeEnsenan,
  type App,
  type Destino,
  type Vista,
} from '@estook/ui';
// Cada pantalla, aparte del paquete inicial y precargada en segundo plano (0084).
import {
  Appcc,
  Almacen,
  Calendario,
  CierreDeCaja,
  Cuentas,
  Informacion,
  Empleados,
  Carta,
  Escandallos,
  Delivery,
  ElHorario,
  EquipoHoy,
  Informes,
  LasNominas,
  QuienTieneAcceso,
  Resenas,
  Fichajes,
  TicketsYFacturas,
  LosCobros,
  PorProducto,
  Reservas,
  Ventas,
} from './lasPantallas.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarAbrirLaRueda } from '../ganchos/usarLaRueda.ts';
import { LasVistasConAlgo } from '../ganchos/usarLasVistasConAlgo.ts';
import { LaCabecera, type DondeVanLosBotones, type LoDeLaCabecera } from '../ganchos/laCabecera.ts';

/**
 * La pantalla de una app · Parte B5 del Plan.
 *
 * ── Lo que esta pantalla era, y por que estaba mal ───────────────────────────
 *
 * Era **una sola pantalla para las ocho**: cabecera, migas y una fila de
 * pastillas, y lo unico que cambiaba de una app a otra era el color del icono.
 * El Manifiesto promete lo contrario —«cada app se siente una app, con su icono,
 * su acento, su navegacion, su buscador, su historial y sus pendientes»— y con un
 * unico molde eso no puede pasar: un calendario no es una lista con otro acento.
 *
 * Ahora hay tres cosas que cambian de verdad entre apps:
 *
 *   · **La forma** (`app.forma`), que decide el ancho y la rejilla. Un calendario
 *     va a todo lo ancho porque su rejilla **es** el contenido; una lista va
 *     acotada porque una fila de 1.400 px no se sigue con la vista; un cuaderno
 *     va en una columna estrecha porque se lee y se escribe.
 *   · **Los destinos**, que son sitios que contestan una pregunta, con su menu
 *     lateral propio en escritorio —lo que B5 mandaba desde M3 y no se habia
 *     construido— y la barra de abajo en movil.
 *   · **Las vistas**, que son la misma pantalla mirada de otra forma y van en un
 *     control segmentado arriba.
 *
 * ── Y lo que sigue siendo de verdad aqui ─────────────────────────────────────
 *
 * Que una app que el rol **no tiene** no se abre ni escribiendo su direccion a
 * mano. Esconder el boton no protege nada (principio 7): la comprobacion esta
 * aqui ademas de en la rueda, y las politicas de M1 la respaldan por debajo.
 */
export function PantallaDeApp() {
  const { app: idDeLaApp, destino: idDelDestino, vista: idDeLaVista } = useParams();
  const navegar = useNavigate();
  const location = useLocation();
  const { yo, permisos } = usarSesion();
  const enGestion = yo?.cuenta?.enGestion === true;

  const laDeSiempre = idDeLaApp === undefined ? undefined : appPorId(idDeLaApp);
  // En el plan de gestión unas apps no están y otras van sin lo que sale de cada venta (0232).
  const app =
    enGestion && laDeSiempre !== undefined
      ? (laAppEnGestion(laDeSiempre) ?? undefined)
      : laDeSiempre;

  // Un enlace guardado de otro plan lleva a donde eso está ahora, si es alguien que lo ve.
  const enSuPlan = enGestion
    ? laDireccionEnGestion(location.pathname)
    : laDireccionFueraDeGestion(location.pathname);
  if (enSuPlan !== null && puedeVer(permisos, 'app.negocio')) {
    return <Navigate to={enSuPlan} replace />;
  }

  // Ni existe, ni la tiene: la misma respuesta para las dos cosas, igual que
  // hace `un_local` en el servidor. Decir «existe pero no es tuya» seria contar
  // algo que no hace falta contar.
  const laTiene = app !== undefined && appsVisibles(permisos).includes(app.permiso);
  // Y al volver al Panel **se dice** (26-sep): volver sin explicación parecía un fallo.
  if (!laTiene) return <Navigate to="/" replace state={{ sinAcceso: true }} />;

  // Lo que se mudó: una dirección guardada lleva a donde está ahora, con su semana.
  const mudado =
    SE_MUDO[`${app.id}/${idDelDestino ?? ''}/${idDeLaVista ?? ''}`] ??
    SE_MUDO[`${app.id}/${idDelDestino ?? ''}`];
  if (mudado !== undefined) return <Navigate to={`${mudado}${location.search}`} replace />;

  const destino = idDelDestino === undefined ? undefined : destinoPorId(app, idDelDestino);

  /*
    Sin destino en la direccion, o con uno que no existe, se manda a donde entra
    la app: su **primer destino construido**. Antes esto caia en la primera
    pestana del catalogo, que en Almacén era «Hoy» por suerte y en cualquier
    app futura podia ser una pestana vacia.
  */
  if (destino === undefined) return <Navigate to={rutaDe(app)} replace />;

  // Una vista que cambió de nombre: la dirección vieja (un aviso guardado, un enlace)
  // lleva a la nueva **con lo que abría** (`?ficha=…`), que si no se perdía.
  const renombrada = VISTA_RENOMBRADA[`${app.id}/${destino.id}/${idDeLaVista ?? ''}`];
  const nueva = destino.vistas.find((v) => v.id === renombrada);
  if (nueva !== undefined) {
    return <Navigate to={`${rutaDe(app, destino, nueva)}${location.search}`} replace />;
  }

  /*
    La vista que pide la direccion, y si no la nombra o no existe, **la vista de
    entrada del destino: la primera construida**, no la primera de la lista.

    Aqui se llama a la misma funcion que usa `rutaDe`, y no se repite el criterio:
    si los dos lo decidieran por su cuenta, la direccion a la que redirige y la
    vista que se pinta podrian dejar de ser la misma y el navegador se quedaria
    dando vueltas entre las dos.
  */
  const vista =
    destino.vistas.length === 0
      ? undefined
      : (destino.vistas.find((v) => v.id === idDeLaVista) ??
        dondeEntraEnElDestino(destino, (permiso) => puedeEditar(permisos, permiso)));

  // Un destino con vistas siempre tiene una en la direccion: asi el enlace se
  // puede copiar y compartir, y volver atras devuelve a la vista de antes.
  if (vista !== undefined && vista.id !== idDeLaVista) {
    return <Navigate to={rutaDe(app, destino, vista)} replace />;
  }

  return (
    <Dentro
      app={app}
      destino={destino}
      vista={vista}
      alIrAVista={(id) => {
        // Lo que se mira en Análisis (`?mirar=`, 0190) sigue al cambiar de pestaña; lo demás de la
        // dirección (una ficha abierta, un «hacer»), no.
        const mirar = new URLSearchParams(location.search).get('mirar');
        const ruta = rutaDe(
          app,
          destino,
          destino.vistas.find((v) => v.id === id),
        );
        void navegar(mirar === null ? ruta : `${ruta}?mirar=${encodeURIComponent(mirar)}`);
      }}
    />
  );
}

/**
 * Los destinos que se fueron a otra app. Equipo › Horarios está en Calendario › Turnos
 * desde el repaso del 10-oct (0082): «horarios en un solo sitio».
 */
const SE_MUDO: Readonly<Record<string, string>> = {
  'equipo/horarios': '/calendario/turnos',
  // «Lo que deja» de las bebidas era una pestaña de la Carta hasta la Carta en cuatro (0190), y de
  // Bebidas hasta la parte 2, que lo mete en cada tipo.
  'carta/carta/bebidas': '/carta/bebidas',
  'carta/bebidas/lo-que-deja': '/carta/bebidas',
  // Canales se fue a Estook TPV › Integraciones (0190, la parte 2); su sitio es Carta online.
  'carta/canales': '/carta/carta-online',
};

/** Las vistas que cambiaron de nombre. «Todos» es «Carta» desde M10 · 2 (0104, Richi). */
const VISTA_RENOMBRADA: Readonly<Record<string, string>> = {
  'escandallos/escandallos/todos': 'carta',
};

/**
 * El ancho de la pantalla segun la forma de la app.
 *
 * No es decoracion: es lo que hace que la misma aplicacion se sienta ocho.
 * «Nada de scroll infinito» y «la ficha se abre sin tapar la lista» (B5) dependen
 * de que la lista no se coma los 1.400 px de un monitor.
 */
const ANCHO: Readonly<Record<App['forma'], string>> = {
  // Desde la experiencia (0083) la lista y el panel llenan lo que deja el menú de
  // la izquierda: el tope lo pone el esqueleto, solo para pantallas enormes. Lo que
  // no se estira es lo que se lee de corrido.
  panel: '',
  lista: '',
  // El calendario **no lleva tope**: su rejilla es el contenido.
  calendario: 'max-w-none',
};

function Dentro({
  app,
  destino,
  vista,
  alIrAVista,
}: {
  readonly app: App;
  readonly destino: Destino;
  readonly vista: Vista | undefined;
  readonly alIrAVista: (id: string) => void;
}) {
  const abrirLaRueda = usarAbrirLaRueda();
  // Las vistas que solo salen si tienen algo: cuáles lo tienen lo dice la pantalla de
  // dentro, y mientras no lo dice no sale ninguna (repaso del 9-oct y del 10-oct).
  const [conAlgo, setConAlgo] = useState<readonly string[]>([]);
  // Los botones que pone la pantalla de dentro junto al título, y si la esconde (Compras, 0199).
  const [huecoDeLosBotones, setHuecoDeLosBotones] = useState<HTMLElement | null>(null);
  const [conBotones, setConBotones] = useState<DondeVanLosBotones>(false);
  const enLinea = conBotones === 'en-linea';
  const [sinCabecera, setSinCabecera] = useState(false);
  const cabecera = useMemo<LoDeLaCabecera>(
    () => ({ hueco: huecoDeLosBotones, ponerBotones: setConBotones, esconder: setSinCabecera }),
    [huecoDeLosBotones],
  );
  // Con Estook TPV, «Cierre» pasa a «Cierres de caja» (0142, 0144): los cierra la caja y aquí se ven.
  const { yo, permisos } = usarSesion();
  const conPro = yo?.cuenta?.conEstookTpv === true;
  // Las pestañas con permiso (0145): en Negocio › Ventas, cada una para quien la puede ver.
  const lasVistas = vistasQueSeEnsenan(destino, vista?.id, conAlgo)
    .filter((v) => v.permiso === undefined || puedeVer(permisos, v.permiso))
    .map((v) =>
      conPro && app.id === 'servicio' && destino.id === 'jornada' && v.id === 'cierre'
        ? { ...v, nombre: 'Cierres de caja' }
        : v,
    );
  return (
    <div className={clases('flex w-full flex-col gap-e4 lg:gap-e5', ANCHO[app.forma])}>
      {/*
        La cabecera, en corto (la experiencia, 0083): el icono de la app, su nombre
        pequeño y **el destino**, que es donde estás de verdad. La pregunta que
        contesta cada destino ya no va debajo («poco texto»): está al pasar por
        encima de su nombre en el menú. Y las migas tampoco: en el ordenador lo dice
        la barra de arriba y en el móvil se vuelve con el logo del local.
      */}
      <header
        hidden={sinCabecera}
        className={clases(
          'gap-e3',
          enLinea ? 'flex-row flex-wrap items-center' : 'flex-col',
          sinCabecera ? 'hidden' : 'flex',
          // Con botones propios, las pestañas van debajo del título, como en su maqueta.
          conBotones !== false
            ? 'lg:flex-row lg:flex-wrap lg:items-center'
            : 'lg:flex-row lg:items-center lg:justify-between',
        )}
      >
        <div
          className={clases(
            'flex min-w-0 items-center gap-e3',
            conBotones !== false && 'lg:flex-1',
            enLinea && 'flex-1',
          )}
        >
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-grande text-white"
            style={{
              background: `linear-gradient(140deg, color-mix(in srgb, ${app.acento} 92%, white), color-mix(in srgb, ${app.acento} 72%, black))`,
              boxShadow: `0 10px 24px -12px ${app.acento}`,
            }}
          >
            <app.icono size={22} />
          </span>
          <div className="min-w-0 flex-1">
            {/* «Carta / Carta» no dice nada (0143): el nombre de la app, solo si es otro. */}
            {app.nombre !== destino.nombre && (
              <p className="text-etiqueta font-semibold text-texto-tenue">{app.nombre}</p>
            )}
            <h1
              title={destino.queContesta}
              className="truncate text-pantalla font-bold tracking-[-0.02em]"
            >
              {destino.nombre}
            </h1>
          </div>
          {/*
            En el móvil, con cinco destinos, «Apps» no cabe en la barra de abajo y se
            muda aquí (26-sep, 0051): sigue a un toque, y la rueda resalta esta app.
          */}
          {abrirLaRueda !== null && destinosConstruidos(app).length >= 5 && (
            <button
              type="button"
              onClick={abrirLaRueda}
              aria-label="Ver todas las apps"
              className="inline-flex min-h-toque shrink-0 items-center gap-e1 rounded-medio px-e2 text-secundario font-semibold lg:hidden"
              style={{ color: acentoParaTexto(app.acento) }}
            >
              <EstrellaDeLasApps size={16} />
              Apps
            </button>
          )}
        </div>

        <div ref={setHuecoDeLosBotones} className={clases(conBotones === false && 'hidden')} />

        {/* Una pestaña sola no es una elección (0143): sin otra, no se enseña. */}
        {vista !== undefined && lasVistas.length > 1 && (
          <div
            className={clases(
              'max-w-full',
              conBotones === false ? 'lg:max-w-[40rem]' : 'lg:w-full',
              enLinea && 'w-full',
            )}
          >
            <Vistas
              vistas={lasVistas}
              activa={vista.id}
              acento={app.acento}
              de={destino.nombre}
              alElegir={alIrAVista}
            />
          </div>
        )}
      </header>

      <div className="min-w-0">
        <LaCabecera.Provider value={cabecera}>
          <LasVistasConAlgo.Provider value={setConAlgo}>
            <Contenido app={app} destino={destino} vista={vista} />
          </LasVistasConAlgo.Provider>
        </LaCabecera.Provider>
      </div>
    </div>
  );
}

function Contenido({
  app,
  destino,
  vista,
}: {
  readonly app: App;
  readonly destino: Destino;
  readonly vista: Vista | undefined;
}) {
  if (app.id === 'almacen' && destino.modulo === undefined) {
    return <Almacen destino={destino.id} vista={vista?.id ?? ''} />;
  }

  // M9 · 2 (0087): el resumen con «sin ficha», las fichas y las elaboraciones. El
  // Análisis («qué ha cambiado») es M9 · 3 y cae a su cartel.
  if (app.id === 'escandallos' && destino.modulo === undefined) {
    return <Escandallos destino={destino.id} vista={vista?.id ?? ''} />;
  }

  // M9 · 1 (0086): la carta y los canales; M10 · 1 (0102), los agotados y el
  // equilibrio. Los menús y las vistas de Análisis que faltan (M10 · 2), a su cartel.
  if (app.id === 'carta' && destino.modulo === undefined && vista?.modulo === undefined) {
    return <Carta destino={destino.id} vista={vista?.id ?? ''} />;
  }

  if (app.id === 'equipo' && destino.id === 'personas') {
    return <QuienTieneAcceso vista={vista?.id ?? ''} />;
  }
  if (app.id === 'equipo' && destino.id === 'resumen') return <EquipoHoy />;
  if (app.id === 'equipo' && destino.id === 'fichajes') return <Fichajes />;
  // La Ampliación 3 · 2 (0153): las nóminas del equipo, mes a mes.
  if (app.id === 'equipo' && destino.id === 'nominas') return <LasNominas />;
  // H2 (0069): el horario, en un solo sitio desde el repaso del 10-oct (0082). Lo ve
  // todo el equipo, y quien lo publica tiene además «Montarlo».
  if (app.id === 'calendario' && destino.id === 'turnos') return <ElHorario conTitulo={false} />;
  // La Ampliación 4 (0153): Equipo (4 · 3), Personal y Propuestas (4 · 2).
  if (app.id === 'calendario' && destino.id === 'calendario' && vista?.modulo === undefined) {
    return <Calendario vista={vista?.id ?? 'personal'} />;
  }

  // El cierre es una **vista** de la jornada, e «Información» la otra: lo que se vende, que
  // sustituye a «En marcha» desde la pausa del 8-nov (0142). La caja vive en Estook TPV (T7).
  if (app.id === 'servicio' && destino.id === 'jornada' && vista?.id === 'cierre') {
    return <CierreDeCaja />;
  }
  if (app.id === 'servicio' && destino.id === 'jornada' && vista?.id === 'informacion') {
    return <Informacion />;
  }
  if (app.id === 'servicio' && destino.id === 'empleados') return <Empleados />;
  // El APPCC (0236): va en todos los planes, también en el de gestión.
  if (app.id === 'servicio' && destino.id === 'appcc') {
    return <Appcc vista={vista?.id ?? 'hoy'} />;
  }
  // La Ampliación 5 · 2 (0153): las reservas del día y la web de reservas del local.
  if (app.id === 'servicio' && destino.id === 'reservas') return <Reservas />;
  // Negocio › Ventas en tres (0145): los cobros uno a uno, lo emitido con su estado ante Hacienda
  // (T6 · 2 · 1, 0136; antes en Servicio) y el Resumen.
  if (app.id === 'negocio' && destino.id === 'ventas' && vista?.id === 'cobros') {
    return <LosCobros />;
  }
  // M20 · 1 (0149): lo cobrado plato a plato, con lo que costó el día que se vendió.
  if (app.id === 'negocio' && destino.id === 'ventas' && vista?.id === 'por-producto') {
    return <PorProducto />;
  }
  if (app.id === 'negocio' && destino.id === 'ventas' && vista?.id === 'tickets-y-facturas') {
    return <TicketsYFacturas />;
  }
  if (app.id === 'negocio' && destino.id === 'ventas') return <Ventas />;
  // El plan de gestión (0232): de lo que se vende, cuánto se va; y lo emitido con un plan de antes.
  if (app.id === 'cuentas' && destino.id === 'tickets-y-facturas') return <TicketsYFacturas />;
  if (app.id === 'cuentas') return <Cuentas />;
  // R2 (0053): Tu día, Tu semana y Tu mes, y la nota en Google.
  if (app.id === 'negocio' && destino.id === 'informes') {
    return <Informes vista={vista?.id ?? 'dia'} />;
  }
  if (app.id === 'negocio' && destino.id === 'resenas') return <Resenas />;

  /*
    Delivery tiene pantalla **aunque su destino lleve módulo**, y no es una
    excepción a la regla: la regla dice que un destino sin construir **no ocupa
    posición en la barra de abajo**, y este no la ocupa. Lo que sí tiene es un
    sitio al que llegar desde el menú lateral, con los canales dichos por su
    nombre, porque «¿y los pedidos de Uber Eats?» es una pregunta que hoy no tenía
    respuesta en ninguna parte de la aplicación.
  */
  if (app.id === 'servicio' && destino.id === 'delivery') return <Delivery />;

  // Una vista que falta dentro de un destino construido: se dice **de esa
  // vista**, no de la app entera. Antes todo lo que faltaba se contaba igual, y
  // «Carta · Análisis: todavía no tengo datos» no distingue entre una app sin
  // construir y una vista suelta que llega después.
  const faltaLaVista = vista !== undefined && vista.modulo !== undefined;
  const nombre = faltaLaVista ? `${destino.nombre} · ${vista.nombre}` : destino.nombre;
  const modulo = (faltaLaVista ? vista.modulo : destino.modulo) ?? '';

  return (
    <Tarjeta acento={app.acento} titulo={nombre}>
      <TodaviaNo
        que={`${app.nombre} · ${nombre}`}
        queHabra={destino.queContesta}
        modulo={modulo === '' ? 'su módulo' : comoSeLlamaElModulo(modulo)}
      />
    </Tarjeta>
  );
}
