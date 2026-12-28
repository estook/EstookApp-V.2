import { useState } from 'react';
import {
  ALERGENOS,
  cuandoCaduca,
  DIAS_COMO_MUCHO_DESCONGELADO,
  DIAS_DE_LA_MUESTRA,
  elCodigoDeLoElaborado,
  enSuOrden,
  fechaOperativa,
  GRADOS_CON_HUEVO_CRUDO,
  HORAS_CON_HUEVO_CRUDO,
  laEtiquetaEscrita,
  NOMBRE_CORTO_DEL_ALERGENO,
  pareceConHuevoCrudo,
  type Alergeno,
  type EtiquetaEscrita,
  type TipoDeEtiqueta,
} from '@estook/dominio';
import { Cargando, clases, ErrorEnCristiano } from '@estook/ui';
import {
  IconoAnadir,
  IconoEtiqueta,
  IconoHecho,
  IconoHistorial,
  IconoImprimir,
  IconoQuitar,
  IconoReloj,
} from '@estook/iconos';
import type {
  AppccDeHoy,
  LoDeLaCocina,
  PorDondeSale,
  UnaElaboracion,
  UnaEtiqueta,
  UnProceso,
  UnProductoDeLaCocina,
} from './contrato.ts';
import { HOJAS_DE_PEGATINAS, imprimirEnHojas } from './enHojaDePegatinas.ts';
import { LaEtiqueta } from './LaEtiqueta.tsx';
import { ElegirQueEs, Fichas, type LoElegido } from './LoQueLlevaSuTiempo.tsx';
import {
  BotonDelAppcc,
  DeDonde,
  Elegible,
  Heroe,
  Momento,
  Nota,
  PantallaDeUnTiron,
  Porque,
  type TipoDeControl,
} from './piezas.tsx';
import { usarHacerEnElAppcc, usarLaPuerta, usarLeer } from './puerta.tsx';

/**
 * Etiquetar (0236, lámina 5; 0238). **Etiquetar es registrar**: al sacarla queda apuntado qué es, quién lo
 * hizo, cuándo y hasta cuándo vale, y no se apunta dos veces.
 *
 * Cuánto dura una salsa no lo dice la ley ni lo dice Estook: se pregunta la primera vez, y después se propone
 * lo mismo. Con huevo crudo, 24 horas, y eso sí es ley.
 */

const TIPOS: readonly (readonly [TipoDeEtiqueta, TipoDeControl, string])[] = [
  ['elaborado', 'calor', 'Elaborado'],
  ['abierto', 'genero', 'Abierto'],
  ['congelado', 'helado', 'Congelado'],
  ['descongelado', 'frio', 'Descongelado'],
];

const DEL_ALMACEN: ReadonlySet<TipoDeEtiqueta> = new Set(['abierto', 'congelado', 'descongelado']);

const enDias = (dias: number) =>
  dias === 0 ? 'Hoy mismo' : dias === 1 ? '1 día' : `${String(dias)} días`;

const deLaElaboracion = (e: UnaElaboracion): LoElegido => ({
  clave: e.clave,
  nombre: e.nombre,
  debajo:
    e.ultima === null
      ? e.cuando
      : [
          ...(e.ultima.cantidad === null ? [] : [e.ultima.cantidad]),
          e.ultima.conHuevoCrudo
            ? `${String(HORAS_CON_HUEVO_CRUDO)} horas`
            : enDias(e.ultima.dias ?? 0),
        ].join(' · '),
  manda: {
    ...(e.elaboracionId === null ? {} : { elaboracion_id: e.elaboracionId }),
    ...(e.platoId === null ? {} : { plato_id: e.platoId }),
  },
});

const elLote = (p: UnProductoDeLaCocina, tipo: TipoDeEtiqueta) =>
  p.lotes.find((l) => l.congelado === (tipo === 'descongelado')) ?? null;

const llegoEl = (dia: string) =>
  new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

const delProducto = (p: UnProductoDeLaCocina, tipo: TipoDeEtiqueta): LoElegido => {
  const lote = elLote(p, tipo);
  return {
    clave: p.id,
    nombre: p.nombre,
    debajo:
      lote === null
        ? null
        : [
            `Llegó el ${llegoEl(lote.llegoEl)}`,
            ...(lote.codigo === null ? [] : [`lote ${lote.codigo}`]),
          ].join(' · '),
    manda: { producto_id: p.id, ...(lote === null ? {} : { lote_id: lote.id }) },
  };
};

const DIAS_QUE_SE_PROPONEN: Readonly<Record<TipoDeEtiqueta, readonly number[]>> = {
  elaborado: [1, 2, 3, 4, 5, 7],
  abierto: [1, 2, 3, 5, 7, 30],
  congelado: [30, 60, 90, 180],
  descongelado: [0, 1, 2, 3],
  muestra: [DIAS_DE_LA_MUESTRA],
};

export function Etiquetar({
  datos,
  proceso = null,
  alCerrar,
}: {
  readonly datos: AppccDeHoy;
  /** Lo que se acaba de enfriar o descongelar: ya se sabe qué es. */
  readonly proceso?: UnProceso | null;
  readonly alCerrar: () => void;
}) {
  const { yo } = usarLaPuerta();
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const lectura = usarLeer<LoDeLaCocina>('appcc_para_la_cocina');
  const de = lectura.data;
  const zona = datos.plan?.zonaHoraria ?? 'Europe/Madrid';
  const conMuestra = datos.cocina?.hace.includes('encargos_de_mas_de_40') === true;

  const [tipo, setTipo] = useState<TipoDeEtiqueta>(
    proceso?.que === 'descongelar' ? 'descongelado' : 'elaborado',
  );
  const [elegido, setElegido] = useState<LoElegido | null>(() =>
    proceso === null
      ? null
      : {
          clave: proceso.elaboracionId ?? proceso.platoId ?? proceso.productoId ?? proceso.id,
          nombre: proceso.nombre,
          debajo: proceso.que === 'descongelar' ? 'Recién descongelado' : 'Recién enfriado',
          manda: {
            ...(proceso.elaboracionId === null ? {} : { elaboracion_id: proceso.elaboracionId }),
            ...(proceso.platoId === null ? {} : { plato_id: proceso.platoId }),
            ...(proceso.productoId === null ? {} : { producto_id: proceso.productoId }),
            ...(proceso.loteId === null ? {} : { lote_id: proceso.loteId }),
          },
        },
  );
  /** Lo que ha tocado quien etiqueta. Sin tocar, lo de la última vez. */
  const [puesto, setPuesto] = useState<{
    readonly dias?: number;
    readonly huevo?: boolean;
    readonly cantidad?: string;
    readonly pegatinas?: number;
    readonly alergenos?: readonly Alergeno[];
    readonly entero?: boolean;
    readonly cambiando?: boolean;
  }>({});
  const [hecha, setHecha] = useState<{
    readonly id: string;
    readonly escrita: EtiquetaEscrita;
    readonly cuantas: number;
    readonly salePor: PorDondeSale | null;
  } | null>(null);

  const laElaboracion =
    elegido === null ? undefined : de?.elaboraciones.find((e) => e.clave === elegido.clave);
  const elProducto =
    elegido?.manda.producto_id === undefined
      ? undefined
      : de?.productos.find((p) => p.id === elegido.manda.producto_id);
  const lote = elProducto?.lotes.find((l) => l.id === elegido?.manda.lote_id) ?? null;

  const ultima = tipo === 'elaborado' ? (laElaboracion?.ultima ?? null) : null;
  const huevo =
    tipo === 'elaborado' &&
    (puesto.huevo ??
      ultima?.conHuevoCrudo ??
      laElaboracion?.conHuevoCrudo ??
      (elegido !== null && pareceConHuevoCrudo(elegido.nombre)));
  const diasDeSiempre =
    tipo === 'elaborado'
      ? (ultima?.dias ?? null)
      : tipo === 'abierto'
        ? (elProducto?.diasAbierto ?? null)
        : tipo === 'congelado'
          ? (elProducto?.mesesCongelado ?? 0) * 30 || null
          : tipo === 'muestra'
            ? DIAS_DE_LA_MUESTRA
            : null;
  const dias = puesto.dias ?? diasDeSiempre;
  const cantidad = puesto.cantidad ?? ultima?.cantidad ?? '';
  const pegatinas = puesto.pegatinas ?? ultima?.pegatinas ?? 1;
  const sinFicha =
    elegido !== null &&
    elProducto === undefined &&
    elegido.manda.elaboracion_id === undefined &&
    elegido.manda.plato_id === undefined;
  const alergenos: readonly string[] =
    elProducto?.alergenos ??
    enSuOrden([
      ...((laElaboracion?.alergenos ?? []) as readonly Alergeno[]),
      ...(puesto.alergenos ?? []),
    ]);
  const seSabeCuantoDura = huevo || dias !== null;
  const listo = elegido !== null && seSabeCuantoDura;
  const abierto = elegido !== null && (puesto.cambiando === true || !seSabeCuantoDura);

  function elegir(cual: LoElegido) {
    setElegido(cual);
    setPuesto({});
  }

  function laEscrita(hechoEn: Date, codigo: string): EtiquetaEscrita {
    return laEtiquetaEscrita(
      {
        tipo,
        nombre: elegido?.nombre ?? '',
        local: de?.nombreDelLocal ?? '',
        hechoEn,
        caducaEn: cuandoCaduca(
          hechoEn,
          huevo ? { horas: HORAS_CON_HUEVO_CRUDO } : { dias: dias ?? 0 },
          zona,
        ),
        conHora: huevo,
        llegoEl: lote === null ? null : fechaOperativa(lote.llegoEl),
        quien: yo?.nombre ?? '',
        alergenos,
        codigo,
        limite: huevo ? GRADOS_CON_HUEVO_CRUDO : tipo === 'muestra' ? 4 : null,
      },
      zona,
    );
  }

  async function guardar() {
    if (elegido === null || !listo) return;
    const codigo =
      lote?.codigo ??
      elCodigoDeLoElaborado(elegido.nombre, fechaOperativa(datos.dia), de?.codigosDeHoy ?? []);
    const escrita = laEscrita(new Date(Date.now()), codigo);
    const id = crypto.randomUUID();
    const salio = await hacer<{ readonly salePor: PorDondeSale | null }>(
      'etiquetar_en_el_appcc',
      {
        id,
        tipo,
        nombre: elegido.nombre,
        ...elegido.manda,
        ...(proceso === null ? {} : { proceso_id: proceso.id }),
        codigo,
        ...(cantidad.trim() === '' ? {} : { cantidad: cantidad.trim() }),
        ...(huevo ? { con_huevo_crudo: true } : { dias: dias ?? 0 }),
        ...(lote === null ? {} : { llego_el: lote.llegoEl }),
        ...(puesto.alergenos === undefined || puesto.alergenos.length === 0
          ? {}
          : { alergenos: puesto.alergenos }),
        pegatinas,
        ...(puesto.entero === true ? { lote_entero: true } : {}),
      },
      `APPCC · Etiqueta: ${elegido.nombre}`,
      puesto.entero === true,
    );
    if (salio !== null) {
      setHecha({ id, escrita, cuantas: pegatinas, salePor: salio.datos?.salePor ?? null });
    }
  }

  if (hecha !== null) {
    return (
      <YaEsta
        {...hecha}
        alCerrar={alCerrar}
        alHacerOtra={
          proceso === null
            ? () => {
                setHecha(null);
                setElegido(null);
                setPuesto({});
              }
            : null
        }
      />
    );
  }

  const lista =
    de === undefined
      ? []
      : DEL_ALMACEN.has(tipo)
        ? [...de.productos]
            .sort((a, b) => Number(elLote(b, tipo) !== null) - Number(elLote(a, tipo) !== null))
            .map((p) => delProducto(p, tipo))
        : de.elaboraciones.map(deLaElaboracion);
  const tocaHoy = de?.elaboraciones.some((e) => e.tocaHoy) === true;

  return (
    <PantallaDeUnTiron
      nombre="Etiqueta"
      paso={[1, 1]}
      titulo="Etiqueta"
      alCerrar={alCerrar}
      pie={
        <>
          <div className="flex items-center gap-[12px]">
            <span className="flex-1 text-[0.96875rem] font-bold">Pegatinas</span>
            <BotonRedondo
              nombre="Una pegatina menos"
              desactivado={pegatinas <= 1}
              alPulsar={() => {
                setPuesto({ ...puesto, pegatinas: pegatinas - 1 });
              }}
            >
              <IconoQuitar size={20} />
            </BotonRedondo>
            <b
              aria-live="polite"
              className="min-w-[34px] text-center text-[1.5rem] font-extrabold tabular-nums"
            >
              {pegatinas}
            </b>
            <BotonRedondo
              nombre="Una pegatina más"
              desactivado={pegatinas >= 60}
              alPulsar={() => {
                setPuesto({ ...puesto, pegatinas: pegatinas + 1 });
              }}
            >
              <IconoAnadir size={20} />
            </BotonRedondo>
          </div>
          <BotonDelAppcc
            alto
            icono={
              de?.impresora == null ? <IconoEtiqueta size={24} /> : <IconoImprimir size={24} />
            }
            cargando={haciendo}
            disabled={!listo}
            onClick={() => {
              void guardar();
            }}
          >
            {de?.impresora == null ? 'Guardar y ver' : `Imprimir ${String(pegatinas)}`}
          </BotonDelAppcc>
        </>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {proceso === null && (
        <div role="radiogroup" aria-label="De qué es" className="grid grid-cols-2 gap-[10px]">
          {TIPOS.map(([id, dibujo, nombre]) => (
            <Elegible
              key={id}
              chica
              tipo={dibujo}
              elegida={tipo === id}
              titulo={nombre}
              alPulsar={() => {
                setTipo(id);
                setElegido(null);
                setPuesto({});
              }}
            />
          ))}
          {conMuestra && (
            <span className="col-span-2">
              <Elegible
                chica
                tipo="testigo"
                elegida={tipo === 'muestra'}
                titulo="Muestra de un encargo"
                alPulsar={() => {
                  setTipo('muestra');
                  setElegido(null);
                  setPuesto({});
                }}
              />
            </span>
          )}
        </div>
      )}
      {lectura.isLoading ? (
        <Cargando que="lo que se hace en la cocina" />
      ) : proceso !== null ? (
        <Elegible
          elegida
          tipo={proceso.que === 'descongelar' ? 'helado' : 'calor'}
          titulo={proceso.nombre}
          debajo={elegido?.debajo ?? ''}
          alPulsar={() => undefined}
        />
      ) : (
        <>
          <Momento
            icono={<IconoHistorial size={20} />}
            titulo={
              DEL_ALMACEN.has(tipo)
                ? 'Lo que hay en el Almacén'
                : tocaHoy && tipo === 'elaborado'
                  ? `Lo que se hace los ${losDias(datos.dia)}`
                  : 'Lo que se hace'
            }
          />
          <ElegirQueEs
            key={tipo}
            lista={lista}
            elegido={elegido}
            tipo={
              tipo === 'congelado' || tipo === 'descongelado' || tipo === 'abierto'
                ? 'helado'
                : 'calor'
            }
            sinDibujo
            otra="Buscar otra"
            alElegir={elegir}
          />
        </>
      )}

      {elegido !== null && !abierto && tipo !== 'muestra' && (
        <button
          type="button"
          onClick={() => {
            setPuesto({ ...puesto, cambiando: true });
          }}
          className="flex min-h-[52px] items-center justify-between gap-[12px] rounded-[18px] bg-borde/70 px-[16px] text-left text-[0.9375rem]"
        >
          <span className="min-w-0">
            Dura <b>{huevo ? `${String(HORAS_CON_HUEVO_CRUDO)} horas` : enDias(dias ?? 0)}</b>
            {cantidad.trim() === '' ? '' : ` · ${cantidad}`}
          </span>
          <b className="shrink-0 text-[0.875rem] underline underline-offset-4">Cambiar</b>
        </button>
      )}

      {abierto && tipo !== 'muestra' && (
        <>
          {!huevo && (
            <Fichas
              titulo="Cuánto dura"
              icono={<IconoReloj size={20} />}
              elegida={dias === null ? null : String(dias)}
              opciones={[
                ...new Set([
                  ...DIAS_QUE_SE_PROPONEN[tipo],
                  ...(dias === null ? [] : [dias]),
                  ...(diasDeSiempre === null ? [] : [diasDeSiempre]),
                ]),
              ]
                .filter((d) => tipo !== 'descongelado' || d <= DIAS_COMO_MUCHO_DESCONGELADO)
                .sort((a, b) => a - b)
                .map((d) => ({ id: String(d), nombre: enDias(d) }))}
              alElegir={(d) => {
                setPuesto({ ...puesto, dias: Number(d), cambiando: true });
              }}
            />
          )}
          {tipo === 'elaborado' && (
            <Elegible
              varias
              chica
              tipo="huevo"
              elegida={huevo}
              titulo="Lleva huevo crudo o poco hecho"
              debajo={`${String(HORAS_CON_HUEVO_CRUDO)} horas y ${String(GRADOS_CON_HUEVO_CRUDO)} °C como mucho`}
              alPulsar={() => {
                setPuesto({ ...puesto, huevo: !huevo, cambiando: true });
              }}
            />
          )}
          <input
            aria-label="Cuánto hay (se puede dejar en blanco)"
            placeholder="Cuánto hay: 60 unidades, 3 kg… (si quieres)"
            value={cantidad}
            maxLength={40}
            onChange={(e) => {
              setPuesto({ ...puesto, cantidad: e.currentTarget.value, cambiando: true });
            }}
            className="min-h-[52px] w-full rounded-[18px] border-2 border-borde bg-superficie px-[14px] text-cuerpo"
          />
        </>
      )}

      {sinFicha && (
        <section className="flex flex-col gap-[10px]">
          <Momento icono={<IconoEtiqueta size={20} />} titulo="Alérgenos que lleva" />
          <div role="group" aria-label="Alérgenos que lleva" className="flex flex-wrap gap-[8px]">
            {ALERGENOS.map((a) => {
              const puestos = puesto.alergenos ?? [];
              const si = puestos.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  role="checkbox"
                  aria-checked={si}
                  onClick={() => {
                    setPuesto({
                      ...puesto,
                      alergenos: si ? puestos.filter((x) => x !== a) : [...puestos, a],
                    });
                  }}
                  className={clases(
                    'min-h-toque rounded-redondo px-[14px] text-[0.875rem] font-bold',
                    si ? 'bg-[#0a6163] text-white' : 'border border-borde-fuerte/60 bg-superficie',
                  )}
                >
                  {NOMBRE_CORTO_DEL_ALERGENO[a]}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {lote !== null &&
        de?.puedeAlmacen === true &&
        (tipo === 'congelado' || tipo === 'descongelado') && (
          <Elegible
            varias
            chica
            elegida={puesto.entero === true}
            titulo={
              tipo === 'congelado' ? 'Se congela el lote entero' : 'Se descongela el lote entero'
            }
            debajo="Se cambia también en el Almacén"
            alPulsar={() => {
              setPuesto({ ...puesto, entero: puesto.entero !== true });
            }}
          />
        )}

      {tipo === 'congelado' && (
        <Nota>Para congelar, pegatinas de congelador. Las normales se pueden despegar.</Nota>
      )}
      {tipo === 'muestra' ? (
        <Porque titulo="100 gramos, siete días">
          <span>
            De cada plato que se sirve a más de 40 personas se guarda una muestra, a 4 °C o menos, o
            congelada a –18 °C.
          </span>
          <DeDonde sale="ley">Real Decreto 1086/2020, artículo 30.</DeDonde>
        </Porque>
      ) : huevo ? (
        <Porque titulo="Con huevo crudo, 24 horas">
          <span>Se guarda a 8 °C o menos y se gasta en 24 horas desde que se hace.</span>
          <DeDonde sale="ley">Real Decreto 1021/2022, artículo 9.</DeDonde>
        </Porque>
      ) : (
        abierto && (
          <Porque titulo="Cuánto dura lo decide el local">
            <span>
              Ninguna norma da los días de cada elaboración. Estook propone lo que se puso la última
              vez.
            </span>
          </Porque>
        )
      )}
    </PantallaDeUnTiron>
  );
}

const losDias = (dia: string) => {
  const suyo = new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  return suyo.endsWith('s') ? suyo : `${suyo}s`;
};

function BotonRedondo({
  nombre,
  desactivado,
  alPulsar,
  children,
}: {
  readonly nombre: string;
  readonly desactivado: boolean;
  readonly alPulsar: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={nombre}
      disabled={desactivado}
      onClick={alPulsar}
      className="grid size-[48px] shrink-0 place-items-center rounded-redondo border border-borde-fuerte/60 bg-superficie disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Ya está apuntada: por dónde sale o, sin impresora, en grande para copiarla o en hojas de pegatinas. */
function YaEsta({
  id,
  escrita,
  cuantas,
  salePor,
  alCerrar,
  alHacerOtra,
}: {
  readonly id: string;
  readonly escrita: EtiquetaEscrita;
  readonly cuantas: number;
  readonly salePor: PorDondeSale | null;
  readonly alCerrar: () => void;
  readonly alHacerOtra: (() => void) | null;
}) {
  return (
    <PantallaDeUnTiron
      nombre="Etiqueta guardada"
      paso={[1, 1]}
      alCerrar={alCerrar}
      pie={
        <>
          <BotonDelAppcc alto tono="verde" icono={<IconoHecho size={26} />} onClick={alCerrar}>
            Listo
          </BotonDelAppcc>
          {salePor !== null && <ImprimirOtra etiquetaId={id} />}
          {alHacerOtra !== null && (
            <BotonDelAppcc
              medio
              tono="blanco"
              icono={<IconoEtiqueta size={20} />}
              onClick={alHacerOtra}
            >
              Otra etiqueta
            </BotonDelAppcc>
          )}
        </>
      }
    >
      {salePor !== null ? (
        <Heroe
          tono="hecho"
          titulo={cuantas === 1 ? 'Sale una pegatina' : `Salen ${String(cuantas)} pegatinas`}
          debajo={`Por ${salePor.nombre}`}
        />
      ) : (
        <div>
          <h2 className="text-[1.5rem] font-extrabold leading-[1.2] tracking-[-0.02em]">
            Copia la etiqueta
          </h2>
          <p className="mt-[5px] text-[0.90625rem] text-texto-suave">Ya está apuntada.</p>
        </div>
      )}
      <LaEtiqueta escrita={escrita} grande={salePor === null} />
      {salePor === null && <EnUnaHoja escrita={escrita} cuantas={cuantas} />}
    </PantallaDeUnTiron>
  );
}

/** Sin impresora de pegatinas: en una hoja A4 de las de pegatinas, con la impresora de la oficina. */
function EnUnaHoja({
  escrita,
  cuantas,
}: {
  readonly escrita: EtiquetaEscrita;
  readonly cuantas: number;
}) {
  const [hoja, setHoja] = useState<string | null>(null);
  const [bloqueada, setBloqueada] = useState(false);
  return (
    <>
      <Fichas
        titulo="O en una hoja de pegatinas A4"
        icono={<IconoImprimir size={20} />}
        elegida={hoja}
        opciones={HOJAS_DE_PEGATINAS.map((h) => ({ id: h.id, nombre: h.nombre }))}
        alElegir={(id) => {
          setHoja(id);
          const cual = HOJAS_DE_PEGATINAS.find((h) => h.id === id);
          if (cual !== undefined) setBloqueada(!imprimirEnHojas(escrita, cuantas, cual));
        }}
      />
      {bloqueada && (
        <Nota tono="ambar">El navegador no ha dejado abrir la hoja. Permite las ventanas.</Nota>
      )}
    </>
  );
}

/** Se atascó el rollo o se despegó: la misma pegatina, sin apuntarla dos veces. */
function ImprimirOtra({ etiquetaId }: { readonly etiquetaId: string }) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [salieron, setSalieron] = useState(0);
  return (
    <>
      {error !== null && <ErrorEnCristiano error={error} />}
      <BotonDelAppcc
        medio
        tono="blanco"
        icono={<IconoImprimir size={20} />}
        cargando={haciendo}
        onClick={() => {
          void (async () => {
            const salio = await hacer(
              'volver_a_imprimir_la_etiqueta',
              { etiqueta_id: etiquetaId, pegatinas: 1 },
              'APPCC · Otra pegatina',
            );
            if (salio !== null) setSalieron((n) => n + 1);
          })();
        }}
      >
        {salieron === 0 ? 'Imprimir otra igual' : `Ha salido otra · ${String(salieron)}`}
      </BotonDelAppcc>
    </>
  );
}

/** Una etiqueta ya hecha, entera, y otra pegatina suya: desde el historial. */
export function VerLaEtiqueta({
  etiqueta: e,
  zonaHoraria,
  alCerrar,
}: {
  readonly etiqueta: UnaEtiqueta;
  readonly zonaHoraria: string;
  readonly alCerrar: () => void;
}) {
  const lectura = usarLeer<LoDeLaCocina>('appcc_para_la_cocina');
  const conImpresora = lectura.data?.impresora != null;
  const escrita = laEtiquetaEscrita(
    {
      tipo: e.tipo,
      nombre: e.nombre,
      local: lectura.data?.nombreDelLocal ?? '',
      hechoEn: new Date(e.hechoEn),
      caducaEn: new Date(e.caducaEn),
      conHora: e.conHora,
      llegoEl: e.llegoEl === null ? null : fechaOperativa(e.llegoEl),
      quien: e.quien ?? '',
      alergenos: e.alergenos,
      codigo: e.codigo,
      limite: e.limite,
    },
    zonaHoraria,
  );
  return (
    <PantallaDeUnTiron
      nombre="Etiqueta"
      paso={[1, 1]}
      titulo="Etiqueta"
      alCerrar={alCerrar}
      pie={conImpresora ? <ImprimirOtra etiquetaId={e.id} /> : undefined}
    >
      {lectura.isLoading ? (
        <Cargando que="la etiqueta" />
      ) : (
        <>
          <LaEtiqueta escrita={escrita} grande={!conImpresora} />
          {!conImpresora && <EnUnaHoja escrita={escrita} cuantas={e.pegatinas} />}
        </>
      )}
    </PantallaDeUnTiron>
  );
}
