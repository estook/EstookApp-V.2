import { useRef, useState } from 'react';
import { enGrados, enumerar, LAS_CAUSAS, OTRA_CAUSA } from '@estook/dominio';
import { Cargando, ErrorEnCristiano } from '@estook/ui';
import { IconoAtencion, IconoCamara, IconoHecho } from '@estook/iconos';
import { reducirFoto, type FotoReducida } from '../almacen/reducirFoto.ts';
import { usarLectura } from '../ganchos/usarLectura.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import type { LaRevision } from './contrato.ts';
import { ElNumeroMalo } from './AlgoVaMal.tsx';
import { losGrados } from './comoSeDice.ts';
import {
  BotonDelAppcc,
  Elegible,
  FilaDelControl,
  Nota,
  PantallaDeUnTiron,
  TarjetaDeFilas,
  VisorYTeclado,
} from './piezas.tsx';
import { usarHacerEnElAppcc } from '../ganchos/usarHacerEnElAppcc.ts';

/** Revisar un pedido que ha llegado (0236, lámina 6): temperatura y envases, y qué se hace si llega mal. */

type QueSeHace = 'devolver' | 'devolver_todo' | 'apartar' | 'quedarse';

export function RevisarElGenero({
  albaranId,
  proveedor,
  pideNumero,
  alAcabar,
}: {
  readonly albaranId: string;
  readonly proveedor: string;
  /** Con las temperaturas apuntadas, «Todo bien» pide el número. */
  readonly pideNumero: boolean;
  readonly alAcabar: () => void;
}) {
  const { cliente } = usarSesion();
  const lectura = usarLectura<{ readonly revision: LaRevision | null }>('appcc_del_pedido', {
    albaran_id: albaranId,
  });
  const { hacer, haciendo, error } = usarHacerEnElAppcc();
  const [escrito, setEscrito] = useState('');
  const [mal, setMal] = useState(false);
  const [causa, setCausa] = useState<string | null>(null);
  const [que, setQue] = useState<QueSeHace | null>(null);
  const [motivo, setMotivo] = useState('');
  const [elegidos, setElegidos] = useState<readonly string[] | null>(null);
  const [etiqueta, setEtiqueta] = useState<FotoReducida | null>(null);
  const [sinFoto, setSinFoto] = useState(false);
  const elFichero = useRef<HTMLInputElement>(null);

  const revision = lectura.data?.revision ?? null;
  // Sin internet y sin haberla leído antes, se revisa igual: sin límite escrito, manda el envase.
  const mide = revision?.mide ?? true;
  const limite = revision?.limite?.maximo ?? null;
  const grados = losGrados(escrito);
  const caliente = grados !== null && limite !== null && grados > limite;
  const productos = revision?.productos ?? [];
  const deLoDelicado = productos.filter((p) => revision?.delicados.includes(p.nombre) === true);
  const losElegidos =
    elegidos ??
    (deLoDelicado.length === 1
      ? deLoDelicado.map((p) => p.id)
      : productos.length === 1
        ? productos.map((p) => p.id)
        : []);
  const nombres = productos.filter((p) => losElegidos.includes(p.id)).map((p) => p.nombre);

  async function guardar(entrada: Readonly<Record<string, unknown>>, tocaElAlmacen = false) {
    const hecho = await hacer<{ registroId: string }>(
      'revisar_el_genero',
      { albaran_id: albaranId, ...(grados === null ? {} : { grados }), ...entrada },
      `APPCC · Pedido de ${proveedor}`,
      tocaElAlmacen,
    );
    if (hecho === null) return;
    if (etiqueta !== null && hecho.datos !== null) {
      await cliente.ejecutar('poner_foto_del_appcc', {
        registro_id: hecho.datos.registroId,
        tipo: etiqueta.tipo,
        foto: etiqueta.foto,
      });
    }
    alAcabar();
  }

  if (mal) {
    const listo =
      que !== null &&
      (caliente || causa !== null) &&
      (que !== 'devolver' || losElegidos.length > 0) &&
      (que !== 'quedarse' || motivo.trim().length > 0);
    return (
      <PantallaDeUnTiron
        nombre="El pedido no llega bien"
        paso={[2, 2]}
        alCerrar={alAcabar}
        alVolver={() => {
          setMal(false);
        }}
        pie={
          <BotonDelAppcc
            alto
            icono={<IconoHecho size={26} />}
            cargando={haciendo}
            disabled={!listo}
            onClick={() => {
              void guardar(
                {
                  como: 'mal',
                  hacer: que,
                  causa: causa ?? 'Llega caliente',
                  ...(que === 'devolver_todo' || losElegidos.length === 0
                    ? {}
                    : { productos: losElegidos }),
                  ...(que === 'quedarse' ? { motivo: motivo.trim() } : {}),
                  problema_id: crypto.randomUUID(),
                },
                que === 'devolver' || que === 'devolver_todo',
              );
            }}
          >
            Guardar
          </BotonDelAppcc>
        }
      >
        <ElNumeroMalo
          nombre={deLoDelicado.length === 1 ? (deLoDelicado[0]?.nombre ?? proveedor) : proveedor}
          hora={null}
          grados={caliente ? grados : null}
          limite={limite}
        />
        {error !== null && <ErrorEnCristiano error={error} />}
        {!caliente && (
          <>
            <h2 className="text-[1.5rem] font-extrabold leading-[1.2] tracking-[-0.02em]">
              ¿Qué ha pasado?
            </h2>
            <div role="radiogroup" aria-label="Qué ha pasado" className="flex flex-col gap-[10px]">
              {[...LAS_CAUSAS.genero, OTRA_CAUSA].map((c) => (
                <Elegible
                  key={c}
                  chica
                  elegida={causa === c}
                  titulo={c}
                  alPulsar={() => {
                    setCausa(c);
                  }}
                />
              ))}
            </div>
          </>
        )}
        <h2 className="text-[1.5rem] font-extrabold leading-[1.2] tracking-[-0.02em]">
          ¿Qué se hace?
        </h2>
        <div role="radiogroup" aria-label="Qué se hace" className="flex flex-col gap-[14px]">
          {revision?.puedeDevolver === true && (
            <>
              <Elegible
                tipo="mal"
                elegida={que === 'devolver'}
                titulo={
                  nombres.length === 1 ? `Devolver: ${nombres[0] ?? ''}` : 'Devolver una parte'
                }
                debajo="Sale de la compra y del Almacén"
                alPulsar={() => {
                  setQue('devolver');
                }}
              />
              <Elegible
                tipo="genero"
                elegida={que === 'devolver_todo'}
                titulo="Devolver todo el pedido"
                alPulsar={() => {
                  setQue('devolver_todo');
                }}
              />
            </>
          )}
          {revision?.puedeDevolver !== true && (
            <Elegible
              tipo="genero"
              elegida={que === 'apartar'}
              titulo="Apartarlo"
              debajo="No se usa. Lo devuelve quien lleva las compras"
              alPulsar={() => {
                setQue('apartar');
              }}
            />
          )}
          <Elegible
            tipo="papel"
            elegida={que === 'quedarse'}
            titulo="Quedárselo"
            debajo="Hay que decir por qué"
            alPulsar={() => {
              setQue('quedarse');
            }}
          />
        </div>
        {que === 'devolver' && productos.length > 1 && (
          <div className="flex flex-col gap-[10px]">
            <p className="text-[0.90625rem] font-bold">Qué se devuelve</p>
            {productos.map((p) => (
              <Elegible
                key={p.id}
                chica
                varias
                elegida={losElegidos.includes(p.id)}
                titulo={p.nombre}
                icono={losElegidos.includes(p.id) ? <IconoHecho size={18} /> : undefined}
                alPulsar={() => {
                  setElegidos(
                    losElegidos.includes(p.id)
                      ? losElegidos.filter((x) => x !== p.id)
                      : [...losElegidos, p.id],
                  );
                }}
              />
            ))}
          </div>
        )}
        {que === 'quedarse' && (
          <textarea
            aria-label="Por qué se queda"
            placeholder="Por qué se queda"
            value={motivo}
            maxLength={280}
            rows={2}
            onChange={(e) => {
              setMotivo(e.currentTarget.value);
            }}
            className="w-full rounded-[18px] border-2 border-borde bg-superficie px-[14px] py-[12px] text-cuerpo"
          />
        )}
      </PantallaDeUnTiron>
    );
  }

  return (
    <PantallaDeUnTiron
      nombre="Revisión del género"
      paso={[1, 1]}
      titulo={proveedor}
      guia={
        mide
          ? `Mide ${
              revision !== null && revision.delicados.length > 0 && revision.delicados.length <= 3
                ? enumerar(revision.delicados.map((d) => d.toLocaleLowerCase('es')))
                : 'lo que pide frío'
            } y mira que los envases estén limpios y enteros.`
          : 'Mira que los envases estén limpios y enteros, y el aspecto.'
      }
      alCerrar={alAcabar}
      pie={
        <>
          {caliente ? (
            <BotonDelAppcc
              alto
              icono={<IconoAtencion size={26} />}
              onClick={() => {
                setMal(true);
              }}
            >
              ¿Qué se hace?
            </BotonDelAppcc>
          ) : (
            <BotonDelAppcc
              alto
              tono="verde"
              icono={<IconoHecho size={26} />}
              cargando={haciendo}
              disabled={lectura.isLoading || (mide && pideNumero && grados === null)}
              onClick={() => {
                void guardar({ como: 'todo_bien' });
              }}
            >
              Todo bien
            </BotonDelAppcc>
          )}
          {!caliente && (
            <BotonDelAppcc
              tono="rojo"
              medio
              icono={<IconoAtencion size={20} />}
              onClick={() => {
                setMal(true);
              }}
            >
              Algo va mal
            </BotonDelAppcc>
          )}
        </>
      }
    >
      {error !== null && <ErrorEnCristiano error={error} />}
      {lectura.isLoading ? (
        <Cargando que="el pedido" />
      ) : mide ? (
        <VisorYTeclado
          titulo="Temperatura al llegar"
          limite={limite}
          escrito={escrito}
          bajoCero={limite !== null && limite < 0}
          alEscribir={setEscrito}
        />
      ) : (
        <TarjetaDeFilas>
          <FilaDelControl tipo="genero" titulo="Envases" debajo="Limpios, enteros y con etiqueta" />
          <FilaDelControl tipo="limpio" titulo="Aspecto" debajo="Fresco y sin golpes" />
        </TarjetaDeFilas>
      )}
      {revision !== null && revision.etiquetas.length > 0 && (
        <>
          <input
            ref={elFichero}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            aria-label="Foto de la etiqueta"
            onChange={(e) => {
              const fichero = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (fichero === undefined) return;
              setSinFoto(false);
              reducirFoto(fichero)
                .then(setEtiqueta)
                .catch(() => {
                  setSinFoto(true);
                });
            }}
          />
          <Elegible
            chica
            elegida={etiqueta !== null}
            tipo="papel"
            titulo={`Etiqueta: ${enumerar(revision.etiquetas)}`}
            debajo={etiqueta === null ? 'Una foto. La etiqueta se guarda 60 días' : 'Con su foto'}
            icono={
              <span className="order-last">
                {etiqueta === null ? <IconoCamara size={22} /> : <IconoHecho size={22} />}
              </span>
            }
            alPulsar={() => {
              elFichero.current?.click();
            }}
          />
          {sinFoto && <Nota tono="ambar">Esa foto no se puede usar. Prueba con otra.</Nota>}
        </>
      )}
      {limite !== null && revision?.limite != null && (
        <p className="text-center text-[0.8125rem] text-texto-suave">
          {enGrados(limite)}: {revision.limite.norma}
        </p>
      )}
    </PantallaDeUnTiron>
  );
}
