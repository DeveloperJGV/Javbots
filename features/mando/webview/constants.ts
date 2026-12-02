/** The HQ floor (features/mando): the pieces that open the panel and the panel's parts. */

/** The guide in the middle of the floor. */
export const MANDO_GUIDE = 'MANDO_GUIDE';
/** The main piece of each part of the floor. */
export const MANDO_LIST_PODIUM = 'MANDO_LIST_PODIUM';
export const MANDO_UPCOMING_BOARD = 'MANDO_UPCOMING_BOARD';
export const MANDO_PLAN_TABLE = 'MANDO_PLAN_TABLE';
export const MANDO_WORKBENCH = 'MANDO_WORKBENCH';

/** The guide's name until the server says another one (mando.json, ajustes.guia). */
export const MANDO_DEFAULT_GUIDE_NAME = 'Mando';

export type MandoTab = 'lista' | 'queViene' | 'proyectos' | 'taller';

export interface MandoTabInfo {
  id: MandoTab;
  label: string;
  /** What the part will show, said on its empty tab until it does. */
  soon: string;
  /** The hover sign of its main piece. */
  hint: string;
}

export const MANDO_TABS: readonly MandoTabInfo[] = [
  {
    id: 'lista',
    label: 'Lista',
    soon: 'Aquí vivirán los pendientes sueltos: palomearlos, darles fecha y hora, y repetirlos cada tanto.',
    hint: 'Lista de pendientes',
  },
  {
    id: 'queViene',
    label: 'Qué viene',
    soon: 'Aquí se juntará lo que viene en los próximos días, de cada lugar de la oficina, sin repetir sus avisos.',
    hint: 'Qué viene',
  },
  {
    id: 'proyectos',
    label: 'Proyectos',
    soon: 'Aquí se verán los pendientes de cada proyecto, con la opción de subirlos a la lista.',
    hint: 'Proyectos',
  },
  {
    id: 'taller',
    label: 'Taller',
    soon: 'Aquí quedarán los aparatos del taller y lo que le toca a cada uno.',
    hint: 'Taller',
  },
];

/** The tab each piece opens the panel on (the guide opens the first one). */
export const MANDO_TAB_OF: Record<string, MandoTab> = {
  [MANDO_GUIDE]: 'lista',
  [MANDO_LIST_PODIUM]: 'lista',
  [MANDO_UPCOMING_BOARD]: 'queViene',
  [MANDO_PLAN_TABLE]: 'proyectos',
  [MANDO_WORKBENCH]: 'taller',
};

/** Text under the tabs while every part is still empty. */
export const MANDO_SOON_TITLE = 'Próximamente';
