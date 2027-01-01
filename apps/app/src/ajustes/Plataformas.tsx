import { useState, type ReactNode } from 'react';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import { IconoBien, IconoDocumento } from '@estook/iconos';
import { Aviso, Boton, Cargando, ErrorEnCristiano } from '@estook/ui';
import { CLAVE_DE_COMO_VAN } from '../ganchos/usarLosAjustes.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import type { Ajuste } from '../pantallas/lasSeccionesDeAjustes.ts';
import { usarIrAUnAjuste } from '../ganchos/usarIrAUnAjuste.ts';
import { usarMandar } from '../ganchos/usarMandar.ts';
import { HojaDelAjuste } from './HojaDelAjuste.tsx';
import { Radios } from './Opciones.tsx';
import { AlPie, Que } from './piezas.tsx';

/**
 * **Uber Eats y Glovo, desde Estook** (0272), igual que en la caja (Estook TPV › Ajustes › Integraciones): las
 * dos leen y escriben lo mismo, así que da igual dónde se haga. Lo que se toca en pleno servicio (aceptar
 * solos, los minutos, abrir y cerrar) sigue en la caja, que es donde suena.
 */

interface LasPlataformas {
  readonly uber?: {
    readonly tienda: {
      readonly nombre: string;
      readonly conectadaEn: string;
      readonly conectadaPor: string | null;
    } | null;
    readonly conexion: {
      readonly tiendas: readonly {
        readonly id: string;
        readonly nombre: string;
        readonly calle: string | null;
      }[];
      readonly propuesta: string | null;
      readonly fallo: string | null;
    } | null;
  };
  readonly glovo?: {
    readonly tienda: {
      readonly codigo: string;
      readonly conectadaEn: string;
      /** Cuándo llegó el primer pedido. Nulo mientras Glovo no lo ha activado. */
      readonly activaEn: string | null;
    } | null;
  } | null;
}

const LA_CONSULTA = 'uber_eats_del_local';
const SE_RELEE = [LA_CONSULTA, CLAVE_DE_COMO_VAN, 'la_carta_en_uber'] as const;
const EN_INTEGRACIONES = 'tpv:ajustes/integraciones';

const elDia = (iso: string) =>
  new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

/** Lo que se lee al abrir la hoja: cómo está de verdad, aunque se haya tocado en la caja. */
function usarLasPlataformas() {
  return usarLectura<LasPlataformas>(LA_CONSULTA, {});
}

/** Una línea de la lista, con su botón. */
function Linea({
  titulo,
  debajo,
  boton,
  disabled = false,
  alTocar,
}: {
  readonly titulo: string;
  readonly debajo?: string;
  readonly boton: string;
  readonly disabled?: boolean;
  readonly alTocar: () => void;
}) {
  return (
    <li>
      <Que titulo={titulo} debajo={debajo} />
      <Boton tamano="s" disabled={disabled} onClick={alTocar}>
        {boton}
      </Boton>
    </li>
  );
}

/** Desconectar se pregunta: desde ese momento sus pedidos ya no entran en la caja. */
function Desconectar({
  debajo,
  ocupado,
  alHacerlo,
}: {
  readonly debajo: string;
  readonly ocupado: boolean;
  readonly alHacerlo: () => void;
}) {
  const [seguro, setSeguro] = useState(false);
  return (
    <Linea
      titulo="Desconectar"
      debajo={debajo}
      boton={seguro ? '¿Seguro? Desconectar' : 'Desconectar'}
      disabled={ocupado}
      alTocar={() => {
        if (seguro) alHacerlo();
        else setSeguro(true);
      }}
    />
  );
}

function SinSaberlo({
  ajuste,
  fallo,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly fallo: boolean;
  readonly alCerrar: () => void;
}) {
  return (
    <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
      {fallo ? (
        <Aviso tono="mal" titulo={`No se ha podido leer cómo está ${ajuste.nombre}`}>
          Vuelve a intentarlo en un momento.
        </Aviso>
      ) : (
        <Cargando que={`cómo está ${ajuste.nombre}`} lineas={3} />
      )}
    </HojaDelAjuste>
  );
}

function ElFallo({ error }: { readonly error: ErrorDeLaApi | null }) {
  return error === null ? null : <ErrorEnCristiano error={error} />;
}

const Dentro = ({ children }: { readonly children: ReactNode }) => (
  <div className="flex flex-col gap-e4">{children}</div>
);

const SOLO_UNO = (
  <Aviso tono="atencion" titulo="Solo un programa acepta tus pedidos">
    Si hoy los aceptas con otro, al conectar deja de hacerlo ese.
  </Aviso>
);

// ── Uber Eats ────────────────────────────────────────────────────────────────

export function LaHojaDeUber({
  ajuste,
  seSolto,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  /** Si se ha desconectado sola: desde cuándo, ya escrito. Nulo si no. */
  readonly seSolto: string | null;
  readonly alCerrar: () => void;
}) {
  const lectura = usarLasPlataformas();
  const { hacer, ocupado, error } = usarMandar(SE_RELEE);
  const ir = usarIrAUnAjuste();
  const [elegida, setElegida] = useState<string | null>(null);
  const uber = lectura.data?.uber;
  if (uber === undefined) {
    return <SinSaberlo ajuste={ajuste} fallo={!lectura.isLoading} alCerrar={alCerrar} />;
  }
  const { tienda, conexion } = uber;

  async function entrar() {
    // Sin el ancla: Uber vuelve con `?uber=…` detrás de la ruta, y la sección abre entonces esta hoja.
    const volverA = `${window.location.href.split('#')[0] ?? ''}#/ajustes/canales`;
    const datos = await hacer<{ direccion: string }>('empezar_a_conectar_uber', {
      volver_a: volverA,
    });
    if (datos !== null) window.location.assign(datos.direccion);
  }

  if (tienda !== null) {
    return (
      <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
        <Dentro>
          <ElFallo error={error} />
          <Aviso tono="bien" titulo={`Conectado · ${tienda.nombre}`}>
            Sus pedidos entran solos en Para llevar.
          </Aviso>
          <ul className="aj-enlista">
            <Linea
              titulo="Tu carta en Uber Eats"
              debajo="En Carta › Carta online"
              boton="Abrir"
              alTocar={() => {
                ir('/carta/carta-online?en=uber');
              }}
            />
            <Linea
              titulo="Horario, aceptar solos y comisión"
              debajo="En Estook TPV › Integraciones"
              boton="Abrir"
              alTocar={() => {
                ir(EN_INTEGRACIONES);
              }}
            />
            <Desconectar
              debajo={`Desde el ${elDia(tienda.conectadaEn)}${tienda.conectadaPor === null ? '' : ` · Por ${tienda.conectadaPor}`}`}
              ocupado={ocupado}
              alHacerlo={() => void hacer('desconectar_uber')}
            />
          </ul>
        </Dentro>
      </HojaDelAjuste>
    );
  }

  if (conexion !== null && conexion.tiendas.length > 0) {
    const marcada = elegida ?? conexion.propuesta ?? conexion.tiendas[0]?.id ?? '';
    return (
      <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
        <Dentro>
          <ElFallo error={error} />
          <p className="text-cuerpo font-semibold">Las tiendas de tu cuenta de Uber Eats</p>
          <Radios
            etiqueta="Tu tienda"
            opciones={conexion.tiendas.map((t) => ({
              valor: t.id,
              nombre: t.nombre,
              ...(t.id === conexion.propuesta
                ? { explica: 'Misma dirección que tu local' }
                : t.calle === null
                  ? {}
                  : { explica: t.calle }),
            }))}
            valor={marcada}
            alElegir={setElegida}
          />
          <AlPie>
            <Boton
              tono="principal"
              cargando={ocupado}
              textoCargando="Conectando"
              onClick={() => void hacer('conectar_la_tienda_de_uber', { tienda_id: marcada })}
            >
              Conectar esta tienda
            </Boton>
          </AlPie>
        </Dentro>
      </HojaDelAjuste>
    );
  }

  return (
    <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
      <Dentro>
        <ElFallo error={error} />
        {conexion?.fallo != null && (
          <Aviso tono="mal" titulo="No se ha podido conectar">
            {conexion.fallo}
          </Aviso>
        )}
        {seSolto === null ? (
          <p className="text-cuerpo">
            Entra con la cuenta que lleva la tienda y elige cuál es. Sus pedidos entrarán solos en
            Para llevar.
          </p>
        ) : (
          <>
            <Aviso tono="atencion" titulo="Se ha desconectado">
              Desde {seSolto} no entran pedidos. Vuelve a entrar con la cuenta que lleva la tienda.
            </Aviso>
            <p className="text-secundario text-texto-suave">
              Suele pasar si otro programa se queda la tienda, o si se quita en Uber Eats.
            </p>
          </>
        )}
        {SOLO_UNO}
        <AlPie>
          <Boton
            tono="principal"
            cargando={ocupado}
            textoCargando="Abriendo Uber Eats"
            onClick={() => void entrar()}
          >
            Entrar en Uber Eats
          </Boton>
        </AlPie>
      </Dentro>
    </HojaDelAjuste>
  );
}

// ── Glovo ────────────────────────────────────────────────────────────────────

export function LaHojaDeGlovo({
  ajuste,
  alCerrar,
}: {
  readonly ajuste: Ajuste;
  readonly alCerrar: () => void;
}) {
  const lectura = usarLasPlataformas();
  const { hacer, ocupado, error } = usarMandar(SE_RELEE);
  const ir = usarIrAUnAjuste();
  const glovo = lectura.data?.glovo;
  if (glovo === undefined || glovo === null) {
    return <SinSaberlo ajuste={ajuste} fallo={!lectura.isLoading} alCerrar={alCerrar} />;
  }
  const { tienda } = glovo;

  if (tienda === null) {
    return (
      <HojaDelAjuste ajuste={ajuste} pie="guardar" alCerrar={alCerrar}>
        <Dentro>
          <ElFallo error={error} />
          <p className="text-cuerpo">
            Te damos un código. Dáselo a tu gestor de Glovo y dile que quieres recibir los pedidos
            de este local en Estook.
          </p>
          {SOLO_UNO}
          <p className="text-secundario text-texto-suave">
            La tablet de Glovo puede quedarse, de respaldo.
          </p>
          <AlPie>
            <Boton
              tono="principal"
              cargando={ocupado}
              textoCargando="Sacándolo"
              onClick={() => void hacer('conectar_glovo')}
            >
              Dame el código
            </Boton>
          </AlPie>
        </Dentro>
      </HojaDelAjuste>
    );
  }

  const activa = tienda.activaEn !== null;
  return (
    <HojaDelAjuste ajuste={ajuste} pie="nada" alCerrar={alCerrar}>
      <Dentro>
        <ElFallo error={error} />
        {activa ? (
          <Aviso tono="bien" titulo="Conectado">
            Sus pedidos entran solos en Para llevar.
          </Aviso>
        ) : (
          <Aviso tono="info" titulo="Esperando a Glovo">
            Cuando lo activen, el primer pedido entrará solo en Para llevar.
          </Aviso>
        )}
        <ElCodigo codigo={tienda.codigo} />
        <p className="text-secundario text-texto-suave">
          {activa
            ? 'Así sabe Glovo que los pedidos son de este local.'
            : 'Dáselo a tu gestor de Glovo y dile que quieres recibir los pedidos de este local en Estook.'}
        </p>
        <ul className="aj-enlista">
          <Linea
            titulo="Abrir o cerrar, aceptar solos y comisión"
            debajo="En Estook TPV › Integraciones"
            boton="Abrir"
            alTocar={() => {
              ir(EN_INTEGRACIONES);
            }}
          />
          <Desconectar
            debajo={`Desde el ${elDia(tienda.conectadaEn)}. Los pedidos siguen en la web de Glovo`}
            ocupado={ocupado}
            alHacerlo={() => void hacer('desconectar_glovo')}
          />
        </ul>
      </Dentro>
    </HojaDelAjuste>
  );
}

/** El código del local en Glovo, grande y con su «Copiar». */
function ElCodigo({ codigo }: { readonly codigo: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="aj-codigo">
      <span className="aj-que">
        <span>Tu código para Glovo</span>
        <b>{codigo}</b>
      </span>
      <Boton
        tamano="s"
        icono={copiado ? <IconoBien size={16} /> : <IconoDocumento size={16} />}
        onClick={() => {
          // Sin permiso para el portapapeles, el código se ve grande y se dicta.
          navigator.clipboard.writeText(codigo).then(
            () => {
              setCopiado(true);
            },
            () => undefined,
          );
        }}
      >
        {copiado ? 'Copiado' : 'Copiar'}
      </Boton>
    </div>
  );
}
