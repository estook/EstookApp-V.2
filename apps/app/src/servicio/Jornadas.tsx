import type { CSSProperties } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { MINUTOS_PARA_IR_TARDE } from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import { IconoCubiertos, IconoLuna } from '@estook/iconos';
import { Aviso, Cargando, clases } from '@estook/ui';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { entero, euros, eurosConCentimos } from '../panel/elPanel/piezas.tsx';
import {
  conQueSeCompara,
  elDiaDeLaSemana,
  elDiaEntero,
  elPeriodoEnCorto,
} from '../negocio/elPeriodo.ts';
import { ElRitmo, LasColumnas, Leyenda, type UnaColumna } from '../negocio/graficas.tsx';
import { Platos } from '../negocio/Platos.tsx';
import { Caja, Cambio, Cuenta, Enlace, LosMandos, Pagina, UnaCifra } from '../negocio/piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LasJornadas, UnDiaDeLaJornada } from './contratoDeJornadas.ts';
import { ElDiaDeHoy } from './ElDiaDeHoy.tsx';

/**
 * **Servicio › Jornadas** (0240, con su maqueta aprobada el 28-dic): una sola pantalla. Lo que pasa ahora, el
 * día frente a uno normal, la cocina, las incidencias y lo que más ha salido. Todo el dinero, sin IVA.
 *
 * Lo que se vende plato a plato va en Negocio › Platos; quien ve las ventas y no lleva Negocio (los jefes de
 * sala y de cocina) lo abre desde aquí mismo: `?ver=platos`.
 */
const entera = (n: number) => entero(n).toLocaleString('es-ES', { useGrouping: 'always' });

const LAS_INCIDENCIAS: Readonly<Record<LasJornadas['incidencias'][number]['cual'], string>> = {
  devueltos: 'Devueltos',
  cambiados: 'Cambiados',
  quitados: 'Quitados de la cuenta',
  anuladas: 'Mesas anuladas',
};

export function Jornadas() {
  const { permisos } = usarSesion();
  const [busqueda] = useSearchParams();
  const verPlatos = busqueda.get('ver') === 'platos';
  const conNegocio = puedeVer(permisos, 'app.negocio');
  if (verPlatos && conNegocio) return <Navigate replace to="/negocio/platos" />;
  if (verPlatos) return <Platos volver />;
  return <LaJornadaEntera conNegocio={conNegocio} />;
}

function LaJornadaEntera({ conNegocio }: { readonly conNegocio: boolean }) {
  const { permisos, yo } = usarSesion();
  const elPeriodo = usarElPeriodoDeNegocio('dia');
  const ve = puedeVer(permisos, 'dato.ventas');
  const lectura = usarLectura<LasJornadas>('las_jornadas', elPeriodo.parametros, ve, true);
  const d = lectura.data;

  if (!ve) return <NoEsTuyo frase="Cómo va el día lo ve quien ve las ventas del local." />;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="cómo va el día" forma="cifra" alto lineas={4} />
    ) : (
      <Aviso tono="mal" titulo="No se ha podido leer la jornada">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }

  const esHoy = d.periodo === 'dia' && d.desde === d.hoy;
  const sinPro = yo?.cuenta?.conEstookTpv !== true;
  const mandos = (
    <LosMandos
      periodo={d.periodo === 'dia' || d.periodo === 'semana' ? d.periodo : 'mes'}
      titulo={elPeriodoEnCorto(d)}
      anteriorDel={d.anteriorDel}
      siguienteDel={d.siguienteDel}
      alElegir={elPeriodo.elegir}
      alIr={elPeriodo.irA}
    />
  );

  return (
    <Pagina mandos={mandos}>
      {/* Sin Estook TPV el día se cierra a mano, y el de ayer sin cerrar se avisa aquí. */}
      {esHoy && sinPro && <ElDiaDeHoy ahoraMismo={null} />}
      {d.ahoraMismo !== null && <EnVivo ahora={d.ahoraMismo} />}
      {d.origen === 'nada' && d.ahoraMismo === null ? (
        <SinVentas d={d} esHoy={esHoy} />
      ) : (
        <LoDelPeriodo d={d} esHoy={esHoy} conNegocio={conNegocio} />
      )}
    </Pagina>
  );
}

function EnVivo({ ahora }: { readonly ahora: NonNullable<LasJornadas['ahoraMismo']> }) {
  return (
    <section
      className={clases('envivo entra', ahora.cerradaEn !== null && 'cerrado')}
      aria-label="Ahora mismo"
    >
      <div>
        <b className="estado">{ahora.cerradaEn === null ? 'Abierto' : 'Día cerrado'}</b>
        <span>
          {ahora.cerradaEn !== null
            ? `A las ${ahora.cerradaEn}${ahora.cerradaPor === null ? '' : `, por ${ahora.cerradaPor}`}`
            : `${ahora.desde === null ? '' : `Desde las ${ahora.desde} · `}${ahora.desde === null ? 'Son' : 'son'} las ${ahora.hora}`}
        </span>
      </div>
      <div>
        <b>
          <Cuenta valor={ahora.mesas} como={entera} />
          {ahora.mesasDelLocal > 0 && ` de ${String(ahora.mesasDelLocal)}`}
        </b>
        <span>{ahora.mesas === 1 ? 'mesa ocupada' : 'mesas ocupadas'}</span>
      </div>
      <div>
        <b>
          <Cuenta valor={ahora.personas} como={entera} />
        </b>
        <span>{ahora.personas === 1 ? 'persona sentada' : 'personas sentadas'}</span>
      </div>
      <div>
        <b>
          <Cuenta valor={ahora.enCocina} como={entera} />
        </b>
        <span>{ahora.enCocina === 1 ? 'plato en cocina' : 'platos en cocina'}</span>
      </div>
      <div>
        <b>
          {ahora.minutosDeCocina === null ? (
            '–'
          ) : (
            <>
              <Cuenta valor={ahora.minutosDeCocina} como={entera} /> min
            </>
          )}
        </b>
        <span>tarda la cocina</span>
      </div>
    </section>
  );
}

function SinVentas({ d, esHoy }: { readonly d: LasJornadas; readonly esHoy: boolean }) {
  const unDia = d.periodo === 'dia';
  const dia = elDiaDeLaSemana(d.desde);
  return (
    <section className="caja vacio entra">
      <span className="icono" style={{ '--p': 'var(--serv)' } as CSSProperties}>
        {esHoy ? <IconoCubiertos size={32} /> : <IconoLuna size={32} />}
      </span>
      <h3>
        {esHoy
          ? 'Hoy todavía no hay ventas'
          : unDia
            ? `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, sin ventas`
            : 'Sin ventas en este periodo'}
      </h3>
      <p>
        {esHoy
          ? 'Aquí sale cómo va el día en cuanto se abra la primera mesa.'
          : unDia
            ? 'Ese día no se cobró nada. Usa las flechas para ir a otro.'
            : 'Usa las flechas para ir a otro.'}
      </p>
    </section>
  );
}

function LoDelPeriodo({
  d,
  esHoy,
  conNegocio,
}: {
  readonly d: LasJornadas;
  readonly esHoy: boolean;
  readonly conNegocio: boolean;
}) {
  const unDia = d.periodo === 'dia';
  // El mismo día o el periodo de antes: hoy a medias no se compara con un día entero.
  const antesDesde = d.antesDesde;
  const frente = conQueSeCompara(d.periodo, 'antes', antesDesde);
  const debajo = (cifra: { readonly ahora: number | null; readonly antes: number | null }) =>
    esHoy ? <span className="sub">Hasta ahora</span> : <Cambio {...cifra} frente={frente} />;
  const { ventas, personas, platos, ticketMedio } = d.cifras;
  const unNormal = `Un ${elDiaDeLaSemana(d.desde)} normal`;
  const conRitmo = unDia ? d.ritmo.length > 0 : true;
  const conNormal = unDia
    ? d.ritmo.some((t) => t.normal !== null)
    : d.dias.some((x) => x.normal !== null);

  return (
    <>
      <section
        className="caja cifras entra"
        style={{ '--i': 1 } as CSSProperties}
        aria-label="Las cifras"
      >
        <UnaCifra que="Ventas, sin IVA" debajo={debajo(ventas)}>
          <Cuenta valor={ventas.ahora ?? 0} como={euros} />
        </UnaCifra>
        <UnaCifra que="Personas" debajo={debajo(personas)}>
          {personas.ahora === null ? '–' : <Cuenta valor={personas.ahora} como={entera} />}
        </UnaCifra>
        <UnaCifra que="Platos" debajo={debajo(platos)}>
          {platos.ahora === null ? '–' : <Cuenta valor={platos.ahora} como={entera} />}
        </UnaCifra>
        <UnaCifra que="Ticket medio, sin IVA" debajo={<Cambio {...ticketMedio} frente={frente} />}>
          {ticketMedio.ahora === null ? (
            '–'
          ) : (
            <Cuenta valor={ticketMedio.ahora} como={eurosConCentimos} />
          )}
        </UnaCifra>
      </section>

      {conRitmo && (
        <section className="caja entra" style={{ '--i': 2 } as CSSProperties}>
          <header>
            <div>
              <h3>{unDia ? 'El ritmo del día' : 'Día a día'}</h3>
              <p>{unDia ? 'Lo vendido cada media hora.' : 'Lo vendido cada día.'}</p>
            </div>
            {conNegocio && <Enlace ir="/negocio/dinero/ventas">Las horas fuertes</Enlace>}
          </header>
          <div className="relleno" style={{ paddingTop: 18 }}>
            {unDia ? (
              <ElRitmo tramos={d.ritmo} normal={unNormal} esHoy={esHoy} />
            ) : (
              <LasColumnas
                columnas={losDiasEnColumnas(d.dias, d.periodo === 'semana')}
                marca="Lo normal ese día"
              />
            )}
            <Leyenda>
              <span>
                <i className="punto" style={{ '--p': 'var(--serv)' } as CSSProperties} />
                {esHoy ? 'Hoy' : unDia ? 'Ese día' : elPeriodoEnCorto(d)}
              </span>
              {conNormal && (
                <span>
                  <i className="raya" style={{ '--p': 'var(--texto)' } as CSSProperties} />
                  {unDia ? unNormal : 'Lo normal ese día'}
                </span>
              )}
            </Leyenda>
          </div>
        </section>
      )}

      <div className="rejas">
        <LaCocina d={d} />
        <LasIncidencias d={d} />
        <LoQueMasHaSalido d={d} conNegocio={conNegocio} />
      </div>
    </>
  );
}

function losDiasEnColumnas(
  dias: readonly UnDiaDeLaJornada[],
  semana: boolean,
): readonly UnaColumna[] {
  return dias.map((x) => {
    const numero = Number(x.dia.slice(8));
    return {
      id: x.dia,
      // En el mes no caben todos: el 1 y cada siete días.
      pie: semana
        ? elDiaDeLaSemana(x.dia).slice(0, 3)
        : numero === 1 || numero % 7 === 0
          ? String(numero)
          : '',
      largo: elDiaEntero(x.dia),
      vendido: x.ventas,
      marca: x.normal,
      sinNada: x.porLlegar ? 'Aún no ha llegado' : 'Sin ventas',
    };
  });
}

function LaCocina({ d }: { readonly d: LasJornadas }) {
  const { media, normal, tarde, masLentos, conTiempo } = d.cocina;
  const deAntes = d.periodo === 'dia' ? 'un día normal' : loDeAntes(d);
  const dif = media === null || normal === null ? null : media - normal;
  return (
    <Caja
      titulo="La cocina"
      debajo="Desde que se manda el plato hasta que sale."
      clase="c6"
      orden={3}
    >
      {conTiempo === 0 || media === null ? (
        <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
          Sale sola cuando la cocina marca los platos en su pantalla.
        </p>
      ) : (
        <>
          <div className="cifras dos">
            <UnaCifra
              que="De media"
              debajo={
                dif === null ? (
                  <span className="sub">Por plato</span>
                ) : Math.abs(dif) < 1 ? (
                  <span className="cambio bien">Como {deAntes}</span>
                ) : (
                  <span className={clases('cambio', dif > 0 ? 'mal' : 'bien')}>
                    {entero(Math.abs(dif))} min {dif > 0 ? 'más' : 'menos'} que {deAntes}
                  </span>
                )
              }
            >
              <Cuenta valor={media} como={entera} /> min
            </UnaCifra>
            <UnaCifra
              que="Han salido tarde"
              debajo={<span className="sub">Más de {MINUTOS_PARA_IR_TARDE} minutos</span>}
            >
              <Cuenta valor={tarde} como={entera} />
            </UnaCifra>
          </div>
          {masLentos.length > 0 && (
            <ul className="lista">
              <li className="rotulo">Los que más han tardado</li>
              {masLentos.map((p) => (
                <li key={p.nombre}>
                  <span>{p.nombre}</span>
                  <b>{entero(p.minutos)} min</b>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Caja>
  );
}

const loDeAntes = (d: LasJornadas) => conQueSeCompara(d.periodo, 'antes', d.antesDesde);

function LasIncidencias({ d }: { readonly d: LasJornadas }) {
  return (
    <Caja
      titulo="Incidencias"
      debajo="Lo que se ha devuelto, cambiado o anulado."
      clase="crece c6"
      orden={4}
    >
      <ul className="lista">
        {d.incidencias.map((x) => (
          <li key={x.cual}>
            <span>
              {LAS_INCIDENCIAS[x.cual]}
              <small>
                {x.cuantas === 0
                  ? x.cual === 'anuladas'
                    ? 'Ninguna'
                    : 'Ninguno'
                  : x.loMas === null
                    ? 'Sin motivo apuntado'
                    : x.cual === 'cambiados'
                      ? `El que más: ${x.loMas}`
                      : x.loMas}
              </small>
            </span>
            <b style={{ fontSize: 18 }}>{x.cuantas}</b>
          </li>
        ))}
      </ul>
    </Caja>
  );
}

function LoQueMasHaSalido({
  d,
  conNegocio,
}: {
  readonly d: LasJornadas;
  readonly conNegocio: boolean;
}) {
  const primero = d.loQueMasSale[0]?.uds ?? 1;
  return (
    <Caja
      titulo="Lo que más ha salido"
      clase="c12"
      orden={5}
      derecha={
        <Enlace ir={conNegocio ? '/negocio/platos' : '/servicio/jornada?ver=platos'}>
          Todos los platos
        </Enlace>
      }
    >
      {d.loQueMasSale.length === 0 ? (
        <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
          {d.origen === 'cierre'
            ? 'Estas ventas salen del cierre de caja, que no dice los platos.'
            : 'Los platos salen aquí al cobrar la primera mesa.'}
        </p>
      ) : (
        <ul className="lista">
          {d.loQueMasSale.map((p) => (
            <li key={p.id}>
              <span className="plato" style={{ flex: '0 1 240px' }}>
                {p.foto === null ? (
                  <span className="foto sin-foto" aria-hidden>
                    <IconoCubiertos size={18} />
                  </span>
                ) : (
                  <img className="foto" src={p.foto} alt="" loading="lazy" />
                )}
                <b>{p.nombre}</b>
              </span>
              <span className="no-movil barra-de-uds" aria-hidden>
                <i style={{ width: `${((100 * p.uds) / primero).toFixed(1)}%` }} />
              </span>
              <b>{entera(p.uds)}</b>
            </li>
          ))}
        </ul>
      )}
    </Caja>
  );
}
