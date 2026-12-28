/**
 * Lo que devuelve `mi_nota_en_google` (R2 · 0053). La forma la da el servidor
 * (`consultas/local-en-google.ts`); aquí se repite lo que la pantalla lee, como el resto de contratos.
 */
export interface MiNotaEnGoogle {
  readonly conectado: boolean;
  readonly nota: {
    readonly nombre: string | null;
    readonly valoracion: number | null;
    readonly resenas: number | null;
    readonly mapa: string | null;
    readonly leidaEn: string;
  } | null;
  readonly evolucion: readonly {
    readonly dia: string;
    readonly valoracion: number;
    readonly resenas: number | null;
  }[];
  readonly puedeEnlazarlo: boolean;
}
