import { INavData } from '@coreui/angular';

// Nav items simplified for the investment app. Keep only core sections.
export const navItems: INavData[] = [
  {
    name: 'Inicio',
    url: '/home',
    iconComponent: { name: 'cil-home' }
  },
  {
    title: true,
    name: 'Inversiones'
  },
  {
    name: 'Compra de Acciones',
    url: 'portfolio',
    // Use an icon that exists in our icon subset (src/app/icons/icon-subset.ts)
    iconComponent: { name: 'cilDollar' }
  },
  // Se eliminaron rutas de ejemplo; añade aquí nuevas secciones cuando existan.
];
