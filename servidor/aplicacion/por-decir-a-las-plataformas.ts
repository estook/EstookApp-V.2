/**
 * **Lo que hay que decirles a Uber Eats y a Glovo, nada más guardar** (Richi, 18-dic: «sale de
 * cocina» y Uber no se enteraba hasta el reloj, casi un minuto después).
 *
 * La cocina apunta el «listo» dentro de su comando, pero **no llama a la plataforma ahí**: en
 * servicio nada para a la cocina, y una llamada que tarda la haría esperar. Se apunta aquí, por
 * petición, y el despachador se lo dice a la plataforma **con el comando ya guardado y fuera de su
 * transacción**, como el móvil y los correos. Si la plataforma no contesta, el reloj de cada minuto
 * lo vuelve a intentar, como siempre.
 */
const conAlgoPorDecir = new Set<string>();

/** Esta petición ha dejado un «listo» (o lo de Glovo) por decir. */
export function apuntarQueHayQueDecir(correlacionId: string): void {
  conAlgoPorDecir.add(correlacionId);
}

/** Si esta petición dejó algo por decir; lo olvida al preguntarlo. */
export function dejoAlgoPorDecir(correlacionId: string): boolean {
  return conAlgoPorDecir.delete(correlacionId);
}
