import { useMemo, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { enDinero, type PeriodoDeNegocio } from '@estook/dominio';
import { IconoBuscar } from '@estook/iconos';
import { Aviso, Cargando } from '@estook/ui';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { euros } from '../panel/elPanel/piezas.tsx';
import { enCiento, enNumero } from './delDinero.ts';
import { elPeriodoEnCorto } from './elPeriodo.ts';
import { Carril, Cuenta, LosMandos, Pagina, UnaCifra } from './piezas.tsx';

/**
 * **Negocio › Dinero › Cobros** (0145 y 0242): lo que ha entrado, con IVA, de cada forma de pago, y cada cobro
 * de Estook TPV con su hora, su mesa, cómo se pagó, lo que dio el cliente y el cambio, quién lo cobró y su
 * ticket. Desde Cierres de caja, «Sus tickets» abre los de una caja (`?caja=`).
 */
type Forma = 'efectivo' | 'tarjeta' | 'bizum' | 'cheque';

interface UnCobro {
  readonly cobroId: string;
  readonly en: string;
  readonly titulo: string;
  readonly importe: number;
  readonly parte: number | null;
  readonly de: number | null;
  readonly pagos: readonly {
    readonly forma: Forma;
    readonly importe: number;
    readonly entregado: number | null;
    readonly cambio: number | null;
  }[];
  readonly cobradoPor: string;
  readonly camarero: string | null;
  readonly cajon: string;
  readonly turnoId: string;
  readonly ticket: { readonly documentoId: string; readonly numero: string };
  readonly devuelto: number;
  /** Su ticket se anuló (0214): sale en la lista y no suma arriba. */
  readonly anulado?: boolean;
}

interface LosCobrosDeLaApi {
  readonly desde: string;
  readonly hasta: string;
  readonly totales: Readonly<Record<Forma | 'cobros' | 'total' | 'devuelto', number>>;
  readonly cobros: readonly UnCobro[];
  readonly delPeriodo?: {
    readonly periodo: PeriodoDeNegocio;
    readonly desde: string;
    readonly hasta: string;
    readonly hoy: string;
    readonly enCurso: boolean;
    readonly anteriorDel: string;
    readonly siguienteDel: string | null;
    readonly plataformas: number;
    readonly deLosCierres: {
      readonly dias: number;
      readonly total: number;
      readonly tarjeta: number;
      readonly efectivo: number;
      readonly otros: number;
    } | null;
  };
}

const NOMBRE: Readonly<Record<Forma, string>> = {
  tarjeta: 'Tarjeta',
  efectivo: 'Efectivo',
  bizum: 'Bizum',
  cheque: 'Cheques',
};
const LAS_FORMAS = ['tarjeta', 'efectivo', 'bizum', 'cheque'] as const;

/** Los que se pintan de cada vez: un mes entero son miles. */
const POR_VEZ = 60;

const laHora = (instante: string) =>
  new Date(instante).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const elDia = (instante: string) =>
  new Date(instante).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es-ES');

/** Con Estook TPV el Bizum tiene su cifra aunque esté a cero; un cierre a mano no lo distingue. */
const conEstookTpv = (
  cobros: readonly UnCobro[],
  delPeriodo: LosCobrosDeLaApi['delPeriodo'],
): boolean => cobros.length > 0 || (delPeriodo?.deLosCierres ?? null) === null;

/** Lo que se escribe, en la mesa, el importe, el ticket o quién cobró. «86» y «86,40» encuentran 86,40 €. */
function loEncuentra(c: UnCobro, escrito: string): boolean {
  const busca = sinTildes(escrito.trim()).replace('€', '').trim();
  return (
    busca === '' ||
    sinTildes(c.titulo).includes(busca) ||
    sinTildes(c.ticket.numero).includes(busca) ||
    sinTildes(c.cobradoPor).includes(busca) ||
    enDinero(c.importe)
      .replace(/[.\s€]/g, '')
      .startsWith(busca.replace('.', ','))
  );
}

export function LosCobros() {
  const [parametros, ponerParametros] = useSearchParams();
  const caja = parametros.get('caja');
  const elPeriodo = usarElPeriodoDeNegocio('mes');
  const lectura = usarLectura<LosCobrosDeLaApi>(
    'los_cobros',
    caja === null ? elPeriodo.parametros : { turno_id: caja },
    true,
    true,
    60_000,
  );
  const [forma, setForma] = useState<Forma | 'todos'>('todos');
  const [escrito, setEscrito] = useState('');
  const [cuantos, setCuantos] = useState(POR_VEZ);
  const cobros = lectura.data?.cobros;
  const vistos = useMemo(
    () =>
      (cobros ?? []).filter(
        (c) =>
          (forma === 'todos' || c.pagos.some((p) => p.forma === forma)) && loEncuentra(c, escrito),
      ),
    [cobros, forma, escrito],
  );

  if (lectura.data === undefined || cobros === undefined) {
    return lectura.isPending ? (
      <Cargando que="los cobros" forma="cifra" alto lineas={5} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido leer los cobros">
        Vuelve a intentarlo dentro de un momento.
      </Aviso>
    );
  }
  const { totales, delPeriodo } = lectura.data;
  // De los cobros y no de los totales: con todo lo de tarjeta devuelto, su total es cero y sus cobros siguen.
  const formasQueHay = LAS_FORMAS.filter((f) =>
    cobros.some((c) => c.pagos.some((p) => p.forma === f)),
  );
  const laForma = forma !== 'todos' && !formasQueHay.includes(forma) ? 'todos' : forma;
  const deLosCierres = delPeriodo?.deLosCierres ?? null;
  const plataformas = delPeriodo?.plataformas ?? 0;
  const total = totales.total + plataformas + (deLosCierres?.total ?? 0);
  const deTodo = (cuanto: number) => (total > 0 ? enCiento((100 * cuanto) / total) : '–');
  // Un cierre a mano puede no decir cómo se pagó todo: lo que falta se dice, no se reparte.
  const sinDecir =
    deLosCierres === null
      ? 0
      : deLosCierres.total - deLosCierres.tarjeta - deLosCierres.efectivo - deLosCierres.otros;
  const cifras = [
    { que: 'Tarjeta', cuanto: totales.tarjeta + (deLosCierres?.tarjeta ?? 0), siempre: true },
    { que: 'Efectivo', cuanto: totales.efectivo + (deLosCierres?.efectivo ?? 0), siempre: true },
    { que: 'Uber Eats y Glovo', cuanto: plataformas, siempre: false },
    { que: 'Bizum', cuanto: totales.bizum, siempre: conEstookTpv(cobros, delPeriodo) },
    { que: 'Cheques', cuanto: totales.cheque, siempre: false },
    { que: 'Otras formas', cuanto: deLosCierres?.otros ?? 0, siempre: false },
    { que: 'Sin decir cómo', cuanto: Math.max(0, sinDecir), siempre: false },
  ].filter((c) => c.siempre || c.cuanto > 0);
  const variosDias = delPeriodo !== undefined && delPeriodo.periodo !== 'dia';

  return (
    <Pagina
      mandos={
        caja === null && delPeriodo !== undefined ? (
          <LosMandos
            periodo={delPeriodo.periodo}
            titulo={elPeriodoEnCorto(delPeriodo)}
            anteriorDel={delPeriodo.anteriorDel}
            siguienteDel={delPeriodo.siguienteDel}
            alElegir={elPeriodo.elegir}
            alIr={elPeriodo.irA}
          />
        ) : (
          <div className="mandos">
            <b>Los de {cobros[0]?.cajon ?? 'esa caja'}</b>
            <button
              type="button"
              className="boton-chico"
              onClick={() => {
                ponerParametros({});
              }}
            >
              Ver todos
            </button>
          </div>
        )
      }
    >
      <p className="frente">Con IVA: es el dinero que ha entrado.</p>
      <section
        className="caja cifras entra"
        style={{ '--cuantas': Math.min(5, Math.max(3, cifras.length)) } as CSSProperties}
        aria-label="Cobrado de cada forma"
      >
        {cifras.map((c) => (
          <UnaCifra
            key={c.que}
            que={c.que}
            debajo={<span className="sub">{deTodo(c.cuanto)}</span>}
          >
            <Cuenta valor={c.cuanto} como={(n) => euros(n)} />
          </UnaCifra>
        ))}
      </section>
      <section className="caja entra" aria-label="Los cobros">
        <header style={{ paddingBottom: 12 }}>
          <div>
            <h3>Los cobros</h3>
            <p>
              {enNumero(totales.cobros)} {totales.cobros === 1 ? 'cobro' : 'cobros'} en Estook TPV,{' '}
              {enDinero(totales.total)}
              {totales.devuelto > 0 && `. Devuelto, ${enDinero(totales.devuelto)}`}
            </p>
          </div>
          {cobros.length > 0 && (
            <label className="buscador">
              <IconoBuscar size={17} aria-hidden />
              <span className="sr-only">Buscar un cobro</span>
              <input
                type="search"
                value={escrito}
                placeholder="Mesa, importe o ticket"
                onChange={(e) => {
                  setEscrito(e.target.value);
                  setCuantos(POR_VEZ);
                }}
              />
            </label>
          )}
        </header>
        {formasQueHay.length > 1 && (
          <div className="de-que-forma">
            <Carril
              etiqueta="Qué cobros"
              opciones={[
                { valor: 'todos' as const, texto: 'Todos' },
                ...formasQueHay.map((f) => ({ valor: f, texto: NOMBRE[f] })),
              ]}
              valor={laForma}
              alElegir={(cual) => {
                setForma(cual);
                setCuantos(POR_VEZ);
              }}
            />
          </div>
        )}
        {cobros.length === 0 ? (
          <p className="relleno sub">
            {deLosCierres === null
              ? delPeriodo !== undefined && delPeriodo.periodo === 'dia' && delPeriodo.enCurso
                ? 'Hoy no se ha cobrado nada todavía. Cada cobro de Estook TPV llega aquí solo, con su ticket.'
                : 'Ningún cobro en Estook TPV.'
              : 'Estas cifras son de tus cierres de caja. Con Estook TPV sale aquí cada cobro, uno a uno.'}
          </p>
        ) : vistos.length === 0 ? (
          <p className="relleno sub">Ningún cobro con eso.</p>
        ) : (
          <ul className="lista" aria-label="Los cobros">
            {vistos.slice(0, cuantos).map((c) => (
              <UnCobroEnLaLista key={c.cobroId} c={c} conDia={variosDias} />
            ))}
          </ul>
        )}
        {vistos.length > cuantos && (
          <div className="al-pie">
            <button
              type="button"
              className="boton-chico"
              onClick={() => {
                setCuantos(cuantos + POR_VEZ);
              }}
            >
              Ver más cobros
            </button>
          </div>
        )}
      </section>
    </Pagina>
  );
}

function UnCobroEnLaLista({ c, conDia }: { readonly c: UnCobro; readonly conDia: boolean }) {
  const [solo] = c.pagos;
  const quien =
    c.camarero !== null && c.camarero !== c.cobradoPor
      ? `Cobró ${c.cobradoPor} · Mesa de ${c.camarero}`
      : `Cobró ${c.cobradoPor}`;
  return (
    <li>
      <span>
        {c.titulo}
        {c.parte === null ? '' : ` · parte ${String(c.parte)} de ${String(c.de ?? 0)}`}
        <small>
          {conDia ? `${elDia(c.en)}, ` : ''}
          {laHora(c.en)} ·{' '}
          {c.pagos
            .map((p) =>
              [
                c.pagos.length === 1 && solo !== undefined
                  ? NOMBRE[p.forma]
                  : `${NOMBRE[p.forma]} ${enDinero(p.importe)}`,
                p.entregado !== null && p.entregado > p.importe
                  ? `entregó ${enDinero(p.entregado)}, cambio ${enDinero(p.cambio ?? 0)}`
                  : null,
              ]
                .filter((x) => x !== null)
                .join(', '),
            )
            .join(' · ')}
        </small>
        <small>
          {quien} · {c.ticket.numero}
          {c.anulado === true && <b className="cambio mal"> · Anulado</b>}
          {c.devuelto > 0 && <b className="cambio mal"> · Devuelto {enDinero(c.devuelto)}</b>}
        </small>
      </span>
      <b>{enDinero(c.importe)}</b>
    </li>
  );
}
