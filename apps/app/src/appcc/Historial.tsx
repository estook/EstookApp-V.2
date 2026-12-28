import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  BotonDelAppcc,
  elProcesoSeLlama,
  FilaDelControl,
  losGrados,
  Nota,
  PantallaDeUnTiron,
  PastillaDelAppcc,
  QuienYCuando,
  TIPO_DE_LO_APUNTADO,
  TIPO_DEL_PROCESO,
  usarHacerEnElAppcc,
  VerLaEtiqueta,
  VisorYTeclado,
  type AppccDeHoy,
  type AppccDelDia,
  type AppccDelMes,
  type RegistroDelDia,
  type UnaEtiqueta,
  type UnProceso,
} from '@estook/appcc';
import {
  cuantoTiempo,
  diaDeLaPegatina,
  enGrados,
  fechaOperativa,
  NOMBRE_DE_LA_ETIQUETA,
  NOMBRE_DEL_ESTADO_DEL_DIA,
  type EstadoDelDia,
} from '@estook/dominio';
import { Aviso, Cargando, clases, ErrorEnCristiano } from '@estook/ui';
import {
  IconoAtencion,
  IconoCerrar,
  IconoEscanear,
  IconoFlechaAbajo,
  IconoFlechaDerecha,
  IconoFlechaIzquierda,
  IconoHecho,
  IconoReloj,
  type Icono,
} from '@estook/iconos';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { LosPasosDelProblema } from './Hoy.tsx';
import { BuscarUnLote } from './sanidad/BuscarUnLote.tsx';
import { ElRepaso } from './sanidad/ElRepaso.tsx';

/** El historial (0236, lámina 11): el mes de un vistazo y, al lado, el día elegido entero. */

const SE_VE: Partial<Record<EstadoDelDia, readonly [string, Icono]>> = {
  hecho: ['bg-bien-suave text-bien', IconoHecho],
  tarde: ['bg-atencion-suave text-atencion', IconoReloj],
  problema: ['bg-mal-suave text-mal', IconoAtencion],
  no_registrado: ['bg-[#c4372b] text-white', IconoCerrar],
};

const enTexto = (dia: string, como: Intl.DateTimeFormatOptions) => {
  const texto = new Date(`${dia}T12:00:00Z`).toLocaleDateString('es-ES', {
    timeZone: 'UTC',
    ...como,
  });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const otroMes = (mes: string, cuantos: number) => {
  const [ano, numero] = mes.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(ano, numero - 1 + cuantos, 15)).toISOString().slice(0, 7);
};

export function Historial({ datos }: { readonly datos: AppccDeHoy }) {
  const [parametros] = useSearchParams();
  return parametros.has('buscar') || parametros.has('lote') ? (
    <BuscarUnLote hoy={datos.dia} puedeRetirar={datos.puede.lleva && datos.puede.apunta} />
  ) : (
    <ElMes datos={datos} />
  );
}

/** El mes que toca repasar: el de la vista o, si es el de hoy y aún no acaba, el de antes. */
function elQueSeRepasa(mes: string, hoy: string): string {
  if (mes !== hoy.slice(0, 7)) return mes;
  const [ano, numero] = mes.split('-').map(Number) as [number, number];
  const quedan = new Date(Date.UTC(ano, numero, 0)).getUTCDate() - Number(hoy.slice(8));
  return quedan < 7 ? mes : otroMes(mes, -1);
}

function ElMes({ datos }: { readonly datos: AppccDeHoy }) {
  const navegar = useNavigate();
  const [mes, setMes] = useState(datos.dia.slice(0, 7));
  const [elegido, setElegido] = useState(datos.dia);
  const lectura = usarLectura<AppccDelMes>('appcc_del_mes', { mes }, true, true);

  const primero = new Date(`${mes}-01T12:00:00Z`).getUTCDay();
  const huecos = (primero + 6) % 7;
  const deEsteMes = lectura.data?.dias.some((d) => d.dia.startsWith(mes)) === true;

  return (
    <div className="flex flex-col gap-e4">
      {datos.puede.apunta && <ElRepaso mes={elQueSeRepasa(mes, datos.dia)} hoy={datos.dia} />}
      <div className="grid gap-e4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-[20px] border border-borde bg-superficie p-[14px] [box-shadow:var(--sombra-tarjeta)] lg:p-[18px]">
          <div className="mb-[10px] flex items-center gap-[4px]">
            <Mover
              etiqueta="El mes anterior"
              alPulsar={() => {
                setMes(otroMes(mes, -1));
              }}
            >
              <IconoFlechaIzquierda size={22} />
            </Mover>
            <h2 className="text-[1.125rem] font-extrabold">
              {enTexto(`${mes}-01`, { month: 'long', year: 'numeric' })}
            </h2>
            <Mover
              etiqueta="El mes siguiente"
              apagada={mes >= datos.dia.slice(0, 7)}
              alPulsar={() => {
                setMes(otroMes(mes, 1));
              }}
            >
              <IconoFlechaDerecha size={22} />
            </Mover>
            <button
              type="button"
              onClick={() => {
                void navegar('/servicio/appcc/historial?buscar=');
              }}
              aria-label="Buscar un lote"
              className="ml-auto inline-flex min-h-toque items-center gap-[8px] rounded-redondo border border-borde-fuerte/60 bg-superficie px-[14px] text-[0.9375rem] font-bold hover:bg-fondo"
            >
              <IconoEscanear size={19} />
              <span className="max-[430px]:hidden">Buscar un lote</span>
              <span className="min-[431px]:hidden">Lote</span>
            </button>
          </div>
          {lectura.isError ? (
            <Aviso tono="mal" titulo="No se ha podido leer el historial">
              Prueba otra vez dentro de un momento.
            </Aviso>
          ) : lectura.data === undefined || !deEsteMes ? (
            <Cargando que="el historial" />
          ) : (
            <div className="grid grid-cols-7 gap-[5px] lg:gap-[8px]">
              {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
                <span
                  key={d}
                  aria-hidden
                  className="text-center text-[0.8125rem] font-bold text-texto-suave"
                >
                  {d}
                </span>
              ))}
              {Array.from({ length: huecos }, (_, i) => (
                <span key={`h${String(i)}`} aria-hidden />
              ))}
              {lectura.data.dias.map(({ dia, estado }) => {
                const [como, Suyo] = SE_VE[estado] ?? [
                  estado === 'cerrado'
                    ? 'bg-borde/60 text-texto-suave'
                    : estado === 'hoy'
                      ? 'bg-fondo text-texto'
                      : 'border border-dashed border-borde-fuerte/70 text-texto-suave',
                  null,
                ];
                const sePuede = estado !== 'por_llegar' && estado !== 'antes';
                return (
                  <button
                    key={dia}
                    type="button"
                    disabled={!sePuede}
                    aria-pressed={dia === elegido}
                    aria-label={`${enTexto(dia, { day: 'numeric', month: 'long' })}: ${NOMBRE_DEL_ESTADO_DEL_DIA[estado]}`}
                    onClick={() => {
                      setElegido(dia);
                    }}
                    className={clases(
                      'relative flex aspect-square min-w-0 flex-col justify-between rounded-[12px] p-[6px] text-left lg:aspect-auto lg:h-[74px] lg:rounded-[16px] lg:p-[10px]',
                      como,
                      dia === elegido && 'outline-[3px] outline-offset-[1px] outline-[#0f8b8d]',
                      dia === elegido && 'outline',
                    )}
                  >
                    <b className="text-[0.875rem] font-extrabold leading-none lg:text-[1rem]">
                      {Number(dia.slice(8))}
                    </b>
                    {Suyo !== null && (
                      <span className="self-end">
                        <Suyo size={16} />
                      </span>
                    )}
                    {estado === 'cerrado' && (
                      <span className="self-end text-[0.75rem] font-bold max-lg:hidden">
                        Cerrado
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <div className="mt-[14px] flex flex-wrap gap-[8px]">
            <PastillaDelAppcc tono="bien" icono={<IconoHecho size={14} />}>
              Todo hecho
            </PastillaDelAppcc>
            <PastillaDelAppcc tono="ojo" icono={<IconoReloj size={14} />}>
              Hecho tarde
            </PastillaDelAppcc>
            <PastillaDelAppcc tono="malSuave" icono={<IconoAtencion size={14} />}>
              Con un problema
            </PastillaDelAppcc>
            <PastillaDelAppcc tono="mal" icono={<IconoCerrar size={14} />}>
              No registrado
            </PastillaDelAppcc>
          </div>
        </section>
        <ElDia
          key={elegido}
          dia={elegido}
          equipos={datos.equipos}
          zonaHoraria={datos.plan?.zonaHoraria ?? 'Europe/Madrid'}
        />
      </div>
    </div>
  );
}

function Mover({
  etiqueta,
  apagada = false,
  alPulsar,
  children,
}: {
  readonly etiqueta: string;
  readonly apagada?: boolean;
  readonly alPulsar: () => void;
  readonly children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      disabled={apagada}
      onClick={alPulsar}
      className="grid size-toque place-items-center rounded-redondo hover:bg-fondo disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function ElDia({
  dia,
  equipos,
  zonaHoraria,
}: {
  readonly dia: string;
  readonly equipos: AppccDeHoy['equipos'];
  readonly zonaHoraria: string;
}) {
  const lectura = usarLectura<AppccDelDia>('appcc_del_dia', { dia });
  const [corrigiendo, setCorrigiendo] = useState<RegistroDelDia | null>(null);
  const d = lectura.data;
  const titulo = enTexto(dia, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  if (lectura.isError) {
    return (
      <Aviso tono="mal" titulo="No se ha podido leer ese día">
        Prueba otra vez dentro de un momento.
      </Aviso>
    );
  }
  const de = (...que: readonly RegistroDelDia['que'][]) =>
    d?.registros.filter((r) => que.includes(r.que)) ?? [];
  return (
    <section
      aria-label={titulo}
      className="overflow-hidden rounded-[20px] border border-borde bg-superficie [box-shadow:var(--sombra-tarjeta)] [&>*+*]:border-t [&>*+*]:border-borde"
    >
      <header className="px-[14px] py-[13px]">
        <h2 className="text-[1.0625rem] font-extrabold">{titulo}</h2>
        {d !== undefined && (
          <p className="text-[0.84375rem] text-texto-suave">
            {String(d.registros.length)} {d.registros.length === 1 ? 'registro' : 'registros'}
            {d.problemas.length > 0 &&
              ` · ${String(d.problemas.length)} ${d.problemas.length === 1 ? 'problema' : 'problemas'}`}
          </p>
        )}
      </header>
      {d === undefined ? (
        <div className="p-e4">
          <Cargando que="el día" />
        </div>
      ) : (
        <>
          {d.problemas.map((p) => (
            <div key={p.id} className="[&>*+*]:border-t [&>*+*]:border-borde">
              <LosPasosDelProblema problema={p} datos={{ equipos }} />
              <LasFotos fotos={p.fotos} de={p.titulo} />
            </div>
          ))}
          <Grupo titulo="Temperaturas" registros={de('temperatura')} alCorregir={setCorrigiendo} />
          <Grupo titulo="Limpieza y plagas" registros={de('vistazo')} />
          <Grupo titulo="Limpieza por zonas" registros={de('limpieza')} />
          <Grupo
            titulo="Pedidos"
            registros={de('genero', 'sin_revisar')}
            alCorregir={setCorrigiendo}
          />
          <Grupo titulo="Aceite" registros={de('aceite')} />
          {(d.procesos ?? []).map((p) => (
            <UnProcesoDelDia key={p.id} proceso={p} />
          ))}
          <LasEtiquetas etiquetas={d.etiquetas ?? []} zonaHoraria={zonaHoraria} />
          {d.faltan.map((f) => (
            <FilaDelControl
              key={f}
              tipo={
                f.startsWith('Temperaturas') ? 'frio' : f.startsWith('Aceite') ? 'aceite' : 'limpio'
              }
              titulo={f}
              debajo={d.estado === 'hoy' ? 'Por hacer' : 'No registrado'}
              aLaDerecha={
                d.estado === 'hoy' ? undefined : (
                  <span className="text-mal">
                    <IconoCerrar size={22} />
                  </span>
                )
              }
            />
          ))}
          {de('no_se_abre', 'cierre').map((r) => (
            <FilaDelControl
              key={r.id}
              tipo={TIPO_DE_LO_APUNTADO[r.que]}
              titulo={r.que === 'cierre' ? 'Día cerrado' : 'No se abrió'}
              aLaDerecha={<QuienYCuando hizo={r} />}
            />
          ))}
          {d.registros.length +
            d.faltan.length +
            d.problemas.length +
            (d.procesos ?? []).length +
            (d.etiquetas ?? []).length ===
            0 && (
            <p className="px-[14px] py-[18px] text-secundario text-texto-suave">
              {d.estado === 'cerrado' ? 'Ese día no se abre.' : 'Todavía no hay nada apuntado.'}
            </p>
          )}
        </>
      )}
      {corrigiendo !== null && (
        <Corregir
          registro={corrigiendo}
          alCerrar={() => {
            setCorrigiendo(null);
          }}
        />
      )}
    </section>
  );
}

function LasFotos({ fotos, de }: { readonly fotos: readonly string[]; readonly de: string }) {
  if (fotos.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-[8px] px-[14px] py-[10px]">
      {fotos.map((f, i) => (
        <a key={f} href={f} target="_blank" rel="noreferrer">
          <img
            src={f}
            alt={`Foto ${String(i + 1)} de ${de}`}
            className="size-[72px] rounded-[12px] object-cover"
          />
        </a>
      ))}
    </div>
  );
}

/** Lo que se dice de un registro suelto. */
function loQueDice(r: RegistroDelDia): string {
  if (r.que === 'sin_revisar') return 'Sin revisar';
  if (r.que === 'aceite') {
    return r.aceite === 'cambiado'
      ? 'Cambiado'
      : r.aceite === 'medido'
        ? `Medido: ${String(r.polares ?? '').replace('.', ',')} % de compuestos polares`
        : 'Sigue bien';
  }
  const base = r.grados === null ? (r.bien ? 'Bien' : 'Mal') : enGrados(r.grados);
  const limite = r.limite === null || r.grados === null ? '' : ` · límite ${enGrados(r.limite)}`;
  if (r.corregidoPor !== null) return `${base}${limite} · corregido después`;
  return `${base}${limite}${r.corrige === null ? '' : ` · corrección: ${r.nota ?? ''}`}`;
}

/** Los registros de lo mismo, juntos: una línea, y cada uno al abrirla. */
function Grupo({
  titulo,
  registros,
  alCorregir,
}: {
  readonly titulo: string;
  readonly registros: readonly RegistroDelDia[];
  readonly alCorregir?: (r: RegistroDelDia) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const ultimo = registros.at(-1);
  if (ultimo === undefined) return null;
  const cuentan = registros.filter((r) => r.corregidoPor === null && r.que !== 'sin_revisar');
  const mal = cuentan.filter((r) => !r.bien).length;
  const sinRevisar = registros.filter((r) => r.que === 'sin_revisar').length;
  const dice = [
    ...(cuentan.length === 0
      ? []
      : [
          mal === 0
            ? cuentan.length === 1
              ? 'Bien'
              : `${String(cuentan.length)}, todo bien`
            : `${String(cuentan.length)}, ${String(mal)} mal`,
        ]),
    ...(sinRevisar === 0 ? [] : [`${String(sinRevisar)} sin revisar`]),
  ].join(' · ');
  return (
    <div>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => {
          setAbierto(!abierto);
        }}
        className="flex w-full items-center pr-[12px] text-left hover:bg-fondo/60"
      >
        <span className="min-w-0 flex-1">
          <FilaDelControl
            tipo={TIPO_DE_LO_APUNTADO[ultimo.que]}
            titulo={titulo}
            debajo={dice}
            aLaDerecha={<QuienYCuando hizo={ultimo} />}
          />
        </span>
        <IconoFlechaAbajo
          size={18}
          className={clases('shrink-0 text-texto-tenue', abierto && 'rotate-180')}
        />
      </button>
      {abierto && (
        <ul className="bg-fondo/60 px-[14px] pb-[8px]">
          {registros.map((r) => (
            <li
              key={r.id}
              className="flex items-center gap-[10px] border-t border-borde py-[8px] text-secundario"
            >
              <span className="min-w-0 flex-1">
                <b className="block font-semibold">{r.de === '' ? titulo : r.de}</b>
                <span
                  className={clases('text-texto-suave', r.corregidoPor !== null && 'line-through')}
                >
                  {loQueDice(r)}
                </span>
                <LasFotos fotos={r.fotos} de={r.de} />
              </span>
              <QuienYCuando hizo={r} />
              {alCorregir !== undefined && r.corregidoPor === null && r.grados !== null && (
                <button
                  type="button"
                  aria-label={`Corregir ${r.de}`}
                  onClick={() => {
                    alCorregir(r);
                  }}
                  className="min-h-toque px-[4px] font-bold underline-offset-4 hover:underline"
                >
                  Corregir
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Lo que se enfrió, se recalentó o se descongeló, con lo que marcaba y lo que tardó. */
function UnProcesoDelDia({ proceso: p }: { readonly proceso: UnProceso }) {
  const fin = p.fin;
  return (
    <FilaDelControl
      tipo={fin?.como === 'mal' ? 'mal' : TIPO_DEL_PROCESO[p.que]}
      titulo={elProcesoSeLlama(p)}
      debajo={
        fin === null
          ? `Empezó a las ${p.hora} y sigue en marcha`
          : fin.como === 'quitado'
            ? 'Se empezó por error y se quitó'
            : [
                ...(fin.grados === null ? [] : [enGrados(fin.grados)]),
                `en ${cuantoTiempo(fin.minutos)}`,
                ...(fin.como === 'mal' ? ['no llegó a tiempo'] : []),
              ].join(' · ')
      }
      aLaDerecha={
        <QuienYCuando
          hizo={{
            personaId: fin?.personaId ?? p.personaId,
            quien: fin?.quien ?? p.quien,
            hora: fin?.hora ?? p.hora,
            tarde: false,
          }}
        />
      }
    />
  );
}

/** Lo etiquetado ese día: una línea, y cada una al abrirla. */
function LasEtiquetas({
  etiquetas,
  zonaHoraria,
}: {
  readonly etiquetas: readonly UnaEtiqueta[];
  readonly zonaHoraria: string;
}) {
  const [viendo, setViendo] = useState<UnaEtiqueta | null>(null);
  const [abierto, setAbierto] = useState(false);
  const ultima = etiquetas.at(-1);
  if (ultima === undefined) return null;
  return (
    <div>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => {
          setAbierto(!abierto);
        }}
        className="flex w-full items-center pr-[12px] text-left hover:bg-fondo/60"
      >
        <span className="min-w-0 flex-1">
          <FilaDelControl
            tipo="etiqueta"
            titulo={`${String(etiquetas.length)} ${etiquetas.length === 1 ? 'etiqueta' : 'etiquetas'}`}
            debajo={[...new Set(etiquetas.map((e) => e.nombre))].join(', ')}
            aLaDerecha={<QuienYCuando hizo={{ ...ultima, tarde: false }} />}
          />
        </span>
        <IconoFlechaAbajo
          size={18}
          className={clases('shrink-0 text-texto-tenue', abierto && 'rotate-180')}
        />
      </button>
      {abierto && (
        <ul className="bg-fondo/60 px-[14px] pb-[8px]">
          {etiquetas.map((e) => (
            <li key={e.id} className="border-t border-borde">
              <button
                type="button"
                onClick={() => {
                  setViendo(e);
                }}
                className="flex min-h-toque w-full items-center gap-[10px] py-[8px] text-left text-secundario"
              >
                <span className="min-w-0 flex-1">
                  <b className="block font-semibold">{e.nombre}</b>
                  <span className="text-texto-suave">
                    {NOMBRE_DE_LA_ETIQUETA[e.tipo]} · hasta el{' '}
                    {diaDeLaPegatina(fechaOperativa(e.caducaEl))} · lote {e.codigo}
                  </span>
                </span>
                <QuienYCuando hizo={{ ...e, tarde: false }} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {viendo !== null && (
        <VerLaEtiqueta
          etiqueta={viendo}
          zonaHoraria={zonaHoraria}
          alCerrar={() => {
            setViendo(null);
          }}
        />
      )}
    </div>
  );
}

/** Corregir un número mal puesto: se apunta otro, y el de antes se sigue viendo. */
function Corregir({
  registro,
  alCerrar,
}: {
  readonly registro: RegistroDelDia;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [escrito, setEscrito] = useState('');
  const [motivo, setMotivo] = useState('');
  const grados = losGrados(escrito);
  return (
    <PantallaDeUnTiron
      nombre="Corregir"
      paso={[1, 1]}
      titulo={`Corregir ${registro.de}`}
      guia={`Se apuntó ${registro.grados === null ? '' : enGrados(registro.grados)}. Las dos se siguen viendo.`}
      alCerrar={alCerrar}
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={grados === null || motivo.trim() === ''}
          onClick={() => {
            void (async () => {
              const hecho = await hacer(
                'corregir_en_el_appcc',
                {
                  registro_id: registro.id,
                  grados,
                  motivo: motivo.trim(),
                  problema_id: crypto.randomUUID(),
                },
                `APPCC · Corregir ${registro.de}`,
              );
              if (hecho !== null) alCerrar();
            })();
          }}
        >
          Guardar la corrección
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <VisorYTeclado
        titulo={registro.de}
        limite={registro.limite}
        escrito={escrito}
        bajoCero={(registro.limite ?? 0) < 0}
        alEscribir={setEscrito}
      />
      <input
        aria-label="Por qué se corrige"
        placeholder="Por qué se corrige"
        maxLength={280}
        value={motivo}
        onChange={(e) => {
          setMotivo(e.currentTarget.value);
        }}
        className="min-h-[52px] w-full rounded-[18px] border-2 border-borde bg-superficie px-[14px] text-cuerpo"
      />
      <Nota>Lo apuntado no se borra. Quien lo lea verá el número de antes y el de ahora.</Nota>
    </PantallaDeUnTiron>
  );
}
