# Pasos de «El código que sobra y la cuenta de cada uno»

> **Para qué es esto:** poner en marcha la [0221](../decisiones/0221-el-codigo-que-sobra-y-la-cuenta-de-cada-uno.md). **Con una migración, la API y la caja 1.16.0.** Va después de la del ticket a partes. Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El código que sobra y la cuenta de cada uno (0221)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla y migrar

En el terminal, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

```powershell
.\estook.cmd bd:migrar
```

- **Qué debe salir:** que ha puesto la **0190** (y la **0189**, si no la habías puesto).
- **Si dice que quien contesta no es la base de Supabase:** no sigas y no estés en una wifi de fuera. Prueba desde tu casa; si sale igual, mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto.

## 4 · Publicar la caja 1.16.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde. **Si no publicaste la 1.15.0, no hace falta**: esta la lleva dentro.

## 5 · Probarlo en IKATZ

1. **La app, como siempre.** Abre Estook, pasa por Almacén, Carta, Equipo y Ajustes, y vuelve con la flecha de atrás del navegador. Si tienes una página guardada en favoritos, tiene que abrirse igual.
2. **La foto.** En **Equipo**, abre a un camarero y cámbiale la foto: se cambia. La tuya, en **Mi acceso**.
3. **Un PIN mal.** En el TPV, teclea uno que no existe y después el tuyo: entra como siempre, sin esperar.

**Si algo no sale así:** una foto y la hora.
