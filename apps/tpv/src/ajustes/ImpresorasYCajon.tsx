import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ErrorDeLaApi } from '@estook/cliente-api';
import {
  porDondeVa,
  type AnchoDelPapel,
  type CaminoDeLaImpresora,
  type TamanoDePegatina,
} from '@estook/dominio';
import { IconoAnadir, IconoAyuda } from '@estook/iconos';
import { puedeEditar } from '@estook/permisos';
import { Boton, Cargando, ErrorEnCristiano, Hoja } from '@estook/ui';
import { usarSesion } from '../sesion/Sesion.tsx';
import { FalloDeLaSala, type DondeSale } from '../ganchos/usarLaSala.ts';
import { IconoEnSuColor, type Tono } from '../iconos.tsx';
import { DONDE_SE_DESCARGA, laCajaParaWindows } from '../datos/laCajaParaWindows.ts';
import { usarElCajon } from '../ganchos/usarElCajon.ts';
import { LaVentanaDeCobrar } from '../caja/LaVentanaDeCobrar.tsx';
import { AbrirElCajon } from '../caja/AbrirElCajon.tsx';
import { AnadirUnaImpresora } from './AnadirUnaImpresora.tsx';
import { AyudaParaConectar } from './AyudaParaConectar.tsx';
import { ElTamanoDeLaPegatina } from './LaDePegatinas.tsx';
import { elTamanoSeDice } from '../logica/elTamanoSeDice.ts';

/**
 * **Ajustes del TPV › Impresoras y cajón** (T5 · 1, decisión 0119; maquetas de T5, 2; Anexo 6.5 y
 * 11.13): las impresoras del local con cómo están, **«Buscar impresoras»** en la red del local
 * (solo dentro de la caja para Windows: la web no puede), **«Imprimir prueba» y «¿Ha salido?»**,
 * qué imprime cada una, el cajón, la de reserva, **dónde sale lo de la cocina y la barra** y **por
 * qué impresora saca cada aparato la cuenta y el ticket** (0170: en papel siempre).
 *
 * La dirección de una impresora no llega nunca aquí (Anexo 6.8): la sabe la caja que la imprime.
 *
 * **De todas las marcas** (la caja 1.10.0, decisión 0179; maqueta aprobada el 10-dic): todas en una
 * lista, con su marca, **por dónde va** (la red, USB, Bluetooth…) y cómo está; **el cajón, como una
 * más**, con si está abierto y «Abrir» (con su PIN, como el botón de arriba). **«Añadir»** busca en
 * todas partes a la vez y prueba antes de guardar; **«Ayuda para conectar»**, al lado. Y **se vuelven a
 * encontrar solas**: si el router le cambia la dirección a una, la caja la reconoce por su huella.
 */

type Imprime = 'cocina' | 'barra' | 'caja' | 'etiquetas';

interface Impresora {
  readonly id: string;
  readonly nombre: string;
  readonly modelo: string | null;
  readonly anchoMm: AnchoDelPapel;
  /** Desde la 0159 (0179); una API de antes no lo dice: es de la red. */
  readonly camino?: CaminoDeLaImpresora;
  readonly clase?: 'impresora' | 'cajon';
  readonly cajonConSensor?: boolean;
  readonly direccionCambiadaEn?: string | null;
  readonly imprime: readonly Imprime[];
  readonly tieneCajon: boolean;
  /** El tamaño de sus pegatinas, si las saca (0238). */
  readonly pegatina?: TamanoDePegatina | null;
  readonly reservaId: string | null;
  readonly estado: 'sin_saber' | 'lista' | 'poco_papel' | 'sin_papel' | 'no_responde';
  readonly vistoEn: string | null;
  readonly laImprime: string;
  readonly deEstaCaja: boolean;
}

interface LasImpresoras {
  readonly impresoras: readonly Impresora[];
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
}

interface LaCocinaYLaBarra {
  readonly avisoMin: number;
  readonly tardeMin: number;
  readonly suena: boolean;
  readonly cocinaSaleEn: DondeSale;
  readonly barraSaleEn: DondeSale;
}

const LO_QUE_IMPRIME: Readonly<Record<Imprime, string>> = {
  cocina: 'Cocina',
  barra: 'Barra',
  caja: 'Caja',
  etiquetas: 'Etiquetas',
};
const DE_QUE_ES: Readonly<Record<Imprime, string>> = {
  cocina: 'comandas de cocina',
  barra: 'lo de la barra',
  caja: 'la cuenta y el ticket',
  etiquetas: 'las etiquetas de cocina',
};
const TONO: Readonly<Record<Imprime, Tono>> = {
  cocina: 'verde',
  barra: 'ambar',
  caja: 'naranja',
  etiquetas: 'azul',
};

const COMO_ESTA: Readonly<Record<Impresora['estado'], { texto: string; color: string }>> = {
  sin_saber: { texto: 'Sin saber aún', color: 'text-texto-tenue' },
  lista: { texto: 'Lista', color: 'text-bien' },
  poco_papel: { texto: 'Poco papel', color: 'text-atencion' },
  sin_papel: { texto: 'Sin papel', color: 'text-mal' },
  no_responde: { texto: 'No responde', color: 'text-mal' },
};

const DONDE: readonly { readonly valor: DondeSale; readonly texto: string }[] = [
  { valor: 'pantalla', texto: 'Pantalla' },
  { valor: 'papel', texto: 'Papel' },
  { valor: 'las_dos', texto: 'Las dos' },
];

export function ImpresorasYCajon() {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const caja = laCajaParaWindows();
  const cajonAhora = usarElCajon();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<Impresora | null>(null);
  const [anadiendo, setAnadiendo] = useState(false);
  const [ayuda, setAyuda] = useState(false);
  const [abrirElCajon, setAbrirElCajon] = useState(false);

  const lista = useQuery({
    queryKey: ['las_impresoras'],
    queryFn: async () => {
      const respuesta = await cliente.consultar<LasImpresoras>('las_impresoras');
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
    refetchInterval: 15_000,
  });

  async function volverALeer() {
    await cache.invalidateQueries({ queryKey: ['las_impresoras'] });
    await cache.invalidateQueries({ queryKey: ['sala'] });
  }

  async function hacer(nombre: string, entrada: unknown, hecho: string): Promise<boolean> {
    setError(null);
    setAviso(null);
    const respuesta = await cliente.ejecutar(nombre, entrada);
    if (!respuesta.ok) {
      setError(respuesta.error);
      return false;
    }
    setAviso(hecho);
    await volverALeer();
    return true;
  }

  if (lista.isLoading) return <Cargando que="las impresoras" />;
  if (lista.data === undefined) {
    return lista.error instanceof FalloDeLaSala ? (
      <ErrorEnCristiano error={lista.error.error} />
    ) : null;
  }
  const datos = lista.data;
  const impresoras = datos.impresoras.filter((i) => i.clase !== 'cajon');
  const cajones = datos.impresoras.filter((i) => i.clase === 'cajon' || i.tieneCajon);
  const conPocoPapel = impresoras.filter(
    (i) => i.estado === 'poco_papel' || i.estado === 'sin_papel' || i.estado === 'no_responde',
  );
  const encontradaSola = datos.impresoras
    .filter((i) => (i.direccionCambiadaEn ?? null) !== null)
    .sort((a, b) => (b.direccionCambiadaEn ?? '').localeCompare(a.direccionCambiadaEn ?? ''))[0];

  return (
    <div className="flex max-w-[48rem] flex-col gap-e5">
      <div className="flex flex-wrap items-center gap-e3">
        <div className="flex min-w-0 flex-1 flex-col max-[479px]:basis-full">
          <h1 className="text-cifra-media font-bold">Impresoras y cajón</h1>
          <span className="text-secundario text-texto-tenue">
            {[
              impresoras.length === 1 ? '1 impresora' : `${String(impresoras.length)} impresoras`,
              cajones.length === 0
                ? 'sin cajón'
                : cajones.length === 1
                  ? '1 cajón'
                  : `${String(cajones.length)} cajones`,
              ...conPocoPapel.map(
                (i) => `${i.nombre} con ${COMO_ESTA[i.estado].texto.toLowerCase()}`,
              ),
            ].join(' · ')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setAyuda(true);
          }}
          className="flex min-h-toque items-center gap-e2 px-e2 font-bold text-texto-suave"
        >
          <IconoAyuda size={20} aria-hidden />
          Ayuda para conectar
        </button>
        {caja !== null && (
          <button
            type="button"
            onClick={() => {
              setAnadiendo(true);
            }}
            className="boton-naranja flex min-h-toque items-center gap-e2 rounded-[12px] px-e4 font-bold"
          >
            <IconoAnadir size={20} aria-hidden />
            Añadir
          </button>
        )}
      </div>

      {error !== null && <ErrorEnCristiano error={error} />}
      {aviso !== null && (
        <p role="status" className="font-semibold text-bien">
          {aviso}
        </p>
      )}

      {caja === null && <DescargaLaCaja />}

      <section aria-label="Las impresoras" className="flex flex-col rounded-mayor bg-superficie">
        {datos.impresoras.length === 0 && (
          <p className="p-e5 text-secundario text-texto-tenue">
            {caja === null
              ? 'Ninguna todavía. Se añaden desde la caja para Windows, que las encuentra solas.'
              : 'Ninguna todavía. «Añadir» las encuentra en la red, por USB y por Bluetooth.'}
          </p>
        )}
        {impresoras.map((i) => {
          const estado = COMO_ESTA[i.estado];
          const principal = i.imprime[0] ?? 'caja';
          const reserva = datos.impresoras.find((x) => x.id === i.reservaId)?.nombre ?? null;
          return (
            <div
              key={i.id}
              className="flex flex-wrap items-center gap-e3 border-b border-borde p-e4 last:border-b-0"
            >
              <IconoEnSuColor
                dibujo={i.pegatina == null ? 'impresora' : 'producto'}
                tono={TONO[principal]}
              />
              <div className="flex min-w-0 flex-[1_1_14rem] flex-col">
                <span className="font-bold">{i.nombre}</span>
                <span className="text-secundario text-texto-tenue">
                  {[
                    i.modelo ?? 'Impresora',
                    porDondeVa(i.camino ?? 'red'),
                    i.pegatina == null ? null : elTamanoSeDice(i.pegatina),
                    i.imprime.length === 0
                      ? 'no imprime nada aún'
                      : i.imprime.map((x) => DE_QUE_ES[x]).join(', '),
                    reserva === null ? null : `si falla, por ${reserva}`,
                    i.deEstaCaja ? null : `la imprime ${i.laImprime}`,
                  ]
                    .filter((x) => x !== null)
                    .join(' · ')}
                </span>
              </div>
              <span className={`text-secundario font-bold ${estado.color}`}>{estado.texto}</span>
              <Boton
                tono="secundario"
                onClick={() =>
                  void hacer(
                    'imprimir_prueba',
                    { impresora_id: i.id },
                    `Sale la prueba por ${i.nombre}.`,
                  )
                }
              >
                Prueba
              </Boton>
              <Boton
                tono="texto"
                onClick={() => {
                  setEditando(i);
                }}
              >
                Cambiar
              </Boton>
            </div>
          );
        })}
        {cajones.map((c) => {
          const suelto = c.clase === 'cajon';
          const sabe = c.deEstaCaja && c.cajonConSensor === true && cajonAhora.estado !== null;
          return (
            <div
              key={`cajon-${c.id}`}
              className="flex flex-wrap items-center gap-e3 border-b border-borde p-e4 last:border-b-0"
            >
              <IconoEnSuColor dibujo="cajon" tono="azul" />
              <div className="flex min-w-0 flex-[1_1_14rem] flex-col">
                <span className="font-bold">{suelto ? c.nombre : 'El cajón'}</span>
                <span className="text-secundario text-texto-tenue">
                  {[
                    suelto ? porDondeVa(c.camino ?? 'usb') : `enchufado a ${c.nombre}`,
                    c.cajonConSensor === true
                      ? 'avisa cuando se queda abierto'
                      : 'no dice si está abierto',
                    c.deEstaCaja ? null : `es de ${c.laImprime}`,
                  ]
                    .filter((x) => x !== null)
                    .join(' · ')}
                </span>
              </div>
              {sabe && (
                <span
                  className={`text-secundario font-bold ${cajonAhora.estado === 'abierto' ? 'text-atencion' : 'text-bien'}`}
                >
                  {cajonAhora.estado === 'abierto' ? 'Abierto' : 'Cerrado'}
                </span>
              )}
              {c.deEstaCaja && (
                <Boton
                  tono="secundario"
                  onClick={() => {
                    setAbrirElCajon(true);
                  }}
                >
                  Abrir
                </Boton>
              )}
              {suelto && (
                <Boton
                  tono="texto"
                  onClick={() => {
                    setEditando(c);
                  }}
                >
                  Cambiar
                </Boton>
              )}
            </div>
          );
        })}
      </section>

      {datos.impresoras.some((i) => i.clase !== 'cajon') && (
        <section aria-label="Se vuelven a encontrar solas" className="flex flex-col gap-e1 px-e1">
          <span className="font-bold">Se vuelven a encontrar solas</span>
          <span className="text-secundario text-texto-suave">
            {encontradaSola === undefined
              ? 'Si el router le cambia la dirección a una, o la cambias de agujero USB, la caja la reconoce y sigue imprimiendo.'
              : `${encontradaSola.nombre} cambió de dirección ${cuandoFue(encontradaSola.direccionCambiadaEn ?? '')}: la caja la reconoció y siguió imprimiendo.`}
          </span>
        </section>
      )}

      <DondeSaleCadaCosa datos={datos} alGuardar={volverALeer} />

      <LosPapelesDeCadaAparato impresoras={impresoras.filter((i) => i.pegatina == null)} />

      {editando !== null && (
        <Hoja
          abierta
          titulo={editando.nombre}
          alCerrar={() => {
            setEditando(null);
          }}
        >
          <ElEditor
            impresora={editando}
            lasDemas={impresoras.filter((x) => x.id !== editando.id && x.pegatina == null)}
            alGuardar={async (entrada, hecho) => {
              const bien = await hacer('guardar_impresora', entrada, hecho);
              if (bien) setEditando(null);
            }}
            alQuitar={async (id) => {
              const bien = await hacer('quitar_impresora', { impresora_id: id }, 'Quitada.');
              if (bien) setEditando(null);
            }}
          />
        </Hoja>
      )}

      {anadiendo && (
        <LaVentanaDeCobrar
          que="Añadir una impresora o un cajón"
          titulo=""
          alVolver={() => {
            setAnadiendo(false);
          }}
        >
          <AnadirUnaImpresora
            lasDelLocal={datos.impresoras}
            local={yo.local?.nombre ?? 'Tu local'}
            alGuardar={async (entrada) => {
              const respuesta = await cliente.ejecutar('guardar_impresora', entrada);
              if (!respuesta.ok) return respuesta.error;
              await volverALeer();
              return null;
            }}
            alAcabar={() => {
              setAnadiendo(false);
            }}
            alAyuda={() => {
              setAnadiendo(false);
              setAyuda(true);
            }}
          />
        </LaVentanaDeCobrar>
      )}

      {ayuda && (
        <LaVentanaDeCobrar
          que="Ayuda para conectar"
          titulo=""
          alVolver={() => {
            setAyuda(false);
          }}
        >
          <AyudaParaConectar />
        </LaVentanaDeCobrar>
      )}

      {abrirElCajon && (
        <LaVentanaDeCobrar
          que="Abrir el cajón"
          titulo=""
          alVolver={() => {
            setAbrirElCajon(false);
          }}
        >
          <AbrirElCajon
            alAcabar={() => {
              setAbrirElCajon(false);
            }}
          />
        </LaVentanaDeCobrar>
      )}
    </div>
  );
}

/** «ayer a las 18:20», «hoy a las 9:05», «el 3 de dic.» */
function cuandoFue(iso: string): string {
  const cuando = new Date(iso);
  if (Number.isNaN(cuando.getTime())) return 'hace poco';
  const hora = cuando.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const hoy = new Date(Date.now());
  const ayer = new Date(hoy);
  ayer.setDate(hoy.getDate() - 1);
  if (cuando.toDateString() === hoy.toDateString()) return `hoy a las ${hora}`;
  if (cuando.toDateString() === ayer.toDateString()) return `ayer a las ${hora}`;
  return `el ${cuando.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}`;
}

/** Fuera del programa: la web no puede hablar con una impresora (Anexo 6.1). */
function DescargaLaCaja() {
  return (
    <section className="flex flex-col gap-e3 rounded-mayor border-2 border-info bg-info-suave p-e5">
      <span className="text-seccion font-bold">Para imprimir, descarga la caja para Windows</span>
      <span className="text-secundario">
        Es esta misma caja en un programa: imprime las comandas y la cuenta, abre el cajón y, más
        adelante, sigue sin internet. Al abrirla, pásale esta caja con el código de Aparatos › esta
        caja › «Pasar a la app».
      </span>
      <div className="flex flex-wrap gap-e3">
        <a
          href={DONDE_SE_DESCARGA}
          className="inline-flex min-h-toque items-center rounded-grande bg-naranja px-e5 font-bold text-sobre-naranja"
        >
          Descargar
        </a>
      </div>
      <span className="text-secundario text-texto-tenue">
        La primera vez, Windows puede decir «Windows protegió su PC»: toca «Más información» y
        «Ejecutar de todas formas».
      </span>
    </section>
  );
}

function ElEditor({
  impresora,
  lasDemas,
  alGuardar,
  alQuitar,
}: {
  readonly impresora: Impresora;
  readonly lasDemas: readonly Impresora[];
  readonly alGuardar: (entrada: Record<string, unknown>, hecho: string) => Promise<void>;
  readonly alQuitar: (id: string) => Promise<void>;
}) {
  // Lo que falta por imprimir en el local se propone primero: la primera, la de la cocina.
  const falta = (['cocina', 'caja', 'barra'] as const).find(
    (x) => !lasDemas.some((i) => i.imprime.includes(x)),
  );
  const [nombre, setNombre] = useState(impresora.nombre || LO_QUE_IMPRIME[falta ?? 'cocina']);
  const [imprime, setImprime] = useState<readonly Imprime[]>(impresora.imprime);
  const [tieneCajon, setTieneCajon] = useState(impresora.tieneCajon);
  const [reservaId, setReservaId] = useState<string | null>(impresora.reservaId);
  const [anchoMm, setAnchoMm] = useState<AnchoDelPapel>(impresora.anchoMm);
  const esCajon = impresora.clase === 'cajon';
  const [pegatina, setPegatina] = useState<TamanoDePegatina | null>(impresora.pegatina ?? null);
  const dePegatinas = impresora.pegatina != null;
  const [ocupado, setOcupado] = useState(false);
  const [seguro, setSeguro] = useState(false);

  async function guardar() {
    setOcupado(true);
    await alGuardar(
      {
        impresora_id: impresora.id,
        nombre: nombre.trim(),
        ...(esCajon
          ? { clase: 'cajon', imprime: [], tiene_cajon: true }
          : dePegatinas
            ? { imprime: ['etiquetas'], ...(pegatina === null ? {} : { pegatina }) }
            : { ancho_mm: anchoMm, imprime, tiene_cajon: tieneCajon, reserva_id: reservaId }),
      },
      'Guardado.',
    );
    setOcupado(false);
  }

  return (
    <div className="flex flex-col gap-e5 pb-e4">
      <label className="flex flex-col gap-e2">
        <span className="text-secundario font-semibold text-texto-tenue">Cómo se llama</span>
        <input
          value={nombre}
          maxLength={40}
          onChange={(e) => {
            setNombre(e.target.value);
          }}
          className="min-h-toque rounded-grande border border-borde bg-fondo px-e4 text-cuerpo"
        />
      </label>

      {dePegatinas && (
        <ElTamanoDeLaPegatina idioma={null} elegido={pegatina} alElegir={setPegatina} />
      )}

      {!esCajon && !dePegatinas && (
        <>
          <fieldset className="flex flex-col gap-e2">
            <legend className="mb-e2 text-secundario font-semibold text-texto-tenue">
              Qué imprime
            </legend>
            <div className="flex flex-wrap gap-e2">
              {(['cocina', 'barra', 'caja'] as const).map((x) => {
                const si = imprime.includes(x);
                return (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={si}
                    onClick={() => {
                      setImprime(si ? imprime.filter((y) => y !== x) : [...imprime, x]);
                    }}
                    className={[
                      'min-h-toque rounded-grande border-2 px-e4 font-bold',
                      si ? 'border-naranja bg-naranja-suave text-naranja' : 'border-borde',
                    ].join(' ')}
                  >
                    {LO_QUE_IMPRIME[x]}
                  </button>
                );
              })}
            </div>
            <span className="text-secundario text-texto-tenue">
              Caja es la cuenta antes de cobrar, y el ticket cuando llegue el cobro.
            </span>
          </fieldset>

          <SiONo
            titulo="¿Tiene el cajón enchufado?"
            frase="El cable del cajón va a la impresora: casi siempre, a la de la caja"
            si={tieneCajon}
            alCambiar={setTieneCajon}
          />

          <label className="flex flex-col gap-e2">
            <span className="text-secundario font-semibold text-texto-tenue">
              Si no responde, sale por…
            </span>
            <select
              value={reservaId ?? ''}
              onChange={(e) => {
                setReservaId(e.target.value === '' ? null : e.target.value);
              }}
              className="min-h-toque rounded-grande border border-borde bg-fondo px-e4 text-cuerpo"
            >
              <option value="">Ninguna</option>
              {lasDemas.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nombre}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="flex flex-col gap-e2">
            <legend className="mb-e2 text-secundario font-semibold text-texto-tenue">Papel</legend>
            <div className="flex flex-wrap gap-e2">
              {([80, 58, 76] as const).map((mm) => (
                <button
                  key={mm}
                  type="button"
                  aria-pressed={anchoMm === mm}
                  onClick={() => {
                    setAnchoMm(mm);
                  }}
                  className={[
                    'min-h-toque rounded-grande border-2 px-e4 font-bold',
                    anchoMm === mm
                      ? 'border-naranja bg-naranja-suave text-naranja'
                      : 'border-borde',
                  ].join(' ')}
                >
                  {mm} mm
                </button>
              ))}
            </div>
            <span className="text-secundario text-texto-tenue">
              Casi todas las de bar son de 80 mm; las de impacto de cocina, de 76.
            </span>
          </fieldset>
        </>
      )}

      <div className="flex flex-wrap gap-e3">
        <Boton
          tono="principal"
          tamano="l"
          cargando={ocupado}
          textoCargando="Guardando"
          disabled={nombre.trim() === '' || (dePegatinas && pegatina === null)}
          onClick={() => void guardar()}
        >
          Guardar
        </Boton>
        {seguro ? (
          <Boton tono="peligro" onClick={() => void alQuitar(impresora.id)}>
            Sí, quitarla
          </Boton>
        ) : (
          <Boton
            tono="texto"
            onClick={() => {
              setSeguro(true);
            }}
          >
            {esCajon ? 'Quitar este cajón' : 'Quitar esta impresora'}
          </Boton>
        )}
      </div>
    </div>
  );
}

function SiONo({
  titulo,
  frase,
  si,
  alCambiar,
}: {
  readonly titulo: string;
  readonly frase: string;
  readonly si: boolean;
  readonly alCambiar: (si: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-e4">
      <span className="flex flex-1 flex-col">
        <span className="font-bold">{titulo}</span>
        <span className="text-secundario text-texto-tenue">{frase}</span>
      </span>
      <input
        type="checkbox"
        checked={si}
        onChange={(e) => {
          alCambiar(e.target.checked);
        }}
        className="size-7 accent-naranja"
      />
    </label>
  );
}

/** **Lo de la cocina y la barra sale en…** (0119): pantalla, papel o las dos. */
function DondeSaleCadaCosa({
  datos,
  alGuardar,
}: {
  readonly datos: LasImpresoras;
  readonly alGuardar: () => Promise<void>;
}) {
  const { cliente } = usarSesion();
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(sitio: 'cocina' | 'barra', donde: DondeSale) {
    setOcupado(true);
    setError(null);
    // Los minutos y el sonido no se tocan: se mandan como están.
    const ahora = await cliente.consultar<LaCocinaYLaBarra>('la_cocina_y_la_barra');
    if (!ahora.ok) {
      setError(ahora.error);
      setOcupado(false);
      return;
    }
    const respuesta = await cliente.ejecutar('guardar_la_cocina_y_la_barra', {
      aviso_min: ahora.datos.avisoMin,
      tarde_min: ahora.datos.tardeMin,
      suena: ahora.datos.suena,
      [sitio === 'cocina' ? 'cocina_sale_en' : 'barra_sale_en']: donde,
    });
    setOcupado(false);
    if (!respuesta.ok) setError(respuesta.error);
    else await alGuardar();
  }

  const filas: readonly {
    sitio: 'cocina' | 'barra';
    nombre: string;
    frase: string;
    valor: DondeSale;
  }[] = [
    {
      sitio: 'cocina',
      nombre: 'Cocina',
      frase: 'Con las dos, el papel lleva lo nuevo, lo marchado y lo anulado',
      valor: datos.cocinaSaleEn,
    },
    { sitio: 'barra', nombre: 'Barra', frase: 'Las bebidas, al momento', valor: datos.barraSaleEn },
  ];
  const sinImpresora = (sitio: 'cocina' | 'barra') =>
    !datos.impresoras.some((i) => i.imprime.includes(sitio));

  return (
    <section
      aria-label="Dónde sale"
      className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5"
    >
      <span className="text-seccion font-bold">Lo de la cocina y la barra sale en…</span>
      {error !== null && <ErrorEnCristiano error={error} />}
      {filas.map((f) => (
        <div key={f.sitio} className="flex flex-wrap items-center gap-e3">
          <IconoEnSuColor dibujo="cocina" tono={TONO[f.sitio]} lado={36} />
          <span className="flex min-w-0 flex-[1_1_12rem] flex-col">
            <span className="font-bold">{f.nombre}</span>
            <span className="text-secundario text-texto-tenue">
              {f.valor !== 'pantalla' && sinImpresora(f.sitio)
                ? 'Sin impresora que lo imprima: dala de alta arriba'
                : f.frase}
            </span>
          </span>
          <div
            role="radiogroup"
            aria-label={`Dónde sale lo de ${f.nombre.toLowerCase()}`}
            className="flex gap-e2"
          >
            {DONDE.map((d) => (
              <button
                key={d.valor}
                type="button"
                role="radio"
                aria-checked={f.valor === d.valor}
                disabled={ocupado}
                onClick={() => void guardar(f.sitio, d.valor)}
                className={[
                  'min-h-toque whitespace-nowrap rounded-grande border-2 px-e4 font-bold',
                  f.valor === d.valor
                    ? 'border-naranja bg-naranja-suave text-naranja'
                    : 'border-borde',
                ].join(' ')}
              >
                {d.texto}
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

interface UnAparatoQueImprime {
  readonly id: string;
  readonly nombre: string;
  readonly funcion: string;
  readonly imprimeEn?: string | null;
}

/**
 * **La cuenta y el ticket de cada aparato** (0170; Richi, 7-dic: «en impresoras y cajón, dónde salen
 * los tickets de sala»): la cuenta y el ticket salen en papel, por la impresora que se elija aquí; sin
 * elegir, por la de la caja. Lo mismo que «Saca sus tickets en» de Aparatos (0145), aquí junto a las
 * impresoras. Solo lo ve quien puede vincular aparatos (lo mismo que pide la API).
 */
function LosPapelesDeCadaAparato({ impresoras }: { readonly impresoras: readonly Impresora[] }) {
  const { cliente, yo } = usarSesion();
  const cache = useQueryClient();
  const puede = puedeEditar(yo.permisos, 'accion.vincular_aparatos');
  const [error, setError] = useState<ErrorDeLaApi | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const aparatos = useQuery({
    queryKey: ['los_aparatos'],
    enabled: puede,
    queryFn: async () => {
      const respuesta = await cliente.consultar<{ aparatos: readonly UnAparatoQueImprime[] }>(
        'los_aparatos',
      );
      if (!respuesta.ok) throw new FalloDeLaSala(respuesta.error);
      return respuesta.datos;
    },
  });
  if (!puede || impresoras.length === 0) return null;
  // Los que cobran o piden en la sala: la cocina y la barra no sacan cuentas.
  const lasQueSacan = (aparatos.data?.aparatos ?? []).filter(
    (a) => a.funcion === 'caja' || a.funcion === 'comandero',
  );
  const laDeLaCaja = impresoras.find((i) => i.imprime.includes('caja'))?.nombre ?? null;

  async function elegir(terminalId: string, impresoraId: string) {
    setOcupado(true);
    setError(null);
    const respuesta = await cliente.ejecutar('elegir_donde_imprime', {
      terminal_id: terminalId,
      impresora_id: impresoraId === '' ? null : impresoraId,
    });
    setOcupado(false);
    if (!respuesta.ok) setError(respuesta.error);
    else {
      await cache.invalidateQueries({ queryKey: ['los_aparatos'] });
      await cache.invalidateQueries({ queryKey: ['sala'] });
    }
  }

  return (
    <section
      aria-label="La cuenta y el ticket de cada aparato"
      className="flex flex-col gap-e4 rounded-mayor bg-superficie p-e5"
    >
      <span className="flex flex-col">
        <span className="text-seccion font-bold">La cuenta y el ticket de cada aparato</span>
        <span className="text-secundario text-texto-tenue">
          Salen en papel. Sin elegir, por la de la caja
          {laDeLaCaja === null ? ', y aún no hay ninguna para la caja' : ` (${laDeLaCaja})`}.
        </span>
      </span>
      {error !== null && <ErrorEnCristiano error={error} />}
      {aparatos.isLoading && <Cargando que="los aparatos" forma="lista" lineas={2} />}
      {lasQueSacan.map((a) => (
        <label key={a.id} className="flex flex-wrap items-center gap-e3">
          <span className="flex min-w-0 flex-[1_1_12rem] flex-col">
            <span className="font-bold">{a.nombre}</span>
            <span className="text-secundario text-texto-tenue">
              {a.funcion === 'caja' ? 'Caja' : 'Comandero'}
            </span>
          </span>
          <select
            value={a.imprimeEn ?? ''}
            disabled={ocupado}
            onChange={(e) => void elegir(a.id, e.currentTarget.value)}
            className="min-h-toque rounded-grande border-2 border-borde bg-fondo px-e4 font-semibold"
          >
            <option value="">La de la caja</option>
            {impresoras.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nombre}
              </option>
            ))}
          </select>
        </label>
      ))}
    </section>
  );
}
