import { useRef, useState } from 'react';
import {
  BotonDelAppcc,
  Elegible,
  FilaDelControl,
  Heroe,
  Nota,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
} from '@estook/appcc';
import {
  cantidad,
  conUnidad,
  LA_NORMA_DE_LA_RETIRADA,
  NOMBRE_DE_QUIEN_AVISA,
  NOMBRE_DEL_PASO_DE_LA_RETIRADA,
  PASOS_DE_LA_RETIRADA,
  QUIEN_AVISA_DE_LA_RETIRADA,
  type PasoDeLaRetirada,
  type QuienAvisaDeLaRetirada,
} from '@estook/dominio';
import {
  IconoAdelante,
  IconoAtencion,
  IconoDescargar,
  IconoDocumento,
  IconoEnviar,
  IconoHecho,
} from '@estook/iconos';
import { Cargando, clases, ErrorEnCristiano } from '@estook/ui';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import { EnGrande } from '../EnGrande.tsx';
import { usarBajar } from '../../ganchos/usarBajar.ts';
import type { ElLoteEntero, LaRetirada } from './contrato.ts';
import { diaLargo, entreDias } from './losDias.ts';

/** Han retirado un producto (0236, lámina 9): quién avisa, y cinco pasos de los que Estook hace lo que puede. */

const nombreDe = (r: { readonly codigo: string | null }, producto: string) =>
  r.codigo === null ? producto : `${producto} ${r.codigo}`;

export function EmpezarLaRetirada({
  lote,
  alCerrar,
  alEmpezar,
}: {
  readonly lote: ElLoteEntero;
  readonly alCerrar: () => void;
  readonly alEmpezar: (id: string) => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [aviso, setAviso] = useState<QuienAvisaDeLaRetirada | null>(null);
  const id = useRef(crypto.randomUUID());
  return (
    <PantallaDeUnTiron
      nombre="Retirar un producto"
      paso={[1, 6]}
      titulo={`Retirar ${nombreDe(lote, lote.producto)}`}
      guia="Quién ha avisado de que no se puede servir."
      alCerrar={alCerrar}
      pie={
        <BotonDelAppcc
          alto
          tono="rojo"
          icono={<IconoAtencion size={26} />}
          cargando={haciendo}
          disabled={aviso === null}
          onClick={() => {
            void hacer(
              'retirar_un_producto',
              { id: id.current, lotes: lote.lotes.map((l) => l.id), aviso },
              `APPCC · Retirar ${lote.producto}`,
            ).then((hecho) => {
              if (hecho !== null) alEmpezar(id.current);
            });
          }}
        >
          Empezar a retirarlo
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <div role="radiogroup" aria-label="Quién ha avisado" className="flex flex-col gap-[10px]">
        {QUIEN_AVISA_DE_LA_RETIRADA.map((q) => (
          <Elegible
            key={q}
            elegida={aviso === q}
            tipo={q === 'proveedor' ? 'reparto' : q === 'sanidad' ? 'sanidad' : 'mal'}
            titulo={NOMBRE_DE_QUIEN_AVISA[q]}
            {...(q === 'proveedor' && lote.proveedor !== null ? { debajo: lote.proveedor } : {})}
            alPulsar={() => {
              setAviso(q);
            }}
          />
        ))}
      </div>
      <Nota>Empezar no quita nada de la carta: se decide en el paso siguiente.</Nota>
    </PantallaDeUnTiron>
  );
}

export function LaRetiradaEntera({
  id,
  hoy,
  alCerrar,
}: {
  readonly id: string;
  readonly hoy: string;
  readonly alCerrar: () => void;
}) {
  const lectura = usarLectura<LaRetirada>('appcc_la_retirada', { retirada_id: id });
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const { bajar, bajando, bajado, error: noBaja } = usarBajar();
  const fallo = error ?? noBaja;
  const [viendoElAviso, setViendoElAviso] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [quitar, setQuitar] = useState<ReadonlySet<string> | null>(null);
  const r = lectura.data;

  if (r === undefined) {
    return (
      <PantallaDeUnTiron nombre="Producto retirado" paso={[1, 5]} alCerrar={alCerrar} pie={null}>
        {lectura.isError ? (
          <EnGrande
            tipo="nube"
            titulo="No se ha podido cargar"
            frase="Lo que ya se ha hecho está guardado."
            boton={{
              nombre: 'Volver a intentarlo',
              alPulsar: () => {
                void lectura.refetch();
              },
            }}
          />
        ) : (
          <Cargando que="la retirada" lineas={5} />
        )}
      </PantallaDeUnTiron>
    );
  }

  const hecho = new Map(r.pasos.map((p) => [p.paso, p]));
  const elDeAhora = PASOS_DE_LA_RETIRADA.find((p) => !hecho.has(p)) ?? null;
  const por =
    elDeAhora === null
      ? PASOS_DE_LA_RETIRADA.length + 1
      : PASOS_DE_LA_RETIRADA.indexOf(elDeAhora) + 1;
  const { contenido } = r;
  const conPlato = contenido.platos.filter((p) => p.platoId !== null);
  const servidos = contenido.platos.some((p) => p.servidos === null)
    ? null
    : contenido.platos.reduce((s, p) => s + (p.servidos ?? 0), 0);
  const marcados = quitar ?? new Set(conPlato.flatMap((p) => p.platoId ?? []));

  async function dar(
    paso: PasoDeLaRetirada,
    como: 'hecho' | 'no_hace_falta' | 'devuelto' | 'destruido',
    mas: object = {},
  ) {
    const bien = await hacer(
      'paso_de_la_retirada',
      { retirada_id: id, paso, como, ...mas },
      `APPCC · ${NOMBRE_DEL_PASO_DE_LA_RETIRADA[paso]}`,
      paso === 'destino',
    );
    if (bien !== null) setViendoElAviso(false);
  }

  const debajoDe: Readonly<Record<PasoDeLaRetirada, string>> = {
    venta:
      conPlato.length === 0
        ? 'Ningún plato de la carta lo lleva'
        : `${String(conPlato.length)} ${conPlato.length === 1 ? 'plato lo lleva' : 'platos lo llevan'}`,
    apartar:
      [
        ...(contenido.queda === null || contenido.queda === 0
          ? []
          : [conUnidad(cantidad(contenido.queda), contenido.unidad)]),
        ...contenido.hecho,
      ].join(' y ') || 'Mira en la cámara y en el congelador',
    sanidad: 'Texto preparado, si ya se ha servido',
    destino: r.puede.devolver ? 'Baja del Almacén solo' : 'Con el papel del proveedor',
    expediente: 'Todo en una hoja',
  };

  const pie = {
    venta: (
      <>
        <BotonDelAppcc
          alto
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={conPlato.length > 0 && marcados.size > 0 && !r.puede.agotar}
          onClick={() => {
            void dar('venta', 'hecho', { platos: [...marcados] });
          }}
        >
          {conPlato.length === 0 || marcados.size === 0
            ? 'No hay nada que quitar'
            : `Quitar ${String(marcados.size)} ${marcados.size === 1 ? 'plato' : 'platos'} de la carta`}
        </BotonDelAppcc>
        {conPlato.length > 0 && marcados.size > 0 && (
          <SegundaOpcion
            apagada={haciendo}
            alPulsar={() => {
              void dar('venta', 'no_hace_falta');
            }}
          >
            {r.puede.agotar ? 'No hace falta quitarlos' : 'Ya lo ha hecho quien lleva la carta'}
          </SegundaOpcion>
        )}
      </>
    ),
    apartar: (
      <BotonDelAppcc
        alto
        icono={<IconoHecho size={26} />}
        cargando={haciendo}
        onClick={() => {
          void dar('apartar', 'hecho');
        }}
      >
        Apartado y con su etiqueta
      </BotonDelAppcc>
    ),
    sanidad: (
      <>
        <BotonDelAppcc
          alto
          icono={<IconoDocumento size={24} />}
          onClick={() => {
            setViendoElAviso(true);
          }}
        >
          Ver el aviso
        </BotonDelAppcc>
        <SegundaOpcion
          apagada={haciendo}
          alPulsar={() => {
            void dar('sanidad', 'no_hace_falta');
          }}
        >
          No hace falta avisar
        </SegundaOpcion>
      </>
    ),
    destino: (
      <div className="grid gap-[10px] sm:grid-cols-2">
        <BotonDelAppcc
          alto
          cargando={haciendo}
          onClick={() => {
            void dar('destino', 'devuelto');
          }}
        >
          Devuelto
        </BotonDelAppcc>
        <BotonDelAppcc
          alto
          tono="blanco"
          cargando={haciendo}
          onClick={() => {
            void dar('destino', 'destruido');
          }}
        >
          Destruido
        </BotonDelAppcc>
      </div>
    ),
    expediente: (
      <BotonDelAppcc
        alto
        icono={<IconoDescargar size={26} />}
        cargando={haciendo || bajando !== null}
        onClick={() => {
          void (async () => {
            await dar('expediente', 'hecho');
            await bajar('appcc_hoja_en_pdf', { retirada_id: id });
          })();
        }}
      >
        Guardar el expediente
      </BotonDelAppcc>
    ),
  } as const;

  if (viendoElAviso) {
    return (
      <PantallaDeUnTiron
        nombre="El aviso para Sanidad"
        paso={[por, PASOS_DE_LA_RETIRADA.length]}
        titulo="El aviso para Sanidad"
        guia="Estook no lo envía. Se manda a la inspección de Sanidad de tu comunidad, que dice por dónde."
        alCerrar={alCerrar}
        alVolver={() => {
          setViendoElAviso(false);
        }}
        pie={
          <>
            <BotonDelAppcc
              alto
              icono={copiado ? <IconoHecho size={26} /> : <IconoEnviar size={24} />}
              onClick={() => {
                void mandarOCopiar(r.avisoParaSanidad).then((bien) => {
                  setCopiado(bien);
                });
              }}
            >
              {copiado ? 'Copiado' : 'Copiar o compartir'}
            </BotonDelAppcc>
            <SegundaOpcion
              apagada={haciendo}
              alPulsar={() => {
                void dar('sanidad', 'hecho');
              }}
            >
              Ya se ha avisado
            </SegundaOpcion>
          </>
        }
      >
        {error !== null && <ErrorEnCristiano error={error} />}
        <pre className="whitespace-pre-wrap break-words rounded-[20px] border border-borde bg-superficie p-[16px] text-[0.90625rem] [font-family:inherit] leading-relaxed">
          {r.avisoParaSanidad}
        </pre>
      </PantallaDeUnTiron>
    );
  }

  return (
    <PantallaDeUnTiron
      nombre="Producto retirado"
      paso={[por, PASOS_DE_LA_RETIRADA.length]}
      alCerrar={alCerrar}
      pie={
        elDeAhora === null ? (
          <>
            <BotonDelAppcc alto icono={<IconoAdelante size={26} />} onClick={alCerrar}>
              Volver
            </BotonDelAppcc>
            <SegundaOpcion
              apagada={bajando !== null}
              alPulsar={() => {
                void bajar('appcc_hoja_en_pdf', { retirada_id: id });
              }}
            >
              Descargar el expediente
            </SegundaOpcion>
          </>
        ) : (
          pie[elDeAhora]
        )
      }
    >
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {bajado !== null && <Nota>Descargado: {bajado}</Nota>}
      <Heroe
        tono={elDeAhora === null ? 'hecho' : 'mal'}
        arriba={elDeAhora === null ? 'Expediente guardado' : 'Producto retirado'}
        titulo={nombreDe(r, r.nombre)}
        debajo={`${
          r.aviso === 'proveedor' && r.proveedor !== null
            ? `Aviso de ${r.proveedor}`
            : r.aviso === 'nuestro'
              ? NOMBRE_DE_QUIEN_AVISA[r.aviso]
              : `Aviso de ${r.aviso === 'sanidad' ? 'Sanidad' : 'el proveedor'}`
        }, ${r.dia === hoy ? 'hoy' : `el ${diaLargo(r.dia, hoy)}`} a las ${r.hora}`}
      />
      <TarjetaDeFilas>
        {PASOS_DE_LA_RETIRADA.map((p, i) => {
          const suyo = hecho.get(p);
          const ahora = p === elDeAhora;
          return (
            <div
              key={p}
              aria-current={ahora ? 'step' : undefined}
              className={clases(ahora && 'bg-atencion-suave/60')}
            >
              <FilaDelControl
                delante={
                  <span
                    aria-hidden
                    className={clases(
                      'grid size-[38px] shrink-0 place-items-center rounded-redondo text-[0.9375rem] font-extrabold',
                      suyo !== undefined
                        ? 'bg-[#1f9a5e] text-white'
                        : ahora
                          ? 'bg-[#ff7a00] text-[#111c1f]'
                          : 'bg-borde/70 text-texto-suave',
                    )}
                  >
                    {suyo !== undefined ? <IconoHecho size={20} /> : String(i + 1)}
                  </span>
                }
                titulo={NOMBRE_DEL_PASO_DE_LA_RETIRADA[p]}
                debajo={
                  suyo === undefined
                    ? debajoDe[p]
                    : (suyo.texto ?? (suyo.como === 'no_hace_falta' ? 'No hacía falta' : 'Hecho'))
                }
              />
            </div>
          );
        })}
      </TarjetaDeFilas>

      {elDeAhora === 'venta' && conPlato.length > 0 && (
        <div className="flex flex-col gap-[8px]">
          <h3 className="text-[0.9375rem] font-extrabold">Qué se quita de la carta</h3>
          {conPlato.map((p) => (
            <Elegible
              key={p.platoId}
              varias
              chica
              elegida={marcados.has(p.platoId ?? '')}
              titulo={p.nombre}
              alPulsar={() => {
                const de = p.platoId ?? '';
                setQuitar(
                  marcados.has(de)
                    ? new Set([...marcados].filter((x) => x !== de))
                    : new Set([...marcados, de]),
                );
              }}
            />
          ))}
          <Nota>Salen como agotados hasta que alguien los vuelva a poner en Carta › Agotados.</Nota>
        </div>
      )}
      {elDeAhora === 'sanidad' && (
        <Nota>
          Se avisa si ya se ha servido o puede hacer daño a alguien. {LA_NORMA_DE_LA_RETIRADA}.
        </Nota>
      )}
      {elDeAhora === 'destino' && (
        <Nota>
          {r.puede.tirar
            ? 'Lo que queda de este lote baja del Almacén: como devolución o como merma.'
            : 'Se apunta aquí. Bajarlo del Almacén le toca a quien lo lleva.'}
        </Nota>
      )}
      {servidos !== null &&
        servidos > 0 &&
        contenido.desde !== null &&
        contenido.hasta !== null && (
          <Nota tono="azul">
            {String(servidos)} {servidos === 1 ? 'plato servido' : 'platos servidos'}{' '}
            {entreDias(contenido.desde, contenido.hasta, hoy).replace(/^./, (l) => l.toLowerCase())}
          </Nota>
        )}
      {r.sinVentas && elDeAhora !== null && (
        <Nota tono="azul">
          Sin Estook TPV no se sabe cuántos platos se sirvieron. Piénsalo antes de decidir si se
          avisa.
        </Nota>
      )}
    </PantallaDeUnTiron>
  );
}

function SegundaOpcion({
  apagada,
  alPulsar,
  children,
}: {
  readonly apagada: boolean;
  readonly alPulsar: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={apagada}
      onClick={alPulsar}
      className="min-h-toque font-bold disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** En el móvil, a la app que se elija; si no se puede, al portapapeles. Falso si no ha salido. */
async function mandarOCopiar(texto: string): Promise<boolean> {
  const compartir = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
  if (typeof compartir.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    try {
      await compartir.share({ text: texto });
      return false;
    } catch {
      // Se ha cerrado sin elegir, o el aparato no sabe: se copia.
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
