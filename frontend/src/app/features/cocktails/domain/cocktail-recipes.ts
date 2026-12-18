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
      'Enfría un vaso alto unos minutos antes de preparar el cóctel.',
      'Mide el vodka y los jugos por separado. Si exprimes la naranja y la lima, retira las semillas.',
      'Llena el vaso con hielo hasta tres cuartos de su capacidad.',
      'Vierte el vodka sobre el hielo y añade el jugo de naranja.',
      'Incorpora el jugo de lima y remueve suavemente desde el fondo para distribuirlo.',
      'Sirve de inmediato. Si quieres, coloca la rodaja de naranja en el borde del vaso.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7468359868882144517?q=sureno%20licoreria&t=1797535625916',
  },
  {
    id: 'cherry',
    name: 'Cherry',
    description: 'Un cóctel burbujeante con cereza y limón.',
    ingredients: ['40 ml de vodka', '30 ml de jugo de cereza', '15 ml de jugo de limón', '60 ml de agua con gas', 'Hielo', '1 cereza (opcional)'],
    preparation: [
      'Enfría el vaso y reserva el agua con gas en la nevera hasta el momento de servir.',
      'Mide el vodka, el jugo de cereza y el jugo de limón y viértelos en una coctelera.',
      'Añade hielo a la coctelera, ciérrala y agita de 10 a 15 segundos, hasta que se sienta fría.',
      'Pon hielo fresco en el vaso y cuela la mezcla sobre él.',
      'Añade el agua con gas despacio por la pared del vaso y mezcla una sola vez con una cuchara.',
      'Si quieres decorar el cóctel, coloca una cereza encima del hielo y sírvelo enseguida.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7465379561966980358',
  },
  {
    id: 'daiquiri',
    name: 'Daiquiri',
    description: 'Ron, lima y almíbar en una mezcla fresca y cítrica.',
    ingredients: ['50 ml de ron blanco', '25 ml de jugo de lima', '15 ml de almíbar simple', 'Hielo'],
    preparation: [
      'Llena una copa de cóctel con hielo para enfriarla mientras preparas la mezcla.',
      'Exprime la lima y cuela el jugo para retirar semillas y pulpa gruesa.',
      'Mide el ron blanco, el jugo de lima y el almíbar simple y viértelos en la coctelera.',
      'Añade hielo a la coctelera y agita de 10 a 15 segundos, hasta que se enfríe por fuera.',
      'Retira el hielo de la copa y vacía el agua que se haya acumulado.',
      'Cuela la mezcla en la copa fría para retirar los fragmentos de hielo y sirve.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7462404231375375621',
  },
  {
    id: 'cuba-libre',
    name: 'Cuba Libre',
    description: 'Ron y cola con lima recién exprimida.',
    ingredients: ['45 ml de ron dorado', '120 ml de refresco de cola', '15 ml de jugo de lima', 'Hielo', '1 gajo de lima (opcional)'],
    preparation: [
      'Enfría el vaso alto y el refresco de cola antes de empezar.',
      'Exprime la lima y mide el jugo. Si vas a decorar el vaso, reserva un gajo.',
      'Llena el vaso con hielo hasta tres cuartos de su capacidad.',
      'Vierte el ron dorado sobre el hielo y añade el jugo de lima.',
      'Incorpora el refresco de cola lentamente por la pared del vaso y da una vuelta suave con la cuchara.',
      'Sirve enseguida. Si reservaste el gajo de lima, colócalo en el borde del vaso.',
    ],
    video: 'https://www.tiktok.com/@licores_sureno/video/7462399324262042885',
  },
];

const cocktailPhotos = new Map([
  ['destornillador', '/cocteles/destornillador.webp'],
  ['cherry', '/cocteles/cherry.webp'],
  ['daiquiri', '/cocteles/daiquiri.webp'],
  ['cuba libre', '/cocteles/cuba-libre.webp'],
  ['blue citrus', '/cocteles/blue-citrus.webp'],
  ['ron oro con citricos', '/cocteles/oro-citrico.webp'],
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

export function normalizeName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
