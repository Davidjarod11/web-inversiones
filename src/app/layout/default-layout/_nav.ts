import { INavData } from '@coreui/angular';

// Elementos de navegación simplificados para la aplicación de inversiones. Solo las secciones principales.
export const navItems: INavData[] = [
  {
    name: 'Inicio',
    url: '/home',
    iconComponent: { name: 'cil-home' },
    badge: {
      color: 'info',
      text: ''
    }
  },
  {
    title: true,
    name: 'INVERSIONES'
  },
  {
    name: 'Compra de Acciones',
    url: '/portfolio',
    // Usar un icono que exista en nuestro icon subset (src/app/icons/icon-subset.ts)
    iconComponent: { name: 'cil-chart-line' }
  }
  // Se eliminaron rutas de ejemplo; añade aquí nuevas secciones según sean necesarias.
];
