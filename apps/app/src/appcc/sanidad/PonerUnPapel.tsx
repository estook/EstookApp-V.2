import { useRef, useState, type ReactNode } from 'react';
import {
  BotonDelAppcc,
  DeDonde,
  MosaicoDelControl,
  Nota,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  usarHacerEnElAppcc,
} from '@estook/appcc';
import {
  COMO_ES_EL_PAPEL,
  cuandoToca,
  fechaOperativa,
  PAPELES_DEL_APPCC,
  type PapelDelAppcc,
} from '@estook/dominio';
import { IconoAdjuntar, IconoCamara, IconoEditar, IconoHecho } from '@estook/iconos';
import { ErrorEnCristiano } from '@estook/ui';
import type { FogonYYo } from '../../fogon/contrato.ts';
import { usarLectura } from '../../ganchos/usarLectura.ts';
import {
  comoImagen,
  comoSeGuarda,
  lasHojasQueSeLeen,
  prepararLosFicheros,
  type FicheroDeLaFactura,
} from '../../compras/papelDeFactura.ts';
import type { PapelLeido, UnaPersona } from './contrato.ts';
import { diaLargo } from './losDias.ts';

/** Lo que se sabe antes de empezar: desde su fila, qué papel es y de quién. */
export interface LoQueSePone {
  readonly que: PapelDelAppcc | null;
  readonly persona: string | null;
}

interface Datos {
  readonly que: PapelDelAppcc | null;
  readonly persona: string | null;
  readonly de: string;
  readonly fecha: string;
  readonly caduca: string;
  readonly detalle: string;
}

const deUnaPersona = (que: PapelDelAppcc | null) =>
  que === 'formacion' || que === 'formacion_appcc';
/** Fogón mira dos hojas: qué papel es y sus fechas están al principio. */
const HOJAS_QUE_LEE = 2;

/** Guardar un papel (0236, lámina 10): una foto, Fogón propone qué es y una persona dice si es correcto. */
export function PonerUnPapel({
  queSePone,
  hoy,
  equipo,
  alCerrar,
}: {
  readonly queSePone: LoQueSePone;
  readonly hoy: string;
  readonly equipo: readonly UnaPersona[];
  readonly alCerrar: () => void;
}) {
  const fogon = usarLectura<FogonYYo>('fogon_y_yo', {});
  const leer = usarHacerEnElAppcc();
  const guardar = usarHacerEnElAppcc();
  const id = useRef(crypto.randomUUID());
  const [fichero, setFichero] = useState<FicheroDeLaFactura | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [noSeAbre, setNoSeAbre] = useState<string | null>(null);
  const [leidoPorFogon, setLeidoPorFogon] = useState(false);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  const vacio: Datos = {
    que: queSePone.que,
    persona: queSePone.persona,
    de: '',
    fecha: hoy,
    caduca: '',
    detalle: '',
  };

  async function elegido(elegidos: readonly File[], camara: boolean) {
    const [uno] = elegidos;
    if (uno === undefined) return;
    setNoSeAbre(null);
    setPreparando(true);
    let listo: FicheroDeLaFactura | undefined;
    try {
      [listo] = await prepararLosFicheros([uno], camara, 0);
    } catch (fallo) {
      setNoSeAbre(fallo instanceof Error ? fallo.message : 'No se ha podido abrir ese fichero.');
    }
    if (listo === undefined) {
      setPreparando(false);
      return;
    }
    setFichero(listo);
    if (fogon.data?.habla !== true) {
      setPreparando(false);
      setDatos(vacio);
      return;
    }
    const hojas = await lasHojasQueSeLeen([listo]).catch(() => [listo.primera]);
    const hecho = await leer.hacer<PapelLeido>(
      'leer_papel_del_appcc_con_fogon',
      { fotos: hojas.slice(0, HOJAS_QUE_LEE) },
      'APPCC · Leer un papel',
    );
    setPreparando(false);
    const l = hecho?.datos ?? null;
    if (l === null) {
      setDatos(vacio);
      return;
    }
    setLeidoPorFogon(true);
    // Desde la ficha de alguien, es suyo: aunque el papel lleve el nombre entero y Estook no.
    const que = queSePone.persona !== null && !deUnaPersona(l.que) ? queSePone.que : l.que;
    setDatos({
      que,
      persona: deUnaPersona(que) ? (queSePone.persona ?? l.personaId) : null,
      de: l.de ?? '',
      fecha: l.fecha ?? '',
      caduca: l.caducaEl ?? '',
      detalle: l.detalle ?? '',
    });
  }

  async function esCorrecto() {
    if (datos?.que == null || datos.fecha === '') return;
    setSubiendo(true);
    let suFichero: { tipo: string; base64: string } | null = null;
    if (fichero !== null) {
      try {
        const { tipo, contenido } = await comoSeGuarda(fichero);
        suFichero = { tipo, base64: contenido };
      } catch {
        setSubiendo(false);
        setNoSeAbre('No se ha podido preparar el papel. Prueba con otra foto.');
        return;
      }
    }
    const hecho = await guardar.hacer(
      'guardar_papel_del_appcc',
      {
        id: id.current,
        que: datos.que,
        persona_id: deUnaPersona(datos.que) ? datos.persona : null,
        de: datos.de.trim() === '' ? null : datos.de.trim(),
        fecha: datos.fecha,
        caduca_el: datos.caduca === '' ? null : datos.caduca,
        detalle: datos.detalle.trim() === '' ? null : datos.detalle.trim(),
        fichero: suFichero,
      },
      'APPCC · Guardar un papel',
    );
    setSubiendo(false);
    if (hecho !== null) alCerrar();
  }

  if (datos === null) {
    const como = queSePone.que === null ? null : COMO_ES_EL_PAPEL[queSePone.que];
    return (
      <PantallaDeUnTiron
        nombre="Guardar un papel"
        paso={[1, 2]}
        titulo={como?.nombre ?? 'Guardar un papel'}
        guia={
          fogon.data?.habla === true
            ? 'Una foto o el PDF. Fogón propone qué es y sus fechas.'
            : 'Una foto o el PDF, y después sus datos.'
        }
        alCerrar={alCerrar}
        pie={
          <>
            <Elegir
              etiqueta="Hacer una foto"
              camara
              apagado={preparando}
              alElegir={(f) => {
                void elegido(f, true);
              }}
            />
            <Elegir
              etiqueta="Elegir un fichero"
              apagado={preparando}
              alElegir={(f) => {
                void elegido(f, false);
              }}
            />
            <button
              type="button"
              disabled={preparando}
              className="min-h-toque font-bold disabled:opacity-50"
              onClick={() => {
                setDatos(vacio);
              }}
            >
              No tengo el papel a mano
            </button>
          </>
        }
      >
        {noSeAbre !== null && <Nota tono="ambar">{noSeAbre}</Nota>}
        {preparando ? (
          <div
            className="flex flex-col items-center gap-[14px] py-[24px] text-center"
            role="status"
          >
            {fichero !== null && <LaFoto fichero={fichero} />}
            <b className="text-[1.0625rem]">
              {fichero === null || fogon.data?.habla !== true
                ? 'Abriendo el papel'
                : 'Fogón está leyendo el papel'}
            </b>
          </div>
        ) : (
          como !== null && (
            <div className="flex flex-col gap-[14px]">
              <Nota>{como.sinPoner}</Nota>
              <div className="text-[0.84375rem] text-texto-suave">
                <DeDonde sale={como.sale}>{como.norma}</DeDonde>
              </div>
            </div>
          )
        )}
      </PantallaDeUnTiron>
    );
  }

  const como = datos.que === null ? null : COMO_ES_EL_PAPEL[datos.que];
  const persona = equipo.find((e) => e.personaId === datos.persona) ?? null;
  const toca =
    datos.que === null || datos.fecha === ''
      ? null
      : cuandoToca(
          datos.que,
          fechaOperativa(datos.fecha),
          datos.caduca === '' ? null : fechaOperativa(datos.caduca),
        );
  const falta =
    datos.que === null
      ? 'Falta decir qué papel es.'
      : deUnaPersona(datos.que) && persona === null
        ? 'Falta decir de quién es.'
        : datos.fecha === ''
          ? 'Falta su fecha.'
          : datos.fecha > hoy
            ? 'Esa fecha todavía no ha llegado.'
            : datos.caduca !== '' && datos.caduca < datos.fecha
              ? 'Caduca antes de su propia fecha: míralo.'
              : null;
  const poner = (algo: Partial<Datos>) => {
    setDatos({ ...datos, ...algo });
  };

  return (
    <PantallaDeUnTiron
      nombre="Guardar un papel"
      paso={[2, 2]}
      alCerrar={alCerrar}
      alVolver={() => {
        setDatos(null);
        setFichero(null);
        setLeidoPorFogon(false);
        leer.setError(null);
      }}
      pie={
        <>
          {falta !== null && (
            <p className="text-center text-secundario font-semibold text-atencion">{falta}</p>
          )}
          <BotonDelAppcc
            alto
            icono={<IconoHecho size={26} />}
            cargando={subiendo || guardar.haciendo}
            disabled={falta !== null}
            onClick={() => {
              void esCorrecto();
            }}
          >
            {leidoPorFogon ? 'Es correcto' : 'Guardar'}
          </BotonDelAppcc>
        </>
      }
    >
      {guardar.error !== null && <ErrorEnCristiano error={guardar.error} />}
      {noSeAbre !== null && <Nota tono="ambar">{noSeAbre}</Nota>}
      {leer.error !== null && (
        <Nota tono="ambar">Fogón no lo ha podido leer. Escribe los datos y se guarda igual.</Nota>
      )}
      {fichero !== null && <LaFoto fichero={fichero} />}
      <h2 className="flex items-center gap-[10px] text-[0.9375rem] font-extrabold">
        <MosaicoDelControl tipo="papel" tamano={34} />
        {leidoPorFogon ? 'Esto ha leído Fogón' : 'Los datos del papel'}
      </h2>
      <TarjetaDeFilas>
        <Editable etiqueta="Qué es" dice={como?.nombre ?? 'Elegir'} deEntrada={datos.que === null}>
          <select
            aria-label="Qué es"
            value={datos.que ?? ''}
            className={CASILLA}
            onChange={(e) => {
              const que = e.currentTarget.value as PapelDelAppcc;
              poner({ que, persona: deUnaPersona(que) ? datos.persona : null });
            }}
          >
            {datos.que === null && <option value="">Elegir</option>}
            {PAPELES_DEL_APPCC.map((p) => (
              <option key={p} value={p}>
                {COMO_ES_EL_PAPEL[p].nombre}
              </option>
            ))}
          </select>
        </Editable>
        {deUnaPersona(datos.que) && (
          <Editable
            etiqueta="De quién"
            dice={persona?.nombre ?? 'Elegir'}
            deEntrada={persona === null}
          >
            <select
              aria-label="De quién"
              value={datos.persona ?? ''}
              className={CASILLA}
              onChange={(e) => {
                poner({ persona: e.currentTarget.value === '' ? null : e.currentTarget.value });
              }}
            >
              <option value="">Elegir</option>
              {equipo.map((e) => (
                <option key={e.personaId} value={e.personaId}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </Editable>
        )}
        <Editable
          etiqueta={como?.deQuien ?? 'De quién es'}
          dice={datos.de.trim() === '' ? 'Sin poner' : datos.de}
        >
          <input
            aria-label={como?.deQuien ?? 'De quién es'}
            maxLength={120}
            value={datos.de}
            className={CASILLA}
            onChange={(e) => {
              poner({ de: e.currentTarget.value });
            }}
          />
        </Editable>
        {como?.detalle != null && (
          <Editable
            etiqueta={datos.que === 'aceite_usado' ? 'Cantidad' : 'Cómo'}
            dice={datos.detalle.trim() === '' ? 'Sin poner' : datos.detalle}
          >
            <input
              aria-label={datos.que === 'aceite_usado' ? 'Cantidad' : 'Cómo'}
              placeholder={como.detalle}
              maxLength={200}
              value={datos.detalle}
              className={CASILLA}
              onChange={(e) => {
                poner({ detalle: e.currentTarget.value });
              }}
            />
          </Editable>
        )}
        <Editable
          etiqueta="Fecha"
          dice={datos.fecha === '' ? 'No se lee' : diaLargo(datos.fecha)}
          deEntrada={datos.fecha === ''}
        >
          <input
            type="date"
            aria-label="Fecha"
            max={hoy}
            value={datos.fecha}
            className={CASILLA}
            onChange={(e) => {
              poner({ fecha: e.currentTarget.value });
            }}
          />
        </Editable>
        <Editable
          etiqueta="Avisar"
          dice={
            toca === null
              ? 'Sin fecha de caducidad'
              : datos.caduca === ''
                ? `Un mes antes del ${diaLargo(toca)}`
                : `Caduca el ${diaLargo(toca)}: un mes antes`
          }
        >
          <label className="flex flex-col gap-[6px] text-[0.8125rem] text-texto-suave">
            Si el papel dice hasta cuándo vale
            <input
              type="date"
              aria-label="Caduca el"
              min={datos.fecha}
              value={datos.caduca}
              className={CASILLA}
              onChange={(e) => {
                poner({ caduca: e.currentTarget.value });
              }}
            />
          </label>
        </Editable>
      </TarjetaDeFilas>
    </PantallaDeUnTiron>
  );
}

const CASILLA =
  'min-h-[48px] w-full rounded-[14px] border-2 border-borde-fuerte/60 bg-superficie px-[12px] text-cuerpo text-texto';

/** Un dato con su lápiz: se lee, y al tocarlo se cambia ahí mismo. */
function Editable({
  etiqueta,
  dice,
  deEntrada = false,
  children,
}: {
  readonly etiqueta: string;
  readonly dice: string;
  /** Lo que falta sale ya abierto. */
  readonly deEntrada?: boolean;
  readonly children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(deEntrada);
  return (
    <div>
      <button
        type="button"
        aria-expanded={abierto}
        aria-label={`Cambiar ${etiqueta.toLocaleLowerCase('es')}: ${dice}`}
        onClick={() => {
          setAbierto(!abierto);
        }}
        className="flex min-h-[60px] w-full items-center gap-[12px] px-[14px] py-[9px] text-left hover:bg-fondo/60"
      >
        <span className="min-w-0 flex-1">
          <small className="block text-[0.8125rem] text-texto-suave">{etiqueta}</small>
          <b className="block break-words text-[0.96875rem] font-semibold">{dice}</b>
        </span>
        <IconoEditar size={18} className="shrink-0 text-texto-suave" />
      </button>
      {abierto && <div className="px-[14px] pb-[13px]">{children}</div>}
    </div>
  );
}

function LaFoto({ fichero }: { readonly fichero: FicheroDeLaFactura }) {
  return (
    <div className="grid h-[220px] w-full place-items-center overflow-hidden rounded-[20px] bg-[linear-gradient(150deg,#453d33,#2b2620)]">
      <img
        src={comoImagen(fichero.primera)}
        alt="El papel que se va a guardar"
        className="max-h-[204px] max-w-[90%] rounded-[4px] object-contain shadow-[0_10px_24px_rgb(0_0_0/0.35)]"
      />
    </div>
  );
}

function Elegir({
  etiqueta,
  camara = false,
  apagado,
  alElegir,
}: {
  readonly etiqueta: string;
  readonly camara?: boolean;
  readonly apagado: boolean;
  readonly alElegir: (ficheros: readonly File[]) => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={campo}
        type="file"
        hidden
        aria-label={etiqueta}
        accept={camara ? 'image/*' : 'image/*,application/pdf'}
        {...(camara ? { capture: 'environment' as const } : {})}
        onChange={(e) => {
          const elegidos = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          alElegir(elegidos);
        }}
      />
      <BotonDelAppcc
        alto={camara}
        medio={!camara}
        tono={camara ? 'naranja' : 'blanco'}
        disabled={apagado}
        icono={camara ? <IconoCamara size={26} /> : <IconoAdjuntar size={20} />}
        onClick={() => campo.current?.click()}
      >
        {etiqueta}
      </BotonDelAppcc>
    </>
  );
}
