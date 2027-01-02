import { useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  LO_DE_LA_GESTORIA,
  esDeUnPrograma,
  esUnaCuenta,
  esUnaEmpresaDeA3,
  type CuentasDeLaGestoria,
  type FormatoDeLaGestoria,
  type LoDeLaGestoria,
} from '@estook/dominio';
import { IconoDescargar, IconoEnviar } from '@estook/iconos';
import { puedeVer } from '@estook/permisos';
import { Aviso, Boton, Botones, Campo, Cargando, ErrorEnCristiano, Hoja, clases } from '@estook/ui';
import { bajarElDocumento, type UnDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { Caja, LasFechas, Pagina } from './piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';

/**
 * **Negocio › Dinero › Gestoría** (0240 y 0243, con su maqueta): lo del trimestre, preparado. Se elige qué va, en
 * qué formato, y se manda o se descarga. También es la pantalla de la propia gestoría, que solo descarga.
 */
interface LaGestoria {
  readonly trimestre: {
    readonly id: string;
    readonly numero: number;
    readonly anio: number;
    readonly enCurso: boolean;
    readonly anterior: string;
    readonly siguiente: string | null;
  };
  readonly hay: Readonly<Record<LoDeLaGestoria, boolean>>;
  readonly avisos: Readonly<Record<LoDeLaGestoria, readonly string[]>>;
  readonly formatos: readonly FormatoDeLaGestoria[];
  readonly mia: {
    readonly correo: string | null;
    readonly cuentas: CuentasDeLaGestoria;
    readonly enviado: {
      readonly en: string;
      readonly de: string;
      readonly por: string | null;
    } | null;
  };
  readonly puedeEnviar: boolean;
}

const QUE_ES: Readonly<Record<LoDeLaGestoria, readonly [titulo: string, debajo: string]>> = {
  iva: ['IVA por tipos', 'Lo repercutido y lo soportado, del 4, el 10 y el 21 %'],
  cobros: ['Ventas por forma de cobro', 'Tarjeta, efectivo, Bizum y plataformas, día a día'],
  compras: ['Compras por proveedor', 'Las facturas y los albaranes, con su base y su IVA'],
  horas: ['Horas del equipo', 'Lo fichado por cada persona, para la nómina'],
};

const NOMBRE: Readonly<Record<FormatoDeLaGestoria, string>> = {
  excel: 'Excel',
  pdf: 'PDF',
  a3: 'A3',
  sage: 'Sage',
  contasol: 'Contasol',
  holded: 'Holded',
};

const enLetra = (t: { readonly numero: number; readonly anio: number }) =>
  `${String(t.numero)}.º trimestre de ${String(t.anio)}`;
const deSuId = (id: string) =>
  enLetra({ numero: Number(id.slice(6)), anio: Number(id.slice(0, 4)) });

export function Gestoria({ suya = false }: { readonly suya?: boolean }) {
  const { permisos, cliente } = usarSesion();
  const ve = puedeVer(permisos, 'accion.exportar_contabilidad');
  const [trimestre, setTrimestre] = useState<string | null>(null);
  const lectura = usarLectura<LaGestoria>(
    'la_gestoria',
    trimestre === null ? {} : { trimestre },
    ve,
    true,
  );
  const [fuera, setFuera] = useState<readonly LoDeLaGestoria[]>([]);
  const [formato, setFormato] = useState<FormatoDeLaGestoria>('excel');
  const [ventana, setVentana] = useState<'enviar' | 'cuentas' | null>(null);
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  if (!ve) return <NoEsTuyo frase="Lo de la gestoría lo prepara quien lleva la empresa." />;
  const d = lectura.data;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="lo del trimestre" forma="lista" lineas={5} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido preparar el trimestre">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }
  const que = LO_DE_LA_GESTORIA.filter((x) => !fuera.includes(x));
  const avisos = que.flatMap((x) => d.avisos[x]);
  const deUnPrograma = esDeUnPrograma(formato);
  const faltaLaEmpresa = formato === 'a3' && d.mia.cuentas.empresa === null;
  const irA = (id: string | null) => {
    setTrimestre(id);
    setHecho(null);
    setError(null);
  };

  async function descargar() {
    if (d === undefined) return;
    if (faltaLaEmpresa && d.puedeEnviar) {
      setVentana('cuentas');
      return;
    }
    setBajando(true);
    setError(null);
    setHecho(null);
    const r = await cliente.consultar<UnDocumento>('el_trimestre_en_un_fichero', {
      trimestre: d.trimestre.id,
      formato,
      que: que.join(','),
    });
    setBajando(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    bajarElDocumento(r.datos);
    setHecho(`Descargado: ${r.datos.nombre}`);
  }

  return (
    <Pagina>
      <div className="rejas">
        <Caja
          clase="c7"
          titulo="Lo que se prepara"
          debajo={`${enLetra(d.trimestre)}${d.trimestre.enCurso ? ', hasta hoy' : ''}.`}
          derecha={
            <LasFechas
              que="trimestre"
              titulo={`${String(d.trimestre.numero)}.º trimestre`}
              anteriorDel={d.trimestre.anterior}
              siguienteDel={d.trimestre.siguiente}
              alIr={irA}
            />
          }
        >
          <div className="lo-que-se-prepara">
            {LO_DE_LA_GESTORIA.map((x) => (
              <button
                key={x}
                type="button"
                role="switch"
                aria-checked={!fuera.includes(x)}
                className="interruptor"
                onClick={() => {
                  setFuera(fuera.includes(x) ? fuera.filter((y) => y !== x) : [...fuera, x]);
                  setHecho(null);
                }}
              >
                <span>
                  {QUE_ES[x][0]}
                  <small>{d.hay[x] ? QUE_ES[x][1] : 'Nada en este trimestre'}</small>
                </span>
                <i />
              </button>
            ))}
          </div>
          {avisos.length > 0 && (
            <div className="por-revisar">
              <h4>Para revisar</h4>
              <ul>
                {avisos.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </Caja>
        <Caja
          clase="c5"
          orden={1}
          titulo={suya ? 'En qué formato' : 'Para el programa de tu gestoría'}
          debajo={
            suya
              ? 'El Excel lleva todo. Con un programa va también su fichero.'
              : 'Si no sabes cuál usa, manda el Excel: lo abre cualquiera.'
          }
        >
          <div className="relleno a-la-gestoria">
            <div className="propuestas tres" role="radiogroup" aria-label="El formato">
              {d.formatos.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={formato === f}
                  className={clases(formato === f && 'elegido')}
                  onClick={() => {
                    setFormato(f);
                    setHecho(null);
                    setError(null);
                  }}
                >
                  {NOMBRE[f]}
                </button>
              ))}
            </div>
            {deUnPrograma && (
              <p className="sub">
                Va el fichero para {NOMBRE[formato]}, y un Excel con todo.
                {d.puedeEnviar && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="enlace"
                      onClick={() => {
                        setVentana('cuentas');
                      }}
                    >
                      Sus cuentas
                    </button>
                  </>
                )}
              </p>
            )}
            {error !== null && <ErrorEnCristiano error={error} />}
            <div className="los-dos">
              {d.puedeEnviar && (
                <Boton
                  tono="principal"
                  ancho
                  icono={<IconoEnviar size={18} />}
                  disabled={que.length === 0}
                  onClick={() => {
                    setHecho(null);
                    setError(null);
                    setVentana('enviar');
                  }}
                >
                  Enviar a mi gestoría
                </Boton>
              )}
              <Boton
                tono={d.puedeEnviar ? 'secundario' : 'principal'}
                ancho
                icono={<IconoDescargar size={18} />}
                cargando={bajando}
                textoCargando="Preparándolo"
                disabled={que.length === 0}
                onClick={() => {
                  void descargar();
                }}
              >
                Descargar
              </Boton>
            </div>
            {hecho !== null && (
              <p role="status" className="sub hecho">
                {hecho}
              </p>
            )}
            {hecho === null && d.mia.enviado !== null && (
              <p className="sub">
                Lo último que se envió: {deSuId(d.mia.enviado.de)}, el{' '}
                {new Date(d.mia.enviado.en).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'long',
                })}
                {d.mia.enviado.por === null ? '' : `, por ${d.mia.enviado.por}`}.
              </p>
            )}
            <p className="sub">
              Estook prepara los datos. Los impuestos los presenta {suya ? 'la' : 'tu'} gestoría.
            </p>
          </div>
        </Caja>
      </div>
      {ventana !== null && (
        <TuGestoria
          para={ventana}
          d={d}
          formato={formato}
          que={que}
          alCerrar={() => {
            setVentana(null);
          }}
          alEnviar={(dicho) => {
            setVentana(null);
            setHecho(dicho);
          }}
        />
      )}
    </Pagina>
  );
}

// ── La ventana: a quién se le manda y las cuentas de su programa ─────────────

const LAS_CUENTAS: readonly (readonly [keyof Omit<CuentasDeLaGestoria, 'empresa'>, string])[] = [
  ['clientes', 'Clientes'],
  ['proveedores', 'Proveedores'],
  ['ventas', 'Ventas'],
  ['compras', 'Compras'],
  ['ivaDeVentas', 'IVA repercutido'],
  ['ivaDeCompras', 'IVA soportado'],
];

const esUnCorreo = (texto: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(texto.trim());

function TuGestoria({
  para,
  d,
  formato,
  que,
  alCerrar,
  alEnviar,
}: {
  readonly para: 'enviar' | 'cuentas';
  readonly d: LaGestoria;
  readonly formato: FormatoDeLaGestoria;
  readonly que: readonly LoDeLaGestoria[];
  readonly alCerrar: () => void;
  readonly alEnviar: (dicho: string) => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const base = useId();
  const [correo, setCorreo] = useState(d.mia.correo ?? '');
  const [cuentas, setCuentas] = useState(d.mia.cuentas);
  const [haciendo, setHaciendo] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  const enviar = para === 'enviar';
  const empresa = (cuentas.empresa ?? '').trim();
  // Al enviar solo se pide lo que falta: el código de A3 la primera vez, y las cuentas en su ventana.
  const pideLaEmpresa = formato === 'a3' && (!enviar || d.mia.cuentas.empresa === null);
  const malLaEmpresa = pideLaEmpresa && !esUnaEmpresaDeA3(empresa);
  const mal = (cual: (typeof LAS_CUENTAS)[number][0]) => !esUnaCuenta(cuentas[cual].trim());
  const sePuede =
    (!enviar || esUnCorreo(correo)) && !malLaEmpresa && !LAS_CUENTAS.some(([c]) => mal(c));

  async function hacer() {
    setHaciendo(true);
    setError(null);
    const suCorreo = correo.trim();
    const guardada = await cliente.ejecutar('guardar_mi_gestoria', {
      correo: suCorreo === '' ? null : suCorreo,
      cuentas: {
        ...Object.fromEntries(LAS_CUENTAS.map(([c]) => [c, cuentas[c].trim()])),
        empresa: empresa === '' ? null : empresa,
      },
    });
    if (!guardada.ok || !enviar) {
      if (!guardada.ok) {
        setHaciendo(false);
        setError(guardada.error);
        return;
      }
      // Se cierra con lo guardado ya leído: si no, al descargar a continuación lo volvía a pedir.
      await cache.invalidateQueries({ queryKey: ['la_gestoria'] });
      setHaciendo(false);
      alCerrar();
      return;
    }
    const r = await cliente.ejecutar<{ enviadoA: string; copiaA: string | null }>(
      'enviar_a_mi_gestoria',
      { trimestre: d.trimestre.id, formato, que },
    );
    setHaciendo(false);
    void cache.invalidateQueries({ queryKey: ['la_gestoria'] });
    if (!r.ok) {
      setError(r.error);
      return;
    }
    alEnviar(
      `Enviado a ${r.datos.enviadoA}${r.datos.copiaA === null ? '.' : ', con copia para ti.'}`,
    );
  }

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      titulo={enviar ? 'Enviar a mi gestoría' : 'Las cuentas de tu gestoría'}
      alCerrar={alCerrar}
      pie={
        <Botones>
          <Boton tono="secundario" onClick={alCerrar}>
            Cancelar
          </Boton>
          <Boton
            tono="principal"
            cargando={haciendo}
            textoCargando={enviar ? 'Enviándolo' : 'Guardándolo'}
            disabled={!sePuede}
            onClick={() => {
              void hacer();
            }}
          >
            {enviar ? 'Enviar' : 'Guardar'}
          </Boton>
        </Botones>
      }
    >
      <div className="syn">
        <div className="cuerpo-v">
          {enviar ? (
            <>
              <p className="sub">
                {enLetra(d.trimestre)}
                {d.trimestre.enCurso ? ', hasta hoy' : ''}, en {NOMBRE[formato]}. Te llega una copia
                a tu correo.
              </p>
              <Campo
                etiqueta="El correo de tu gestoría"
                tipo="correo"
                autoComplete="off"
                value={correo}
                onChange={(e) => {
                  setCorreo(e.target.value);
                }}
              />
            </>
          ) : (
            <p className="sub">
              Son las de su programa de contabilidad. Si no te ha dicho otras, déjalas así.
            </p>
          )}
          {pideLaEmpresa && (
            <Campo
              etiqueta="Código de tu empresa en A3"
              inputMode="numeric"
              maxLength={5}
              ayuda="Cinco cifras. Lo tiene tu gestoría."
              value={cuentas.empresa ?? ''}
              onChange={(e) => {
                setCuentas({ ...cuentas, empresa: e.target.value });
              }}
            />
          )}
          {!enviar && (
            <div className="las-cuentas">
              {LAS_CUENTAS.map(([cual, nombre]) => (
                <Campo
                  key={cual}
                  id={`${base}-${cual}`}
                  etiqueta={nombre}
                  inputMode="numeric"
                  maxLength={10}
                  value={cuentas[cual]}
                  {...(mal(cual) ? { error: 'De 6 a 10 cifras.' } : {})}
                  onChange={(e) => {
                    setCuentas({ ...cuentas, [cual]: e.target.value });
                  }}
                />
              ))}
            </div>
          )}
          {error !== null && <ErrorEnCristiano error={error} />}
        </div>
      </div>
    </Hoja>
  );
}
