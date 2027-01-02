import { useState, type CSSProperties } from 'react';
import { enDinero, type PeriodoDelServicio } from '@estook/dominio';
import { puedeVer } from '@estook/permisos';
import { IconoParaLlevar } from '@estook/iconos';
import { Aviso, Boton, Cargando, LogoDePlataforma, clases } from '@estook/ui';
import { usarElPeriodoDeNegocio } from '../ganchos/usarElPeriodoDeNegocio.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { elPeriodoEnCorto } from '../negocio/elPeriodo.ts';
import { Carril, Cuenta, LosMandos, Pagina } from '../negocio/piezas.tsx';
import { NoEsTuyo } from '../piezas/NoEsTuyo.tsx';
import { entero, euros } from '../panel/elPanel/piezas.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { EnlaceAAjustes } from './LoVendido.tsx';

/**
 * **Servicio › Delivery** (0240, con su maqueta aprobada el 28-dic): qué ha entrado por Uber Eats, Glovo y para
 * llevar, cuánto llega de verdad de cada uno y cómo va cada pedido. Se aceptan y se marcan en Estook TPV: aquí
 * se consultan.
 */
type Canal = 'uber_eats' | 'glovo' | 'para_llevar';

interface UnCanal {
  readonly canal: Canal;
  readonly conectado: boolean;
  readonly cerradaHasta: string | null;
  /** En pausa hasta que la abra el local (0265). Una API de antes no lo dice. */
  readonly cerradaSinFin?: boolean;
  readonly pedidos: number;
  readonly vendido: number;
  readonly seLlevan: number;
  readonly teLlega: number;
  readonly minutos: number | null;
  readonly cancelados: number;
}
interface UnPedido {
  readonly id: string;
  readonly canal: Canal;
  readonly codigo: string;
  readonly dia: string;
  readonly hora: string;
  readonly platos: readonly { readonly nombre: string; readonly cantidad: number }[];
  readonly total: number;
  readonly estado: 'en_curso' | 'por_recoger' | 'entregado' | 'cancelado';
  readonly aLas: string | null;
  readonly porQue: string | null;
}
interface ElDelivery {
  readonly periodo: PeriodoDelServicio;
  readonly desde: string;
  readonly hasta: string;
  readonly hoy: string;
  readonly anteriorDel: string;
  readonly siguienteDel: string | null;
  readonly canales: readonly UnCanal[];
  readonly pedidos: readonly UnPedido[];
  readonly quedan: number;
}

const DE_CADA_CANAL = {
  uber_eats: { nombre: 'Uber Eats', color: 'var(--uber)' },
  glovo: { nombre: 'Glovo', color: 'var(--glovo)' },
  para_llevar: { nombre: 'Para llevar', color: 'var(--llevar)' },
} as const;

const DE_CADA_ESTADO = {
  en_curso: { texto: 'En curso', tono: 'atencion' },
  por_recoger: { texto: 'Por recoger', tono: 'atencion' },
  entregado: { texto: 'Entregado', tono: 'bien' },
  cancelado: { texto: 'Cancelado', tono: 'mal' },
} as const;

const DE_CADA_VEZ = 25;
const enNumero = (n: number) => entero(n).toLocaleString('es-ES', { useGrouping: 'always' });

export function Delivery() {
  const { permisos } = usarSesion();
  const ve = puedeVer(permisos, 'dato.ventas');
  const elPeriodo = usarElPeriodoDeNegocio('dia');
  const [canal, setCanal] = useState<Canal | 'todos'>('todos');
  const [cuantos, setCuantos] = useState(DE_CADA_VEZ);
  const lectura = usarLectura<ElDelivery>(
    'el_delivery',
    {
      ...elPeriodo.parametros,
      ...(canal === 'todos' ? {} : { canal }),
      ...(cuantos === DE_CADA_VEZ ? {} : { cuantos: String(cuantos) }),
    },
    ve,
    true,
  );
  const d = lectura.data;

  if (!ve) return <NoEsTuyo frase="Los pedidos y lo que dejan los ve quien ve las ventas." />;
  if (d === undefined) {
    return lectura.isPending ? (
      <Cargando que="los pedidos" forma="cifra" alto lineas={5} />
    ) : (
      <Aviso tono="mal" titulo="No se han podido leer los pedidos">
        Vuelve a intentarlo en un momento.
      </Aviso>
    );
  }
  const esHoy = d.periodo === 'dia' && d.desde === d.hoy;

  return (
    <Pagina
      mandos={
        <LosMandos
          periodo={d.periodo}
          titulo={elPeriodoEnCorto(d)}
          anteriorDel={d.anteriorDel}
          siguienteDel={d.siguienteDel}
          alElegir={(cual) => {
            setCuantos(DE_CADA_VEZ);
            elPeriodo.elegir(cual);
          }}
          alIr={(del) => {
            setCuantos(DE_CADA_VEZ);
            elPeriodo.irA(del);
          }}
        />
      }
    >
      <div className="rejas">
        {d.canales.map((c, i) => (
          <ElCanal key={c.canal} canal={c} orden={i} />
        ))}
        <section className="caja c12 entra" style={{ '--i': 3 } as CSSProperties}>
          <header style={{ paddingBottom: 12 }}>
            <div>
              <h3>{esHoy ? 'Los pedidos de hoy' : 'Los pedidos'}</h3>
              <p>Se aceptan y se marcan en Estook TPV; aquí se consultan.</p>
            </div>
            <Carril
              etiqueta="De dónde"
              opciones={[
                { valor: 'todos' as const, texto: 'Todos' },
                ...(['uber_eats', 'glovo', 'para_llevar'] as const).map((valor) => ({
                  valor,
                  texto: DE_CADA_CANAL[valor].nombre,
                })),
              ]}
              valor={canal}
              alElegir={(cual) => {
                setCuantos(DE_CADA_VEZ);
                setCanal(cual);
              }}
            />
          </header>
          {d.pedidos.length === 0 ? (
            <p className="relleno sub" style={{ borderTop: '1px solid var(--borde)' }}>
              {esHoy ? 'Hoy todavía no ha entrado ninguno.' : 'No entró ninguno.'}
            </p>
          ) : (
            <ul className="pedidos">
              {d.pedidos.map((p) => (
                <ElPedido key={p.id} pedido={p} conDia={d.periodo !== 'dia'} />
              ))}
            </ul>
          )}
          {d.quedan > 0 && (
            <div className="relleno" style={{ borderTop: '1px solid var(--borde)' }}>
              <Boton
                tono="secundario"
                onClick={() => {
                  setCuantos((n) => n + DE_CADA_VEZ);
                }}
              >
                Ver más pedidos ({enNumero(d.quedan)})
              </Boton>
            </div>
          )}
        </section>
      </div>
    </Pagina>
  );
}

function ElCanal({ canal: c, orden }: { readonly canal: UnCanal; readonly orden: number }) {
  const { nombre, color } = DE_CADA_CANAL[c.canal];
  const deLaCasa = c.canal === 'para_llevar';
  const parte = c.vendido <= 0 ? 0 : Math.max(0, (100 * c.teLlega) / c.vendido);
  const sinNada = !c.conectado && c.pedidos === 0;
  return (
    <section
      className="caja canal c4 entra"
      style={{ '--i': orden, '--p': color } as CSSProperties}
      aria-label={nombre}
    >
      <header>
        <SuSello canal={c.canal} tam={44} dibujo={22} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3>{nombre}</h3>
          <p className="sub">
            {deLaCasa
              ? 'Pedidos del local'
              : !c.conectado
                ? 'Sin conectar'
                : c.cerradaHasta === null
                  ? 'Conectado, recibiendo pedidos'
                  : c.cerradaSinFin === true
                    ? 'En pausa hasta que lo abras'
                    : `Cerrado hasta las ${c.cerradaHasta}`}
          </p>
        </div>
      </header>
      {sinNada ? (
        <p className="sub">
          Al conectarlo, sus pedidos entran solos en Estook TPV y aquí sale lo que deja. Se conecta
          en <EnlaceAAjustes />.
        </p>
      ) : (
        <>
          <p>
            <span className="gorda">
              <Cuenta valor={c.vendido} como={euros} />
            </span>{' '}
            <span className="sub">
              en {enNumero(c.pedidos)} {c.pedidos === 1 ? 'pedido' : 'pedidos'}, sin IVA
            </span>
          </p>
          <div>
            <div className="parte" aria-hidden>
              <i style={{ width: `${(c.seLlevan > 0 ? parte : 100).toFixed(1)}%` }} />
              {c.seLlevan > 0 && <i style={{ flex: 1 }} />}
            </div>
            <p className="sub" style={{ marginTop: 8 }}>
              {c.seLlevan > 0 ? (
                <>
                  Te llegan <b style={{ color: 'var(--texto)' }}>{euros(c.teLlega)}</b>; se quedan{' '}
                  <span style={{ whiteSpace: 'nowrap' }}>{euros(c.seLlevan)}</span>
                </>
              ) : deLaCasa ? (
                'Te llega todo: no hay comisión'
              ) : c.vendido > 0 ? (
                <>
                  Sin comisión puesta en <EnlaceAAjustes />
                </>
              ) : (
                'Sin pedidos'
              )}
            </p>
          </div>
          <dl>
            <div>
              <dt>Tarda en salir</dt>
              <dd>{c.minutos === null ? '–' : `${enNumero(c.minutos)} min`}</dd>
            </div>
            <div>
              <dt>Cancelados</dt>
              <dd>{enNumero(c.cancelados)}</dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}

/** De quién es: el logo de la plataforma, o la bolsa de lo del local (0264). */
function SuSello({
  canal,
  tam,
  dibujo,
}: {
  readonly canal: keyof typeof DE_CADA_CANAL;
  readonly tam: number;
  readonly dibujo: number;
}) {
  if (canal !== 'para_llevar') return <LogoDePlataforma id={canal} tam={tam} />;
  return (
    <span className="sello">
      <IconoParaLlevar size={dibujo} />
    </span>
  );
}

function ElPedido({ pedido: p, conDia }: { readonly pedido: UnPedido; readonly conDia: boolean }) {
  const { color, nombre } = DE_CADA_CANAL[p.canal];
  const estado = DE_CADA_ESTADO[p.estado];
  const nota =
    p.estado === 'cancelado'
      ? (p.porQue ?? (p.aLas === null ? '' : `A las ${p.aLas}`))
      : p.aLas === null
        ? ''
        : p.estado === 'en_curso'
          ? `Sale a las ${p.aLas}`
          : p.estado === 'por_recoger'
            ? `Listo a las ${p.aLas}`
            : `A las ${p.aLas}`;
  const cuando = conDia
    ? `${String(Number(p.dia.slice(8)))}/${String(Number(p.dia.slice(5, 7)))}, ${p.hora}`
    : p.hora;
  return (
    <li>
      <span title={nombre} style={{ '--p': color } as CSSProperties}>
        <SuSello canal={p.canal} tam={40} dibujo={20} />
      </span>
      <span>
        <b>
          {p.canal === 'para_llevar' ? '' : '#'}
          {p.codigo}
        </b>
        <small>{cuando}</small>
      </span>
      <span className="que">
        {p.platos.length === 0
          ? 'Sin platos apuntados'
          : p.platos.map((x) => `${String(x.cantidad)} × ${x.nombre}`).join(', ')}
        <small>{nota}</small>
      </span>
      <b>{enDinero(p.total)}</b>
      <span className={clases('chip', estado.tono)}>{estado.texto}</span>
    </li>
  );
}
