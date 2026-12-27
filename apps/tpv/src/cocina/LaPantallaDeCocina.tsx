import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LaTabletDelAppcc } from '@estook/appcc';
import { escucharAlSegundo, haySegundo } from '@estook/cliente-api/al-segundo';
import { elNombreDelPase } from '@estook/dominio';
import { Cargando, EstadoVacio, usarElReloj, usarPantallaEncendida } from '@estook/ui';
import { IconoAvisos, IconoInspeccion, IconoSilenciado } from '@estook/iconos';
import { crearClienteDelTpv } from '../datos/cliente.ts';
import type { ElAparatoPorDentro, LaPantallaDeCocina, TarjetaDeCocina } from '../datos/tipos.ts';
import { usarHayAppcc } from '../ganchos/usarHayAppcc.ts';
import { FalloDeLaSala } from '../ganchos/usarLaSala.ts';
import {
  elColorDelTiempo,
  elPaseQueAcabaDeMarchar,
  separarLoProgramado,
  cuandoSeEmpieza,
  elPlatoQueSigue,
  losAcabados,
  loQueSuena,
  loServidoPorLaSala,
  losAvisos,
  elTituloConLoDeAntes,
  loQueHabiaAntes,
  losQueSeVen,
  type ColorDelTiempo,
} from './laCocina.ts';
import { alCambiarSiSuena, despertar, puedeSonar, tocar } from './sonidos.ts';
import { losNombres } from '../logica/texto.ts';
import { guardarLaCopia, leerLaCopia } from '../sinInternet/laCopia.ts';
import { hayCaja, loQueTieneLaCaja } from '../sinInternet/laCaja.ts';
import { escucharLaConexion, loQueFalla, segunLoQueFalla } from '../sinInternet/laConexion.ts';
import { conLoTachado, laCocinaConLoDeLaCaja, type TachadoSinInternet } from './porLaCaja.ts';
import {
  escucharLosTachados,
  losTachados,
  subirLosTachados,
  tacharSinInternet,
} from './losTachados.ts';
import { elPorque } from '../logica/elPorque.ts';

/**
 * **La pantalla de cocina** (T4 · 1, decisión 0116; Anexo 3.2; maquetas de T4 1, 1b y 2).
 *
 * Se vincula una vez y **se queda siempre encendida, sin PIN** ni nadie dentro. Dos
 * pestañas: **En marcha**, lo que hay que sacar, y **Acabados**, lo que ya salió (lo de los
 * últimos 40 minutos a la vista, lo de antes plegado). **La cocina no confirma nada**: un
 * toque en un plato lo tacha, otro lo destacha; al tachar el último, la mesa pasa sola a
 * Acabados. Y «Llamar a Lucía», que le sale en su comandero.
 *
 * Suena al entrar una mesa, al marchar y con lo que pide mirar ya; la pantalla no se apaga
 * sola; y el teclado de cocina tacha con el número de cada tarjeta.
 *
 * **La pantalla de barra es esta misma** (T4 · 2, 0117), con lo que prepara la barra: sin
 * pases, todo en marcha al llegar. Y en las dos, **la alergia de la mesa en rojo**: la franja
 * arriba y «LLEVA GLUTEN» en el plato. No se confirma nada: se ve.
 *
 * **Sin internet** (T5 · 2 · 2, 0123): lo de antes sigue a la vista y se puede tachar; con la
 * caja de centro, lo nuevo le llega por ella. Lo tachado sube al volver.
 */

/** De dónde sale lo que se ve: de Estook, por la caja sin internet, o solo lo de antes. */
type DeDonde = 'estook' | 'por_la_caja' | 'sin_caja';
const POR_LA_CAJA_CADA = 1_500;

const DONDE = {
  direccion: (import.meta.env['VITE_SUPABASE_URL'] as string | undefined) ?? '',
  clavePublica: (import.meta.env['VITE_SUPABASE_ANON_KEY'] as string | undefined) ?? '',
};
const CADA_POCO = 5_000;
const POR_SI_ACASO = 30_000;

const DEL_COLOR: Readonly<Record<ColorDelTiempo, string>> = {
  en_hora: 'bg-bien-suave text-bien',
  justo: 'bg-atencion-suave text-atencion',
  tarde: 'bg-mal-suave text-mal',
};

/** La franja, el borde y el aro de cada cambio (0218), con los colores de la maqueta. */
const DEL_AVISO = {
  alergia: { texto: 'ALERGIA NUEVA', fondo: 'bg-mal', borde: 'border-mal', aro: 'text-mal' },
  cambio: { texto: 'CAMBIO', fondo: 'bg-atencion', borde: 'border-atencion', aro: 'text-atencion' },
  mesa: { texto: 'CAMBIO DE MESA', fondo: 'bg-info', borde: 'border-info', aro: 'text-info' },
} as const;

export function LaPantallaDeCocina({
  llave,
  aparato,
}: {
  readonly llave: string;
  readonly aparato: ElAparatoPorDentro;
}) {
  const cliente = useMemo(() => crearClienteDelTpv({ token: () => null }), []);
  const cache = useQueryClient();
  const [pestana, setPestana] = useState<'en_marcha' | 'acabados'>('en_marcha');
  const [conectado, setConectado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  // **El APPCC, sin salir de la cocina** (0238): lo de aquí sigue leyendo y sonando por debajo.
  const hayAppcc = usarHayAppcc(cliente, llave, aparato.funcion === 'cocina');
  const [enElAppcc, setEnElAppcc] = useState<ReadonlySet<string> | null>(null);
  const suena = useSyncExternalStore(alCambiarSiSuena, puedeSonar, () => false);
  // En vivo (0171): cada segundo, no cada 30 (Richi, 8-dic: «tiene que ser live, todo el rato»).
  const ahora = usarElReloj();
  const antes = useRef<LaPantallaDeCocina | undefined>(undefined);
  const oidos = useRef(new Set<string>());
  const [deDonde, setDeDonde] = useState<DeDonde>('estook');
  const falla = useSyncExternalStore(escucharLaConexion, loQueFalla);
  const tachados = useSyncExternalStore(escucharLosTachados, losTachados);
  usarPantallaEncendida();
  // **En una pantalla grande, todo más grande** (6-dic): la de cocina o barra de 24" o más se mira
  // de lejos. Lo hace el CSS (`data-pantalla`), por el tamaño de la pantalla.
  useEffect(() => {
    document.documentElement.dataset['pantalla'] = 'cocina';
    return () => {
      delete document.documentElement.dataset['pantalla'];
    };
  }, []);

  const clave = useMemo(() => ['pantalla_de_cocina', llave], [llave]);
  const datos = useQuery({
    queryKey: clave,
    queryFn: async () => {
      const respuesta = await cliente.ejecutar<LaPantallaDeCocina>('la_pantalla_de_cocina', {
        llave,
      });
      if (respuesta.ok) {
        setDeDonde('estook');
        guardarLaCopia('la_cocina', respuesta.datos);
        return respuesta.datos;
      }
      if (respuesta.error.codigo !== 'sin_conexion') throw new FalloDeLaSala(respuesta.error);
      // **Sin internet**: lo de antes, y lo que haya llegado a la caja encima (0123).
      const loDeAntes = leerLaCopia<LaPantallaDeCocina>('la_cocina');
      const llegado = hayCaja() ? await loQueTieneLaCaja() : null;
      if (loDeAntes === undefined) throw new FalloDeLaSala(respuesta.error);
      setDeDonde(llegado === null ? 'sin_caja' : 'por_la_caja');
      return llegado === null ? loDeAntes : laCocinaConLoDeLaCaja(loDeAntes, llegado, Date.now());
    },
    refetchInterval:
      deDonde === 'por_la_caja' ? POR_LA_CAJA_CADA : conectado ? POR_SI_ACASO : CADA_POCO,
    refetchOnWindowFocus: true,
  });

  // **Al segundo**: lo que pide la sala llega con un toque, y se vuelve a preguntar.
  const tema = aparato.temaAlSegundo;
  useEffect(() => {
    if (!haySegundo(DONDE) || tema === null) return undefined;
    const escucha = escucharAlSegundo(
      DONDE,
      tema,
      (canal) => {
        if (canal.startsWith('servicio:')) void cache.invalidateQueries({ queryKey: clave });
      },
      setConectado,
    );
    return () => {
      escucha.parar();
    };
  }, [tema, cache, clave]);

  // **Al volver internet**, lo tachado sin él sube, y se vuelve a leer lo de Estook.
  const hayTachados = tachados.length > 0;
  useEffect(() => {
    if (deDonde !== 'estook' || !hayTachados) return;
    void subirLosTachados((orden, lineaId) =>
      cliente.ejecutar(orden, { llave, linea_id: lineaId }),
    ).then(() => cache.invalidateQueries({ queryKey: clave }));
  }, [deDonde, hayTachados, cliente, llave, cache, clave]);

  // **Lo tachado va al momento** (la pausa del 5-nov; Richi: «primero se tacha y luego se
  // procesa, no podemos hacer esperar al cocinero»). Lo que va camino de Estook se pinta ya,
  // encima de lo leído, igual que lo tachado sin internet; se quita cuando Estook ya lo dice.
  const [enCamino, setEnCamino] = useState<readonly TachadoSinInternet[]>([]);

  // Suena con lo nuevo, comparado con lo de la vez anterior.
  const leido = datos.data;
  const lo = useMemo(() => {
    if (leido === undefined) return undefined;
    const conLoDeAqui = deDonde === 'estook' ? leido : conLoTachado(leido, tachados, Date.now());
    return conLoTachado(conLoDeAqui, enCamino, Date.now());
  }, [leido, deDonde, tachados, enCamino]);
  useEffect(() => {
    if (lo === undefined) return;
    const sonido = loQueSuena(antes.current, lo, oidos.current);
    antes.current = lo;
    if (sonido !== null && lo.ajustes.suena) tocar(sonido);
  }, [lo]);

  const hacer = useCallback(
    async (orden: string, entrada: Record<string, unknown>) => {
      setFallo(null);
      const respuesta = await cliente.ejecutar(orden, { llave, ...entrada });
      if (!respuesta.ok) setFallo(elPorque(respuesta.error));
      await cache.invalidateQueries({ queryKey: clave });
    },
    [cliente, llave, cache, clave],
  );
  // Los toques salen **en fila**, en el orden en que se dieron: tachar y destachar el mismo
  // plato muy seguido no puede llegar al revés.
  const fila = useRef<Promise<void>>(Promise.resolve());
  const alTocarElPlato = useCallback(
    (lineaId: string, salio: boolean) => {
      // Sin internet se tacha aquí y sube al volver (0123).
      if (deDonde !== 'estook') {
        tacharSinInternet(lineaId, !salio);
        return;
      }
      const toque: TachadoSinInternet = { lineaId, salio: !salio, en: Date.now() };
      setEnCamino((antes) => [...antes, toque]);
      setFallo(null);
      fila.current = fila.current
        .then(async () => {
          try {
            const respuesta = await cliente.ejecutar(
              salio ? 'destachar_en_la_pantalla' : 'tachar_en_la_pantalla',
              { llave, linea_id: lineaId },
            );
            // Se cortó justo ahora: se guarda como lo de sin internet, y sube al volver.
            if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion') {
              tacharSinInternet(lineaId, !salio, toque.en);
            } else if (!respuesta.ok) setFallo(elPorque(respuesta.error));
            await cache.invalidateQueries({ queryKey: clave });
          } finally {
            setEnCamino((antes) => antes.filter((t) => t !== toque));
          }
        })
        // Un toque que falla de forma rara no para los siguientes.
        .catch(() => undefined);
    },
    [deDonde, cliente, llave, cache, clave],
  );

  // **El teclado de cocina**: la tecla de cada tarjeta tacha su siguiente plato. Lo programado
  // que aún no toca no lleva tecla (0121).
  const enMarcha =
    lo === undefined
      ? undefined
      : separarLoProgramado(lo.enMarcha, ahora, lo.ajustes.minutosDePreparacion).ya;
  useEffect(() => {
    const alPulsar = (evento: KeyboardEvent) => {
      despertar();
      // En el APPCC las cifras son temperaturas, no platos que tachar.
      if (enElAppcc !== null) return;
      const n = Number(evento.key);
      if (!Number.isInteger(n) || n < 1 || n > 9 || enMarcha === undefined) return;
      const tarjeta = enMarcha[n - 1];
      const plato = tarjeta === undefined ? null : elPlatoQueSigue(tarjeta);
      if (plato !== null) alTocarElPlato(plato, false);
    };
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener('keydown', alPulsar);
    };
  }, [enMarcha, alTocarElPlato, enElAppcc]);

  const esBarra = aparato.funcion === 'barra' || lo?.prepara === 'barra';
  // Cuándo dijo Estook lo que se ve: desde ahí se cuenta el minuto que late un cambio (0218).
  const leidoEn = deDonde === 'estook' ? datos.dataUpdatedAt : null;

  if (lo === undefined) {
    return (
      <main className="flex min-h-pantalla items-center justify-center bg-fondo p-e5 text-texto">
        {datos.isLoading ? (
          <Cargando que={esBarra ? 'la barra' : 'la cocina'} />
        ) : (
          <EstadoVacio
            esLaPagina
            titulo="No llegamos a Estook"
            frase="Puede ser la conexión. Se vuelve a probar solo."
            dibujo="perdido"
            sinAccionPorque="Se vuelve a probar solo."
          />
        )}
      </main>
    );
  }

  if (enElAppcc !== null) {
    const nueva = lo.enMarcha.find((t) => !enElAppcc.has(t.cuentaId));
    return (
      <LaTabletDelAppcc
        cliente={cliente}
        llave={llave}
        tema="tpv"
        hayAlgoNuevo={nueva?.titulo ?? null}
        alSalir={() => {
          setEnElAppcc(null);
        }}
      />
    );
  }

  const acabados = losAcabados(lo.fuera, ahora);
  const { ya, programados } = separarLoProgramado(
    lo.enMarcha,
    ahora,
    lo.ajustes.minutosDePreparacion,
  );
  const hora = new Date(ahora).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  return (
    <div
      className="flex min-h-pantalla flex-col bg-fondo text-texto"
      onPointerDown={() => {
        despertar();
      }}
    >
      <header className="flex flex-wrap items-center gap-e3 border-b border-borde bg-superficie px-e4 py-e3">
        <div role="tablist" aria-label={esBarra ? 'Barra' : 'Cocina'} className="flex gap-e2">
          {(
            [
              ['en_marcha', `En marcha · ${String(lo.enMarcha.length + lo.esperando.length)}`],
              ['acabados', `Acabados · ${String(lo.fuera.length)}`],
            ] as const
          ).map(([id, texto]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={pestana === id}
              onClick={() => {
                setPestana(id);
              }}
              className={[
                'min-h-toque rounded-redondo border-2 px-e4 text-cuerpo font-bold md:px-e5 md:text-seccion',
                pestana === id ? 'border-texto bg-texto text-fondo' : 'border-borde',
              ].join(' ')}
            >
              {texto}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        {hayAppcc && (
          <button
            type="button"
            onClick={() => {
              setEnElAppcc(new Set(lo.enMarcha.map((t) => t.cuentaId)));
            }}
            className="flex min-h-toque items-center gap-e2 rounded-redondo border-2 border-borde px-e4 text-cuerpo font-bold md:text-seccion"
          >
            <IconoInspeccion size={22} aria-hidden />
            APPCC
          </button>
        )}
        {deDonde !== 'estook' && (
          <span className="rounded-redondo border border-borde px-e3 py-e1 text-secundario font-bold">
            {deDonde === 'por_la_caja' ? 'Por la caja' : segunLoQueFalla('Sin conexión', falla)}
          </span>
        )}
        <span className="rounded-redondo bg-charcoal px-e3 py-e1 text-secundario font-bold">
          {aparato.nombre} · {lo.aparato.local}
        </span>
        <span className="text-seccion font-bold tabular-nums">{hora}</span>
      </header>

      {lo.ajustes.suena && !suena && (
        <button
          type="button"
          onClick={despertar}
          className="flex items-center gap-e2 bg-atencion-suave px-e4 py-e3 text-left text-seccion font-bold text-atencion"
        >
          <IconoSilenciado size={20} aria-hidden />
          Toca la pantalla para que suene
        </button>
      )}
      {/* Sin internet (0123): con la caja todo sigue; sin ella, lo de antes sigue aquí. */}
      {deDonde === 'por_la_caja' && (
        <p role="status" className="border-b border-borde bg-superficie px-e4 py-e2 font-bold">
          {segunLoQueFalla('Sin internet. Todo sigue funcionando en el local', falla)}
        </p>
      )}
      {deDonde === 'sin_caja' && (
        <p role="status" className="bg-atencion-suave px-e4 py-e2 font-bold text-atencion">
          Lo nuevo no llega a esta pantalla. Lo de antes sigue aquí y se puede tachar
        </p>
      )}
      {fallo !== null && (
        <p role="alert" className="bg-mal-suave px-e4 py-e2 font-bold text-mal">
          {fallo}
        </p>
      )}

      <main className="flex-1 p-e4">
        {pestana === 'en_marcha' ? (
          lo.enMarcha.length + lo.esperando.length === 0 ? (
            <EstadoVacio
              titulo={esBarra ? 'Nada que servir' : 'Nada que sacar'}
              frase={
                esBarra
                  ? 'Cuando la sala pida bebida, cafés o copas, sale aquí y suena.'
                  : 'Cuando la sala mande una mesa, sale aquí y suena.'
              }
              dibujo="local"
              sinAccionPorque="Llega sola."
            />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(calc(17rem*var(--escala)),1fr))] items-start gap-e3">
              {ya.map((t, i) => (
                <Tarjeta
                  key={t.cuentaId}
                  tarjeta={t}
                  tecla={i < 9 && t.cancelado == null ? i + 1 : null}
                  ajustes={lo.ajustes}
                  ahora={ahora}
                  leidoEn={leidoEn}
                  alTocarElPlato={alTocarElPlato}
                  alLlamar={() => void hacer('llamar_al_camarero', { cuenta_id: t.cuentaId })}
                  alVerElCancelado={() =>
                    void hacer('visto_el_pedido_cancelado_en_la_pantalla', {
                      cuenta_id: t.cuentaId,
                    })
                  }
                />
              ))}
              {lo.esperando.map((t) => (
                <Tarjeta
                  key={t.cuentaId}
                  tarjeta={t}
                  tecla={null}
                  ajustes={lo.ajustes}
                  ahora={ahora}
                  leidoEn={leidoEn}
                  alTocarElPlato={alTocarElPlato}
                  alLlamar={() => void hacer('llamar_al_camarero', { cuenta_id: t.cuentaId })}
                />
              ))}
              {/* Lo de llevar programado, al final y en gris, hasta que toca empezarlo (0121). */}
              {programados.map((t) => (
                <Tarjeta
                  key={t.cuentaId}
                  tarjeta={t}
                  tecla={null}
                  ajustes={lo.ajustes}
                  ahora={ahora}
                  leidoEn={leidoEn}
                  alTocarElPlato={alTocarElPlato}
                  todaviaNo
                />
              ))}
            </div>
          )
        ) : lo.fuera.length === 0 ? (
          <EstadoVacio
            titulo="Todavía no ha salido nada hoy"
            frase={
              esBarra
                ? 'Al tachar lo último de una mesa, pasa aquí sola.'
                : 'Al tachar el último plato de una mesa, pasa aquí sola.'
            }
            dibujo="local"
            sinAccionPorque="Llega sola."
          />
        ) : (
          <div className="flex flex-col gap-e4">
            {acabados.recientes.length > 0 && (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(calc(17rem*var(--escala)),1fr))] items-start gap-e3">
                {acabados.recientes.map((t) => (
                  <Tarjeta
                    key={t.cuentaId}
                    tarjeta={t}
                    tecla={null}
                    ajustes={lo.ajustes}
                    ahora={ahora}
                    alTocarElPlato={alTocarElPlato}
                  />
                ))}
              </div>
            )}
            {acabados.plegados.length > 0 && (
              <div className="flex flex-col rounded-mayor bg-superficie">
                {acabados.plegados.map((t) => (
                  <details key={t.cuentaId} className="border-b border-borde last:border-0">
                    <summary className="flex min-h-toque cursor-pointer items-center gap-e3 px-e4 font-bold">
                      {t.titulo}
                      <span className="text-secundario font-normal text-texto-suave">
                        {t.anulada !== null ? 'anulada' : 'salió'} a las {laHora(t.fueraEn)}
                      </span>
                    </summary>
                    <div className="p-e3">
                      <Tarjeta
                        tarjeta={t}
                        tecla={null}
                        ajustes={lo.ajustes}
                        ahora={ahora}
                        alTocarElPlato={alTocarElPlato}
                      />
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function laHora(cuando: string | null): string {
  return cuando === null
    ? ''
    : new Date(cuando).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function Tarjeta({
  tarjeta: t,
  tecla,
  ajustes,
  ahora,
  leidoEn = null,
  alTocarElPlato,
  alLlamar,
  alVerElCancelado,
  todaviaNo = false,
}: {
  readonly tarjeta: TarjetaDeCocina;
  readonly tecla: number | null;
  readonly ajustes: LaPantallaDeCocina['ajustes'];
  readonly ahora: number;
  /** Cuándo dijo Estook lo que se ve; sin él (acabados, sin internet), nada late. */
  readonly leidoEn?: number | null;
  readonly alTocarElPlato: (lineaId: string, salio: boolean) => void;
  readonly alLlamar?: () => void;
  /** «OK, visto» del pedido que canceló la plataforma (0193). */
  readonly alVerElCancelado?: () => void;
  /** Lo de llevar programado que aún no toca empezar (0121): en gris, con su hora. */
  readonly todaviaNo?: boolean;
}) {
  const acabada = t.estado === 'fuera';
  const cancelado = t.cancelado ?? null;
  const marcha = acabada || cancelado !== null ? null : elPaseQueAcabaDeMarchar(t);
  // Lo que la sala acaba de marcar servido, con su «Deshacer», y lo cambiado (0132).
  const servido = t.anulada === null ? loServidoPorLaSala(t, ahora) : null;
  const avisos = cancelado === null ? losAvisos(t, leidoEn, ahora) : [];
  const nuevas = avisos.flatMap((a) => a.alergias);
  const deSiempre = (t.alergias ?? []).filter((a) => !nuevas.includes(a));
  const titulo = elTituloConLoDeAntes(t);
  const notaDeAntes = acabada ? null : (t.notaDeAntes ?? null);
  const quitadas = acabada ? [] : (t.alergiasQuitadas ?? []);
  // El color de la tarjeta, el de su franja más importante: la alergia, el cambio y la mesa.
  const elAviso = avisos[0];
  const color = elColorDelTiempo(t.minutos, ajustes);
  const borde =
    t.anulada !== null
      ? 'border-mal'
      : acabada
        ? 'border-bien/40'
        : elAviso !== undefined
          ? DEL_AVISO[elAviso.que].borde
          : t.conPrisa || color === 'tarde' || (t.alergias ?? []).length > 0
            ? 'border-mal'
            : marcha !== null
              ? 'border-bien'
              : 'border-transparent';
  const tarjeta = (
    <article
      aria-label={t.titulo}
      className={`overflow-hidden rounded-mayor border-[3px] bg-superficie text-texto ${borde} ${acabada ? 'opacity-80' : todaviaNo ? 'opacity-60' : ''}`}
    >
      {t.paraLas !== undefined && t.paraLas !== null && !acabada && (
        <p className="bg-info px-e3 py-e1 text-seccion font-bold text-fondo">
          PARA LAS {laHora(t.paraLas)}
          {todaviaNo
            ? ` · se empieza a las ${laHora(new Date(cuandoSeEmpieza(t, ajustes.minutosDePreparacion) ?? 0).toISOString())}`
            : ''}
        </p>
      )}
      {cancelado !== null ? (
        // **El pedido que canceló la plataforma** (0193): se queda en su sitio, en rojo, hasta que
        // la cocina lo ve. Qué se llegó a hacer lo dice la caja: aquí no se decide nada más.
        <p className="bg-mal px-e3 py-e1 text-seccion font-bold text-fondo">
          ✕ PEDIDO CANCELADO · {cancelado === 'uber_eats' ? 'UBER EATS' : 'GLOVO'}
          {t.anulada !== null && t.anulada !== '' && (
            <span className="block text-cuerpo font-semibold">{t.anulada}</span>
          )}
        </p>
      ) : t.anulada !== null ? (
        <p className="bg-mal px-e3 py-e1 text-etiqueta font-bold text-fondo">
          ANULADA{t.anulada === '' ? '' : ` · «${t.anulada}»`}
        </p>
      ) : acabada ? (
        <p className="bg-bien-suave px-e3 py-e1 text-etiqueta font-bold text-bien">
          ✓ SALIÓ A LAS {laHora(t.fueraEn)}
        </p>
      ) : (
        <>
          {t.liberada === true && (
            // **Se fueron con algo por salir** (0170): la mesa se liberó y la cocina lo sigue.
            <p className="bg-info px-e3 py-e1 text-etiqueta font-bold text-fondo">
              MESA LIBERADA · PARA LLEVAR
            </p>
          )}
          {t.conPrisa && (
            <p className="bg-atencion px-e3 py-e1 text-etiqueta font-bold text-fondo">
              ⚡ TIENEN PRISA
            </p>
          )}
          {/* **Lo que cambia después de mandar** (0218): qué es, quién y desde cuándo. */}
          {avisos.map((a) => (
            <p
              key={a.que}
              className={`px-e3 py-e1 text-seccion font-bold text-fondo ${DEL_AVISO[a.que].fondo}`}
            >
              {DEL_AVISO[a.que].texto}
              <span className="block text-secundario font-bold">
                {a.que === 'alergia'
                  ? losNombres(a.alergias).toUpperCase()
                  : [a.quien, a.reciente ? 'ahora' : laHora(a.en)]
                      .filter((x) => x !== null)
                      .join(' · ')}
              </span>
            </p>
          ))}
          {deSiempre.length > 0 && (
            <p className="bg-mal px-e3 py-e1 text-seccion font-bold text-fondo">
              ⚠ ALERGIA · {losNombres(deSiempre).toUpperCase()}
            </p>
          )}
          {marcha !== null && (
            <p className="bg-bien px-e3 py-e1 text-seccion font-bold text-fondo">
              ¡MARCHA {elNombreDelPase(marcha).toUpperCase()}!
            </p>
          )}
          {t.estado === 'esperando' && (
            <p className="bg-charcoal px-e3 py-e1 text-etiqueta font-bold text-texto-suave">
              FUERA LO MARCHADO · ESPERANDO A QUE MARCHEN
            </p>
          )}
        </>
      )}
      {servido !== null && (
        <div className="flex flex-col items-start gap-e1 bg-bien px-e3 py-e2 text-fondo">
          <p>
            <b className="block">{servido.quien ?? 'La sala'} ha marcado servido</b>
            <span className="text-secundario">
              {servido.platos.map((p) => p.texto).join(' · ')}
            </span>
          </p>
          <button
            type="button"
            onClick={() => {
              for (const p of servido.platos) alTocarElPlato(p.id, true);
            }}
            className="min-h-toque rounded-grande bg-fondo/20 px-e3 font-bold"
          >
            Deshacer · quedan {servido.quedan} min
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-e2 px-e3 py-e2">
        {tecla !== null && (
          <span className="flex size-7 items-center justify-center rounded-medio bg-charcoal text-secundario font-bold">
            {tecla}
          </span>
        )}
        <h2 className="min-w-0 flex-1 text-cifra-media font-bold">
          {titulo.antes.length === 0 ? (
            t.titulo
          ) : (
            <>
              {titulo.delante}{' '}
              {titulo.antes.map((m) => (
                <s key={m} className="mr-e1 font-semibold text-texto-suave decoration-[3px]">
                  {m}
                </s>
              ))}
              → <span className="text-info">{titulo.ahora}</span>
            </>
          )}
        </h2>
        {!acabada && cancelado === null && (
          <span
            className={`ml-auto rounded-medio px-e2 text-seccion font-bold tabular-nums ${DEL_COLOR[color]}`}
          >
            {t.minutos}′
          </span>
        )}
        <span className="w-full text-secundario text-texto-suave">
          {[
            t.personas === null
              ? null
              : `${String(t.personas)} ${t.personas === 1 ? 'comensal' : 'comensales'}`,
            t.camarero,
            notaDeAntes === null ? t.notaParaCocina : null,
          ]
            .filter((x) => x !== null && x !== '')
            .join(' · ')}
        </span>
        {notaDeAntes !== null && (
          <LoDeAntes antes={notaDeAntes} ahora={t.notaParaCocina ?? 'sin nota'} />
        )}
        {quitadas.length > 0 && (
          <LoDeAntes
            antes={`Alergia · ${losNombres(quitadas)}`}
            ahora={(t.alergias ?? []).length === 0 ? 'Sin alergias' : 'Ya no la tiene'}
          />
        )}
      </div>
      {t.pases.map((pase) => (
        <div
          key={pase.numero}
          className={`border-t border-borde px-e3 pb-e2 ${pase.marchadoEn === null ? 'opacity-50' : ''}`}
        >
          {/* La barra no tiene pases (0117): sin título. */}
          {pase.numero > 0 && (
            <p className="pt-e2 text-etiqueta font-bold uppercase tracking-wide text-texto-suave">
              {!t.porPases
                ? 'Marcha y pasa'
                : acabada
                  ? elNombreDelPase(pase.numero)
                  : `${elNombreDelPase(pase.numero)} · ${pase.marchadoEn === null ? 'en espera' : 'en marcha'}`}
            </p>
          )}
          {losQueSeVen(pase.platos).map((p) => {
            const salio = p.salioEn !== null;
            const habia = loQueHabiaAntes(p);
            const porSalir = !salio && !p.anulado;
            const suNotaDeAntes = porSalir ? (p.notaDeAntes ?? null) : null;
            const suPaseDeAntes = porSalir ? (p.paseDeAntes ?? null) : null;
            const puede = !p.anulado && pase.marchadoEn !== null && cancelado === null;
            return (
              <button
                key={p.id}
                type="button"
                disabled={!puede}
                onClick={() => {
                  alTocarElPlato(p.id, salio);
                }}
                aria-pressed={salio}
                className="flex min-h-toque w-full items-baseline gap-e3 py-e1 text-left disabled:cursor-default"
              >
                <span className="min-w-[1.5rem] text-seccion font-bold tabular-nums">
                  {p.cantidad}
                </span>
                <span className="flex min-w-0 flex-col">
                  {habia !== null && (
                    <s className="text-seccion font-semibold text-texto-suave">{habia}</s>
                  )}
                  <span className="text-seccion font-bold">
                    <span
                      className={
                        p.anulado && (p.cambiadoA ?? null) !== null
                          ? 'text-texto-suave line-through'
                          : p.anulado
                            ? 'text-mal line-through'
                            : salio
                              ? 'text-texto-suave line-through'
                              : habia !== null
                                ? 'text-atencion'
                                : ''
                      }
                    >
                      {p.nombre}
                    </span>
                    {/* Un plato cambiado (0132): tachado, y por cuál, en naranja. */}
                    {p.anulado && (p.cambiadoA ?? null) !== null && (
                      <span className="ml-e2 text-atencion">→ {p.cambiadoA}</span>
                    )}
                    {p.vuelve !== null && <Marca tono="bg-info text-fondo">VUELVE</Marca>}
                    {p.anulado && (p.cambiadoA ?? null) === null && (
                      <Marca tono="bg-mal text-fondo">ANULADO</Marca>
                    )}
                    {p.nuevo && !p.anulado && (p.cambioDe ?? null) === null && (
                      <Marca tono="bg-info text-fondo">NUEVO</Marca>
                    )}
                    {/* Lo tachado ya lo dice; la marca, cuando no había nada que tachar. */}
                    {p.cambio && porSalir && suNotaDeAntes === null && suPaseDeAntes === null && (
                      <Marca tono="bg-atencion text-fondo">CAMBIO</Marca>
                    )}
                    {(p.lleva ?? []).length > 0 && !p.anulado && (
                      <Marca tono="bg-mal text-fondo">
                        {`LLEVA ${losNombres(p.lleva ?? []).toUpperCase()}`}
                      </Marca>
                    )}
                    {salio && (
                      <span className="ml-e2 text-secundario font-bold text-bien">
                        ✓ {laHora(p.salioEn)}
                      </span>
                    )}
                  </span>
                  {(p.opciones.length > 0 || p.delMenu || p.pesoGramos !== null) && (
                    <span className="text-secundario text-texto-suave">
                      {[
                        ...p.opciones,
                        p.pesoGramos === null ? null : `${String(p.pesoGramos)} g`,
                        p.delMenu ? 'menú' : null,
                      ]
                        .filter((x) => x !== null)
                        .join(' · ')}
                    </span>
                  )}
                  {p.vuelve !== null && p.vuelve !== '' && (
                    <span className="text-secundario text-info">«{p.vuelve}»</span>
                  )}
                  {suPaseDeAntes !== null && (
                    <span className="text-cuerpo font-bold text-atencion">
                      <s className="font-semibold text-texto-suave">
                        {elNombreDelPase(suPaseDeAntes)}
                      </s>{' '}
                      → {elNombreDelPase(pase.numero)}
                    </span>
                  )}
                  {suNotaDeAntes !== null && (
                    <s className="text-cuerpo font-semibold text-texto-suave">{suNotaDeAntes}</s>
                  )}
                  {((p.nota !== null && p.nota !== '') || suNotaDeAntes !== null) && (
                    <span className="text-cuerpo font-bold text-atencion">
                      {p.nota === null || p.nota === '' ? 'sin nota' : p.nota}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      ))}
      {cancelado !== null && alVerElCancelado !== undefined && (
        <div className="border-t border-borde p-e3">
          <button
            type="button"
            onClick={alVerElCancelado}
            className="min-h-toque w-full rounded-grande bg-mal px-e4 text-seccion font-bold text-fondo"
          >
            OK, visto
          </button>
        </div>
      )}
      {alLlamar !== undefined &&
        t.camarero !== null &&
        t.anulada === null &&
        t.liberada !== true && (
          <div className="border-t border-borde p-e3">
            {t.cocinaLlamaEn === null ? (
              <button
                type="button"
                onClick={alLlamar}
                className="inline-flex min-h-toque items-center gap-e2 rounded-grande border-2 border-borde px-e4 font-bold"
              >
                <IconoAvisos size={18} aria-hidden />
                Llamar a {t.camarero}
              </button>
            ) : (
              <span className="inline-flex items-center gap-e2 text-secundario font-bold text-info">
                <IconoAvisos size={16} aria-hidden />
                Llamada a las {laHora(t.cocinaLlamaEn)}
              </span>
            )}
          </div>
        )}
    </article>
  );
  // El aro va por fuera: la tarjeta recorta lo que se sale. Late un minuto y se quita (0218).
  return elAviso === undefined || !avisos.some((a) => a.reciente) ? (
    tarjeta
  ) : (
    <div className={`late-el-cambio relative rounded-mayor ${DEL_AVISO[elAviso.que].aro}`}>
      {tarjeta}
    </div>
  );
}

/** Lo de antes, tachado, y lo nuevo debajo: la nota de la mesa y la alergia que se quita. */
function LoDeAntes({ antes, ahora }: { readonly antes: string; readonly ahora: string }) {
  return (
    <span className="flex w-full flex-col text-cuerpo font-bold">
      <s className="font-semibold text-texto-suave">{antes}</s>
      <span className="text-atencion">{ahora}</span>
    </span>
  );
}

function Marca({ tono, children }: { readonly tono: string; readonly children: string }) {
  return (
    <span
      className={`ml-e2 inline-block rounded-medio px-e1 align-middle text-etiqueta font-bold ${tono}`}
    >
      {children}
    </span>
  );
}
