import type { ItemCategory } from '../types/game'

export const ITEM_MODELS: Record<ItemCategory, string[]> = {
  'Luxury Watch': [
    'Aurelius Chronograph',
    'Northstar GMT',
    'Velar Moonphase',
    'Orion Subdial Pro',
    'Helios Diver Mark II',
    'Riviera Skeleton Time',
  ],
  'Fine Jewelry': [
    'Vesper Diamond Set',
    'Atria Gold Necklace',
    'Crestline Sapphire Ring',
    'Celeste Platinum Band',
    'Ivory Meridian Bracelet',
    'Rosette Emerald Halo',
  ],
  'Rare Sneakers': [
    'Meteor X1',
    'Arc Pulse 91',
    'Nova Canvas Prime',
    'Flux Orbit Runner',
    'Vertex Slipstream',
    'Hyperlane Court Mid',
  ],
  'Designer Handbag': [
    'Marlow Signature Tote',
    'Linea Atelier Mini',
    'Soleil Frame Bag',
    'Tivoli Luxe Satchel',
    'Vienne Day Clutch',
    'Rivage Quilted Carry',
  ],
}

export const MODEL_VARIANTS = ['Heritage', 'Collectors', 'Signature', 'Runway', 'Atelier', 'Limited']
export const MODEL_FINISHES = ['Onyx', 'Ivory', 'Carbon', 'Rose', 'Platinum', 'Emerald']
