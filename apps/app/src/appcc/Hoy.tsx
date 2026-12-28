import { useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  COMO_ES_EL_PROCESO,
  enGrados,
  LAS_INSTRUCCIONES,
  type InstruccionDelAppcc,
  type ProcesoDelAppcc,
} from '@estook/dominio';
import { clases, ErrorEnCristiano, Hoja, usarElReloj } from '@estook/ui';
import {
  IconoAdelante,
  IconoAtencion,
  IconoCubiertos,
  IconoHecho,
  IconoLeido,
  IconoLuna,
  IconoReintentar,
  IconoReloj,
  IconoReproducir,
  IconoSinConexion,
  IconoSol,
  IconoTermometro,
  IconoAlmacen,
} from '@estook/iconos';
import {
  AbrirLaCocina,
  AcabarElProceso,
  BotonDelAppcc,
  Camino,
  CaraDe,
  CerrarElDia,
  comoVaElDia,
  cuantasTocan,
  DarPorResuelto,
  deAbrir,
  deLaZona,
  deQuienEs,
  elDeAhora,
  ElAceite,
  elPedidoEsta,
  elProcesoSeLlama,
  elSaludo,
  EmpezarUnProceso,
  enMinutos,
  Etiquetar,
  FilaDelControl,
  FlechaDeSeguir,
  Heroe,
  laPastillaDelProceso,
  LaLimpieza,
  lasEtiquetasDeHoy,
  loDelAceite,
  LoEnMarcha,
  loQueLeFaltaAlProceso,
  loQueQueda,
  loQueSeEmpieza,
  losAbiertos,
  losEnMarcha,
  losEquiposDe,
  losEquiposSeLlaman,
  MedirDeNuevo,
  MedirUno,
  Momento,
  MosaicoDelControl,
  Nota,
  PastillaDelAppcc,
  Porque,
  QueHaPasado,
  QuienYCuando,
  RevisarElGenero,
  TarjetaDeFilas,
  TIPO_DEL_PROCESO,
  tocaCerrar,
  usarHacerEnElAppcc,
  vaPorHoras,
  type AppccDeHoy,
  type ComoVaElPaso,
  type PedidoDeHoy,
  type Problema,
  type TareaDeHoy,
  type TareaDeLimpieza,
  type UnaFreidora,
  type UnProceso,
} from '@estook/appcc';
import { usarHayRed } from '../ganchos/usarLaRed.ts';
import { usarQueHacer } from '../ganchos/usarQueHacer.ts';
import { usarSesion } from '../sesion/Sesion.tsx';
import { LaRetiradaEntera } from './sanidad/Retirada.tsx';
import { UnaInstruccion } from './sanidad/UnaInstruccion.tsx';
import { TabletDeCocina } from './TabletDeCocina.tsx';

/** Hoy (0236, láminas 1, 3, 6, 15 y 17): lo que toca, en su orden, con lo primero arriba y en grande. */

type LoAbierto =
  | { readonly que: 'abrir'; readonly tareas: readonly TareaDeHoy[] }
  | { readonly que: 'limpieza' }
  | { readonly que: 'genero'; readonly pedido: PedidoDeHoy }
  | { readonly que: 'contar'; readonly problema: Problema }
  | { readonly que: 'medir'; readonly problema: Problema }
  | { readonly que: 'resolver'; readonly problema: Problema }
  | { readonly que: 'cerrar' }
  | { readonly que: 'medir_uno' }
  | { readonly que: 'empezar'; readonly proceso: ProcesoDelAppcc }
  | { readonly que: 'acabar'; readonly proceso: UnProceso }
  | { readonly que: 'etiquetar'; readonly proceso: UnProceso | null }
  | { readonly que: 'aceite'; readonly freidora: UnaFreidora }
  | { readonly que: 'tablet' }
  | { readonly que: 'leer'; readonly instruccion: InstruccionDelAppcc }
  | { readonly que: 'retirada'; readonly id: string }
  | { readonly que: 'algo_va_mal'; readonly id: string };

export function Hoy({
  datos,
  apuntando,
  alCerrarApuntar,
  alConfigurar,
}: {
  readonly datos: AppccDeHoy;
  /** El menú del botón «Apuntar». */
  readonly apuntando: boolean;
  readonly alCerrarApuntar: () => void;
  readonly alConfigurar: () => void;
}) {
  const { cliente } = usarSesion();
  const cache = useQueryClient();
  const conRed = usarHayRed();
  const [abierto, setAbierto] = useState<LoAbierto | null>(null);
  const [recienResuelto, setRecienResuelto] = useState<string | null>(null);
  const { hacer, haciendo, error } = usarHacerEnElAppcc();

  // Lo de cada pedido por revisar, traído antes: así se revisa en la puerta aunque allí no haya señal.
  const porRevisar = datos.pedidos
    .filter((p) => p.estado === 'por_revisar' && p.albaranId !== null)
    .map((p) => p.albaranId)
    .join(',');
  useEffect(() => {
    for (const id of porRevisar === '' ? [] : porRevisar.split(',')) {
      cache
        .query({
          queryKey: ['appcc_del_pedido', { albaran_id: id }],
          queryFn: async () => {
            const respuesta = await cliente.consultar('appcc_del_pedido', { albaran_id: id });
            if (!respuesta.ok) throw new Error(respuesta.error.codigo);
            return respuesta.datos;
          },
        })
        .catch(() => undefined);
    }
  }, [porRevisar, cache, cliente]);

  const cerrar = () => {
    setAbierto(null);
  };
  const { lleva, configura } = datos.puede;
  const deLaManana = datos.tareas.filter(deAbrir);
  const zonas = datos.tareas.filter((t): t is TareaDeLimpieza => t.tipo === 'limpieza');
  const aceites = datos.tareas.filter((t) => t.tipo === 'aceite');
  const abiertos = losAbiertos(datos);
  const cocina = datos.cocina ?? null;
  const enMarcha = losEnMarcha(datos);
  const etiquetas = lasEtiquetasDeHoy(datos);
  const ahora = usarElReloj(10_000);

  const resolver = (problema: Problema) => {
    setAbierto(
      problema.deQue === 'equipo' ? { que: 'medir', problema } : { que: 'resolver', problema },
    );
  };
  // Los dos botones del widget del Panel (0239) llegan aquí con lo suyo ya abierto.
  usarQueHacer('abrir-la-cocina', () => {
    const tareas = deLaManana.filter((t) => !t.hecha);
    if (tareas.length > 0) setAbierto({ que: 'abrir', tareas });
  });
  usarQueHacer('medir-ahora', () => {
    const suyo = abiertos.find((p) => p.deQue === 'equipo');
    if (suyo !== undefined) resolver(suyo);
  });
  const limpiar = (t: TareaDeLimpieza, nombre: string) => {
    void hacer(
      'apuntar_en_el_appcc',
      { cosas: [{ que: 'limpieza', zona_id: t.zonaId }] },
      `APPCC · Limpieza: ${nombre}`,
    );
  };

  // Por dónde va: lo primero sin hacer, y lo demás espera.
  const enOrden = [
    ...deLaManana.map((t) => ({ clave: t.clave, hecho: t.hecha })),
    ...datos.pedidos
      .filter((p) => p.estado !== 'por_llegar')
      .map((p) => ({ clave: p.clave, hecho: elPedidoEsta(p) })),
    ...aceites.map((t) => ({ clave: t.clave, hecho: t.hecha })),
    ...(lleva
      ? zonas.length > 0
        ? [{ clave: 'limpieza', hecho: zonas.every((z) => z.hecha) }]
        : []
      : zonas.map((z) => ({ clave: z.clave, hecho: z.hecha }))),
    ...(lleva ? [{ clave: 'cierre', hecho: datos.cierre !== null }] : []),
  ];
  const elPrimero = enOrden.find((x) => !x.hecho)?.clave ?? null;
  const como = (clave: string, hecho: boolean): ComoVaElPaso =>
    hecho ? 'hecho' : clave === elPrimero ? 'ahora' : 'luego';

  const pasoDeAbrir = (t: TareaDeHoy) => ({
    clave: t.clave,
    como: como(t.clave, t.hecha),
    dentro: (
      <FilaDeAbrir
        datos={datos}
        tarea={t}
        conSitio={deLaManana.filter((x) => x.tipo === 'temperaturas').length > 1}
        alPulsar={() => {
          setAbierto({ que: 'abrir', tareas: [t] });
        }}
      />
    ),
  });

  const llegados = datos.pedidos.filter((p) => p.estado !== 'por_llegar');
  const porLlegar = datos.pedidos.filter((p) => p.estado === 'por_llegar');
  const pasoDelPedido = (p: PedidoDeHoy) => ({
    clave: p.clave,
    como: p.estado === 'sin_revisar' ? ('luego' as const) : como(p.clave, elPedidoEsta(p)),
    dentro: (
      <FilaDelPedido
        pedido={p}
        alRevisar={() => {
          setAbierto({ que: 'genero', pedido: p });
        }}
      />
    ),
  });

  const delCierre = [
    ...aceites.flatMap((t) => {
      const freidora = cocina?.freidoras.find((f) => f.id === t.freidoraId);
      return freidora === undefined
        ? []
        : [
            {
              clave: t.clave,
              como: como(t.clave, t.hecha),
              dentro: (
                <FilaDelControl
                  tipo="aceite"
                  titulo={freidora.nombre}
                  debajo={loDelAceite(freidora, datos.dia)}
                  aLaDerecha={t.hizo !== null ? <QuienYCuando hizo={t.hizo} /> : <FlechaDeSeguir />}
                  alPulsar={() => {
                    setAbierto({ que: 'aceite', freidora });
                  }}
                />
              ),
            },
          ];
    }),
    // Se fríe y no se sabe con cuántas: se le dice a quien puede ponerlas, y a nadie más.
    ...(configura && cocina?.hace.includes('freir') === true && cocina.freidoras.length === 0
      ? [
          {
            clave: 'freidoras',
            como: 'luego' as const,
            dentro: (
              <FilaDelControl
                tipo="aceite"
                titulo="Freidoras"
                debajo="Falta decir cuántas hay"
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={alConfigurar}
              />
            ),
          },
        ]
      : []),
    ...(lleva && zonas.length > 0
      ? [
          {
            clave: 'limpieza',
            como: como(
              'limpieza',
              zonas.every((z) => z.hecha),
            ),
            dentro: (
              <FilaDeLaLimpieza
                datos={datos}
                zonas={zonas}
                alPulsar={() => {
                  setAbierto({ que: 'limpieza' });
                }}
              />
            ),
          },
        ]
      : zonas.map((z) => {
          const zona = datos.zonas.find((x) => x.id === z.zonaId);
          return {
            clave: z.clave,
            como: como(z.clave, z.hecha),
            dentro: (
              <FilaDelControl
                tipo="limpio"
                titulo={zona?.nombre ?? 'Limpieza'}
                debajo={zona === undefined ? undefined : deLaZona(zona, z, datos.dia)}
                aLaDerecha={
                  z.hizo !== null ? (
                    <QuienYCuando hizo={z.hizo} />
                  ) : (
                    <BotonDelAppcc
                      tono="verde"
                      icono={<IconoHecho size={18} />}
                      disabled={haciendo}
                      aria-label={`${zona?.nombre ?? 'Limpieza'}, hecho`}
                      onClick={() => {
                        limpiar(z, zona?.nombre ?? '');
                      }}
                    >
                      Hecho
                    </BotonDelAppcc>
                  )
                }
              />
            ),
          };
        })),
    ...(lleva
      ? [
          {
            clave: 'cierre',
            como: como('cierre', datos.cierre !== null),
            dentro: (
              <FilaDelControl
                tipo="sanidad"
                titulo="Cerrar el día"
                debajo={
                  datos.cierre !== null
                    ? 'APPCC del día, cerrado'
                    : datos.plan?.cierraA == null
                      ? 'Al acabar'
                      : `Desde las ${datos.plan.cierraA}`
                }
                aLaDerecha={
                  datos.cierre !== null ? <QuienYCuando hizo={datos.cierre} /> : <FlechaDeSeguir />
                }
                {...(datos.cierre !== null
                  ? {}
                  : {
                      alPulsar: () => {
                        setAbierto({ que: 'cerrar' });
                      },
                    })}
              />
            ),
          },
        ]
      : []),
  ];

  const elHeroe = (
    <LoPrimero
      datos={datos}
      recienResuelto={recienResuelto}
      alEmpezar={() => {
        setAbierto({ que: 'abrir', tareas: deLaManana.filter((t) => !t.hecha) });
      }}
      alLimpiar={() => {
        setAbierto({ que: 'limpieza' });
      }}
      alCerrarElDia={() => {
        setAbierto({ que: 'cerrar' });
      }}
      alResolver={resolver}
      alContar={(problema) => {
        setAbierto({ que: 'contar', problema });
      }}
    />
  );

  if (datos.noSeAbre && deLaManana.every((t) => !t.hecha)) {
    return (
      <Heroe
        tono="hecho"
        centrado
        sello={<SelloDeHecho />}
        titulo="Hoy no se abre"
        debajo="No hay nada que apuntar."
      />
    );
  }

  return (
    <div className="flex flex-col gap-[14px] lg:gap-e5">
      {!conRed && (
        <Nota tono="ambar" icono={<IconoSinConexion size={18} />}>
          <b className="font-extrabold">Sin internet.</b> Se puede seguir apuntando.
        </Nota>
      )}
      {error !== null && <ErrorEnCristiano error={error} />}

      <div className="lg:grid lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] lg:gap-e4">
        {elHeroe}
        {lleva && <EnUnVistazo datos={datos} />}
      </div>

      {enMarcha.length > 0 && (
        <div className="lg:hidden">
          <LoEnMarcha
            datos={datos}
            alAcabar={(proceso) => {
              setAbierto({ que: 'acabar', proceso });
            }}
          />
        </div>
      )}

      <LosProblemas
        datos={datos}
        problemas={
          recienResuelto === null
            ? abiertos
            : datos.problemas.filter((p) => p.resuelto === null || p.id === recienResuelto)
        }
        alResolver={resolver}
      />

      {(datos.retiradas ?? []).length > 0 && (
        <TarjetaDeFilas>
          {(datos.retiradas ?? []).map((r) => (
            <FilaDelControl
              key={r.id}
              tipo="mal"
              titulo={`Retirar ${r.nombre}`}
              debajo="Quedan pasos por hacer"
              aLaDerecha={<FlechaDeSeguir />}
              alPulsar={() => {
                setAbierto({ que: 'retirada', id: r.id });
              }}
            />
          ))}
        </TarjetaDeFilas>
      )}

      <div className="flex flex-col gap-[14px] lg:grid lg:grid-cols-3 lg:items-start lg:gap-e5">
        {deLaManana.length > 0 && (
          <Columna icono={<IconoSol size={20} />} titulo="Apertura">
            <Camino pasos={deLaManana.map(pasoDeAbrir)} />
          </Columna>
        )}
        {(datos.pedidos.length > 0 || lleva || enMarcha.length > 0 || etiquetas.cuantas > 0) && (
          <div
            className={clases(
              'flex flex-col gap-[14px]',
              datos.pedidos.length === 0 && etiquetas.cuantas === 0 && 'max-lg:hidden',
            )}
          >
            {(enMarcha.length > 0 || etiquetas.cuantas > 0) && (
              <div className={clases(etiquetas.cuantas === 0 && 'max-lg:hidden')}>
                <Columna icono={<IconoCubiertos size={20} />} titulo="Servicio">
                  <Camino
                    pasos={[
                      ...(etiquetas.ultima === null
                        ? []
                        : [
                            {
                              clave: 'etiquetas',
                              como: 'hecho' as const,
                              dentro: (
                                <FilaDelControl
                                  tipo="etiqueta"
                                  titulo={`${String(etiquetas.cuantas)} ${etiquetas.cuantas === 1 ? 'etiqueta' : 'etiquetas'}`}
                                  debajo={etiquetas.nombres.join(', ')}
                                  aLaDerecha={
                                    <QuienYCuando hizo={{ ...etiquetas.ultima, tarde: false }} />
                                  }
                                />
                              ),
                            },
                          ]),
                      ...enMarcha.map((p) => ({
                        clave: p.id,
                        como: 'ahora' as const,
                        soloEnElOrdenador: true,
                        dentro: (
                          <FilaDelControl
                            tipo={TIPO_DEL_PROCESO[p.que]}
                            titulo={vaPorHoras(p.que) ? p.nombre : elProcesoSeLlama(p)}
                            debajo={
                              vaPorHoras(p.que)
                                ? COMO_ES_EL_PROCESO[p.que].enMarcha
                                : loQueLeFaltaAlProceso(p, ahora)
                            }
                            aLaDerecha={
                              <PastillaDelAppcc
                                tono={
                                  vaPorHoras(p.que) && loQueQueda(p, ahora) < 0
                                    ? 'malSuave'
                                    : 'teal'
                                }
                                icono={<IconoReloj size={15} />}
                              >
                                {laPastillaDelProceso(p, datos.dia, ahora)}
                              </PastillaDelAppcc>
                            }
                            alPulsar={() => {
                              setAbierto({ que: 'acabar', proceso: p });
                            }}
                          />
                        ),
                      })),
                    ]}
                  />
                </Columna>
              </div>
            )}
            {(llegados.length > 0 || porLlegar.length === 0) && (
              <Columna
                icono={<IconoAlmacen size={20} />}
                titulo="Pedidos de hoy"
                {...(llegados.length === 0
                  ? {}
                  : {
                      junto: `${String(llegados.length)} ${llegados.length === 1 ? 'recibido' : 'recibidos'}`,
                    })}
              >
                {llegados.length === 0 ? (
                  <Nota>No ha llegado ninguno. Salen solos al registrarlos en Compras.</Nota>
                ) : (
                  <Camino pasos={llegados.map(pasoDelPedido)} />
                )}
              </Columna>
            )}
            {porLlegar.length > 0 && (
              <Columna icono={<IconoReloj size={20} />} titulo="Por llegar">
                <Camino pasos={porLlegar.map(pasoDelPedido)} />
              </Columna>
            )}
            {llegados.some((p) => p.estado === 'por_revisar' || p.estado === 'sin_revisar') && (
              <Porque titulo="Qué pasa si se deja sin revisar">
                <span>
                  Nada se para. En el historial sale «Sin revisar», con quien lo dejó. Se puede
                  revisar hasta dos días después.
                </span>
              </Porque>
            )}
          </div>
        )}
        {delCierre.length > 0 && (
          <Columna icono={<IconoLuna size={20} />} titulo="Cierre">
            <Camino pasos={delCierre} />
          </Columna>
        )}
      </div>

      {datos.ayer.length > 0 && (
        <Columna icono={<IconoReloj size={20} />} titulo="Ayer">
          <Camino
            pasos={datos.ayer.map((a) => ({
              clave: a.clave,
              como: 'falta' as const,
              dentro: (
                <FilaDelControl
                  tipo={
                    a.clave.startsWith('temperaturas')
                      ? 'frio'
                      : a.clave.startsWith('aceite')
                        ? 'aceite'
                        : 'limpio'
                  }
                  titulo={a.nombre}
                  debajo="No registrado"
                />
              ),
            }))}
          />
        </Columna>
      )}

      {(datos.porLeer ?? []).length > 0 && (
        <Columna icono={<IconoLeido size={20} />} titulo="Para leer" junto="menos de un minuto">
          <TarjetaDeFilas>
            {(datos.porLeer ?? []).map((i) => (
              <FilaDelControl
                key={i}
                tipo="papel"
                titulo={LAS_INSTRUCCIONES[i].nombre}
                debajo={`${String(LAS_INSTRUCCIONES[i].segundos)} segundos, y una sola vez`}
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  setAbierto({ que: 'leer', instruccion: i });
                }}
              />
            ))}
          </TarjetaDeFilas>
        </Columna>
      )}

      {!conRed && (
        <Porque titulo="Se sube solo, con su hora de verdad">
          <span>
            Lo apuntado se guarda en este móvil y sale al volver internet, con la hora en que se
            hizo.
          </span>
        </Porque>
      )}

      {!lleva && (
        <BotonDelAppcc
          alto
          tono="rojo"
          icono={<IconoAtencion size={26} />}
          onClick={() => {
            setAbierto({ que: 'algo_va_mal', id: crypto.randomUUID() });
          }}
        >
          Algo va mal
        </BotonDelAppcc>
      )}

      {/* ── El menú de «Apuntar» ─────────────────────────────────────────── */}
      <Hoja abierta={apuntando} alCerrar={alCerrarApuntar} titulo="Apuntar" ajustada estrecha>
        <div className="flex flex-col gap-[14px] pt-e4">
          <TarjetaDeFilas>
            {datos.equipos.length > 0 && (
              <FilaDelControl
                tipo="frio"
                titulo="Una temperatura"
                debajo="De cualquier nevera, a cualquier hora"
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alCerrarApuntar();
                  setAbierto({ que: 'medir_uno' });
                }}
              />
            )}
            {cocina !== null &&
              loQueSeEmpieza(cocina.hace).map((q) => (
                <FilaDelControl
                  key={q.que}
                  tipo={TIPO_DEL_PROCESO[q.que]}
                  titulo={q.titulo}
                  debajo={q.debajo}
                  aLaDerecha={<FlechaDeSeguir />}
                  alPulsar={() => {
                    alCerrarApuntar();
                    setAbierto({ que: 'empezar', proceso: q.que });
                  }}
                />
              ))}
            {cocina !== null && (
              <FilaDelControl
                tipo="etiqueta"
                titulo="Etiqueta"
                debajo="De lo que se hace, se abre o se congela"
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alCerrarApuntar();
                  setAbierto({ que: 'etiquetar', proceso: null });
                }}
              />
            )}
            {cocina?.freidoras.map((f) => (
              <FilaDelControl
                key={f.id}
                tipo="aceite"
                titulo={cocina.freidoras.length === 1 ? 'Aceite' : `Aceite: ${f.nombre}`}
                debajo={loDelAceite(f, datos.dia)}
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alCerrarApuntar();
                  setAbierto({ que: 'aceite', freidora: f });
                }}
              />
            ))}
            <FilaDelControl
              tipo="mal"
              titulo="Algo va mal"
              debajo="Una avería, comida en mal estado, plagas"
              aLaDerecha={<FlechaDeSeguir />}
              alPulsar={() => {
                alCerrarApuntar();
                setAbierto({ que: 'algo_va_mal', id: crypto.randomUUID() });
              }}
            />
            {lleva && deLaManana.every((t) => !t.hecha) && (
              <FilaDelControl
                tipo="papel"
                titulo="Hoy no se abre"
                debajo="Así el día no sale como «No registrado»"
                desactivada={haciendo}
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alCerrarApuntar();
                  void hacer(
                    'apuntar_en_el_appcc',
                    { cosas: [{ que: 'no_se_abre' }] },
                    'APPCC · Hoy no se abre',
                  );
                }}
              />
            )}
            {configura && (
              <FilaDelControl
                tipo="sanidad"
                titulo="Cambiar el plan"
                debajo="Neveras, limpieza, límites y quién se encarga"
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alCerrarApuntar();
                  alConfigurar();
                }}
              />
            )}
            {configura && cocina !== null && (
              <FilaDelControl
                tipo="tablet"
                titulo="Tablet de cocina"
                debajo="El APPCC en la pared, sin que nadie inicie sesión"
                aLaDerecha={<FlechaDeSeguir />}
                alPulsar={() => {
                  alCerrarApuntar();
                  setAbierto({ que: 'tablet' });
                }}
              />
            )}
          </TarjetaDeFilas>
        </div>
      </Hoja>

      {/* ── Lo que se hace de un tirón ───────────────────────────────────── */}
      {abierto?.que === 'abrir' && (
        <AbrirLaCocina datos={datos} tareas={abierto.tareas} alCerrar={cerrar} />
      )}
      {abierto?.que === 'limpieza' && <LaLimpieza datos={datos} alCerrar={cerrar} />}
      {abierto?.que === 'genero' && abierto.pedido.albaranId !== null && (
        <RevisarElGenero
          albaranId={abierto.pedido.albaranId}
          proveedor={abierto.pedido.proveedor}
          pideNumero={datos.plan?.apuntaTemperaturas === true}
          alAcabar={cerrar}
        />
      )}
      {abierto?.que === 'contar' && (
        <QueHaPasado problema={elDeAhora(abierto.problema, datos)} alAcabar={cerrar} />
      )}
      {abierto?.que === 'medir' && (
        <MedirDeNuevo
          problema={elDeAhora(abierto.problema, datos)}
          bajoCero={(abierto.problema.limite ?? 0) < 0}
          alAcabar={(resuelto) => {
            setRecienResuelto(resuelto ? abierto.problema.id : null);
            cerrar();
          }}
        />
      )}
      {abierto?.que === 'resolver' && (
        <DarPorResuelto problema={abierto.problema} alAcabar={cerrar} />
      )}
      {abierto?.que === 'cerrar' && (
        <CerrarElDia datos={datos} alResolver={resolver} alCerrar={cerrar} />
      )}
      {abierto?.que === 'medir_uno' && <MedirUno datos={datos} alCerrar={cerrar} />}
      {abierto?.que === 'empezar' && (
        <EmpezarUnProceso datos={datos} que={abierto.proceso} alCerrar={cerrar} />
      )}
      {abierto?.que === 'acabar' && (
        <AcabarElProceso
          proceso={abierto.proceso}
          alCerrar={cerrar}
          alEtiquetar={(proceso) => {
            setAbierto({ que: 'etiquetar', proceso });
          }}
        />
      )}
      {abierto?.que === 'etiquetar' && (
        <Etiquetar datos={datos} proceso={abierto.proceso} alCerrar={cerrar} />
      )}
      {abierto?.que === 'aceite' && (
        <ElAceite freidora={abierto.freidora} hoy={datos.dia} alCerrar={cerrar} />
      )}
      {abierto?.que === 'tablet' && <TabletDeCocina alCerrar={cerrar} />}
      {abierto?.que === 'leer' && (
        <UnaInstruccion instruccion={abierto.instruccion} alCerrar={cerrar} />
      )}
      {abierto?.que === 'retirada' && (
        <LaRetiradaEntera id={abierto.id} hoy={datos.dia} alCerrar={cerrar} />
      )}
      {abierto?.que === 'algo_va_mal' && (
        <QueHaPasado
          problema={{
            id: abierto.id,
            deQue: 'otro',
            nombre: 'Algo va mal',
            hora: null,
            grados: null,
            limite: null,
            equipoId: null,
          }}
          antes={async (causa) =>
            (await hacer(
              'apuntar_en_el_appcc',
              { cosas: [{ que: 'problema', titulo: causa, problema_id: abierto.id }] },
              `APPCC · ${causa}`,
            )) !== null
          }
          alAcabar={cerrar}
        />
      )}
    </div>
  );
}

function Columna({
  icono,
  titulo,
  junto,
  children,
}: {
  readonly icono: ReactNode;
  readonly titulo: string;
  readonly junto?: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-[12px]">
      <Momento icono={icono} titulo={titulo} {...(junto === undefined ? {} : { junto })} />
      {children}
    </section>
  );
}

function SelloDeHecho({ grande = false }: { readonly grande?: boolean }) {
  return (
    <span
      aria-hidden
      className={clases(
        'mx-auto grid place-items-center rounded-redondo bg-white text-[#137247]',
        grande
          ? 'size-[108px] shadow-[0_0_0_14px_rgb(255_255_255/0.2),0_0_0_28px_rgb(255_255_255/0.1)]'
          : 'size-[74px] shadow-[0_0_0_9px_rgb(255_255_255/0.2)]',
      )}
    >
      <IconoHecho size={grande ? 56 : 40} />
    </span>
  );
}

/** Lo primero, arriba y en grande: un problema, abrir, cerrar, lo de uno, o que ya está. */
function LoPrimero({
  datos,
  recienResuelto,
  alEmpezar,
  alLimpiar,
  alCerrarElDia,
  alResolver,
  alContar,
}: {
  readonly datos: AppccDeHoy;
  readonly recienResuelto: string | null;
  readonly alEmpezar: () => void;
  readonly alLimpiar: () => void;
  readonly alCerrarElDia: () => void;
  readonly alResolver: (problema: Problema) => void;
  readonly alContar: (problema: Problema) => void;
}) {
  const { yo } = usarSesion();
  const nombre = yo?.nombre.split(' ')[0] ?? '';
  const { lleva } = datos.puede;
  const deLaManana = datos.tareas.filter(deAbrir);
  const faltanDeAbrir = deLaManana.filter((t) => !t.hecha);
  const zonasPorHacer = datos.tareas.filter((t) => t.tipo === 'limpieza' && !t.hecha);
  const { hechos, de } = comoVaElDia(datos);
  const abierto = losAbiertos(datos)[0];
  const elResuelto = datos.problemas.find((p) => p.id === recienResuelto && p.resuelto !== null);

  if (abierto !== undefined) {
    const esDeAntes = abierto.dia < datos.dia;
    const dejado = [...abierto.pasos].reverse().find((s) => s.que === 'para_manana');
    const contado = abierto.pasos.some((s) => s.que === 'causa' || s.que === 'comida');
    const deEquipo = abierto.deQue === 'equipo';
    return (
      <Heroe
        tono="atento"
        arriba={esDeAntes ? 'Pendiente de antes' : `Problema abierto desde las ${abierto.hora}`}
        titulo={
          deEquipo && !esDeAntes ? `${deQuienEs(abierto, datos)} sin confirmar` : abierto.titulo
        }
        debajo={
          dejado !== undefined
            ? `${dejado.texto}${dejado.quien === null ? '' : ` · lo dejó ${dejado.quien}, a las ${dejado.hora}`}`
            : !contado
              ? 'Falta decir qué ha pasado'
              : abierto.medirEn !== null
                ? `Se mide otra vez a las ${abierto.medirEn.hora}`
                : 'Falta decir cómo se ha resuelto'
        }
      >
        {!contado && dejado === undefined ? (
          <BotonDelAppcc
            alto
            icono={<IconoAdelante size={26} />}
            onClick={() => {
              alContar(abierto);
            }}
          >
            Decir qué ha pasado
          </BotonDelAppcc>
        ) : deEquipo || lleva ? (
          <BotonDelAppcc
            alto
            icono={deEquipo ? <IconoTermometro size={26} /> : <IconoHecho size={26} />}
            onClick={() => {
              alResolver(abierto);
            }}
          >
            {deEquipo ? 'Medir ahora' : 'Ya está resuelto'}
          </BotonDelAppcc>
        ) : null}
      </Heroe>
    );
  }

  if (elResuelto?.resuelto != null) {
    const medida = [...elResuelto.pasos].reverse().find((s) => s.que === 'medida');
    return (
      <Heroe
        tono="hecho"
        arriba={elResuelto.resuelto.hora}
        titulo={
          medida?.grados == null
            ? `${deQuienEs(elResuelto, datos)}, resuelto`
            : `${deQuienEs(elResuelto, datos)}, a ${enGrados(medida.grados)}`
        }
        debajo={`Problema resuelto en ${enMinutos(elResuelto.resuelto.minutos)}`}
      />
    );
  }

  if (!lleva) {
    const quedan = datos.tareas.filter((t) => !t.hecha).length;
    const pedidos = datos.pedidos.filter((p) => p.estado === 'por_revisar').length;
    if (quedan + pedidos === 0) {
      return (
        <Heroe
          tono="hecho"
          centrado
          sello={<SelloDeHecho />}
          titulo="Todo lo tuyo, hecho"
          debajo={`Gracias, ${nombre}`}
        />
      );
    }
    return (
      <Heroe
        arriba={`Hola, ${nombre}`}
        titulo={cuantasTocan(quedan + pedidos)}
        debajo={
          faltanDeAbrir.length === 0 && pedidos === 0
            ? 'Al cerrar la cocina'
            : quedan === faltanDeAbrir.length && pedidos === 0
              ? 'Al abrir la cocina'
              : 'A lo largo del día'
        }
      >
        {faltanDeAbrir.length > 0 && (
          <BotonDelAppcc alto icono={<IconoReproducir size={24} />} onClick={alEmpezar}>
            Empezar
          </BotonDelAppcc>
        )}
      </Heroe>
    );
  }

  if (faltanDeAbrir.length > 0) {
    return (
      <Heroe
        arriba={`${elSaludo(datos.hora)}, ${nombre} · ${datos.hora}`}
        titulo="Toca abrir la cocina"
        debajo={`${String(faltanDeAbrir.length)} ${faltanDeAbrir.length === 1 ? 'comprobación' : 'comprobaciones'}`}
      >
        <BotonDelAppcc alto icono={<IconoReproducir size={24} />} onClick={alEmpezar}>
          Empezar
        </BotonDelAppcc>
      </Heroe>
    );
  }

  if (datos.cierre !== null || hechos === de) {
    const cerrado = datos.cierre !== null;
    const quienes = [
      ...new Map(
        [
          ...datos.tareas.map((t) => t.hizo),
          ...datos.pedidos.map((p) => p.hizo),
          datos.cierre,
        ].flatMap((h) => (h?.quien == null ? [] : [[h.personaId ?? h.quien, h] as const])),
      ).values(),
    ].slice(0, 6);
    return (
      <Heroe
        tono="hecho"
        centrado
        className="lg:text-left"
        sello={
          <span className="block py-[34px] lg:hidden">
            <SelloDeHecho grande />
          </span>
        }
        titulo={hechos === de ? 'Todo hecho' : 'Día cerrado'}
        debajo={
          cerrado
            ? `Hasta mañana${datos.plan?.abreA == null ? '' : ` a las ${datos.plan.abreA}`}`
            : 'Falta cerrar el día'
        }
      >
        {cerrado ? (
          <span className="flex justify-center gap-[8px] pb-[8px] lg:justify-start lg:pb-0">
            {quienes.map((h) => (
              <CaraDe
                key={h.personaId ?? h.quien}
                nombre={h.quien ?? '·'}
                personaId={h.personaId}
                tamano={38}
              />
            ))}
          </span>
        ) : (
          <BotonDelAppcc alto icono={<IconoHecho size={26} />} onClick={alCerrarElDia}>
            Cerrar el día
          </BotonDelAppcc>
        )}
      </Heroe>
    );
  }

  if (
    zonasPorHacer.length > 0 &&
    datos.plan !== null &&
    tocaCerrar(datos.hora, datos.plan.cierraA, datos.plan.corte)
  ) {
    return (
      <Heroe
        arriba={`${elSaludo(datos.hora)}, ${nombre} · ${datos.hora}`}
        titulo="Toca cerrar la cocina"
        debajo={`${String(zonasPorHacer.length)} ${zonasPorHacer.length === 1 ? 'zona' : 'zonas'} de limpieza`}
      >
        <BotonDelAppcc alto icono={<IconoReproducir size={24} />} onClick={alLimpiar}>
          Empezar
        </BotonDelAppcc>
      </Heroe>
    );
  }

  const ultima = deLaManana.at(-1)?.hizo;
  return (
    <>
      {!losEnMarcha(datos).some((p) => vaPorHoras(p.que)) && (
        <Heroe
          tono="hecho"
          centrado
          className="lg:hidden"
          sello={
            <span className="block pb-[16px] pt-[8px]">
              <SelloDeHecho />
            </span>
          }
          titulo="Cocina abierta"
          debajo={ultima == null ? undefined : `${ultima.quien ?? ''} · hoy, a las ${ultima.hora}`}
        />
      )}
      <Heroe
        arriba={`Hoy, ${datos.hora}`}
        titulo={`${String(hechos)} de ${String(de)} hechos`}
        className="max-lg:hidden"
      >
        <span className="block h-[12px] overflow-hidden rounded-redondo bg-white/25">
          <span
            className="block h-full rounded-redondo bg-[#8ff0bd]"
            style={{ width: `${String(de === 0 ? 0 : (hechos / de) * 100)}%` }}
          />
        </span>
      </Heroe>
    </>
  );
}

/** En el ordenador, lo de hoy en tres datos, junto a lo primero (lámina 17). */
function EnUnVistazo({ datos }: { readonly datos: AppccDeHoy }) {
  const abiertos = losAbiertos(datos).length;
  const resueltos = datos.problemas.length - abiertos;
  const porRevisar = datos.pedidos.filter((p) => p.estado === 'por_revisar').length;
  const recibidos = datos.pedidos.filter((p) => p.estado !== 'por_llegar').length;
  const zonas = datos.tareas.filter((t) => t.tipo === 'limpieza');
  const enMarcha = losEnMarcha(datos);
  const tarjetas = [
    {
      tipo: abiertos > 0 ? ('mal' as const) : ('bien' as const),
      que: 'Problemas',
      dice:
        abiertos > 0
          ? `${String(abiertos)} sin resolver`
          : resueltos > 0
            ? `${String(resueltos)} ${resueltos === 1 ? 'resuelto' : 'resueltos'}`
            : 'Ninguno',
    },
    ...(enMarcha.length > 0
      ? [
          {
            tipo: 'calor' as const,
            que: 'En marcha',
            dice: enMarcha.length === 1 ? '1 cosa' : `${String(enMarcha.length)} cosas`,
          },
        ]
      : []),
    {
      tipo: 'genero' as const,
      que: 'Pedidos',
      dice:
        porRevisar > 0
          ? `${String(porRevisar)} por revisar`
          : recibidos > 0
            ? 'Todos vistos'
            : 'Ninguno hoy',
    },
    {
      tipo: 'limpio' as const,
      que: 'Limpieza',
      dice:
        zonas.length === 0
          ? 'Hoy no toca'
          : `${String(zonas.filter((z) => z.hecha).length)} de ${String(zonas.length)}`,
    },
  ];
  // Siempre tres: con algo en marcha, la limpieza se ve en su columna.
  return tarjetas.slice(0, 3).map((t) => (
    <div
      key={t.que}
      className="hidden items-center gap-[12px] rounded-[20px] border border-borde bg-superficie px-[16px] py-[14px] [box-shadow:var(--sombra-tarjeta)] lg:flex"
    >
      <MosaicoDelControl tipo={t.tipo} tamano={46} />
      <span className="min-w-0">
        <small className="block text-[0.8125rem] text-texto-suave">{t.que}</small>
        <b className="block text-[1.0625rem] font-extrabold leading-tight">{t.dice}</b>
      </span>
    </div>
  ));
}

function FilaDeAbrir({
  datos,
  tarea,
  conSitio,
  alPulsar,
}: {
  readonly datos: AppccDeHoy;
  readonly tarea: TareaDeHoy;
  readonly conSitio: boolean;
  readonly alPulsar: () => void;
}) {
  const derecha = tarea.hizo !== null ? <QuienYCuando hizo={tarea.hizo} /> : <FlechaDeSeguir />;
  const alHacer = tarea.hecha ? {} : { alPulsar };
  if (tarea.tipo === 'temperaturas') {
    const equipos = losEquiposDe(datos, tarea.equipos);
    const cuantos = `${String(equipos.length)} ${equipos.length === 1 ? 'equipo' : 'equipos'}`;
    return (
      <FilaDelControl
        tipo="frio"
        titulo={
          conSitio ? (tarea.sitio === 'barra' ? 'Barra' : 'Cocina') : losEquiposSeLlaman(equipos)
        }
        debajo={
          !tarea.hecha
            ? cuantos
            : tarea.bien
              ? equipos.length === 1
                ? 'En su temperatura'
                : `Los ${String(equipos.length)} en su temperatura`
              : 'Con un problema'
        }
        aLaDerecha={derecha}
        {...alHacer}
      />
    );
  }
  return (
    <FilaDelControl
      tipo="limpio"
      titulo="Limpieza y plagas"
      debajo={
        !tarea.hecha ? 'Un vistazo a la cocina' : tarea.bien ? 'Sin problemas' : 'Con un problema'
      }
      aLaDerecha={derecha}
      {...alHacer}
    />
  );
}

function FilaDelPedido({
  pedido,
  alRevisar,
}: {
  readonly pedido: PedidoDeHoy;
  readonly alRevisar: () => void;
}) {
  const debajo =
    pedido.estado === 'por_llegar'
      ? pedido.hora === null
        ? 'Llega hoy'
        : `Suele llegar a las ${pedido.hora}`
      : pedido.estado === 'por_revisar'
        ? `Llegó a las ${pedido.hora ?? ''}`
        : pedido.estado === 'sin_revisar'
          ? 'Sin revisar'
          : pedido.estado === 'no_hace_falta'
            ? 'No necesita frío'
            : `${pedido.grados === null ? '' : `${enGrados(pedido.grados)} · `}${pedido.bien ? 'todo bien' : 'con un problema'}`;
  return (
    <FilaDelControl
      tipo="genero"
      titulo={pedido.proveedor}
      debajo={debajo.charAt(0).toUpperCase() + debajo.slice(1)}
      aLaDerecha={
        pedido.estado === 'por_revisar' ? (
          <BotonDelAppcc
            aria-label={`Revisar el pedido de ${pedido.proveedor}`}
            onClick={alRevisar}
          >
            Revisar
          </BotonDelAppcc>
        ) : pedido.hizo !== null ? (
          <QuienYCuando hizo={pedido.hizo} />
        ) : undefined
      }
    />
  );
}

function FilaDeLaLimpieza({
  datos,
  zonas,
  alPulsar,
}: {
  readonly datos: AppccDeHoy;
  readonly zonas: readonly TareaDeLimpieza[];
  readonly alPulsar: () => void;
}) {
  const hechas = zonas.filter((z) => z.hecha);
  const todas = hechas.length === zonas.length;
  const nombres = zonas.flatMap((t) => datos.zonas.find((z) => z.id === t.zonaId)?.nombre ?? []);
  const ultima = [...hechas]
    .sort((a, b) => (a.hizo?.hora ?? '').localeCompare(b.hizo?.hora ?? ''))
    .at(-1)?.hizo;
  return (
    <FilaDelControl
      tipo="limpio"
      titulo="Limpieza del cierre"
      debajo={
        hechas.length > 0
          ? `${String(hechas.length)} de ${String(zonas.length)} zonas`
          : nombres.length <= 2
            ? nombres.join(' y ')
            : `${String(nombres.length)} zonas`
      }
      aLaDerecha={todas && ultima != null ? <QuienYCuando hizo={ultima} /> : <FlechaDeSeguir />}
      {...(todas ? {} : { alPulsar })}
    />
  );
}

/** Lo que ha pasado con cada problema abierto, paso a paso (lámina 3, «Mientras no está bien»). */
function LosProblemas({
  datos,
  problemas,
  alResolver,
}: {
  readonly datos: AppccDeHoy;
  readonly problemas: readonly Problema[];
  readonly alResolver: (problema: Problema) => void;
}) {
  if (problemas.length === 0) return null;
  return (
    <div className="flex flex-col gap-[14px]">
      {problemas.map((p, i) => (
        <TarjetaDeFilas key={p.id}>
          <LosPasosDelProblema problema={p} datos={datos} />
          {p.resuelto === null && p.medirEn !== null && (
            <FilaDelControl
              tipo="frio"
              titulo="Volver a medir"
              debajo={`A las ${p.medirEn.hora}`}
              aLaDerecha={
                i === 0 ? (
                  <PastillaDelAppcc tono="ojo" icono={<IconoReloj size={15} />}>
                    Falta
                  </PastillaDelAppcc>
                ) : (
                  <BotonDelAppcc
                    onClick={() => {
                      alResolver(p);
                    }}
                  >
                    Medir
                  </BotonDelAppcc>
                )
              }
            />
          )}
        </TarjetaDeFilas>
      ))}
      <Porque
        titulo={
          problemas.some((p) => p.resuelto === null)
            ? 'Se cierra cuando vuelve a estar bien'
            : 'Lo corregido deja rastro'
        }
      >
        <span>
          Lo que se apuntó no se borra ni se cambia. Lo que se hace después se añade debajo, con
          quién y a qué hora.
        </span>
      </Porque>
    </div>
  );
}

/** Los pasos de un problema: cómo se abrió, qué se hizo y cómo acabó. También en el historial. */
export function LosPasosDelProblema({
  problema: p,
  datos,
}: {
  readonly problema: Problema;
  readonly datos: Pick<AppccDeHoy, 'equipos'>;
}) {
  const causa = p.pasos.find((s) => s.que === 'causa');
  const quien = (x: { personaId: string | null; quien: string | null; hora: string }) => (
    <QuienYCuando hizo={{ ...x, tarde: false }} />
  );
  return (
    <>
      <FilaDelControl
        tipo="mal"
        titulo={p.titulo}
        debajo={
          causa?.texto ??
          (p.limite === null ? deQuienEs(p, datos) : `Límite: ${enGrados(p.limite)}`)
        }
        aLaDerecha={quien(p)}
      />
      {p.pasos
        .filter((s) => s !== causa && !(s.que === 'resuelto' && s.texto === 'Medida de nuevo'))
        .map((s, i) => (
          <FilaDelControl
            key={`${s.que}${String(i)}`}
            tipo={
              s.que === 'comida'
                ? 'genero'
                : s.que === 'resuelto'
                  ? 'bien'
                  : s.que === 'medida'
                    ? s.grados !== null && p.limite !== null && s.grados > p.limite
                      ? 'mal'
                      : 'bien'
                    : 'papel'
            }
            titulo={s.texto}
            debajo={
              s.que === 'medida'
                ? 'Medida de nuevo'
                : s.que === 'comida'
                  ? 'Lo que se hizo con la comida'
                  : s.que === 'para_manana'
                    ? 'Se dejó para el día siguiente'
                    : s.que === 'resuelto'
                      ? 'Resuelto'
                      : 'Se añadió después'
            }
            aLaDerecha={quien(s)}
          />
        ))}
    </>
  );
}

// ── Lo que se ve antes de que haya nada que ver ──────────────────────────────

/** Un aviso a pantalla completa, con su icono grande: el primer día y cuando no carga. */
export function EnGrande({
  tipo,
  titulo,
  frase,
  boton,
  debajo,
}: {
  readonly tipo: 'sanidad' | 'nube';
  readonly titulo: string;
  readonly frase: string;
  readonly boton?: { readonly nombre: string; readonly alPulsar: () => void };
  readonly debajo?: string;
}) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-[14px] px-[20px] text-center">
      <MosaicoDelControl tipo={tipo} tamano={92} />
      <h2 className="max-w-[24rem] text-balance text-[1.5rem] font-extrabold leading-[1.15] tracking-[-0.02em]">
        {titulo}
      </h2>
      <p className="max-w-[20rem] text-[0.96875rem] text-texto-suave">{frase}</p>
      {boton !== undefined && (
        <span className="w-full max-w-[17rem]">
          <BotonDelAppcc
            alto
            icono={tipo === 'nube' ? <IconoReintentar size={24} /> : <IconoAdelante size={24} />}
            onClick={boton.alPulsar}
          >
            {boton.nombre}
          </BotonDelAppcc>
        </span>
      )}
      {debajo !== undefined && <p className="text-[0.84375rem] text-texto-suave">{debajo}</p>}
    </div>
  );
}

/** Mientras llega: la forma de lo que va a salir. */
export function CargandoHoy() {
  const barra = 'esqueleto block rounded-redondo';
  return (
    <div role="status" className="flex flex-col gap-[14px]">
      <span className="sr-only">Cargando el APPCC</span>
      <span aria-hidden className="esqueleto block h-[178px] rounded-[26px]" />
      <span aria-hidden className={`${barra} h-[20px] w-[136px]`} />
      <div aria-hidden className="flex flex-col gap-[9px] pl-[28px]">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex items-center gap-[13px] rounded-[20px] border border-borde bg-superficie px-[13px] py-[11px]"
          >
            <span className="esqueleto block size-[42px] rounded-[13px]" />
            <span className="flex flex-1 flex-col gap-[8px]">
              <span className={`${barra} h-[14px] w-3/5`} />
              <span className={`${barra} h-[11px] w-2/5`} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
