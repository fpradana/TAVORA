// Static offline-bundled food photography and category visuals reused from rc114/app/apps/unified-lab/menu-images/.
// All assets are compiled directly into the native bundle (works in airplane mode, zero remote dependencies).

import type { ImageSourcePropType } from 'react-native';
import { createContext, useContext } from 'react';
import type { WorkspaceCatalog } from './sim-engine';
export const WorkspaceCatalogContext=createContext<WorkspaceCatalog>({qa:false,name:'',items:[],categories:[],version:0});
export function useWorkspaceCatalog(){return useContext(WorkspaceCatalogContext);}
export function useMenuImage(itemId:string):ImageSourcePropType|undefined{const c=useWorkspaceCatalog();return c.qa?getMenuImage(itemId):c.images?.[itemId]??c.items.find(i=>i.id===itemId)?.image;}

export const MENU_IMAGES: Record<string, ImageSourcePropType> = {
  rice: require('../assets/menu/rice.webp'),
  tea: require('../assets/menu/tea.webp'),
  noodles: require('../assets/menu/noodles.webp'),
  orange: require('../assets/menu/orange.webp'),
  omelette: require('../assets/menu/omelette.png'),
  mineral: require('../assets/menu/mineral.png'),
  satay: require('../assets/menu/satay.webp'),
  geprek: require('../assets/menu/geprek.webp'),
  coffee: require('../assets/menu/coffee.webp'),
  banana: require('../assets/menu/banana.webp'),
};

export const CATEGORY_IMAGES: Record<string, ImageSourcePropType> = {
  food: MENU_IMAGES.rice!,
  drink: MENU_IMAGES.orange!,
  snack: MENU_IMAGES.banana!,
};

export const HERO_FOOD_IMAGE: ImageSourcePropType = MENU_IMAGES.rice!;

export function getMenuImage(itemId: string): ImageSourcePropType {
  return MENU_IMAGES[itemId] ?? MENU_IMAGES.rice!;
}

export function getCategoryStageBg(categoryId: string): string {
  switch (categoryId) {
    case 'drink':
      return '#EAF0E5'; // customer.css EA25 .item[data-category=drink] .item-media
    case 'snack':
      return '#F5E9DC'; // customer.css EA25 .item[data-category=snack] .item-media
    default:
      return '#F1EEE5'; // customer.css EA25 .item-media
  }
}
