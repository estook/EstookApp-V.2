import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { losMinutosDesde, type LoQueSePasaPorLaCaja } from '@estook/dominio';
import { escucharAlSegundo, haySegundo } from '@estook/cliente-api/al-segundo';
import { laDiferenciaConElServidor, usarConElReloj } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import type {
  CobroPendienteEnLaMesa,
  CuentaEnElPlano,
  ElPlano,
  LaCartaDeLaSala,
  LaMesa,
} from '../datos/tipos.ts';
import {
  guardarLaCopia,
  guardarLaMesa,
  leerLaCopia,
  leerLaMesa,
  type LoQueSeGuarda,
} from '../sinInternet/laCopia.ts';
import {
  anadirALaCola,
  escucharLaCola,
  laCola,
  tieneQueIrDetras,
  type LineaGuardada,
  type PlatoGuardado,
} from '../sinInternet/laCola.ts';
import { escucharLaConexion, estamosSinInternet } from '../sinInternet/laConexion.ts';
import { hayCaja, loCobradoEnLaCaja, pasarLoQueFalta } from '../sinInternet/laCaja.ts';
import { elPlanoConLoGuardado, laMesaGuardada } from '../sinInternet/loGuardado.ts';
import {
  elPlanoConLoDejado,
  elPlanoSinLasCuentas,
  elPlanoSinLoCobrado,
} from '../sinInternet/cobrarSinInternet.ts';
import { laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { elPlanoConLosEnvios } from '../envios/loQueSeVe.ts';
import { loQueVaDelante } from '../envios/loQueVaDelante.ts';
import { usarLosEnvios } from './usarLosEnvios.ts';
import {
  LO_QUE_CAMBIA_A_MENUDO,
  LO_QUE_ENSENA_LA_CARTA,
  loQueSeRelee,
} from '../logica/losToques.ts';
import { elPlanoDeHoy } from '../logica/comoVaLaMesa.ts';
import { elPlanoAhora, laFirmaDelTiempo } from '../logica/elPlanoVivo.ts';

/**
 * Lo que la sala lee de la API y cómo se mantiene al día (0106).
 *
 * **Al segundo**: lo que cambia una mesa (la cocina tacha el último del 1.º, otro
 * camarero pide) llega como un toque por Supabase Realtime, y la pantalla vuelve a
 * preguntar. Sin el toque —sin red buena, sin Supabase en esta construcción— pregunta
 * cada pocos segundos. Con él, una vez por minuto por si acaso: una tablet preguntando
 * cada cinco segundos todo el servicio gastaría medio plan de Supabase al mes.
 */

/** Dónde está Supabase, para oír el toque; también lo usa la caja para Windows (0119). */
export const DONDE = {
  direccion: (import.meta.env['VITE_SUPABASE_URL'] as string | undefined) ?? '',
  clavePublica: (import.meta.env['VITE_SUPABASE_ANON_KEY'] as string | undefined) ?? '',
};

const CADA_POCO = 8_000;
const POR_SI_ACASO = 60_000;

/**
 * Escucha los toques de la sala mientras Estook TPV está abierto. Dice si llegan. Se
 * llama **una vez**, arriba (`ConElSegundo`): cada pantalla lo lee con `usarAlSegundo`,
 * y entrar y salir de una mesa no vuelve a conectar.
 */
export function usarEscucharAlSegundo(): boolean {
  const { aparato } = usarSesion();
  const cache = useQueryClient();
  const [conectado, setConectado] = useState(false);
  // El tema es **del aparato** (0107): cambiar de camarero no vuelve a conectar.
  const tema = aparato.temaAlSegundo;
  // **Al volver a la app** (la Ampliación, 0153, fallo 4): el iPhone corta la conexión con la
  // pantalla apagada y tarda en volver. Al volver (o al recuperar la red) se pide lo nuevo al
  // momento y, si estuvo fuera más de medio minuto, se vuelve a conectar desde cero.
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let fuera: number | null = null;
    const ponerAlDia = () => {
      for (const queryKey of LO_QUE_CAMBIA_A_MENUDO) void cache.invalidateQueries({ queryKey });
    };
    const alCambiar = () => {
      if (document.visibilityState === 'hidden') {
        fuera = Date.now();
        return;
      }
      ponerAlDia();
      if (fuera !== null && Date.now() - fuera > 30_000) setVuelta((v) => v + 1);
      fuera = null;
    };
    const alVolverLaRed = () => {
      ponerAlDia();
      setVuelta((v) => v + 1);
    };
    document.addEventListener('visibilitychange', alCambiar);
    window.addEventListener('online', alVolverLaRed);
    return () => {
      document.removeEventListener('visibilitychange', alCambiar);
      window.removeEventListener('online', alVolverLaRed);
    };
  }, [cache]);

  const yaEstuvo = useRef(false);
  useEffect(() => {
    if (!haySegundo(DONDE) || tema === null) return undefined;
    const releer = (claves: readonly (readonly string[])[]) => {
      for (const queryKey of claves) void cache.invalidateQueries({ queryKey });
    };
    const escucha = escucharAlSegundo(
      DONDE,
      tema,
      (canal) => {
        releer(loQueSeRelee(canal));
      },
      (si) => {
        setConectado(si);
        if (!si) return;
        // Lo que cambió mientras no se oía no vuelve a avisar: al volver a oír, se mira.
        if (yaEstuvo.current) releer([...LO_QUE_ENSENA_LA_CARTA, ...LO_QUE_CAMBIA_A_MENUDO]);
        yaEstuvo.current = true;
      },
    );
    return () => {
      escucha.parar();
    };
  }, [tema, cache, vuelta]);

  return conectado;
}

export const ContextoAlSegundo = createContext(false);

/** Si los toques llegan, para preguntar menos (`cadaCuanto`). */
export function usarAlSegundo(): boolean {
  return useContext(ContextoAlSegundo);
}

function cadaCuanto(conectado: boolean): number {
  return conectado ? POR_SI_ACASO : CADA_POCO;
}

async function leer<T>(
  cliente: ReturnType<typeof usarSesion>['cliente'],
  nombre: string,
  parametros: Record<string, string> = {},
  sinInternet?: { readonly guardar: (datos: T) => void; readonly loGuardado: () => T | undefined },
): Promise<T> {
  const respuesta = await cliente.consultar<T>(nombre, parametros);
  if (respuesta.ok) {
    sinInternet?.guardar(respuesta.datos);
    return respuesta.datos;
  }
  // **Sin internet, lo último que leyó el aparato** (T5 · 2 · 1): abre igual.
  if (respuesta.error.codigo === 'sin_conexion') {
    const guardado = sinInternet?.loGuardado();
    if (guardado !== undefined) return guardado;
  }
  throw new FalloDeLaSala(respuesta.error);
}

/** Lo de leer con su copia en el aparato (`laCopia.ts`). */
function conCopia<T>(que: LoQueSeGuarda) {
  return {
    guardar: (datos: T) => {
      guardarLaCopia(que, datos);
    },
    loGuardado: () => leerLaCopia<T>(que),
  };
}

/** Lo que espera a subir, al momento: la sala lo enseña aunque Estook aún no lo sepa. */
export function usarLaCola() {
  return useSyncExternalStore(escucharLaCola, laCola);
}

/** El fallo de la API, con lo que hay que decirle a la persona. */
export class FalloDeLaSala extends Error {
  constructor(readonly error: ErrorDeLaApi) {
    super(error.codigo);
  }
}

/** Todas las cuentas abiertas de un plano: las de las mesas y las que van sin mesa. */
export function lasCuentasDelPlano(plano: ElPlano): readonly CuentaEnElPlano[] {
  return [
    ...plano.zonas.flatMap((z) => z.mesas.flatMap((m) => (m.cuenta === null ? [] : [m.cuenta]))),
    ...plano.sinMesa,
  ];
}

const NADA_ESPERA: readonly CobroPendienteEnLaMesa[] = [];

/** **El efectivo de una cuenta que espera en la caja** (0145), para cobrarlo venga de donde venga (0260). */
export function usarLoQueEspera(cuentaId: string): readonly CobroPendienteEnLaMesa[] {
  const plano = usarElPlano(usarAlSegundo());
  if (plano.data === undefined) return NADA_ESPERA;
  return (
    lasCuentasDelPlano(plano.data).find((c) => c.cuentaId === cuentaId)?.pendientes ?? NADA_ESPERA
  );
}

/** El plano, **con las mesas abiertas sin internet** (T5 · 2 · 1). */
export function usarElPlano(conectado: boolean) {
  const { cliente } = usarSesion();
  const cola = usarLaCola();
  const sinInternet = useSyncExternalStore(escucharLaConexion, estamosSinInternet);
  const leido = useQuery({
    queryKey: ['sala', 'el_plano'],
    // Lo que diga una API de antes, en los estados de ahora (0163).
    queryFn: async () =>
      elPlanoDeHoy(await leer<ElPlano>(cliente, 'el_plano', {}, conCopia<ElPlano>('el_plano'))),
    refetchInterval: cadaCuanto(conectado),
  });
  // **En la caja, sin internet** (0157): el efectivo que dejan los comanderos a través de ella.
  const enLaCaja = laCajaParaWindows() !== null;
  const dejado = useQuery({
    queryKey: ['sala', 'lo_dejado_en_la_caja'],
    enabled: enLaCaja && sinInternet,
    queryFn: async () => (await loCobradoEnLaCaja())?.dejados ?? [],
    refetchInterval: 5_000,
  });
  const dejados = enLaCaja && sinInternet ? dejado.data : undefined;
  const conLoDeAqui = useMemo(() => {
    if (leido.data === undefined) return undefined;
    // Lo cobrado del todo sin internet deja la mesa libre, como al cobrar con red (0157).
    const plano = elPlanoSinLoCobrado(elPlanoConLoGuardado(leido.data, cola, Date.now()), cola);
    return dejados === undefined ? plano : elPlanoConLoDejado(plano, dejados);
  }, [leido.data, cola, dejados]);
  // **En vivo** (0171): cada segundo se vuelve a contar cada mesa con la hora del servidor; la pantalla
  // solo se repinta si cambia algo que se ve.
  const recibido = leido.dataUpdatedAt;
  const diferencia = laDiferenciaConElServidor(leido.data?.leidoEn, recibido);
  const vivo = usarConElReloj(
    (ahora) =>
      conLoDeAqui === undefined
        ? undefined
        : elPlanoVivoYSuFirma(conLoDeAqui, ahora + diferencia, recibido + diferencia),
    (a, b) => a === b || (a?.base === b?.base && a?.firma === b?.firma),
  );
  // **Lo que va de camino** (0215), encima de lo demás: «Enviando» hasta que Estook contesta.
  const { pendientes } = usarLosEnvios();
  const plano = vivo?.plano;
  const data = useMemo(
    () => (plano === undefined ? undefined : elPlanoConLosEnvios(plano, pendientes)),
    [plano, pendientes],
  );
  return { ...leido, data };
}

function elPlanoVivoYSuFirma(base: ElPlano, ahora: number, leidoEn: number) {
  const plano = elPlanoAhora(base, ahora, leidoEn);
  return { base, plano, firma: laFirmaDelTiempo(plano) };
}

/**
 * Una mesa. Sin internet, la que guardó el aparato al abrirla; y **la que se abrió sin
 * internet**, como la ve quien la abrió, hasta que Estook la conozca.
 */
export function usarLaMesa(cuentaId: string, conectado: boolean, yaExiste = true) {
  const { cliente } = usarSesion();
  const leida = useQuery({
    queryKey: ['sala', 'la_mesa', cuentaId],
    // La venta rápida que se está abriendo aún no está en Estook: no se pregunta por ella (0205).
    enabled: yaExiste,
    queryFn: async () => {
      try {
        return await leer<LaMesa>(
          cliente,
          'la_mesa',
          { cuenta_id: cuentaId },
          {
            guardar: (datos) => {
              guardarLaMesa(cuentaId, datos);
            },
            loGuardado: () => leerLaMesa<LaMesa>(cuentaId),
          },
        );
      } catch (fallo) {
        const guardada = laMesaGuardada(
          cuentaId,
          laCola(),
          leerLaCopia<ElPlano>('el_plano'),
          Date.now(),
        );
        if (guardada !== undefined) return guardada;
        throw fallo;
      }
    },
    refetchInterval: cadaCuanto(conectado),
  });
  // **En vivo** (0171): los minutos de la mesa se cuentan aquí, con la hora del servidor.
  const recibido = leida.dataUpdatedAt;
  const diferencia = laDiferenciaConElServidor(leida.data?.leidoEn, recibido);
  const minutos = usarConElReloj(
    (ahora) =>
      leida.data === undefined
        ? null
        : losMinutosDeLaMesa(leida.data, ahora + diferencia, recibido + diferencia),
    (a, b) => a === b,
  );
  const data = useMemo(
    () =>
      leida.data === undefined || minutos === null || minutos === leida.data.minutos
        ? leida.data
        : { ...leida.data, minutos },
    [leida.data, minutos],
  );
  return { ...leida, data };
}

/** Los minutos de una mesa abierta en un instante: desde que se sentaron o, con una API de antes, los suyos más los pasados. */
function losMinutosDeLaMesa(mesa: LaMesa, ahora: number, leidoEn: number): number {
  if (mesa.abiertaEn !== undefined) return losMinutosDesde(mesa.abiertaEn, ahora) ?? mesa.minutos;
  return mesa.minutos + Math.max(0, Math.floor((ahora - leidoEn) / 60_000));
}

export type DondeSale = 'pantalla' | 'papel' | 'las_dos';

/** **Cómo están las impresoras** (T5 · 1, 0119): para la franja de la sala y lo que se ofrece. */
export interface ComoEstanLasImpresoras {
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
  readonly hayParaLaCuenta: boolean;
  readonly hayParaLaComanda: boolean;
  readonly avisos: readonly {
    readonly impresora: string;
    readonly que: 'sin_papel' | 'no_responde' | 'no_sale';
    readonly sinSalir: number;
  }[];
}

/**
 * Se lee con la sala (su clave empieza por «sala»): el toque que avisa de un papel que no sale
 * la vuelve a leer, como a todo lo de la sala. Quien no toma nota no la necesita.
 */
export function usarLasImpresoras(conectado: boolean, tomaNota = true) {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['sala', 'como_estan_las_impresoras'],
    queryFn: () =>
      leer<ComoEstanLasImpresoras>(
        cliente,
        'como_estan_las_impresoras',
        {},
        conCopia<ComoEstanLasImpresoras>('impresoras'),
      ),
    refetchInterval: cadaCuanto(conectado),
    enabled: tomaNota,
  });
}

/**
 * La carta: **al momento cuando cambia** (el toque `carta:`, 0197) y, por si acaso, cada dos minutos,
 * que es también como un agotado se apaga solo.
 */
export function usarLaCarta() {
  const { cliente } = usarSesion();
  return useQuery({
    queryKey: ['carta_de_la_sala'],
    queryFn: () =>
      leer<LaCartaDeLaSala>(
        cliente,
        'la_carta_de_la_sala',
        {},
        conCopia<LaCartaDeLaSala>('la_carta'),
      ),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
}

export type Resultado<T> =
  | { readonly ok: true; readonly datos: T }
  | {
      readonly ok: false;
      readonly error: ErrorDeLaApi;
    };

/**
 * **Lo que se puede hacer sin internet** (T5 · 2 · 1), y cómo se enseña mientras espera: lo
 * que se dice en «Por subir», la mesa, lo pedido, y lo que contesta en vez de Estook (lo que
 * esperaría quien lo pide). Lo que no lo trae, sin internet, dice que no hay conexión.
 */
export interface ComoSeGuarda<T> {
  readonly que: string;
  readonly cuentaId?: string;
  readonly lineas?: readonly LineaGuardada[];
  /** Todos los platos pedidos, con su id y su menú: para cobrarlos sin internet (0157). */
  readonly platos?: readonly PlatoGuardado[];
  readonly respuesta: T;
  /**
   * **Lo que la cocina tiene que ver** (T5 · 2 · 2, 0123), armado con la clave de lo hecho: se
   * le pasa a la caja de centro, que lo imprime y se lo da a la pantalla de cocina.
   */
  readonly paraLaCaja?: (clave: string) => LoQueSePasaPorLaCaja | null;
}

/** Lo que contesta un comando guardado sin internet, para que la pantalla lo diga. */
export interface Guardado {
  readonly guardado: true;
  /** La caja de centro ya lo tiene: la cocina lo ha recibido (0123). */
  readonly porLaCaja?: true;
}

/**
 * Los comandos de la sala. Cada uno, al acabar bien, vuelve a leer la sala: lo que se
 * ve después es lo que dice la API, no lo que la pantalla supone.
 *
 * **Sin internet** (T5 · 2 · 1), lo que se puede hacer se guarda en el aparato con su clave y
 * sube al volver. **Mientras quede algo por subir, lo nuevo va detrás**: mandar una mesa que
 * Estook aún no sabe que se abrió no puede adelantarse a abrirla.
 */
/**
 * **La mesa, libre en cuanto el servidor dice que sí** (0206; Richi, 23-dic: «al liberar una mesa
 * también va muy lento»). Antes se esperaba además a releer el plano, las mesas y las impresoras. Ahora
 * sale libre con lo que ya se sabe, y lo demás se relee por detrás. Se usa después de `usarAcciones`
 * con «nada», que no relee: si no, lo de antes llegaría tarde y la volvería a pintar ocupada.
 */
export function usarDejarLibre() {
  const cache = useQueryClient();
  return useCallback(
    async (cuentaId: string): Promise<void> => {
      const elPlano = ['sala', 'el_plano'];
      await cache.cancelQueries({ queryKey: elPlano, exact: true });
      cache.setQueryData<ElPlano>(elPlano, (p) =>
        p === undefined ? p : elPlanoSinLasCuentas(p, new Set([cuentaId])),
      );
      void cache.invalidateQueries({ queryKey: ['sala'] });
    },
    [cache],
  );
}

/**
 * **Lo único que se espera al tocar un plato** (0216): que la mesa que se mira diga ya lo hecho. El plano,
 * las impresoras y las reservas se releen por detrás.
 */
export const LA_MESA_QUE_SE_MIRA: readonly unknown[] = ['sala', 'la_mesa'];

export function usarAcciones() {
  const { cliente, yo, seSubeCon } = usarSesion();
  const cache = useQueryClient();
  return useCallback(
    async <T>(
      nombre: string,
      entrada: unknown,
      clave?: string,
      sinInternet?: ComoSeGuarda<T>,
      /**
       * **Lo único que se espera a releer** (la pausa del 5-nov). Sin decirlo, se espera a
       * releer toda la sala, como siempre; diciéndolo (la mesa que se está mirando), lo demás
       * se relee por detrás y quien pulsa no espera al plano ni a las impresoras.
       *
       * **Una lista vacía** (0205): no se espera a nada, porque lo que sale a continuación no es de
       * la sala. **«nada»**: ni se espera ni se relee, porque va otra cosa detrás que ya lo hace.
       */
      esperarA?: readonly unknown[] | 'nada',
    ): Promise<Resultado<T>> => {
      const laClave = clave ?? crypto.randomUUID();
      const guardar = async (): Promise<Resultado<T> | null> => {
        if (sinInternet === undefined) return null;
        const paraLaCaja = sinInternet.paraLaCaja?.(laClave) ?? null;
        anadirALaCola({
          id: laClave,
          nombre,
          entrada,
          hechoEn: Date.now(),
          quien: { id: yo.personaId, nombre: yo.nombre },
          con: seSubeCon,
          que: sinInternet.que,
          ...(sinInternet.cuentaId === undefined ? {} : { cuentaId: sinInternet.cuentaId }),
          ...(sinInternet.lineas === undefined ? {} : { lineas: sinInternet.lineas }),
          ...(sinInternet.platos === undefined ? {} : { platos: sinInternet.platos }),
          ...(paraLaCaja === null ? {} : { paraLaCaja }),
        });
        // Con la caja de centro, la cocina lo recibe ya: se espera a saberlo para decirlo.
        if (paraLaCaja !== null && hayCaja()) await pasarLoQueFalta();
        const enLaCaja = laCola().some((c) => c.id === laClave && c.enLaCaja === true);
        return {
          ok: true,
          datos: (enLaCaja
            ? { ...(sinInternet.respuesta as object), porLaCaja: true }
            : sinInternet.respuesta) as T,
        };
      };
      // **Lo de cada mesa, en su orden** (0215): cobrar, liberar o moverla esperan a lo que lleve de
      // camino a la cocina. Antes de mirar la cola: si se va internet, ese envío acaba en ella.
      const delante = await loQueVaDelante(nombre, entrada);
      if (delante !== null) return { ok: false, error: delante };
      if (estamosSinInternet() || tieneQueIrDetras(laCola(), { nombre, entrada })) {
        const guardado = await guardar();
        if (guardado !== null) return guardado;
      }
      const respuesta = await cliente.ejecutar<T>(nombre, entrada, {
        claveDeIdempotencia: laClave,
      });
      if (!respuesta.ok && respuesta.error.codigo === 'sin_conexion') {
        const guardado = await guardar();
        if (guardado !== null) return guardado;
      }
      if (respuesta.ok && esperarA === undefined) {
        await cache.invalidateQueries({ queryKey: ['sala'] });
      } else if (respuesta.ok && esperarA !== undefined && esperarA !== 'nada') {
        // **Primero la que se espera, y luego lo demás** (0205). Pedidas a la vez viajaban juntas, y
        // juntas contesta la última: la mesa esperaba al plano, que es justo lo que no se quería.
        if (esperarA.length > 0) {
          await cache.invalidateQueries({ queryKey: esperarA });
        }
        void cache.invalidateQueries({
          queryKey: ['sala'],
          predicate: (q) =>
            esperarA.length === 0 || !esperarA.every((parte, i) => q.queryKey[i] === parte),
        });
      }
      return respuesta.ok
        ? { ok: true, datos: respuesta.datos }
        : { ok: false, error: respuesta.error };
    },
    [cliente, cache, yo, seSubeCon],
  );
}
