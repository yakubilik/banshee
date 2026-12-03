export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  emoji: string;
}

export const PRODUCTS: Product[] = [
  { id: 'black-candle', name: 'Black Candle', price: 12.00, stock: 10, emoji: '🕯️' },
  { id: 'love-potion', name: 'Love Potion No. 13', price: 18.50, stock: 10, emoji: '🧪' },
  { id: 'cursed-doll', name: 'Cursed Doll', price: 66.60, stock: 1, emoji: '🪆' },
  { id: 'crystal-skull', name: 'Crystal Skull', price: 45.00, stock: 10, emoji: '💀' },
  { id: 'grimoire', name: 'Pocket Grimoire', price: 29.99, stock: 10, emoji: '📖' },
  { id: 'raven-feather', name: 'Raven Feather Quill', price: 7.50, stock: 10, emoji: '🪶' },
];
