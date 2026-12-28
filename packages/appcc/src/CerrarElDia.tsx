import { useState } from 'react';
import { PARA_DEJARLO_PARA_MANANA } from '@estook/dominio';
import { clases, ErrorEnCristiano } from '@estook/ui';
import { IconoHecho, IconoLuna, IconoTermometro } from '@estook/iconos';
import type { AppccDeHoy, Problema } from './contrato.ts';
import {
  comoVaElDia,
  conSusMotivos,
  deQuienEs,
  losAbiertos,
  loQueLeFalta,
  loQueSeManda,
  type Motivos,
} from './comoSeDice.ts';
import {
  BotonDelAppcc,
  FilaDelControl,
  Momento,
  Nota,
  PantallaDeUnTiron,
  Porque,
  TarjetaDeFilas,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from './puerta.tsx';

/**
 * Cerrar el día (0236, lámina 15). **El día se cierra siempre; el problema, no**: sigue abierto con su
 * motivo y mañana sale el primero. Lo que no se hizo queda «No registrado».
 */

/** Lo de dentro, igual aquí y en el paso del cierre de caja. */
export function LoDelCierre({
  datos,
  motivos,
  alPonerMotivo,
  alResolver,
}: {
  readonly datos: AppccDeHoy;
  readonly motivos: Motivos;
  readonly alPonerMotivo: (problemaId: string, motivo: string) => void;
  readonly alResolver: (problema: Problema) => void;
}) {
  const abiertos = losAbiertos(datos);
  const porHacer = datos.tareas.filter((t) => !t.hecha);
  const porRevisar = datos.pedidos.filter((p) => p.estado === 'por_revisar');
  const nombreDe = (t: (typeof porHacer)[number]) =>
    t.tipo === 'vistazo'
      ? 'Limpieza y plagas'
      : t.tipo === 'temperaturas'
        ? t.sitio === 'barra'
          ? 'Temperaturas de la barra'
          : 'Temperaturas'
        : t.tipo === 'aceite'
          ? `Aceite: ${datos.cocina?.freidoras.find((f) => f.id === t.freidoraId)?.nombre ?? 'freidora'}`
          : (datos.zonas.find((z) => z.id === t.zonaId)?.nombre ?? 'Limpieza');
  return (
    <>
      {abiertos.map((p) => (
        <section key={p.id} className="flex flex-col gap-[14px]">
          <TarjetaDeFilas resaltada>
            <FilaDelControl tipo="mal" titulo={p.titulo} debajo={loQueLeFalta(p)} />
            <div className="px-[14px] py-[10px]">
              <BotonDelAppcc
                tono="verde"
                medio
                icono={
                  p.deQue === 'equipo' ? <IconoTermometro size={20} /> : <IconoHecho size={20} />
                }
                onClick={() => {
                  alResolver(p);
                }}
              >
                {p.deQue === 'equipo' ? 'Medir ahora' : 'Ya está resuelto'}
              </BotonDelAppcc>
            </div>
          </TarjetaDeFilas>
          <Momento icono={<IconoLuna size={20} />} titulo="O dejarlo para mañana" />
          <ElMotivo
            nombre={deQuienEs(p, datos)}
            deEquipo={p.deQue === 'equipo'}
            motivo={motivos[p.id]}
            alPoner={(m) => {
              alPonerMotivo(p.id, m);
            }}
          />
        </section>
      ))}
      {abiertos.length > 0 && (
        <Porque titulo="El problema sigue abierto y sale mañana el primero">
          <span>El día se cierra igual. Quien abra lo ve arriba, con lo que se dejó dicho.</span>
        </Porque>
      )}
      {(porHacer.length > 0 || porRevisar.length > 0) && (
        <TarjetaDeFilas>
          {porHacer.map((t) => (
            <FilaDelControl
              key={t.clave}
              tipo={t.tipo === 'temperaturas' ? 'frio' : t.tipo === 'aceite' ? 'aceite' : 'limpio'}
              titulo={nombreDe(t)}
              debajo="Sin hacer. Queda «No registrado»"
            />
          ))}
          {porRevisar.map((p) => (
            <FilaDelControl
              key={p.clave}
              tipo="genero"
              titulo={`Pedido de ${p.proveedor}`}
              debajo="Sin revisar"
            />
          ))}
        </TarjetaDeFilas>
      )}
      {abiertos.length + porHacer.length + porRevisar.length === 0 && (
        <TarjetaDeFilas>
          <FilaDelControl tipo="bien" titulo="Todo hecho" debajo="No queda nada pendiente" />
        </TarjetaDeFilas>
      )}
    </>
  );
}

function ElMotivo({
  nombre,
  deEquipo,
  motivo,
  alPoner,
}: {
  readonly nombre: string;
  readonly deEquipo: boolean;
  readonly motivo: string | undefined;
  readonly alPoner: (motivo: string) => void;
}) {
  const listos: readonly string[] = deEquipo ? PARA_DEJARLO_PARA_MANANA : [];
  const [otro, setOtro] = useState(!deEquipo);
  const chip = (elegido: boolean) =>
    clases(
      'min-h-[48px] rounded-redondo px-[16px] text-[0.90625rem] font-bold',
      elegido
        ? 'bg-[linear-gradient(180deg,#14a0a2,#0a6163)] text-white'
        : 'border border-borde-fuerte/60 bg-superficie',
    );
  return (
    <div className="flex flex-col gap-[10px]">
      {deEquipo && (
        <div
          role="radiogroup"
          aria-label={`Por qué se deja: ${nombre}`}
          className="flex flex-wrap gap-[8px]"
        >
          {listos.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={!otro && motivo === m}
              className={chip(!otro && motivo === m)}
              onClick={() => {
                setOtro(false);
                alPoner(m);
              }}
            >
              {m}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={otro}
            className={chip(otro)}
            onClick={() => {
              setOtro(true);
              alPoner('');
            }}
          >
            Otro motivo
          </button>
        </div>
      )}
      {otro && (
        <input
          aria-label={`Motivo: ${nombre}`}
          placeholder="Por qué se deja para mañana"
          maxLength={280}
          value={motivo ?? ''}
          onChange={(e) => {
            alPoner(e.currentTarget.value);
          }}
          className="min-h-[52px] w-full rounded-[18px] border-2 border-borde bg-superficie px-[14px] text-cuerpo"
        />
      )}
    </div>
  );
}

export function CerrarElDia({
  datos,
  alResolver,
  alCerrar,
}: {
  readonly datos: AppccDeHoy;
  readonly alResolver: (problema: Problema) => void;
  readonly alCerrar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [motivos, setMotivos] = useState<Motivos>({});
  const { hechos, de } = comoVaElDia(datos);
  return (
    <PantallaDeUnTiron
      nombre="APPCC del día"
      paso={[1, 1]}
      titulo="APPCC del día"
      guia={`${String(hechos)} de ${String(de)} hechos.`}
      alCerrar={alCerrar}
      pie={
        <BotonDelAppcc
          alto
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={!conSusMotivos(datos, motivos)}
          onClick={() => {
            void (async () => {
              const hecho = await hacer(
                'cerrar_el_appcc',
                loQueSeManda(datos, motivos),
                'APPCC · Cerrar el día',
              );
              if (hecho !== null) alCerrar();
            })();
          }}
        >
          Cerrar el día
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <LoDelCierre
        datos={datos}
        motivos={motivos}
        alPonerMotivo={(id, motivo) => {
          setMotivos({ ...motivos, [id]: motivo });
        }}
        alResolver={alResolver}
      />
    </PantallaDeUnTiron>
  );
}

/** Dar por resuelto lo que no se mide: se dice qué se hizo. Solo quien lleva el APPCC. */
export function DarPorResuelto({
  problema,
  alAcabar,
}: {
  readonly problema: Problema;
  readonly alAcabar: () => void;
}) {
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [queSeHizo, setQueSeHizo] = useState('');
  return (
    <PantallaDeUnTiron
      nombre="Ya está resuelto"
      paso={[1, 1]}
      titulo="¿Cómo se ha resuelto?"
      guia={problema.titulo}
      alCerrar={alAcabar}
      pie={
        <BotonDelAppcc
          alto
          tono="verde"
          icono={<IconoHecho size={26} />}
          cargando={haciendo}
          disabled={queSeHizo.trim() === ''}
          onClick={() => {
            void (async () => {
              const hecho = await hacer(
                'resolver_el_problema',
                { problema_id: problema.id, que_se_hizo: queSeHizo.trim() },
                `APPCC · ${problema.titulo}, resuelto`,
              );
              if (hecho !== null) alAcabar();
            })();
          }}
        >
          Guardar
        </BotonDelAppcc>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      <textarea
        aria-label="Qué se ha hecho"
        placeholder="Qué se ha hecho"
        value={queSeHizo}
        maxLength={280}
        rows={3}
        onChange={(e) => {
          setQueSeHizo(e.currentTarget.value);
        }}
        className="w-full rounded-[18px] border-2 border-borde bg-superficie px-[14px] py-[12px] text-cuerpo"
      />
      <Nota>Queda apuntado a tu nombre, con la hora.</Nota>
    </PantallaDeUnTiron>
  );
}
