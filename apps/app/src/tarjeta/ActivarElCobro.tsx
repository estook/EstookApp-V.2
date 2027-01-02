import { useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  IconoBien,
  IconoCamara,
  IconoDocumento,
  IconoFlechaDerecha,
  IconoFlechaIzquierda,
  IconoMas,
  IconoQuitar,
} from '@estook/iconos';
import { provinciaDelCodigoPostal, type Centimos } from '@estook/dominio';
import {
  Aviso,
  Boton,
  Botones,
  Campo,
  CampoMoneda,
  ErrorEnCristiano,
  Hoja,
  Selector,
  clases,
} from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { MiFacturacion } from '../facturacion/contrato.ts';
import { EL_PAPEL, esDeUnaPersona, type MiCobroConTarjeta, type PapelDelAlta } from './contrato.ts';
import {
  NACIONALIDADES,
  NO_LO_ACEPTA,
  PASOS,
  ibanBonito,
  laEntrada,
  loQueFaltaEnElPaso,
  losCamposQueNoAcepta,
  papelDelDocumento,
  papelesParaSubir,
  papelesQueSePiden,
  type Formulario,
} from './elFormulario.ts';
import { PapelQueNoSirve, leerUnPapel, type PapelLeido } from './leerUnPapel.ts';
import { recordarElDocumento } from './recordar.ts';

/**
 * **«Activar el cobro con tarjeta»**: el formulario de Estook, en cuatro pasos cortos, dentro
 * de una hoja (0161, apartado 5). En castellano y con la marca de Estook: el dueño no sale de
 * Estook ni ve el nombre del proveedor, salvo en la letra pequeña de sus condiciones.
 *
 * **Lo que ya sabe Estook viene puesto**: el NIF, el nombre y la dirección de su facturación,
 * su correo, y lo que cobra de media y al mes, de sus ventas. Al enviar, se da de alta y se
 * suben los papeles de uno en uno; si alguno no llega, se puede volver a subir desde Ajustes.
 */

/** Las condiciones y la privacidad del proveedor de pagos: la casilla que pide para el alta. */
export const CONDICIONES_DEL_PROVEEDOR = 'https://tapaya.com/terms';
export const PRIVACIDAD_DEL_PROVEEDOR = 'https://tapaya.com/privacy';

/** Hoy en el teléfono: solo para la edad y la caducidad del documento, no es la jornada. */
function hoyAqui(): string {
  const d = new Date(Date.now());
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function delPrincipio(
  lo: MiCobroConTarjeta,
  factura: MiFacturacion | undefined,
  correo: string,
): Formulario {
  // Lo que se escribió al pagar o en la facturación (0281). Con una API de antes, lo de la facturación.
  const e = lo.delNegocio ?? factura?.empresa ?? null;
  const calle = e === null ? '' : `${e.calle} ${e.numero}`.trim();
  return {
    forma: e?.persona === 'juridica' ? 'sociedad' : 'autonomo',
    nombreFiscal: e?.nombre ?? '',
    nif: e?.nif ?? '',
    correo,
    telefono: lo.delLocal.telefono ?? '',
    calle,
    codigoPostal: e?.codigoPostal ?? '',
    ciudad: e?.municipio ?? '',
    provincia: e?.provincia ?? '',
    empleados: '',
    facturacion: null,
    constituida: '',
    balance: null,
    nombre: '',
    apellidos: '',
    nacimiento: '',
    nacionalidad: 'ES',
    nacioEn: 'ES',
    expedidoEn: '',
    documento: 'dni',
    numero: e?.persona === 'fisica' ? e.nif : '',
    caduca: '',
    domicilioIgual: true,
    domCalle: '',
    domCodigoPostal: '',
    domCiudad: '',
    personas: [{ correo, administra: true, socio: true, firma: true, cargo: '', porcentaje: '' }],
    iban: '',
    titular: e?.nombre ?? '',
    banco: '',
    bic: '',
    ticketMedio: lo.ventas.ticketMedio,
    alMes: lo.ventas.alMes,
    aparatos: '1',
    papeles: {},
    acepta: false,
  };
}

/** Una pregunta de pastillas: autónomo o sociedad, DNI, NIE o pasaporte. */
function Pastillas<T extends string>({
  titulo,
  opciones,
  elegida,
  alElegir,
}: {
  readonly titulo: string;
  readonly opciones: readonly { readonly valor: T; readonly texto: string }[];
  readonly elegida: T;
  readonly alElegir: (valor: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-e2">
      <legend className="mb-e2 text-cuerpo font-medium">{titulo}</legend>
      <div className="flex flex-wrap gap-e2">
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={elegida === o.valor}
            onClick={() => {
              alElegir(o.valor);
            }}
            className={clases(
              'min-h-toque rounded-redondo border px-e4 text-cuerpo transition-colors',
              elegida === o.valor
                ? 'border-naranja bg-naranja-suave font-medium text-texto'
                : 'border-borde-fuerte bg-superficie text-texto-suave hover:bg-fondo',
            )}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Los pasos de arriba: hechos en verde, el de ahora en naranja. */
function LosPasos({ paso }: { readonly paso: number }) {
  return (
    <ol className="flex items-center gap-e2" aria-label="Los pasos">
      {PASOS.map((titulo, i) => (
        <li key={titulo} className="flex min-w-0 flex-1 flex-col gap-e1">
          <span
            className={clases(
              'h-[5px] rounded-redondo',
              i < paso ? 'bg-bien' : i === paso ? 'bg-naranja' : 'bg-borde',
            )}
          />
          <span
            aria-current={i === paso ? 'step' : undefined}
            className={clases(
              'truncate text-diminuta',
              i === paso ? 'font-semibold text-texto' : 'text-texto-suave',
            )}
          >
            {String(i + 1)} · {titulo}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Un papel para subir: el botón que abre la cámara o el archivo, y lo elegido con su visto.
 * El DNI pide las dos caras, en dos botones.
 */
export function ElegirUnPapel({
  papel,
  ficheros,
  alCambiar,
  error,
  opcional = false,
  titulo,
}: {
  readonly papel: PapelDelAlta;
  readonly ficheros: readonly PapelLeido[];
  readonly alCambiar: (ficheros: readonly PapelLeido[]) => void;
  readonly error?: string;
  readonly opcional?: boolean;
  /** Otro título que el de siempre (el de una persona de la sociedad, lo que piden). */
  readonly titulo?: string;
}) {
  const { nombre, vale, caras } = EL_PAPEL[papel];
  const [leyendo, setLeyendo] = useState(false);
  const [noSirve, setNoSirve] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const cara = useRef(0);

  async function elegido(fichero: File | undefined) {
    if (fichero === undefined) return;
    setNoSirve(null);
    setLeyendo(true);
    try {
      const leido = await leerUnPapel(fichero);
      // Cada cara en su sitio: la de detrás solo se elige con la de delante ya puesta, así que
      // la lista nunca tiene huecos y la primera es siempre la de delante.
      const nuevos = [...ficheros];
      nuevos[Math.min(cara.current, ficheros.length)] = leido;
      alCambiar(nuevos);
    } catch (fallo) {
      setNoSirve(fallo instanceof PapelQueNoSirve ? fallo.message : 'No se ha podido leer.');
    } finally {
      setLeyendo(false);
      if (entrada.current !== null) entrada.current.value = '';
    }
  }

  const hecho = ficheros.length >= caras;
  const textoDeLaCara = (i: number) =>
    caras === 2
      ? i === 0
        ? 'La cara de delante'
        : 'La cara de detrás'
      : 'Subir una foto o un PDF';

  return (
    <div
      className={clases(
        'flex flex-col gap-e3 rounded-grande border p-e4',
        hecho
          ? 'border-bien/40 bg-bien-suave'
          : error !== undefined
            ? 'border-mal/50'
            : 'border-borde',
      )}
    >
      <div className="flex items-start gap-e3">
        <span
          aria-hidden
          className={clases(
            'grid size-9 shrink-0 place-items-center rounded-medio',
            hecho ? 'bg-bien text-superficie' : 'bg-naranja-suave text-naranja',
          )}
        >
          {hecho ? <IconoBien size={18} /> : <IconoDocumento size={18} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-cuerpo font-semibold">
            {titulo ?? nombre}
            {opcional && <span className="font-normal text-texto-suave"> · si la tienes</span>}
          </p>
          <p className="text-secundario text-texto-suave">{vale}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-e2">
        {Array.from({ length: caras }, (_, i) => {
          const ya = ficheros[i];
          return (
            <Boton
              key={i}
              tono="secundario"
              tamano="s"
              cargando={leyendo && cara.current === i}
              disabled={i > 0 && ficheros[i - 1] === undefined}
              textoCargando="Preparando"
              icono={ya === undefined ? <IconoCamara size={16} /> : <IconoBien size={16} />}
              onClick={() => {
                cara.current = i;
                entrada.current?.click();
              }}
            >
              {/* Ya subido, la marca verde lo dice; el botón sirve para cambiarlo. */}
              {ya === undefined ? textoDeLaCara(i) : caras === 2 ? textoDeLaCara(i) : 'Cambiarlo'}
            </Boton>
          );
        })}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-label={nombre}
        onChange={(e) => {
          void elegido(e.currentTarget.files?.[0]);
        }}
      />
      {(noSirve ?? error) !== undefined && (
        <p role="alert" className="text-secundario text-mal">
          {noSirve ?? error}
        </p>
      )}
    </div>
  );
}

/** La casilla de las condiciones del proveedor, con sus dos enlaces (0161, apartado 5). */
function LaCasilla({
  acepta,
  alCambiar,
  error,
}: {
  readonly acepta: boolean;
  readonly alCambiar: (acepta: boolean) => void;
  readonly error?: string;
}) {
  return (
    <div className="flex flex-col gap-e1">
      <label className="flex cursor-pointer items-start gap-e3 text-cuerpo">
        <input
          type="checkbox"
          checked={acepta}
          onChange={(e) => {
            alCambiar(e.currentTarget.checked);
          }}
          className="mt-[3px] size-5 shrink-0 accent-[var(--color-naranja)]"
        />
        <span>
          Acepto las{' '}
          <a
            href={CONDICIONES_DEL_PROVEEDOR}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline"
          >
            condiciones
          </a>{' '}
          y la{' '}
          <a
            href={PRIVACIDAD_DEL_PROVEEDOR}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline"
          >
            política de privacidad
          </a>{' '}
          de nuestro proveedor de pagos.
        </span>
      </label>
      {error !== undefined && (
        <p role="alert" className="pl-[2rem] text-secundario text-mal">
          {error}
        </p>
      )}
    </div>
  );
}

function Fila({ children }: { readonly children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-e3 sm:grid-cols-2">{children}</div>;
}

export function ActivarElCobro({
  lo,
  abierta,
  alCerrar,
  alAcabar,
}: {
  readonly lo: MiCobroConTarjeta;
  readonly abierta: boolean;
  readonly alCerrar: () => void;
  /** Hecho el alta (aunque algún papel no haya llegado): se vuelve a leer cómo va. */
  readonly alAcabar: (papelesQueNoLlegaron: readonly PapelDelAlta[]) => void;
}) {
  const { cliente, yo } = usarSesion();
  // Lo que ya sabe Estook de su facturación (T6): si no la lleva o no la tiene, se pregunta todo.
  const factura = useQuery({
    queryKey: ['mi_facturacion', yo?.local?.id ?? null],
    retry: false,
    queryFn: async () => {
      const respuesta = await cliente.consultar<MiFacturacion>('mi_facturacion');
      return respuesta.ok ? respuesta.datos : null;
    },
  });
  if (factura.isLoading) return null;
  return (
    <ElFormulario
      lo={lo}
      inicio={delPrincipio(lo, factura.data ?? undefined, yo?.correo ?? '')}
      abierta={abierta}
      alCerrar={alCerrar}
      alAcabar={alAcabar}
    />
  );
}

function ElFormulario({
  lo,
  inicio,
  abierta,
  alCerrar,
  alAcabar,
}: {
  readonly lo: MiCobroConTarjeta;
  readonly inicio: Formulario;
  readonly abierta: boolean;
  readonly alCerrar: () => void;
  readonly alAcabar: (papelesQueNoLlegaron: readonly PapelDelAlta[]) => void;
}) {
  const { cliente } = usarSesion();
  const [f, setF] = useState<Formulario>(inicio);
  const [paso, setPaso] = useState(0);
  const [mirado, setMirado] = useState(false);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  // Los campos que el proveedor no ha aceptado, marcados con su porqué hasta que se tocan.
  const [noAcepta, setNoAcepta] = useState<ReadonlyMap<string, string>>(new Map());
  const hoy = hoyAqui();

  const poner = (cambio: Partial<Formulario>) => {
    setF((antes) => ({ ...antes, ...cambio }));
    const tocados = Object.keys(cambio);
    if (tocados.some((c) => noAcepta.has(c) || c === 'personas')) {
      setNoAcepta((antes) => {
        const quedan = new Map(antes);
        for (const c of tocados) quedan.delete(c);
        if (tocados.includes('personas')) {
          for (const c of antes.keys()) if (c.startsWith('persona')) quedan.delete(c);
        }
        return quedan;
      });
    }
  };
  const falta = mirado ? loQueFaltaEnElPaso(paso, f, hoy) : {};
  // Con `exactOptionalPropertyTypes`, un campo sin error no lleva la propiedad: se esparce.
  const textoDelError = (campo: string): string | undefined => falta[campo] ?? noAcepta.get(campo);
  const err = (campo: string) => {
    const texto = textoDelError(campo);
    return texto === undefined ? {} : { error: texto };
  };

  function siguiente() {
    const faltaAhora = loQueFaltaEnElPaso(paso, f, hoy);
    if (Object.keys(faltaAhora).length > 0) {
      setMirado(true);
      return;
    }
    setMirado(false);
    // La cuenta suele estar a nombre del negocio: se propone, y se cambia si no.
    if (paso + 1 === 2 && f.titular.trim() === '') poner({ titular: f.nombreFiscal.trim() });
    if (paso < PASOS.length - 1) {
      setPaso(paso + 1);
      return;
    }
    void enviar();
  }

  async function enviar() {
    setError(null);
    setEnviando('Enviando tus datos');
    const alta = await cliente.ejecutar('empezar_el_cobro_con_tarjeta', laEntrada(f));
    if (!alta.ok) {
      setEnviando(null);
      setError(alta.error);
      // Lo que no acepta se marca en su campo, y se vuelve al primer paso donde hay algo.
      if (alta.error.codigo === 'tarjeta_no_acepta') {
        const donde = losCamposQueNoAcepta(alta.error.detalle?.['campos'], f);
        setNoAcepta(new Map(donde.map((d) => [d.campo, d.porque ?? NO_LO_ACEPTA])));
        const primero = Math.min(...donde.map((d) => d.paso));
        if (Number.isFinite(primero)) setPaso(primero);
      }
      return;
    }
    // El número del documento no se guarda en Estook: se recuerda en este aparato un rato, por
    // si hay que volver a subir un papel suyo en esta visita.
    if (f.forma === 'autonomo') recordarElDocumento(f.numero.trim().toUpperCase());
    const papeles = papelesParaSubir(f);
    const noLlegaron: PapelDelAlta[] = [];
    for (const [i, { papel, ficheros }] of papeles.entries()) {
      setEnviando(`Subiendo los papeles · ${String(i + 1)} de ${String(papeles.length)}`);
      const subido = await cliente.ejecutar('subir_un_papel_del_cobro_con_tarjeta', {
        papel,
        ficheros: ficheros.map((p) => ({ mime: p.mime, base64: p.base64 })),
        ...(esDeUnaPersona(papel)
          ? { documento_de_la_persona: f.numero.trim().toUpperCase() }
          : {}),
      });
      if (!subido.ok) noLlegaron.push(papel);
    }
    setEnviando(null);
    alAcabar(noLlegaron);
  }

  const { obligatorios, opcionales } = papelesQueSePiden(f);
  const ultimo = paso === PASOS.length - 1;

  return (
    <Hoja
      abierta={abierta}
      alCerrar={() => {
        if (enviando === null) alCerrar();
      }}
      titulo="Activar el cobro con tarjeta"
      amplia
      pie={
        <Botones>
          {paso > 0 && (
            <Boton
              tono="secundario"
              disabled={enviando !== null}
              icono={<IconoFlechaIzquierda size={18} />}
              onClick={() => {
                setMirado(false);
                setPaso(paso - 1);
              }}
            >
              Atrás
            </Boton>
          )}
          <Boton
            tono="principal"
            cargando={enviando !== null}
            textoCargando={enviando ?? ''}
            icono={ultimo ? <IconoBien size={18} /> : <IconoFlechaDerecha size={18} />}
            onClick={siguiente}
          >
            {ultimo ? 'Enviar' : 'Seguir'}
          </Boton>
        </Botones>
      }
    >
      <div className="flex flex-col gap-e5 pt-e2">
        <LosPasos paso={paso} />
        {error !== null && <ErrorEnCristiano error={error} />}

        {paso === 0 && (
          <div className="flex flex-col gap-e4">
            <Pastillas
              titulo="Tu negocio es"
              opciones={[
                { valor: 'autonomo' as const, texto: 'De un autónomo' },
                { valor: 'sociedad' as const, texto: 'De una sociedad' },
              ]}
              elegida={f.forma}
              alElegir={(forma) => {
                poner({ forma });
              }}
            />
            <Fila>
              <Campo
                etiqueta={f.forma === 'autonomo' ? 'Tu nombre fiscal' : 'La razón social'}
                ayuda="Como sale en Hacienda"
                value={f.nombreFiscal}
                {...err('nombreFiscal')}
                onChange={(e) => {
                  poner({ nombreFiscal: e.currentTarget.value });
                }}
              />
              <Campo
                etiqueta={f.forma === 'autonomo' ? 'Tu NIF' : 'El CIF'}
                value={f.nif}
                {...err('nif')}
                autoCapitalize="characters"
                onChange={(e) => {
                  poner({ nif: e.currentTarget.value });
                }}
              />
            </Fila>
            <Campo
              etiqueta="Dirección fiscal"
              ayuda="Calle y número"
              value={f.calle}
              {...err('calle')}
              autoComplete="street-address"
              onChange={(e) => {
                poner({ calle: e.currentTarget.value });
              }}
            />
            <Fila>
              <Campo
                etiqueta="Código postal"
                inputMode="numeric"
                value={f.codigoPostal}
                {...err('codigoPostal')}
                autoComplete="postal-code"
                onChange={(e) => {
                  const codigoPostal = e.currentTarget.value;
                  poner({
                    codigoPostal,
                    provincia: provinciaDelCodigoPostal(codigoPostal.trim()) ?? f.provincia,
                  });
                }}
              />
              <Campo
                etiqueta="Población"
                value={f.ciudad}
                {...err('ciudad')}
                onChange={(e) => {
                  poner({ ciudad: e.currentTarget.value });
                }}
              />
            </Fila>
            <Fila>
              <Campo
                tipo="correo"
                etiqueta="Correo"
                value={f.correo}
                {...err('correo')}
                onChange={(e) => {
                  poner({ correo: e.currentTarget.value });
                }}
              />
              <Campo
                tipo="telefono"
                etiqueta="Teléfono"
                value={f.telefono}
                {...err('telefono')}
                autoComplete="tel"
                onChange={(e) => {
                  poner({ telefono: e.currentTarget.value });
                }}
              />
            </Fila>
            <Fila>
              <Campo
                tipo="numero"
                etiqueta="Personas que trabajan"
                ayuda="Contándote a ti"
                inputMode="numeric"
                min={0}
                value={f.empleados}
                {...err('empleados')}
                onChange={(e) => {
                  poner({ empleados: e.currentTarget.value });
                }}
              />
              <CampoMoneda
                etiqueta="Facturación del último año"
                ayuda="Sin IVA. Si empezaste hace poco, lo que llevas"
                valor={f.facturacion as Centimos | null}
                {...err('facturacion')}
                alCambiar={(facturacion) => {
                  poner({ facturacion });
                }}
              />
            </Fila>
            <Fila>
              <Campo
                tipo="fecha"
                etiqueta={f.forma === 'sociedad' ? 'Fecha de constitución' : 'Autónomo desde'}
                ayuda={f.forma === 'sociedad' ? 'Sale en la escritura' : 'Tu alta en Hacienda'}
                value={f.constituida}
                {...err('constituida')}
                onChange={(e) => {
                  poner({ constituida: e.currentTarget.value });
                }}
              />
              <CampoMoneda
                etiqueta={f.forma === 'sociedad' ? 'Total del balance' : 'Lo que vale tu negocio'}
                ayuda={
                  f.forma === 'sociedad'
                    ? 'De las últimas cuentas anuales; si es nueva, 0'
                    : 'Maquinaria, mobiliario, género y dinero del negocio, más o menos'
                }
                valor={f.balance as Centimos | null}
                {...err('balance')}
                alCambiar={(balance) => {
                  poner({ balance });
                }}
              />
            </Fila>
            <p className="text-secundario text-texto-suave">
              En el banco de tus clientes saldrá «{lo.delLocal.nombre}».
            </p>
          </div>
        )}

        {paso === 1 && f.forma === 'autonomo' && (
          <div className="flex flex-col gap-e4">
            <Fila>
              <Campo
                etiqueta="Nombre"
                value={f.nombre}
                {...err('nombre')}
                autoComplete="given-name"
                onChange={(e) => {
                  poner({ nombre: e.currentTarget.value });
                }}
              />
              <Campo
                etiqueta="Apellidos"
                value={f.apellidos}
                {...err('apellidos')}
                autoComplete="family-name"
                onChange={(e) => {
                  poner({ apellidos: e.currentTarget.value });
                }}
              />
            </Fila>
            <Fila>
              <Campo
                tipo="fecha"
                etiqueta="Fecha de nacimiento"
                value={f.nacimiento}
                {...err('nacimiento')}
                onChange={(e) => {
                  poner({ nacimiento: e.currentTarget.value });
                }}
              />
              <Selector
                etiqueta="Nacionalidad"
                opciones={NACIONALIDADES}
                value={f.nacionalidad}
                {...err('nacionalidad')}
                onChange={(e) => {
                  poner({ nacionalidad: e.currentTarget.value });
                }}
              />
            </Fila>
            <Fila>
              <Selector
                etiqueta="País donde naciste"
                opciones={NACIONALIDADES}
                value={f.nacioEn}
                {...err('nacioEn')}
                onChange={(e) => {
                  poner({ nacioEn: e.currentTarget.value });
                }}
              />
            </Fila>
            <Pastillas
              titulo="Tu documento"
              opciones={[
                { valor: 'dni' as const, texto: 'DNI' },
                { valor: 'nie' as const, texto: 'NIE' },
                { valor: 'pasaporte' as const, texto: 'Pasaporte' },
              ]}
              elegida={f.documento}
              alElegir={(documento) => {
                // Cambiar de documento cambia el papel que se sube: el elegido antes no vale.
                const resto = { ...f.papeles };
                delete resto.identidad;
                delete resto.pasaporte;
                poner({ documento, papeles: resto });
              }}
            />
            <Fila>
              <Campo
                etiqueta="Número"
                value={f.numero}
                {...err('numero')}
                autoCapitalize="characters"
                onChange={(e) => {
                  poner({ numero: e.currentTarget.value });
                }}
              />
              <Campo
                tipo="fecha"
                etiqueta="Válido hasta"
                value={f.caduca}
                {...err('caduca')}
                onChange={(e) => {
                  poner({ caduca: e.currentTarget.value });
                }}
              />
            </Fila>
            {f.documento === 'pasaporte' && (
              <Fila>
                <Campo
                  etiqueta="Dónde se expidió"
                  ayuda="Sale en la hoja de la foto"
                  value={f.expedidoEn}
                  {...err('expedidoEn')}
                  onChange={(e) => {
                    poner({ expedidoEn: e.currentTarget.value });
                  }}
                />
              </Fila>
            )}
            <label className="flex cursor-pointer items-center gap-e3 text-cuerpo">
              <input
                type="checkbox"
                checked={f.domicilioIgual}
                onChange={(e) => {
                  poner({ domicilioIgual: e.currentTarget.checked });
                }}
                className="size-5 accent-[var(--color-naranja)]"
              />
              Vivo en la dirección fiscal
            </label>
            {!f.domicilioIgual && (
              <div className="flex flex-col gap-e3">
                <Campo
                  etiqueta="Tu domicilio"
                  ayuda="Calle y número"
                  value={f.domCalle}
                  {...err('domCalle')}
                  onChange={(e) => {
                    poner({ domCalle: e.currentTarget.value });
                  }}
                />
                <Fila>
                  <Campo
                    etiqueta="Código postal"
                    inputMode="numeric"
                    value={f.domCodigoPostal}
                    {...err('domCodigoPostal')}
                    onChange={(e) => {
                      poner({ domCodigoPostal: e.currentTarget.value });
                    }}
                  />
                  <Campo
                    etiqueta="Población"
                    value={f.domCiudad}
                    {...err('domCiudad')}
                    onChange={(e) => {
                      poner({ domCiudad: e.currentTarget.value });
                    }}
                  />
                </Fila>
              </div>
            )}
          </div>
        )}

        {paso === 1 && f.forma === 'sociedad' && (
          <div className="flex flex-col gap-e4">
            <p className="text-cuerpo">
              Quién administra la sociedad, quién firma y cada socio con más del 25 %. De cada uno,
              su correo y su cargo: <b>le llegará un correo para poner sus datos y su DNI</b>.
            </p>
            {f.personas.map((p, i) => {
              const cambiar = (cambio: Partial<typeof p>) => {
                poner({
                  personas: f.personas.map((otra, j) => (j === i ? { ...otra, ...cambio } : otra)),
                });
              };
              return (
                <div
                  key={i}
                  className="flex flex-col gap-e3 rounded-grande border border-borde p-e4"
                >
                  <div className="flex items-end gap-e2">
                    <div className="min-w-0 flex-1">
                      <Campo
                        tipo="correo"
                        etiqueta={i === 0 ? 'Su correo (puede ser el tuyo)' : 'Su correo'}
                        value={p.correo}
                        {...err(`persona${String(i)}`)}
                        onChange={(e) => {
                          cambiar({ correo: e.currentTarget.value });
                        }}
                      />
                    </div>
                    {f.personas.length > 1 && (
                      <Boton
                        tono="texto"
                        icono={<IconoQuitar size={18} />}
                        aria-label="Quitar esta persona"
                        onClick={() => {
                          poner({ personas: f.personas.filter((_, j) => j !== i) });
                        }}
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-e4 text-cuerpo">
                    {(
                      [
                        ['administra', 'Administra'],
                        ['firma', 'Firma'],
                        ['socio', 'Socio de más del 25 %'],
                      ] as const
                    ).map(([clave, texto]) => (
                      <label key={clave} className="flex cursor-pointer items-center gap-e2">
                        <input
                          type="checkbox"
                          checked={p[clave]}
                          onChange={(e) => {
                            cambiar({ [clave]: e.currentTarget.checked });
                          }}
                          className="size-5 accent-[var(--color-naranja)]"
                        />
                        {texto}
                      </label>
                    ))}
                  </div>
                  <Fila>
                    <Campo
                      etiqueta="Su cargo"
                      ayuda="Administrador único, consejero delegado, apoderado…"
                      value={p.cargo}
                      {...err(`cargo${String(i)}`)}
                      onChange={(e) => {
                        cambiar({ cargo: e.currentTarget.value });
                      }}
                    />
                    {p.socio && (
                      <Campo
                        etiqueta="Qué parte tiene (%)"
                        inputMode="decimal"
                        value={p.porcentaje}
                        {...err(`porcentaje${String(i)}`)}
                        onChange={(e) => {
                          cambiar({ porcentaje: e.currentTarget.value });
                        }}
                      />
                    )}
                  </Fila>
                </div>
              );
            })}
            {textoDelError('personas') !== undefined && (
              <p role="alert" className="text-secundario text-mal">
                {textoDelError('personas')}
              </p>
            )}
            {f.personas.length < 10 && (
              <Boton
                tono="secundario"
                icono={<IconoMas size={18} />}
                onClick={() => {
                  poner({
                    personas: [
                      ...f.personas,
                      {
                        correo: '',
                        administra: false,
                        socio: false,
                        firma: false,
                        cargo: '',
                        porcentaje: '',
                      },
                    ],
                  });
                }}
              >
                Añadir otra persona
              </Boton>
            )}
          </div>
        )}

        {paso === 2 && (
          <div className="flex flex-col gap-e4">
            <Campo
              etiqueta="IBAN de la cuenta donde cobras"
              value={ibanBonito(f.iban)}
              {...err('iban')}
              autoCapitalize="characters"
              inputMode="text"
              placeholder="ES00 0000 0000 0000 0000 0000"
              onChange={(e) => {
                poner({ iban: e.currentTarget.value });
              }}
            />
            <Campo
              etiqueta="A nombre de"
              ayuda="El titular de la cuenta"
              value={f.titular}
              {...err('titular')}
              onChange={(e) => {
                poner({ titular: e.currentTarget.value });
              }}
            />
            <Fila>
              <Campo
                etiqueta="Tu banco"
                value={f.banco}
                {...err('banco')}
                onChange={(e) => {
                  poner({ banco: e.currentTarget.value });
                }}
              />
              <Campo
                etiqueta="BIC"
                ayuda="Sale en tu app del banco o en el certificado de la cuenta"
                value={f.bic}
                {...err('bic')}
                autoCapitalize="characters"
                onChange={(e) => {
                  poner({ bic: e.currentTarget.value });
                }}
              />
            </Fila>
            <Fila>
              <CampoMoneda
                etiqueta="Lo que cobras de media"
                ayuda="Por cada cuenta"
                valor={f.ticketMedio as Centimos | null}
                {...err('ticketMedio')}
                alCambiar={(ticketMedio) => {
                  poner({ ticketMedio });
                }}
              />
              <CampoMoneda
                etiqueta="Lo que cobras al mes"
                ayuda="Con tarjeta y en efectivo"
                valor={f.alMes as Centimos | null}
                {...err('alMes')}
                alCambiar={(alMes) => {
                  poner({ alMes });
                }}
              />
            </Fila>
            <p className="text-secundario text-texto-suave">
              {lo.ventas.deSusVentas
                ? 'Sacado de tus ventas en Estook de los últimos tres meses.'
                : 'Una cifra aproximada: cámbiala si cobras más o menos.'}{' '}
              De eso, se calcula que una quinta parte será por internet.
            </p>
            <Campo
              tipo="numero"
              etiqueta="Con cuántos teléfonos o TPV Android cobrarás"
              inputMode="numeric"
              min={1}
              max={50}
              value={f.aparatos}
              {...err('aparatos')}
              onChange={(e) => {
                poner({ aparatos: e.currentTarget.value });
              }}
            />
          </div>
        )}

        {paso === 3 && (
          <div className="flex flex-col gap-e4">
            <p className="text-cuerpo">
              Fotos con el móvil o PDF. <b>No se guardan en Estook</b>: van directos a comprobar el
              negocio, como exige la ley.
            </p>
            {obligatorios.map((papel) => (
              <ElegirUnPapel
                key={papel}
                papel={papel}
                ficheros={f.papeles[papel] ?? []}
                {...err(papel)}
                alCambiar={(ficheros) => {
                  poner({ papeles: { ...f.papeles, [papel]: ficheros } });
                }}
              />
            ))}
            {opcionales.map((papel) => (
              <ElegirUnPapel
                key={papel}
                papel={papel}
                opcional
                ficheros={f.papeles[papel] ?? []}
                alCambiar={(ficheros) => {
                  poner({ papeles: { ...f.papeles, [papel]: ficheros } });
                }}
              />
            ))}
            {f.forma === 'autonomo' && papelDelDocumento(f.documento) === 'identidad' && (
              <p className="text-secundario text-texto-suave">
                El DNI o el NIE de {f.nombre.trim() === '' ? 'el titular' : f.nombre.trim()}, el del
                paso 2.
              </p>
            )}
            <LaCasilla
              acepta={f.acepta}
              {...err('acepta')}
              alCambiar={(acepta) => {
                poner({ acepta });
              }}
            />
            {enviando !== null && (
              <Aviso tono="info" titulo={enviando}>
                No cierres esta pantalla: tarda unos segundos.
              </Aviso>
            )}
          </div>
        )}
      </div>
    </Hoja>
  );
}
