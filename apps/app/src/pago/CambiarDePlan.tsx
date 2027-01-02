import { useState, type ReactNode } from 'react';
import {
  MESES_DE_PAUSA,
  PLANES,
  centimos,
  conSimbolo,
  cuandoEntraElCambio,
  elPrecioPorLocal,
  planPorCodigo,
  type CodigoDePlan,
  type Intervalo,
} from '@estook/dominio';
import { IconoFlechaDerecha, IconoFlechaIzquierda } from '@estook/iconos';
import { Boton } from '@estook/ui';
import { Pastillas } from '../ajustes/Opciones.tsx';
import { AlPie, Que } from '../ajustes/piezas.tsx';
import { usarCuantoSeCobra } from '../ganchos/usarCuantoSeCobra.ts';
import { LoQueSeCobraHoy } from './CuantoSeCobra.tsx';
import { losQueSeContratan, masIva, type MiSuscripcion } from './contrato.ts';
import { conSuOferta } from './susOfertas.ts';

/** A qué se va a cambiar. `vuelve`: es su plan de antes, al quitar la Pausa. */
export interface ElCambio {
  readonly plan: CodigoDePlan;
  readonly intervalo: Intervalo;
  readonly vuelve?: boolean;
}

/** Los que ya paga, y nunca menos de los que hay: los mismos con los que cambia el servidor. */
const cuantosLocales = (s: MiSuscripcion) => Math.max(1, s.localesActivos, s.locales);

/**
 * Los planes a los que se puede cambiar, con el precio por los locales (desde tres, el de grupo). Los que
 * llegan pronto se ven, pero no se eligen (0160). La Pausa no está aquí: tiene su ajuste.
 */
export function CambiarDePlan({
  s,
  alElegir,
}: {
  readonly s: MiSuscripcion;
  readonly alElegir: (cambio: ElCambio) => void;
}) {
  const [intervalo, setIntervalo] = useState<Intervalo>(s.intervalo ?? 'mes');
  const locales = cuantosLocales(s);
  const seContratan = losQueSeContratan(s);

  return (
    <div className="flex flex-col gap-e4">
      <div className="flex flex-col gap-e2">
        <p className="text-cuerpo font-semibold">Cómo lo pagas</p>
        <Pastillas
          etiqueta="Cómo lo pagas"
          opciones={[
            { valor: 'mes', nombre: 'Cada mes' },
            { valor: 'ano', nombre: 'Cada año · 1 mes gratis' },
          ]}
          valor={intervalo}
          alElegir={setIntervalo}
        />
      </div>
      <ul className="aj-planes">
        {PLANES.filter((p) => p.codigo !== 'pausa').map((p) => {
          const soloMensual = p.alAnoPorLocal === null;
          const cada = soloMensual ? 'mes' : intervalo;
          const normal =
            cada === 'ano' && p.alAnoPorLocal !== null ? p.alAnoPorLocal : p.alMesPorLocal;
          const cuota = conSuOferta(
            s,
            { plan: p.codigo, intervalo: cada },
            elPrecioPorLocal(normal, locales) * locales,
          );
          const esElSuyo = s.plan === p.codigo && (s.intervalo ?? 'mes') === cada;
          const pronto = s.plan !== p.codigo && !seContratan.includes(p.codigo);
          const pedido = s.pide?.plan === p.codigo && s.pide.intervalo === cada;
          const precio = `${conSimbolo(centimos(cuota))}${masIva(s)} ${cada === 'ano' ? 'al año' : 'al mes'}`;
          return (
            <li key={p.codigo}>
              <button
                type="button"
                aria-current={esElSuyo ? 'true' : undefined}
                disabled={esElSuyo || pronto || pedido}
                onClick={() => {
                  alElegir({ plan: p.codigo, intervalo: cada });
                }}
              >
                <Que titulo={p.nombre} debajo={precio} />
                {esElSuyo ? (
                  <span className="aj-chip lista">El tuyo</span>
                ) : pedido ? (
                  <span className="aj-chip marcha">Pedido</span>
                ) : pronto ? (
                  <span className="aj-chip pronto">Próximamente</span>
                ) : (
                  <IconoFlechaDerecha size={18} className="aj-flecha" aria-hidden />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-secundario text-texto-suave">
        {s.llevaIva === false ? '' : 'Más IVA. '}Antes de confirmar ves cuánto se cobra hoy y qué
        día entra el cambio.
      </p>
    </div>
  );
}

/**
 * Lo último antes de cambiar: a qué se cambia, **cuánto se cobra hoy** con la cifra de Stripe (0223), qué día
 * entra y cuánto se paga después (0227). Y lo que se deja de tener, dicho antes (0232).
 */
export function ConfirmarElCambio({
  s,
  cambio,
  ocupado,
  alConfirmar,
  alCambiarDeIdea,
  alVerLosPlanes,
}: {
  readonly s: MiSuscripcion;
  readonly cambio: ElCambio;
  readonly ocupado: boolean;
  readonly alConfirmar: (momento: number) => void;
  /** Otra manera de hacerlo: el mismo plan, hoy, pagando al año. */
  readonly alCambiarDeIdea: (cambio: ElCambio) => void;
  /** Volver a la lista. Sin él, se ha llegado desde su propia fila. */
  readonly alVerLosPlanes?: () => void;
}) {
  const costaria = usarCuantoSeCobra({
    que: 'plan',
    plan: cambio.plan,
    intervalo: cambio.intervalo,
  });
  const momento = costaria.data?.momento;
  const locales = cuantosLocales(s);
  const nombre = planPorCodigo(cambio.plan)?.nombre ?? 'ese plan';
  const pausa = planPorCodigo('pausa');
  const pausando = cambio.plan === 'pausa' && pausa !== undefined;
  const aGestion = cambio.plan === 'gestion' && s.plan !== 'gestion';
  // Un plan mayor al mes, pagando al año, espera a que acabe el año. Quien no quiera esperar sube hoy
  // dentro de su año (0227).
  const subeEnSuAno =
    s.plan !== null &&
    s.plan !== cambio.plan &&
    s.como !== 'prueba' &&
    cambio.vuelve !== true &&
    s.intervalo === 'ano' &&
    cambio.intervalo === 'mes' &&
    cuandoEntraElCambio(
      { plan: s.plan, intervalo: 'ano', locales },
      { plan: cambio.plan, intervalo: 'ano', locales },
      false,
    ) === 'hoy';
  const titulo =
    cambio.vuelve === true
      ? `¿Volver a ${nombre}?`
      : pausando
        ? '¿Pausar tu cuenta?'
        : s.plan === cambio.plan
          ? cambio.intervalo === 'mes'
            ? '¿Pagar cada mes?'
            : '¿Pagar cada año? Un mes gratis'
          : `¿Cambiar a ${nombre}, ${cambio.intervalo === 'ano' ? 'cada año' : 'cada mes'}?`;
  const boton = cambio.vuelve === true ? 'Sí, volver' : pausando ? 'Sí, pausar' : 'Sí, cambiar';

  return (
    <div className="flex flex-col gap-e3">
      {alVerLosPlanes !== undefined && (
        <div>
          <Boton
            tono="texto"
            tamano="s"
            icono={<IconoFlechaIzquierda size={16} />}
            disabled={ocupado}
            onClick={alVerLosPlanes}
          >
            Ver los planes
          </Boton>
        </div>
      )}
      <h3 className="text-seccion font-semibold">{titulo}</h3>
      {pausando && (
        <Parrafo>
          Tus datos, en solo lectura, por{' '}
          {conSimbolo(centimos(elPrecioPorLocal(pausa.alMesPorLocal, locales) * locales))}
          {masIva(s)} al mes. Hasta {MESES_DE_PAUSA} meses, una vez al año; vuelves cuando quieras.
        </Parrafo>
      )}
      {aGestion && (
        <Parrafo>
          Gestión no lleva Estook TPV, cocina, caja ni los informes de lo que vende cada plato: el
          total del día lo pones tú. Tus tickets y facturas ya emitidos se siguen viendo y
          descargando en Cuentas.
        </Parrafo>
      )}
      {(pausando || aGestion) && (s.plan === 'pro' || s.plan === 'pay') && (
        // Lo pagado acaba a la hora a la que se contrató, también en pleno servicio (0232).
        <Parrafo>
          El día del cambio, Estook TPV sigue hasta que acabe el servicio. Si tienes reservas para
          después, apúntalas antes: ya no se ven.
        </Parrafo>
      )}
      <Parrafo>
        <LoQueSeCobraHoy de={costaria} tarjeta={s.tarjeta} />
      </Parrafo>
      <AlPie>
        {subeEnSuAno && (
          <Boton
            tono="secundario"
            disabled={ocupado}
            onClick={() => {
              alCambiarDeIdea({ plan: cambio.plan, intervalo: 'ano' });
            }}
          >
            Subir hoy, pagando al año
          </Boton>
        )}
        <Boton
          tono="principal"
          disabled={momento === undefined}
          cargando={ocupado}
          textoCargando="Cambiando"
          onClick={() => {
            if (momento !== undefined) alConfirmar(momento);
          }}
        >
          {boton}
        </Boton>
      </AlPie>
    </div>
  );
}

const Parrafo = ({ children }: { readonly children: ReactNode }) => (
  <div className="text-cuerpo text-texto-suave">{children}</div>
);
