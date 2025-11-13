# Estructura del Proyecto – Web Inversionistas 

Aplicación Angular (componentes standalone) enfocada en una simulación de inversiones: autenticación, gestión de saldo (depósito/retiro), compra/venta de acciones, historial de órdenes en tiempo real y gráficos con Chart.js.

## Carpetas clave

- `src/app/layout/`
  - `default-layout/`: Estructura principal (sidebar + header + contenido)
    - `default-header/`: Botones Depositar/Retirar, visualización de saldo y menú de usuario.
    - `_nav.ts`: Ítems del menú lateral.
- `src/app/core/`
  - `guards/`: Guards de rutas (p. ej. `auth.guard.ts`, protege rutas privadas; redirige a `/login`).
  - `services/`: Servicios compartidos de negocio:
    - `authenticate.service.ts`: Registro, login, logout, perfil reactivo del usuario.
    - `balance.service.ts`: Saldo reactivo del usuario, sincronizado con Firestore.
    - `orders.service.ts`: Historial de órdenes por usuario (realtime con Firestore).
- `src/app/views/`
  - `home/`: Página de inicio/bienvenida (lazy loaded).
  - `portfolio/`: Compra/Venta de acciones, gráfico con Chart.js, holdings locales y órdenes.
  - `pages/`: Páginas de Login, Registro, 404 y 500 (standalone).
- `src/app/icons/`: Conjunto de iconos/recursos SVG (logo “WI”, signet, subset de CoreUI).
- `src/app/shared/`: Módulo compartido opcional (`SharedModule`) que reexporta imports comunes.
- `src/assets/`: Imágenes/recursos estáticos.
- `src/scss/`: Estilos globales (variables, tema, overrides, fixes y scrollbar).

## Rutas activas

- `''` → redirige a `/login` (navegación inicial)
- `/login` → LoginComponent
- `/register` → RegisterComponent
- `/home` → HomeComponent (dentro de `DefaultLayoutComponent`)
- `/portfolio` → PortfolioComponent (dentro de `DefaultLayoutComponent`)
- `/404` → Page404Component
- `/500` → Page500Component
- `/**` → redirige a `/home`

Notas:
- Las rutas de `home` y `portfolio` se cargan bajo el layout por defecto.
- Se emplea carga perezosa (lazy) para mejorar rendimiento.

## Servicios del core (resumen)

- `AuthenticateService`
  - Gestiona registro, login, logout y recuperación de contraseña con Firebase Auth.
  - Mantiene `userProfile$` (BehaviorSubject) con `{ uid, name, wallet }`.
  - Usa `onAuthStateChanged` para emitir cambios de sesión en tiempo real.

- `BalanceService`
  - Expone `balance$` (BehaviorSubject<number|null>) con el saldo del usuario.
  - Sincroniza con Firestore en `users/{uid}/balance` mediante `onSnapshot`.
  - Métodos: `getBalance()`, `setBalance()`, `format()`.

- `OrdersService`
  - Expone `orders$` con el historial de órdenes del usuario (realtime).
  - Persiste en `users/{uid}/orders` con campos `{ side, symbol, qty, price, total, time }`.
  - Método principal: `add()`.

- `auth.guard.ts`
  - Verifica autenticación (via `AuthenticateService.isAuthenticated()`); si no hay sesión, redirige a `/login`.

## Portfolio (funcionalidad)

- Lista de acciones mock (AAPL, MSFT, GOOGL, TSLA, AMZN) con precio, variación y `history`.
- Gráfico de tendencia con Chart.js (línea + área):
  - Verde si la serie sube, rojo si baja; degradado sutil; responsive.
  - Se actualiza al cambiar la acción seleccionada sin recrear la instancia.
- Compra/Venta:
  - Validaciones: saldo suficiente (compra) y posiciones suficientes (venta).
  - Operaciones: ajusta saldo (`BalanceService`) y holdings (localStorage), registra orden (`OrdersService`).
- Holdings:
  - Persistidos en `localStorage` (`wi_holdings`).
- Historial de órdenes:
  - Realtime via `orders$` (onSnapshot); UI se actualiza automáticamente.

## Header (cabecera)

- Muestra el saldo actual (suscrito a `balance$`).
- Modales de Depósito/Retiro con backdrop transparente (no atenúa ni bloquea fondo).
- Validaciones básicas de formulario y mensajes de estado.
- Menú de usuario con “Cerrar sesión”.

## Persistencia y estado

| Dato        | Principal                         | Modo      |
|-------------|-----------------------------------|-----------|
| Saldo       | Firestore `users/{uid}/balance`   | Realtime  |
| Órdenes     | Firestore `users/{uid}/orders`    | Realtime  |
| Holdings    | `localStorage` (`wi_holdings`)     | Local     |
| Perfil user | Firebase Auth + Firestore         | Reactivo  |

## Estilos (SCSS)

- `_variables.scss`: Paleta y constantes reutilizables.
- `_theme.scss`: Configuración de tema.
- `_custom.scss`: Overrides del proyecto (header, botones, backdrop de modales, etc.).
- `_fixes.scss`: Ajustes y correcciones puntuales.
- `_scrollbar.scss`: Estilización del scrollbar.
- `styles.scss`: Punto de entrada que importa los parciales.

## Convenciones

- Componentes standalone y carga perezosa.
- Servicios `providedIn: 'root'`.
- Observables con sufijo `$` (ej: `balance$`, `orders$`, `userProfile$`).
- Comentarios y documentación en español.

## Próximos pasos sugeridos

- Conectar precios reales desde una API externa.
- Transacciones de Firestore para operaciones de saldo atómicas.
- Métricas avanzadas (PnL, distribución de portafolio).
- Tooltips y timeframes en el gráfico; indicadores técnicos.
- Tests unitarios para servicios y guard.


