# Pasos de «Las bebidas de Uber y Glovo, a la barra»

> **Para qué es esto:** poner en marcha la [0217](../decisiones/0217-lo-que-decidio-richi-de-la-parte-4.md). **Sin migración y sin caja nueva.**

## 1 · Fusionar

- **Dónde:** en GitHub, la PR «Las bebidas a la barra y la mesa sin subir (0217)».
- **Qué debe salir antes:** las tres comprobaciones obligatorias en verde.
- **Si alguna está en rojo:** no fusiones; dime cuál.

## 2 · Traerla al ordenador

En el terminal, uno a uno:

```powershell
git checkout main
```

```powershell
git pull
```

- **Qué debe salir:** que ha bajado los cambios. **No hay nada que migrar.**

## 3 · Desplegar la API

- **Dónde:** en GitHub, **Actions** → **Desplegar la API** → **Run workflow**.
- **Qué debe salir:** en verde, en un minuto. Después, cierra y abre el TPV en cada aparato.

## 4 · Probarlo en IKATZ

1. **La bebida.** Con la tienda de prueba de Uber, haz un pedido con un plato y una bebida de tu carta, y acéptalo. La cocina enseña solo el plato; la barra, la bebida; y en Para llevar salen los dos.
2. **Al recogerlo.** Toca «Pedido recogido»: la bebida desaparece de la barra.
3. **Si una bebida sale en cocina:** en Ajustes del TPV › Productos, mira **¿Quién lo prepara?** en su botón o en su página: tiene que decir la barra.

**Si algo no sale así:** una foto de la pantalla y la hora.
