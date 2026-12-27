import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LADO_DE_LA_FOTO_PARA_FOGON,
  centimos,
  enEuros,
  fechaOperativa,
  masDias,
  sinIva,
} from '@estook/dominio';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoAtencion, IconoCamara, IconoInfo, IconoSinConexion } from '@estook/iconos';
import { ErrorEnCristiano, Hoja, aCentimos, clases } from '@estook/ui';
import { reducirParaLeer } from '../almacen/reducirFoto.ts';
import { usarComando } from '../ganchos/usarComando.ts';
import { usarRefrescarLasCuentas } from '../ganchos/usarLasCuentas.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { comoSeLlamaElDia, elDiaCorto, elDiaEntero } from './comoSeDice.ts';
import type { CierreLeido, LasCuentas } from './contrato.ts';
import { FotoDelCierre } from './FotoDelCierre.tsx';
import '../centro/centro.css';
import './cuentas.css';

/** Con qué se abre: el día, y la foto si se viene de hacerla. */
export interface QueTotal {
  readonly fecha: string;
  readonly foto?: File;
}

interface UnTotal {
  readonly fecha: string;
  readonly total_centimos: number;
  readonly no_se_abrio?: boolean;
  readonly efectivo_centimos?: number | null;
  readonly tarjeta_centimos?: number | null;
  readonly otros_centimos?: number | null;
  readonly tickets?: number | null;
  readonly origen?: 'a_mano' | 'foto';
}

/** Guardar uno o varios totales, y que se note en todo lo que los lee. */
function usarGuardarTotales(alGuardar: () => void) {
  const comando = usarComando('poner_los_totales');
  const refrescar = usarRefrescarLasCuentas();
  return {
    ...comando,
    guardar: async (dias: readonly UnTotal[]) => {
      const hecho = await comando.ejecutar({ dias });
      if (hecho === null) return;
      await refrescar();
      alGuardar();
    },
  };
}

/** Lo que no ha salido, dicho como la maqueta 8: sin conexión, lo escrito sigue ahí. */
function NoSeHaGuardado({ error }: { readonly error: ErrorDeLaApi }) {
  if (error.codigo !== 'sin_conexion') return <ErrorEnCristiano error={error} />;
  return (
    <div className="cc-aviso rojo" role="alert">
      <IconoSinConexion size={20} />
      <div className="cuerpo">
        <strong>Sin conexión: no se ha guardado</strong>
        <span>Lo que has escrito sigue aquí. Pulsa «Reintentar» cuando vuelva.</span>
      </div>
    </div>
  );
}

/**
 * **El total del día** (0232, láminas 7 y 8): escrito, o de la foto del cierre. Fogón lee y la persona lo
 * confirma: nunca se guarda solo.
 */
export function ElTotal({
  abre,
  cuentas,
  alCerrar,
}: {
  readonly abre: QueTotal | null;
  readonly cuentas: LasCuentas;
  readonly alCerrar: () => void;
}) {
  if (abre === null) return null;
  return <LaHoja abre={abre} cuentas={cuentas} alCerrar={alCerrar} />;
}

function LaHoja({
  abre,
  cuentas,
  alCerrar,
}: {
  readonly abre: QueTotal;
  readonly cuentas: LasCuentas;
  readonly alCerrar: () => void;
}) {
  const [foto, setFoto] = useState<File | null>(abre.foto ?? null);
  const dia = comoSeLlamaElDia(abre.fecha, cuentas.hoy);
  const cual =
    dia === 'Hoy' || dia === 'Ayer' ? `de ${dia.toLowerCase()}` : `del ${dia.toLowerCase()}`;
  return (
    <Hoja
      abierta
      estrecha
      titulo={foto === null ? 'El total de un día' : `El cierre ${cual}`}
      alCerrar={alCerrar}
    >
      <div className="cc pt-e4">
        {foto === null ? (
          <AMano fecha={abre.fecha} cuentas={cuentas} alGuardar={alCerrar} />
        ) : (
          <ConFoto
            foto={foto}
            fecha={abre.fecha}
            cuentas={cuentas}
            alGuardar={alCerrar}
            alHacerOtra={setFoto}
            alEscribirlo={() => {
              setFoto(null);
            }}
          />
        )}
      </div>
    </Hoja>
  );
}

// ── A mano ────────────────────────────────────────────────────────────────────────

const enElCampo = (cuanto: number | null) => (cuanto === null ? '' : enEuros(centimos(cuanto)));

function AMano({
  fecha,
  cuentas,
  alGuardar,
}: {
  readonly fecha: string;
  readonly cuentas: LasCuentas;
  readonly alGuardar: () => void;
}) {
  const conocidos = [...cuentas.ultimos, ...cuentas.dias];
  const loDe = (dia: string) => conocidos.find((d) => d.fecha === dia);
  const loPuestoDe = (dia: string) => {
    const suyo = loDe(dia);
    return suyo?.como === 'con_total' && suyo.origen === 'total' ? suyo.totalConIva : null;
  };

  const [elegido, setElegido] = useState(fecha);
  const [escrito, setEscrito] = useState(() => enElCampo(loPuestoDe(fecha)));
  const { guardar, ejecutando, error } = usarGuardarTotales(alGuardar);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    campo.current?.focus();
  }, []);

  // Hoy, ayer y anteayer; y el que se ha abierto, si es de antes.
  const pastillas = [...new Set([...cuentas.ultimos.map((d) => d.fecha), fecha])];
  const suyo = loDe(elegido);
  const esDelTpv = suyo?.origen === 'tpv';
  const total = aCentimos(escrito);
  const vale = total !== null && total > 0;

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        if (vale && !esDelTpv) {
          void guardar([{ fecha: elegido, total_centimos: total, origen: 'a_mano' }]);
        }
      }}
    >
      <div className="cc-filtros" role="radiogroup" aria-label="De qué día">
        {pastillas.map((dia) => (
          <button
            key={dia}
            type="button"
            role="radio"
            aria-checked={dia === elegido}
            className="cc-filtro"
            onClick={() => {
              setElegido(dia);
              setEscrito(enElCampo(loPuestoDe(dia)));
              campo.current?.focus();
            }}
          >
            {comoSeLlamaElDia(dia, cuentas.hoy)}
          </button>
        ))}
      </div>

      {error !== null && <NoSeHaGuardado error={error} />}

      {esDelTpv ? (
        <div className="cc-aviso azul">
          <IconoInfo size={20} />
          <div className="cuerpo">
            <strong>Ese día ya tiene su total</strong>
            <span>Son las ventas de Estook TPV, y no se suman dos veces.</span>
          </div>
        </div>
      ) : (
        <>
          <div className="cc-tarjeta ct-total">
            <label htmlFor="el-total-del-dia">
              {comoSeLlamaElDia(elegido, cuentas.hoy) === elDiaCorto(elegido)
                ? 'Total de caja, con IVA'
                : `${elDiaCorto(elegido)} · total de caja, con IVA`}
            </label>
            <span className="escribir">
              <input
                ref={campo}
                id="el-total-del-dia"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                placeholder="0,00"
                value={escrito}
                aria-invalid={escrito.trim() !== '' && !vale}
                aria-describedby="el-total-sin-iva"
                onChange={(e) => {
                  setEscrito(e.target.value);
                }}
                onBlur={() => {
                  if (vale) setEscrito(enElCampo(total));
                }}
              />
              <span aria-hidden>€</span>
            </span>
            <p id="el-total-sin-iva">
              {escrito.trim() !== '' && !vale
                ? 'Escríbelo así: 2.541,00'
                : cuentas.iva === null
                  ? 'Lo que marcó la caja en todo el día.'
                  : vale
                    ? `Sin IVA, ${enEuros(sinIva(total, cuentas.iva))} €. Casi todo lo tuyo va al ${enTanto(cuentas.iva)}\u00a0%.`
                    : 'Lo que marcó la caja en todo el día, con el IVA dentro.'}
            </p>
          </div>

          <p className="ct-cerrasteis">
            ¿Cerrasteis?{' '}
            <button
              type="button"
              disabled={ejecutando}
              onClick={() => {
                void guardar([{ fecha: elegido, total_centimos: 0, no_se_abrio: true }]);
              }}
            >
              Marcar que no se abrió
            </button>
          </p>

          <button type="submit" className="cc-boton principal ancho" disabled={!vale || ejecutando}>
            {ejecutando ? 'Guardando' : error?.codigo === 'sin_conexion' ? 'Reintentar' : 'Guardar'}
          </button>
        </>
      )}
    </form>
  );
}

const TANTO = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
const enTanto = (fraccion: number) => TANTO.format(fraccion * 100);

// ── Con la foto del cierre ────────────────────────────────────────────────────────

type Lectura =
  | { readonly como: 'leyendo' }
  | { readonly como: 'leido'; readonly cierre: CierreLeido }
  | { readonly como: 'no_se_abre'; readonly porque: string }
  | { readonly como: 'fallo'; readonly error: ErrorDeLaApi };

function ConFoto({
  foto,
  fecha,
  cuentas,
  alGuardar,
  alHacerOtra,
  alEscribirlo,
}: {
  readonly foto: File;
  readonly fecha: string;
  readonly cuentas: LasCuentas;
  readonly alGuardar: () => void;
  readonly alHacerOtra: (foto: File) => void;
  readonly alEscribirlo: () => void;
}) {
  const { cliente } = usarSesion();
  const refrescar = usarRefrescarLasCuentas();
  const [lectura, setLectura] = useState<Lectura>({ como: 'leyendo' });
  // La que se ha mandado ya: en desarrollo los efectos corren dos veces, y cada foto cuenta de las del mes.
  const mandada = useRef<File | null>(null);

  useEffect(() => {
    if (mandada.current === foto) return;
    mandada.current = foto;
    setLectura({ como: 'leyendo' });
    const leer = async (): Promise<Lectura> => {
      let lista;
      try {
        lista = await reducirParaLeer(foto, LADO_DE_LA_FOTO_PARA_FOGON);
      } catch (fallo) {
        return {
          como: 'no_se_abre',
          porque: fallo instanceof Error ? fallo.message : 'No se ha podido abrir esa foto.',
        };
      }
      const respuesta = await cliente.ejecutar<CierreLeido>('leer_el_cierre_con_fogon', {
        foto: lista,
      });
      return respuesta.ok
        ? { como: 'leido', cierre: respuesta.datos }
        : { como: 'fallo', error: respuesta.error };
    };
    void leer().then((resultado) => {
      // Si mientras tanto se ha hecho otra, esta ya no importa.
      if (mandada.current !== foto) return;
      setLectura(resultado);
      void refrescar();
    });
  }, [foto, cliente, refrescar]);

  if (lectura.como === 'leyendo') return <Leyendo />;
  if (lectura.como === 'leido') {
    return (
      <LoLeido
        key={foto.lastModified}
        cierre={lectura.cierre}
        fecha={fecha}
        cuentas={cuentas}
        alGuardar={alGuardar}
        alHacerOtra={alHacerOtra}
      />
    );
  }

  const motivo = lectura.como === 'fallo' ? lectura.error.detalle?.['motivo'] : undefined;
  const sinMas = motivo === 'sin_fotos' || motivo === 'tope_de_euros_mes';
  const sinRed = lectura.como === 'fallo' && lectura.error.codigo === 'sin_conexion';
  return (
    <>
      {sinMas && lectura.como === 'fallo' ? (
        <SinMasFotos texto={elPorque(lectura.error)} />
      ) : (
        <div className={clases('cc-aviso', sinRed ? 'rojo' : 'ambar')} role="alert">
          {sinRed ? <IconoSinConexion size={20} /> : <IconoCamara size={20} />}
          <div className="cuerpo">
            <strong>
              {sinRed
                ? 'Sin conexión: la foto no se ha leído'
                : lectura.como === 'no_se_abre'
                  ? 'Esa foto no se abre'
                  : 'No se lee el total'}
            </strong>
            <span>
              {sinRed
                ? 'Prueba cuando vuelva, o escribe el total. Esta no te cuenta.'
                : lectura.como === 'no_se_abre'
                  ? lectura.porque
                  : 'Haz la foto de frente y con luz. Esta no te cuenta.'}
            </span>
          </div>
        </div>
      )}
      {!sinMas && (
        <FotoDelCierre className="cc-boton principal ancho" alElegir={alHacerOtra}>
          <IconoCamara size={18} />
          Hacer otra foto
        </FotoDelCierre>
      )}
      <button
        type="button"
        className={clases('cc-boton ancho', sinMas && 'principal')}
        onClick={alEscribirlo}
      >
        Escribirlo a mano
      </button>
    </>
  );
}

const elPorque = (error: ErrorDeLaApi): string => {
  const porque = error.detalle?.['porque'];
  return typeof porque === 'string' ? porque : error.quePasa;
};

/** «Ya has hecho las 120 fotos de este mes» y, debajo, cuándo vuelven y qué hacer mientras. */
function SinMasFotos({ texto }: { readonly texto: string }) {
  const corte = texto.indexOf('. ');
  return (
    <div className="cc-aviso azul" role="alert">
      <IconoInfo size={20} />
      <div className="cuerpo">
        <strong>{corte === -1 ? texto : texto.slice(0, corte)}</strong>
        {corte !== -1 && <span>{texto.slice(corte + 2)}</span>}
      </div>
    </div>
  );
}

function Leyendo() {
  return (
    <>
      <p role="status" className="sr-only">
        Fogón está leyendo el cierre
      </p>
      <div className="cc-tarjeta" aria-hidden>
        <header>
          <h2>Fogón está leyendo el cierre</h2>
        </header>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="ct-leido">
            <span className="cc-hueco" style={{ width: 110, height: 13 }} />
            <span className="cc-hueco" style={{ width: 84, height: 16 }} />
          </div>
        ))}
      </div>
    </>
  );
}

type Dato = 'total' | 'efectivo' | 'tarjeta' | 'otros' | 'tickets';

function LoLeido({
  cierre,
  fecha,
  cuentas,
  alGuardar,
  alHacerOtra,
}: {
  readonly cierre: CierreLeido;
  readonly fecha: string;
  readonly cuentas: LasCuentas;
  readonly alGuardar: () => void;
  readonly alHacerOtra: (foto: File) => void;
}) {
  const { guardar, ejecutando, error } = usarGuardarTotales(alGuardar);
  // Un cierre sacado pasada la medianoche lleva la fecha del día siguiente: sigue siendo el del día pedido.
  const suFecha = elDiaDelPapel(cierre.fecha, fecha, cuentas.hoy);
  const [dia, setDia] = useState(suFecha ?? fecha);
  const [escrito, setEscrito] = useState<Readonly<Record<Dato, string>>>({
    total: enElCampo(cierre.totalCentimos),
    efectivo: enElCampo(cierre.efectivoCentimos),
    tarjeta: enElCampo(cierre.tarjetaCentimos),
    otros: enElCampo(cierre.otrosCentimos),
    tickets: cierre.tickets === null ? '' : String(cierre.tickets),
  });
  const importe = (cual: Exclude<Dato, 'tickets'>) => aCentimos(escrito[cual]);
  const total = importe('total');
  const tickets = /^\d{1,6}$/.test(escrito.tickets.trim()) ? Number(escrito.tickets) : null;
  const partes = [importe('efectivo'), importe('tarjeta'), importe('otros')];
  const suman = partes.reduce<number>((s, p) => s + (p ?? 0), 0);
  const noSuman = total !== null && partes.some((p) => p !== null) && suman !== total;
  const vale = total !== null && total > 0;
  const esDelTpv = [...cuentas.ultimos, ...cuentas.dias].some(
    (d) => d.fecha === dia && d.origen === 'tpv',
  );

  const fila = (cual: Dato, nombre: string, porMirar = false) => (
    <div className={clases('ct-leido', porMirar && 'por-mirar')}>
      <label htmlFor={`cierre-${cual}`}>{nombre}</label>
      <span className="valor">
        <input
          id={`cierre-${cual}`}
          inputMode={cual === 'tickets' ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={escrito[cual]}
          onChange={(e) => {
            const { value } = e.target;
            setEscrito((antes) => ({ ...antes, [cual]: value }));
          }}
        />
        {cual !== 'tickets' && <span aria-hidden>€</span>}
      </span>
    </div>
  );

  return (
    <form
      className="contents"
      onSubmit={(e) => {
        e.preventDefault();
        if (!vale || esDelTpv) return;
        void guardar([
          {
            fecha: dia,
            total_centimos: total,
            efectivo_centimos: importe('efectivo'),
            tarjeta_centimos: importe('tarjeta'),
            otros_centimos: importe('otros'),
            tickets,
            origen: 'foto',
          },
        ]);
      }}
    >
      <section className="cc-tarjeta" aria-label="Lo que ha leído Fogón">
        <header>
          <h2>{elDiaEntero(dia)}</h2>
        </header>
        <div>
          {fila('total', 'Total, con IVA', !vale)}
          {cuentas.iva !== null && (
            <div className="ct-leido">
              <span>Sin IVA</span>
              <span className="valor suelto">
                {total === null ? '—' : enEuros(sinIva(total, cuentas.iva))}
                <span aria-hidden>€</span>
              </span>
            </div>
          )}
          {fila('efectivo', 'En efectivo', noSuman)}
          {fila('tarjeta', 'Con tarjeta', noSuman)}
          {(cierre.otrosCentimos ?? 0) > 0 && fila('otros', 'De otra forma', noSuman)}
          {fila('tickets', 'Tickets', tickets === null)}
        </div>
      </section>

      {suFecha !== null && suFecha !== fecha && (
        <Ojo titulo={`El papel es del ${elDiaEntero(suFecha).toLowerCase()}`}>
          {dia === suFecha
            ? 'Se guarda en ese día.'
            : `Se guarda el ${elDiaEntero(dia).toLowerCase()}.`}{' '}
          <button
            type="button"
            className="font-bold underline underline-offset-2"
            onClick={() => {
              setDia(dia === suFecha ? fecha : suFecha);
            }}
          >
            Guardarlo el {elDiaCorto(dia === suFecha ? fecha : suFecha).toLowerCase()}
          </button>
        </Ojo>
      )}
      {esDelTpv && (
        <Ojo titulo="Ese día ya tiene su total">
          Son las ventas de Estook TPV, y no se suman dos veces.
        </Ojo>
      )}
      {noSuman ? (
        <Ojo>
          Las formas de pago suman {enEuros(centimos(suman))} €, y el total es otro. Compruébalas o
          déjalas en blanco: solo hace falta el total.
        </Ojo>
      ) : (
        tickets === null && (
          <Ojo>
            Los tickets no se leen bien. Compruébalos o déjalos en blanco: solo hace falta el total.
          </Ojo>
        )
      )}
      {error !== null && <NoSeHaGuardado error={error} />}

      <button
        type="submit"
        className="cc-boton principal ancho"
        disabled={!vale || ejecutando || esDelTpv}
      >
        {ejecutando
          ? 'Guardando'
          : error?.codigo === 'sin_conexion'
            ? 'Reintentar'
            : 'Está bien, guardar'}
      </button>
      <FotoDelCierre className="cc-boton suelto ancho" alElegir={alHacerOtra}>
        Hacer otra foto
      </FotoDelCierre>
    </form>
  );
}

function Ojo({ titulo, children }: { readonly titulo?: string; readonly children: ReactNode }) {
  return (
    <div className="cc-aviso ambar">
      <IconoAtencion size={20} />
      <div className="cuerpo">
        {titulo !== undefined && <strong>{titulo}</strong>}
        <span>{children}</span>
      </div>
    </div>
  );
}

/** El día que dice el papel, si se puede guardar en él. Nulo si no lo dice o es del que ya se pedía. */
export function elDiaDelPapel(papel: string | null, pedido: string, hoy: string): string | null {
  if (papel === null || papel > hoy) return null;
  return papel === masDias(fechaOperativa(pedido), 1) ? null : papel;
}

// ── Los días que faltan ───────────────────────────────────────────────────────────

/** Cuántos se piden a la vez: con diez días sin poner nada, una lista entera echa para atrás. */
const DIAS_DE_UNA_VEZ = 7;

/** «Faltan 3 días» (lámina 7): todos en una tarjeta, y se guardan los que se escriban. */
export function LosQueFaltan({
  cuentas,
  alMarcar,
}: {
  readonly cuentas: LasCuentas;
  /** Ir a Cuentas, donde cada día se puede marcar como cerrado. */
  readonly alMarcar?: () => void;
}) {
  const faltan = cuentas.faltan.slice(-DIAS_DE_UNA_VEZ);
  const [escritos, setEscritos] = useState<Readonly<Record<string, string>>>({});
  const { guardar, ejecutando, error } = usarGuardarTotales(() => {
    setEscritos({});
  });
  const leidos = faltan.map((fecha) => ({ fecha, total: aCentimos(escritos[fecha] ?? '') }));
  const listos = leidos.filter(
    (d): d is { fecha: string; total: NonNullable<typeof d.total> } =>
      d.total !== null && d.total > 0,
  );
  const malos = leidos.some(
    (d) => (escritos[d.fecha] ?? '').trim() !== '' && (d.total === null || d.total <= 0),
  );

  return (
    <form
      aria-label={`Faltan ${String(cuentas.faltan.length)} días`}
      className="cc-tarjeta ct-pregunta en-columna"
      onSubmit={(e) => {
        e.preventDefault();
        if (listos.length === 0 || malos) return;
        void guardar(
          listos.map((d) => ({ fecha: d.fecha, total_centimos: d.total, origen: 'a_mano' })),
        );
      }}
    >
      <div>
        <h2>Faltan {cuentas.faltan.length} días</h2>
        <p>
          Hasta que estén, los porcentajes de esta semana cuentan solo los días con total.
          {alMarcar !== undefined && (
            <>
              {' '}
              <button
                type="button"
                className="text-left font-semibold underline"
                onClick={alMarcar}
              >
                Si algún día no se abrió, márcalo en Cuentas.
              </button>
            </>
          )}
        </p>
      </div>
      {error !== null && <NoSeHaGuardado error={error} />}
      {faltan.map((fecha) => (
        <div key={fecha} className="ct-falta">
          <label htmlFor={`falta-${fecha}`}>{elDiaCorto(fecha)}</label>
          <span className="ct-casilla">
            <input
              id={`falta-${fecha}`}
              inputMode="decimal"
              autoComplete="off"
              value={escritos[fecha] ?? ''}
              onChange={(e) => {
                const { value } = e.target;
                setEscritos((antes) => ({ ...antes, [fecha]: value }));
              }}
            />
            <span aria-hidden>€</span>
          </span>
        </div>
      ))}
      {malos && <p className="mal">Escribe solo el importe, así: 2.541,00</p>}
      <button
        type="submit"
        className="cc-boton principal ancho"
        disabled={listos.length === 0 || malos || ejecutando}
      >
        {ejecutando ? 'Guardando' : error?.codigo === 'sin_conexion' ? 'Reintentar' : 'Guardar'}
      </button>
    </form>
  );
}
