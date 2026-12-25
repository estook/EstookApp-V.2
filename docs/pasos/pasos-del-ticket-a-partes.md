# Pasos de «El ticket a partes, el aviso y las licencias»

> **Para qué es esto:** poner en marcha la [0220](../decisiones/0220-el-ticket-a-partes-el-aviso-y-las-licencias.md). **Con una migración, la API y la caja 1.15.0.** Mejor fuera del servicio.

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «El ticket a partes, el aviso y las licencias (0220)».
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

- **Qué debe salir:** que ha puesto la **0189**.
- **Si da un error:** no sigas; mándame lo que pone.

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**, y escribe **desplegar**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre el TPV en cada aparato.

## 4 · Publicar la caja 1.15.0

- **Dónde:** en GitHub, **Actions** → **La caja para Windows** → **Run workflow**, en `main`, y en el hueco escribe **publicar**.
- **Qué debe salir:** en verde. La caja la ofrece sola en la campana.

## 5 · Probarlo en IKATZ

1. **El ticket a partes.** Abre una mesa, pide tres cosas, cobra **a partes iguales** entre dos y paga la primera. El ticket dice lo que paga esa persona y, debajo, **«LO CONSUMIDO EN LA MESA»** con todo. En **Tickets**, igual; y su PDF, también.
2. **Uno de antes.** En Tickets, abre uno a partes iguales de otro día: sale como salió, sin la lista.
3. **Abrir la caja.** Con la caja cerrada, deja un cobro en efectivo desde un móvil. En la caja, tócalo, **Abrir caja** → **Contar**: los billetes a un lado y el total al otro, sin montarse.
4. **Las licencias.** En `estook.com`, abajo del todo, **Licencias**.

**El aviso «Estook no responde»** no hace falta que lo pruebes: habría que tirar Estook, y lo miran las pruebas. Quita el wifi un momento: tiene que decir lo de siempre, «Sin internet» o «Sin conexión».

**Si algo no sale así:** una foto y la hora.
