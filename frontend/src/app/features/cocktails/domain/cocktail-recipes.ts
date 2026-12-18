import { Recipe } from '../models/recipe.models';

export interface FeaturedCocktail {
  id: string;
  name: string;
  description: string;
  ingredients: string[];
  preparation: string[];
  video: string;
}

export const featuredCocktails: readonly FeaturedCocktail[] = [
  {
    id: 'destornillador',
    name: 'Destornillador',
    description: 'Vodka y naranja con un toque fresco de lima.',
    ingredients: ['45 ml de vodka', '120 ml de jugo de naranja', '10 ml de jugo de lima', 'Hielo', '1 rodaja de naranja (opcional)'],
    preparation: [
      'Llena un vaso alto con hielo.',
      'Añade el vodka, el jugo de naranja y el jugo de lima.',
      'Remueve suavemente y, si quieres, sirve con una rodaja de naranja.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7468359868882144517?q=sureno%20licoreria&t=1797535625916',
  },
  {
    id: 'cherry',
    name: 'Cherry',
    description: 'Un cóctel burbujeante con cereza y limón.',
    ingredients: ['40 ml de vodka', '30 ml de jugo de cereza', '15 ml de jugo de limón', '60 ml de agua con gas', 'Hielo', '1 cereza (opcional)'],
    preparation: [
      'Agita el vodka y los jugos con hielo en una coctelera.',
      'Cuela la mezcla en un vaso con hielo fresco.',
      'Completa con el agua con gas y, si quieres, decora con una cereza.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7465379561966980358',
  },
  {
    id: 'daiquiri',
    name: 'Daiquiri',
    description: 'Ron, lima y almíbar en una mezcla fresca y cítrica.',
    ingredients: ['50 ml de ron blanco', '25 ml de jugo de lima', '15 ml de almíbar simple', 'Hielo'],
    preparation: [
      'Enfría una copa de cóctel.',
      'Agita el ron, el jugo de lima y el almíbar con hielo.',
      'Cuela en la copa fría y sirve.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7462404231375375621',
  },
  {
    id: 'cuba-libre',
    name: 'Cuba Libre',
    description: 'Ron y cola con lima recién exprimida.',
    ingredients: ['45 ml de ron dorado', '120 ml de refresco de cola', '15 ml de jugo de lima', 'Hielo', '1 gajo de lima (opcional)'],
    preparation: [
      'Llena un vaso alto con hielo y añade el ron y el jugo de lima.',
      'Completa con el refresco de cola y remueve una vez.',
      'Sirve con un gajo de lima si quieres decorar el vaso.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7462399324262042885',
  },
];

const cocktailPhotos = new Map([
  ['destornillador', '/cocteles/destornillador.webp'],
  ['cherry', '/cocteles/cherry.webp'],
  ['daiquiri', '/cocteles/daiquiri.webp'],
  ['cuba libre', '/cocteles/cuba-libre.webp'],
  // Añadir aquí las fotos de «blue citrus» y «ron oro con citricos» cuando estén disponibles.
]);

export function cocktailPhoto(name: string): string | undefined {
  return cocktailPhotos.get(normalizeName(name));
}

export function isPublicRecipe(recipe: Recipe): boolean {
  return recipe.active && normalizeName(recipe.name) !== 'cana sour sureno';
}

export function matchesCocktailName(name: string, otherName: string): boolean {
  return normalizeName(name) === normalizeName(otherName);
}

function normalizeName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
