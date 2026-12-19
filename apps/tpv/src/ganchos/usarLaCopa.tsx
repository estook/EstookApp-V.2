import { useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  TOPES_DE_LA_DOSIS,
  centimos,
  conSimbolo,
  sinAcentos,
  type Centimos,
} from '@estook/dominio';
import {
  CAJA,
  Campo,
  CampoMoneda,
  Cargando,
  ErrorEnCristiano,
  PastillaQueSeElige,
  Segmentado,
} from '@estook/ui';
import type { BotonDeLaBotonera, LaCopa } from '../datos/tipos.ts';
import { FalloDeLaSala, type Resultado } from './usarLaSala.ts';
import { euros } from '../logica/texto.ts';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **La hoja de una copa** (0199, parte 2, punto 12; Richi, 19-dic: «el ron Brugal pregunta cosas sin
 * sentido»). Una copa no es un plato cualquiera: se le cambia **el precio, la dosis y sus refrescos**,
 * con un «Guardar». Fuera «Se vende a peso» y los grupos de otros platos.
 *
 * Si los refrescos los usan también otras copas, **pregunta para cuáles es el cambio**; sin decir nada,
 * solo para esta.
 */

type Orden = <T>(nombre: string, entrada: unknown) => Promise<Resultado<T>>;

/** Con menos, se ven todos de un vistazo: el buscador sobra. */
const CON_BUSCADOR = 5;

export function usarLaCopa({
  boton,
  puedeTocarLaCarta,
  orden,
  alCambiarLoQueSuma,
}: {
  readonly boton: BotonDeLaBotonera;
  readonly puedeTocarLaCarta: boolean;
  readonly orden: Orden;
  /** Abre el grupo entero, para lo que suma cada refresco (el Red Bull, 1 € más). */
  readonly alCambiarLoQueSuma: (grupoId: string) => void;
}): {
  readonly esCopa: boolean;
  readonly conQueId: string | null;
  readonly contenido: ReactNode;
  /** Hay algo escrito sin guardar. */
  readonly haCambiado: boolean;
  readonly sePuede: boolean;
  readonly guardando: boolean;
  readonly guardar: () => Promise<boolean>;
} {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const esCopa = boton.esCopa === true;
  const lectura = useQuery({
    queryKey: ['la_copa', boton.platoId],
    enabled: esCopa,
    queryFn: async () => {
      const respuesta = await cliente.consultar<LaCopa>('la_copa', { plato_id: boton.platoId });
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });
  const copa = lectura.data;

  const [precio, setPrecio] = useState<Centimos | null>(
    boton.precioCentimos === null ? null : centimos(boton.precioCentimos),
  );
  // Nulo: como está guardado. Así, si cambia por otro lado, se ve lo de ahora.
  const [modo, setModo] = useState<'casa' | 'otra' | null>(null);
  const [otra, setOtra] = useState<string | null>(null);
  const [refrescos, setRefrescos] = useState<ReadonlySet<string> | null>(null);
  const [libres, setLibres] = useState<ReadonlySet<string> | null>(null);
  const [busca, setBusca] = useState('');
  const [para, setPara] = useState<'esta' | 'todas'>('esta');
  const [guardando, setGuardando] = useState(false);

  const base = { esCopa, conQueId: copa?.grupoId ?? null, guardando };
  if (copa === undefined) {
    return {
      ...base,
      contenido:
        lectura.error instanceof FalloDeLaSala ? (
          <ErrorEnCristiano error={lectura.error.error} />
        ) : (
          <Cargando que="la copa" />
        ),
      haCambiado: false,
      sePuede: false,
      guardar: () => Promise.resolve(false),
    };
  }

  const comoEsta = copa.dosisMl === copa.dosisDeLaCasaMl ? 'casa' : 'otra';
  const elModo = modo ?? comoEsta;
  const laOtra = otra ?? (comoEsta === 'otra' ? String(copa.dosisMl ?? '') : '');
  const escrita = /^\d{1,4}$/.test(laOtra.trim()) ? Number(laOtra.trim()) : null;
  const dosis = elModo === 'casa' ? copa.dosisDeLaCasaMl : escrita;
  const dosisBien =
    !copa.puedeCambiarLaDosis ||
    (dosis !== null && dosis >= TOPES_DE_LA_DOSIS.minimoMl && dosis <= TOPES_DE_LA_DOSIS.maximoMl);

  const deAntes = new Set(copa.refrescos.filter((r) => r.puesto).map((r) => r.productoId));
  const libresDeAntes = new Set(copa.sinRefresco.filter((l) => l.puesto).map((l) => l.nombre));
  const puestos = refrescos ?? deAntes;
  const sinNada = libres ?? libresDeAntes;
  const cambiaElPrecio = puedeTocarLaCarta && precio !== null && precio !== boton.precioCentimos;
  const cambiaLaDosis = copa.puedeCambiarLaDosis && dosis !== copa.dosisMl;
  const cambiaConQue = !sonLosMismos(puestos, deAntes) || !sonLosMismos(sinNada, libresDeAntes);

  const buscado = sinAcentos(busca.trim());
  // Los suyos primero: se ve de un vistazo con qué se pide hoy.
  const salen = [...copa.refrescos]
    .sort((a, b) => Number(b.puesto) - Number(a.puesto))
    .filter((r) => buscado === '' || sinAcentos(r.nombre).includes(buscado));

  async function guardar(): Promise<boolean> {
    setGuardando(true);
    const hecho = await orden('cambiar_la_copa', {
      plato_id: boton.platoId,
      ...(cambiaElPrecio ? { precio_centimos: precio } : {}),
      ...(cambiaLaDosis ? { dosis_ml: dosis } : {}),
      ...(cambiaConQue
        ? { con_que: { refrescos: [...puestos], sin_refresco: [...sinNada], para } }
        : {}),
    });
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['la_copa'] }),
      cache.invalidateQueries({ queryKey: ['grupos_de_opciones'] }),
      cache.invalidateQueries({ queryKey: ['mis_fichas'] }),
    ]);
    setGuardando(false);
    return hecho.ok;
  }

  const laBotella = copa.botella ?? 'su botella';
  const contenido = (
    <>
      <div className="flex flex-wrap items-start gap-e4">
        {puedeTocarLaCarta ? (
          <div className="w-[10rem]">
            <CampoMoneda etiqueta="Precio en sala, con IVA" valor={precio} alCambiar={setPrecio} />
          </div>
        ) : (
          <p className="text-secundario text-texto-suave">
            {boton.precioCentimos === null ? 'Sin precio' : `${euros(boton.precioCentimos)} €`}, el
            de tu carta. El precio lo cambia quien puede cambiar la carta.
          </p>
        )}
        <div className="flex flex-col gap-e1">
          <span className="text-secundario font-medium text-texto-suave">Dosis</span>
          {copa.puedeCambiarLaDosis ? (
            <div className="flex flex-wrap items-center gap-e2">
              <Segmentado
                etiqueta="Dosis"
                valor={elModo}
                opciones={[
                  { valor: 'casa', texto: `${String(copa.dosisDeLaCasaMl)} ml · la de la casa` },
                  { valor: 'otra', texto: 'Otra' },
                ]}
                alElegir={setModo}
              />
              {elModo === 'otra' && (
                <label className="flex items-center gap-e2 text-secundario text-texto-suave">
                  <input
                    aria-label="Mililitros"
                    inputMode="numeric"
                    value={laOtra}
                    maxLength={4}
                    onChange={(e) => {
                      setOtra(e.target.value);
                    }}
                    className={`${CAJA} max-w-[5.5rem]`}
                  />
                  ml
                </label>
              )}
            </div>
          ) : (
            <p className="text-cuerpo">
              {copa.dosisMl === null
                ? 'Lo que lleva se cambia en Estook › Escandallos.'
                : `${String(copa.dosisMl)} ml de ${laBotella}. La cambia quien puede cambiar la carta y Escandallos.`}
            </p>
          )}
        </div>
      </div>
      {copa.puedeCambiarLaDosis && (
        <p className="text-secundario text-texto-suave">
          {dosisBien
            ? `Al venderla, el almacén baja ${String(dosis)} ml de ${laBotella}${puestos.size > 0 ? ' y una unidad del refresco' : ''}.`
            : `La dosis va de ${String(TOPES_DE_LA_DOSIS.minimoMl)} a ${String(TOPES_DE_LA_DOSIS.maximoMl)} ml.`}
        </p>
      )}

      <section aria-label="Sus refrescos" className="flex flex-col gap-e3">
        <div className="flex flex-wrap items-baseline gap-x-e2">
          <h3 className="text-cuerpo font-bold">Sus refrescos</h3>
          <span className="text-secundario text-texto-suave">
            {puestos.size + sinNada.size === 0
              ? 'Sin ninguno: al pedirla no se pregunta'
              : 'Al pedirla se elige uno'}
          </span>
        </div>
        {copa.refrescos.length > CON_BUSCADOR && (
          <Campo
            etiqueta="Buscar un refresco"
            placeholder="Coca-Cola, tónica…"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
            }}
          />
        )}
        <div className="flex flex-wrap gap-e2">
          {salen.map((r) => (
            <PastillaQueSeElige
              key={r.productoId}
              conMarca
              puesta={puestos.has(r.productoId)}
              alPulsar={() => {
                setRefrescos(conOtro(puestos, r.productoId));
              }}
            >
              {r.nombre}
              {r.suma === 0 ? '' : ` · ${r.suma > 0 ? '+' : ''}${conSimbolo(centimos(r.suma))}`}
            </PastillaQueSeElige>
          ))}
          {buscado === '' &&
            copa.sinRefresco.map((l) => (
              <PastillaQueSeElige
                key={l.nombre}
                conMarca
                puesta={sinNada.has(l.nombre)}
                alPulsar={() => {
                  setLibres(conOtro(sinNada, l.nombre));
                }}
              >
                {l.nombre}
              </PastillaQueSeElige>
            ))}
        </div>
        {copa.refrescos.length === 0 ? (
          <p className="text-secundario text-texto-suave">
            Aún no hay refrescos por unidades en el almacén: se dan de alta en Estook › Almacén.
          </p>
        ) : (
          salen.length === 0 && (
            <p className="text-secundario text-texto-suave">
              Ningún refresco de tu almacén se llama así.
            </p>
          )
        )}
        {cambiaConQue && copa.tambienEn.length > 0 && (
          <div className="flex flex-col gap-e2 rounded-mayor bg-atencion-suave p-e3">
            <p className="text-cuerpo">
              <strong>¿Para cuáles es el cambio?</strong> Estos refrescos son también los de{' '}
              {enLista(copa.tambienEn)}.
            </p>
            <div>
              <Segmentado
                etiqueta="Para cuáles es el cambio"
                valor={para}
                opciones={[
                  { valor: 'esta', texto: 'Solo esta copa' },
                  { valor: 'todas', texto: `Las ${String(copa.tambienEn.length + 1)} copas` },
                ]}
                alElegir={setPara}
              />
            </div>
          </div>
        )}
        {copa.grupoId !== null && !cambiaConQue && (
          <button
            type="button"
            onClick={() => {
              if (copa.grupoId !== null) alCambiarLoQueSuma(copa.grupoId);
            }}
            className="min-h-toque self-start text-secundario font-semibold text-naranja-en-oscuro"
          >
            Cambiar lo que suma cada uno
          </button>
        )}
      </section>
    </>
  );

  return {
    ...base,
    contenido,
    haCambiado: cambiaElPrecio || cambiaLaDosis || cambiaConQue,
    sePuede: dosisBien && (!puedeTocarLaCarta || precio !== null || boton.precioCentimos === null),
    guardar,
  };
}

const sonLosMismos = (a: ReadonlySet<string>, b: ReadonlySet<string>) =>
  a.size === b.size && [...a].every((x) => b.has(x));

function conOtro(de: ReadonlySet<string>, cual: string): ReadonlySet<string> {
  const otros = new Set(de);
  if (!otros.delete(cual)) otros.add(cual);
  return otros;
}

/** «Beefeater», «Beefeater y Red Label», «Beefeater, Red Label y 4 más». */
function enLista(nombres: readonly string[]): string {
  if (nombres.length > 3) {
    return `${nombres.slice(0, 2).join(', ')} y ${String(nombres.length - 2)} más`;
  }
  if (nombres.length <= 1) return nombres[0] ?? '';
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1] ?? ''}`;
}
