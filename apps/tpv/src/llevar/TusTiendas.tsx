import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { RETRASOS_DE_UBER, type PausaDeUber } from '@estook/dominio';
import {
  IconoCandado,
  IconoCerrar,
  IconoFlechaAbajo,
  IconoFlechaDerecha,
  IconoMoto,
  IconoPausa,
  IconoReproducir,
  IconoTarda,
} from '@estook/iconos';
import { ErrorEnCristiano, Hoja, LogoDePlataforma, SenalDeOnline } from '@estook/ui';
import { usarAcciones } from '../ganchos/usarLaSala.ts';
import { laHora } from '../logica/texto.ts';
import {
  comoSeAbre,
  comoSePausa,
  cuandoSeAbre,
  elResumenDeLasTiendas,
  hastaCuando,
  type Canal,
  type LaPausa,
  type UnaTienda,
} from './lasTiendas.ts';

/**
 * **Tus tiendas** (0265; Richi, 31-dic: «te falla el repartidor y quitas el online, tienes demasiado trabajo y
 * pausas el Uber o Glovo; que se active solo o hasta que lo actives»). Arriba, un solo botón con sus logos y lo
 * que no está como siempre; al tocarlo, una tarjeta por tienda con su interruptor.
 *
 *   · Al apagarla pregunta **hasta cuándo**: un rato, mañana, o hasta que la abra el local. Sin elegir, no
 *     se pausa nada: un toque sin querer no cierra una tienda.
 *   · En la online, **el domicilio va aparte**: se quita él solo y se sigue vendiendo para recoger.
 *   · Abajo, todas a la vez. Si una plataforma no contesta, las demás se pausan igual.
 */

const COLOR: Readonly<Record<Canal, string>> = {
  online: '#ff7a00',
  uber_eats: '#06c167',
  glovo: '#ffc244',
};

function ElLogo({ de, tam }: { readonly de: Canal; readonly tam: number }) {
  return de === 'online' ? <SenalDeOnline tam={tam} /> : <LogoDePlataforma id={de} tam={tam} />;
}

/** El botón de arriba, con los logos de las suyas. */
export function BotonDeTusTiendas({
  tiendas,
  ahora,
  alAbrir,
}: {
  readonly tiendas: readonly UnaTienda[];
  readonly ahora: number;
  readonly alAbrir: () => void;
}) {
  const { titulo, debajo, tono } = elResumenDeLasTiendas(tiendas, ahora);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`Tus tiendas: ${titulo}. ${debajo}`}
      onClick={alAbrir}
      className={`vidrio inline-flex h-[46px] min-w-0 items-center gap-[10px] rounded-[14px] pl-[7px] pr-e3 text-left letra-[14px] font-bold ${tono === 'mal' ? 'tienda-parada' : ''}`}
    >
      <span className="flex shrink-0 gap-1">
        {tiendas.map((t) => (
          <span key={t.id} className={t.pausa === null ? undefined : 'logo-en-pausa'}>
            <ElLogo de={t.id} tam={30} />
          </span>
        ))}
      </span>
      <span className="min-w-0 leading-[1.15]">
        <span className="flex items-center gap-[7px]">
          <span
            aria-hidden
            className={`punto-de-la-tienda ${tono === 'mal' ? 'rojo' : tono === 'atencion' ? 'ambar' : ''}`}
          />
          <span className="truncate">{titulo}</span>
          <IconoFlechaAbajo size={16} aria-hidden className="shrink-0" />
        </span>
        <small className="block truncate letra-[12px] font-semibold text-texto-tenue">
          {debajo}
        </small>
      </span>
    </button>
  );
}

const UN_RATO: readonly { readonly pausa: PausaDeUber; readonly dice: string }[] = [
  { pausa: '15', dice: '15 min' },
  { pausa: '30', dice: '30 min' },
  { pausa: '60', dice: '1 hora' },
  { pausa: 'manana', dice: 'Mañana' },
];

/** «¿Hasta cuándo?»: vuelve sola a su hora, o la abre el local. */
function HastaCuando({
  de,
  conAMano,
  haciendo,
  alElegir,
}: {
  /** «Glovo», «el domicilio», «todas»: para quien no ve la tarjeta. */
  readonly de: string;
  readonly conAMano: boolean;
  readonly haciendo: boolean;
  readonly alElegir: (pausa: PausaDeUber) => void;
}) {
  // Se despliega dentro de su tarjeta: en una pantalla baja, la pregunta tiene que verse entera.
  const donde = useRef<HTMLDivElement>(null);
  useEffect(() => {
    donde.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div
      ref={donde}
      role="group"
      aria-label={`Pausar ${de}: ¿hasta cuándo?`}
      className="hasta-cuando"
    >
      <p>¿Hasta cuándo? Vuelve a abrirse sola</p>
      <div className="grid grid-cols-4 gap-[7px]">
        {UN_RATO.map((r) => (
          <button
            key={r.pausa}
            type="button"
            disabled={haciendo}
            onClick={() => {
              alElegir(r.pausa);
            }}
          >
            {r.dice}
          </button>
        ))}
      </div>
      {conAMano && (
        <button
          type="button"
          disabled={haciendo}
          onClick={() => {
            alElegir('a_mano');
          }}
          className="a-mano"
        >
          <IconoCandado size={18} aria-hidden />
          Hasta que la abra yo
        </button>
      )}
    </div>
  );
}

function Llave({
  nombre,
  puesta,
  haciendo,
  alTocar,
}: {
  readonly nombre: string;
  readonly puesta: boolean;
  readonly haciendo: boolean;
  readonly alTocar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={puesta}
      aria-label={nombre}
      disabled={haciendo}
      onClick={alTocar}
      className="llave-de-la-tienda"
    >
      <span aria-hidden />
    </button>
  );
}

/** La línea del estado: el punto, qué pasa y, en pausa, cambiar hasta cuándo. */
function ElEstado({
  tono,
  children,
}: {
  readonly tono: 'bien' | 'mal' | 'ambar' | 'gris';
  readonly children: ReactNode;
}) {
  return (
    <small className={`estado-de-la-tienda es-${tono}`}>
      <span
        aria-hidden
        className={`punto-de-la-tienda ${tono === 'mal' ? 'rojo' : tono === 'bien' ? '' : tono}`}
      />
      <span className="min-w-0">{children}</span>
    </small>
  );
}

type Preguntando = Canal | 'domicilio' | 'todas' | null;

export function HojaDeTusTiendas({
  tiendas,
  ahora,
  sinConectar,
  alConectar,
  alCerrar,
}: {
  readonly tiendas: readonly UnaTienda[];
  readonly ahora: number;
  /** Las que el local no tiene todavía. */
  readonly sinConectar: readonly { readonly id: 'uber_eats' | 'glovo'; readonly nombre: string }[];
  /** Nulo: se conectan en la caja, con permiso para los ajustes. */
  readonly alConectar: (() => void) | null;
  readonly alCerrar: () => void;
}) {
  const ejecutar = usarAcciones();
  const [preguntando, setPreguntando] = useState<Preguntando>(null);
  const [conRetraso, setConRetraso] = useState(false);
  const [haciendo, setHaciendo] = useState<Preguntando>(null);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);

  async function hacer(
    que: Exclude<Preguntando, null>,
    ordenes: readonly { nombre: string; entrada: unknown }[],
  ) {
    setHaciendo(que);
    setFallo(null);
    // Todas a la vez: si Glovo tarda, Uber no le espera.
    const hechas = await Promise.all(ordenes.map((o) => ejecutar(o.nombre, o.entrada)));
    setHaciendo(null);
    setPreguntando(null);
    setConRetraso(false);
    const mal = hechas.find((h) => !h.ok);
    if (mal?.ok === false) setFallo(mal.error);
  }
  const ocupado = haciendo !== null;
  const abiertas = tiendas.filter((t) => t.pausa === null);
  const preguntar = (que: Exclude<Preguntando, null>) => {
    setConRetraso(false);
    setPreguntando((antes) => (antes === que ? null : que));
  };
  /** Encendida, pregunta hasta cuándo; en pausa, se abre ya. */
  const alTocarLaLlave = (que: Canal | 'domicilio', pausa: LaPausa | null) => () => {
    if (pausa === null) preguntar(que);
    else void hacer(que, [comoSeAbre(que)]);
  };
  const alElegir = (que: Canal | 'domicilio') => (pausa: PausaDeUber) => {
    void hacer(que, [comoSePausa(que, pausa)]);
  };

  return (
    <Hoja
      abierta
      enMedio
      titulo="Tus tiendas"
      alCerrar={alCerrar}
      cabecera={
        <header className="flex items-center gap-e3 px-[18px] pb-e2 pt-e4">
          <h2 className="min-w-0 flex-1 letra-[20px] font-extrabold leading-[1.2]">Tus tiendas</h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={alCerrar}
            className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[var(--relieve-fuerte)]"
          >
            <IconoCerrar size={20} aria-hidden />
          </button>
        </header>
      }
      pie={
        tiendas.length > 1 ? (
          <div className="flex w-full flex-col">
            {preguntando === 'todas' && (
              <HastaCuando
                de="todas"
                conAMano={abiertas.every((t) => t.conAMano)}
                haciendo={ocupado}
                alElegir={(pausa) => {
                  void hacer(
                    'todas',
                    abiertas.map((t) => comoSePausa(t.id, pausa)),
                  );
                }}
              />
            )}
            {abiertas.length > 0 ? (
              <button
                type="button"
                aria-expanded={preguntando === 'todas'}
                disabled={ocupado}
                onClick={() => {
                  preguntar('todas');
                }}
                className="todas-las-tiendas"
              >
                <IconoPausa size={18} aria-hidden />
                {preguntando === 'todas' ? 'Dejarlas como están' : 'Pausar todas'}
              </button>
            ) : (
              <button
                type="button"
                disabled={ocupado}
                onClick={() =>
                  void hacer(
                    'todas',
                    tiendas.map((t) => comoSeAbre(t.id)),
                  )
                }
                className="todas-las-tiendas boton-naranja"
              >
                <IconoReproducir size={18} aria-hidden />
                Abrir todas
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-[10px]">
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        {tiendas.map((t) => (
          <section
            key={t.id}
            aria-label={t.nombre}
            aria-busy={haciendo === t.id}
            style={{ '--suyo': COLOR[t.id] } as CSSProperties}
            className={`una-tienda ${t.pausa === null ? '' : 'en-pausa'}`}
          >
            <div className="flex items-center gap-e3">
              <span className={t.pausa === null ? undefined : 'logo-en-pausa'}>
                <ElLogo de={t.id} tam={46} />
              </span>
              <span className="min-w-0 flex-1 leading-[1.25]">
                <b className="block letra-[16.5px] font-extrabold">{t.nombre}</b>
                {t.pausa !== null ? (
                  <ElEstado tono="mal">{cuandoSeAbre(t.pausa, ahora)}</ElEstado>
                ) : t.cerrada !== null ? (
                  <ElEstado tono="gris">Cerrada · {t.cerrada}</ElEstado>
                ) : t.retraso !== null ? (
                  <ElEstado tono="ambar">
                    +{t.retraso.minutos} min · hasta las{' '}
                    {laHora(new Date(t.retraso.hastaMs).toISOString())}
                  </ElEstado>
                ) : (
                  <ElEstado tono="bien">Abierta · {t.abierta.toLowerCase()}</ElEstado>
                )}
              </span>
              <Llave
                nombre={`${t.nombre}, recibiendo pedidos`}
                puesta={t.pausa === null}
                haciendo={ocupado}
                alTocar={alTocarLaLlave(t.id, t.pausa)}
              />
            </div>
            {preguntando === t.id && (
              <HastaCuando
                de={t.nombre}
                conAMano={t.conAMano}
                haciendo={ocupado}
                alElegir={alElegir(t.id)}
              />
            )}
            {t.domicilio !== null && t.pausa === null && (
              <>
                <div className="renglon-de-la-tienda">
                  <IconoMoto size={20} aria-hidden className="shrink-0" />
                  <span className="min-w-0 flex-1 leading-[1.25]">
                    <b className="block letra-[14.5px] font-bold">A domicilio</b>
                    <small
                      className={`block letra-[12.5px] font-semibold ${t.domicilio.pausa === null ? 'text-texto-tenue' : 'text-mal'}`}
                    >
                      {t.domicilio.pausa === null
                        ? 'Se quita sin cerrar la tienda'
                        : `Solo para recoger, ${
                            t.domicilio.pausa.hastaMs === null
                              ? 'hasta que lo pongas'
                              : hastaCuando(t.domicilio.pausa, ahora)
                          }`}
                    </small>
                  </span>
                  <Llave
                    nombre="A domicilio"
                    puesta={t.domicilio.pausa === null}
                    haciendo={ocupado}
                    alTocar={alTocarLaLlave('domicilio', t.domicilio.pausa)}
                  />
                </div>
                {preguntando === 'domicilio' && (
                  <HastaCuando
                    de="el domicilio"
                    conAMano
                    haciendo={ocupado}
                    alElegir={alElegir('domicilio')}
                  />
                )}
              </>
            )}
            {t.id === 'uber_eats' && t.pausa === null && (
              <>
                <button
                  type="button"
                  aria-expanded={conRetraso}
                  onClick={() => {
                    setPreguntando(null);
                    setConRetraso(!conRetraso);
                  }}
                  className="renglon-de-la-tienda"
                >
                  <IconoTarda size={20} aria-hidden className="shrink-0" />
                  <span className="min-w-0 flex-1 text-left leading-[1.25]">
                    <b className="block letra-[14.5px] font-bold">Vamos con retraso</b>
                    <small className="block letra-[12.5px] font-semibold text-texto-tenue">
                      {t.retraso === null
                        ? 'Durante una hora, el cliente ve una entrega más tarde'
                        : `Se quita solo a las ${laHora(new Date(t.retraso.hastaMs).toISOString())}`}
                    </small>
                  </span>
                  <IconoFlechaDerecha
                    size={18}
                    aria-hidden
                    className={`mr-[17px] shrink-0 transition-transform ${conRetraso ? 'rotate-90' : ''}`}
                  />
                </button>
                {conRetraso && (
                  <div
                    role="group"
                    aria-label="Vamos con retraso"
                    className="hasta-cuando grid grid-cols-3 gap-[7px]"
                  >
                    {RETRASOS_DE_UBER.map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-label={`Retraso de ${String(m)} min`}
                        disabled={ocupado}
                        onClick={() =>
                          void hacer('uber_eats', [
                            { nombre: 'retrasar_la_tienda_de_uber', entrada: { minutos: m } },
                          ])
                        }
                      >
                        +{m} min
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        ))}
        {sinConectar.map((p) => (
          <div key={p.id} className="una-tienda sin-conectar flex items-center gap-e3">
            <LogoDePlataforma id={p.id} tam={34} apagado />
            <span className="min-w-0 flex-1 letra-[14.5px] font-bold">
              {p.nombre}
              <small className="block letra-[12.5px] font-semibold text-texto-tenue">
                Sin conectar
              </small>
            </span>
            {alConectar !== null && (
              <button type="button" onClick={alConectar} className="conectar">
                Conectar
              </button>
            )}
          </div>
        ))}
      </div>
    </Hoja>
  );
}

/** Las tiendas del local, y si hay algo que recordar aunque se esté en otra pestaña. */
export function hayAlgunaParada(tiendas: readonly UnaTienda[]): boolean {
  return tiendas.some((t) => t.pausa !== null || t.retraso !== null || t.domicilio?.pausa != null);
}
