import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import type { FormaDePago } from '@estook/dominio';
import { Aviso, ErrorEnCristiano, Hoja, usarMedia } from '@estook/ui';
import {
  IconoCobrar,
  IconoDinero,
  IconoEditar,
  IconoMovil,
  IconoPrisa,
  IconoRejilla,
  IconoReintentar,
  type Icono,
} from '@estook/iconos';
import { usarSesion } from '../sesion/Sesion.tsx';
import {
  FalloDeLaSala,
  usarAcciones,
  usarAlSegundo,
  usarElPlano,
  usarLaCarta,
  usarLaMesa,
} from '../ganchos/usarLaSala.ts';
import { usarLaCaja } from '../ganchos/usarLaCaja.ts';
import { LaBarraDeArriba } from '../inicio/LaBarraDeArriba.tsx';
import { LaBarraDeAbajo } from '../inicio/LaBarraDeAbajo.tsx';
import { ElCatalogo } from '../mesa/ElCatalogo.tsx';
import { LasLineasDeLaComanda } from '../mesa/LaComanda.tsx';
import { Cobrar } from '../caja/Cobrar.tsx';
import { lasUnidades, losPasesDeLaComanda } from '../logica/laComanda.ts';
import {
  comoPedido,
  guardarBorrador,
  leerBorrador,
  loQueVale,
  type Borrador,
} from '../logica/comanda.ts';
import type { PestanaDelPase } from '../logica/losPases.ts';
import { eurosConSimbolo } from '../logica/texto.ts';
import { estamosSinInternet } from '../sinInternet/laConexion.ts';
import { laCola } from '../sinInternet/laCola.ts';
import { laHoraDeAhora, loMandadoParaLaCaja } from '../sinInternet/paraLaCaja.ts';
import { irAlPlano } from '../navegar.ts';
import {
  guardarLaVentaAMedias,
  laVentaSinMesa,
  leerLaVentaAMedias,
  LOS_METODOS_DE_LA_RAPIDA,
  olvidarLaVentaAMedias,
} from './sinMesa.ts';
import type { MesaDelPlano } from '../datos/tipos.ts';

/**
 * **La venta rápida** (el rediseño, 0148; Anexo 3.1; Richi, 17-nov: «ticar y cobrar, sin comensales,
 * para los que lo piden directo en la barra; la pizzería de mi amigo suele ser así»).
 *
 * **También en el comandero** (la Ampliación, 0153, fallo 3): tarjeta y Bizum se cobran ahí mismo, y el
 * efectivo se deja para la caja, como al cobrar en la mesa (0145); su botón dice «A la caja».
 *
 * **Con el aspecto de cristal** (0162, entrega 3 · Vender; la maqueta del 4-dic): a la izquierda, la
 * misma carta que la mesa (el raíl de secciones y los platos en tres tamaños); a la derecha, el pedido
 * de cristal, **«Aquí | Llevar»** y, abajo, **un toque por método**: efectivo (verde, «Cajón»),
 * tarjeta (naranja, «Datáfono») o Bizum (azul), si el local lo usa. En el móvil y la tablet de pie,
 * la carta ocupa la pantalla y el pedido sube desde la barra de abajo. Cobrar abre la
 * cuenta, la manda a cocina y a la barra y cobra con el cobro de siempre (0144), ya en ese método.
 * Lo opcional, al final: **el nombre o el número** para cantarlo, y **«Pasar a una mesa»**, que se
 * lleva lo ticado a esa mesa sin cobrar.
 *
 * Lo ticado se queda en el aparato hasta cobrar o pasarlo: si se bloquea a medias, sigue ahí. **Sin
 * internet se cobra igual** (M20C · 2, 0157): se abre, se pide y se manda guardado en el aparato, y se
 * cobra con justificante, como una mesa.
 *
 * **Y lo ya mandado, también** (la Ampliación, 0153, fallo 1): en cuanto la venta se abre y se manda,
 * el aparato guarda esa cuenta y olvida el ticket suelto. Si se sale antes de cobrar, al volver sale
 * «Tienes un cobro a medias» con esa misma cuenta: nunca se abre otra con los mismos platos.
 */
export function LaVentaRapida() {
  const { aparato } = usarSesion();
  const conectado = usarAlSegundo();
  const carta = usarLaCarta();
  const plano = usarElPlano(conectado);
  const caja = usarLaCaja();
  const ejecutar = usarAcciones();
  // Lo que lleva cada plato, para «LLEVA GLUTEN» en el papel de la caja sin internet (0123).
  const alergenosDe = (platoId: string): readonly string[] =>
    carta.data?.paginas.flatMap((p) => p.platos).find((p) => p.id === platoId)?.alergenos ?? [];
  const clave = `venta-rapida-${aparato.terminalId}`;
  const [borrador, setBorrador] = useState<Borrador>(() => leerBorrador(clave));
  const [tipo, setTipo] = useState<'barra' | 'para_llevar'>('barra');
  const [nombre, setNombre] = useState('');
  const [poniendoNombre, setPoniendoNombre] = useState(false);
  const [pasando, setPasando] = useState(false);
  const [marcada, setMarcada] = useState<PestanaDelPase>('bebidas');
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<ErrorDeLaApi | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cobrando, setCobrando] = useState<{
    readonly cuentaId: string;
    readonly forma: FormaDePago;
  } | null>(null);
  const [aMedias, setAMedias] = useState<string | null>(() =>
    leerLaVentaAMedias(aparato.terminalId),
  );
  /** En el móvil y la tablet de pie: el pedido, en su hoja. */
  const [verElPedido, setVerElPedido] = useState(false);
  const esTablet = usarMedia('(min-width: 768px)');
  const tumbada = usarMedia('(min-width: 1024px)');

  const olvidarAMedias = useCallback(() => {
    olvidarLaVentaAMedias(aparato.terminalId);
    setAMedias(null);
  }, [aparato.terminalId]);

  // En la tablet y el móvil, lo que falla se cuenta en el pie del pedido: se abre la hoja para verlo.
  useEffect(() => {
    if (fallo !== null && !tumbada) setVerElPedido(true);
  }, [fallo, tumbada]);

  /** Dejarla en «Para llevar» (o que ya no esté): se olvida, y en la tablet y el móvil se cierra la hoja. */
  const dejarLaAMedias = useCallback(() => {
    setVerElPedido(false);
    olvidarAMedias();
  }, [olvidarAMedias]);

  useEffect(() => {
    guardarBorrador(clave, borrador);
  }, [clave, borrador]);

  const deNuevo = () => {
    setBorrador([]);
    setNombre('');
    setTipo('barra');
    setFallo(null);
  };

  const mesa = laVentaSinMesa(tipo);
  const grupos = losPasesDeLaComanda(mesa, borrador);
  const unidades = lasUnidades(grupos);
  const total = loQueVale(borrador);
  const vacia = borrador.length === 0;
  const formas = (caja.data?.formas ?? ['efectivo', 'tarjeta']).filter((f) =>
    LOS_METODOS_DE_LA_RAPIDA.includes(f),
  );
  /** **Sin cajón** (el comandero, 0153): el efectivo no se cobra aquí, se deja para la caja. */
  const sinCajon = caja.data?.cajon === null;
  const formasEnOrden = sinCajon
    ? [...formas.filter((f) => f !== 'efectivo'), ...formas.filter((f) => f === 'efectivo')]
    : [...formas.filter((f) => f === 'efectivo'), ...formas.filter((f) => f !== 'efectivo')];

  /**
   * **Sin internet** (0157): se abre, se pide y se manda guardado en el aparato, en su orden, y la
   * cocina lo recibe por la caja. Luego se cobra con justificante, como una mesa.
   */
  async function abrirYMandarSinInternet(): Promise<string | null> {
    setOcupado(true);
    setFallo(null);
    setAviso(null);
    const cuentaId = crypto.randomUUID();
    const conNombre = nombre.trim();
    const titulo =
      tipo === 'para_llevar'
        ? conNombre === ''
          ? 'Para llevar'
          : `Para llevar · ${conNombre}`
        : conNombre === ''
          ? 'Barra'
          : `Barra · ${conNombre}`;
    const abierta = await ejecutar(
      'abrir_mesa',
      {
        cuenta_id: cuentaId,
        tipo,
        por_pases: false,
        ...(conNombre === '' ? {} : { nombre: conNombre }),
      },
      cuentaId,
      { que: `${titulo} · abrir`, cuentaId, respuesta: { cuentaId } },
    );
    if (!abierta.ok) {
      setOcupado(false);
      setFallo(abierta.error);
      return null;
    }
    const lineas = borrador
      .filter((l) => l.parteDe === null)
      .map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, precioCentimos: l.precioCentimos }));
    const pedido = await ejecutar(
      'pedir',
      { cuenta_id: cuentaId, platos: comoPedido(borrador) },
      undefined,
      {
        que: `${titulo} · ${String(lineas.reduce((s, l) => s + l.cantidad, 0))} pedidos`,
        cuentaId,
        lineas,
        platos: borrador.map((l) => ({
          id: l.id,
          parteDe: l.parteDe,
          nombre: l.nombre,
          cantidad: l.cantidad,
          precioCentimos: l.precioCentimos,
        })),
        respuesta: { pedidos: borrador.length, yaEstaban: 0 },
      },
    );
    if (!pedido.ok) {
      setOcupado(false);
      setFallo(pedido.error);
      return null;
    }
    const loQueVa = borrador;
    const mesaGuardada = { ...laVentaSinMesa(tipo), cuentaId, titulo };
    const mandado = await ejecutar('mandar_a_cocina', { cuenta_id: cuentaId }, undefined, {
      que: `${titulo} · mandar a cocina`,
      cuentaId,
      respuesta: { aCocina: 0, aLaBarra: 0, salen: [], esperan: [], guardado: true },
      paraLaCaja: (claveDeLoMandado) =>
        loMandadoParaLaCaja(
          claveDeLoMandado,
          mesaGuardada,
          loQueVa,
          laCola(),
          { hora: laHoraDeAhora(), aparato: aparato.nombre },
          alergenosDe,
        ),
    });
    setOcupado(false);
    if (!mandado.ok) {
      setFallo(mandado.error);
      return null;
    }
    setBorrador([]);
    return cuentaId;
  }

  /** Abre la cuenta y la manda: lo de cobrar y lo de pasarla, igual. */
  async function abrirYMandar(): Promise<string | null> {
    if (estamosSinInternet()) return abrirYMandarSinInternet();
    setOcupado(true);
    setFallo(null);
    setAviso(null);
    const cuentaId = crypto.randomUUID();
    const abierta = await ejecutar('abrir_mesa', {
      cuenta_id: cuentaId,
      tipo,
      por_pases: false,
      ...(nombre.trim() === '' ? {} : { nombre: nombre.trim() }),
    });
    if (!abierta.ok) {
      setOcupado(false);
      setFallo(abierta.error);
      return null;
    }
    const mandada = await ejecutar(
      'mandar_a_cocina',
      { cuenta_id: cuentaId, platos: comoPedido(borrador) },
      undefined,
      undefined,
      ['sala', 'la_mesa', cuentaId],
    );
    setOcupado(false);
    if (!mandada.ok) {
      setFallo(mandada.error);
      return null;
    }
    // Lo ticado ya es de esa cuenta: fuera del aparato, para no mandarlo dos veces.
    setBorrador([]);
    return cuentaId;
  }

  async function cobrar(forma: FormaDePago) {
    const cuentaId = await abrirYMandar();
    if (cuentaId === null) return;
    guardarLaVentaAMedias(aparato.terminalId, cuentaId);
    setAMedias(cuentaId);
    setCobrando({ cuentaId, forma });
  }

  async function pasarA(m: MesaDelPlano) {
    setPasando(false);
    // Una mesa ocupada se lleva lo ticado como un pedido más; una libre, la venta entera.
    if (m.cuenta !== null) {
      setOcupado(true);
      const hecho = await ejecutar(
        'mandar_a_cocina',
        { cuenta_id: m.cuenta.cuentaId, platos: comoPedido(borrador) },
        undefined,
        undefined,
        ['sala', 'la_mesa', m.cuenta.cuentaId],
      );
      setOcupado(false);
      if (!hecho.ok) {
        setFallo(hecho.error);
        return;
      }
    } else {
      const cuentaId = await abrirYMandar();
      if (cuentaId === null) return;
      const movida = await ejecutar('cambiar_de_mesa', { cuenta_id: cuentaId, mesa_id: m.id });
      if (!movida.ok) {
        setFallo(movida.error);
        return;
      }
    }
    deNuevo();
    irAlPlano();
  }

  const mesas = (plano.data?.zonas ?? []).flatMap((z) => z.mesas);

  const cambiarElBorrador = (b: Borrador) => {
    if (aMedias !== null) {
      setAviso('Primero cobra la venta a medias, o déjala en «Para llevar».');
      return;
    }
    setBorrador(b);
    setAviso(null);
  };

  /** «Aquí | Llevar» (la maqueta). */
  const aquiOLlevar = (compacto: boolean) => (
    <div
      role="radiogroup"
      aria-label="Dónde se lo toman"
      className={[
        'relieve flex rounded-[14px]',
        compacto ? 'shrink-0 p-[3px]' : 'mx-[14px] mt-3 p-1',
      ].join(' ')}
    >
      {(
        [
          ['barra', 'Aquí'],
          ['para_llevar', 'Llevar'],
        ] as const
      ).map(([cual, texto]) => (
        <button
          key={cual}
          type="button"
          role="radio"
          aria-checked={tipo === cual}
          onClick={() => {
            setTipo(cual);
          }}
          className={[
            'whitespace-nowrap rounded-[10px] letra-[14px] font-bold',
            compacto ? 'h-9 px-[14px]' : 'h-10 flex-1',
            tipo === cual ? 'vidrio-firme text-texto' : 'text-texto-suave',
          ].join(' ')}
        >
          {texto}
        </button>
      ))}
    </div>
  );

  /** Las líneas del pedido, o «Toca un producto», o la venta a medias. */
  const lasLineas = (
    <>
      {aMedias !== null ? (
        <LaVentaAMedias
          cuentaId={aMedias}
          conectado={conectado}
          formas={formasEnOrden}
          sinCajon={sinCajon}
          alCobrar={(forma) => {
            setVerElPedido(false);
            setCobrando({ cuentaId: aMedias, forma });
          }}
          alDejarla={dejarLaAMedias}
        />
      ) : vacia ? (
        <div className="flex flex-col items-center gap-1 px-4 pt-[60px] text-center">
          <span aria-hidden className="mb-2 text-[var(--rayo)]">
            <IconoPrisa size={30} />
          </span>
          <b className="letra-[16px] font-extrabold">Toca un producto</b>
          <span className="letra-[13.5px] font-semibold text-texto-tenue">
            Se cobra sin abrir mesa.
          </span>
        </div>
      ) : (
        <LasLineasDeLaComanda
          grupos={grupos}
          borrador={borrador}
          alCambiarElBorrador={setBorrador}
          porPases={false}
          pases={[]}
          tocaMarchar={null}
          sinPreguntarAlMarchar
          alMarchar={() => undefined}
          enLaRapida
        />
      )}
    </>
  );

  /** «Vaciar» (la maqueta): se quita lo ticado, sin cobrar. */
  const vaciar =
    aMedias === null && !vacia ? (
      <div
        className={`flex justify-end px-[18px] pb-2 pt-2 ${tumbada ? 'border-t border-[var(--linea-vidrio)]' : ''}`}
      >
        <button
          type="button"
          onClick={() => {
            setBorrador([]);
            setAviso(null);
          }}
          className="letra-[13.5px] font-bold text-mal"
        >
          Vaciar
        </button>
      </div>
    ) : null;

  /** El pie del pedido: lo opcional, el total y un toque por método. */
  const elPie =
    aMedias !== null ? null : (
      <div className="grid gap-[10px] border-t border-[var(--linea-vidrio)] bg-[linear-gradient(180deg,transparent,var(--relieve))] p-[14px]">
        {aviso !== null && (
          <p role="status" className="text-center letra-[13px] font-semibold text-texto-suave">
            {aviso}
          </p>
        )}
        {fallo !== null && <ErrorEnCristiano error={fallo} />}
        <div className="grid grid-cols-2 gap-2">
          <BotonOpcional
            icono={IconoEditar}
            texto={nombre.trim() === '' ? 'Nombre o número' : 'Cambiar el nombre'}
            corto={nombre.trim() === '' ? 'Nombre o nº' : 'Otro nombre'}
            onClick={() => {
              setPoniendoNombre(true);
            }}
          />
          <BotonOpcional
            icono={IconoRejilla}
            texto="Pasar a una mesa"
            corto="Pasar a mesa"
            apagado={vacia || ocupado}
            onClick={() => {
              setVerElPedido(false);
              setPasando(true);
            }}
          />
        </div>
        <div className="flex items-end justify-between px-1">
          <div>
            <small className="block letra-[13px] font-semibold text-texto-suave">
              Total del pedido
            </small>
            <small className="block letra-[12px] font-semibold text-texto-tenue">
              IVA incluido
            </small>
          </div>
          <b className="letra-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
            {eurosConSimbolo(total)}
          </b>
        </div>
        <div
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${String(formas.length)}, minmax(0, 1fr))` }}
        >
          {formasEnOrden.map((f) => (
            <BotonDelMetodo
              key={f}
              forma={f}
              sinCajon={sinCajon}
              apagado={vacia || ocupado}
              onClick={() => {
                setVerElPedido(false);
                void cobrar(f);
              }}
            />
          ))}
        </div>
      </div>
    );

  const laCabecera = (
    <div className="flex items-center gap-3 border-b border-[var(--linea-vidrio)] px-4 pb-3 pt-4">
      <span
        aria-hidden
        className="rayo-de-la-rapida grid size-[46px] shrink-0 place-items-center rounded-[14px]"
      >
        <IconoPrisa size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="letra-[24px] font-extrabold leading-[1.1] tracking-[-0.01em] [overflow-wrap:break-word]">
          Venta rápida{nombre.trim() === '' ? '' : ` · ${nombre.trim()}`}
        </h1>
        <p className="mt-1 letra-[13px] font-semibold text-texto-suave">
          {aMedias !== null
            ? 'Un cobro a medias'
            : `Pedido nuevo · ${String(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'}`}
        </p>
      </div>
    </div>
  );

  const elCatalogo = (enMovil: boolean, alLado: ReactNode) => (
    <ElCatalogo
      carta={carta.data}
      cargando={carta.isLoading}
      mesa={mesa}
      borrador={borrador}
      alCambiarElBorrador={cambiarElBorrador}
      marcada={marcada}
      alMarcar={setMarcada}
      enMovil={enMovil}
      enLaRapida={{ alLado }}
    />
  );

  let pantalla: ReactNode;
  if (tumbada) {
    // **La caja y la tablet tumbada**: la carta a la izquierda y el pedido a la derecha.
    pantalla = (
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_max(336px,calc(336px*var(--escala)))] gap-3 p-3 xl:grid-cols-[minmax(0,1fr)_max(404px,calc(404px*var(--escala)))]">
        {elCatalogo(false, null)}
        <aside
          aria-label="La venta rápida"
          className="vidrio flex min-h-0 flex-col overflow-hidden rounded-[24px]"
        >
          {laCabecera}
          {aquiOLlevar(false)}
          <div className="min-h-0 flex-1 overflow-y-auto px-[14px] py-[10px] [scrollbar-width:thin]">
            {lasLineas}
          </div>
          {vaciar}
          {elPie}
        </aside>
      </div>
    );
  } else {
    // **La tablet de pie y el móvil**: la carta ocupa la pantalla y el pedido sube desde la barra.
    const laBarra = (
      <div
        className={[
          'vidrio flex h-[72px] shrink-0 items-center gap-[10px] rounded-[24px] pl-4 pr-[10px]',
          esTablet ? '' : 'absolute inset-x-3 bottom-3 z-10',
        ].join(' ')}
      >
        <button
          type="button"
          aria-label={
            aMedias !== null ? 'Ver el cobro a medias' : `Ver el pedido: ${eurosConSimbolo(total)}`
          }
          onClick={() => {
            setVerElPedido(true);
          }}
          className="flex min-w-0 flex-1 flex-col items-start text-left"
        >
          <b className="letra-[19px] font-extrabold tabular-nums">
            {aMedias !== null ? (
              <LoQueFaltaAMedias cuentaId={aMedias} conectado={conectado} />
            ) : (
              eurosConSimbolo(total)
            )}
          </b>
          {/* Lo que dice el pie (que en el móvil está en la hoja, cerrada), aquí a la vista. */}
          <small
            role={aviso !== null ? 'status' : undefined}
            className="max-w-full [overflow-wrap:break-word] letra-[12.5px] font-semibold text-texto-suave"
          >
            {aviso ??
              (aMedias !== null
                ? 'Un cobro a medias · ver el pedido'
                : `${String(unidades)} ${unidades === 1 ? 'unidad' : 'unidades'} · ver el pedido`)}
          </small>
        </button>
        <button
          type="button"
          disabled={aMedias === null && vacia}
          onClick={() => {
            setVerElPedido(true);
          }}
          className="boton-naranja-grande flex h-[52px] items-center gap-2 rounded-[14px] px-[18px] letra-[14.5px] font-bold disabled:opacity-50"
        >
          <IconoCobrar size={20} />
          Cobrar
        </button>
      </div>
    );
    pantalla = esTablet ? (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
        {elCatalogo(false, null)}
        <div className="flex items-center gap-3">{aquiOLlevar(true)}</div>
        {!verElPedido && laBarra}
      </div>
    ) : (
      <div className="relative flex min-h-0 flex-1 flex-col">
        {elCatalogo(true, aquiOLlevar(true))}
        {!verElPedido && laBarra}
      </div>
    );
  }

  return (
    <div className="fondo-con-luz flex h-pantalla flex-col text-texto">
      <LaBarraDeArriba titulo="Venta rápida" />
      {/* El interlineado de la maqueta (1,35), solo en la pantalla: las hojas, como siempre. */}
      <div className="flex min-h-0 flex-1 flex-col leading-[1.35]">{pantalla}</div>
      <LaBarraDeAbajo />

      {/* Mientras se cobra, la hoja se aparta: es un <dialog> y tapaba la ventana de Cobrar. */}
      {verElPedido && !tumbada && cobrando === null && (
        <Hoja
          abierta
          titulo={`Venta rápida${nombre.trim() === '' ? '' : ` · ${nombre.trim()}`}`}
          alCerrar={() => {
            setVerElPedido(false);
          }}
          pie={elPie ?? undefined}
        >
          <div className="flex flex-col gap-2 pt-e2">
            {lasLineas}
            {vaciar}
          </div>
        </Hoja>
      )}

      {cobrando !== null && (
        <ElCobro
          cuentaId={cobrando.cuentaId}
          forma={cobrando.forma}
          alAcabar={() => {
            setCobrando(null);
            olvidarAMedias();
            deNuevo();
            setAviso('Cobrado. Otra venta.');
          }}
          alVolver={() => {
            // Sigue a medias: al volver aquí se ve para cobrarla, y también está en «Para llevar».
            setCobrando(null);
            setFallo(null);
          }}
          alDejarloEnLaCaja={() => {
            // En el comandero, el efectivo va a la caja: la venta ya está hecha aquí.
            setCobrando(null);
            olvidarAMedias();
            deNuevo();
            setAviso('El efectivo, para la caja. Otra venta.');
          }}
        />
      )}

      <Hoja
        abierta={poniendoNombre}
        ajustada
        titulo="Nombre o número"
        alCerrar={() => {
          setPoniendoNombre(false);
        }}
      >
        <form
          className="flex flex-col gap-e3 pb-e2"
          onSubmit={(e) => {
            e.preventDefault();
            setPoniendoNombre(false);
          }}
        >
          <label htmlFor="nombre-de-la-venta" className="font-semibold">
            Para cantarlo cuando salga
          </label>
          <input
            id="nombre-de-la-venta"
            value={nombre}
            maxLength={40}
            autoFocus
            onChange={(e) => {
              setNombre(e.target.value);
            }}
            placeholder="Laura, o el 23"
            className="min-h-toque rounded-[14px] border border-borde bg-fondo px-e3 text-cuerpo"
          />
          <button
            type="submit"
            className="boton-naranja-grande min-h-toque-cocina rounded-[14px] font-bold"
          >
            Listo
          </button>
        </form>
      </Hoja>

      <Hoja
        abierta={pasando}
        ajustada
        titulo="Pasar a una mesa"
        alCerrar={() => {
          setPasando(false);
        }}
      >
        <p className="mb-e3 text-secundario text-texto-suave">
          Lo ticado se va a esa mesa, a cocina y a la barra, sin cobrar. Si está libre, se abre.
        </p>
        {mesas.length === 0 ? (
          <Aviso tono="info" titulo="Sin mesas en el plano">
            Dibuja la sala en Ajustes para poder pasar una venta a una mesa.
          </Aviso>
        ) : (
          <div className="grid grid-cols-3 gap-e2 pb-e2 sm:grid-cols-4">
            {mesas.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-label={`Mesa ${m.nombre}: ${m.cuenta === null ? 'libre' : 'ocupada'}`}
                onClick={() => {
                  void pasarA(m);
                }}
                className={[
                  'flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-[18px] font-bold',
                  m.cuenta === null ? 'relieve-fuerte' : 'bg-[var(--naranja-tinte)]',
                ].join(' ')}
              >
                <span className="letra-[24px] font-extrabold leading-none text-texto">
                  {m.nombre}
                </span>
                <span
                  className={`letra-[12px] font-semibold ${m.cuenta === null ? 'text-texto-tenue' : 'text-[var(--naranja-letra)]'}`}
                >
                  {m.cuenta === null ? 'Libre' : 'Ocupada'}
                </span>
              </button>
            ))}
          </div>
        )}
      </Hoja>
    </div>
  );
}

/**
 * **«Tienes un cobro a medias»** (0153, fallo 1): la venta que se mandó y no se cobró, con sus platos
 * y lo que falta por cobrar, y un toque por método para seguir donde se dejó. Si ya se cobró o se
 * cerró desde otro sitio, se olvida sola.
 */
function LaVentaAMedias({
  cuentaId,
  conectado,
  formas,
  sinCajon,
  alCobrar,
  alDejarla,
}: {
  readonly cuentaId: string;
  readonly conectado: boolean;
  readonly formas: readonly FormaDePago[];
  readonly sinCajon: boolean;
  readonly alCobrar: (forma: FormaDePago) => void;
  readonly alDejarla: () => void;
}) {
  const mesa = usarLaMesa(cuentaId, conectado);
  const yaNoEsta =
    mesa.data?.abierta === false ||
    (mesa.error instanceof FalloDeLaSala &&
      (mesa.error.error.codigo === 'no_existe' || mesa.error.error.codigo === 'ya_hecho'));
  useEffect(() => {
    if (yaNoEsta) alDejarla();
  }, [yaNoEsta, alDejarla]);

  if (mesa.data === undefined) {
    return <p className="py-e6 text-center text-texto-suave">Buscando la venta a medias…</p>;
  }
  const platos = mesa.data.platos.filter((p) => p.estado !== 'quitado' && p.parteDe === null);
  const falta = mesa.data.totalCentimos - (mesa.data.cobrado?.importe ?? 0);
  return (
    <div className="flex flex-col gap-e3 py-e2">
      <div
        role="status"
        className="flex items-start gap-e3 rounded-[16px] bg-info-suave p-e3 text-info"
      >
        <IconoReintentar size={20} aria-hidden className="mt-[2px] shrink-0" />
        <div>
          <p className="font-bold">Tienes un cobro a medias</p>
          <p className="text-secundario">
            Venta rápida · {String(platos.length)} {platos.length === 1 ? 'plato' : 'platos'} ·{' '}
            {eurosConSimbolo(falta)}. Sigue donde lo dejaste.
          </p>
        </div>
      </div>
      <ul className="flex flex-col">
        {platos.map((p, i) => (
          <li
            key={p.id}
            className={[
              'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-1 py-[10px]',
              i > 0 ? 'border-t border-[var(--linea-vidrio)]' : '',
            ].join(' ')}
          >
            <span className="min-w-0">
              <b className="block letra-[15px] font-semibold [overflow-wrap:break-word]">
                {p.nombre}
              </b>
              <small className="mt-px block letra-[12.5px] font-semibold text-texto-tenue">
                {String(p.cantidad)} × {eurosConSimbolo(p.precioCentimos)}
              </small>
            </span>
            <b className="whitespace-nowrap letra-[15px] font-extrabold tabular-nums">
              {eurosConSimbolo(p.precioCentimos * p.cantidad)}
            </b>
          </li>
        ))}
      </ul>
      <div className="flex items-end justify-between gap-3 border-t border-[var(--linea-vidrio)] pt-3">
        <span className="letra-[13px] font-semibold text-texto-suave">Por cobrar</span>
        <b className="letra-[34px] font-extrabold leading-none tracking-[-0.02em] tabular-nums">
          {eurosConSimbolo(falta)}
        </b>
      </div>
      <div
        className="grid gap-e2"
        style={{ gridTemplateColumns: `repeat(${String(formas.length)}, minmax(0, 1fr))` }}
      >
        {formas.map((f) => (
          <BotonDelMetodo
            key={f}
            forma={f}
            sinCajon={sinCajon}
            apagado={falta <= 0}
            onClick={() => {
              alCobrar(f);
            }}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={alDejarla}
        className="min-h-toque rounded-[14px] text-secundario font-bold text-texto-suave underline underline-offset-4"
      >
        Dejarla en «Para llevar» y empezar otra
      </button>
    </div>
  );
}

/** Lo que falta por cobrar de la venta a medias, para la barra de la tablet y el móvil. */
function LoQueFaltaAMedias({
  cuentaId,
  conectado,
}: {
  readonly cuentaId: string;
  readonly conectado: boolean;
}) {
  const mesa = usarLaMesa(cuentaId, conectado);
  if (mesa.data === undefined) return <>…</>;
  return <>{eurosConSimbolo(mesa.data.totalCentimos - (mesa.data.cobrado?.importe ?? 0))}</>;
}

/** El cobro de siempre (0144), con la cuenta ya abierta y mandada, empezando en el método tocado. */
function ElCobro({
  cuentaId,
  forma,
  alAcabar,
  alVolver,
  alDejarloEnLaCaja,
}: {
  readonly cuentaId: string;
  readonly forma: FormaDePago;
  readonly alAcabar: () => void;
  readonly alVolver: () => void;
  readonly alDejarloEnLaCaja: () => void;
}) {
  const mesa = usarLaMesa(cuentaId, usarAlSegundo());
  return (
    <Cobrar
      mesa={mesa.data}
      sinMandarAqui={0}
      formaDeEntrada={forma}
      textoDeAcabar="Listo · otra venta"
      alVolver={alVolver}
      alAcabar={alAcabar}
      alDejarloEnLaCaja={alDejarloEnLaCaja}
    />
  );
}

const COMO_SE_VE_EL_METODO: Readonly<
  Record<
    'efectivo' | 'tarjeta' | 'bizum',
    { texto: string; debajo: string | null; icono: Icono; clase: string }
  >
> = {
  efectivo: { texto: 'Efectivo', debajo: 'Cajón', icono: IconoDinero, clase: 'boton-efectivo' },
  tarjeta: {
    texto: 'Tarjeta',
    debajo: 'Datáfono',
    icono: IconoCobrar,
    clase: 'boton-naranja-grande',
  },
  bizum: { texto: 'Bizum', debajo: null, icono: IconoMovil, clase: 'boton-bizum' },
};

/**
 * **Un toque por método** (la maqueta): grande, con su color, su icono y, debajo, a dónde va. En el
 * comandero el efectivo no se cobra: «Efectivo · A la caja» (0153).
 */
function BotonDelMetodo({
  forma,
  sinCajon = false,
  apagado,
  onClick,
}: {
  readonly forma: FormaDePago;
  /** En el comandero el efectivo no se cobra: «A la caja» (0153). */
  readonly sinCajon?: boolean;
  readonly apagado: boolean;
  readonly onClick: () => void;
}) {
  const como =
    forma === 'efectivo' || forma === 'tarjeta' || forma === 'bizum'
      ? COMO_SE_VE_EL_METODO[forma]
      : COMO_SE_VE_EL_METODO.tarjeta;
  const debajo = forma === 'efectivo' && sinCajon ? 'A la caja' : como.debajo;
  const Dibujo = como.icono;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={apagado}
      aria-label={`Cobrar en ${forma === 'efectivo' && sinCajon ? 'a la caja' : como.texto.toLowerCase()}`}
      className={[
        'flex h-[76px] flex-col items-center justify-center gap-[2px] rounded-[14px] letra-[15px] font-bold leading-[1.1] disabled:opacity-45',
        como.clase,
      ].join(' ')}
    >
      <Dibujo size={24} aria-hidden className="mb-[2px]" />
      {como.texto}
      {debajo !== null && <small className="letra-[11px] font-semibold opacity-85">{debajo}</small>}
    </button>
  );
}

function BotonOpcional({
  icono: Dibujo,
  texto,
  corto,
  apagado = false,
  onClick,
}: {
  readonly icono: Icono;
  readonly texto: string;
  /** Donde los dos no caben enteros (el móvil, la tablet y la caja de 1024); el nombre completo lo sigue diciendo el botón. */
  readonly corto: string;
  readonly apagado?: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={texto}
      onClick={onClick}
      disabled={apagado}
      className="relieve-fuerte flex h-12 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] px-2 letra-[13.5px] font-bold disabled:opacity-45 md:gap-2 md:letra-[14px]"
    >
      <Dibujo size={18} aria-hidden className="shrink-0" />
      <span aria-hidden className="min-w-0 truncate xl:hidden">
        {corto}
      </span>
      <span aria-hidden className="hidden min-w-0 truncate xl:inline">
        {texto}
      </span>
    </button>
  );
}
