import type { UpgradeDef } from '../types/game'

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'inspectionLab',
    name: 'Inspection Lab Lamp',
    cost: 4200,
    detail: '-8% damage and dispute chance through better quality checks.',
  },
  {
    id: 'crmSuite',
    name: 'CRM Negotiation Suite',
    cost: 5600,
    detail: '+1 negotiation round and calmer customer mood.',
  },
  {
    id: 'packingBench',
    name: 'Pro Packing Bench',
    cost: 4900,
    detail: 'Reduces handling penalty and outbound damage risk.',
  },
]
