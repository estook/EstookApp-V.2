import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { crearCliente } from '@estook/cliente-api';
import {
  elTextoSobreElColor,
  type FraseDeLaTienda,
  laLenguaDelCliente,
  laPuertaDe,
  type LenguaDeLaCarta,
} from '@estook/dominio';
import { AlgoRaro } from '@estook/ui/algo-raro';
import { ElegirElPlato } from './ElegirElPlato.tsx';
import { ElPedidoEnMarcha } from './ElPedidoEnMarcha.tsx';
import { LaCartaDePedir } from './LaCartaDePedir.tsx';
import { MiPedido } from './MiPedido.tsx';
import { SIN_DATOS, TuPedido, type LosDatos } from './TuPedido.tsx';
import {
  anadir,
  cuantasUnidades,
  elCarritoDeAhora,
  guardarElCarrito,
  guardarElEnMarcha,
  guardarLoQuePaga,
  guardarLaLengua,
  guardarMiPedido,
  leerElCarrito,
  leerElEnMarcha,
  leerLoQuePaga,
  leerLaLengua,
  leerMiPedido,
  olvidarElEnMarcha,
  type ElCarrito,
} from './elCarrito.ts';
import { loQueSeManda, porQueNoEntro } from './elEnvioDelPedido.ts';
import {
  SE_ACABO,
  comoVuelveDePagar,
  elEnlaceDeMiPedido,
  laLlaveDelEnlace,
  unaLlaveNueva,
  type LaLlave,
  type LaTienda,
  type LaTiendaAhora,
  type MiPedido as ElPedido,
  type PlatoEnLaTienda,
} from './laTienda.ts';
import { Habla, elHabla } from './ganchos/usarElHabla.ts';
import { euros } from './piezas.tsx';
import './pedir.css';

/**
 * **La tienda online de cada local** (0262 y 0265): `estook.com/pedir/<dirección>`. El cliente elige, ve su
 * pedido con la cuenta entera, lo manda y ve cómo va, en su idioma y con el color del local.
 *
 * **Dentro de la web del local** (`?incrustada=1`, el código de Carta online › Integrar en tu web): la misma
 * página en un marco. De dónde viene cada pedido lo dice `?por=…` (0262, apartado 7).
 *
 * Sin cookies y sin cuentas. Mientras elige, lo que lleva se guarda en la pestaña; sus datos, solo mientras
 * está en la página de pago (0267), y se borran al volver; y la llave de su pedido, hasta que acaba (0268).
 */
const API = (import.meta.env['VITE_API_URL'] as string | undefined) ?? '';

/** Cada cuánto se mira si sigue abierta y qué se ha agotado, con la página a la vista. */
const SEGUNDOS_ENTRE_MIRADAS = 45;
/** Los enlaces de las fotos duran una hora: antes, se pide todo otra vez. */
const MINUTOS_DE_LA_TIENDA = 50;

type ComoVa =
  | { readonly que: 'cargando' }
  | { readonly que: 'no_existe' }
  | { readonly que: 'sin_red' }
  | { readonly que: 'lista'; readonly tienda: LaTienda };

/** Dónde está: eligiendo, en su pedido, o mirando cómo va. Lo dice la dirección, y «atrás» funciona. */
type Donde =
  | { readonly en: 'elige' }
  | { readonly en: 'pedido' }
  | { readonly en: 'como_va'; readonly llave: LaLlave };

function dondeEsta(): Donde {
  const llave = laLlaveDelEnlace(window.location.hash);
  if (llave !== null) return { en: 'como_va', llave };
  return { en: window.location.hash === '#/pedido' ? 'pedido' : 'elige' };
}

function comoLlega() {
  const datos = new URLSearchParams(window.location.search);
  const incrustada = datos.get('incrustada') === '1';
  return { incrustada, puerta: laPuertaDe(datos.get('por') ?? (incrustada ? 'web' : null)) };
}

export function Pedir({ direccion }: { readonly direccion: string }) {
  const cliente = useMemo(() => crearCliente({ base: API }), []);
  const [{ incrustada, puerta }] = useState(comoLlega);
  const [comoVa, setComoVa] = useState<ComoVa>({ que: 'cargando' });
  const [ahora, setAhora] = useState<LaTiendaAhora | null>(null);
  const [donde, setDonde] = useState<Donde>(dondeEsta);
  const [lenguaElegida, setLenguaElegida] = useState<LenguaDeLaCarta | null>(() =>
    leerLaLengua(direccion),
  );
  const [carrito, setCarrito] = useState<ElCarrito>(() => leerElCarrito(direccion));
  const [comoElegido, setComoElegido] = useState<'recoge' | 'domicilio' | null>(null);
  const [datos, setDatos] = useState<LosDatos>(SIN_DATOS);
  const [abierto, setAbierto] = useState<PlatoEnLaTienda | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  /** Acaba de volver de la página de pago: se está comprobando (0267). */
  const [vieneDePagar, setVieneDePagar] = useState(false);
  /** Lo que hay que decirle al volver de pagar: en cuanto se sabe en qué idioma. */
  const [alVolver, setAlVolver] = useState<FraseDeLaTienda | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  /** Nace al pedir y se queda hasta que se sabe qué pasó: reintentar no hace dos pedidos. */
  const llaveEnCurso = useRef<LaLlave | null>(null);
  const cargadaEn = useRef(0);

  const leida = comoVa.que === 'lista' ? comoVa.tienda : null;
  // El reparto en pausa: la tienda de este momento es solo para recoger.
  const sinReparto = leida !== null && leida.recoger && ahora?.sinDomicilio === true;
  const tienda = useMemo(
    () => (leida !== null && sinReparto ? { ...leida, aDomicilio: false } : leida),
    [leida, sinReparto],
  );
  const lengua =
    lenguaElegida ??
    laLenguaDelCliente(navigator.languages, tienda === null ? ['es', 'en'] : tienda.lenguas);
  const habla = useMemo(() => elHabla(lengua, tienda?.nombre ?? ''), [lengua, tienda?.nombre]);
  const { di } = habla;

  // ── Leer la tienda, y lo que cambia con el reloj ───────────────────────────
  const leer = useCallback(async () => {
    const r = await cliente.consultar<LaTienda>('la_tienda_online', { direccion });
    if (r.ok) {
      cargadaEn.current = Date.now();
      setComoVa({ que: 'lista', tienda: r.datos });
      setAhora(r.datos.ahora);
      return;
    }
    // Con la tienda ya delante, un fallo de un momento no la quita.
    setComoVa((antes) =>
      antes.que === 'lista' && r.error.codigo !== 'no_existe'
        ? antes
        : { que: r.error.codigo === 'no_existe' ? 'no_existe' : 'sin_red' },
    );
  }, [cliente, direccion]);
  useEffect(() => {
    void leer();
  }, [leer]);

  // «Atrás» desde la página de pago enseña esta como estaba, con su botón esperando: se suelta.
  useEffect(() => {
    const alVolver = (e: PageTransitionEvent) => {
      if (e.persisted) setPidiendo(false);
    };
    window.addEventListener('pageshow', alVolver);
    return () => {
      window.removeEventListener('pageshow', alVolver);
    };
  }, []);

  const hayTienda = tienda !== null;
  useEffect(() => {
    if (!hayTienda || donde.en === 'como_va') return undefined;
    const mirar = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - cargadaEn.current > MINUTOS_DE_LA_TIENDA * 60_000) {
        void leer();
        return;
      }
      void cliente.consultar<LaTiendaAhora>('la_tienda_online_ahora', { direccion }).then((r) => {
        if (r.ok) setAhora(r.datos);
      });
    };
    const reloj = window.setInterval(mirar, SEGUNDOS_ENTRE_MIRADAS * 1000);
    document.addEventListener('visibilitychange', mirar);
    window.addEventListener('online', mirar);
    return () => {
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', mirar);
      window.removeEventListener('online', mirar);
    };
  }, [cliente, direccion, donde.en, hayTienda, leer]);

  // ── La dirección, el título y el idioma ────────────────────────────────────
  useEffect(() => {
    const alCambiar = () => {
      setDonde(dondeEsta());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    return () => {
      window.removeEventListener('hashchange', alCambiar);
    };
  }, []);
  useEffect(() => {
    // Metida en otra web, recargarla pierde la dirección del marco: el pedido en marcha se recuerda.
    if (!incrustada || dondeEsta().en === 'como_va') return;
    const mio = leerMiPedido(direccion);
    if (mio !== null) window.location.replace(elEnlaceDeMiPedido(mio));
  }, [direccion, incrustada]);
  useEffect(() => {
    // Lo mandó, se quedó sin internet y recargó: si entró, va a él, y no lo pide otra vez (0268).
    const suyo = leerElEnMarcha(direccion);
    if (suyo?.sinSaber !== true || dondeEsta().en === 'como_va') return;
    void cliente.ejecutar<ElPedido>('mi_pedido_online', suyo.llave).then((r) => {
      if (!r.ok) {
        if (r.error.codigo === 'no_existe') olvidarElEnMarcha(direccion, suyo.llave.id);
        return;
      }
      guardarElEnMarcha(direccion, { llave: suyo.llave, sinSaber: false });
      // Sin pagar, lo que llevaba no se borra: puede querer cambiarlo.
      if (r.datos.paso === 'sin_pagar' || SE_ACABO.includes(r.datos.paso)) return;
      setCarrito([]);
      window.location.replace(elEnlaceDeMiPedido(suyo.llave));
    });
  }, [cliente, direccion]);
  useEffect(() => {
    if (tienda !== null) document.title = tienda.nombre;
  }, [tienda]);
  useEffect(() => {
    document.documentElement.lang = lengua;
  }, [lengua]);
  useEffect(() => {
    guardarElCarrito(direccion, carrito);
  }, [carrito, direccion]);

  // ── El carrito, con la tienda de ahora ─────────────────────────────────────
  const agotados = useMemo(() => {
    const deLaCarta =
      tienda?.secciones.flatMap((s) => s.platos.filter((p) => p.agotado).map((p) => p.id)) ?? [];
    return new Set([...(ahora?.agotados ?? []), ...deLaCarta]);
  }, [ahora, tienda]);
  const elDeAhora = useMemo(
    () =>
      tienda === null
        ? { lineas: [], fuera: [] }
        : elCarritoDeAhora(carrito, tienda, ahora?.agotados ?? []),
    [ahora, carrito, tienda],
  );
  useEffect(() => {
    const [primera] = elDeAhora.fuera;
    if (primera === undefined) return;
    setCarrito((antes) => antes.filter((l) => !elDeAhora.fuera.some((f) => f.linea === l)));
    setAviso(
      primera.nombre === null ? di('cambio_el_precio') : di('se_agoto', { plato: primera.nombre }),
    );
  }, [di, elDeAhora.fuera]);

  const como: 'recoge' | 'domicilio' =
    tienda === null
      ? 'recoge'
      : !tienda.aDomicilio
        ? 'recoge'
        : !tienda.recoger
          ? 'domicilio'
          : (comoElegido ?? 'recoge');

  // Se paró el reparto con el pedido a medias: se dice, y queda para recoger.
  useEffect(() => {
    if (!sinReparto || comoElegido !== 'domicilio') return;
    setComoElegido(null);
    setAviso(di('sin_domicilio'));
  }, [comoElegido, di, sinReparto]);

  // Una hora que ya ha pasado no se queda elegida.
  useEffect(() => {
    if (datos.paraLas === null || ahora === null || !ahora.abierta) return;
    const horas = como === 'domicilio' ? ahora.horasDeLlegar : ahora.horasDeRecoger;
    if (horas.some((h) => h.instante === datos.paraLas)) return;
    setDatos((antes) => ({ ...antes, paraLas: null }));
    setAviso(di('hora_pasada'));
  }, [ahora, como, datos.paraLas, di]);

  /**
   * **El pedido que dejó a medio pagar** (0267): se cancela, y queda libre para cambiarlo y pedir otra vez. Si
   * al final estaba pagado, no se cancela: se enseña cómo va, y no se pide dos veces.
   */
  const soltarElQuePagaba = useCallback(async (): Promise<boolean> => {
    const pagando = leerLoQuePaga(direccion);
    if (pagando === null) return true;
    const r = await cliente.ejecutar<{ cancelado: boolean }>('cancelar_mi_pedido_online', {
      ...pagando.llave,
      solo_sin_pagar: true,
    });
    if (!r.ok && r.error.codigo !== 'no_existe') return false;
    if (r.ok && !r.datos.cancelado) {
      window.location.replace(elEnlaceDeMiPedido(pagando.llave));
      return false;
    }
    guardarLoQuePaga(direccion, null);
    return true;
  }, [cliente, direccion]);

  // ── La vuelta de la página de pago (0267) ──────────────────────────────────
  const vuelta = useRef(comoVuelveDePagar(window.location.search));
  useEffect(() => {
    const suya = vuelta.current;
    if (suya === null) return;
    vuelta.current = null;
    const pagando = leerLoQuePaga(direccion);
    const mio = pagando !== null && pagando.llave.id === suya.id ? pagando : null;
    const enMarcha = leerElEnMarcha(direccion);
    const llave = mio?.llave ?? (enMarcha?.llave.id === suya.id ? enMarcha.llave : null);
    const limpia = window.location.pathname;
    if (suya.pago === 'hecho' && llave !== null) {
      setVieneDePagar(true);
      window.history.replaceState(null, '', limpia + elEnlaceDeMiPedido(llave));
      setDonde({ en: 'como_va', llave });
      return;
    }
    if (mio === null) {
      // En otro navegador no hay llave con que mirar cómo va: que al menos no lo pague dos veces.
      window.history.replaceState(null, '', limpia);
      setDonde({ en: 'elige' });
      if (suya.pago === 'hecho') setAlVolver('si_ya_pagaste');
      return;
    }
    // Ha vuelto sin pagar: su pedido, como lo dejó.
    setDatos({ ...SIN_DATOS, ...(mio.datos as Partial<LosDatos> | null) });
    setComoElegido(mio.como);
    window.history.replaceState(null, '', `${limpia}#/pedido`);
    setDonde({ en: 'pedido' });
    void soltarElQuePagaba().then((libre) => {
      if (libre) setAlVolver('no_pagado_aviso');
    });
  }, [direccion, soltarElQuePagaba]);
  useEffect(() => {
    // Con la tienda leída, para decirlo en su idioma.
    if (alVolver === null || !hayTienda) return;
    setAlVolver(null);
    setAviso(di(alVolver));
  }, [alVolver, di, hayTienda]);

  const ir = (a: '' | '#/pedido') => {
    if (a === '') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setDonde({ en: 'elige' });
      window.scrollTo(0, 0);
    } else window.location.hash = a;
  };

  async function pedir(laTienda: LaTienda) {
    setPidiendo(true);
    setAviso(null);
    // Volvió atrás desde la página de pago: el de antes se suelta, y este es otro.
    if (!(await soltarElQuePagaba())) {
      setPidiendo(false);
      if (window.location.hash === '#/pedido') setAviso(di('sin_conexion'));
      return;
    }
    llaveEnCurso.current ??= unaLlaveNueva();
    const llave = llaveEnCurso.current;
    // Antes de mandarlo: si se pierde la respuesta y recarga, se sabe por cuál preguntar (0268).
    guardarElEnMarcha(direccion, { llave, sinSaber: true });
    const r = await cliente.ejecutar<{ id: string; pagar?: string | null }>(
      'pedir_en_la_tienda',
      loQueSeManda({
        llave,
        tienda: laTienda,
        lineas: elDeAhora.lineas,
        como,
        datos,
        lengua,
        puerta,
      }),
    );
    const pagar = r.ok ? (r.datos.pagar ?? null) : null;
    if (r.ok) guardarElEnMarcha(direccion, { llave, sinSaber: false });
    if (r.ok && pagar !== null && !incrustada) {
      llaveEnCurso.current = null;
      // Lo que lleva no se borra hasta que esté pagado.
      guardarLoQuePaga(direccion, { llave, datos, como });
      window.location.assign(pagar);
      return;
    }
    setPidiendo(false);
    if (r.ok) {
      llaveEnCurso.current = null;
      setCarrito([]);
      if (incrustada) guardarMiPedido(direccion, llave);
      window.location.replace(elEnlaceDeMiPedido(llave));
      return;
    }
    const no = porQueNoEntro(r.error);
    // Sin red no se sabe si entró: se reintenta el mismo pedido. Con un «no», el siguiente es otro.
    if (no.seSabe) {
      llaveEnCurso.current = null;
      olvidarElEnMarcha(direccion, llave.id);
    }
    setAviso(di(no.frase, no.campo === undefined ? no.datos : { campo: di(no.campo) }));
    window.scrollTo(0, 0);
    if (no.leerOtraVez) await leer();
  }

  const color = tienda?.color ?? '#1b1512';
  const estilo = { '--mc': color, '--mt': elTextoSobreElColor(color) } as CSSProperties;

  let dentro;
  if (donde.en === 'como_va') {
    dentro = (
      <MiPedido
        llave={donde.llave}
        cliente={cliente}
        direccion={direccion}
        tienda={tienda}
        incrustada={incrustada}
        vieneDePagar={vieneDePagar}
        alSaberQueEntro={() => {
          if (leerLoQuePaga(direccion)?.llave.id !== donde.llave.id) return;
          guardarLoQuePaga(direccion, null);
          setCarrito([]);
        }}
        otraVez={() => {
          setVieneDePagar(false);
          guardarLoQuePaga(direccion, null);
          guardarMiPedido(direccion, null);
          ir('');
          void leer();
        }}
      />
    );
  } else if (tienda === null || ahora === null) {
    dentro = (
      <section className="to-estado">
        {comoVa.que === 'cargando' ? (
          <span className="to-girando" role="status" aria-label="…" />
        ) : (
          <>
            <h1>{di(comoVa.que === 'no_existe' ? 'no_hay_tienda' : 'sin_conexion')}</h1>
            {comoVa.que === 'no_existe' ? (
              <p className="to-suave">{di('no_hay_tienda_mas')}</p>
            ) : (
              <button
                type="button"
                className="to-principal"
                onClick={() => {
                  setComoVa({ que: 'cargando' });
                  void leer();
                }}
              >
                {di('reintentar')}
              </button>
            )}
          </>
        )}
      </section>
    );
  } else if (donde.en === 'pedido' && elDeAhora.lineas.length > 0) {
    dentro = (
      <TuPedido
        tienda={tienda}
        ahora={ahora}
        lineas={elDeAhora.lineas}
        como={como}
        datos={datos}
        aviso={aviso}
        pidiendo={pidiendo}
        volver={() => {
          setAviso(null);
          ir('');
        }}
        alCambiarLaLinea={(l, cuantas) => {
          setCarrito((antes) => anadir(antes, l.platoId, l.opciones, cuantas));
        }}
        alCambiarLosDatos={(parte) => {
          setDatos((antes) => ({ ...antes, ...parte }));
        }}
        pedir={() => {
          void pedir(tienda);
        }}
      />
    );
  } else {
    const cuantas = cuantasUnidades(carrito);
    dentro = (
      <>
        <LaCartaDePedir
          tienda={tienda}
          ahora={ahora}
          agotados={agotados}
          carrito={carrito}
          como={como}
          aviso={aviso}
          enMarcha={<ElPedidoEnMarcha cliente={cliente} direccion={direccion} />}
          alElegirComo={(c) => {
            setComoElegido(c);
            setDatos((antes) => ({ ...antes, paraLas: null }));
          }}
          alAbrir={setAbierto}
          alAnadir={(p) => {
            if (p.grupos.length > 0) setAbierto(p);
            else setCarrito((antes) => anadir(antes, p.id, [], 1));
          }}
          alCambiarLaLengua={(nueva) => {
            setLenguaElegida(nueva);
            guardarLaLengua(direccion, nueva);
          }}
        />
        {cuantas > 0 && (
          <div className="to-abajo">
            <button
              type="button"
              className="to-principal to-ver"
              onClick={() => {
                setAviso(null);
                ir('#/pedido');
              }}
            >
              <span>
                {di('ver_pedido')} · {cuantas}
              </span>
              <span>
                {euros(elDeAhora.lineas.reduce((suma, l) => suma + l.importeCentimos, 0))}
              </span>
            </button>
          </div>
        )}
        <PieDeLaTienda tienda={tienda} incrustada={incrustada} lengua={lengua} di={di} />
      </>
    );
  }

  return (
    <Habla.Provider value={habla}>
      <main
        className={`to ${incrustada ? 'to-incrustada' : ''}`}
        data-diseno={tienda?.diseno ?? 'desenfadada'}
        style={estilo}
      >
        <div className="to-pagina">{dentro}</div>
        {abierto !== null && ahora !== null && (
          <ElegirElPlato
            plato={abierto}
            sePuede={ahora.abierta && !agotados.has(abierto.id)}
            cerrar={() => {
              setAbierto(null);
            }}
            alAnadir={(opciones, cantidad) => {
              setCarrito((antes) => anadir(antes, abierto.id, opciones, cantidad));
              setAbierto(null);
            }}
          />
        )}
      </main>
    </Habla.Provider>
  );
}

function PieDeLaTienda({
  tienda,
  incrustada,
  lengua,
  di,
}: {
  readonly tienda: LaTienda;
  readonly incrustada: boolean;
  readonly lengua: LenguaDeLaCarta;
  readonly di: ReturnType<typeof elHabla>['di'];
}) {
  return (
    <footer className="to-pie">
      <p>{di('vende')}</p>
      {!incrustada && tienda.web !== null && (
        <a href={tienda.web} rel="noreferrer">
          {di('volver_a_su_web')}
        </a>
      )}
      <AlgoRaro idioma={lengua} />
    </footer>
  );
}
