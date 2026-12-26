import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { esUnMes } from '@estook/dominio';
import { Aviso, Boton, Cargando, EstadoVacio, Tarjeta, clases, fondoDegradado } from '@estook/ui';
import { IconoCalendario } from '@estook/iconos';
import { CaraDe } from '../caras/CaraDe.tsx';
import { BotonDelDocumento } from '../documentos/BotonDelDocumento.tsx';
import { usarEsMovil } from '../ganchos/usarEsMovil.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarPersonaAbierta } from '../ganchos/usarPersonaAbierta.ts';
import { CabeceraDeDentro } from '../piezas/deColor.tsx';
import { PastillaQueSeDespliega } from '../piezas/pastillas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { ElPapelDeLasHoras } from './ElPapelDeLasHoras.tsx';
import { FichaDePersona } from './FichaDePersona.tsx';
import { FrenteAlContrato } from './FrenteAlContrato.tsx';
import { comoSeLeenMinutos, type HorasDeUnMes, type LasHorasDelMes } from './contrato.ts';
import { esteMes, losUltimosMeses, mesConMayuscula, mesDeUnaLista } from './ficha/comoSeLee.ts';

/**
 * Equipo › Fichajes › Las horas del mes (0204): las de cada persona frente a su contrato.
 *
 * Una barra por persona, todas a la misma escala: lo trabajado en verde, lo que pasa de su contrato en
 * naranja y su contrato en una raya. Al tocarla, su papel del mes, que es el que se le da con la nómina.
 * Estook cuenta y no califica: cuáles son extraordinarias lo dice la gestoría.
 */
export function HorasDelMes() {
  const navegar = useNavigate();
  const persona = usarPersonaAbierta();
  const { yo } = usarSesion();
  const [parametros, ponerParametros] = useSearchParams();
  const pedido = parametros.get('mes');
  const mes = pedido !== null && esUnMes(pedido) ? pedido : null;
  const consulta = usarLectura<LasHorasDelMes>(
    'las_horas_del_mes',
    mes === null ? {} : { mes },
    true,
    true,
  );
  const [papel, setPapel] = useState<HorasDeUnMes | null>(null);
  const datos = consulta.data;
  const elMes = mes ?? datos?.mes ?? null;
  const personas = datos?.personas ?? [];
  // La escala: la barra más larga, sea lo trabajado o lo que pide un contrato.
  const tope = Math.max(1, ...personas.map((p) => Math.max(p.minutos, p.delContrato ?? 0))) * 1.05;
  const conHoras = personas.some((p) => p.minutos > 0 || p.sinCerrar > 0);

  return (
    <div className="flex flex-col gap-e4">
      <CabeceraDeDentro
        titulo={
          elMes === null
            ? 'Las horas del mes'
            : `Las horas de ${mesConMayuscula(elMes).split(' ')[0]?.toLowerCase() ?? ''}`
        }
        debajo="De cada persona, frente a su contrato"
        aDonde="Fichajes"
        alVolver={() => {
          void navegar('/equipo/fichajes');
        }}
      />

      <div className="flex flex-wrap items-start gap-[10px]">
        {elMes !== null && (
          <PastillaQueSeDespliega
            etiqueta="De qué mes"
            icono={<IconoCalendario size={17} />}
            valor={elMes}
            opciones={losUltimosMeses(esteMes(), 13).map((m) => ({
              valor: m,
              texto: mesDeUnaLista(m),
            }))}
            alElegir={(nuevo) => {
              const nuevos = new URLSearchParams(parametros);
              nuevos.set('mes', nuevo);
              ponerParametros(nuevos, { replace: true });
            }}
          />
        )}
        {elMes !== null && conHoras && (
          <BotonDelDocumento
            key={elMes}
            consulta={'resumen_de_horas'}
            parametros={{ mes: elMes }}
            texto="Las de todos, en PDF"
          />
        )}
      </div>

      {consulta.isError ? (
        <Aviso tono="mal" titulo="No se ha podido leer las horas del mes">
          Vuelve a intentarlo dentro de un momento.
        </Aviso>
      ) : datos === undefined ? (
        <Cargando que="las horas del mes" forma="lista-cara" lineas={5} />
      ) : !conHoras ? (
        <Tarjeta>
          <EstadoVacio
            compacto
            dibujo="reloj"
            acento="var(--color-app-equipo)"
            titulo="Nadie fichó ese mes"
            frase="Elige otro mes arriba. Las horas salen de los fichajes de cada uno."
            sinAccionPorque="Las horas salen solas de los fichajes."
          />
        </Tarjeta>
      ) : (
        <section
          aria-label="Las horas de cada persona"
          className="rounded-mayor border border-borde bg-superficie px-e4 pb-e1 pt-e3 [box-shadow:var(--sombra-tarjeta)]"
        >
          <p
            aria-hidden
            className="flex flex-wrap gap-x-e4 gap-y-e1 pb-e2 text-secundario text-texto-suave"
          >
            <span className="inline-flex items-center gap-[7px]">
              <i className="size-[11px] rounded-[4px]" style={fondoDegradado('contrato')} />
              Trabajadas
            </span>
            <span className="inline-flex items-center gap-[7px]">
              <i className="size-[11px] rounded-[4px]" style={fondoDegradado('horas')} />
              De más
            </span>
            <span className="inline-flex items-center gap-[7px]">
              <i className="h-[14px] w-[4px] rounded-[2px] bg-texto" />
              Su contrato
            </span>
          </p>
          <ul className="flex flex-col divide-y divide-borde">
            {personas.map((p) => (
              <li key={p.personaId}>
                <LaFila
                  horas={p}
                  tope={tope}
                  alAbrir={() => {
                    setPapel(p);
                  }}
                  alPonerContrato={() => {
                    persona.abrir(p.personaId);
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {papel !== null && elMes !== null && (
        <ElPapelDeLasHoras
          horas={papel}
          mes={elMes}
          local={yo?.local?.nombre ?? ''}
          alCerrar={() => {
            setPapel(null);
          }}
        />
      )}
      <FichaDePersona personaId={persona.abierta} alCerrar={persona.cerrar} />
    </div>
  );
}

function LaFila({
  horas: h,
  tope,
  alAbrir,
  alPonerContrato,
}: {
  readonly horas: HorasDeUnMes;
  readonly tope: number;
  readonly alAbrir: () => void;
  readonly alPonerContrato: () => void;
}) {
  const esMovil = usarEsMovil();
  const nombre = `${h.nombre} ${h.apellidos ?? ''}`.trim();
  const trabajadas = comoSeLeenMinutos(h.minutos);
  const pega = h.sinCerrar === 0 ? '' : ` · ${String(h.sinCerrar)} sin cerrar`;

  // Sin horas de contrato no hay con qué comparar: se dice y se lleva a ponerlas.
  if (h.delContrato === null) {
    return (
      <div className="flex items-center gap-e3 py-e3">
        <CaraDe nombre={nombre} personaId={h.personaId} tamano={44} />
        <button type="button" onClick={alAbrir} className="min-w-0 flex-1 text-left">
          <b className="block truncate font-semibold">{nombre}</b>
          <small className="block text-secundario tabular-nums text-texto-suave">
            {trabajadas}
            {pega} · sin contrato puesto
          </small>
        </button>
        <Boton tamano="s" onClick={alPonerContrato} aria-label={`Poner el contrato de ${nombre}`}>
          Ponerlo
        </Boton>
      </div>
    );
  }
  const enSuSitio = Math.min(h.minutos, h.delContrato);
  const parte = (minutos: number) => `${String((minutos / tope) * 100)}%`;
  return (
    <button
      type="button"
      onClick={alAbrir}
      className="flex w-full items-center gap-e3 py-e3 text-left"
    >
      <CaraDe nombre={nombre} personaId={h.personaId} tamano={44} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-e2">
          <b className="min-w-0 flex-1 truncate font-semibold">{nombre}</b>
          {esMovil ? (
            <FrenteAlContrato minutos={h.diferencia} />
          ) : (
            <b className="tabular-nums">
              {trabajadas}
              {pega}
            </b>
          )}
        </span>
        <span
          aria-hidden
          className="relative mt-e2 block h-[10px] rounded-[5px] bg-[color-mix(in_srgb,var(--color-texto)_10%,transparent)]"
        >
          <i
            className={clases(
              'absolute inset-y-0 left-0',
              h.minutos > h.delContrato ? 'rounded-l-[5px]' : 'rounded-[5px]',
            )}
            style={{ width: parte(enSuSitio), ...fondoDegradado('contrato') }}
          />
          {h.minutos > h.delContrato && (
            <i
              className="absolute inset-y-0 rounded-r-[5px]"
              style={{
                left: parte(h.delContrato),
                width: parte(h.minutos - h.delContrato),
                ...fondoDegradado('horas'),
              }}
            />
          )}
          <i
            className="absolute -inset-y-[3px] w-[3px] -translate-x-1/2 rounded-[2px] bg-texto"
            style={{ left: parte(h.delContrato) }}
          />
        </span>
        {esMovil && (
          <small className="mt-e1 block text-secundario tabular-nums text-texto-suave">
            {trabajadas}
            {pega}
          </small>
        )}
      </span>
      {!esMovil && (
        <span className="flex min-w-[7.5rem] justify-end">
          <FrenteAlContrato minutos={h.diferencia} />
        </span>
      )}
    </button>
  );
}
