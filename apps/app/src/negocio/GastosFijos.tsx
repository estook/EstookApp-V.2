import { useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoAnadir, IconoBorrar } from '@estook/iconos';
import { Aviso, Boton, Botones, Cargando, ErrorEnCristiano, Hoja } from '@estook/ui';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { euros } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';

/**
 * **Los gastos fijos** (0242): el alquiler, la luz, los seguros. Se ponen una vez, al mes y sin IVA, y Negocio los
 * reparte por días. Opcionales: sin ellos la pantalla funciona igual y dice que no los cuenta.
 */
interface LosGastosFijos {
  readonly gastos: readonly {
    readonly gastoId: string;
    readonly nombre: string;
    readonly centimos: number;
  }[];
  readonly puedePonerlos: boolean;
}

interface UnaFila {
  readonly clave: string;
  readonly gastoId: string | null;
  readonly nombre: string;
  readonly importe: string;
}

/** Los más corrientes, para no empezar con la hoja en blanco. */
const LOS_DE_SIEMPRE = [
  'Alquiler',
  'Luz',
  'Agua',
  'Gas',
  'Seguros',
  'Gestoría',
  'Internet y teléfono',
];

const seEscribe = (centimos: number) =>
  (centimos / 100).toLocaleString('es-ES', {
    useGrouping: 'always',
    minimumFractionDigits: centimos % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
/** «3.100», «420,50»: los puntos son de millares y la coma, de céntimos. Nulo si no es un importe. */
function losCentimosDe(texto: string): number | null {
  const limpio = texto.replace(/[\s€.]/g, '').replace(',', '.');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(limpio)) return null;
  const [entera = '0', decimal = ''] = limpio.split('.');
  const centimos = Number(entera) * 100 + Number(decimal.padEnd(2, '0'));
  return centimos >= 100 ? centimos : null;
}

let siguiente = 0;
const unaFila = (nombre = ''): UnaFila => {
  siguiente += 1;
  return { clave: `nueva-${String(siguiente)}`, gastoId: null, nombre, importe: '' };
};

export function GastosFijos({ alCerrar: alSalir }: { readonly alCerrar: () => void }) {
  const cache = useQueryClient();
  // Al abrirla se lee siempre de nuevo, para no enseñar lo de antes de guardar.
  const alCerrar = () => {
    cache.removeQueries({ queryKey: ['los_gastos_fijos'] });
    alSalir();
  };
  const lectura = usarLectura<LosGastosFijos>('los_gastos_fijos');
  if (lectura.data === undefined) {
    return (
      <Hoja abierta ajustada estrecha titulo="Gastos fijos" alCerrar={alCerrar}>
        {lectura.isError ? (
          <Aviso tono="mal" titulo="No se han podido leer los gastos fijos">
            Vuelve a intentarlo en un momento.
          </Aviso>
        ) : (
          <Cargando que="los gastos fijos" />
        )}
      </Hoja>
    );
  }
  return <LaVentana lo={lectura.data} alCerrar={alCerrar} />;
}

function LaVentana({
  lo,
  alCerrar,
}: {
  readonly lo: LosGastosFijos;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const base = useId();
  const [filas, setFilas] = useState<readonly UnaFila[]>(() =>
    lo.gastos.length === 0
      ? [unaFila('Alquiler'), unaFila('Luz'), unaFila('Seguros')]
      : lo.gastos.map((g) => ({
          clave: g.gastoId,
          gastoId: g.gastoId,
          nombre: g.nombre,
          importe: seEscribe(g.centimos),
        })),
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<ErrorDeLaApi | null>(null);

  // Una fila nueva sin importe no es un gasto: se deja en blanco y no estorba.
  const escritas = filas.filter((f) => f.gastoId !== null || f.importe.trim() !== '');
  const mal = (f: UnaFila) =>
    f.importe.trim() !== '' && (losCentimosDe(f.importe) === null || f.nombre.trim() === '');
  const vacia = (f: UnaFila) => f.gastoId !== null && f.importe.trim() === '';
  const nombres = escritas.map((f) => f.nombre.trim().toLocaleLowerCase('es-ES'));
  const repetido = nombres.find((n, i) => n !== '' && nombres.indexOf(n) !== i);
  const sePuede =
    !filas.some(mal) &&
    !filas.some(vacia) &&
    repetido === undefined &&
    (escritas.length > 0 || lo.gastos.length > 0);
  const total = escritas.reduce((s, f) => s + (losCentimosDe(f.importe) ?? 0), 0);
  const sinUsar = LOS_DE_SIEMPRE.filter(
    (n) => !filas.some((f) => f.nombre.trim().toLocaleLowerCase('es-ES') === n.toLowerCase()),
  );
  const cambiar = (clave: string, que: Partial<UnaFila>) => {
    setFilas(filas.map((f) => (f.clave === clave ? { ...f, ...que } : f)));
  };

  async function guardar() {
    setGuardando(true);
    setError(null);
    const r = await cliente.ejecutar('poner_los_gastos_fijos', {
      gastos: escritas.map((f) => ({
        gasto_id: f.gastoId,
        nombre: f.nombre.trim(),
        centimos: losCentimosDe(f.importe),
      })),
    });
    setGuardando(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    for (const cual of ['el_resumen', 'lo_que_queda', 'de_que_se_compone']) {
      void cache.invalidateQueries({ queryKey: [cual] });
    }
    alCerrar();
  }

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      titulo="Gastos fijos"
      alCerrar={alCerrar}
      pie={
        lo.puedePonerlos ? (
          <Botones>
            <Boton tono="secundario" onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton
              tono="principal"
              cargando={guardando}
              disabled={!sePuede}
              onClick={() => {
                void guardar();
              }}
            >
              Guardar
            </Boton>
          </Botones>
        ) : undefined
      }
    >
      <div className="syn">
        <div className="cuerpo-v">
          <p className="sub">
            Lo que pagas cada mes, vendas o no. Al mes y sin IVA. Lo que cambies cuenta desde este
            mes: los anteriores se quedan como estaban.
          </p>
          {error !== null && <ErrorEnCristiano error={error} />}
          <ul className="fijos" aria-label="Los gastos fijos">
            {filas.map((f, i) => (
              <li key={f.clave}>
                <label className="sr-only" htmlFor={`${base}-n-${String(i)}`}>
                  Qué gasto es
                </label>
                <input
                  id={`${base}-n-${String(i)}`}
                  className="nombre"
                  value={f.nombre}
                  maxLength={60}
                  placeholder="Qué gasto es"
                  autoComplete="off"
                  disabled={!lo.puedePonerlos}
                  onChange={(e) => {
                    cambiar(f.clave, { nombre: e.target.value });
                  }}
                />
                <label className="sr-only" htmlFor={`${base}-i-${String(i)}`}>
                  Cuánto al mes, sin IVA, de {f.nombre === '' ? 'este gasto' : f.nombre}
                </label>
                <span className="importe" data-mal={mal(f) || vacia(f) ? '' : undefined}>
                  <input
                    id={`${base}-i-${String(i)}`}
                    inputMode="decimal"
                    value={f.importe}
                    placeholder="0"
                    autoComplete="off"
                    disabled={!lo.puedePonerlos}
                    onChange={(e) => {
                      cambiar(f.clave, { importe: e.target.value.replace(/[^\d.,]/g, '') });
                    }}
                  />
                  <span>€</span>
                </span>
                {lo.puedePonerlos && (
                  <button
                    type="button"
                    className="quitar"
                    aria-label={`Quitar ${f.nombre === '' ? 'este gasto' : f.nombre}`}
                    onClick={() => {
                      setFilas(filas.filter((x) => x.clave !== f.clave));
                    }}
                  >
                    <IconoBorrar size={18} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {repetido !== undefined && (
            <p className="sub" role="alert">
              Hay dos con el mismo nombre. Cámbiale el nombre a uno o júntalos.
            </p>
          )}
          {lo.puedePonerlos && filas.length < 30 && (
            <div className="de-siempre">
              {sinUsar.slice(0, 4).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="boton-chico"
                  onClick={() => {
                    setFilas([...filas, unaFila(n)]);
                  }}
                >
                  <IconoAnadir size={15} />
                  {n}
                </button>
              ))}
              <button
                type="button"
                className="boton-chico"
                onClick={() => {
                  setFilas([...filas, unaFila()]);
                }}
              >
                <IconoAnadir size={15} />
                Otro
              </button>
            </div>
          )}
          <p className="total-fijos">
            <span>Al mes</span>
            <b>{euros(total)}</b>
          </p>
        </div>
      </div>
    </Hoja>
  );
}
