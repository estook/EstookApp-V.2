import type { BaseDePrueba } from './entorno.ts';

/**
 * **La mesa ha comido** (0170): todo lo mandado ha salido y está servido, y sus pases, marchados y
 * fuera. Desde la 0170 una mesa con algo por servir no se libera sola al cobrar, y «Liberar» pregunta;
 * las pruebas que cobran una mesa que ya ha comido la sirven antes, como haría la sala.
 */
export async function servirLaMesa(base: BaseDePrueba, cuentaId: string): Promise<void> {
  await base.bd.query(
    `update estook.pase
        set marchado_en = coalesce(marchado_en, now()), fuera_en = coalesce(fuera_en, now())
      where cuenta_id = $1`,
    [cuentaId],
  );
  await base.bd.query(
    `update estook.linea_de_cuenta
        set salio_en = coalesce(salio_en, now()), servida_en_sala = true
      where cuenta_id = $1 and mandada_en is not null and quitada_en is null`,
    [cuentaId],
  );
}

/**
 * «Liberar mesa después del cobro», **marcado** en el local: desmarcado de fábrica desde la 0170, las
 * pruebas que cuentan con que la mesa se libere al cobrarla lo marcan, como haría el local en Ajustes.
 */
export async function liberarAlCobrar(base: BaseDePrueba, localId: string): Promise<void> {
  await base.bd.query(
    `insert into estook.ajustes_del_tpv (local_id, liberar_al_cobrar) values ($1, true)
     on conflict (local_id) do update set liberar_al_cobrar = true`,
    [localId],
  );
}
