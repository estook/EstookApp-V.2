import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { usarMiCobroConTarjeta } from '../ganchos/usarMiCobroConTarjeta.ts';
import {
  IconoAparatos,
  IconoAtencion,
  IconoBien,
  IconoChat,
  IconoDinero,
  IconoDocumento,
  IconoFlechaDerecha,
  IconoLocal,
  IconoOrganizacion,
  IconoMal,
  IconoMovil,
  IconoPersona,
  IconoReintentar,
  IconoReloj,
  IconoCandado,
  type Icono,
} from '@estook/iconos';
import { CORREO_DE_AYUDA } from '@estook/dominio';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  Cargando,
  ErrorEnCristiano,
  Etiqueta,
  Hoja,
  Tarjeta,
  clases,
} from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { FalloDeLaApi } from '../datos/FalloDeLaApi.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  EL_PAPEL,
  esDeUnaPersona,
  papelDelTipo,
  type LoQueFalta,
  type PapelDelAlta,
} from './contrato.ts';
import {
  ActivarElCobro,
  CONDICIONES_DEL_PROVEEDOR,
  ElegirUnPapel,
  PRIVACIDAD_DEL_PROVEEDOR,
} from './ActivarElCobro.tsx';
import type { PapelLeido } from './leerUnPapel.ts';
import { elDocumentoRecordado } from './recordar.ts';

/**
 * **Ajustes › Cobro con tarjeta** (Estook Pay · 2 · 1, decisión 0161; la maqueta aprobada el
 * 2-dic, apartados 2 y 3).
 *
 * Arriba, en su color, **cómo va**: sin empezar (naranja), revisando (azul), falta algo (ámbar),
 * activado (verde) o rechazado (rojo). Debajo, lo que hay que hacer, y nada más. **Habla
 * Estook**: el proveedor de pagos solo sale en la letra pequeña, «Quién procesa los pagos».
 *
 * Solo la ve quien lleva el plan y la facturación de la cuenta, y solo si puede empezarlo o ya
 * lo empezó: **a nadie más se le ofrece** hasta acabar Pay · 2 y el piloto (Richi, 3-dic).
 */

// ── Las piezas de la maqueta ──────────────────────────────────────────────────────

type Color = 'naranja' | 'azul' | 'ambar' | 'verde' | 'rojo';

/**
 * Los degradados de la cabeza son los del proyecto (`temas.css`, con su contraste medido en
 * `degradados.prueba.ts`): el blanco se lee encima. El ámbar lleva su texto oscuro, como la
 * cocina, porque encima del ámbar el blanco no se lee.
 */
const COLOR: Readonly<Record<Color, { readonly fondo: string; readonly texto: string }>> = {
  naranja: { fondo: 'var(--degradado-horas)', texto: '#ffffff' },
  azul: { fondo: 'var(--degradado-vacaciones)', texto: '#ffffff' },
  ambar: { fondo: 'var(--degradado-cocina)', texto: 'var(--texto-sobre-cocina)' },
  verde: { fondo: 'var(--degradado-contrato)', texto: '#ffffff' },
  rojo: { fondo: 'var(--degradado-incidencias)', texto: '#ffffff' },
};

/** Una línea de aviso debajo de la cabeza: en pálido, que lo fuerte es la cabeza. */
const LINEA: Readonly<Record<Color, { readonly fondo: string; readonly icono: string }>> = {
  naranja: { fondo: 'bg-naranja-suave border-naranja/30', icono: 'text-naranja' },
  azul: { fondo: 'bg-info-suave border-info/30', icono: 'text-info' },
  ambar: { fondo: 'bg-atencion-suave border-atencion/30', icono: 'text-atencion' },
  verde: { fondo: 'bg-bien-suave border-bien/30', icono: 'text-bien' },
  rojo: { fondo: 'bg-mal-suave border-mal/30', icono: 'text-mal' },
};

/** La cabeza de color con su baldosa: lo primero que se lee, el estado. */
function Cabeza({
  color,
  icono: ElIcono,
  titulo,
  detalle,
  etiqueta,
}: {
  readonly color: Color;
  readonly icono: Icono;
  readonly titulo: string;
  readonly detalle: string;
  readonly etiqueta?: ReactNode;
}) {
  return (
    <div
      className="flex items-center gap-e4 rounded-mayor p-e4 [box-shadow:var(--sombra-tarjeta)] @min-[22rem]:p-e5"
      style={{ background: COLOR[color].fondo, color: COLOR[color].texto }}
    >
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-grande bg-white/20 ring-1 ring-white/25"
      >
        <ElIcono size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-seccion font-semibold leading-tight">{titulo}</p>
        <p className="text-secundario opacity-90">{detalle}</p>
      </div>
      {etiqueta}
    </div>
  );
}

/** Un paso de una lista: hecho (verde), ahora (azul) o pendiente (naranja), con su hora. */
function Paso({
  como,
  icono: ElIcono,
  titulo,
  detalle,
  cuando,
}: {
  readonly como: 'hecho' | 'ahora' | 'falta';
  readonly icono: Icono;
  readonly titulo: string;
  readonly detalle?: string;
  readonly cuando?: string | undefined;
}) {
  return (
    <li className="flex items-center gap-e3 py-e2">
      <span
        aria-hidden
        className={clases(
          'grid size-9 shrink-0 place-items-center rounded-medio',
          como === 'hecho' && 'bg-bien text-superficie',
          como === 'ahora' && 'bg-info-suave text-info',
          como === 'falta' && 'bg-naranja-suave text-naranja',
        )}
      >
        {como === 'hecho' ? <IconoBien size={18} /> : <ElIcono size={18} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-cuerpo font-semibold">{titulo}</p>
        {detalle !== undefined && <p className="text-secundario text-texto-suave">{detalle}</p>}
      </div>
      {cuando !== undefined && (
        <span className="shrink-0 text-secundario tabular-nums text-texto-suave">{cuando}</span>
      )}
    </li>
  );
}

/** Una línea de aviso con su icono, en su color. */
function Linea({
  color,
  icono: ElIcono,
  children,
}: {
  readonly color: Color;
  readonly icono: Icono;
  readonly children: ReactNode;
}) {
  return (
    <p
      className={clases(
        'flex items-center gap-e3 rounded-grande border px-e4 py-e3 text-secundario',
        LINEA[color].fondo,
      )}
    >
      <ElIcono size={18} className={clases('shrink-0', LINEA[color].icono)} />
      <span>{children}</span>
    </p>
  );
}

/** «Quién procesa los pagos»: la letra pequeña, plegada (0161, 1.1; la ley obliga a decirlo). */
function LetraPequena() {
  return (
    <details className="group text-secundario text-texto-suave">
      <summary className="flex cursor-pointer list-none items-center gap-e1 font-medium underline-offset-2 hover:underline [&::-webkit-details-marker]:hidden">
        <IconoFlechaDerecha
          size={14}
          aria-hidden
          className="transition-transform duration-[--normal] group-open:rotate-90"
        />
        Quién procesa los pagos
      </summary>
      <p className="pt-e2">
        Los cobros con tarjeta los procesa Tapaya s.r.o., nuestro proveedor de pagos. Tus datos se
        usan para comprobar el negocio, como exige la ley.{' '}
        <a href={CONDICIONES_DEL_PROVEEDOR} target="_blank" rel="noreferrer" className="underline">
          Condiciones
        </a>{' '}
        ·{' '}
        <a href={PRIVACIDAD_DEL_PROVEEDOR} target="_blank" rel="noreferrer" className="underline">
          Privacidad
        </a>
      </p>
    </details>
  );
}

const corta = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const larga = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
});

/** «2/12 18:04». */
function enCorto(iso: string | null): string | undefined {
  return iso === null ? undefined : corta.format(new Date(iso)).replace(',', '');
}

/** «el 3 de diciembre a las 10:12». */
function enLargo(iso: string): string {
  const partes = larga.formatToParts(new Date(iso));
  const de = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? '';
  return `el ${de('day')} de ${de('month')} a las ${de('hour')}:${de('minute')}`;
}

// ── Lo que falta, en palabras de Estook ───────────────────────────────────────────

/** Qué es una cosa que falta y cómo se contesta: con un papel, con un texto, o escribiéndonos. */
function queEs(f: LoQueFalta): {
  readonly titulo: string;
  readonly papel: PapelDelAlta | null;
  readonly conTexto: boolean;
} {
  const de = f.nombre === null ? '' : ` de ${f.nombre}`;
  const conocido = f.papeles.map(papelDelTipo).find((p): p is PapelDelAlta => p !== null) ?? null;
  if (f.codigo === 'custom') {
    return {
      titulo: f.texto ?? 'Una aclaración',
      papel: f.comoSeContesta === 'file' ? 'otro' : null,
      conTexto: f.comoSeContesta !== 'file' && f.item !== null,
    };
  }
  if (f.codigo === 'stakeholderEmail') {
    return { titulo: `El correo${de}`, papel: null, conTexto: f.item !== null };
  }
  if (f.codigo === 'stakeholderPhone') {
    return { titulo: `El teléfono${de}`, papel: null, conTexto: f.item !== null };
  }
  if (f.codigo === 'stakeholderInvite') {
    return {
      titulo: `${f.nombre ?? 'Una persona de la sociedad'} tiene que poner sus datos: le ha llegado un correo`,
      papel: null,
      conTexto: false,
    };
  }
  if (conocido !== null) {
    return { titulo: `${EL_PAPEL[conocido].nombre}${de}`, papel: conocido, conTexto: false };
  }
  return { titulo: f.texto ?? 'Un dato más del negocio', papel: null, conTexto: false };
}

/** Contestar una cosa que falta: subir su papel o escribir la respuesta, en su hoja. */
function Contestar({
  falta,
  alCerrar,
}: {
  readonly falta: LoQueFalta;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const que = queEs(falta);
  const [papel, setPapel] = useState<PapelDelAlta | null>(que.papel);
  const [ficheros, setFicheros] = useState<readonly PapelLeido[]>([]);
  const [numero, setNumero] = useState(elDocumentoRecordado() ?? '');
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [faltaElNumero, setFaltaElNumero] = useState(false);

  // Sin petición expresa, un papel de una persona se casa por el número de su documento.
  const pideElNumero = papel !== null && falta.item === null && esDeUnaPersona(papel);
  const admitePasaporte = falta.papeles.includes(6) && falta.papeles.includes(2);
  const caras = papel === null ? 0 : EL_PAPEL[papel].caras;
  const listo = que.conTexto ? texto.trim() !== '' : ficheros.length >= caras && caras > 0;

  async function enviar() {
    if (pideElNumero && !/^[A-Za-z0-9-]{5,30}$/.test(numero.trim())) {
      setFaltaElNumero(true);
      return;
    }
    setError(null);
    setEnviando(true);
    const respuesta = que.conTexto
      ? await cliente.ejecutar('contestar_el_cobro_con_tarjeta', {
          item: falta.item,
          texto: texto.trim(),
        })
      : await cliente.ejecutar('subir_un_papel_del_cobro_con_tarjeta', {
          papel,
          ficheros: ficheros.map((p) => ({ mime: p.mime, base64: p.base64 })),
          ...(falta.item === null ? {} : { item: falta.item }),
          ...(pideElNumero ? { documento_de_la_persona: numero.trim().toUpperCase() } : {}),
        });
    setEnviando(false);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return;
    }
    await cache.invalidateQueries({ queryKey: ['mi_cobro_con_tarjeta'] });
    alCerrar();
  }

  return (
    <Hoja
      abierta
      alCerrar={alCerrar}
      titulo={que.conTexto ? 'Contestar' : 'Enviarlo'}
      pie={
        <Botones>
          <Boton tono="secundario" disabled={enviando} onClick={alCerrar}>
            Ahora no
          </Boton>
          <Boton
            tono="principal"
            disabled={!listo}
            cargando={enviando}
            textoCargando="Enviando"
            onClick={() => {
              void enviar();
            }}
          >
            Enviarlo
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e4 pt-e2">
        {error !== null && <ErrorEnCristiano error={error} />}
        {que.conTexto ? (
          <>
            <p className="text-cuerpo font-semibold">{que.titulo}</p>
            <label className="flex flex-col gap-e2">
              <span className="text-cuerpo font-medium">Tu respuesta</span>
              <textarea
                value={texto}
                maxLength={falta.comoSeContesta === 'multiLine' ? 4000 : 500}
                rows={falta.comoSeContesta === 'multiLine' ? 5 : 2}
                onChange={(e) => {
                  setTexto(e.currentTarget.value);
                }}
                className="rounded-grande border border-borde-fuerte bg-superficie p-e3 text-cuerpo"
              />
            </label>
          </>
        ) : (
          papel !== null && (
            <>
              {admitePasaporte && (
                <div className="flex flex-wrap gap-e2">
                  {(['identidad', 'pasaporte'] as const).map((cual) => (
                    <button
                      key={cual}
                      type="button"
                      aria-pressed={papel === cual}
                      onClick={() => {
                        setPapel(cual);
                        setFicheros([]);
                      }}
                      className={clases(
                        'min-h-toque rounded-redondo border px-e4 text-cuerpo',
                        papel === cual
                          ? 'border-naranja bg-naranja-suave font-medium'
                          : 'border-borde-fuerte text-texto-suave',
                      )}
                    >
                      {cual === 'identidad' ? 'DNI o NIE' : 'Pasaporte'}
                    </button>
                  ))}
                </div>
              )}
              <ElegirUnPapel
                papel={papel}
                titulo={que.titulo}
                ficheros={ficheros}
                alCambiar={setFicheros}
              />
              {pideElNumero && (
                <Campo
                  etiqueta={`El número del DNI, NIE o pasaporte${falta.nombre === null ? ' del titular' : ` de ${falta.nombre}`}`}
                  ayuda="El mismo que pusiste al activarlo: así sabemos de quién es"
                  value={numero}
                  autoCapitalize="characters"
                  {...(faltaElNumero ? { error: 'Pon el número del documento.' } : {})}
                  onChange={(e) => {
                    setNumero(e.currentTarget.value);
                    setFaltaElNumero(false);
                  }}
                />
              )}
            </>
          )
        )}
      </div>
    </Hoja>
  );
}

/** La lista de lo que falta, cada cosa con su botón, o con «Escríbenos» si no se contesta aquí. */
function LoQueFaltaEnLista({ faltas }: { readonly faltas: readonly LoQueFalta[] }) {
  const [abierta, setAbierta] = useState<LoQueFalta | null>(null);
  return (
    <>
      <ul className="flex flex-col gap-e3">
        {faltas.map((f, i) => {
          const que = queEs(f);
          const seContesta = que.papel !== null || que.conTexto;
          return (
            <li
              key={`${f.codigo}-${f.persona ?? ''}-${String(i)}`}
              className="flex flex-col gap-e3 rounded-mayor border border-borde bg-superficie p-e4 [box-shadow:var(--sombra-tarjeta)] sm:flex-row sm:items-center"
            >
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-grande bg-atencion-suave text-atencion"
              >
                {que.papel !== null ? <IconoDocumento size={19} /> : <IconoAtencion size={19} />}
              </span>
              <p className="min-w-0 flex-1 text-cuerpo font-semibold">{que.titulo}</p>
              {seContesta ? (
                <Boton
                  tono="principal"
                  onClick={() => {
                    setAbierta(f);
                  }}
                >
                  {que.conTexto ? 'Contestar' : 'Enviarlo'}
                </Boton>
              ) : (
                f.codigo !== 'stakeholderInvite' && (
                  <a
                    href={`mailto:${CORREO_DE_AYUDA}`}
                    className="inline-flex min-h-toque items-center gap-e2 rounded-redondo border border-borde-fuerte px-e4 text-cuerpo font-medium"
                  >
                    <IconoChat size={18} />
                    Escríbenos
                  </a>
                )
              )}
            </li>
          );
        })}
      </ul>
      {abierta !== null && (
        <Contestar
          falta={abierta}
          alCerrar={() => {
            setAbierta(null);
          }}
        />
      )}
    </>
  );
}

// ── La sección ────────────────────────────────────────────────────────────────────

export function TuCobroConTarjeta() {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const consulta = usarMiCobroConTarjeta(true);
  const [activando, setActivando] = useState(false);
  const [noLlegaron, setNoLlegaron] = useState<readonly PapelDelAlta[]>([]);
  const [mirando, setMirando] = useState(false);
  const [errorAlMirar, setErrorAlMirar] = useState<ErrorDeLaApi | null>(null);

  if (consulta.isLoading) {
    return (
      <Tarjeta titulo="Cobro con tarjeta">
        <Cargando que="el cobro con tarjeta" lineas={3} />
      </Tarjeta>
    );
  }
  if (consulta.error instanceof FalloDeLaApi || consulta.data === undefined) {
    return (
      <Tarjeta titulo="Cobro con tarjeta">
        {consulta.error instanceof FalloDeLaApi ? (
          <ErrorEnCristiano error={consulta.error.error} />
        ) : (
          <p className="text-secundario text-texto-suave">No he podido leerlo.</p>
        )}
      </Tarjeta>
    );
  }

  const lo = consulta.data;
  const enPruebas = lo.entorno === 'pruebas' && <Etiqueta tono="atencion">En pruebas</Etiqueta>;

  async function mirar() {
    setErrorAlMirar(null);
    setMirando(true);
    const respuesta = await cliente.ejecutar('mirar_el_cobro_con_tarjeta', {});
    setMirando(false);
    if (!respuesta.ok) setErrorAlMirar(respuesta.error);
    await cache.invalidateQueries({ queryKey: ['mi_cobro_con_tarjeta'] });
  }

  const botonDeMirar = (
    <Boton
      tono="texto"
      tamano="s"
      icono={<IconoReintentar size={16} />}
      cargando={mirando}
      textoCargando="Mirando"
      onClick={() => {
        void mirar();
      }}
    >
      Mirar cómo va
    </Boton>
  );

  // ── Sin empezar ──
  if (lo.estado === 'sin_empezar') {
    return (
      <div className="flex flex-col gap-e4">
        <Cabeza
          color="naranja"
          icono={IconoMovil}
          titulo="Cobra con tarjeta con tu teléfono"
          detalle="El cliente acerca la tarjeta a tu móvil Android"
          etiqueta={enPruebas}
        />
        <Tarjeta>
          <div className="flex flex-col gap-e3">
            <p className="text-secundario text-texto-suave">Ten a mano:</p>
            <ul className="flex flex-col">
              <Paso como="falta" icono={IconoOrganizacion} titulo="El NIF del negocio" />
              <Paso como="falta" icono={IconoDinero} titulo="El IBAN donde cobras" />
              <Paso como="falta" icono={IconoPersona} titulo="El DNI del titular" />
              <Paso
                como="falta"
                icono={IconoMovil}
                titulo="Un teléfono Android"
                detalle="Que pague sin contacto (NFC). O un TPV Android. En iPhone, no."
              />
            </ul>
            {lo.sePuedeEmpezar ? (
              <Boton
                tono="principal"
                onClick={() => {
                  setActivando(true);
                }}
              >
                Activar el cobro con tarjeta
              </Boton>
            ) : (
              <p className="text-secundario text-texto-suave">Viene con el plan Pay.</p>
            )}
            <LetraPequena />
          </div>
        </Tarjeta>
        {activando && (
          <ActivarElCobro
            lo={lo}
            abierta
            alCerrar={() => {
              setActivando(false);
            }}
            alAcabar={(papeles) => {
              setActivando(false);
              setNoLlegaron(papeles);
              void cache.invalidateQueries({ queryKey: ['mi_cobro_con_tarjeta'] });
            }}
          />
        )}
      </div>
    );
  }

  const avisoDeLosPapeles = noLlegaron.length > 0 && (
    <Aviso
      tono="atencion"
      titulo="Tus datos han llegado, pero algún papel no"
      alCerrar={() => {
        setNoLlegaron([]);
      }}
    >
      {noLlegaron.map((p) => EL_PAPEL[p].nombre).join(', ')}: vuelve a subirlo aquí abajo.
    </Aviso>
  );
  const papelesQueFaltan = lo.loQueFalta.filter((f) => f.papeles.length > 0);

  // ── Revisando ──
  if (lo.estado === 'revisando') {
    return (
      <div className="flex flex-col gap-e4">
        <Cabeza
          color="azul"
          icono={IconoReloj}
          titulo="Estamos revisando tus datos"
          detalle="Suele tardar minutos; casi siempre, menos de 48 horas"
          etiqueta={enPruebas}
        />
        {avisoDeLosPapeles}
        <Tarjeta accion={botonDeMirar}>
          <ul className="flex flex-col">
            <Paso
              como="hecho"
              icono={IconoLocal}
              titulo="Los datos del negocio"
              cuando={enCorto(lo.empezadoEn)}
            />
            <Paso
              como="hecho"
              icono={IconoPersona}
              titulo="El titular"
              cuando={enCorto(lo.empezadoEn)}
            />
            <Paso
              como={papelesQueFaltan.length > 0 ? 'falta' : 'hecho'}
              icono={IconoDocumento}
              titulo="Los documentos"
              {...(papelesQueFaltan.length > 0
                ? { detalle: 'Falta alguno: súbelo aquí abajo' }
                : { cuando: enCorto(lo.papelesEn ?? lo.empezadoEn) })}
            />
            <Paso como="ahora" icono={IconoCandado} titulo="La revisión" cuando="Ahora" />
          </ul>
        </Tarjeta>
        {errorAlMirar !== null && <ErrorEnCristiano error={errorAlMirar} />}
        {lo.loQueFalta.length > 0 && <LoQueFaltaEnLista faltas={lo.loQueFalta} />}
        <Linea color="azul" icono={IconoMovil}>
          Mientras, cobras con tu datáfono o en efectivo.
        </Linea>
        <LetraPequena />
      </div>
    );
  }

  // ── Falta algo ──
  if (lo.estado === 'falta_algo') {
    return (
      <div className="flex flex-col gap-e4">
        <Cabeza
          color="ambar"
          icono={IconoDocumento}
          titulo="Necesitamos una cosa más"
          detalle={lo.motivo ?? 'Contéstalo aquí y lo revisamos enseguida'}
          etiqueta={enPruebas}
        />
        {avisoDeLosPapeles}
        {errorAlMirar !== null && <ErrorEnCristiano error={errorAlMirar} />}
        {lo.loQueFalta.length > 0 ? (
          <LoQueFaltaEnLista faltas={lo.loQueFalta} />
        ) : (
          <Tarjeta>
            <p className="text-cuerpo">
              Nos piden algo que se resuelve mejor hablando.{' '}
              <a href={`mailto:${CORREO_DE_AYUDA}`} className="font-medium underline">
                Escríbenos
              </a>{' '}
              y te ayudamos.
            </p>
          </Tarjeta>
        )}
        <Tarjeta titulo="Los avisos" accion={botonDeMirar}>
          <div className="flex flex-col gap-e2">
            <Linea color="ambar" icono={IconoDocumento}>
              <b>Necesitamos una cosa más</b>
            </Linea>
            <Linea color="azul" icono={IconoCandado}>
              <b>Hemos recibido tus datos</b>
              {enCorto(lo.papelesEn ?? lo.empezadoEn) === undefined
                ? ''
                : ` · ${enCorto(lo.papelesEn ?? lo.empezadoEn) ?? ''}`}
            </Linea>
          </div>
        </Tarjeta>
        <LetraPequena />
      </div>
    );
  }

  // ── Activado ──
  if (lo.estado === 'activado') {
    return (
      <div className="flex flex-col gap-e4">
        <Cabeza
          color="verde"
          icono={IconoBien}
          titulo="Ya cobras con tarjeta"
          detalle={lo.activadoEn === null ? 'Activado' : `Activado ${enLargo(lo.activadoEn)}`}
          etiqueta={enPruebas}
        />
        <div className="grid grid-cols-2 gap-e3">
          <div className="flex flex-col gap-e1 rounded-mayor border border-bien/30 bg-bien-suave p-e4">
            <span className="text-diminuta text-texto-suave">El dinero llega</span>
            <b className="text-cuerpo">A los 2 días hábiles</b>
          </div>
          <div className="flex flex-col gap-e1 rounded-mayor border border-bien/30 bg-bien-suave p-e4">
            <span className="text-diminuta text-texto-suave">A la cuenta</span>
            <b className="text-cuerpo">
              {lo.cuentaAcabaEn === null ? 'La que pusiste' : `Acabada en ${lo.cuentaAcabaEn}`}
            </b>
          </div>
        </div>
        <Tarjeta
          titulo="Los aparatos que cobran"
          icono={<IconoAparatos size={18} />}
          accion={<Etiqueta tono="marca">Ninguno aún</Etiqueta>}
        >
          <p className="text-secundario text-texto-suave">
            Pronto: vincular aquí tu teléfono o tu TPV Android, con la app de Estook TPV.
          </p>
        </Tarjeta>
        <LetraPequena />
      </div>
    );
  }

  // ── Rechazado ──
  return (
    <div className="flex flex-col gap-e4">
      <Cabeza
        color="rojo"
        icono={IconoMal}
        titulo="No hemos podido activar el cobro con tarjeta"
        detalle="Sigues cobrando con tu datáfono o en efectivo"
        etiqueta={enPruebas}
      />
      <Tarjeta>
        <div className="flex flex-col gap-e3">
          {lo.motivo !== null && (
            <p className="text-cuerpo">
              <span className="text-texto-suave">El motivo:</span> {lo.motivo}
            </p>
          )}
          <p className="text-cuerpo">
            Si crees que es un error o quieres saber más,{' '}
            <a href={`mailto:${CORREO_DE_AYUDA}`} className="font-medium underline">
              escríbenos
            </a>{' '}
            y lo miramos contigo.
          </p>
        </div>
      </Tarjeta>
      <LetraPequena />
      {/* El día que alguien tenga Pay y le rechacen, aquí van sus dos salidas: pasar a Pro o
          cancelar, con la devolución ya calculada (la maqueta, apartado 3). Hoy nadie puede
          tener Pay (0161, 3.5): no hay a quién enseñárselas. */}
    </div>
  );
}
