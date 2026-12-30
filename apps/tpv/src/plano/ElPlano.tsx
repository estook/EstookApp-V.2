import { useEffect, useRef, useState, type ReactNode } from 'react';
import { elNombreDelPase } from '@estook/dominio';
import { puedeEditar } from '@estook/permisos';
import { usarSesion } from '../sesion/Sesion.tsx';
import { CosaEnElPlano } from './dibujo.tsx';
import { ALTO_DEL_LIENZO, ANCHO_DEL_LIENZO, elEncaje, type Encaje } from './elLienzo.ts';
import {
  Aviso,
  Boton,
  Cargando,
  EstadoVacio,
  ErrorEnCristiano,
  Hoja,
  usarMedia,
  usarElReloj,
} from '@estook/ui';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { usarLaVista } from '../ganchos/usarLaVista.ts';
import {
  FalloDeLaSala,
  usarAcciones,
  usarAlSegundo,
  usarDejarLibre,
  usarElPlano,
  usarLaCarta,
} from '../ganchos/usarLaSala.ts';
import { usarMandarPorDetras } from '../ganchos/usarLosEnvios.ts';
import type { CuentaEnElPlano, MesaDelPlano } from '../datos/tipos.ts';
import { irA, irALaMesa } from '../navegar.ts';
import { LaColumnaAhora, cuantoPideAhora, losDeOtroDia } from './LaColumnaAhora.tsx';
import { SinCerrarDeOtroDia } from './SinCerrarDeOtroDia.tsx';
import { LOS_COLORES_DE_LA_SALA } from './losColores.ts';
import { lasHorasParaRevisar, MINUTOS_PARA_REVISAR } from '../logica/comoVaLaMesa.ts';
import { DORADO } from '../mesa/Pagado.tsx';
import { usarLasReservas } from '../ganchos/usarLasReservas.ts';
import { laReservaDeLaMesa } from '../reservas/logica.ts';
import { AbrirMesa } from './AbrirMesa.tsx';
import { LaVentanaDeLaMesa, type PasoDeLaMesa } from '../mesa/OpcionesDeLaMesa.tsx';
import { MesaEnElPlano } from './MesaEnElPlano.tsx';
import { IconoAvisos, IconoBien, IconoLocal, IconoRejilla } from '@estook/iconos';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { ponerSoloMias, usarSoloMias } from '../ganchos/usarElFiltroMias.ts';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import { Avatar } from '../inicio/Avatar.tsx';

/**
 * **Las mesas en servicio** (T2 · La sala, maqueta 8; Anexo 11.8): las salas en pestañas,
 * **todas las mesas a la vista de todos**, cada una con cómo va y las iniciales de su
 * camarero, y arriba lo que toca marchar con su botón. Tocar una mesa libre la abre; una
 * ocupada, sus opciones.
 *
 * **Todas · Mías**, a un toque: el aparato recuerda el último, y el móvil de un camarero
 * empieza en «Mías». En la tablet y en la caja, **el plano como se dibujó** en el TPV, con
 * su barra y sus paredes; en el móvil, **una cuadrícula de tres en fila**, en el orden de
 * sus nombres: un plano dibujado no cabe en una mano.
 *
 * **Es la entrada del TPV** (la entrada nueva, 26-oct), y **el plano cabe entero**: se encoge o
 * se estira hasta llenar lo que queda de pantalla, sin barras de desplazamiento. «Editar sala»
 * está en el engranaje, en «La sala y las mesas».
 */

/**
 * Sin sala dibujada: quien puede dibujarla empieza ahí, con «Dibujar la sala». **Lo de llevar ya no es
 * una zona de la sala** (M29 · 1 · 1, 0181): tiene su tablero, «Para llevar», y lo de barra se vende en
 * la venta rápida.
 */
const SIN_SALA = 'sin_sala';

/** Por dónde se abre una cuenta desde el plano o desde «Ahora». */
interface ComoSeAbre {
  readonly paso: PasoDeLaMesa;
  readonly pendienteId: string | null;
  readonly anular: boolean;
}

const ENTERA: ComoSeAbre = { paso: 'mesa', pendienteId: null, anular: false };

/** «1», «2», «10»: en el orden en que se cuentan, no en el de las letras. */
function porSuNombre(a: { readonly nombre: string }, b: { readonly nombre: string }): number {
  return a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
}

export function ElPlano() {
  const conectado = usarAlSegundo();
  const plano = usarElPlano(conectado);
  // La botonera se lee ya desde el plano, y se guarda: **sin internet se pide igual** aunque
  // aún no se hubiera abierto ninguna mesa en este aparato (T5 · 2 · 1).
  usarLaCarta();
  const ejecutar = usarAcciones();
  const dejarLibre = usarDejarLibre();
  const porDetras = usarMandarPorDetras();
  const { vaPorDetras } = porDetras;
  const { aparato, yo } = usarSesion();
  // En el PC, la mesa tocada se abre en la columna de la derecha (0148); «Ahora» va ahí desde la
  // tablet apaisada (0162), y en la de pie, en su botón.
  const ancho = usarMedia('(min-width: 1280px)');
  const conColumna = usarMedia('(min-width: 1024px)');
  const esTablet = usarMedia('(min-width: 768px)');
  // En el móvil, «Sala» o «Ahora»: empieza en «Sala» (Richi, 19-dic, 0199), y «Ahora» lleva su número
  // aunque no se esté en ella. Al volver de una mesa sigue en la que estaba.
  const [pestana, setPestanaAqui] = useState<'ahora' | 'mesas'>(() => laPestanaDelMovil);
  const setPestana = (nueva: 'ahora' | 'mesas') => {
    laPestanaDelMovil = nueva;
    setPestanaAqui(nueva);
  };
  const [vista, ponerLaVista] = usarLaVista();
  const [conAhora, setConAhora] = useState(false);
  const [zonaElegida, setZonaElegida] = useState<string | null>(null);
  const soloMias = usarSoloMias(aparato.esPersonal);
  const [abriendo, setAbriendo] = useState<MesaDelPlano | null>(null);
  // Las reservas de hoy (la Ampliación 5 · 1, 0153): cada mesa libre con reserva lleva su hora.
  const reservas = usarLasReservas();
  // En vivo (0171): la hora de las reservas cambia en el minuto en punto.
  const ahora = usarElReloj(60_000);
  const deLaMesa = (m: MesaDelPlano) =>
    reservas.data?.encendidas === true
      ? laReservaDeLaMesa(reservas.data.reservas, m.id, ahora, reservas.data.liberarTras)
      : null;
  // Una reserva de dos mesas juntas, ya sentada en una: la otra va «con» ella, no libre.
  const juntaCon = (m: MesaDelPlano): string | null => {
    if (m.cuenta !== null || reservas.data?.encendidas !== true) return null;
    const sentada = reservas.data.reservas.find(
      (r) => r.estado === 'sentada' && r.cuentaId !== null && r.mesas.some((x) => x.id === m.id),
    );
    if (sentada === undefined) return null;
    const conLa = (plano.data?.zonas ?? [])
      .flatMap((z) => z.mesas)
      .find((x) => x.id !== m.id && x.cuenta?.cuentaId === sentada.cuentaId);
    return conLa?.nombre ?? null;
  };
  const [opciones, setLasOpciones] = useState<string | null>(null);
  /** Por dónde se abre la cuenta tocada: entera, o derecho a cobrarla o a anularla (0260). */
  const [comoSeAbre, setComoSeAbre] = useState<ComoSeAbre>(ENTERA);
  const abrirLa = (cuentaId: string, como: ComoSeAbre = ENTERA) => {
    setComoSeAbre(como);
    setLasOpciones(cuentaId);
  };
  const setOpciones = (cuentaId: string | null) => {
    setComoSeAbre(ENTERA);
    setLasOpciones(cuentaId);
  };
  const [verLosDeOtroDia, setVerLosDeOtroDia] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);

  if (plano.isLoading) {
    return (
      <main className="flex min-h-pantalla items-center justify-center bg-fondo">
        <Cargando que="el plano" />
      </main>
    );
  }
  if (plano.data === undefined) {
    return (
      <main className="flex min-h-pantalla items-center justify-center bg-fondo p-e5">
        {plano.error instanceof FalloDeLaSala ? (
          <ErrorEnCristiano error={plano.error.error} />
        ) : (
          <Aviso tono="mal" titulo="No llegamos al plano">
            Puede ser la conexión. Se vuelve a probar solo.
          </Aviso>
        )}
      </main>
    );
  }

  const datos = plano.data;
  const zonas = datos.zonas.filter((z) => z.mesas.length > 0 || z.cosas.length > 0);
  const zona = zonas.find((z) => z.id === zonaElegida)?.id ?? zonas[0]?.id ?? SIN_SALA;
  const deLaZona = zonas.find((z) => z.id === zona);
  const filtrar = (m: MesaDelPlano) => !soloMias || m.cuenta?.esMia === true;
  const abiertas = [
    // La 2 antes que la 10, también en «Ahora» (23-dic): la API las da por letras.
    ...datos.zonas.flatMap((z) =>
      [...z.mesas].sort(porSuNombre).flatMap((m) => (m.cuenta === null ? [] : [m.cuenta])),
    ),
    ...datos.sinMesa,
  ];
  const mias = abiertas.filter((c) => c.esMia).length;
  const comensales = abiertas.reduce((n, c) => n + (c.personas ?? 0), 0);
  const laCuenta = (cuentaId: string): CuentaEnElPlano | undefined =>
    abiertas.find((c) => c.cuentaId === cuentaId);

  async function marchar(cuentaId: string, pase: number) {
    setFallo(null);
    if (vaPorDetras(cuentaId)) {
      porDetras.marchar(cuentaId, laCuenta(cuentaId)?.titulo ?? 'Una mesa', pase);
      return;
    }
    const hecho = await ejecutar('marchar', { cuenta_id: cuentaId, pase }, undefined, {
      que: `${laCuenta(cuentaId)?.titulo ?? 'Una mesa'} · marchar ${elNombreDelPase(pase)}`,
      cuentaId,
      respuesta: { pase },
    });
    if (!hecho.ok) setFallo(hecho.error);
  }

  /**
   * «Entregado» (0186): la venta rápida pagada, ya en manos del cliente, se cierra. Con
   * `entregar_el_pedido` (0187), que no pide servir las bebidas una a una. Aquí sale cuando la cocina
   * ya lo tachó todo; si no, el servidor lo dice.
   */
  async function entregar(cuentaId: string, aunqueLaCocinaNoAcabe = false) {
    setFallo(null);
    const hecho = await ejecutar(
      'entregar_el_pedido',
      {
        cuenta_id: cuentaId,
        ...(aunqueLaCocinaNoAcabe ? { aunque_la_cocina_no_haya_acabado: true } : {}),
      },
      undefined,
      undefined,
      'nada',
    );
    if (hecho.ok) await dejarLibre(cuentaId);
    else setFallo(hecho.error);
  }

  const filtradas = abiertas.filter((c) => !soloMias || c.esMia);
  const pideAhora = cuantoPideAhora(datos, filtradas, aparato.funcion === 'caja');
  // Los minutos de «A revisar» del local (0170); una API de antes no los dice: 2 h 30.
  const revisar = datos.minutosParaRevisar ?? MINUTOS_PARA_REVISAR;
  const totalDeMesas = datos.zonas.reduce((n, z) => n + z.mesas.length, 0);
  const mesasAbiertas = datos.zonas.reduce(
    (n, z) => n + z.mesas.filter((m) => m.cuenta !== null).length,
    0,
  );
  const alTocarLaMesa = (m: MesaDelPlano) => {
    if (m.cuenta === null) setAbriendo(m);
    else setOpciones(m.cuenta.cuentaId);
  };
  const laColumna = (conCabecera: boolean) => (
    <LaColumnaAhora
      plano={datos}
      abiertas={filtradas}
      conCabecera={conCabecera}
      conFiltro={esTablet}
      alCobrar={(cuentaId, pendienteId) => {
        setConAhora(false);
        abrirLa(cuentaId, { ...ENTERA, paso: 'cobrar', pendienteId });
      }}
      alVerLosDeOtroDia={() => {
        setConAhora(false);
        setVerLosDeOtroDia(true);
      }}
      alMarchar={(cuentaId, pase) => {
        void marchar(cuentaId, pase);
      }}
      alAbrir={(cuentaId) => {
        setConAhora(false);
        setOpciones(cuentaId);
      }}
      alTomarNota={(cuentaId) => {
        setConAhora(false);
        irALaMesa(cuentaId);
      }}
      alEntregar={(cuentaId) => {
        void entregar(cuentaId);
      }}
    />
  );
  const lasZonas = (enElMovil: boolean) => (
    <nav
      aria-label="Zonas"
      className={[
        'vidrio flex min-w-0 gap-1 overflow-x-auto rounded-[14px] p-1',
        enElMovil ? 'w-full' : 'shrink-0',
      ].join(' ')}
    >
      {zonas.length === 0 && datos.puedeDibujar && (
        <BotonDeZona
          puesto
          lleno={enElMovil}
          onClick={() => {
            setZonaElegida(null);
          }}
        >
          Sala
        </BotonDeZona>
      )}
      {zonas.map((z) => (
        <BotonDeZona
          key={z.id}
          puesto={zona === z.id}
          lleno={enElMovil}
          cuantas={z.mesas.filter((m) => m.cuenta !== null).length}
          onClick={() => {
            setZonaElegida(z.id);
          }}
        >
          {z.nombre}
        </BotonDeZona>
      ))}
    </nav>
  );
  const mesasDeLaZona =
    deLaZona === undefined ? [] : [...deLaZona.mesas].sort(porSuNombre).filter(filtrar);
  // **Las mesas, todas iguales y numeradas** (Richi, 4-dic): en el móvil siempre, y en el PC y la
  // tablet con «Mesas». Las de otro camarero, con «Mías» puesto, ni salen.
  const lasMesasIguales = (
    <div className="grid grid-cols-3 gap-e3 md:grid-cols-[repeat(auto-fill,minmax(8.25rem,1fr))]">
      {mesasDeLaZona.map((m) => (
        <MesaEnElPlano
          key={m.id}
          mesa={m}
          reserva={deLaMesa(m)}
          juntaCon={juntaCon(m)}
          enElPlano={false}
          elegida={ancho && opciones !== null && m.cuenta?.cuentaId === opciones}
          minutosParaRevisar={revisar}
          alTocar={() => {
            alTocarLaMesa(m);
          }}
        />
      ))}
    </div>
  );
  const lasFranjas = (
    <>
      {fallo !== null && (
        <div className="mx-e3 mt-e3">
          <ErrorEnCristiano error={fallo} />
        </div>
      )}
    </>
  );

  const viejos = losDeOtroDia(datos);
  const losModales = (
    <>
      {verLosDeOtroDia && viejos.length > 0 && (
        <SinCerrarDeOtroDia
          cuentas={viejos}
          cobra={puedeEditar(yo.permisos, 'accion.cobrar')}
          anula={puedeEditar(yo.permisos, 'accion.quitar_de_cocina')}
          alCobrar={(cuentaId) => {
            setVerLosDeOtroDia(false);
            abrirLa(cuentaId, { ...ENTERA, paso: 'cobrar' });
          }}
          alAnular={(cuentaId) => {
            setVerLosDeOtroDia(false);
            abrirLa(cuentaId, { ...ENTERA, anular: true });
          }}
          alEntregar={(cuentaId) => {
            void entregar(cuentaId, true);
          }}
          alVer={(cuentaId) => {
            setVerLosDeOtroDia(false);
            abrirLa(cuentaId);
          }}
          alCerrar={() => {
            setVerLosDeOtroDia(false);
          }}
        />
      )}
      {abriendo !== null && (
        <AbrirMesa
          key={abriendo.id}
          mesa={abriendo}
          reserva={deLaMesa(abriendo)}
          otraLibre={
            datos.zonas
              .flatMap((z) => z.mesas)
              .filter(
                (m) =>
                  m.id !== abriendo.id &&
                  m.cuenta === null &&
                  m.forma !== 'taburete' &&
                  m.plazas >= Math.min(abriendo.plazas, 2) &&
                  deLaMesa(m) === null,
              )
              .sort((a, b) => a.plazas - b.plazas || porSuNombre(a, b))[0] ?? null
          }
          alIrAOtra={(m) => {
            setAbriendo(m);
          }}
          alCerrar={() => {
            setAbriendo(null);
          }}
        />
      )}
      {opciones !== null && !ancho && (
        <LaVentanaDeLaMesa
          key={`${opciones}-${comoSeAbre.paso}`}
          cuenta={laCuenta(opciones)}
          plano={datos}
          empiezaEn={comoSeAbre.paso}
          elQueSeCobra={comoSeAbre.pendienteId}
          paraAnular={comoSeAbre.anular}
          alCerrar={() => {
            setOpciones(null);
          }}
          alAbrir={() => {
            irALaMesa(opciones);
          }}
        />
      )}
    </>
  );

  // ─── El móvil: «Sala | Ahora», las mesas de tres en fila ──────────────────────
  if (!esTablet) {
    return (
      <div className="fondo-con-luz flex overflow-x-clip min-h-pantalla flex-col text-texto">
        <LaBarraDeArriba titulo="Sala" />
        {lasFranjas}
        <main className="flex flex-1 flex-col px-e3 pt-e3">
          {deLaZona === undefined ? (
            // Sin sala dibujada, ni «Sala» ni «Ahora»: lo primero es dibujarla.
            <SinPlano puedeDibujar={datos.puedeDibujar} />
          ) : (
            <>
              <div className="mb-e3 flex items-center gap-e2">
                <div
                  role="tablist"
                  aria-label="La sala"
                  className="vidrio flex flex-1 rounded-[15px] p-1"
                >
                  {(
                    [
                      ['mesas', 'Sala', null],
                      ['ahora', 'Ahora', pideAhora],
                    ] as const
                  ).map(([id, texto, n]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={pestana === id}
                      onClick={() => {
                        setPestana(id);
                      }}
                      className={[
                        'flex h-10 flex-1 items-center justify-center gap-[6px] rounded-[11px] letra-[14px] font-bold',
                        pestana === id ? 'bg-texto text-[var(--color-fondo)]' : 'text-texto-suave',
                      ].join(' ')}
                    >
                      {texto}
                      {n !== null && n > 0 && (
                        <span className="letra-[11.5px] font-extrabold opacity-80">{n}</span>
                      )}
                    </button>
                  ))}
                </div>
                <BotonMias soloMias={soloMias} mias={mias} enElMovil alCambiar={ponerSoloMias} />
              </div>
              {pestana === 'ahora' ? (
                <div className="vidrio -mx-[2px] flex flex-col rounded-[22px] py-e2">
                  {laColumna(false)}
                </div>
              ) : (
                <>
                  <div className="mb-e3">{lasZonas(true)}</div>
                  {lasMesasIguales}
                  <LaLeyendaPlegada revisar={revisar} />
                </>
              )}
            </>
          )}
        </main>
        <LaBarraDeAbajo />
        {losModales}
      </div>
    );
  }

  // ─── La tablet y el PC: zonas, «Plano | Mesas», el plano y «Ahora» a la derecha ───
  return (
    <div className="fondo-con-luz flex h-pantalla flex-col text-texto">
      <LaBarraDeArriba />
      {lasFranjas}

      {/* Lo de encima del plano: las zonas, cómo se ve, cuántas y «Mías». */}
      <div className="mx-e3 mt-e3 flex min-h-[3.25rem] flex-wrap items-center gap-e3">
        {lasZonas(false)}
        {deLaZona !== undefined && (
          <div
            role="radiogroup"
            aria-label="Cómo se ve la sala"
            className="vidrio flex gap-[2px] rounded-[14px] p-1"
          >
            {(
              [
                ['plano', 'Plano', IconoLocal, 'El plano del local'],
                ['mesas', 'Mesas', IconoRejilla, 'Todas las mesas iguales'],
              ] as const
            ).map(([id, texto, Dibujo, titulo]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={vista === id}
                title={titulo}
                onClick={() => {
                  ponerLaVista(id);
                }}
                className={[
                  'flex h-10 items-center gap-[6px] rounded-[10px] px-e3 letra-[13.5px] font-bold',
                  vista === id ? 'vidrio-firme text-texto' : 'text-texto-suave',
                ].join(' ')}
              >
                <Dibujo size={17} aria-hidden />
                <span className="max-lg:sr-only">{texto}</span>
              </button>
            ))}
          </div>
        )}
        <Dato
          // Solo las mesas (23-dic): con dos ventas de barra decía «15 de 20» habiendo 13 ocupadas.
          cifra={String(totalDeMesas > 0 ? mesasAbiertas : datos.sinMesa.length)}
          de={totalDeMesas > 0 ? String(totalDeMesas) : null}
          texto="Abiertas"
        />
        <Dato cifra={String(comensales)} de={null} texto="Comensales" />
        <span aria-hidden className="flex-1" />
        <BotonMias soloMias={soloMias} mias={mias} enElMovil={false} alCambiar={ponerSoloMias} />
        <span className="flex items-center gap-e2 whitespace-nowrap px-[6px] letra-[13px] font-semibold text-texto-tenue max-lg:hidden">
          <span
            aria-hidden
            className={[
              'size-2 rounded-redondo',
              conectado
                ? 'bg-bien shadow-[0_0_0_3px_var(--color-bien-suave)]'
                : 'bg-[var(--linea-vidrio-fuerte)]',
            ].join(' ')}
          />
          {conectado ? 'En línea' : 'Cada pocos segundos'}
        </span>
        {!conColumna && (
          <button
            type="button"
            onClick={() => {
              setConAhora(true);
            }}
            className="flex h-11 shrink-0 items-center gap-e2 rounded-[13px] px-e3 font-bold boton-naranja"
          >
            <IconoAvisos size={18} aria-hidden />
            Ahora
            {pideAhora > 0 && (
              <span className="rounded-redondo bg-[#1a0d00] px-e2 text-etiqueta text-naranja">
                {pideAhora}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="mx-e3 mb-e3 mt-e3 flex min-h-0 flex-1 gap-e3">
        <div className="flex min-w-0 flex-1 flex-col gap-[10px]">
          <main
            aria-label="La sala"
            className="vidrio relative min-h-0 flex-1 overflow-hidden rounded-[24px]"
          >
            {deLaZona === undefined ? (
              <div className="absolute inset-0 overflow-y-auto p-e4">
                <SinPlano puedeDibujar={datos.puedeDibujar} />
              </div>
            ) : vista === 'plano' ? (
              <>
                <ElLienzo>
                  {deLaZona.cosas.map((c) => (
                    <CosaEnElPlano key={c.id} cosa={c} />
                  ))}
                  {deLaZona.mesas.filter(filtrar).map((m) => (
                    <MesaEnElPlano
                      key={m.id}
                      mesa={m}
                      reserva={deLaMesa(m)}
                      juntaCon={juntaCon(m)}
                      enElPlano
                      elegida={ancho && opciones !== null && m.cuenta?.cuentaId === opciones}
                      minutosParaRevisar={revisar}
                      alTocar={() => {
                        alTocarLaMesa(m);
                      }}
                    />
                  ))}
                </ElLienzo>
              </>
            ) : (
              <div className="absolute inset-0 overflow-y-auto p-e4">{lasMesasIguales}</div>
            )}
          </main>
          <LaLeyenda centrada={false} revisar={revisar} />
        </div>

        {/* **A la derecha** (0148, 0162): «Ahora», o la mesa tocada en el PC ancho. */}
        {conColumna && (
          <aside
            aria-label={opciones !== null && ancho ? 'La mesa' : 'Ahora'}
            className="vidrio flex w-[max(18.75rem,calc(18.75rem*var(--escala)))] shrink-0 flex-col overflow-hidden rounded-[24px] xl:w-[max(22.5rem,calc(22.5rem*var(--escala)))]"
          >
            {opciones !== null && ancho ? (
              <LaVentanaDeLaMesa
                key={`${opciones}-${comoSeAbre.paso}`}
                cuenta={laCuenta(opciones)}
                plano={datos}
                empiezaEn={comoSeAbre.paso}
                elQueSeCobra={comoSeAbre.pendienteId}
                paraAnular={comoSeAbre.anular}
                enLinea
                alCerrar={() => {
                  setOpciones(null);
                }}
                alAbrir={() => {
                  irALaMesa(opciones);
                }}
              />
            ) : (
              laColumna(true)
            )}
          </aside>
        )}
      </div>

      {!conColumna && (
        <Hoja
          abierta={conAhora}
          ajustada
          alCerrar={() => {
            setConAhora(false);
          }}
          titulo="Ahora"
        >
          {laColumna(false)}
        </Hoja>
      )}
      {losModales}
    </div>
  );
}

function BotonDeZona({
  puesto,
  cuantas,
  lleno = false,
  onClick,
  children,
}: {
  readonly puesto: boolean;
  /** Las mesas abiertas de la zona: se ve dónde hay jaleo sin entrar. */
  readonly cuantas?: number;
  /** En el móvil, las zonas se reparten el ancho. */
  readonly lleno?: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={puesto}
      onClick={onClick}
      className={[
        'flex h-10 shrink-0 items-center justify-center gap-e2 whitespace-nowrap rounded-[10px] px-[14px] letra-[14px] font-bold',
        lleno ? 'flex-1' : '',
        puesto ? 'bg-texto text-[var(--color-fondo)]' : 'text-texto-suave',
      ].join(' ')}
    >
      {children}
      {cuantas !== undefined && (
        <span
          aria-label={cuantas === 1 ? '1 abierta' : `${String(cuantas)} abiertas`}
          className="letra-[12px] font-extrabold opacity-75"
        >
          {cuantas}
        </span>
      )}
    </button>
  );
}

/**
 * «Mías», un solo botón que se pulsa y se suelta (0131): con mis iniciales en su círculo. Puesto,
 * solo se ven las mías, y se ve naranja con su ✓. En el móvil, la palabra (Richi, 6-dic: el círculo
 * solo, con mis iniciales, se confundía con el de arriba y no se veía si estaba puesto).
 */
function BotonMias({
  soloMias,
  mias,
  enElMovil,
  alCambiar,
}: {
  readonly soloMias: boolean;
  readonly mias: number;
  readonly enElMovil: boolean;
  readonly alCambiar: (mias: boolean) => void;
}) {
  const { yo } = usarSesion();
  return (
    <button
      type="button"
      aria-pressed={soloMias}
      title="Solo las mías"
      onClick={() => {
        alCambiar(!soloMias);
      }}
      className={[
        'flex shrink-0 items-center whitespace-nowrap font-bold',
        enElMovil
          ? 'h-[3.125rem] justify-center gap-[6px] rounded-[15px] px-[14px] letra-[14px]'
          : 'h-11 gap-e2 rounded-[13px] pl-[6px] pr-e3 letra-[14px]',
        soloMias ? 'elegido-naranja' : enElMovil ? 'vidrio text-texto-suave' : 'relieve',
      ].join(' ')}
    >
      {enElMovil ? (
        soloMias && <IconoBien size={17} strokeWidth={2.6} aria-hidden />
      ) : (
        <Avatar nombre={yo.nombre} lado={30} />
      )}
      {mias > 0 ? `Mías · ${String(mias)}` : 'Mías'}
      {!enElMovil && soloMias && <IconoBien size={16} strokeWidth={2.6} aria-hidden />}
    </button>
  );
}

/** Una cifra de la sala: «12 de 20 abiertas», «38 comensales». */
function Dato({
  cifra,
  de,
  texto,
}: {
  readonly cifra: string;
  readonly de: string | null;
  readonly texto: string;
}) {
  return (
    <div className="flex h-11 flex-col justify-center border-l border-[var(--linea-vidrio-fuerte)] px-e3 max-md:hidden">
      <b className="whitespace-nowrap letra-[17px] font-extrabold leading-tight tabular-nums">
        {cifra}
        {de !== null && <span className="letra-[13px] font-bold text-texto-tenue"> de {de}</span>}
      </b>
      <small className="whitespace-nowrap letra-[12px] font-semibold text-texto-tenue">
        {texto}
      </small>
    </div>
  );
}

/** La leyenda de los colores, pequeña y fuera del plano (0148, 0162). */
/**
 * **En el móvil, la leyenda plegada** (Richi, 6-dic: «para ver el mapa de mesas mejor»): debajo de
 * las mesas, un toque la abre. Los colores se aprenden en dos días; luego solo ocupa sitio.
 */
function LaLeyendaPlegada({ revisar }: { readonly revisar: number }) {
  return (
    <details className="group mb-e2 mt-e3">
      <summary className="mx-auto flex h-9 w-fit cursor-pointer list-none items-center gap-[6px] rounded-[11px] px-[12px] letra-[13px] font-semibold text-texto-suave [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="flex gap-[3px]">
          {LOS_COLORES_DE_LA_SALA.slice(1, 5).map((c) => (
            <span key={c.nombre} className={['size-[9px] rounded-[3px]', c.fondo].join(' ')} />
          ))}
        </span>
        <span className="group-open:hidden">Qué es cada color</span>
        <span className="hidden group-open:inline">Ocultar los colores</span>
      </summary>
      <LaLeyenda centrada revisar={revisar} />
    </details>
  );
}

function LaLeyenda({
  centrada,
  revisar,
}: {
  readonly centrada: boolean;
  /** Los minutos de «A revisar» del local (0170): «Más de 2 h 30». */
  readonly revisar: number;
}) {
  return (
    <ul
      aria-label="Los colores de las mesas"
      className={[
        'flex flex-wrap items-center gap-x-[16px] gap-y-[6px] px-[10px] py-1 letra-[13px] font-semibold text-texto-suave max-lg:letra-[12px]',
        centrada ? 'mt-e3 justify-center' : '',
      ].join(' ')}
    >
      {LOS_COLORES_DE_LA_SALA.map((c) => (
        <li key={c.nombre} className="flex items-center gap-[7px] whitespace-nowrap">
          <span aria-hidden className={['size-3 rounded-[4px]', c.fondo].join(' ')} />
          {c.nombre}
        </li>
      ))}
      {/* **Lo que no es un color, también** (0169; Richi, 7-dic: «mira la tabla de colores»): lo que
          lleva la mesa encima de su color, para que nada de lo que se ve quede sin explicar. */}
      <li className="flex items-center gap-[7px] whitespace-nowrap">
        <span
          aria-hidden
          style={DORADO}
          className="rounded-redondo px-[5px] letra-[9px] font-extrabold leading-[14px]"
        >
          Pagada
        </span>
        Pagada, sigue abierta
      </li>
      <li className="flex items-center gap-[7px] whitespace-nowrap">
        <span
          aria-hidden
          className="rounded-redondo bg-mesa-cuenta px-[5px] letra-[9px] font-extrabold leading-[14px] text-sobre-mesa-cuenta"
        >
          Cuenta
        </span>
        Cuenta pedida, queda por servir
      </li>
      <li className="flex items-center gap-[7px] whitespace-nowrap">
        <span aria-hidden className="size-3 rounded-[4px] border-2 border-dashed border-mal" />
        Más de {lasHorasParaRevisar(revisar)}
      </li>
      <li className="flex items-center gap-[7px] whitespace-nowrap">
        <span
          aria-hidden
          className="grid size-[15px] place-items-center rounded-redondo bg-white text-[#15803d] shadow-sm"
        >
          <IconoAvisos size={10} strokeWidth={2.6} />
        </span>
        Acaba de salir
      </li>
    </ul>
  );
}

/**
 * **El plano, entero y a escala: una copia literal del editor** (Richi, 7-dic: «tiene que ser una
 * copia literal, ya te lo había dicho tres veces»). Se dibuja en 1000 por 625, como el editor, y se
 * encoge de una pieza hasta que cabe, centrado; cada cosa, en su tanto por ciento (elLienzo.ts). El
 * suelo de puntos va del tamaño de la sala, como en el editor: lo que sobra del hueco queda fuera.
 */
function ElLienzo({ children }: { readonly children: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const [encaje, setEncaje] = useState<Encaje | null>(null);
  useEffect(() => {
    const el = caja.current;
    if (el === null) return undefined;
    const medir = () => {
      setEncaje(elEncaje(el.clientWidth, el.clientHeight));
    };
    medir();
    const mirar = new ResizeObserver(medir);
    mirar.observe(el);
    return () => {
      mirar.disconnect();
    };
  }, []);
  return (
    <div ref={caja} aria-label="El plano" className="absolute inset-[14px]">
      {encaje !== null && (
        <>
          {/* El suelo de la sala, como el del editor: del tamaño de la sala, con su esquina. */}
          <div
            aria-hidden
            className="papel-del-plano pointer-events-none absolute rounded-[22px] border border-[var(--linea-vidrio)]"
            style={{
              left: encaje.x,
              top: encaje.y,
              width: ANCHO_DEL_LIENZO * encaje.escala,
              height: ALTO_DEL_LIENZO * encaje.escala,
            }}
          />
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: ANCHO_DEL_LIENZO,
              height: ALTO_DEL_LIENZO,
              transform: `translate(${String(encaje.x)}px, ${String(encaje.y)}px) scale(${String(encaje.escala)})`,
            }}
          >
            {children}
          </div>
        </>
      )}
    </div>
  );
}

/** La pestaña del móvil mientras la app está abierta: al recargar, otra vez «Sala» (0199). */
let laPestanaDelMovil: 'ahora' | 'mesas' = 'mesas';

function SinPlano({ puedeDibujar }: { readonly puedeDibujar: boolean }) {
  return (
    <div className="rounded-mayor bg-superficie">
      {puedeDibujar ? (
        <EstadoVacio
          titulo="Tu sala aún no tiene mesas"
          frase="Dibújala aquí mismo, a ojo: empieza con una plantilla de tu tipo de local o con la sala vacía. Mientras, puedes vender en la venta rápida."
          dibujo="local"
          accion={
            <Boton
              tono="principal"
              onClick={() => {
                irA('sala/editar');
              }}
            >
              Dibujar la sala
            </Boton>
          }
        />
      ) : (
        <EstadoVacio
          titulo="Tu sala aún no tiene mesas"
          frase="La dibuja quien lleva el local, en la caja o en la tablet: Editar sala. Mientras, puedes vender en la venta rápida."
          dibujo="local"
          sinAccionPorque="La sala la dibuja quien lleva el local."
        />
      )}
    </div>
  );
}
