// RC114 food photography resolver for Production Mobile (copied read-only from rc114/app/apps/mobile/assets/menu).
import type { ImageSourcePropType } from 'react-native';

const ASSETS = {
  rice: require('../assets/menu/rice.webp'),
  tea: require('../assets/menu/tea.webp'),
  noodles: require('../assets/menu/noodles.webp'),
  orange: require('../assets/menu/orange.webp'),
  satay: require('../assets/menu/satay.webp'),
  geprek: require('../assets/menu/geprek.webp'),
  coffee: require('../assets/menu/coffee.webp'),
  banana: require('../assets/menu/banana.webp'),
  mineral: require('../assets/menu/mineral.png'),
  omelette: require('../assets/menu/omelette.png'),
} as const;

export function getMenuImage(name: string, code = ''): ImageSourcePropType {
  const key = `${name} ${code}`.toLowerCase();
  if (/kopi|coffee|latte|espresso|americano/.test(key)) return ASSETS.coffee;
  if (/teh|tea|matcha/.test(key)) return ASSETS.tea;
  if (/jeruk|orange|jus|juice/.test(key)) return ASSETS.orange;
  if (/mineral|air/.test(key)) return ASSETS.mineral;
  if (/mie|bakmi|noodle|kwetiau/.test(key)) return ASSETS.noodles;
  if (/sate|satay/.test(key)) return ASSETS.satay;
  if (/geprek|ayam|chicken/.test(key)) return ASSETS.geprek;
  if (/pisang|banana|snack|gorengan|kentang/.test(key)) return ASSETS.banana;
  if (/telur|omelet/.test(key)) return ASSETS.omelette;
  return ASSETS.rice;
}

export function getCategoryStageBg(category = ''): string {
  const c = category.toLowerCase();
  if (/minum|drink|kopi|teh|bev/.test(c)) return '#EAF0E5';
  if (/camil|snack|dessert/.test(c)) return '#F5E9DC';
  return '#F1EEE5';
}
