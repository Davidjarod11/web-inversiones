# Estructura del proyecto (post-limpieza)

Este proyecto Angular se ha simplificado para centrarse en la aplicación de inversiones.

## Carpetas clave

- `src/app/layout/`
  - Layout por defecto y cabecera (header). Aquí viven los botones Depositar/Retirar y el dropdown de usuario.
- `src/app/core/`
  - `guards/`: Guardas de rutas (p. ej. `auth.guard.ts`).
  - `services/`: Servicios compartidos (p. ej. autenticación y balance).
- `src/app/views/`
  - `home/`: Página de inicio/bienvenida.
  - `dashboard/`: Dashboard base (plantilla limpia lista para crecer).
  - `portfolio/`: Compra/Venta de acciones y lógica de portafolio.
  - `pages/`: Páginas de Login, Registro, 404, 500.
- `src/assets/`: Imágenes/recursos estáticos.
- `src/scss/`: Estilos globales y overrides.

## Qué se eliminó/ocultó

- Se retiraron del enrutador todas las rutas de ejemplo de la plantilla (base, buttons, forms, icons, notifications, widgets, charts, theme).
- `DashboardComponent` se limpió para eliminar dependencias de widgets/demos no usadas.
- Los servicios se reubicaron en `src/app/core/services` y el guard en `src/app/core/guards` para mejorar la organización.

> Nota: Los directorios de ejemplo (base, buttons, forms, icons, notifications, widgets, charts, theme) ya no están referenciados por la app. Puedes borrarlos del repo si quieres reducir tamaño sin impacto en la build.

## Rutas activas

- `/home` → HomeComponent
- `/dashboard` → DashboardComponent (limpio)
- `/portfolio` → PortfolioComponent
- `/login` y `/register`
- `/**` → redirige a `/dashboard`

## Convenciones

- Componentes standalone.
- Servicios inyectables con `providedIn: 'root'`.
- Persistencia de saldo mediante Firestore (servicio `BalanceService`).
- Autenticación Firebase (servicio `AuthenticateService`).

## Próximos pasos sugeridos

- Eliminar físicamente las carpetas de demo si ya no harán falta: `src/app/views/{base,buttons,forms,icons,notifications,widgets,charts,theme}`.
- Añadir tests mínimos para `AuthenticateService` y `BalanceService` en `core/`.
- Documentar comandos de despliegue y variables de entorno en `README.md`.
