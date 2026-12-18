import type { InventoryItem } from '../types'

// Invariant: totalCollected = available + allocated + delivered
export const inventory: InventoryItem[] = [
  { item: 'Blankets', totalCollected: 400, available: 70, allocated: 90, delivered: 240, lowStockThreshold: 100 },
  { item: 'Winter Jackets', totalCollected: 200, available: 25, allocated: 40, delivered: 135, lowStockThreshold: 60 },
  { item: 'Food Kits', totalCollected: 600, available: 310, allocated: 80, delivered: 210, lowStockThreshold: 100 },
  { item: 'Medical Kits', totalCollected: 180, available: 45, allocated: 25, delivered: 110, lowStockThreshold: 50 },
  { item: 'Sleeping Bags', totalCollected: 300, available: 150, allocated: 30, delivered: 120, lowStockThreshold: 60 },
]
