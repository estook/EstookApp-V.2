import { useEffect, useState } from 'react';
import {
  FORMAS_EN_LA_PUERTA,
  hayQuePreguntarElCambio,
  MOTIVOS_DE_NO_ENTREGAR,
  NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR,
  type FormaEnLaPuerta,
  type MotivoDeNoEntregar,
} from '@estook/dominio';
import {
  IconoAtras,
  IconoBien,
  IconoCajon,
  IconoCerrar,
  IconoCobrar,
  IconoDevolver,
  IconoFlechaDerecha,
  IconoFogon,
  IconoIr,
  IconoMoto,
  IconoMovil,
  IconoNevera,
  IconoSinConexion,
  IconoTelefono,
  IconoUbicacion,
  type Icono,
} from '@estook/iconos';
import { ErrorEnCristiano, usarElReloj, laDiferenciaConElServidor } from '@estook/ui';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { PedidoParaLlevar } from '../datos/tipos.ts';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';
import { Avatar } from '../inicio/Avatar.tsx';
import { FalloDeLaSala } from '../ganchos/usarLaSala.ts';
import { usarMiReparto } from '../ganchos/usarElReparto.ts';
import { usarSiHayInternet } from '../ganchos/usarSiHayInternet.ts';
import { euros, eurosConSimbolo, laHora } from '../logica/texto.ts';
import { ElNumero } from '../llevar/ElResguardo.tsx';
import { laHoraDelResguardo } from '../llevar/lasFases.ts';
import {
  comoPaga,
  elMapa,
  enPalabras,
  loDeLaNevera,
  loQueCobra,
  loQuePaga,
  type ComoPaga,
  type LoMio,
} from './loMio.ts';
import { cambiarElReparto, olvidarElReparto, type RepartoDeAqui } from './elRepartoDeAqui.ts';
import { BotonDelReparto, ElCambio, HojaDelReparto, LaCuentaDelReparto } from './piezas.tsx';

/**
 * **El móvil de quien reparte** (0253 y 0255; maqueta aprobada el 30-dic): el comandero de un camarero que
 * sale, o el móvil que solo reparte (0256), sin la flecha de volver. Dos pantallas:
 *
 *   en el local     lo que está para salir; se marca, se dice con cuánto cambio se sale, y «Salir»
 *   en la calle     una entrega cada vez: a dónde, «Ir», «Llamar», qué cobrar y cuánto devolver
 *
 * **Sin PIN y sin nada más del local**: su llave solo abre lo suyo. Sin cobertura sigue igual: lo que marca
 * se manda solo al volver.
 */

const DIBUJO_DE_LA_FORMA: Readonly<Record<FormaEnLaPuerta, Icono>> = {
  efectivo: IconoCajon,
  tarjeta: IconoCobrar,
  bizum: IconoMovil,
};
const COLOR_DE_LA_FORMA = { efectivo: 'verde', tarjeta: 'azul', bizum: 'violeta' } as const;
const NOMBRE_DE_LA_FORMA = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' } as const;
const DEBAJO_DE_LA_FORMA = {
  efectivo: 'Estook te dice el cambio',
  tarjeta: 'Con el datáfono que llevas',
  bizum: 'Al Bizum del local',
} as const;
const DEL_MOTIVO: Readonly<Record<MotivoDeNoEntregar, { dibujo: Icono; color: string }>> = {
  no_contesta: { dibujo: IconoTelefono, color: 'dorado' },
  direccion_mal: { dibujo: IconoUbicacion, color: 'azul' },
  no_lo_quiere: { dibujo: IconoCerrar, color: 'rojo' },
  no_puede_pagar: { dibujo: IconoCajon, color: 'verde' },
};

/** Lo que dura cada aviso: lo mismo que «Deshacer». */
const LO_QUE_DURA_EL_AVISO = 6_000;

interface Aviso {
  readonly texto: string;
  /** La clave de lo que se puede deshacer. */
  readonly deshacer?: string;
}

type HojaAbierta =
  | { readonly que: 'dinero' }
  | { readonly que: 'cambio'; readonly mas: boolean; readonly otra: string | null }
  | { readonly que: 'forma'; readonly p: PedidoParaLlevar }
  | { readonly que: 'con'; readonly p: PedidoParaLlevar }
  | {
      readonly que: 'no_pude';
      readonly p: PedidoParaLlevar;
      readonly motivo: MotivoDeNoEntregar | null;
    };

function sinCeros(centimos: number): string {
  // Con un espacio que no se parte: «50 €» no se queda con el € en la línea de abajo.
  return `${euros(centimos).replace(/,00$/, '')}\u00a0€`;
}

function tel(telefono: string): string {
  return `tel:${telefono.replace(/[^\d+]/g, '')}`;
}

export function ElReparto({
  aqui,
  soloReparte = false,
}: {
  readonly aqui: RepartoDeAqui;
  /** El móvil que solo reparte (0256): no hay comandero al que volver. */
  readonly soloReparte?: boolean;
}) {
  const { cliente, leido, datos, mio, dice, marcar, deshacer } = usarMiReparto(aqui);
  const hayInternet = usarSiHayInternet();
  const reloj = usarElReloj(10_000);
  const ahora = reloj + laDiferenciaConElServidor(datos?.leidoEn, leido.dataUpdatedAt);
  const [hoja, setHoja] = useState<HojaAbierta | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [haciendo, setHaciendo] = useState(false);

  useEffect(() => {
    if (aviso === null) return;
    const espera = window.setTimeout(() => {
      setAviso(null);
    }, LO_QUE_DURA_EL_AVISO);
    return () => {
      window.clearTimeout(espera);
    };
  }, [aviso]);

  const cerrarLaHoja = () => {
    setHoja(null);
  };

  /** **Volver al comandero**: con pedidos o dinero encima, el reparto se queda guardado para seguir. */
  const volver = async () => {
    const vacio =
      mio !== null &&
      mio.enLaCalle.length === 0 &&
      mio.tieneQueEntregar === 0 &&
      aqui.cola.length === 0;
    if (vacio && cliente !== null) {
      setHaciendo(true);
      const r = await cliente.ejecutar<{ acabado: boolean }>('acabar_el_reparto', {});
      setHaciendo(false);
      if (r.ok && r.datos.acabado) {
        olvidarElReparto();
        return;
      }
    }
    cambiarElReparto(() => ({ abierto: false }));
  };

  if (aqui.acabado) return <YaEstaEntregado aqui={aqui} soloReparte={soloReparte} />;
  if (datos === undefined || mio === null) {
    const error = leido.error;
    return (
      <Pantalla
        titulo="Reparto"
        debajo={aqui.nombre}
        nombre={aqui.nombre}
        hayInternet={hayInternet}
        alVolver={
          soloReparte
            ? null
            : () => {
                cambiarElReparto(() => ({ abierto: false }));
              }
        }
      >
        <CargandoOFallo
          que="tu reparto"
          error={error instanceof FalloDeLaSala ? error : (error ?? null)}
        />
      </Pantalla>
    );
  }

  const enLaPuerta = mio.enLaCalle[0];
  const elegidos =
    datos.listos.length === 1
      ? datos.listos
      : datos.listos.filter((p) => aqui.elegidos.includes(p.cuentaId));

  async function salir(cambio: number) {
    if (cliente === null) return;
    setHaciendo(true);
    setFallo(null);
    const r = await cliente.ejecutar<{
      salen: number;
      yaLosLleva: readonly { cuentaId: string; quien: string }[];
    }>('salir_a_repartir', {
      cuentas: elegidos.map((p) => p.cuentaId),
      ...(cambio > 0 ? { cambio } : {}),
    });
    setHoja(null);
    if (r.ok) {
      cambiarElReparto(() => ({ orden: elegidos.map((p) => p.cuentaId), elegidos: [] }));
      await leido.refetch();
      const { salen, yaLosLleva } = r.datos;
      const deOtros = yaLosLleva.map(({ cuentaId, quien }) => {
        const n = datos?.listos.find((p) => p.cuentaId === cuentaId)?.numero;
        return `${n == null ? 'Un pedido' : `El ${String(n)}`} lo lleva ${quien}.`;
      });
      setAviso({
        texto: [
          ...deOtros,
          cambio > 0 ? `Sales con ${eurosConSimbolo(cambio)} de cambio.` : '',
          salen === 1
            ? 'Su ticket sale por la impresora: va con la bolsa.'
            : `Sus ${String(salen)} tickets salen por la impresora: van con las bolsas.`,
        ]
          .filter((x) => x !== '')
          .join(' '),
      });
    } else {
      setFallo(r.error);
      void leido.refetch();
    }
    setHaciendo(false);
  }

  function alSalir() {
    setFallo(null);
    if (
      hayQuePreguntarElCambio(
        elegidos.map((p) => loQuePaga(p)),
        mio?.tieneQueEntregar ?? 0,
      )
    ) {
      setHoja({ que: 'cambio', mas: false, otra: null });
    } else void salir(0);
  }

  async function cogerMas(cantidad: number) {
    if (cantidad === 0 || cliente === null) {
      setHoja(null);
      setAviso({ texto: 'No coges nada más.' });
      return;
    }
    setHaciendo(true);
    const r = await cliente.ejecutar('apuntar_el_cambio', { que: 'coger_mas', importe: cantidad });
    setHaciendo(false);
    setHoja(null);
    if (r.ok) {
      setAviso({ texto: `${eurosConSimbolo(cantidad)} más, apuntados.` });
      void leido.refetch();
    } else setFallo(r.error);
  }

  function entregar(p: PedidoParaLlevar) {
    const importe = loQueCobra(p);
    const { forma } = comoPaga(p, aqui.formas);
    const id = marcar(p, { tipo: 'entregado', forma, cobroId: crypto.randomUUID() }, importe);
    setAviso({ texto: `${p.nombre ?? 'El pedido'}, entregado`, deshacer: id });
  }

  const comun = {
    nombre: datos.nombre,
    hayInternet,
    alVolver: soloReparte ? null : () => void volver(),
  };
  const elAviso = (
    <>
      {dice !== null && (
        <p role="status" className="aviso-del-reparto">
          <span>
            {dice.texto}
            {dice.espera && ' Se apunta solo en cuanto se pueda.'}
          </span>
        </p>
      )}
      {aviso !== null && (
        <div role="status" className="aviso-del-reparto">
          <span>{aviso.texto}</span>
          {aviso.deshacer !== undefined && (
            <button
              type="button"
              onClick={() => {
                if (aviso.deshacer !== undefined) deshacer(aviso.deshacer);
                setAviso(null);
              }}
            >
              Deshacer
            </button>
          )}
        </div>
      )}
    </>
  );
  const lasHojas = (
    <LasHojas
      hoja={hoja}
      mio={mio}
      elegidos={elegidos}
      formas={datos.formas}
      haciendo={haciendo}
      comoPagan={aqui.formas}
      elLocal={datos.local.telefono}
      hayMas={mio.enLaCalle.length > 1}
      alCerrar={cerrarLaHoja}
      alAbrir={setHoja}
      alElegirElCambio={(cantidad) => {
        if (hoja?.que === 'cambio' && hoja.mas) void cogerMas(cantidad);
        else void salir(cantidad);
      }}
      alPagarDe={(p, como) => {
        cambiarElReparto((antes) => ({ formas: { ...antes.formas, [p.cuentaId]: como } }));
        setHoja(null);
      }}
      alDejarloParaLuego={(p) => {
        cambiarElReparto(() => ({
          orden: [
            ...mio.enLaCalle.map((x) => x.cuentaId).filter((x) => x !== p.cuentaId),
            p.cuentaId,
          ],
        }));
        setHoja(null);
        setAviso({
          texto: `${p.numero == null ? 'Este pedido' : `El ${String(p.numero)}`} queda para el final.`,
        });
      }}
      alTraerlo={(p, motivo) => {
        const id = marcar(p, { tipo: 'de_vuelta', motivo }, 0);
        setHoja(null);
        setAviso({ texto: 'Lo traes de vuelta: el local lo ve.', deshacer: id });
      }}
    />
  );

  if (enLaPuerta !== undefined) {
    return (
      <Pantalla
        {...comun}
        titulo={
          mio.enLaCalle.length === 1 ? 'Tu entrega' : `${String(mio.enLaCalle.length)} entregas`
        }
        debajo={[
          enLaPuerta.numero == null ? null : `Pedido ${String(enLaPuerta.numero)}`,
          enLaPuerta.nombre,
        ]
          .filter((x) => x !== null)
          .join(' · ')}
        pie={
          <LoDeAbajoEnLaPuerta
            p={enLaPuerta}
            aviso={elAviso}
            alEntregar={() => {
              entregar(enLaPuerta);
            }}
            alPagarDeOtraForma={() => {
              setHoja({ que: 'forma', p: enLaPuerta });
            }}
            alNoPoder={() => {
              setHoja({ que: 'no_pude', p: enLaPuerta, motivo: null });
            }}
          />
        }
      >
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        <LaParada
          p={enLaPuerta}
          como={comoPaga(enLaPuerta, aqui.formas)}
          poblacion={datos.local.poblacion}
        />
        {mio.enLaCalle.length > 1 && (
          <>
            <h2 className="fase-sub">Después</h2>
            {mio.enLaCalle.slice(1).map((p) => (
              <div key={p.cuentaId} className="fila-que-se-elige">
                <ElNumero tipo="domicilio" numero={p.numero} clase="numero-suelto" />
                <span className="de-que">
                  {p.direccion}
                  <small>
                    {[
                      p.piso,
                      loQueCobra(p) === 0
                        ? 'pagado'
                        : `${eurosConSimbolo(loQueCobra(p))}, ${NOMBRE_DE_LA_FORMA[comoPaga(p, aqui.formas).forma].toLowerCase()}`,
                    ]
                      .filter((x) => x !== null && x !== '')
                      .join(' · ')}
                  </small>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    cambiarElReparto(() => ({
                      orden: [
                        p.cuentaId,
                        ...mio.enLaCalle.map((x) => x.cuentaId).filter((x) => x !== p.cuentaId),
                      ],
                    }));
                  }}
                  className="min-h-11 shrink-0 rounded-[12px] bg-[var(--relieve-fuerte)] px-[13px] letra-[14px] font-bold"
                >
                  Ir antes
                </button>
              </div>
            ))}
          </>
        )}
        {lasHojas}
      </Pantalla>
    );
  }

  const nevera = loDeLaNevera(elegidos);
  const datafono = elegidos.some(
    (p) => loQueCobra(p) > 0 && comoPaga(p, aqui.formas).forma === 'tarjeta',
  );
  return (
    <Pantalla
      {...comun}
      titulo="Reparto"
      debajo={
        datos.listos.length === 1
          ? '1 listo para salir'
          : `${String(datos.listos.length)} listos para salir`
      }
      pie={
        <>
          {elAviso}
          <div className="abajo-del-reparto">
            {(nevera.length > 0 || datafono) && (
              <ul className="flex flex-col gap-[5px] letra-[14px] font-bold">
                {nevera.length > 0 && (
                  <li className="flex items-center gap-2">
                    <IconoNevera
                      size={18}
                      aria-hidden
                      className="shrink-0 text-[var(--naranja-letra)]"
                    />
                    De la nevera: {nevera.join(', ')}
                  </li>
                )}
                {datafono && (
                  <li className="flex items-center gap-2">
                    <IconoCobrar
                      size={18}
                      aria-hidden
                      className="shrink-0 text-[var(--naranja-letra)]"
                    />
                    El datáfono
                  </li>
                )}
              </ul>
            )}
            <BotonDelReparto
              tono="naranja"
              apagado={haciendo || elegidos.length === 0 || !datos.apuntaElReparto}
              alPulsar={alSalir}
            >
              <IconoMoto size={22} aria-hidden />
              {elegidos.length === 0
                ? 'Elige qué te llevas'
                : elegidos.length === 1
                  ? 'Salir con 1 pedido'
                  : `Salir con ${String(elegidos.length)} pedidos`}
            </BotonDelReparto>
          </div>
        </>
      }
    >
      {fallo !== null && <ErrorEnCristiano error={fallo} />}
      {!datos.apuntaElReparto && (
        <p className="fase-nada">
          El local no está apuntando quién lleva cada pedido. Se enciende en Ajustes › Reparto.
        </p>
      )}
      {mio.tieneQueEntregar > 0 && (
        <button
          type="button"
          onClick={() => {
            setHoja({ que: 'dinero' });
          }}
          className="fila-que-se-elige"
        >
          <span className="icono-de-color verde">
            <IconoCajon size={20} aria-hidden />
          </span>
          <span className="de-que">
            Llevas {eurosConSimbolo(mio.tieneQueEntregar)} de la caja
            <small>Entrégalo cuando acabes</small>
          </span>
          <IconoFlechaDerecha size={18} aria-hidden />
        </button>
      )}
      {mio.devuelve.length > 0 && (
        <>
          <h2 className="fase-sub">
            <IconoDevolver size={16} aria-hidden />
            Devuelve al local
          </h2>
          {mio.devuelve.map(({ p, motivo }) => (
            <div key={p.cuentaId} className="fila-que-se-elige">
              <ElNumero tipo="domicilio" numero={p.numero} clase="numero-suelto" />
              <span className="de-que">
                {p.nombre}
                <small>{NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[motivo]}</small>
              </span>
            </div>
          ))}
        </>
      )}
      {datos.listos.map((p) => (
        <ElQueEstaListo
          key={p.cuentaId}
          p={p}
          ahora={ahora}
          elegido={elegidos.includes(p)}
          alTocar={() => {
            cambiarElReparto((antes) => ({
              elegidos: antes.elegidos.includes(p.cuentaId)
                ? antes.elegidos.filter((x) => x !== p.cuentaId)
                : [...antes.elegidos, p.cuentaId],
            }));
          }}
        />
      ))}
      {datos.listos.length === 0 && (
        <p className="fase-nada">
          No hay nada listo todavía. Cuando salga de cocina, suena y aparece aquí.
        </p>
      )}
      {datos.enCocina.length > 0 && (
        <>
          <h2 className="fase-sub">
            <IconoFogon size={16} aria-hidden />
            En cocina
          </h2>
          {datos.enCocina.map((p) => (
            <div key={p.cuentaId} className="fila-entregada">
              <ElNumero tipo="domicilio" numero={p.numero} />
              <span className="de-quien">
                <b>{p.direccion}</b>
              </span>
              <span className="tabular-nums">{laHora(p.saleALas)}</span>
            </div>
          ))}
        </>
      )}
      {lasHojas}
    </Pantalla>
  );
}

// ─── Las dos pantallas ──────────────────────────────────────────────────────

function Pantalla({
  titulo,
  debajo,
  nombre,
  hayInternet,
  alVolver,
  pie,
  children,
}: {
  readonly titulo: string;
  readonly debajo: string;
  readonly nombre: string;
  readonly hayInternet: boolean;
  /** Nulo: no hay a dónde volver. */
  readonly alVolver: (() => void) | null;
  readonly pie?: React.ReactNode;
  readonly children: React.ReactNode;
}) {
  return (
    <main className="fondo-con-luz h-pantalla text-texto">
      <div className="fase pantalla-del-reparto">
        <header className="flex shrink-0 items-center gap-[10px] px-4 pb-[10px] pt-3">
          {alVolver !== null && (
            <button
              type="button"
              aria-label="Volver al comandero"
              onClick={alVolver}
              className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-[var(--relieve-fuerte)]"
            >
              <IconoAtras size={20} aria-hidden />
            </button>
          )}
          <h1 className="min-w-0 flex-1 letra-[21px] font-extrabold leading-[1.15]">
            {titulo}
            <small className="block truncate letra-de-la-calle font-semibold text-texto-tenue">
              {debajo}
            </small>
          </h1>
          <Avatar nombre={nombre} lado={32} />
        </header>
        {!hayInternet && (
          <p className="mx-4 mb-[10px] flex shrink-0 items-center gap-[9px] rounded-[13px] bg-atencion-suave px-3 py-[9px] letra-de-la-calle font-bold leading-[1.25] text-atencion">
            <IconoSinConexion size={20} aria-hidden className="shrink-0" />
            Sin cobertura. Sigue repartiendo: se manda solo al volver.
          </p>
        )}
        <div className="flex min-h-0 flex-1 flex-col gap-[9px] overflow-y-auto px-3 pb-[14px] [&>*]:shrink-0">
          {children}
        </div>
        {pie}
      </div>
    </main>
  );
}

/** Uno que está listo: se toca y se queda marcado. */
function ElQueEstaListo({
  p,
  ahora,
  elegido,
  alTocar,
}: {
  readonly p: PedidoParaLlevar;
  readonly ahora: number;
  readonly elegido: boolean;
  readonly alTocar: () => void;
}) {
  const hora = laHoraDelResguardo(p, 'repartir', ahora, 5);
  const importe = loQueCobra(p);
  const { forma, con } = comoPaga(p);
  const Dibujo = importe === 0 ? IconoBien : DIBUJO_DE_LA_FORMA[forma];
  return (
    <button
      type="button"
      aria-pressed={elegido}
      onClick={alTocar}
      className={`resguardo es-domicilio w-full text-left ${elegido ? '!shadow-[inset_0_0_0_2px_#ff7a00]' : ''}`}
    >
      <span className="talon de-domicilio">
        {p.numero ?? <IconoMoto size={24} aria-hidden strokeWidth={2.2} />}
        {p.numero != null && <IconoMoto size={18} aria-hidden strokeWidth={2.2} />}
      </span>
      <span className="resguardo-cuerpo">
        <span className="flex items-start gap-2">
          <b className="quien flex-1 [overflow-wrap:anywhere]">{p.direccion}</b>
          <span className="marca-de-elegido">
            <IconoBien size={17} aria-hidden strokeWidth={3} />
          </span>
        </span>
        <span className="linea-2">
          {[p.piso, p.nombre].filter((x) => x !== null && x !== '').join(' · ')}
        </span>
        <span className="linea-3">
          <span className={`vale ${importe === 0 ? 'pagado' : ''}`}>
            <b className="tabular-nums">
              {eurosConSimbolo(importe === 0 ? p.totalCentimos : importe)}
            </b>
            <small>
              <Dibujo size={15} aria-hidden />
              {importe === 0
                ? 'Pagado'
                : con === null
                  ? NOMBRE_DE_LA_FORMA[forma]
                  : `Con ${sinCeros(con)}`}
            </small>
          </span>
          {hora !== null && (
            <span className={`cuando ${hora.tono === 'bien' ? '' : hora.tono}`}>
              <small>{hora.que} </small>
              {hora.cual}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

function LaParada({
  p,
  como,
  poblacion,
}: {
  readonly p: PedidoParaLlevar;
  readonly como: ComoPaga;
  readonly poblacion: string | null;
}) {
  const importe = loQueCobra(p);
  const cambio = como.con === null ? 0 : como.con - importe;
  return (
    <section aria-label="La entrega" className="parada-del-reparto">
      <div className="flex items-center gap-[10px]">
        <ElNumero tipo="domicilio" numero={p.numero} clase="numero-suelto" />
        <span className="min-w-0 flex-1 leading-[1.2]">
          <b className="block letra-[17px] font-extrabold">{p.nombre}</b>
          <small className="block letra-de-la-calle font-semibold text-texto-tenue">
            {p.platos.map((x) => `${String(x.cantidad)} ${x.nombre}`).join(', ')}
          </small>
        </span>
      </div>
      <div className="a-donde-va">
        <b>{p.direccion}</b>
        {p.piso !== null && p.piso !== '' && <span>{p.piso}</span>}
        {p.nota !== null && p.nota !== '' && <em>{p.nota}</em>}
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-[9px]">
        <a
          href={elMapa(p, poblacion)}
          target="_blank"
          rel="noreferrer"
          className="boton-del-reparto de-azul min-h-[54px]"
        >
          <IconoIr size={20} aria-hidden />
          Ir
        </a>
        {p.telefono === null ? (
          <span aria-disabled className="boton-del-reparto de-gris min-h-[54px] opacity-50">
            Sin teléfono
          </span>
        ) : (
          <a href={tel(p.telefono)} className="boton-del-reparto de-gris min-h-[54px]">
            <IconoTelefono size={20} aria-hidden />
            Llamar
          </a>
        )}
      </div>
      {importe === 0 ? (
        <div className="lo-que-cobra pagado">
          <b>Ya está pagado</b>
          <small>No hay nada que cobrar: solo entregarlo.</small>
        </div>
      ) : (
        <div className="lo-que-cobra">
          <small>
            {como.forma === 'efectivo'
              ? 'Cobra en efectivo'
              : como.forma === 'tarjeta'
                ? 'Cobra con el datáfono'
                : 'Cobra por Bizum'}
          </small>
          <b className="tabular-nums">{eurosConSimbolo(importe)}</b>
          {como.forma === 'efectivo' && como.con !== null && cambio > 0 && (
            <div className="con-cambio">
              <span>Paga con {sinCeros(como.con)}</span>
              <span>
                Devuelve <strong className="tabular-nums">{eurosConSimbolo(cambio)}</strong>
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function LoDeAbajoEnLaPuerta({
  p,
  aviso,
  alEntregar,
  alPagarDeOtraForma,
  alNoPoder,
}: {
  readonly p: PedidoParaLlevar;
  readonly aviso: React.ReactNode;
  readonly alEntregar: () => void;
  readonly alPagarDeOtraForma: () => void;
  readonly alNoPoder: () => void;
}) {
  const pagado = loQueCobra(p) === 0;
  // **El de la siguiente entrega no sale debajo del dedo**: con dos toques seguidos se marcarían dos.
  const [quieto, setQuieto] = useState(true);
  useEffect(() => {
    setQuieto(true);
    const espera = window.setTimeout(() => {
      setQuieto(false);
    }, 600);
    return () => {
      window.clearTimeout(espera);
    };
  }, [p.cuentaId]);
  return (
    <>
      {aviso}
      <div className="abajo-del-reparto">
        <BotonDelReparto
          tono="verde"
          alPulsar={() => {
            if (!quieto) alEntregar();
          }}
        >
          <IconoBien size={22} aria-hidden />
          {pagado ? 'Entregado' : 'Cobrado y entregado'}
        </BotonDelReparto>
        <div className="enlaces">
          {pagado ? (
            <span />
          ) : (
            <button type="button" onClick={alPagarDeOtraForma}>
              Paga de otra forma
            </button>
          )}
          <button type="button" onClick={alNoPoder}>
            No se ha podido entregar
          </button>
        </div>
      </div>
    </>
  );
}

/** La caja ha recibido el dinero, o la llave ha caducado: se dice, y se vuelve al comandero o al PIN. */
function YaEstaEntregado({
  aqui,
  soloReparte,
}: {
  readonly aqui: RepartoDeAqui;
  readonly soloReparte: boolean;
}) {
  const sinMandar = aqui.cola;
  return (
    <main className="fondo-con-luz flex h-pantalla items-center justify-center p-e5 text-texto">
      <div className="flex w-full max-w-[26rem] flex-col gap-e4 text-center">
        <span className="icono-de-color verde mx-auto !size-14 !rounded-[18px]">
          <IconoBien size={30} aria-hidden />
        </span>
        <h1 className="letra-[24px] font-extrabold leading-[1.15]">Reparto acabado</h1>
        {sinMandar.length === 0 ? (
          <p className="font-semibold text-texto-suave">
            {soloReparte
              ? 'Para llevar más pedidos, entra otra vez con tu PIN.'
              : 'La caja lo ha cerrado. Para llevar más pedidos, entra otra vez con tu PIN.'}
          </p>
        ) : (
          <div className="rounded-[16px] bg-atencion-suave p-e4 text-left font-bold text-atencion">
            La caja lo cerró antes de que llegara lo último que marcaste. Dilo allí:
            <ul className="mt-2 list-disc pl-5">
              {sinMandar.map((c) => (
                <li key={c.id}>
                  {[c.numero, c.nombre].filter((x) => x !== null).join(' · ')}:{' '}
                  {c.que.tipo === 'de_vuelta'
                    ? NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[c.que.motivo].toLowerCase()
                    : c.importe === 0
                      ? 'entregado'
                      : `${eurosConSimbolo(c.importe)}, ${NOMBRE_DE_LA_FORMA[c.que.forma].toLowerCase()}`}
                </li>
              ))}
            </ul>
          </div>
        )}
        <BotonDelReparto tono="naranja" alPulsar={olvidarElReparto}>
          {soloReparte ? 'Entrar con mi PIN' : 'Volver al comandero'}
        </BotonDelReparto>
      </div>
    </main>
  );
}

// ─── Sus hojas ──────────────────────────────────────────────────────────────

function LasHojas({
  hoja,
  mio,
  elegidos,
  formas,
  comoPagan,
  elLocal,
  haciendo,
  hayMas,
  alCerrar,
  alAbrir,
  alElegirElCambio,
  alPagarDe,
  alDejarloParaLuego,
  alTraerlo,
}: {
  readonly hoja: HojaAbierta | null;
  readonly mio: LoMio;
  readonly elegidos: readonly PedidoParaLlevar[];
  readonly formas: readonly FormaEnLaPuerta[];
  readonly comoPagan: Readonly<Record<string, ComoPaga>>;
  readonly elLocal: string | null;
  readonly haciendo: boolean;
  /** Si lleva más de uno: «Lo intento luego». */
  readonly hayMas: boolean;
  readonly alCerrar: () => void;
  readonly alAbrir: (hoja: HojaAbierta) => void;
  readonly alElegirElCambio: (centimos: number) => void;
  readonly alPagarDe: (p: PedidoParaLlevar, como: ComoPaga) => void;
  readonly alDejarloParaLuego: (p: PedidoParaLlevar) => void;
  readonly alTraerlo: (p: PedidoParaLlevar, motivo: MotivoDeNoEntregar) => void;
}) {
  if (hoja === null) return null;
  if (hoja.que === 'dinero') {
    return (
      <HojaDelReparto
        titulo="Tu dinero de la caja"
        debajo="Se entrega cuando acabes"
        alCerrar={alCerrar}
        pie={
          <>
            <BotonDelReparto
              tono="gris"
              alPulsar={() => {
                alAbrir({ que: 'cambio', mas: true, otra: null });
              }}
            >
              Coger más cambio
            </BotonDelReparto>
            <BotonDelReparto tono="gris" alPulsar={alCerrar}>
              Cerrar
            </BotonDelReparto>
          </>
        }
      >
        <LaCuentaDelReparto
          deQuien="mio"
          cambio={mio.cambio}
          cobrado={mio.cobrado}
          total={mio.tieneQueEntregar}
        />
        <p className="fase-nada">
          Dáselo a quien lleva la caja: lo cuenta, y quedan cobrados. Lo de tarjeta y Bizum ya está
          apuntado. La propina es tuya.
        </p>
      </HojaDelReparto>
    );
  }
  if (hoja.que === 'cambio') {
    return (
      <ElCambio
        titulo={hoja.mas ? '¿Cuánto más coges?' : '¿Con cuánto cambio sales?'}
        pedidos={hoja.mas ? [] : elegidos}
        yaLleva={hoja.mas ? 0 : mio.tieneQueEntregar}
        deQuien="mio"
        mas={hoja.mas}
        haciendo={haciendo}
        otra={hoja.otra}
        alPonerOtra={(otra) => {
          alAbrir({ ...hoja, otra });
        }}
        alElegir={alElegirElCambio}
        alCerrar={alCerrar}
      />
    );
  }
  const { p } = hoja;
  const importe = loQueCobra(p);
  if (hoja.que === 'forma') {
    const puesta = comoPaga(p, comoPagan).forma;
    return (
      <HojaDelReparto
        titulo="¿Cómo paga?"
        debajo={[p.nombre, eurosConSimbolo(importe)].filter((x) => x !== null).join(' · ')}
        alCerrar={alCerrar}
      >
        {FORMAS_EN_LA_PUERTA.filter((f) => formas.includes(f)).map((f) => {
          const Dibujo = DIBUJO_DE_LA_FORMA[f];
          return (
            <button
              key={f}
              type="button"
              aria-pressed={f === puesta}
              onClick={() => {
                if (f === 'efectivo') alAbrir({ que: 'con', p });
                else alPagarDe(p, { forma: f, con: null });
              }}
              className="fila-que-se-elige"
            >
              <span className={`icono-de-color ${COLOR_DE_LA_FORMA[f]}`}>
                <Dibujo size={20} aria-hidden />
              </span>
              <span className="de-que">
                {NOMBRE_DE_LA_FORMA[f]}
                <small>{DEBAJO_DE_LA_FORMA[f]}</small>
              </span>
            </button>
          );
        })}
      </HojaDelReparto>
    );
  }
  if (hoja.que === 'con') {
    const billetes = [1000, 2000, 5000, 10000].filter((b) => b > importe);
    return (
      <HojaDelReparto
        titulo="¿Con cuánto paga?"
        debajo={`Son ${eurosConSimbolo(importe)}`}
        alCerrar={alCerrar}
      >
        <div className="cantidades-de-cambio">
          <BotonDelReparto
            tono="gris"
            alPulsar={() => {
              alPagarDe(p, { forma: 'efectivo', con: null });
            }}
          >
            Justo
          </BotonDelReparto>
          {billetes.map((b) => (
            <BotonDelReparto
              key={b}
              tono="gris"
              alPulsar={() => {
                alPagarDe(p, { forma: 'efectivo', con: b });
              }}
            >
              {sinCeros(b)}
            </BotonDelReparto>
          ))}
        </div>
      </HojaDelReparto>
    );
  }
  const { motivo } = hoja;
  return (
    <HojaDelReparto
      titulo="¿Qué ha pasado?"
      debajo={enPalabras([[p.numero, p.direccion].filter((x) => x != null).join(' · ')])}
      alCerrar={alCerrar}
      pie={
        <>
          {hayMas && (
            <BotonDelReparto
              tono="gris"
              alPulsar={() => {
                alDejarloParaLuego(p);
              }}
            >
              Lo intento luego
            </BotonDelReparto>
          )}
          <BotonDelReparto
            tono="naranja"
            apagado={motivo === null}
            alPulsar={() => {
              if (motivo !== null) alTraerlo(p, motivo);
            }}
          >
            Lo llevo de vuelta
          </BotonDelReparto>
        </>
      }
    >
      {MOTIVOS_DE_NO_ENTREGAR.map((m) => {
        const { dibujo: Dibujo, color } = DEL_MOTIVO[m];
        return (
          <button
            key={m}
            type="button"
            aria-pressed={motivo === m}
            onClick={() => {
              alAbrir({ ...hoja, motivo: m });
            }}
            className="fila-que-se-elige"
          >
            <span className={`icono-de-color ${color}`}>
              <Dibujo size={20} aria-hidden />
            </span>
            <span className="de-que">{NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[m]}</span>
          </button>
        );
      })}
      {elLocal !== null && (
        <a href={tel(elLocal)} className="boton-del-reparto de-gris">
          <IconoTelefono size={18} aria-hidden />
          Llamar al local
        </a>
      )}
    </HojaDelReparto>
  );
}
