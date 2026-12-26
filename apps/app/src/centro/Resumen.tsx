import { useState } from 'react';
import {
  PERIODOS_DEL_CENTRO,
  deUnVistazo,
  fechaEnElLocal,
  type PeriodoDelCentro,
} from '@estook/dominio';
import { IconoSinConexion } from '@estook/iconos';
import { Segmentado, clases, usarElReloj } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { usarElAncho } from '../ganchos/usarElAncho.ts';
import { usarEntrarEn, usarLosMios, usarMisRestaurantes } from '../ganchos/usarElCentro.ts';
import { usarHayRed } from '../ganchos/usarLaRed.ts';
import { CaraACara } from './CaraACara.tsx';
import { Cargando } from './Cargando.tsx';
import {
  comoEstanTodos,
  cuantosConElDeAyer,
  deCuandoEs,
  elDetalleDeLoVendido,
  elDetalleDelObjetivo,
  elDiaEnLetra,
  enPorcentaje,
  losDosJuntos,
  quienNoMandaNada,
  vendidoEn,
} from './comoSeDice.ts';
import type { MisRestaurantes } from './contrato.ts';
import { DondeTrabajas } from './DondeTrabajas.tsx';
import { LosDeGestion } from './LosDeGestion.tsx';
import { NecesitanAtencion } from './NecesitanAtencion.tsx';
import { Cabeza, FilaDeRestaurante, TarjetaDelCentro, UnaCifra } from './Piezas.tsx';
import { SinRestaurantes } from './SinRestaurantes.tsx';
import { ListaDeRestaurantes, TodosLosRestaurantes } from './TodosLosRestaurantes.tsx';

const LOS_PERIODOS: Readonly<Record<PeriodoDelCentro, string>> = {
  hoy: 'Hoy',
  semana: 'Semana',
  mes: 'Mes',
};

/** La primera pantalla del Centro de control (láminas 1 a 5 y 7 a 9): cómo van todos y a cuál hay que ir. */
export function Resumen() {
  const { yo } = usarSesion();
  const ancho = usarElAncho();
  const hayRed = usarHayRed();
  const mios = usarLosMios();
  const [periodo, setPeriodo] = useState<PeriodoDelCentro>('hoy');
  const consulta = usarMisRestaurantes(periodo);
  const datos = consulta.data;
  // Mientras no contesta el servidor, el día del reloj; después, el suyo.
  const hoyEnElReloj = fechaEnElLocal(new Date(usarElReloj(60_000)), 'Europe/Madrid');

  if (yo === null) return null;
  if (mios.length === 0) return <SinRestaurantes quien={datos?.quienLleva ?? null} />;

  const reintentar = () => {
    void consulta.refetch();
  };
  // Sin señal no se pregunta: la consulta se queda esperando y se enseña lo último que se supo (0070).
  if (consulta.isError || !hayRed) {
    return <SinLeerlos datos={datos} alReintentar={reintentar} />;
  }
  if (datos !== undefined && datos.restaurantes.every((r) => r.ventas === null)) {
    return <DondeTrabajas datos={datos} />;
  }

  const enMovil = ancho === 'movil';
  // En el plan de gestión se sabe lo de ayer, no lo de ahora (0232).
  const deAyer = datos?.deAyer ?? yo.cuenta?.enGestion === true;
  const elegir = (
    <Segmentado
      etiqueta="De cuándo"
      opciones={PERIODOS_DEL_CENTRO.map((p) => ({
        valor: p,
        texto: p === 'hoy' && deAyer ? 'Ayer' : LOS_PERIODOS[p],
      }))}
      valor={periodo}
      alElegir={setPeriodo}
      ancho={enMovil}
    />
  );
  const callados = datos === undefined ? null : quienNoMandaNada(datos.restaurantes);
  const frase =
    datos === undefined
      ? elDiaEnLetra(hoyEnElReloj)
      : deAyer
        ? cuantosConElDeAyer(datos)
        : `${elDiaEnLetra(datos.hoy)} · ${
            ancho === 'ordenador' && callados === null ? comoEstanTodos(datos) : datos.hora
          }`;

  return (
    <div className="cc">
      <Cabeza titulo="Centro de control" frase={frase} soloParaLeer={enMovil}>
        {elegir}
      </Cabeza>
      {callados !== null && (
        <div className="cc-aviso ambar" role="status">
          <IconoSinConexion size={22} />
          <div className="cuerpo">
            <strong>{callados.titulo}</strong>
            <span>{callados.frase}</span>
          </div>
          <button type="button" className="cc-boton chico" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      )}
      {datos === undefined ? <Cargando /> : <LasCifrasYLosSuyos datos={datos} />}
    </div>
  );
}

function LasCifrasYLosSuyos({ datos }: { readonly datos: MisRestaurantes }) {
  const ancho = usarElAncho();
  const { restaurantes } = datos;
  const conCostes = restaurantes.some((r) => r.ve.genero || r.ve.personal);
  const sonDos = restaurantes.length === 2 && restaurantes.every((r) => r.ventas !== null);
  const enMovil = ancho === 'movil';

  if (datos.deAyer === true) {
    return (
      <>
        <NecesitanAtencion datos={datos} />
        <LosDeGestion datos={datos} />
      </>
    );
  }
  if (sonDos && (conCostes || !enMovil)) {
    return (
      <>
        <NecesitanAtencion datos={datos} />
        <CaraACara datos={datos} />
        <LasCifras datos={datos} conCostes={conCostes} sonDos />
      </>
    );
  }
  return (
    <>
      <LasCifras datos={datos} conCostes={conCostes} sonDos={sonDos} />
      <NecesitanAtencion datos={datos} />
      {enMovil ? (
        <>
          <ListaDeRestaurantes datos={datos} titulo={conCostes ? null : 'Tus restaurantes'} />
          {conCostes && <EstaSemana datos={datos} />}
        </>
      ) : (
        <TodosLosRestaurantes datos={datos} />
      )}
    </>
  );
}

function LasCifras({
  datos,
  conCostes,
  sonDos,
}: {
  readonly datos: MisRestaurantes;
  readonly conCostes: boolean;
  readonly sonDos: boolean;
}) {
  const ancho = usarElAncho();
  const { grupo } = datos;
  if (grupo.ventas === null) return null;
  const enMovil = ancho === 'movil';
  const juntos = losDosJuntos(datos, ancho === 'ordenador' ? 'entero' : 'corto');
  const deCuando = deCuandoEs(datos);
  const vendido = deUnVistazo(grupo.ventas.valor);
  const queVendido = vendidoEn(datos.periodo);
  const cuando = { hoy: 'hoy', semana: 'esta semana', mes: 'este mes' }[datos.periodo];

  if (!conCostes) {
    const cuantos = datos.restaurantes.filter((r) => r.ventas !== null).length;
    return (
      <dl className="cc-tarjeta cc-cifras">
        <UnaCifra
          titulo={`${queVendido}, en tus ${cuantos === 2 ? 'dos' : String(cuantos)} restaurantes`}
          valor={vendido}
          detalle={elDetalleDeLoVendido(datos, 'entero')}
        />
      </dl>
    );
  }
  if (enMovil) {
    return (
      <dl className="cc-tarjeta cc-cifras">
        <UnaCifra
          titulo={sonDos ? `Los dos, ${cuando}` : queVendido}
          valor={vendido}
          detalle={elDetalleDeLoVendido(datos, 'minimo')}
        />
        <UnaCifra
          titulo="Género y personal"
          valor={juntos === null ? '—' : enPorcentaje(juntos.valor)}
          detalle={
            juntos === null
              ? { texto: 'Todavía sin datos', tono: null }
              : { texto: deCuando, tono: juntos.detalle.tono }
          }
        />
      </dl>
    );
  }
  const como = ancho === 'tablet' ? 'corto' : 'entero';
  return (
    <dl className="cc-tarjeta cc-cifras cuatro">
      <UnaCifra
        titulo={sonDos ? `Los dos juntos, ${cuando}` : queVendido}
        valor={vendido}
        detalle={elDetalleDeLoVendido(datos, sonDos ? 'corto' : como)}
      />
      <UnaCifra
        titulo={`Género, ${deCuando}`}
        valor={grupo.genero === null ? '—' : enPorcentaje(grupo.genero.valor)}
        detalle={elDetalleDelObjetivo(grupo.genero, como)}
      />
      <UnaCifra
        titulo={`Personal, ${deCuando}`}
        valor={grupo.personal === null ? '—' : enPorcentaje(grupo.personal.valor)}
        detalle={elDetalleDelObjetivo(grupo.personal, como)}
      />
      <UnaCifra
        titulo="Género y personal"
        valor={juntos === null ? '—' : enPorcentaje(juntos.valor)}
        detalle={juntos?.detalle ?? { texto: 'Todavía sin datos', tono: null }}
      />
    </dl>
  );
}

/** En el móvil, abajo del todo: el género y el personal, uno debajo del otro (lámina 3). */
function EstaSemana({ datos }: { readonly datos: MisRestaurantes }) {
  const filas = [
    ['Género', datos.grupo.genero],
    ['Personal', datos.grupo.personal],
  ] as const;
  const deCuando = deCuandoEs(datos);
  return (
    <TarjetaDelCentro titulo={deCuando.charAt(0).toUpperCase() + deCuando.slice(1)}>
      <ul>
        {filas.map(([nombre, cifra]) => (
          <li key={nombre} className="cc-fila">
            <span className="cuerpo">
              <span className="nombre">{nombre}</span>
              <span
                className={clases(
                  'de',
                  cifra !== null && elDetalleDelObjetivo(cifra, 'corto').tono,
                )}
              >
                {cifra === null
                  ? 'todavía sin datos'
                  : elDetalleDelObjetivo(cifra, 'corto').texto.replace('Objetivo:', 'objetivo')}
              </span>
            </span>
            <b className="text-[calc(18px*var(--e))] tabular-nums">
              {cifra === null ? '—' : enPorcentaje(cifra.valor)}
            </b>
          </li>
        ))}
      </ul>
    </TarjetaDelCentro>
  );
}

/** No ha contestado, o no hay señal: se dice, se enseña lo último que se supo y se puede entrar igual. */
function SinLeerlos({
  datos,
  alReintentar,
}: {
  readonly datos: MisRestaurantes | undefined;
  readonly alReintentar: () => void;
}) {
  const ancho = usarElAncho();
  const mios = usarLosMios();
  const entrarEn = usarEntrarEn();
  return (
    <div className="cc">
      <Cabeza titulo="Centro de control" soloParaLeer={ancho === 'movil'} />
      <div className="cc-aviso rojo" role="alert">
        <IconoSinConexion size={22} />
        <div className="cuerpo">
          <strong>No hemos podido leer tus restaurantes</strong>
          <span>
            Comprueba tu conexión.
            {datos === undefined
              ? ' Puedes entrar en uno y volver a probar.'
              : ` Esto es lo último que se supo, de las ${datos.hora}.`}
          </span>
        </div>
        <button type="button" className="cc-boton chico" onClick={alReintentar}>
          Reintentar
        </button>
      </div>
      {datos === undefined ? (
        <TarjetaDelCentro titulo="Tus restaurantes">
          {mios.map((r) => (
            <FilaDeRestaurante
              key={r.id}
              id={r.id}
              nombre={r.nombre}
              alPulsar={() => {
                void entrarEn(r.id);
              }}
            />
          ))}
        </TarjetaDelCentro>
      ) : (
        <div className="cc-de-antes">
          <ListaDeRestaurantes datos={datos} titulo={`A las ${datos.hora}`} />
        </div>
      )}
    </div>
  );
}
