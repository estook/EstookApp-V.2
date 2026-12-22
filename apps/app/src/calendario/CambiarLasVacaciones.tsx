import { useState, type ReactNode } from 'react';
import { Boton, Campo, ErrorEnCristiano, Hoja } from '@estook/ui';
import {
  IconoBaja,
  IconoBien,
  IconoBorrar,
  IconoCalendario,
  IconoDevolver,
  IconoEnviar,
  IconoEsperando,
  IconoHecho,
} from '@estook/iconos';
import { diasDeVacaciones } from '@estook/dominio';
import { usarComando } from '../ganchos/usarComando.ts';
import { AntesYDespues, OpcionDeHoja } from '../piezas/deColor.tsx';
import type { UnaDelEquipo } from './contrato.ts';
import { cuantosDias, cuantosHay, deTalATal, elDiaDespues, enCorto } from './comoSeDicen.ts';
import { Placa } from './piezasDeVacaciones.tsx';

type Hecho = 'propuesto' | 'cambiadas' | 'anuladas' | 'baja' | 'dejado';

/**
 * Unas vacaciones ya aprobadas: **cambiar las fechas, está de baja o anularlas** (0204).
 *
 * Unas vacaciones se fijan de común acuerdo (Estatuto, art. 38.2), y por eso nada se mueve solo: si no
 * se ha hablado, se le propone a la persona y siguen las de ahora hasta que conteste. Con «Ya lo hemos
 * hablado», cambian en el momento y le llega el aviso. La baja no pide su acuerdo: recupera los días
 * que coinciden (art. 38.3). Si ya ha empezado, los días disfrutados no se tocan.
 */
export function CambiarLasVacaciones({
  vacaciones: v,
  hoy,
  alCerrar,
  alHecho,
}: {
  readonly vacaciones: UnaDelEquipo;
  readonly hoy: string;
  readonly alCerrar: () => void;
  /** Ya está hecho: se vuelve a leer. La hoja sigue abierta y dice cómo ha quedado. */
  readonly alHecho: () => void;
}) {
  const empezadas = v.desde <= hoy;
  const nombre = `${v.nombre} ${v.apellidos ?? ''}`.trim();
  const ultimoDia = v.hasta === hoy;
  // Lo que todavía se puede mover: enteras, o desde mañana si ya ha empezado.
  const primeroQueSeMueve = empezadas ? elDiaDespues(hoy) : v.desde;
  const seMueven = ultimoDia ? 0 : diasDeVacaciones(primeroQueSeMueve, v.hasta, v.libra);

  const [paso, setPaso] = useState<'elige' | 'fechas' | 'baja' | 'anular'>('elige');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [deBaja, setDeBaja] = useState(empezadas ? hoy : v.desde);
  const [hablado, setHablado] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const cambiar = usarComando<{ readonly hecho: Hecho }>('cambiar_vacaciones');

  const fechasBien = desde !== '' && hasta !== '' && hasta >= desde && desde > hoy;
  const diasNuevos = fechasBien ? diasDeVacaciones(desde, hasta, v.libra) : 0;
  const bajaBien = deBaja >= v.desde && deBaja <= v.hasta;
  const recupera =
    paso === 'baja' ? (bajaBien ? diasDeVacaciones(deBaja, v.hasta, v.libra) : 0) : seMueven;

  async function guardar(que: 'fechas' | 'anular' | 'baja') {
    const respuesta = await cambiar.ejecutar({
      solicitud_id: v.id,
      que,
      ...(que === 'fechas' ? { desde, hasta } : {}),
      ...(que === 'baja' ? { desde: deBaja } : { de_acuerdo: hablado }),
      ...(que !== 'baja' && !hablado && motivo.trim() !== '' ? { motivo: motivo.trim() } : {}),
    });
    if (respuesta === null) return;
    setHecho(respuesta.datos.hecho);
    alHecho();
  }

  if (hecho !== null) {
    const fin = {
      propuesto: ['Enviado', `${v.nombre} lo tiene en su móvil. Está en «En negociación».`],
      cambiadas: ['Fechas cambiadas', `Ya salen en Turnos. ${v.nombre} tiene el aviso.`],
      baja: ['Guardado', `${v.nombre} recupera ${cuantosDias(recupera)}. Turnos ya lo sabe.`],
      anuladas: [
        'Vacaciones anuladas',
        `${v.nombre} recupera ${cuantosDias(recupera)}. Turnos ya lo sabe.`,
      ],
      dejado: ['Hecho', 'Siguen las de ahora.'],
    }[hecho];
    const Dibujo = hecho === 'propuesto' ? IconoEsperando : IconoBien;
    return (
      <Hoja
        abierta
        ajustada
        estrecha
        alCerrar={alCerrar}
        titulo={fin[0] ?? ''}
        pie={
          <Boton ancho tono="principal" onClick={alCerrar}>
            Hecho
          </Boton>
        }
      >
        <p
          role="status"
          className={`mt-e3 flex items-center gap-e3 rounded-[18px] p-e4 leading-snug ${
            hecho === 'propuesto'
              ? 'bg-info-suave [&>svg]:text-info'
              : 'bg-bien-suave [&>svg]:text-bien'
          }`}
        >
          <Dibujo size={26} aria-hidden className="shrink-0" />
          {fin[1]}
        </p>
      </Hoja>
    );
  }

  const placa = (
    <Placa
      sola
      nombre={nombre}
      personaId={v.personaId}
      titulo={deTalATal(v.desde, v.hasta)}
      debajo={`${nombre} · ${cuantosDias(v.dias)}${empezadas ? ' · está de vacaciones' : ''}`}
    />
  );
  const volver = () => {
    setPaso('elige');
  };
  const fallo = cambiar.error === null ? null : <ErrorEnCristiano error={cambiar.error} />;

  if (paso === 'elige') {
    return (
      <Hoja abierta ajustada estrecha alCerrar={alCerrar} titulo="Vacaciones aprobadas">
        <div className="flex flex-col gap-[10px] pt-e3">
          {placa}
          {!ultimoDia && (
            <OpcionDeHoja
              de="vacaciones"
              icono={<IconoCalendario size={21} />}
              titulo="Cambiar las fechas"
              debajo={empezadas ? 'De los días que le quedan' : 'Otros días, con su acuerdo'}
              alPulsar={() => {
                setPaso('fechas');
              }}
            />
          )}
          <OpcionDeHoja
            de="incidencias"
            icono={<IconoBaja size={21} />}
            titulo="Está de baja"
            debajo="Recupera los días para más adelante"
            alPulsar={() => {
              setPaso('baja');
            }}
          />
          {!ultimoDia && (
            <OpcionDeHoja
              de="horas"
              icono={<IconoBorrar size={21} />}
              titulo="Anularlas"
              debajo="Vuelve a trabajar esos días"
              alPulsar={() => {
                setPaso('anular');
              }}
            />
          )}
        </div>
      </Hoja>
    );
  }

  if (paso === 'baja') {
    const disfrutados =
      bajaBien && deBaja > v.desde
        ? diasDeVacaciones(v.desde, elDiaDespues(deBaja, -1), v.libra)
        : 0;
    return (
      <Hoja
        abierta
        ajustada
        estrecha
        alCerrar={alCerrar}
        alVolver={volver}
        titulo={`${v.nombre} está de baja`}
        pie={
          <Pie frase={`El motivo solo lo ven ${v.nombre} y quien lleva sus vacaciones.`}>
            <Boton
              ancho
              tono="principal"
              icono={<IconoHecho size={18} />}
              disabled={!bajaBien || cambiar.ejecutando}
              cargando={cambiar.ejecutando}
              textoCargando="Guardando"
              onClick={() => {
                void guardar('baja');
              }}
            >
              Guardar
            </Boton>
          </Pie>
        }
      >
        <div className="flex flex-col gap-e4 pt-e3">
          {fallo}
          <Campo
            etiqueta="Desde qué día"
            tipo="fecha"
            min={v.desde}
            max={v.hasta}
            value={deBaja}
            {...(bajaBien
              ? {}
              : {
                  error: `Un día entre el ${enCorto(v.desde, v.desde)} y el ${enCorto(v.hasta, v.hasta)}.`,
                })}
            onChange={(e) => {
              setDeBaja(e.currentTarget.value);
            }}
          />
          {bajaBien && (
            <AntesYDespues
              de="contrato"
              antes={{
                que: 'Ya disfrutados',
                valor: disfrutados === 0 ? 'Ninguno' : cuantosDias(disfrutados),
                debajo:
                  deBaja === v.desde
                    ? 'La baja las coge enteras'
                    : enCorto(v.desde, elDiaDespues(deBaja, -1)),
              }}
              despues={{
                que: 'Recupera',
                valor: cuantosDias(recupera),
                debajo: 'Para más adelante',
              }}
            />
          )}
        </div>
      </Hoja>
    );
  }

  const siHablado = (
    <>
      <label className="flex cursor-pointer items-center gap-e3 rounded-[18px] border border-borde bg-superficie p-e4 leading-snug">
        <input
          type="checkbox"
          checked={hablado}
          onChange={(e) => {
            setHablado(e.currentTarget.checked);
          }}
          className="size-6 shrink-0 accent-[var(--base-contrato)]"
        />
        <span>Ya lo hemos hablado y {v.nombre} está de acuerdo</span>
      </label>
      {!hablado && (
        <Campo
          etiqueta="Por qué (opcional)"
          value={motivo}
          maxLength={300}
          placeholder="Esa semana son las fiestas"
          onChange={(e) => {
            setMotivo(e.currentTarget.value);
          }}
        />
      )}
    </>
  );

  if (paso === 'anular') {
    return (
      <Hoja
        abierta
        ajustada
        estrecha
        alCerrar={alCerrar}
        alVolver={volver}
        titulo={`Anular las de ${v.nombre}`}
        pie={
          <Pie
            frase={
              hablado
                ? `Se anulan ya, y a ${v.nombre} le llega el aviso.`
                : 'Hasta que diga que sí, siguen aprobadas.'
            }
          >
            <Boton
              ancho
              tono="principal"
              icono={hablado ? <IconoBorrar size={18} /> : <IconoEnviar size={18} />}
              disabled={cambiar.ejecutando}
              cargando={cambiar.ejecutando}
              textoCargando="Guardando"
              onClick={() => {
                void guardar('anular');
              }}
            >
              {hablado ? 'Anularlas' : `Pedírselo a ${v.nombre}`}
            </Boton>
          </Pie>
        }
      >
        <div className="flex flex-col gap-e3 pt-e3">
          {fallo}
          {placa}
          <p className="flex items-center gap-e3 rounded-[18px] bg-info-suave px-e4 py-e3">
            <IconoDevolver size={22} aria-hidden className="shrink-0 text-info" />
            <span>
              Le vuelven <b>{cuantosDias(seMueven)}</b> para pedirlos otra vez.
            </span>
          </p>
          {siHablado}
        </div>
      </Hoja>
    );
  }

  return (
    <Hoja
      abierta
      ajustada
      estrecha
      alCerrar={alCerrar}
      alVolver={volver}
      titulo={`Cambiar las de ${v.nombre}`}
      pie={
        <Pie
          frase={
            hablado
              ? `Cambian ya, y a ${v.nombre} le llega el aviso.`
              : 'Hasta que diga que sí, siguen las de ahora.'
          }
        >
          <Boton
            ancho
            tono="principal"
            icono={hablado ? <IconoHecho size={18} /> : <IconoEnviar size={18} />}
            disabled={!fechasBien || diasNuevos === 0 || cambiar.ejecutando}
            cargando={cambiar.ejecutando}
            textoCargando="Guardando"
            onClick={() => {
              void guardar('fechas');
            }}
          >
            {hablado ? 'Cambiar las fechas' : `Proponérselo a ${v.nombre}`}
          </Boton>
        </Pie>
      }
    >
      <div className="flex flex-col gap-e4 pt-e3">
        {fallo}
        <div className="grid grid-cols-2 gap-e3">
          <Campo
            etiqueta="El primer día"
            tipo="fecha"
            min={elDiaDespues(hoy)}
            value={desde}
            onChange={(e) => {
              const valor = e.currentTarget.value;
              setDesde(valor);
              // Los mismos días, desde la fecha nueva: es lo que se quiere casi siempre.
              if (valor !== '' && (hasta === '' || hasta < valor)) {
                const cuantos = cuantosHay(primeroQueSeMueve, v.hasta);
                setHasta(elDiaDespues(valor, cuantos));
              }
            }}
          />
          <Campo
            etiqueta="El último día"
            tipo="fecha"
            min={desde === '' ? elDiaDespues(hoy) : desde}
            value={hasta}
            onChange={(e) => {
              setHasta(e.currentTarget.value);
            }}
          />
        </div>
        <AntesYDespues
          antes={{
            que: 'Ahora',
            valor: enCorto(primeroQueSeMueve, v.hasta),
            debajo: cuantosDias(seMueven),
          }}
          despues={{
            que: 'Pasan a',
            valor: fechasBien ? enCorto(desde, hasta) : 'Elige las fechas',
            debajo: fechasBien ? cuantosDias(diasNuevos) : 'De mañana en adelante',
          }}
        />
        {siHablado}
      </div>
    </Hoja>
  );
}

function Pie({ frase, children }: { readonly frase: string; readonly children: ReactNode }) {
  return (
    <div className="flex flex-col gap-e2">
      {children}
      <p className="text-center text-secundario text-texto-suave">{frase}</p>
    </div>
  );
}
