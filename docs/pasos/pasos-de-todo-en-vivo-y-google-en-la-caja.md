# Pasos de todo en vivo y Google en la caja (0171)

> **Para qué es esto:** poner en producción lo de la
> [0171](../decisiones/0171-todo-en-vivo-google-en-la-caja-y-las-respuestas.md): el tiempo que corre
> solo, entrar con Google desde la caja para Windows (1.8.0), «Cuenta pedida», el objetivo sin IVA,
> la hora de corte a las 5:00 para todos (migración 0157), el cierre de varios días y el distintivo de
> los taburetes. **En este orden**: la migración y la API antes que la caja.

---

## 1 · Fusionar la PR

- **Dónde:** en GitHub, la PR «Todo en vivo, Google en la caja y las respuestas de la 0170».
- **Qué debe salir antes:** las comprobaciones obligatorias en verde (`Calidad`, `Construccion y
presupuestos` y `Migraciones reversibles`). Si lo único en rojo son fotos de `capturas.spec.ts`, «Las
  fotos nuevas» las sube sola (si su clave está bien: el paso 6).
- Pulsa **Merge pull request** → **Confirm merge**.

## 2 · Traer `main` a tu ordenador

En PowerShell, en la carpeta del proyecto, un comando cada vez:

```powershell
git checkout main
```

```powershell
git pull
```

## 3 · Migrar la base (la 0157)

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que aplica la **0157** (`la_hora_de_corte_a_las_cinco`), y nada en rojo. Pone a
  las 5:00 los 9 locales que tenían otra hora (ninguno con cobros).

## 4 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, rama `main`, y en la
  casilla escribe **desplegar** (en minúsculas, sin comillas).
- **Qué debe salir:** el **círculo verde**. Sin este paso, el TPV sigue contando el tiempo (desde que
  leyó), pero el cierre de varios días no enseña lo de cada día.

## 5 · Publicar la caja para Windows 1.8.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, rama `main`, y en la
  casilla escribe **publicar**. Tarda unos 10 minutos.
- **Qué debe salir:** en **Releases**, «v1.8.0» marcada como **Latest**, con tres ficheros: el `.exe`,
  su `.blockmap` y `latest.yml`.
- **Para probar Google en la caja:** abre la caja instalada, ciérrala y vuelve a abrirla (se pone al
  día sola). Desvincúlala si ya estaba vinculada y pulsa **Continuar con Google**.
  - **Qué debe salir:** se abre tu navegador con Google; eliges tu cuenta; el navegador pregunta si
    abre **Estook TPV** → **Abrir**; la caja entra sola. Mientras, la caja dice «Sigue en el navegador».

## 6 · La clave de las fotos (cuando la IA te lo pida, con tu sí)

«Las fotos nuevas» falla con «error in libcrypto»: el secreto `CLAVE_DE_LAS_FOTOS` no es una clave que
se pueda leer (se pegó mal o incompleta). Se arregla con un par de claves nuevo; los pasos exactos te
los da la IA en el chat cuando digas que sí, porque es una clave de acceso al repositorio.

## 7 · Mirar que va

- **El tiempo, en vivo:** en la tablet o la caja, abre una mesa y mira los minutos: suben solos, sin
  recargar. En la pantalla de cocina, el tiempo de un plato tachado también.
- **Cuenta pedida:** en una mesa con el segundo sin marchar, imprime la cuenta: la mesa sigue en
  «Marchar» o «Cocina» y lleva «Cuenta pedida»; «Cobrar» sigue en su hoja.
- **El objetivo:** en el Panel, las tarjetas de Ventas y de Objetivos dicen el mismo objetivo, sin IVA
  (en IKATZ, 58.591 €).

**Si algo falla:** dime en qué paso y qué sale. No hace falta deshacer nada.
