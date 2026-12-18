import type { Recommendation } from '../types'

export const recommendations: Recommendation[] = [
  {
    id: 'WA-001', shelterId: 'S-01', priority: 'High',
    needs: [{ item: 'Blankets', qty: 50, requestId: 'R-1001' }, { item: 'Winter Jackets', qty: 20, requestId: 'R-1002' }],
    recommended: [{ item: 'Blankets', qty: 50 }, { item: 'Winter Jackets', qty: 20 }],
    reason: 'Supports 120 people with high priority. Both requested quantities are covered by current stock, leaving a thin reserve of blankets.',
    status: 'Pending',
  },
  {
    id: 'WA-002', shelterId: 'S-02', priority: 'Critical',
    needs: [{ item: 'Winter Jackets', qty: 30, requestId: 'R-1003' }, { item: 'Food Kits', qty: 50, requestId: 'R-1004' }],
    recommended: [{ item: 'Winter Jackets', qty: 5 }, { item: 'Food Kits', qty: 50 }],
    reason: 'Critical priority, but jacket stock is nearly exhausted after WA-001. Partial jacket allocation, full food kit allocation.',
    status: 'Pending',
  },
  {
    id: 'WA-003', shelterId: 'S-03', priority: 'Medium',
    needs: [{ item: 'Medical Kits', qty: 20, requestId: 'R-1005' }, { item: 'Sleeping Bags', qty: 40, requestId: 'R-1006' }],
    recommended: [{ item: 'Medical Kits', qty: 20 }, { item: 'Sleeping Bags', qty: 40 }],
    reason: 'Medium priority with enough stock to cover both requests in full without dropping below safe levels.',
    status: 'Pending',
  },
]
