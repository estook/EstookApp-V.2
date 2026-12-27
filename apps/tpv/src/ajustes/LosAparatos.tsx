import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { CODIGO_PARA_VINCULAR, esDeEstookTpv, NOMBRE_DE_LA_FUNCION } from '@estook/dominio';
import { Boton, Cargando, ErrorEnCristiano } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FalloDeLaSala } from '../ganchos/usarLaSala.ts';
import { irA } from '../navegar.ts';
import { ElegirQueSera } from '../puerta/ElegirQueSera.tsx';
import { IconoEnSuColor } from '../iconos.tsx';
import { COMO_SE_VE_LA_FUNCION } from '../logica/comoSeVeElAparato.ts';
import { DONDE_SE_DESCARGA, laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import {
  ComoDarlo,
  ElCortafuegos,
  LaRedPublica,
  LoQueConvieneSaber,
} from './QuienLlegaALaCaja.tsx';
import { ElPermisoDelCentro, PermitirElCentro, PideSerElCentro } from './LaCajaDeCentro.tsx';
import {
  comoSeDice,
  cuantosSiguen,
  elEstado,
  esLaCajaDeCentro,
  hayCentro,
  windowsNoLaDeja,
} from '../logica/quienLlegaALaCaja.ts';
import { usarLoDeEstaCaja } from '../ganchos/usarLoDeEstaCaja.ts';
import { laCola, quedaLoCobrado } from '../sinInternet/laCola.ts';
import type {
  CodigoParaVincular,
  QueSera,
  LosAparatos as LosAparatosDeLaApi,
  UnAparato,
} from '../datos/tipos.ts';

/**
 * **Ajustes del TPV › Aparatos** (maquetas 11, 16 y 20; Anexo 11.3): los vinculados, con
 * «En línea» o «Visto hace 2 días»; **Añadir aparato**, que pide primero qué será y de
 * quién, y saca el código de 6 cifras con su QR; y en cada uno, **qué es y cómo se
 * llama**, que se cambia sin volver a vincularlo, y **Desvincular**, que lo deja sin valer
 * en su petición siguiente. **Cada uno con su dibujo y su color** (la entrada nueva): la caja,
 * naranja; el comandero, azul; la pantalla de cocina, verde; la de barra, ámbar.
 */
export function LosAparatos({ resto }: { readonly resto: string }) {
  const { cliente } = usarSesion();
  const aparatos = useQuery({
    queryKey: ['los_aparatos'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LosAparatosDeLaApi>('los_aparatos');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
    refetchInterval: 30_000,
  });

  if (aparatos.isLoading) return <Cargando que="los aparatos" />;
  if (aparatos.data === undefined) {
    return aparatos.error instanceof FalloDeLaSala ? (
      <ErrorEnCristiano error={aparatos.error.error} />
    ) : null;
  }
  const datos = aparatos.data;
  if (resto === 'anadir') return <AnadirAparato datos={datos} />;
  const uno = datos.aparatos.find((a) => a.id === resto);
  if (uno !== undefined) {
    return <ElAparato aparato={uno} esEste={uno.id === datos.este} datos={datos} />;
  }

  return <LaLista datos={datos} />;
}

/**
 * La lista, y **quién llega a la caja** si el local tiene caja de centro (0124): a la derecha,
 * si llega o qué le pasa, en vez de «En línea»; quien no está en línea lo dice en su línea.
 */
function LaLista({ datos }: { readonly datos: LosAparatosDeLaApi }) {
  const conCentro = hayCentro(datos.aparatos);
  const estaCaja = usarLoDeEstaCaja();
  const [comoDarlo, setComoDarlo] = useState<UnAparato | null>(null);
  const [cortafuegos, setCortafuegos] = useState(false);
  // La caja que pide ser la de centro (0211), con su hoja abierta.
  const [revisando, setRevisando] = useState<string | null>(null);
  const laRevisada = datos.aparatos.find((a) => a.id === revisando && a.pideSerElCentro === true);

  return (
    <div className="flex max-w-[48rem] flex-col gap-e4">
      <div className="flex flex-wrap items-center gap-e3">
        <div className="flex flex-1 flex-col">
          <h1 className="text-cifra-media font-bold">Aparatos</h1>
          {conCentro && (
            <span className="text-secundario text-texto-tenue">
              {cuantosSiguen(datos.aparatos)}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            irA('ajustes/aparatos/anadir');
          }}
          className="min-h-toque-cocina rounded-grande bg-naranja px-e5 text-seccion font-bold text-sobre-naranja"
        >
          Añadir aparato
        </button>
      </div>
      <LaRedPublica caja={estaCaja} />
      <ul className="flex flex-col gap-e3">
        {datos.aparatos
          .filter((a) => a.pideSerElCentro === true)
          .map((a) => (
            <PideSerElCentro
              key={`pide-${a.id}`}
              aparato={a}
              alRevisar={() => {
                setRevisando(a.id);
              }}
            />
          ))}
        {datos.aparatos.map((a) => {
          const esEste = a.id === datos.este;
          const sinEscuchar = esEste && windowsNoLaDeja(estaCaja);
          const estado = conCentro && a.vale ? elEstado(a) : null;
          const enSuLinea =
            conCentro && esDeEstookTpv(a.funcion) && (sinEscuchar || estado !== null);
          const esElCentro = esLaCajaDeCentro(a);
          const linea = sinEscuchar
            ? 'Este · Windows no la deja escuchar en el wifi'
            : enSuLinea || esElCentro
              ? comoSeDice(a, loQueEs(a))
              : loQueEs(a);
          const visto = a.vale ? (a.enLinea ? 'En línea' : vistoHace(a.vistoEn)) : 'Ya no vale';
          return (
            <li key={a.id} className="flex items-center gap-e2">
              <button
                type="button"
                onClick={() => {
                  irA(`ajustes/aparatos/${a.id}`);
                }}
                className={[
                  // Si el estado no cabe al lado, baja debajo del nombre (0162, entrega 4).
                  'flex min-w-0 flex-1 flex-wrap items-center gap-x-e4 gap-y-e2 rounded-mayor bg-superficie p-e4 text-left',
                  esEste ? 'border-2 border-borde-fuerte' : '',
                ].join(' ')}
              >
                <IconoEnSuColor
                  dibujo={COMO_SE_VE_LA_FUNCION[a.funcion].dibujo}
                  tono={COMO_SE_VE_LA_FUNCION[a.funcion].tono}
                />
                <span className="flex min-w-[11em] flex-1 flex-col">
                  <span className="text-seccion font-bold [overflow-wrap:break-word]">
                    {a.nombre}
                    {esEste ? ' · este aparato' : ''}
                  </span>
                  <span
                    className={`text-secundario [overflow-wrap:break-word] ${sinEscuchar ? 'font-bold text-atencion' : 'text-texto-tenue'}`}
                  >
                    {linea}
                    {enSuLinea && !a.enLinea && a.vale ? ` · ${visto.toLowerCase()}` : ''}
                    {esElCentro && (
                      <>
                        {' '}
                        <span className="inline-block whitespace-nowrap rounded-redondo bg-bien/15 px-e2 font-bold text-bien">
                          Caja de centro
                        </span>
                      </>
                    )}
                  </span>
                </span>
                {!sinEscuchar && (estado === null || typeof estado === 'object') && (
                  <span
                    className={`ml-auto whitespace-nowrap text-secundario font-bold ${
                      estado === null
                        ? a.enLinea
                          ? 'text-bien'
                          : 'text-texto-tenue'
                        : estado.tono === 'bien'
                          ? 'text-bien'
                          : estado.tono === 'atencion'
                            ? 'text-atencion'
                            : 'text-texto-tenue'
                    }`}
                  >
                    {estado === null ? visto : estado.texto}
                  </span>
                )}
              </button>
              {sinEscuchar && (
                <Boton
                  tono="secundario"
                  onClick={() => {
                    setCortafuegos(true);
                  }}
                >
                  Cómo arreglarlo
                </Boton>
              )}
              {!sinEscuchar && estado === 'como_darlo' && (
                <Boton
                  tono="secundario"
                  onClick={() => {
                    setComoDarlo(a);
                  }}
                >
                  Cómo darlo
                </Boton>
              )}
            </li>
          );
        })}
      </ul>
      {conCentro && <LoQueConvieneSaber aparatos={datos.aparatos} este={datos.este} />}
      {laRevisada !== undefined && (
        <PermitirElCentro
          aparato={laRevisada}
          laDeAhora={datos.aparatos.find((a) => esLaCajaDeCentro(a)) ?? null}
          alCerrar={() => {
            setRevisando(null);
          }}
        />
      )}
      {comoDarlo !== null && (
        <ComoDarlo
          aparato={comoDarlo}
          alCerrar={() => {
            setComoDarlo(null);
          }}
        />
      )}
      {cortafuegos && (
        <ElCortafuegos
          alCerrar={() => {
            setCortafuegos(false);
          }}
        />
      )}
    </div>
  );
}

function loQueEs(a: UnAparato): string {
  const partes: string[] = [];
  if (a.funcion === 'comandero')
    partes.push(
      a.dueno === null
        ? 'Comandero para todos'
        : `Comandero personal · solo entra ${a.dueno.nombre}`,
    );
  else partes.push(NOMBRE_DE_LA_FUNCION[a.funcion]);
  if (a.cajon !== null) partes.push(a.cajon.nombre);
  if (!a.vale && a.dueno !== null) partes.push(`${a.dueno.nombre} ya no toma nota en el local`);
  return partes.join(' · ');
}

function vistoHace(cuando: string | null): string {
  if (cuando === null) return 'Sin ver todavía';
  const minutos = Math.floor((Date.now() - new Date(cuando).getTime()) / 60_000);
  if (minutos < 60) return `Visto hace ${String(Math.max(minutos, 1))} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Visto hace ${String(horas)} h`;
  const dias = Math.floor(horas / 24);
  return `Visto hace ${String(dias)} ${dias === 1 ? 'día' : 'días'}`;
}

// ── Añadir: qué será, y el código ────────────────────────────────────────────

function AnadirAparato({ datos }: { readonly datos: LosAparatosDeLaApi }) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [codigo, setCodigo] = useState<(CodigoParaVincular & { readonly nombre: string }) | null>(
    null,
  );

  if (codigo !== null) {
    return (
      <ElCodigo
        codigo={codigo}
        alAcabar={() => {
          void cache.invalidateQueries({ queryKey: ['los_aparatos'] });
          irA('ajustes/aparatos');
        }}
      />
    );
  }
  return (
    <div className="flex max-w-[56rem] flex-col gap-e4">
      <div className="flex flex-col">
        <span className="text-secundario text-texto-tenue">Aparatos › Añadir · paso 1 de 2</span>
        <h1 className="text-cifra-media font-bold">¿Qué va a ser el aparato nuevo?</h1>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <ElegirQueSera
        cajones={datos.cajones}
        personas={datos.personas}
        losQueHay={datos.aparatos.map((a) => a.nombre)}
        textoDelBoton="Sacar el código"
        ocupado={ocupado}
        alElegir={(que) => {
          void (async () => {
            setOcupado(true);
            setError(null);
            const respuesta = await cliente.ejecutar<CodigoParaVincular>(
              'sacar_codigo_para_vincular',
              que,
            );
            setOcupado(false);
            if (!respuesta.ok) {
              setError(respuesta.error);
              return;
            }
            setCodigo({ ...respuesta.datos, nombre: que.nombre });
          })();
        }}
      />
      <p className="text-secundario text-texto-tenue">
        El código que sale ya lleva todo esto: en el aparato nuevo no hay que elegir nada.
      </p>
    </div>
  );
}

/** El código, una sola vez, con su QR y lo que le queda de vida. */
function ElCodigo({
  codigo,
  alAcabar,
  paraLaApp = false,
  vuelve = false,
}: {
  readonly codigo: CodigoParaVincular & { readonly nombre: string };
  readonly alAcabar: () => void;
  /** «Pasar a la app» (0119): en el mismo PC, sin QR. */
  readonly paraLaApp?: boolean;
  /** «Volver a vincular» (28-oct): el mismo aparato, en el móvil que borró la app. */
  readonly vuelve?: boolean;
}) {
  const direccion = `${window.location.origin}${import.meta.env.BASE_URL}vincular/#${codigo.codigo}`;
  const [camino, setCamino] = useState<{ d: string; lado: number } | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const estado = { vivo: true };
    void (async () => {
      const { laMatriz, elCaminoDelQr, MARGEN } = await import('@estook/ui/qr');
      const matriz = await laMatriz(direccion);
      if (estado.vivo)
        setCamino({ d: elCaminoDelQr(matriz, MARGEN), lado: matriz.length + MARGEN * 2 });
    })().catch(() => {
      // Sin el QR, el código de seis cifras sigue valiendo.
    });
    const cada = window.setInterval(() => {
      setAhora(Date.now());
    }, 1_000);
    return () => {
      estado.vivo = false;
      window.clearInterval(cada);
    };
  }, [direccion]);

  const quedan = Math.max(0, Math.ceil((new Date(codigo.caducaEn).getTime() - ahora) / 1_000));
  const minutos = Math.floor(quedan / 60);
  const segundos = String(quedan % 60).padStart(2, '0');

  return (
    <div className="flex max-w-[40rem] flex-col gap-e5">
      <div className="flex flex-col">
        <span className="text-secundario text-texto-tenue">
          {paraLaApp || vuelve ? `Aparatos › ${codigo.nombre}` : 'Aparatos › Añadir · paso 2 de 2'}
        </span>
        <h1 className="text-cifra-media font-bold">
          {paraLaApp
            ? `Pasa «${codigo.nombre}» a la app`
            : vuelve
              ? `Vuelve a vincular «${codigo.nombre}»`
              : `Vincula «${codigo.nombre}»`}
        </h1>
      </div>
      <p className="text-cuerpo text-texto-suave">
        {vuelve ? (
          <>
            En ese aparato abre <b className="text-texto">estook.com/tpv</b> y escribe el código, o
            lee el QR con su cámara. Vuelve el mismo, con su nombre y lo suyo; donde estuviera
            antes, deja de valer.
          </>
        ) : paraLaApp ? (
          <>
            Abre <b className="text-texto">la caja para Windows</b> y escribe este código: llega con
            su nombre, su cajón y sus impresoras. Esta, la del navegador, deja de valer al momento.
          </>
        ) : (
          <>
            En el aparato nuevo abre <b className="text-texto">estook.com/tpv</b> y escribe el
            código, o lee el QR con su cámara.
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-e6 rounded-mayor bg-superficie p-e5">
        {camino !== null && !paraLaApp && (
          <svg
            role="img"
            aria-label="El QR para vincular el aparato nuevo"
            viewBox={`0 0 ${String(camino.lado)} ${String(camino.lado)}`}
            className="size-40 rounded-grande"
          >
            {/* Negro sobre blanco en cualquier tema, como el QR de la carta: es lo que lee una cámara. */}
            <rect width={camino.lado} height={camino.lado} fill="#fff" />
            <path d={camino.d} fill="#000" />
          </svg>
        )}
        <div className="flex flex-col gap-e2">
          <span
            className="text-[2.75rem] font-bold tracking-[0.12em] tabular-nums"
            aria-label={`Código ${codigo.codigo.split('').join(' ')}`}
          >
            {codigo.codigo.slice(0, 3)} {codigo.codigo.slice(3)}
          </span>
          <span className="text-secundario text-texto-tenue">
            {quedan > 0
              ? `Caduca en ${String(minutos)}:${segundos} · sirve una vez`
              : `Ha caducado: saca otro (dura ${String(CODIGO_PARA_VINCULAR.minutos)} minutos)`}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={alAcabar}
        className="min-h-toque-cocina self-start rounded-grande bg-naranja px-e6 text-seccion font-bold text-sobre-naranja"
      >
        Hecho
      </button>
    </div>
  );
}

// ── Uno: qué es, cómo se llama, y desvincular ────────────────────────────────

/**
 * **Entre caja y comandero se cambia aquí** (Anexo 11.3), sin volver a vincular: la caja
 * de la barra que pasa a ser la tablet de la terraza. **El aparato para fichar** vive en
 * la pantalla de fichar de Estook, con su llave, y no en Estook TPV: para que sea otra
 * cosa se desvincula y se vincula otra vez; aquí solo se le cambia el nombre.
 */
const SE_CAMBIA_ENTRE = ['caja', 'comandero'] as const;

function ElAparato({
  aparato,
  esEste,
  datos,
}: {
  readonly aparato: UnAparato;
  readonly esEste: boolean;
  readonly datos: LosAparatosDeLaApi;
}) {
  const { cliente, bloquear } = usarSesion();
  const cache = useQueryClient();
  const [nombre, setNombre] = useState(aparato.nombre);
  const [seguro, setSeguro] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [paraLaApp, setParaLaApp] = useState<CodigoParaVincular | null>(null);
  const [paraVolver, setParaVolver] = useState<CodigoParaVincular | null>(null);
  const seCambiaLoQueEs = aparato.funcion === 'caja' || aparato.funcion === 'comandero';
  // **«Pasar a la app»** (0119): esta caja, si es la del navegador.
  const sePasaALaApp = esEste && aparato.funcion === 'caja' && laCajaParaWindows() === null;

  async function pasarALaApp() {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<CodigoParaVincular>(
      'sacar_codigo_para_pasar_a_la_app',
      {},
    );
    setOcupado(false);
    if (respuesta.ok) setParaLaApp(respuesta.datos);
    else setError(respuesta.error);
  }

  // **«Volver a vincular»** (28-oct): otro aparato de aquí, que borró la app o se reinstaló.
  // Se recupera el mismo, sin duplicarlo; este no, que ya está aquí.
  const seVuelveAVincular = !esEste && esDeEstookTpv(aparato.funcion);

  async function volverAVincular() {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<CodigoParaVincular>(
      'sacar_codigo_para_volver_a_vincular',
      { terminal_id: aparato.id },
    );
    setOcupado(false);
    if (respuesta.ok) setParaVolver(respuesta.datos);
    else setError(respuesta.error);
  }

  if (paraLaApp !== null) {
    return (
      <ElCodigo
        paraLaApp
        codigo={{ ...paraLaApp, nombre: aparato.nombre }}
        alAcabar={() => {
          setParaLaApp(null);
        }}
      />
    );
  }

  if (paraVolver !== null) {
    return (
      <ElCodigo
        vuelve
        codigo={{ ...paraVolver, nombre: aparato.nombre }}
        alAcabar={() => {
          setParaVolver(null);
          void cache.invalidateQueries({ queryKey: ['los_aparatos'] });
        }}
      />
    );
  }

  async function guardar(que: QueSera) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar('cambiar_aparato', {
      terminal_id: aparato.id,
      ...que,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    setGuardado(true);
    await cache.invalidateQueries({ queryKey: ['los_aparatos'] });
    // Si este aparato pasa a ser otra cosa, se bloquea y vuelve con lo que es ahora.
    if (esEste && que.funcion !== aparato.funcion) bloquear();
  }

  function renombrar() {
    void guardar({
      funcion: aparato.funcion,
      nombre: nombre.trim(),
      ...(aparato.dueno === null ? {} : { persona_id: aparato.dueno.id }),
      ...(aparato.cajon === null ? {} : { cajon_id: aparato.cajon.id }),
    });
  }

  async function elegirImpresora(impresoraId: string) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar('elegir_donde_imprime', {
      terminal_id: aparato.id,
      impresora_id: impresoraId === '' ? null : impresoraId,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await cache.invalidateQueries({ queryKey: ['los_aparatos'] });
  }

  async function desvincular() {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar<{ eraEste: boolean }>('desvincular_aparato', {
      terminal_id: aparato.id,
    });
    setOcupado(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await cache.invalidateQueries({ queryKey: ['los_aparatos'] });
    // Si era este, al bloquear el latido dirá que ya no está vinculado.
    if (respuesta.datos.eraEste) bloquear();
    else irA('ajustes/aparatos');
  }

  return (
    <div className="flex max-w-[44rem] flex-col gap-e5">
      <button
        type="button"
        onClick={() => {
          irA('ajustes/aparatos');
        }}
        className="self-start text-secundario font-semibold text-texto-tenue"
      >
        ‹ Aparatos
      </button>
      <div className="flex flex-col">
        <h1 className="text-cifra-media font-bold">
          {aparato.nombre}
          {esEste ? ' · este aparato' : ''}
        </h1>
        <span className="text-secundario text-texto-tenue">
          {loQueEs(aparato)} ·{' '}
          {aparato.enLinea ? 'en línea' : vistoHace(aparato.vistoEn).toLowerCase()}
          {aparato.version === null ? '' : ` · versión ${aparato.version}`}
        </span>
      </div>
      {error !== null && <ErrorEnCristiano error={error} />}
      <ElPermisoDelCentro aparato={aparato} />
      {guardado && seCambiaLoQueEs && (
        <p role="status" className="text-cuerpo font-semibold text-bien">
          Guardado
        </p>
      )}
      {seCambiaLoQueEs ? (
        <ElegirQueSera
          // Con lo guardado, vuelve a empezar desde lo que es ahora.
          key={`${aparato.funcion}·${aparato.nombre}·${aparato.dueno?.id ?? ''}·${aparato.cajon?.id ?? ''}`}
          cajones={datos.cajones}
          personas={datos.personas}
          losQueHay={datos.aparatos.filter((a) => a.id !== aparato.id).map((a) => a.nombre)}
          funciones={SE_CAMBIA_ENTRE}
          yaEs={{
            funcion: aparato.funcion,
            nombre: aparato.nombre,
            personaId: aparato.dueno?.id ?? null,
            cajonId: aparato.cajon?.id ?? null,
          }}
          textoDelBoton="Guardar"
          ocupado={ocupado}
          alElegir={(que) => {
            setGuardado(false);
            void guardar(que);
          }}
        />
      ) : (
        <label className="flex flex-col gap-e2">
          <span className="text-secundario font-semibold text-texto-tenue">Cómo se llama</span>
          <span className="flex flex-wrap gap-e3">
            <input
              value={nombre}
              maxLength={60}
              onChange={(e) => {
                setNombre(e.target.value);
                setGuardado(false);
              }}
              className="min-h-toque-cocina min-w-[16rem] flex-1 rounded-grande border-2 border-borde bg-superficie px-e4 text-seccion font-semibold"
            />
            <button
              type="button"
              disabled={ocupado || nombre.trim() === '' || nombre.trim() === aparato.nombre}
              onClick={renombrar}
              className="min-h-toque-cocina rounded-grande bg-charcoal px-e5 font-bold disabled:opacity-60"
            >
              {guardado ? 'Guardado' : 'Guardar'}
            </button>
          </span>
        </label>
      )}

      {/* **Dónde saca sus papeles** (0145; la cuenta, 0170): un comandero saca en su impresora la cuenta y los tickets. */}
      {(aparato.funcion === 'comandero' || aparato.funcion === 'caja') &&
        (datos.impresoras ?? []).length > 0 && (
          <label className="flex flex-col gap-e2 rounded-mayor bg-superficie p-e5">
            <span className="text-seccion font-bold">Saca la cuenta y los tickets en</span>
            <span className="text-cuerpo text-texto-suave">
              Salen en papel. Sin elegir, por la impresora de la caja.
            </span>
            <select
              value={aparato.imprimeEn ?? ''}
              disabled={ocupado}
              onChange={(e) => void elegirImpresora(e.currentTarget.value)}
              className="min-h-toque-cocina rounded-grande border-2 border-borde bg-fondo px-e4 text-seccion font-semibold"
            >
              <option value="">La de la caja</option>
              {(datos.impresoras ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nombre}
                </option>
              ))}
            </select>
          </label>
        )}

      {sePasaALaApp && (
        <section className="flex flex-col gap-e3 rounded-mayor border-2 border-info bg-info-suave p-e5">
          <span className="text-seccion font-bold">Pasar a la caja para Windows</span>
          <span className="text-cuerpo text-texto-suave">
            La misma caja en un programa, que imprime y abre el cajón. Descárgala, ábrela, y aquí
            sale el código que se le escribe.
          </span>
          <span className="flex flex-wrap gap-e3">
            <a
              href={DONDE_SE_DESCARGA}
              className="inline-flex min-h-toque-cocina items-center rounded-grande border-2 border-borde px-e5 font-bold"
            >
              Descargar
            </a>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void pasarALaApp()}
              className="min-h-toque-cocina rounded-grande bg-naranja px-e5 font-bold text-sobre-naranja disabled:opacity-60"
            >
              Pasar a la app
            </button>
          </span>
        </section>
      )}

      {seVuelveAVincular && (
        <section className="flex flex-col gap-e3 rounded-mayor bg-superficie p-e5">
          <span className="text-seccion font-bold">Volver a vincular</span>
          <span className="text-cuerpo text-texto-suave">
            Si en ese aparato borraron la app, cambiaron de navegador o es uno nuevo para lo mismo:
            vuelve {aparato.nombre}, con su nombre y lo suyo, sin crear otro.
          </span>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void volverAVincular()}
            className="min-h-toque-cocina self-start rounded-grande bg-charcoal px-e5 font-bold disabled:opacity-60"
          >
            Sacar el código
          </button>
        </section>
      )}

      <section className="flex flex-col gap-e3 rounded-mayor border-2 border-mal bg-mal-suave p-e5">
        <span className="text-seccion font-bold">¿Desvincular {aparato.nombre}?</span>
        <span className="text-cuerpo text-texto-suave">
          Deja de valer al momento: en su siguiente toque dirá que ya no está vinculado. Lo que
          tuviera sin subir, si se enciende con internet antes, se sube; si no, se pierde.
          {esEste
            ? ' Es este aparato: al desvincularlo, habrá que vincularlo otra vez para usarlo.'
            : ''}
        </span>
        {/* Lo cobrado sin internet no se pierde (0157): antes sube, luego se desvincula. */}
        {esEste && quedaLoCobrado(laCola()) ? (
          <span className="rounded-grande bg-atencion-suave p-e3 font-bold text-atencion">
            En este aparato hay cobros sin subir. Espera a que suban (lo dice «Por subir») y
            desvincúlalo después.
          </span>
        ) : seguro ? (
          <span className="flex flex-wrap gap-e3">
            <button
              type="button"
              disabled={ocupado}
              onClick={() => void desvincular()}
              className="min-h-toque-cocina rounded-grande bg-mal px-e5 font-bold text-fondo disabled:opacity-60"
            >
              Sí, desvincular
            </button>
            <button
              type="button"
              onClick={() => {
                setSeguro(false);
              }}
              className="min-h-toque-cocina rounded-grande border-2 border-borde px-e5 font-bold"
            >
              No
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSeguro(true);
            }}
            className="min-h-toque-cocina self-start rounded-grande border-2 border-mal px-e5 font-bold text-mal"
          >
            Desvincular
          </button>
        )}
      </section>
    </div>
  );
}
