import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  FORMAS_EN_LA_PUERTA,
  hayQuePreguntarElCambio,
  NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR,
  type FormaEnLaPuerta,
} from '@estook/dominio';
import {
  IconoBien,
  IconoCajon,
  IconoCobrar,
  IconoDesplegar,
  IconoFlechaDerecha,
  IconoMovil,
  type Icono,
} from '@estook/iconos';
import { Cargando } from '@estook/ui';
import type { LoDeLlevar, PedidoParaLlevar, QuienLoPuedeLlevar } from '../datos/tipos.ts';
import {
  FalloDeLaSala,
  usarAcciones,
  usarAlSegundo,
  usarLaCarta,
  usarLaMesa,
} from '../ganchos/usarLaSala.ts';
import { CargandoOFallo } from '../inicio/CargandoOFallo.tsx';
import { Avatar } from '../inicio/Avatar.tsx';
import { comoSeVenLosPlatos } from '../logica/comoSeVeElPlato.ts';
import {
  comoSeManda,
  cuantasHechas,
  lasQueVienenHechas,
  losQuePudieronHacerse,
} from '../logica/loHecho.ts';
import { eurosConSimbolo } from '../logica/texto.ts';
import { ElNumero } from '../llevar/ElResguardo.tsx';
import { ElBotonQueQuita, LaListaDeLoHecho } from '../mesa/LoHecho.tsx';
import { usarSesion } from '../sesion/Sesion.tsx';
import { deEurosACentimos } from '../caja/dinero.ts';
import { enPalabras, loQueCobra, loQuePaga } from './loMio.ts';
import {
  BotonDelReparto,
  CampoDeEuros,
  ElCambio,
  HojaDelReparto,
  LaCuentaDelReparto,
} from './piezas.tsx';

/** La hoja del reparto que está abierta en la caja (0255). */
export type HojaDeLaCaja =
  | { readonly que: 'quien'; readonly p: PedidoParaLlevar }
  | {
      readonly que: 'cambio';
      readonly persona: Pick<QuienLoPuedeLlevar, 'personaId' | 'nombre' | 'lleva'>;
      readonly pedidos: readonly PedidoParaLlevar[];
    }
  | { readonly que: 'dinero'; readonly personaId: string }
  | { readonly que: 'cuanto_trae'; readonly personaId: string }
  | { readonly que: 'corregir'; readonly personaId: string }
  | { readonly que: 'como_pago'; readonly p: PedidoParaLlevar }
  | { readonly que: 'anular'; readonly p: PedidoParaLlevar };

function elDe(p: PedidoParaLlevar): string {
  return p.numero == null ? (p.nombre ?? 'el pedido') : `el ${String(p.numero)}`;
}

/**
 * **Lo del reparto en la caja** (0255; maqueta aprobada el 30-dic): quién lo lleva, con cuánto cambio sale, y
 * el dinero al volver. En el comandero, solo «Que lo lleve otro».
 */
export function LasHojasDelReparto({
  lo,
  hoja,
  alAbrir,
  alCerrar,
  alDecir,
  alFallar,
}: {
  readonly lo: LoDeLlevar;
  readonly hoja: HojaDeLaCaja;
  readonly alAbrir: (hoja: HojaDeLaCaja) => void;
  readonly alCerrar: () => void;
  /** Lo que se acaba de hacer, para enseñarlo un momento. */
  readonly alDecir: (texto: string) => void;
  readonly alFallar: (error: ErrorDeLaApi) => void;
}) {
  const ejecutar = usarAcciones();
  const [haciendo, setHaciendo] = useState(false);
  const [escrito, setEscrito] = useState<string | null>(null);

  /** Hace algo, cierra la hoja y dice cómo ha ido. */
  async function hacer<T>(
    nombre: string,
    entrada: unknown,
    loQueSeDice: (datos: T) => string,
  ): Promise<T | null> {
    setHaciendo(true);
    const hecho = await ejecutar<T>(nombre, entrada);
    setHaciendo(false);
    if (hecho.ok) {
      const { datos } = hecho;
      alCerrar();
      alDecir(loQueSeDice(datos));
      return datos;
    }
    alCerrar();
    alFallar(hecho.error);
    return null;
  }

  const salir = (
    persona: Pick<QuienLoPuedeLlevar, 'personaId' | 'nombre'>,
    pedidos: readonly PedidoParaLlevar[],
    cambio: number,
  ) =>
    hacer<{
      salen: number;
      nombre: string;
      cajonAbierto: boolean;
      yaLosLleva: readonly { cuentaId: string; quien: string }[];
    }>(
      'salir_a_repartir',
      {
        cuentas: pedidos.map((p) => p.cuentaId),
        persona_id: persona.personaId,
        ...(cambio > 0 ? { cambio } : {}),
        // Se está viendo quién lo lleva, y se le da a otro a propósito.
        ...(pedidos.some((p) => (p.reparto ?? null) !== null)
          ? { aunque_lo_lleve_otro: true }
          : {}),
      },
      (hecho) => {
        const fuera = new Set(hecho.yaLosLleva.map((x) => x.cuentaId));
        const van = pedidos.filter((p) => !fuera.has(p.cuentaId));
        return [
          `${hecho.nombre} sale con ${van.length === 1 ? enPalabras(van.map(elDe)) : `${String(van.length)} pedidos`}${cambio > 0 ? ` y ${eurosConSimbolo(cambio)} de cambio` : ''}.`,
          hecho.cajonAbierto ? 'Se abre el cajón.' : '',
          van.length === 1
            ? 'Su ticket sale por la impresora.'
            : 'Sus tickets salen por la impresora.',
          ...hecho.yaLosLleva.map(({ cuentaId, quien }) => {
            const p = pedidos.find((x) => x.cuentaId === cuentaId);
            return `Ya lleva ${quien} ${p === undefined ? 'otro' : elDe(p)}.`;
          }),
        ]
          .filter((x) => x !== '')
          .join(' ');
      },
    );

  const entregado = (p: PedidoParaLlevar, forma: FormaEnLaPuerta) =>
    hacer(
      'entregar_en_la_puerta',
      { cuenta_id: p.cuentaId, cobro_id: crypto.randomUUID(), forma },
      () => {
        return `${p.nombre ?? 'El pedido'}, entregado.`;
      },
    );

  if (hoja.que === 'quien') {
    return (
      <QuienLoLleva
        lo={lo}
        p={hoja.p}
        haciendo={haciendo}
        alCerrar={alCerrar}
        alElegir={(persona, pedidos) => {
          if (
            hayQuePreguntarElCambio(
              pedidos.map((p) => loQuePaga(p)),
              persona.lleva,
            )
          ) {
            setEscrito(null);
            alAbrir({ que: 'cambio', persona, pedidos });
          } else void salir(persona, pedidos, 0);
        }}
      />
    );
  }

  if (hoja.que === 'cambio') {
    return (
      <ElCambio
        titulo={`¿Con cuánto cambio sale ${hoja.persona.nombre}?`}
        pedidos={hoja.pedidos}
        yaLleva={hoja.persona.lleva}
        deQuien="suyo"
        enMedio
        haciendo={haciendo}
        otra={escrito}
        alPonerOtra={setEscrito}
        alElegir={(cantidad) => void salir(hoja.persona, hoja.pedidos, cantidad)}
        alCerrar={alCerrar}
      />
    );
  }

  if (hoja.que === 'como_pago') {
    const { p } = hoja;
    return (
      <ComoPago
        p={p}
        haciendo={haciendo}
        alElegir={(forma) => void entregado(p, forma)}
        alCerrar={alCerrar}
      />
    );
  }

  if (hoja.que === 'anular') {
    const { p } = hoja;
    return (
      <AnularLoQueVuelve
        p={p}
        haciendo={haciendo}
        alCerrar={alCerrar}
        alAnular={(hechas) =>
          void hacer<{ aMerma: number }>(
            'anular_lo_no_entregado',
            { cuenta_id: p.cuentaId, ...comoSeManda(hechas) },
            ({ aMerma }) => {
              const cual = elDe(p);
              return `${cual.charAt(0).toUpperCase()}${cual.slice(1)}, anulado.${aMerma > 0 ? ' Lo hecho va a merma.' : ''} Su ticket queda corregido con otro.`;
            },
          )
        }
      />
    );
  }

  const g = lo.gente?.find((x) => x.personaId === hoja.personaId);
  if (g === undefined) return null;

  if (hoja.que === 'corregir') {
    return (
      <ElCambio
        titulo={`¿Con cuánto salió ${g.nombre}?`}
        pedidos={[]}
        yaLleva={0}
        deQuien="suyo"
        enMedio
        haciendo={haciendo}
        otra={escrito}
        alPonerOtra={setEscrito}
        alElegir={(importe) =>
          void hacer<{ cajonAbierto: boolean }>(
            'apuntar_el_cambio',
            { que: 'corregir', importe, persona_id: g.personaId },
            ({ cajonAbierto }) => {
              return `${g.nombre} lleva ${eurosConSimbolo(importe)} de cambio.${cajonAbierto ? ' Se abre el cajón.' : ''}`;
            },
          )
        }
        alCerrar={alCerrar}
      />
    );
  }

  const recibir = (contado: number | null) =>
    hacer<{ entregado: number; cobrados: readonly (number | null)[]; cajonAbierto: boolean }>(
      'recibir_el_reparto',
      {
        salida_id: g.salidaId,
        tiene_que: g.tieneQueEntregar,
        ...(contado === null ? {} : { contado }),
      },
      ({ entregado: cuanto, cobrados }) => {
        const van = cobrados.filter((n) => n !== null).map((n) => `el ${String(n)}`);
        return `${eurosConSimbolo(cuanto)} de ${g.nombre}, en el cajón.${van.length === 0 ? '' : ` Cobrado${van.length > 1 ? 's' : ''} ${enPalabras(van)}.`}`;
      },
    );

  if (hoja.que === 'cuanto_trae') {
    const contado = deEurosACentimos(escrito ?? '');
    const va = contado === null ? null : contado - g.tieneQueEntregar;
    return (
      <HojaDelReparto
        titulo="¿Cuánto trae?"
        debajo={`${g.nombre} tendría que entregar ${eurosConSimbolo(g.tieneQueEntregar)}`}
        delante={<Avatar nombre={g.nombre} lado={42} />}
        enMedio
        alCerrar={alCerrar}
        pie={
          <>
            <BotonDelReparto
              tono="gris"
              alPulsar={() => {
                alAbrir({ que: 'dinero', personaId: g.personaId });
              }}
            >
              Volver
            </BotonDelReparto>
            <BotonDelReparto
              tono="verde"
              apagado={haciendo || contado === null}
              alPulsar={() => void recibir(contado)}
            >
              <IconoBien size={20} aria-hidden />
              Recibirlo
            </BotonDelReparto>
          </>
        }
      >
        <CampoDeEuros etiqueta="Contado" valor={escrito ?? ''} alCambiar={setEscrito} />
        <p role="status" className="fase-nada">
          {va === null
            ? 'Escribe lo que hay.'
            : va === 0
              ? 'Cuadra.'
              : `${va < 0 ? 'Faltan' : 'Sobran'} ${eurosConSimbolo(Math.abs(va))}. Queda apuntado a su nombre, y el cajón cuadra con lo que hay.`}
        </p>
      </HojaDelReparto>
    );
  }

  const suyos = lo.listos.filter(
    (p) => p.reparto?.personaId === g.personaId && p.reparto.noEntregado === null,
  );
  const fuera = suyos.length > 0;
  return (
    <HojaDelReparto
      titulo={fuera ? g.nombre : `El dinero de ${g.nombre}`}
      debajo={
        fuera
          ? `En la calle con ${suyos.length === 1 ? '1 pedido' : `${String(suyos.length)} pedidos`}`
          : 'Está en el local'
      }
      delante={<Avatar nombre={g.nombre} lado={42} />}
      enMedio
      alCerrar={alCerrar}
      pie={
        fuera ? (
          <>
            <BotonDelReparto
              tono="gris"
              alPulsar={() => {
                setEscrito(null);
                alAbrir({ que: 'corregir', personaId: g.personaId });
              }}
            >
              {g.cambio > 0 ? 'Corregir el cambio' : 'Apuntar cambio'}
            </BotonDelReparto>
            <BotonDelReparto tono="gris" alPulsar={alCerrar}>
              Cerrar
            </BotonDelReparto>
          </>
        ) : (
          <>
            <BotonDelReparto
              tono="gris"
              apagado={haciendo}
              alPulsar={() => {
                setEscrito('');
                alAbrir({ que: 'cuanto_trae', personaId: g.personaId });
              }}
            >
              No cuadra
            </BotonDelReparto>
            <BotonDelReparto tono="verde" apagado={haciendo} alPulsar={() => void recibir(null)}>
              <IconoBien size={20} aria-hidden />
              Está bien, {eurosConSimbolo(g.tieneQueEntregar)}
            </BotonDelReparto>
          </>
        )
      }
    >
      {suyos.map((p) => (
        <div key={p.cuentaId} className="fila-que-se-elige">
          <ElNumero tipo="domicilio" numero={p.numero} clase="numero-suelto" />
          <span className="de-que">
            {p.direccion ?? p.nombre}
            <small>{comoSeCobra(p)}</small>
          </span>
          <button
            type="button"
            disabled={haciendo}
            onClick={() => {
              if (loQueCobra(p) > 0 && p.formaPrevista === null) alAbrir({ que: 'como_pago', p });
              else void entregado(p, p.formaPrevista ?? 'efectivo');
            }}
            className="boton-del-resguardo de-entregar"
          >
            Entregado
          </button>
        </div>
      ))}
      {g.tieneQueEntregar > 0 && (
        <LaCuentaDelReparto
          deQuien="suyo"
          cambio={g.cambio}
          cobrado={g.cobrado.map((c) => ({ ...c, importe: c.importeCentimos }))}
          total={g.tieneQueEntregar}
        />
      )}
      {!fuera && (
        <p className="fase-nada">
          Al recibirlo se abre el cajón y esos pedidos quedan cobrados. La propina es suya.
        </p>
      )}
    </HojaDelReparto>
  );
}

const NOMBRE_DE_LA_FORMA = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', bizum: 'Bizum' } as const;

function comoSeCobra(p: PedidoParaLlevar): string {
  const importe = loQueCobra(p);
  if (importe === 0) return 'Ya está pagado';
  return [
    p.formaPrevista === null ? null : NOMBRE_DE_LA_FORMA[p.formaPrevista],
    eurosConSimbolo(importe),
  ]
    .filter((x) => x !== null)
    .join(' · ');
}

// ─── ¿Quién lo lleva? ───────────────────────────────────────────────────────

function QuienLoLleva({
  lo,
  p,
  haciendo,
  alElegir,
  alCerrar,
}: {
  readonly lo: LoDeLlevar;
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly alElegir: (persona: QuienLoPuedeLlevar, pedidos: readonly PedidoParaLlevar[]) => void;
  readonly alCerrar: () => void;
}) {
  const { cliente } = usarSesion();
  const [junto, setJunto] = useState<ReadonlySet<string>>(new Set());
  const [verTodos, setVerTodos] = useState(false);
  const leido = useQuery({
    queryKey: ['sala', 'quien_lo_lleva'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<{ personas: readonly QuienLoPuedeLlevar[] }>(
        'quien_lo_lleva',
        {},
      );
      if (respuesta.ok) return respuesta.datos;
      throw new FalloDeLaSala(respuesta.error);
    },
  });
  const loLleva = p.reparto?.noEntregado === null ? p.reparto.personaId : null;
  // Ya va por la calle: se cambia de manos ese, y nada más.
  const otros =
    loLleva !== null
      ? []
      : lo.listos.filter(
          (x) =>
            x.cuentaId !== p.cuentaId &&
            x.como === 'domicilio' &&
            (x.plataforma ?? null) === null &&
            (x.reparto ?? null) === null,
        );
  const personas = (leido.data?.personas ?? []).filter((x) => x.personaId !== loLleva);
  const aqui = personas.filter((x) => x.haFichado);
  const demas = personas.filter((x) => !x.haFichado);
  const persona = (x: QuienLoPuedeLlevar) => (
    <button
      key={x.personaId}
      type="button"
      disabled={haciendo}
      onClick={() => {
        alElegir(x, [p, ...otros.filter((o) => junto.has(o.cuentaId))]);
      }}
      className="fila-que-se-elige"
    >
      <Avatar nombre={x.nombre} lado={38} />
      <span className="de-que">
        {x.nombre}
        {(x.enLaCalle > 0 || x.lleva > 0 || x.conSuMovil === true) && (
          <small>
            {[
              x.enLaCalle > 0 ? `En la calle con ${String(x.enLaCalle)}` : null,
              x.lleva > 0 ? `Lleva ${eurosConSimbolo(x.lleva)}` : null,
              x.conSuMovil === true ? 'Con su móvil de reparto' : null,
            ]
              .filter((y) => y !== null)
              .join(' · ')}
          </small>
        )}
      </span>
      <IconoFlechaDerecha size={18} aria-hidden />
    </button>
  );
  return (
    <HojaDelReparto
      titulo="¿Quién lo lleva?"
      debajo={[p.numero, p.direccion].filter((x) => x != null).join(' · ')}
      enMedio
      alCerrar={alCerrar}
    >
      {otros.length > 0 && (
        <section aria-label="¿Lleva algo más?" className="flex flex-col gap-2">
          <h3 className="font-bold">¿Lleva algo más?</h3>
          {otros.map((o) => (
            <button
              key={o.cuentaId}
              type="button"
              aria-pressed={junto.has(o.cuentaId)}
              onClick={() => {
                setJunto((antes) => {
                  const despues = new Set(antes);
                  if (!despues.delete(o.cuentaId)) despues.add(o.cuentaId);
                  return despues;
                });
              }}
              className="fila-que-se-elige"
            >
              <ElNumero tipo="domicilio" numero={o.numero} clase="numero-suelto" />
              <span className="de-que">
                {o.direccion}
                <small>{o.nombre}</small>
              </span>
              <span className="marca-de-elegido">
                <IconoBien size={17} aria-hidden strokeWidth={3} />
              </span>
            </button>
          ))}
        </section>
      )}
      {leido.data === undefined ? (
        <CargandoOFallo que="el equipo" error={leido.error} />
      ) : (
        <>
          {aqui.length > 0 && (
            <section aria-label="Los que han fichado" className="flex flex-col gap-2">
              <h3 className="font-bold">Los que han fichado</h3>
              {aqui.map(persona)}
            </section>
          )}
          {demas.length > 0 && aqui.length > 0 && !verTodos && (
            <button
              type="button"
              onClick={() => {
                setVerTodos(true);
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 font-bold text-texto-suave"
            >
              Alguien que no ha fichado
              <IconoDesplegar size={18} aria-hidden />
            </button>
          )}
          {demas.length > 0 && (aqui.length === 0 || verTodos) && (
            <section aria-label="No han fichado" className="flex flex-col gap-2">
              <h3 className="font-bold">No han fichado</h3>
              {demas.map(persona)}
            </section>
          )}
          {personas.length === 0 && (
            <p className="fase-nada">
              Nadie más puede cobrar en este local. Se cambia en Estook › Equipo.
            </p>
          )}
        </>
      )}
    </HojaDelReparto>
  );
}

// ─── Cómo pagó, y lo que vuelve ─────────────────────────────────────────────

const DE_LA_FORMA: Readonly<Record<FormaEnLaPuerta, { dibujo: Icono; color: string }>> = {
  efectivo: { dibujo: IconoCajon, color: 'verde' },
  tarjeta: { dibujo: IconoCobrar, color: 'azul' },
  bizum: { dibujo: IconoMovil, color: 'violeta' },
};

/** Nadie dijo cómo pagaría, y lo cierra la caja: se pregunta, que de eso depende el dinero que trae. */
function ComoPago({
  p,
  haciendo,
  alElegir,
  alCerrar,
}: {
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly alElegir: (forma: FormaEnLaPuerta) => void;
  readonly alCerrar: () => void;
}) {
  return (
    <HojaDelReparto
      titulo="¿Cómo ha pagado?"
      debajo={[p.nombre, eurosConSimbolo(loQueCobra(p))].filter((x) => x !== null).join(' · ')}
      enMedio
      alCerrar={alCerrar}
    >
      {FORMAS_EN_LA_PUERTA.map((f) => {
        const { dibujo: Dibujo, color } = DE_LA_FORMA[f];
        return (
          <button
            key={f}
            type="button"
            disabled={haciendo}
            onClick={() => {
              alElegir(f);
            }}
            className="fila-que-se-elige"
          >
            <span className={`icono-de-color ${color}`}>
              <Dibujo size={20} aria-hidden />
            </span>
            <span className="de-que">{NOMBRE_DE_LA_FORMA[f]}</span>
          </button>
        );
      })}
    </HojaDelReparto>
  );
}

/**
 * **Anular lo que ha vuelto**: como al anular una mesa (0199, 27), se dice qué se tira. Sale todo marcado; lo
 * que se pueda aprovechar, como una lata cerrada, se quita y vuelve al almacén.
 */
function AnularLoQueVuelve({
  p,
  haciendo,
  alAnular,
  alCerrar,
}: {
  readonly p: PedidoParaLlevar;
  readonly haciendo: boolean;
  readonly alAnular: (hechas: ReadonlyMap<string, number>) => void;
  readonly alCerrar: () => void;
}) {
  const mesa = usarLaMesa(p.cuentaId, usarAlSegundo());
  const carta = usarLaCarta();
  const [tocadas, setTocadas] = useState<ReadonlyMap<string, number>>(new Map());
  const platos = losQuePudieronHacerse(mesa.data);
  const hechas = new Map(
    platos.map((x) => [x.id, tocadas.get(x.id) ?? lasQueVienenHechas(x, false) ?? 0]),
  );
  const motivo = p.reparto?.noEntregado?.motivo;
  return (
    <HojaDelReparto
      titulo={`Anular ${elDe(p)}`}
      debajo={[
        motivo === undefined ? null : NOMBRE_DEL_MOTIVO_DE_NO_ENTREGAR[motivo],
        eurosConSimbolo(p.totalCentimos),
      ]
        .filter((x) => x !== null)
        .join(' · ')}
      enMedio
      alCerrar={alCerrar}
      pie={
        <ElBotonQueQuita
          texto="Anular el pedido"
          aMerma={cuantasHechas(hechas)}
          apagado={mesa.data === undefined}
          haciendo={haciendo}
          alPulsar={() => {
            alAnular(hechas);
          }}
        />
      }
    >
      {mesa.data === undefined ? (
        mesa.error === null ? (
          <Cargando que="lo que lleva" />
        ) : (
          <CargandoOFallo que="lo que lleva" error={mesa.error} />
        )
      ) : (
        platos.length > 0 && (
          <LaListaDeLoHecho
            platos={platos}
            hechas={hechas}
            comoSeVen={comoSeVenLosPlatos(carta.data)}
            alCambiar={setTocadas}
          />
        )
      )}
      <p className="fase-nada">
        No se había cobrado nada. Lo marcado va a merma, lo demás vuelve al almacén, y su ticket se
        corrige con otro.
      </p>
    </HojaDelReparto>
  );
}
