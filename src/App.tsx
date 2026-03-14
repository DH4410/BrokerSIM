import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import './App.css'

type ItemCategory = 'Luxury Watch' | 'Fine Jewelry' | 'Rare Sneakers' | 'Designer Handbag'
type CustomerPersonality = 'Analytical' | 'Friendly' | 'Aggressive'
type UpgradeId = 'inspectionLab' | 'crmSuite' | 'packingBench'
type Phase = 'desk' | 'negotiation' | 'warehouse' | 'summary'
type DailyChallengeType = 'profit' | 'satisfaction' | 'cleanDeal' | 'speedRun'
type OfferSortKey = 'landed' | 'listPrice' | 'condition' | 'risk' | 'trust'
type SortDirection = 'asc' | 'desc'

interface DailyChallenge {
  id: string
  title: string
  detail: string
  type: DailyChallengeType
  target: number
  progress: number
  rewardCash: number
  rewardRep: number
  completed: boolean
}

interface Offer {
  id: string
  supplier: string
  category: ItemCategory
  model: string
  listPrice: number
  inboundShipping: number
  inboundRisk: number
  conditionScore: number
  supplierTrust: number
}

interface CustomerRequest {
  customerName: string
  category: ItemCategory
  maxBudget: number
  minCondition: number
  patience: 'Low' | 'Medium' | 'High'
  personality: CustomerPersonality
}

interface ShippingMethod {
  id: string
  name: string
  transitDays: number
  cost: number
  damageRisk: number
}

interface PurchasedItem {
  offer: Offer
  inboundTotal: number
}

interface DailyEvent {
  title: string
  detail: string
  delayBoost: number
  disputeBoost: number
  demandBoost: number
}

interface DealOutcome {
  day: number
  customer: string
  itemLabel: string
  profit: number
  satisfaction: number
  damaged: boolean
  rejected: boolean
  delayed: boolean
  disputed: boolean
}

interface Summary {
  saleValue: number
  outboundCost: number
  profit: number
  streakBonus: number
  bonusCash: number
  satisfaction: number
  damaged: boolean
  rejected: boolean
  handlingSeconds: number
  methodName: string
  delayed: boolean
  disputed: boolean
  disputePenalty: number
  agreedPrice: number
  eventTitle: string
}

interface ChatMessage {
  from: 'customer' | 'you' | 'system'
  text: string
}

interface UpgradeDef {
  id: UpgradeId
  name: string
  cost: number
  detail: string
}

interface ClientTicket {
  id: string
  scenario: {
    request: CustomerRequest
    offers: Offer[]
  }
  status: 'active' | 'waiting' | 'closed'
  avatar: string
  initials: string
  personaLine: string
}

const ITEM_MODELS: Record<ItemCategory, string[]> = {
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

const MODEL_VARIANTS = ['Heritage', 'Collectors', 'Signature', 'Runway', 'Atelier', 'Limited']
const MODEL_FINISHES = ['Onyx', 'Ivory', 'Carbon', 'Rose', 'Platinum', 'Emerald']

const SUPPLIERS = ['PrimeVault', 'Atlas Seller Group', 'BlueHarbor Imports', 'NineBridge Brokers']

const UPGRADE_DEFS: UpgradeDef[] = [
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

const SHIPPING_METHODS: ShippingMethod[] = [
  { id: 'economy', name: 'Economy Freight', transitDays: 5, cost: 130, damageRisk: 0.14 },
  { id: 'insured', name: 'Insured Priority', transitDays: 3, cost: 260, damageRisk: 0.07 },
  { id: 'whiteglove', name: 'White-Glove Courier', transitDays: 1, cost: 420, damageRisk: 0.03 },
]

const PERSONALITY_LINES: Record<CustomerPersonality, string[]> = {
  Friendly: ['Likes warm communication', 'Easygoing but budget-aware', 'Wants smooth service'],
  Analytical: ['Compares every detail', 'Focuses on value and proof', 'Counts risk and delivery time'],
  Aggressive: ['Pushes hard on price', 'Low patience for delays', 'Quick to walk away'],
}

const PERSONALITY_DIALOGUE: Record<
  CustomerPersonality,
  {
    open: string[]
    counter: string[]
    accept: string[]
    reject: string[]
  }
> = {
  Friendly: {
    open: ['Hey! I have been hunting this item all week.', 'Great to connect, I heard you close clean deals.'],
    counter: ['Could you meet me a bit lower?', 'We are close, trim it a little and we can shake on it.'],
    accept: ['Perfect, that works for me.', 'Nice, deal confirmed.'],
    reject: ['I cannot stretch that far today.', 'I will pass this round, thank you.'],
  },
  Analytical: {
    open: ['I am comparing three brokers right now.', 'I need a strict value-for-money decision.'],
    counter: ['Your number is above my target range.', 'Recalculate and send a tighter figure.'],
    accept: ['Numbers check out. Approved.', 'That price is efficient. Proceed.'],
    reject: ['This no longer meets my price model.', 'Risk-to-price ratio is off. I am out.'],
  },
  Aggressive: {
    open: ['Give me your best number fast.', 'No fluff. Price and speed only.'],
    counter: ['Too high. Drop it now.', 'That is not competitive, hit me with a better price.'],
    accept: ['Fine. Lock it in.', 'Good. Send it and do not be late.'],
    reject: ['No deal.', 'I am done. Find another buyer.'],
  },
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function asCurrency(value: number): string {
  return `$${value.toLocaleString('en-US')}`
}

function initialsFromName(name: string): string {
  const parts = name.split(' ').filter(Boolean)
  if (parts.length === 0) return 'NA'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function personalityEmoji(personality: CustomerPersonality): string {
  if (personality === 'Friendly') return '😊'
  if (personality === 'Analytical') return '🧠'
  return '⚡'
}

function pick<T>(values: T[]): T {
  return values[Math.floor(Math.random() * values.length)]
}

function roundToFifty(value: number): number {
  return Math.max(0, Math.round(value / 50) * 50)
}

function getPatienceValue(patience: CustomerRequest['patience']): number {
  if (patience === 'Low') return 2
  if (patience === 'Medium') return 3
  return 4
}

function openingOfferForPersonality(request: CustomerRequest): number {
  const multiplierByPersonality: Record<CustomerPersonality, number> = {
    Friendly: 0.99,
    Analytical: 0.95,
    Aggressive: 0.91,
  }
  return roundToFifty(request.maxBudget * multiplierByPersonality[request.personality])
}

function buildDailyEvent(day: number): DailyEvent {
  const pool: DailyEvent[] = [
    {
      title: 'Harbor Slowdown',
      detail: 'Imports face customs queue delays. Late shipments can trigger client frustration.',
      delayBoost: 0.19,
      disputeBoost: 0.03,
      demandBoost: 1,
    },
    {
      title: 'Collector Expo Week',
      detail: 'Demand jumps today. Bigger margins are possible if you deliver clean and fast.',
      delayBoost: 0,
      disputeBoost: 0,
      demandBoost: 1.12,
    },
    {
      title: 'Fraud Watch Bulletin',
      detail: 'Clients are extra strict. Disputes are more common on poor condition items.',
      delayBoost: 0.05,
      disputeBoost: 0.15,
      demandBoost: 0.97,
    },
    {
      title: 'Calm Market Day',
      detail: 'Normal operations across suppliers and couriers.',
      delayBoost: 0,
      disputeBoost: 0,
      demandBoost: 1,
    },
  ]

  if (day === 1) {
    return {
      title: 'Opening Day Spotlight',
      detail: 'Early clients are forgiving while your office is new. Build momentum.',
      delayBoost: 0,
      disputeBoost: -0.04,
      demandBoost: 1,
    }
  }

  return pick(pool)
}

function buildScenario(
  day: number,
  supplierTrust: Record<string, number>,
  event: DailyEvent,
): { request: CustomerRequest; offers: Offer[] } {
  const categoryList = Object.keys(ITEM_MODELS) as ItemCategory[]
  const category = pick(categoryList)
  const customerName = pick(['Maya Trent', 'Leo Sterling', 'Amira Costa', 'Jonah Weiss', 'Kei Tanaka'])
  const marketScale = (1 + day * 0.05) * event.demandBoost
  const baseValue = Math.round((3000 + Math.random() * 8000) * marketScale)
  const maxBudget = Math.round(baseValue * (1.12 + Math.random() * 0.2))
  const personality = pick<CustomerPersonality>(['Analytical', 'Friendly', 'Aggressive'])

  const request: CustomerRequest = {
    customerName,
    category,
    maxBudget,
    minCondition: Math.round(72 + Math.random() * 22),
    patience: pick(['Low', 'Medium', 'High']),
    personality,
  }

  const offers: Offer[] = SUPPLIERS.map((supplier, index) => {
    const trust = supplierTrust[supplier] ?? 55
    const trustFactor = (trust - 50) / 50
    const listPrice = Math.round(baseValue * (0.76 + Math.random() * 0.24) * (1 - trustFactor * 0.05))
    const inboundShipping = Math.round(95 + Math.random() * 260)
    const inboundRisk = Number(clamp(0.04 + Math.random() * 0.17 - trustFactor * 0.03, 0.02, 0.25).toFixed(2))
    const conditionScore = Math.round(clamp(67 + Math.random() * 30 + trustFactor * 7, 60, 99))
    return {
      id: `${day}-${index + 1}`,
      supplier,
      category,
      model: buildModelVariant(pick(ITEM_MODELS[category]), day),
      listPrice,
      inboundShipping,
      inboundRisk,
      conditionScore,
      supplierTrust: trust,
    }
  })

  return { request, offers }
}

function buildClientTickets(
  day: number,
  supplierTrust: Record<string, number>,
  event: DailyEvent,
  count = 3,
): ClientTicket[] {
  return Array.from({ length: count }, (_, index) => {
    const scenario = buildScenario(day, supplierTrust, event)
    const personality = scenario.request.personality
    return {
      id: `${day}-client-${index + 1}`,
      scenario,
      status: index === 0 ? 'active' : 'waiting',
      avatar: personalityEmoji(personality),
      initials: initialsFromName(scenario.request.customerName),
      personaLine: pick(PERSONALITY_LINES[personality]),
    }
  })
}

function randomDialogue(personality: CustomerPersonality, type: keyof (typeof PERSONALITY_DIALOGUE)[CustomerPersonality]): string {
  return pick(PERSONALITY_DIALOGUE[personality][type])
}

function buildModelVariant(baseModel: string, day: number): string {
  const variant = pick(MODEL_VARIANTS)
  const finish = pick(MODEL_FINISHES)
  const serial = 100 + ((day * 37 + Math.floor(Math.random() * 900)) % 900)
  return `${baseModel} ${variant} (${finish}-${serial})`
}

function supplierReliabilityModifier(trust: number): number {
  return clamp((58 - trust) / 330, -0.08, 0.14)
}

function supplierTrustHint(trust: number): string {
  if (trust >= 80) return 'Elite reliability'
  if (trust >= 65) return 'Stable partner'
  if (trust >= 50) return 'Mixed reliability'
  if (trust >= 35) return 'High variance'
  return 'Volatile supplier'
}

function buildDailyChallenge(day: number): DailyChallenge {
  const challengePool: Omit<DailyChallenge, 'id' | 'progress' | 'completed'>[] = [
    {
      title: 'Cash Sprint',
      detail: `Earn ${asCurrency(5200 + day * 900)} net profit today.`,
      type: 'profit',
      target: 5200 + day * 900,
      rewardCash: 1200 + day * 140,
      rewardRep: 2,
    },
    {
      title: 'Five-Star Broker',
      detail: 'Close 2 deals with satisfaction 85+.',
      type: 'satisfaction',
      target: 2,
      rewardCash: 950 + day * 120,
      rewardRep: 4,
    },
    {
      title: 'Clean Run',
      detail: 'Deliver 2 clean deals (no damage, delay, dispute, or rejection).',
      type: 'cleanDeal',
      target: 2,
      rewardCash: 1100 + day * 110,
      rewardRep: 3,
    },
    {
      title: 'Speed Handler',
      detail: 'Complete 2 dispatches in 35s or less handling time.',
      type: 'speedRun',
      target: 2,
      rewardCash: 1000 + day * 100,
      rewardRep: 3,
    },
  ]

  const selected = pick(challengePool)
  return {
    ...selected,
    id: `day-${day}-${selected.type}-${Math.floor(Math.random() * 900) + 100}`,
    progress: 0,
    completed: false,
  }
}

function challengeProgressText(challenge: DailyChallenge): string {
  if (challenge.type === 'profit') {
    return `${asCurrency(challenge.progress)} / ${asCurrency(challenge.target)}`
  }
  return `${challenge.progress} / ${challenge.target}`
}

function evaluateChallengeProgress(
  challenge: DailyChallenge,
  payload: { profit: number; satisfaction: number; cleanDeal: boolean; handlingSeconds: number },
): { nextChallenge: DailyChallenge; completedNow: boolean } {
  if (challenge.completed) {
    return { nextChallenge: challenge, completedNow: false }
  }

  let gain = 0
  if (challenge.type === 'profit') {
    gain = Math.max(0, payload.profit)
  } else if (challenge.type === 'satisfaction') {
    gain = payload.satisfaction >= 85 ? 1 : 0
  } else if (challenge.type === 'cleanDeal') {
    gain = payload.cleanDeal ? 1 : 0
  } else if (challenge.type === 'speedRun') {
    gain = payload.handlingSeconds <= 35 ? 1 : 0
  }

  if (gain <= 0) {
    return { nextChallenge: challenge, completedNow: false }
  }

  const nextProgress = Math.min(challenge.target, challenge.progress + gain)
  const completedNow = nextProgress >= challenge.target
  return {
    nextChallenge: {
      ...challenge,
      progress: nextProgress,
      completed: completedNow,
    },
    completedNow,
  }
}

function WarehouseStage({
  itemCategory,
  itemModel,
  onPackagePicked,
  onPackageReady,
}: {
  itemCategory: ItemCategory
  itemModel: string
  onPackagePicked: (seconds: number) => void
  onPackageReady: (seconds: number) => void
}) {
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const pickedRef = useRef(false)
  const readyRef = useRef(false)
  const moveRef = useRef({ up: false, down: false, left: false, right: false })
  const interactRef = useRef<() => void>(() => undefined)
  const [picked, setPicked] = useState(false)
  const [ready, setReady] = useState(false)
  const [hint, setHint] = useState('Click stage, move with WASD, press E near ring targets.')
  const [distance, setDistance] = useState(0)

  useEffect(() => {
    pickedRef.current = picked
    readyRef.current = ready
  }, [picked, ready])

  useEffect(() => {
    const host = canvasRef.current
    if (!host) {
      return
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#122645')
    scene.fog = new THREE.Fog('#122645', 11, 35)

    const width = host.clientWidth
    const height = host.clientHeight
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 120)
    camera.position.set(0, 8.6, 11.2)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.17
    renderer.domElement.tabIndex = 0
    host.appendChild(renderer.domElement)

    const generatedTextures: THREE.Texture[] = []

    const createLabelTexture = (text: string, accent: string, bg: string) => {
      const canvas = document.createElement('canvas')
      canvas.width = 512
      canvas.height = 128
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.fillStyle = accent
        ctx.fillRect(0, 0, canvas.width, 16)
        ctx.fillStyle = '#e9f4ff'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = '700 32px "Segoe UI", sans-serif'
        ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 6)
      }
      const texture = new THREE.CanvasTexture(canvas)
      generatedTextures.push(texture)
      return texture
    }

    const markShadowed = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true
          child.receiveShadow = true
        }
      })
    }

    const paletteByCategory: Record<ItemCategory, { primary: string; secondary: string; metal: string }> = {
      'Luxury Watch': { primary: '#203149', secondary: '#f2dfaa', metal: '#b99750' },
      'Fine Jewelry': { primary: '#3c2557', secondary: '#f1d8ff', metal: '#c9af76' },
      'Rare Sneakers': { primary: '#14414d', secondary: '#41d7cf', metal: '#64757f' },
      'Designer Handbag': { primary: '#5a3825', secondary: '#d2a07e', metal: '#ba8d58' },
    }

    const createDisplayItem = (category: ItemCategory, scale = 1) => {
      const palette = paletteByCategory[category]
      const group = new THREE.Group()

      if (category === 'Luxury Watch') {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.28 * scale, 0.055 * scale, 16, 52),
          new THREE.MeshStandardMaterial({ color: palette.primary, roughness: 0.32, metalness: 0.56 }),
        )
        band.rotation.x = Math.PI / 2
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16 * scale, 0.16 * scale, 0.07 * scale, 36),
          new THREE.MeshStandardMaterial({ color: palette.secondary, roughness: 0.18, metalness: 0.38 }),
        )
        dial.rotation.x = Math.PI / 2
        dial.position.z = 0.045 * scale
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022 * scale, 0.022 * scale, 0.065 * scale, 10),
          new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.22, metalness: 0.9 }),
        )
        crown.rotation.z = Math.PI / 2
        crown.position.set(0.2 * scale, 0, 0.04 * scale)
        group.add(band, dial, crown)
      }

      if (category === 'Fine Jewelry') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.2 * scale, 0.036 * scale, 16, 52),
          new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.2, metalness: 0.96 }),
        )
        ring.rotation.x = Math.PI / 2
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.08 * scale),
          new THREE.MeshPhysicalMaterial({
            color: '#fcfdff',
            roughness: 0.02,
            transmission: 0.36,
            thickness: 0.58,
            metalness: 0.02,
          }),
        )
        gem.position.set(0, 0.12 * scale, 0.03 * scale)
        group.add(ring, gem)
      }

      if (category === 'Rare Sneakers') {
        const sole = new THREE.Mesh(
          new THREE.BoxGeometry(0.5 * scale, 0.08 * scale, 0.21 * scale),
          new THREE.MeshStandardMaterial({ color: '#e9f4ff', roughness: 0.42, metalness: 0.06 }),
        )
        sole.position.y = -0.045 * scale
        const upper = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.09 * scale, 0.26 * scale, 8, 12),
          new THREE.MeshStandardMaterial({ color: palette.primary, roughness: 0.56, metalness: 0.12 }),
        )
        upper.rotation.z = Math.PI / 2
        upper.position.set(-0.02 * scale, 0.055 * scale, 0)
        const lace = new THREE.Mesh(
          new THREE.BoxGeometry(0.18 * scale, 0.014 * scale, 0.1 * scale),
          new THREE.MeshStandardMaterial({ color: palette.secondary, roughness: 0.48, metalness: 0.1 }),
        )
        lace.position.set(0, 0.11 * scale, 0)
        group.add(sole, upper, lace)
      }

      if (category === 'Designer Handbag') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.38 * scale, 0.28 * scale, 0.14 * scale),
          new THREE.MeshStandardMaterial({ color: palette.primary, roughness: 0.72, metalness: 0.1 }),
        )
        body.position.y = 0.02 * scale
        const flap = new THREE.Mesh(
          new THREE.BoxGeometry(0.36 * scale, 0.085 * scale, 0.15 * scale),
          new THREE.MeshStandardMaterial({ color: palette.secondary, roughness: 0.6, metalness: 0.15 }),
        )
        flap.position.y = 0.16 * scale
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.082 * scale, 0.01 * scale, 10, 26, Math.PI),
          new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.24, metalness: 0.88 }),
        )
        handle.rotation.z = Math.PI
        handle.position.y = 0.22 * scale
        group.add(body, flap, handle)
      }

      markShadowed(group)
      return group
    }

    const hemisphere = new THREE.HemisphereLight('#ffe9c7', '#224668', 1.2)
    scene.add(hemisphere)

    const ambient = new THREE.AmbientLight('#9bb7d5', 0.44)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight('#e4f2ff', 1.28)
    keyLight.position.set(7, 13, 8)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 44
    keyLight.shadow.camera.left = -15
    keyLight.shadow.camera.right = 15
    keyLight.shadow.camera.top = 15
    keyLight.shadow.camera.bottom = -15
    scene.add(keyLight)

    const dockLight = new THREE.SpotLight('#98ffd0', 1.95, 28, Math.PI / 7, 0.46, 1.1)
    dockLight.position.set(5.5, 9.4, -1)
    dockLight.target.position.set(4.5, 0, -1.2)
    dockLight.castShadow = true
    scene.add(dockLight)
    scene.add(dockLight.target)

    const floorCanvas = document.createElement('canvas')
    floorCanvas.width = 256
    floorCanvas.height = 256
    const floorCtx = floorCanvas.getContext('2d')
    if (floorCtx) {
      floorCtx.fillStyle = '#1a3555'
      floorCtx.fillRect(0, 0, floorCanvas.width, floorCanvas.height)
      floorCtx.strokeStyle = '#2a4f74'
      floorCtx.lineWidth = 2
      for (let i = 0; i <= 256; i += 16) {
        floorCtx.beginPath()
        floorCtx.moveTo(i, 0)
        floorCtx.lineTo(i, 256)
        floorCtx.stroke()
        floorCtx.beginPath()
        floorCtx.moveTo(0, i)
        floorCtx.lineTo(256, i)
        floorCtx.stroke()
      }
      floorCtx.fillStyle = 'rgba(255, 220, 122, 0.3)'
      floorCtx.fillRect(170, 128, 86, 8)
      floorCtx.fillRect(176, 116, 74, 8)
      floorCtx.fillRect(182, 104, 62, 8)
    }

    const floorTexture = new THREE.CanvasTexture(floorCanvas)
    floorTexture.wrapS = THREE.RepeatWrapping
    floorTexture.wrapT = THREE.RepeatWrapping
    floorTexture.repeat.set(7, 7)
    generatedTextures.push(floorTexture)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshStandardMaterial({ color: '#1f3d60', roughness: 0.8, metalness: 0.16, map: floorTexture }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)

    const guideLines = new THREE.GridHelper(18, 18, '#4f7cad', '#365a80')
    guideLines.position.y = 0.02
    scene.add(guideLines)

    const playerRoot = new THREE.Group()
    playerRoot.position.set(0, 0.15, 4)

    const torso = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.3, 0.62, 6, 14),
      new THREE.MeshStandardMaterial({ color: '#e6a43d', roughness: 0.35, metalness: 0.23 }),
    )
    torso.position.y = 1.26
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.64, 0.22),
      new THREE.MeshStandardMaterial({ color: '#2f4f73', roughness: 0.42, metalness: 0.3 }),
    )
    vest.position.set(0, 1.32, 0.06)
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 22, 16),
      new THREE.MeshStandardMaterial({ color: '#f4ccad', roughness: 0.7, metalness: 0.03 }),
    )
    head.position.y = 1.94
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.24, 0.12, 20),
      new THREE.MeshStandardMaterial({ color: '#16283f', roughness: 0.55, metalness: 0.35 }),
    )
    cap.position.y = 2.13
    const leftArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.09, 0.56, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#2b5887', roughness: 0.46 }),
    )
    leftArm.position.set(-0.42, 1.26, 0)
    const rightArm = leftArm.clone()
    rightArm.position.x = 0.42
    const leftLeg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.105, 0.66, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#253247', roughness: 0.48 }),
    )
    leftLeg.position.set(-0.18, 0.54, 0)
    const rightLeg = leftLeg.clone()
    rightLeg.position.x = 0.18

    playerRoot.add(torso, vest, head, cap, leftArm, rightArm, leftLeg, rightLeg)
    markShadowed(playerRoot)
    scene.add(playerRoot)

    const createCrate = (x: number, y: number, z: number, color: string, w = 1, h = 1, d = 1) => {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.66, metalness: 0.12 }),
      )
      crate.position.set(x, y, z)
      crate.castShadow = true
      crate.receiveShadow = true
      scene.add(crate)
      return crate
    }

    const packageTarget = new THREE.Vector3(-4.5, 0.62, -1.4)
    const packageGroup = new THREE.Group()
    packageGroup.position.copy(packageTarget)

    const packageTextureCanvas = document.createElement('canvas')
    packageTextureCanvas.width = 256
    packageTextureCanvas.height = 256
    const packageCtx = packageTextureCanvas.getContext('2d')
    if (packageCtx) {
      packageCtx.fillStyle = '#4e9dff'
      packageCtx.fillRect(0, 0, 256, 256)
      packageCtx.strokeStyle = '#2a63ab'
      packageCtx.lineWidth = 6
      for (let i = 16; i <= 240; i += 28) {
        packageCtx.beginPath()
        packageCtx.moveTo(i, 0)
        packageCtx.lineTo(i, 256)
        packageCtx.stroke()
      }
      packageCtx.strokeStyle = '#90c8ff'
      packageCtx.lineWidth = 3
      packageCtx.strokeRect(12, 12, 232, 232)
      packageCtx.fillStyle = 'rgba(255,255,255,0.55)'
      packageCtx.fillRect(16, 18, 84, 14)
      packageCtx.fillRect(154, 224, 82, 12)
    }
    const packageTexture = new THREE.CanvasTexture(packageTextureCanvas)
    generatedTextures.push(packageTexture)

    const packageBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, 1.08, 1.08),
      new THREE.MeshStandardMaterial({
        color: '#4c96f2',
        roughness: 0.34,
        metalness: 0.24,
        map: packageTexture,
      }),
    )
    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(1.09, 0.08, 0.22),
      new THREE.MeshStandardMaterial({ color: '#f8cf53', roughness: 0.7, metalness: 0.08 }),
    )
    tape.position.y = 0.08

    const crossBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.09, 1.1),
      new THREE.MeshStandardMaterial({ color: '#f6d052', roughness: 0.6, metalness: 0.12 }),
    )
    const longBand = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.09, 0.16),
      new THREE.MeshStandardMaterial({ color: '#f6d052', roughness: 0.6, metalness: 0.12 }),
    )

    const cornerMat = new THREE.MeshStandardMaterial({ color: '#2f70bc', roughness: 0.42, metalness: 0.38 })
    const corners: THREE.Mesh[] = []
    ;[-0.44, 0.44].forEach((cx) => {
      ;[-0.44, 0.44].forEach((cz) => {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), cornerMat)
        corner.position.set(cx, 0.44, cz)
        corners.push(corner)
      })
    })

    const sideLabelTex = createLabelTexture('INSURED', '#b8ddff', '#14365b')
    const sideLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.14),
      new THREE.MeshBasicMaterial({ map: sideLabelTex, transparent: true, opacity: 0.95 }),
    )
    sideLabel.position.set(0.56, 0.08, 0)
    sideLabel.rotation.y = -Math.PI / 2

    const topHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.02, 10, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#dceeff', roughness: 0.32, metalness: 0.78 }),
    )
    topHandle.position.set(0, 0.56, 0)
    topHandle.rotation.z = Math.PI

    const packageItem = createDisplayItem(itemCategory, 0.42)
    packageItem.position.set(0, 0.66, 0)

    const packageLabelTex = createLabelTexture(itemModel, '#8ac2ff', '#102741')
    const packageLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.2),
      new THREE.MeshBasicMaterial({ map: packageLabelTex, transparent: true, opacity: 0.95 }),
    )
    packageLabel.position.set(0, 0.18, 0.56)

    packageGroup.add(packageBox, tape, crossBand, longBand, sideLabel, topHandle, packageItem, packageLabel, ...corners)
    markShadowed(packageGroup)
    scene.add(packageGroup)

    const dispatchTarget = new THREE.Vector3(4.5, 0.15, -1.2)
    const dispatchPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.24, 1.24, 0.26, 38),
      new THREE.MeshStandardMaterial({
        color: '#33c286',
        roughness: 0.45,
        metalness: 0.34,
        emissive: '#0f4230',
        emissiveIntensity: 0.46,
      }),
    )
    dispatchPad.position.copy(dispatchTarget)
    dispatchPad.castShadow = true
    dispatchPad.receiveShadow = true
    scene.add(dispatchPad)

    const dispatchHalo = new THREE.Mesh(
      new THREE.RingGeometry(1.26, 1.55, 52),
      new THREE.MeshBasicMaterial({ color: '#9df5be', transparent: true, opacity: 0.72 }),
    )
    dispatchHalo.rotation.x = -Math.PI / 2
    dispatchHalo.position.set(dispatchTarget.x, 0.04, dispatchTarget.z)
    scene.add(dispatchHalo)

    const packageMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.2, 52),
      new THREE.MeshBasicMaterial({ color: '#90bcff', transparent: true, opacity: 0.72 }),
    )
    packageMarker.rotation.x = -Math.PI / 2
    packageMarker.position.set(packageTarget.x, 0.04, packageTarget.z)
    scene.add(packageMarker)

    const wallMaterial = new THREE.MeshStandardMaterial({ color: '#274766', roughness: 0.74, metalness: 0.14 })
    const wallGeometry = new THREE.BoxGeometry(18, 4, 0.42)
    const backWall = new THREE.Mesh(wallGeometry, wallMaterial)
    backWall.position.set(0, 2, -9)
    backWall.receiveShadow = true
    const frontWall = new THREE.Mesh(wallGeometry, wallMaterial)
    frontWall.position.set(0, 2, 9)
    frontWall.receiveShadow = true
    scene.add(backWall, frontWall)

    const sideWallGeometry = new THREE.BoxGeometry(0.42, 4, 18)
    const leftWall = new THREE.Mesh(sideWallGeometry, wallMaterial)
    leftWall.position.set(-9, 2, 0)
    leftWall.receiveShadow = true
    const rightWall = new THREE.Mesh(sideWallGeometry, wallMaterial)
    rightWall.position.set(9, 2, 0)
    rightWall.receiveShadow = true
    scene.add(leftWall, rightWall)

    const shelfRailMat = new THREE.MeshStandardMaterial({ color: '#5f7790', roughness: 0.46, metalness: 0.45 })
    const shelfDeckMat = new THREE.MeshStandardMaterial({ color: '#3a5572', roughness: 0.62, metalness: 0.28 })
    const makeRack = (x: number, z: number) => {
      const postGeo = new THREE.BoxGeometry(0.12, 3.1, 0.12)
      const shelfGeo = new THREE.BoxGeometry(2.2, 0.1, 0.82)
      ;[
        [-1.05, 1.55, -0.3],
        [1.05, 1.55, -0.3],
        [-1.05, 1.55, 0.3],
        [1.05, 1.55, 0.3],
      ].forEach(([px, py, pz]) => {
        const post = new THREE.Mesh(postGeo, shelfRailMat)
        post.position.set(x + px, py, z + pz)
        post.castShadow = true
        post.receiveShadow = true
        scene.add(post)
      })
      ;[0.52, 1.35, 2.18].forEach((shelfY) => {
        const shelf = new THREE.Mesh(shelfGeo, shelfDeckMat)
        shelf.position.set(x, shelfY, z)
        shelf.castShadow = true
        shelf.receiveShadow = true
        scene.add(shelf)
      })
    }

    makeRack(-6.9, -3.2)
    makeRack(-6.9, 2.8)
    makeRack(6.9, -3)
    makeRack(6.9, 2.8)

    createCrate(-6.9, 0.45, -3.15, '#8e633d', 0.75, 0.75, 0.75)
    createCrate(-6.5, 1.04, -3.18, '#9e7348', 0.56, 0.56, 0.56)
    createCrate(6.8, 0.44, 2.75, '#815931', 0.8, 0.8, 0.8)
    createCrate(6.42, 1.02, 2.73, '#9a6e41', 0.56, 0.56, 0.56)
    createCrate(6.28, 1.56, 2.77, '#76512d', 0.44, 0.44, 0.44)

    const conveyor = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.36, 1.1),
      new THREE.MeshStandardMaterial({ color: '#2a3c4f', roughness: 0.5, metalness: 0.4 }),
    )
    conveyor.position.set(1.85, 0.2, -3.3)
    conveyor.castShadow = true
    conveyor.receiveShadow = true
    scene.add(conveyor)

    const rollerMat = new THREE.MeshStandardMaterial({ color: '#61768a', roughness: 0.32, metalness: 0.7 })
    const rollers: THREE.Mesh[] = []
    for (let i = -2; i <= 2; i += 1) {
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 16), rollerMat)
      roller.rotation.z = Math.PI / 2
      roller.position.set(1.85 + i * 0.52, 0.4, -3.3)
      roller.castShadow = true
      scene.add(roller)
      rollers.push(roller)
    }

    const pipeMat = new THREE.MeshStandardMaterial({ color: '#32485f', roughness: 0.46, metalness: 0.5 })
    for (let i = -5; i <= 5; i += 2.5) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 16, 20), pipeMat)
      pipe.rotation.z = Math.PI / 2
      pipe.position.set(0, 3.66, i * 0.25)
      pipe.receiveShadow = true
      scene.add(pipe)
    }

    const stripLightMaterial = new THREE.MeshStandardMaterial({
      color: '#d6f5ff',
      emissive: '#7ec6ff',
      emissiveIntensity: 0.88,
      roughness: 0.25,
      metalness: 0.22,
    })
    for (let i = -3; i <= 3; i += 3) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.22), stripLightMaterial)
      strip.position.set(i, 3.72, 0)
      strip.castShadow = true
      scene.add(strip)
    }

    const rotatingShowItems: THREE.Object3D[] = []
    const addShowcase = (x: number, z: number, category: ItemCategory) => {
      const podium = new THREE.Mesh(
        new THREE.CylinderGeometry(0.52, 0.62, 0.34, 24),
        new THREE.MeshStandardMaterial({ color: '#2d3f54', roughness: 0.5, metalness: 0.38 }),
      )
      podium.position.set(x, 0.2, z)
      podium.castShadow = true
      podium.receiveShadow = true
      scene.add(podium)

      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.46, 0.82, 24),
        new THREE.MeshPhysicalMaterial({
          color: '#cfe9ff',
          roughness: 0.02,
          transmission: 0.45,
          thickness: 0.42,
          transparent: true,
          opacity: 0.28,
          metalness: 0.06,
        }),
      )
      glass.position.set(x, 0.8, z)
      scene.add(glass)

      const item = createDisplayItem(category, 0.68)
      item.position.set(x, 0.78, z)
      scene.add(item)
      rotatingShowItems.push(item)

      const tagTex = createLabelTexture(category, '#86cbff', '#0d2239')
      const tag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.18, 0.26),
        new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, opacity: 0.95 }),
      )
      tag.position.set(x, 0.12, z + 0.66)
      scene.add(tag)
    }

    addShowcase(-2.8, 5.8, 'Luxury Watch')
    addShowcase(0.2, 5.8, 'Fine Jewelry')
    addShowcase(3.2, 5.8, 'Rare Sneakers')
    addShowcase(6.2, 5.8, 'Designer Handbag')

    const startTime = performance.now()
    const clock = new THREE.Clock()
    const carryOffset = new THREE.Vector3(0.56, 1.24, 0.42)
    const carryRotatedOffset = new THREE.Vector3()
    const packageDispatchPos = new THREE.Vector3(dispatchTarget.x, 0.62, dispatchTarget.z)
    const tmpYAxis = new THREE.Vector3(0, 1, 0)
    let frame = 0
    let lastHint = ''
    let walkTime = 0
    let lastDistance = -1

    const updateHint = (text: string) => {
      if (lastHint !== text) {
        lastHint = text
        setHint(text)
      }
    }

    const getElapsed = () => Number(((performance.now() - startTime) / 1000).toFixed(1))

    const tryInteract = () => {
      if (!pickedRef.current && playerRoot.position.distanceTo(packageTarget) < 2.1) {
        pickedRef.current = true
        setPicked(true)
        onPackagePicked(getElapsed())
        return
      }

      if (pickedRef.current && !readyRef.current && playerRoot.position.distanceTo(dispatchTarget) < 2.1) {
        readyRef.current = true
        setReady(true)
        onPackageReady(getElapsed())
      }
    }

    interactRef.current = tryInteract

    renderer.domElement.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'KeyW' || event.code === 'ArrowUp') moveRef.current.up = true
      if (event.code === 'KeyS' || event.code === 'ArrowDown') moveRef.current.down = true
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') moveRef.current.left = true
      if (event.code === 'KeyD' || event.code === 'ArrowRight') moveRef.current.right = true
      if (event.code === 'KeyE' || event.code === 'Space') {
        event.preventDefault()
        tryInteract()
      }
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'KeyW' || event.code === 'ArrowUp') moveRef.current.up = false
      if (event.code === 'KeyS' || event.code === 'ArrowDown') moveRef.current.down = false
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') moveRef.current.left = false
      if (event.code === 'KeyD' || event.code === 'ArrowRight') moveRef.current.right = false
    }

    const onPointerDown = () => {
      renderer.domElement.focus()
    }

    const onResize = () => {
      const nextWidth = host.clientWidth
      const nextHeight = host.clientHeight
      camera.aspect = nextWidth / nextHeight
      camera.updateProjectionMatrix()
      renderer.setSize(nextWidth, nextHeight)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('resize', onResize)
    renderer.domElement.addEventListener('pointerdown', onPointerDown)

    const animate = () => {
      frame = requestAnimationFrame(animate)

      const delta = clock.getDelta()
      const direction = new THREE.Vector3()
      if (moveRef.current.up) direction.z -= 1
      if (moveRef.current.down) direction.z += 1
      if (moveRef.current.left) direction.x -= 1
      if (moveRef.current.right) direction.x += 1

      if (direction.lengthSq() > 0) {
        direction.normalize()
        playerRoot.position.addScaledVector(direction, delta * 3.8)
        playerRoot.position.x = clamp(playerRoot.position.x, -7.5, 7.5)
        playerRoot.position.z = clamp(playerRoot.position.z, -7.5, 7.5)
        playerRoot.rotation.y = Math.atan2(direction.x, direction.z)

        walkTime += delta * 8.2
        leftArm.rotation.x = Math.sin(walkTime) * 0.52
        rightArm.rotation.x = -Math.sin(walkTime) * 0.52
        leftLeg.rotation.x = -Math.sin(walkTime) * 0.42
        rightLeg.rotation.x = Math.sin(walkTime) * 0.42
      } else {
        leftArm.rotation.x *= 0.82
        rightArm.rotation.x *= 0.82
        leftLeg.rotation.x *= 0.82
        rightLeg.rotation.x *= 0.82
      }

      const tick = performance.now() * 0.001
      packageItem.rotation.y += delta * 0.95
      packageItem.position.y = 0.66 + Math.sin(tick * 2.5) * 0.012
      packageMarker.scale.setScalar(1 + Math.sin(tick * 2.2) * 0.05)
      dispatchHalo.scale.setScalar(1 + Math.sin(tick * 2.2 + 0.8) * 0.05)
      rotatingShowItems.forEach((showItem, index) => {
        showItem.rotation.y += delta * (0.35 + index * 0.05)
      })
      rollers.forEach((roller) => {
        roller.rotation.x += delta * 3.2
      })

      if (pickedRef.current && !readyRef.current) {
        carryRotatedOffset.copy(carryOffset).applyAxisAngle(tmpYAxis, playerRoot.rotation.y)
        packageGroup.position.set(
          playerRoot.position.x + carryRotatedOffset.x,
          carryRotatedOffset.y,
          playerRoot.position.z + carryRotatedOffset.z,
        )
        packageGroup.rotation.y = playerRoot.rotation.y
      } else if (readyRef.current) {
        packageGroup.position.lerp(packageDispatchPos, 0.16)
        packageGroup.rotation.y = THREE.MathUtils.lerp(packageGroup.rotation.y, 0, 0.12)
      }

      const cameraTarget = new THREE.Vector3(playerRoot.position.x, 7.6, playerRoot.position.z + 9.3)
      camera.position.lerp(cameraTarget, 0.08)
      camera.lookAt(playerRoot.position.x, 1.2, playerRoot.position.z - 0.2)

      const nearestTarget = !pickedRef.current ? packageTarget : dispatchTarget
      const nextDistance = Number(playerRoot.position.distanceTo(nearestTarget).toFixed(1))
      if (Math.abs(nextDistance - lastDistance) >= 0.2 || lastDistance < 0) {
        lastDistance = nextDistance
        setDistance(nextDistance)
      }

      if (!pickedRef.current) {
        if (playerRoot.position.distanceTo(packageTarget) < 2.2) {
          updateHint('Press E near the blue ring to pick up secured inventory.')
        } else {
          updateHint('Move to inbound package and press E.')
        }
      } else if (!readyRef.current) {
        if (playerRoot.position.distanceTo(dispatchTarget) < 2.2) {
          updateHint('Press E on dispatch ring to stage outbound shipment.')
        } else {
          updateHint('Carry inventory crate to the green dispatch ring.')
        }
      } else {
        updateHint('Shipment staged. Use dispatch console to finalize delivery.')
      }

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', onResize)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      moveRef.current = { up: false, down: false, left: false, right: false }

      scene.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (mesh.geometry) {
          mesh.geometry.dispose()
        }
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((material) => material.dispose())
          } else {
            mesh.material.dispose()
          }
        }
      })
      generatedTextures.forEach((texture) => texture.dispose())
      renderer.dispose()
      if (host.contains(renderer.domElement)) {
        host.removeChild(renderer.domElement)
      }
    }
  }, [itemCategory, itemModel, onPackagePicked, onPackageReady])

  const setMove = (dir: keyof typeof moveRef.current, value: boolean) => {
    moveRef.current[dir] = value
  }

  const interactNow = () => {
    interactRef.current()
  }

  return (
    <div className='warehouse-stage'>
      <div ref={canvasRef} className='warehouse-canvas' />
      <div className='warehouse-help'>
        <p>{hint}</p>
        <div className='warehouse-flags'>
          <span className={picked ? 'ok' : ''}>Pickup</span>
          <span className={ready ? 'ok' : ''}>Dispatch Zone</span>
          <span>{distance}m</span>
        </div>
      </div>
      <div className='warehouse-controls'>
        <div className='dpad'>
          <button
            type='button'
            onMouseDown={() => setMove('up', true)}
            onMouseUp={() => setMove('up', false)}
            onMouseLeave={() => setMove('up', false)}
            onTouchStart={() => setMove('up', true)}
            onTouchEnd={() => setMove('up', false)}
          >
            Up
          </button>
          <div>
            <button
              type='button'
              onMouseDown={() => setMove('left', true)}
              onMouseUp={() => setMove('left', false)}
              onMouseLeave={() => setMove('left', false)}
              onTouchStart={() => setMove('left', true)}
              onTouchEnd={() => setMove('left', false)}
            >
              Left
            </button>
            <button
              type='button'
              onMouseDown={() => setMove('down', true)}
              onMouseUp={() => setMove('down', false)}
              onMouseLeave={() => setMove('down', false)}
              onTouchStart={() => setMove('down', true)}
              onTouchEnd={() => setMove('down', false)}
            >
              Down
            </button>
            <button
              type='button'
              onMouseDown={() => setMove('right', true)}
              onMouseUp={() => setMove('right', false)}
              onMouseLeave={() => setMove('right', false)}
              onTouchStart={() => setMove('right', true)}
              onTouchEnd={() => setMove('right', false)}
            >
              Right
            </button>
          </div>
        </div>
        <button type='button' className='interact' onClick={interactNow}>
          Interact (E)
        </button>
      </div>
    </div>
  )
}

function App() {
  const [supplierTrust, setSupplierTrust] = useState<Record<string, number>>(() => {
    const record: Record<string, number> = {}
    SUPPLIERS.forEach((supplier) => {
      record[supplier] = Math.round(48 + Math.random() * 18)
    })
    return record
  })

  const [officeUpgrades, setOfficeUpgrades] = useState<Record<UpgradeId, boolean>>({
    inspectionLab: false,
    crmSuite: false,
    packingBench: false,
  })

  const [day, setDay] = useState(1)
  const [cash, setCash] = useState(0)
  const [reputation, setReputation] = useState(52)
  const [dailyEvent, setDailyEvent] = useState<DailyEvent>(() => buildDailyEvent(1))
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallenge>(() => buildDailyChallenge(1))
  const [dealStreak, setDealStreak] = useState(0)
  const [phase, setPhase] = useState<Phase>('desk')
  const [initialClientState] = useState(() => {
    const tickets = buildClientTickets(1, supplierTrust, dailyEvent, 3)
    return {
      tickets,
      activeClientId: tickets[0]?.id ?? 'ticket-1',
      scenario: tickets[0]?.scenario ?? buildScenario(1, supplierTrust, dailyEvent),
    }
  })
  const [clientTickets, setClientTickets] = useState<ClientTicket[]>(initialClientState.tickets)
  const [activeClientId, setActiveClientId] = useState(initialClientState.activeClientId)
  const [scenario, setScenario] = useState(() => initialClientState.scenario)
  const [selectedOfferId, setSelectedOfferId] = useState(() => scenario.offers[0].id)
  const [offerSortKey, setOfferSortKey] = useState<OfferSortKey>('landed')
  const [offerSortDirection, setOfferSortDirection] = useState<SortDirection>('asc')
  const [quotePrice, setQuotePrice] = useState(() => roundToFifty(scenario.request.maxBudget * 0.99))
  const [purchasedItem, setPurchasedItem] = useState<PurchasedItem | null>(null)
  const [agreedPrice, setAgreedPrice] = useState(0)
  const [shippingMethodId, setShippingMethodId] = useState(SHIPPING_METHODS[1].id)
  const [chatLog, setChatLog] = useState<ChatMessage[]>([])
  const [negotiationOffer, setNegotiationOffer] = useState(0)
  const [negotiationOfferInput, setNegotiationOfferInput] = useState('0')
  const [negotiationRound, setNegotiationRound] = useState(0)
  const [customerMood, setCustomerMood] = useState(72)
  const [warehousePicked, setWarehousePicked] = useState(false)
  const [readyForDispatch, setReadyForDispatch] = useState(false)
  const [handlingSeconds, setHandlingSeconds] = useState(0)
  const [statusText, setStatusText] = useState('New client request is waiting on your desk.')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [history, setHistory] = useState<DealOutcome[]>([])

  const activeTicket = useMemo(
    () => clientTickets.find((ticket) => ticket.id === activeClientId) ?? clientTickets[0],
    [activeClientId, clientTickets],
  )

  const selectedOffer = useMemo(
    () => scenario.offers.find((offer) => offer.id === selectedOfferId) ?? scenario.offers[0],
    [scenario.offers, selectedOfferId],
  )

  const sortedOffers = useMemo(() => {
    const valueByKey = (offer: Offer): number => {
      if (offerSortKey === 'landed') return offer.listPrice + offer.inboundShipping
      if (offerSortKey === 'listPrice') return offer.listPrice
      if (offerSortKey === 'condition') return offer.conditionScore
      if (offerSortKey === 'risk') return offer.inboundRisk
      return offer.supplierTrust
    }

    const sorted = [...scenario.offers].sort((a, b) => {
      const delta = valueByKey(a) - valueByKey(b)
      return offerSortDirection === 'asc' ? delta : -delta
    })
    return sorted
  }, [offerSortDirection, offerSortKey, scenario.offers])

  const selectedShipping = useMemo(
    () => SHIPPING_METHODS.find((method) => method.id === shippingMethodId) ?? SHIPPING_METHODS[0],
    [shippingMethodId],
  )

  const maxRounds = getPatienceValue(scenario.request.patience) + (officeUpgrades.crmSuite ? 1 : 0)
  const streakBonusRate = Math.min(dealStreak * 0.03, 0.18)
  const selectedLandedCost = selectedOffer.listPrice + selectedOffer.inboundShipping
  const estimatedProfit = quotePrice - selectedLandedCost - selectedShipping.cost
  const waitingClientsCount = clientTickets.filter((ticket) => ticket.status === 'waiting').length

  const setOfferSort = (key: OfferSortKey) => {
    if (key === offerSortKey) {
      setOfferSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'))
      return
    }

    setOfferSortKey(key)
    const defaultDirection: SortDirection = key === 'condition' || key === 'trust' ? 'desc' : 'asc'
    setOfferSortDirection(defaultDirection)
  }

  const applyChallengeResult = (payload: {
    profit: number
    satisfaction: number
    cleanDeal: boolean
    handlingSeconds: number
  }): string | null => {
    const { nextChallenge, completedNow } = evaluateChallengeProgress(dailyChallenge, payload)
    setDailyChallenge(nextChallenge)

    if (!completedNow) {
      return null
    }

    setCash((current) => current + nextChallenge.rewardCash)
    setReputation((current) => clamp(current + nextChallenge.rewardRep, 0, 100))
    return `Challenge complete: ${nextChallenge.title} (+${asCurrency(nextChallenge.rewardCash)}, +${nextChallenge.rewardRep} rep).`
  }

  const resetFlowForScenario = (nextScenario: { request: CustomerRequest; offers: Offer[] }) => {
    setScenario(nextScenario)
    setSelectedOfferId(nextScenario.offers[0].id)
    setQuotePrice(roundToFifty(nextScenario.request.maxBudget * 0.99))
    setPurchasedItem(null)
    setAgreedPrice(0)
    setShippingMethodId(SHIPPING_METHODS[1].id)
    setChatLog([])
    setNegotiationRound(0)
    setCustomerMood(72)
    const resetOffer = roundToFifty(nextScenario.request.maxBudget * 0.95)
    setNegotiationOffer(resetOffer)
    setNegotiationOfferInput(String(resetOffer))
    setWarehousePicked(false)
    setReadyForDispatch(false)
    setHandlingSeconds(0)
    setSummary(null)
    setPhase('desk')
  }

  const activateClientTicket = (ticketId: string) => {
    if (phase !== 'desk' || purchasedItem) {
      setStatusText('Finish current order before switching clients.')
      return
    }

    const target = clientTickets.find((ticket) => ticket.id === ticketId)
    if (!target || target.status === 'closed') {
      return
    }

    setClientTickets((current) =>
      current.map((ticket) => {
        if (ticket.id === ticketId) return { ...ticket, status: 'active' }
        if (ticket.status === 'active') return { ...ticket, status: 'waiting' }
        return ticket
      }),
    )
    setActiveClientId(ticketId)
    resetFlowForScenario(target.scenario)
    setStatusText(`${target.scenario.request.customerName} moved to active desk slot.`)
  }

  const openNegotiation = (purchased: PurchasedItem) => {
    const personality = scenario.request.personality
    const openingOffer = openingOfferForPersonality(scenario.request)
    const sourceTrust = purchased.offer.supplierTrust
    const trustMoodBoost = sourceTrust >= 78 ? 6 : sourceTrust <= 40 ? -8 : 0
    setNegotiationRound(0)
    setCustomerMood(clamp((officeUpgrades.crmSuite ? 78 : 68) + trustMoodBoost, 5, 98))
    setNegotiationOffer(openingOffer)
    setNegotiationOfferInput(String(openingOffer))
    setQuotePrice(openingOffer)
    setAgreedPrice(0)
    setChatLog([
      {
        from: 'system',
        text: 'Rule: You are the seller. Send your asking price.',
      },
      {
        from: 'system',
        text: `Supplier signal: ${purchased.offer.supplier} trust ${purchased.offer.supplierTrust}/100 (${supplierTrustHint(sourceTrust)}).`,
      },
      {
        from: 'customer',
        text: `${randomDialogue(personality, 'open')} I am interested in ${purchased.offer.model}.`,
      },
      {
        from: 'customer',
        text: `My budget cap is ${asCurrency(scenario.request.maxBudget)}. Opening offer: ${asCurrency(openingOffer)}.`,
      },
    ])
    setPhase('negotiation')
    setStatusText('Chat opened. Set a price and negotiate.')
  }

  const buySelectedOffer = () => {
    const inboundTotal = selectedOffer.listPrice + selectedOffer.inboundShipping
    setCash((current) => current - inboundTotal)
    const purchased = { offer: selectedOffer, inboundTotal }
    setPurchasedItem(purchased)
    if (cash - inboundTotal < 0) {
      setStatusText('Purchase used supplier credit. Try to close this deal with profit.')
    } else {
      setStatusText('Inventory secured. Open chat and negotiate with the client.')
    }
    openNegotiation(purchased)
  }

  const submitNegotiationOffer = () => {
    if (!purchasedItem) {
      return
    }

    const parsedInput = Number(negotiationOfferInput)
    const fallbackOffer = Number.isFinite(parsedInput) ? parsedInput : negotiationOffer
    const playerOffer = roundToFifty(clamp(fallbackOffer, 500, scenario.request.maxBudget * 1.6))
    setNegotiationOffer(playerOffer)
    setNegotiationOfferInput(String(playerOffer))

    const currentRound = negotiationRound + 1
    const personalityBase: Record<CustomerPersonality, number> = {
      Friendly: 0.98,
      Analytical: 0.94,
      Aggressive: 0.9,
    }
    const targetPrice = scenario.request.maxBudget * personalityBase[scenario.request.personality]

    const priceGap = Math.max(0, playerOffer - scenario.request.maxBudget)
    const moodPenalty = Math.round(priceGap / 300)
    const moodAfterOffer = clamp(customerMood - moodPenalty + (officeUpgrades.crmSuite ? 2 : 0), 5, 98)

    setChatLog((current) => [
      ...current,
      { from: 'you', text: `My asking price is ${asCurrency(playerOffer)}.` },
    ])

    if (playerOffer <= scenario.request.maxBudget && playerOffer <= targetPrice + moodAfterOffer * 9) {
      setAgreedPrice(playerOffer)
      setQuotePrice(playerOffer)
      setChatLog((current) => [
        ...current,
        { from: 'customer', text: `${randomDialogue(scenario.request.personality, 'accept')} ${asCurrency(playerOffer)} works.` },
      ])
      setCustomerMood(moodAfterOffer)
      setStatusText('Offer accepted. Proceed to warehouse operations.')
      setPhase('warehouse')
      return
    }

    if (currentRound >= maxRounds || moodAfterOffer <= 18) {
      const liquidationValue = Math.round(purchasedItem.inboundTotal * 0.84)
      const loss = liquidationValue - purchasedItem.inboundTotal

      setCash((current) => current + liquidationValue)
      setReputation((current) => clamp(current - 5, 0, 100))
      setHistory((current) => [
        {
          day,
          customer: scenario.request.customerName,
          itemLabel: `${purchasedItem.offer.category} - ${purchasedItem.offer.model}`,
          profit: loss,
          satisfaction: 6,
          damaged: false,
          rejected: true,
          delayed: false,
          disputed: false,
        },
        ...current,
      ].slice(0, 10))

      setSummary({
        saleValue: liquidationValue,
        outboundCost: 0,
        profit: loss,
        streakBonus: 0,
        bonusCash: 0,
        satisfaction: 6,
        damaged: false,
        rejected: true,
        handlingSeconds: 0,
        methodName: 'No shipment',
        delayed: false,
        disputed: false,
        disputePenalty: 0,
        agreedPrice: 0,
        eventTitle: dailyEvent.title,
      })
      setChatLog((current) => [
        ...current,
        { from: 'customer', text: randomDialogue(scenario.request.personality, 'reject') },
      ])
      setDealStreak(0)
      const challengeMessage = applyChallengeResult({
        profit: loss,
        satisfaction: 6,
        cleanDeal: false,
        handlingSeconds: 0,
      })
      setCustomerMood(moodAfterOffer)
      setStatusText(
        challengeMessage
          ? `Negotiation failed. Inventory liquidated below market. ${challengeMessage}`
          : 'Negotiation failed. Inventory was liquidated below market.',
      )
      setPhase('summary')
      return
    }

    const counter = clamp(
      roundToFifty(targetPrice + Math.max(0, playerOffer - targetPrice) * 0.32 + (60 - moodAfterOffer) * 8),
      roundToFifty(targetPrice * 0.9),
      scenario.request.maxBudget,
    )

    setNegotiationRound(currentRound)
    setCustomerMood(moodAfterOffer)
    setNegotiationOffer(counter)
    setNegotiationOfferInput(String(counter))
    setQuotePrice(counter)
    setChatLog((current) => [
      ...current,
      {
        from: 'customer',
        text: `${randomDialogue(scenario.request.personality, 'counter')} Counter-offer: ${asCurrency(counter)}.`,
      },
      { from: 'system', text: `${maxRounds - currentRound} rounds left before the client exits.` },
    ])
    setStatusText('Customer countered. Push margin carefully to avoid rejection.')
  }

  const completeDispatch = () => {
    if (!purchasedItem) {
      return
    }

    const customer = scenario.request
    const effectivePrice = agreedPrice || quotePrice
    const handlingPenaltyBase = handlingSeconds > 70 ? 0.18 : handlingSeconds > 45 ? 0.1 : 0.04
    const handlingPenalty = officeUpgrades.packingBench ? handlingPenaltyBase * 0.72 : handlingPenaltyBase
    const inspectionReduction = officeUpgrades.inspectionLab ? 0.08 : 0
    const packingReduction = officeUpgrades.packingBench ? 0.05 : 0
    const trustModifier = supplierReliabilityModifier(purchasedItem.offer.supplierTrust)

    const totalDamageRisk = clamp(
      purchasedItem.offer.inboundRisk + selectedShipping.damageRisk + handlingPenalty + trustModifier - inspectionReduction - packingReduction,
      0,
      0.95,
    )

    const damaged = Math.random() < totalDamageRisk
    const delayChance = clamp(
      0.06 + selectedShipping.transitDays * 0.04 + dailyEvent.delayBoost + Math.max(0, trustModifier * 0.45) - reputation / 900,
      0,
      0.75,
    )
    const delayed = Math.random() < delayChance

    const rejected = effectivePrice > customer.maxBudget * 1.26 || purchasedItem.offer.conditionScore < customer.minCondition - 14
    const streakBonusValue = rejected ? 0 : Math.round(effectivePrice * streakBonusRate)
    const baseSale = rejected ? 0 : Math.round(effectivePrice * (damaged ? 0.82 : 1)) + streakBonusValue

    const disputeChance = clamp(
      (damaged ? 0.19 : 0.05) +
        (effectivePrice > customer.maxBudget ? 0.12 : 0) +
        (delayed ? 0.12 : 0) +
        trustModifier * 0.6 +
        dailyEvent.disputeBoost -
        (officeUpgrades.inspectionLab ? 0.08 : 0),
      0,
      0.92,
    )
    const disputed = !rejected && Math.random() < disputeChance
    const disputePenalty = disputed ? Math.round(baseSale * 0.18) : 0

    const saleValue = Math.max(0, baseSale - disputePenalty)
    const profit = saleValue - purchasedItem.inboundTotal - selectedShipping.cost

    let satisfaction = 92
    if (effectivePrice > customer.maxBudget) {
      satisfaction -= ((effectivePrice - customer.maxBudget) / customer.maxBudget) * 80
    } else {
      satisfaction += 6
    }
    satisfaction -= selectedShipping.transitDays * 3.8
    satisfaction -= handlingSeconds > 60 ? 14 : handlingSeconds > 40 ? 7 : 0
    satisfaction -= damaged ? 30 : 0
    satisfaction -= delayed ? 18 : 0
    satisfaction -= disputed ? 16 : 0
    satisfaction -= purchasedItem.offer.conditionScore < customer.minCondition ? 18 : 0
    if (rejected) {
      satisfaction = 8
    }
    const finalSatisfaction = clamp(Math.round(satisfaction), 0, 100)

    const cleanDeal = !rejected && !damaged && !delayed && !disputed && profit > 0
    const nextStreak = cleanDeal ? dealStreak + 1 : 0
    const bonusCash = cleanDeal && finalSatisfaction >= 88 && Math.random() < 0.34 ? 450 + Math.round(Math.random() * 950) : 0

    setCash((current) => current - selectedShipping.cost + saleValue + bonusCash)
    setDealStreak(nextStreak)

    const repDelta = rejected ? -7 : Math.round((finalSatisfaction - 58) / 15)
    setReputation((current) => clamp(current + repDelta, 0, 100))

    const supplier = purchasedItem.offer.supplier
    const trustDelta = rejected ? -7 : disputed || damaged ? -4 : delayed ? -2 : finalSatisfaction >= 82 ? 3 : 1

    setSupplierTrust((current) => {
      return {
        ...current,
        [supplier]: clamp((current[supplier] ?? 55) + trustDelta, 20, 98),
      }
    })

    const outcome: DealOutcome = {
      day,
      customer: customer.customerName,
      itemLabel: `${purchasedItem.offer.category} - ${purchasedItem.offer.model}`,
      profit,
      satisfaction: finalSatisfaction,
      damaged,
      rejected,
      delayed,
      disputed,
    }

    const challengeMessage = applyChallengeResult({
      profit,
      satisfaction: finalSatisfaction,
      cleanDeal,
      handlingSeconds,
    })

    setHistory((current) => [outcome, ...current].slice(0, 10))
    setSummary({
      saleValue,
      outboundCost: selectedShipping.cost,
      profit,
      streakBonus: streakBonusValue,
      bonusCash,
      satisfaction: finalSatisfaction,
      damaged,
      rejected,
      handlingSeconds,
      methodName: selectedShipping.name,
      delayed,
      disputed,
      disputePenalty,
      agreedPrice: effectivePrice,
      eventTitle: dailyEvent.title,
    })
    setPhase('summary')
    setStatusText(
      `Delivery cycle completed. ${supplier} trust ${trustDelta >= 0 ? '+' : ''}${trustDelta} (${supplierTrustHint(
        purchasedItem.offer.supplierTrust,
      )}). Streak ${nextStreak > 0 ? `x${nextStreak}` : 'reset'}.${bonusCash > 0 ? ` Surprise tip +${asCurrency(bonusCash)}.` : ''}${
        challengeMessage ? ` ${challengeMessage}` : ''
      }`,
    )
  }

  const purchaseUpgrade = (upgrade: UpgradeDef) => {
    if (officeUpgrades[upgrade.id]) {
      setStatusText(`${upgrade.name} is already installed.`)
      return
    }

    if (cash < upgrade.cost) {
      setStatusText(`Not enough cash for ${upgrade.name}.`)
      return
    }

    setCash((current) => current - upgrade.cost)
    setOfficeUpgrades((current) => ({ ...current, [upgrade.id]: true }))
    setStatusText(`${upgrade.name} installed in office.`)
  }

  const goToNextClientOrDay = () => {
    const closedTickets = clientTickets.map((ticket) =>
      ticket.id === activeClientId ? { ...ticket, status: 'closed' as const } : ticket,
    )

    const nextWaiting = closedTickets.find((ticket) => ticket.status === 'waiting')
    if (nextWaiting) {
      const nextTickets = closedTickets.map((ticket) => {
        if (ticket.id === nextWaiting.id) return { ...ticket, status: 'active' as const }
        return ticket
      })
      setClientTickets(nextTickets)
      setActiveClientId(nextWaiting.id)
      resetFlowForScenario(nextWaiting.scenario)
      setStatusText(`${nextWaiting.avatar} ${nextWaiting.scenario.request.customerName} is now at your desk.`)
      return
    }

    const nextDay = day + 1
    const nextEvent = buildDailyEvent(nextDay)
    const nextChallenge = buildDailyChallenge(nextDay)
    const nextTickets = buildClientTickets(nextDay, supplierTrust, nextEvent, 3)

    setDay(nextDay)
    setDailyEvent(nextEvent)
    setDailyChallenge(nextChallenge)
    setClientTickets(nextTickets)
    setActiveClientId(nextTickets[0].id)
    resetFlowForScenario(nextTickets[0].scenario)
    setStatusText(`Day ${nextDay} started with ${nextTickets.length} clients waiting.`)
  }

  return (
    <div className='app-shell'>
      <header className='top-strip'>
        <div>
          <p className='eyebrow'>BrokerOS v1.0</p>
          <h1>Broker Workstation / Fulfillment Floor</h1>
        </div>
        <div className='metrics-row'>
          <div>
            <span>Day</span>
            <strong>{day}</strong>
          </div>
          <div>
            <span>Cash</span>
            <strong>{asCurrency(cash)}</strong>
          </div>
          <div>
            <span>Reputation</span>
            <strong>{reputation}/100</strong>
          </div>
          <div>
            <span>Event</span>
            <strong>{dailyEvent.title}</strong>
          </div>
          <div>
            <span>Streak</span>
            <strong>{dealStreak}</strong>
          </div>
          <div>
            <span>Bonus Rate</span>
            <strong>{Math.round(streakBonusRate * 100)}%</strong>
          </div>
        </div>
      </header>

      <section className='status-bar'>{statusText}</section>

      {phase === 'desk' && (
        <main className='desk-grid'>
          <section className='card request-card'>
            <div className='client-header'>
              <div className='client-icon'>
                <span>{activeTicket?.avatar ?? '🙂'}</span>
                <small>{activeTicket?.initials ?? 'NA'}</small>
              </div>
              <div>
                <h2>Client Request Terminal</h2>
                <p className='hint'>{activeTicket?.personaLine}</p>
              </div>
            </div>

            <p className='request-intro'>
              <strong className='who'>{scenario.request.customerName}</strong>
              <span className='what'> wants a {scenario.request.category} item.</span>
            </p>

            <div className='request-kpi-grid'>
              <article className='request-kpi budget'>
                <p>
                  <span>$</span> Budget Ceiling
                </p>
                <strong>{asCurrency(scenario.request.maxBudget)}</strong>
              </article>
              <article className='request-kpi condition'>
                <p>
                  <span>Q</span> Condition Target
                </p>
                <strong>{scenario.request.minCondition}+</strong>
              </article>
              <article className='request-kpi patience'>
                <p>
                  <span>H</span> Patience
                </p>
                <strong>{scenario.request.patience}</strong>
              </article>
              <article className='request-kpi personality'>
                <p>
                  <span>P</span> Personality
                </p>
                <strong>{scenario.request.personality}</strong>
              </article>
            </div>

            <div className='client-queue'>
              <h3>Live Client Queue</h3>
              <div className='queue-list'>
                {clientTickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    type='button'
                    className={`queue-card ${ticket.status}`}
                    onClick={() => activateClientTicket(ticket.id)}
                    disabled={ticket.status === 'closed' || (phase !== 'desk' || !!purchasedItem)}
                  >
                    <span className='queue-avatar'>{ticket.avatar}</span>
                    <div>
                      <strong>{ticket.scenario.request.customerName}</strong>
                      <p>{ticket.scenario.request.category}</p>
                    </div>
                    <em>{ticket.status}</em>
                  </button>
                ))}
              </div>
            </div>

            <p className='event-card'>
              <strong>{dailyEvent.title}:</strong> {dailyEvent.detail}
            </p>

            <div className='challenge-card'>
              <h3>{dailyChallenge.completed ? 'Daily Challenge Complete' : `Daily Challenge: ${dailyChallenge.title}`}</h3>
              <p>{dailyChallenge.detail}</p>
              <p>
                Progress: <strong>{challengeProgressText(dailyChallenge)}</strong>
              </p>
              <p className='hint'>Reward: {asCurrency(dailyChallenge.rewardCash)} + {dailyChallenge.rewardRep} reputation</p>
            </div>

            <div className='quote-stack'>
              <label htmlFor='quote'>Projected quote</label>
              <input
                id='quote'
                type='number'
                min={500}
                step={50}
                value={quotePrice}
                onChange={(event) => setQuotePrice(roundToFifty(Number(event.target.value) || 0))}
              />
              <p className='hint'>Projected profit: {asCurrency(estimatedProfit)} after selected shipping and landed cost.</p>
            </div>

            <div className='upgrade-list'>
              <h3>Office Upgrades</h3>
              {UPGRADE_DEFS.map((upgrade) => (
                <button
                  type='button'
                  key={upgrade.id}
                  className={`upgrade-button ${officeUpgrades[upgrade.id] ? 'owned' : ''}`}
                  onClick={() => purchaseUpgrade(upgrade)}
                  disabled={officeUpgrades[upgrade.id]}
                >
                  <span>{upgrade.name}</span>
                  <strong>{officeUpgrades[upgrade.id] ? 'Installed' : asCurrency(upgrade.cost)}</strong>
                  <small>{upgrade.detail}</small>
                </button>
              ))}
            </div>
          </section>

          <section className='card offer-card-wrap'>
            <div className='offer-toolbar'>
              <h2>Supplier Listings Feed</h2>
              <div className='offer-sort'>
                <button type='button' className={`sort-pill ${offerSortKey === 'landed' ? 'active' : ''}`} onClick={() => setOfferSort('landed')}>
                  Landed {offerSortKey === 'landed' ? (offerSortDirection === 'asc' ? '↑' : '↓') : ''}
                </button>
                <button
                  type='button'
                  className={`sort-pill ${offerSortKey === 'condition' ? 'active' : ''}`}
                  onClick={() => setOfferSort('condition')}
                >
                  Condition {offerSortKey === 'condition' ? (offerSortDirection === 'asc' ? '↑' : '↓') : ''}
                </button>
                <button type='button' className={`sort-pill ${offerSortKey === 'risk' ? 'active' : ''}`} onClick={() => setOfferSort('risk')}>
                  Risk {offerSortKey === 'risk' ? (offerSortDirection === 'asc' ? '↑' : '↓') : ''}
                </button>
                <button type='button' className={`sort-pill ${offerSortKey === 'trust' ? 'active' : ''}`} onClick={() => setOfferSort('trust')}>
                  Trust {offerSortKey === 'trust' ? (offerSortDirection === 'asc' ? '↑' : '↓') : ''}
                </button>
              </div>
            </div>

            <div className='offer-list'>
              <div className='offer-list-head'>
                <span>Supplier / Model</span>
                <span title='List Price'>💲 List</span>
                <span title='Total Landed Cost'>📦 Landed</span>
                <span title='Condition Quality'>🏅 Q</span>
                <span title='Risk'>🛡 R</span>
                <span title='Trust'>🤝 T</span>
              </div>

              {sortedOffers.map((offer) => {
                const inboundTotal = offer.listPrice + offer.inboundShipping
                const selected = offer.id === selectedOffer.id
                return (
                  <button
                    type='button'
                    key={offer.id}
                    className={`offer-row ${selected ? 'selected' : ''}`}
                    onClick={() => setSelectedOfferId(offer.id)}
                  >
                    <div className='offer-id'>
                      <p className='supplier'>{offer.supplier}</p>
                      <h3>{offer.model}</h3>
                      <small>
                        Inbound ship {asCurrency(offer.inboundShipping)} | {supplierTrustHint(offer.supplierTrust)}
                      </small>
                    </div>
                    <strong>{asCurrency(offer.listPrice)}</strong>
                    <strong className='landed'>{asCurrency(inboundTotal)}</strong>
                    <strong>{offer.conditionScore}/100</strong>
                    <strong className='risk'>{Math.round(offer.inboundRisk * 100)}%</strong>
                    <strong className='trust'>{offer.supplierTrust}/100</strong>
                  </button>
                )
              })}
            </div>

            <div className='action-row'>
              <button type='button' onClick={buySelectedOffer}>
                Buy Selected Item + Open Negotiation
              </button>
              {purchasedItem && (
                <p>
                  Inventory ready: {purchasedItem.offer.model} ({asCurrency(purchasedItem.inboundTotal)})
                </p>
              )}
            </div>

            <div className='trust-grid'>
              {SUPPLIERS.map((supplier) => (
                <div key={supplier}>
                  <span>{supplier}</span>
                  <strong>{supplierTrust[supplier] ?? 55}/100 trust</strong>
                  <p>
                    {supplierTrustHint(supplierTrust[supplier] ?? 55)} | Reliability mod{' '}
                    {Math.round(supplierReliabilityModifier(supplierTrust[supplier] ?? 55) * 100)}%
                  </p>
                </div>
              ))}
            </div>
          </section>
        </main>
      )}

      {phase === 'negotiation' && purchasedItem && (
        <main className='negotiation-grid'>
          <section className='card negotiation-chat'>
            <h2>Negotiation Inbox</h2>
            <p className='hint'>
              {activeTicket?.avatar ?? '🙂'} {scenario.request.customerName} | Mood {customerMood}/100 | Round {negotiationRound + 1} / {maxRounds}
            </p>
            <div className='chat-box'>
              {chatLog.map((message, index) => (
                <div key={`${message.from}-${index}`} className={`chat-row ${message.from}`}>
                  <span>
                    {message.from === 'customer'
                      ? `${activeTicket?.avatar ?? '🙂'} ${scenario.request.customerName}`
                      : message.from === 'you'
                        ? 'You'
                        : 'System'}
                  </span>
                  <p>{message.text}</p>
                </div>
              ))}
            </div>
            <div className='offer-compose'>
              <label htmlFor='neg-offer'>Send offer</label>
              <input
                id='neg-offer'
                type='text'
                inputMode='numeric'
                pattern='[0-9]*'
                value={negotiationOfferInput}
                onChange={(event) => setNegotiationOfferInput(event.target.value.replace(/[^\d]/g, ''))}
                onBlur={() => {
                  if (!negotiationOfferInput.trim()) {
                    setNegotiationOfferInput(String(negotiationOffer))
                    return
                  }

                  const normalized = roundToFifty(clamp(Number(negotiationOfferInput), 500, scenario.request.maxBudget * 1.6))
                  setNegotiationOfferInput(String(normalized))
                }}
              />
              <button type='button' onClick={submitNegotiationOffer}>
                Send Counter Offer
              </button>
            </div>
          </section>

          <aside className='card negotiation-side'>
            <h2>Deal Snapshot</h2>
            <p>Client: {scenario.request.customerName}</p>
            <p>Item: {purchasedItem.offer.model}</p>
            <p>Client max budget: {asCurrency(scenario.request.maxBudget)}</p>
            <p>Your landed cost: {asCurrency(purchasedItem.inboundTotal)}</p>
            <p>Current offer: {asCurrency(negotiationOffer)}</p>
            <p className='hint'>Tip: aggressive clients reject high markups quickly.</p>
          </aside>
        </main>
      )}

      {phase === 'warehouse' && purchasedItem && (
        <main className='warehouse-grid'>
          <section className='card warehouse-main'>
            <h2>Warehouse Handling</h2>
            <WarehouseStage
              itemCategory={purchasedItem.offer.category}
              itemModel={purchasedItem.offer.model}
              onPackagePicked={(seconds) => {
                setWarehousePicked(true)
                setHandlingSeconds(seconds)
              }}
              onPackageReady={(seconds) => {
                setReadyForDispatch(true)
                setHandlingSeconds(seconds)
              }}
            />
          </section>

          <aside className='card warehouse-side'>
            <h2>Dispatch Console</h2>
            <p>
              Item: {purchasedItem.offer.category} / {purchasedItem.offer.model}
            </p>
            <p>Agreed price: {asCurrency(agreedPrice || quotePrice)}</p>
            <p>Inbound paid: {asCurrency(purchasedItem.inboundTotal)}</p>

            <fieldset>
              <legend>Select outbound shipping</legend>
              {SHIPPING_METHODS.map((method) => (
                <label key={method.id}>
                  <input
                    type='radio'
                    name='shipping'
                    checked={shippingMethodId === method.id}
                    onChange={() => setShippingMethodId(method.id)}
                  />
                  {method.name} ({method.transitDays}d, {asCurrency(method.cost)})
                </label>
              ))}
            </fieldset>

            <div className='checklist'>
              <p className={warehousePicked ? 'ok' : ''}>Pickup completed</p>
              <p className={readyForDispatch ? 'ok' : ''}>Package on dispatch pad</p>
              <p>Handling time: {handlingSeconds.toFixed(1)}s</p>
            </div>

            <button type='button' onClick={completeDispatch} disabled={!readyForDispatch}>
              Dispatch to Customer
            </button>
          </aside>
        </main>
      )}

      {phase === 'summary' && summary && (
        <main className='summary-grid'>
          <section className='card summary-main'>
            <h2>Deal Outcome</h2>
            <p>Market event: {summary.eventTitle}</p>
            <p>Final agreed price: {asCurrency(summary.agreedPrice)}</p>
            <p>Sale value: {asCurrency(summary.saleValue)}</p>
            <p>Streak bonus value: {asCurrency(summary.streakBonus)}</p>
            <p>Surprise tip: {asCurrency(summary.bonusCash)}</p>
            <p>Outbound shipping: {asCurrency(summary.outboundCost)} via {summary.methodName}</p>
            <p>Dispute penalty: {asCurrency(summary.disputePenalty)}</p>
            <p>Net profit: {asCurrency(summary.profit)}</p>
            <p>Customer satisfaction: {summary.satisfaction}/100</p>
            <p>Handling speed: {summary.handlingSeconds.toFixed(1)} seconds</p>
            <p>
              Status:{' '}
              {summary.rejected
                ? 'Rejected by customer.'
                : summary.disputed
                  ? 'Delivered but client opened a dispute.'
                  : summary.damaged
                    ? 'Delivered with damage discount.'
                    : summary.delayed
                      ? 'Delivered late but accepted.'
                      : 'Delivered successfully.'}
            </p>
            <button type='button' onClick={goToNextClientOrDay}>
              {waitingClientsCount > 0 ? 'Next Client' : 'Start Next Day'}
            </button>
          </section>

          <section className='card summary-history'>
            <h2>Recent Deals</h2>
            {history.length === 0 && <p>No completed deals yet.</p>}
            {history.length > 0 && (
              <table>
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Client</th>
                    <th>Profit</th>
                    <th>Sat</th>
                    <th>Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((row) => (
                    <tr key={`${row.day}-${row.customer}-${row.itemLabel}`}>
                      <td>{row.day}</td>
                      <td>{row.customer}</td>
                      <td className={row.profit >= 0 ? 'profit-up' : 'profit-down'}>{asCurrency(row.profit)}</td>
                      <td>{row.satisfaction}</td>
                      <td>
                        {row.rejected
                          ? 'Rejected'
                          : row.disputed
                            ? 'Dispute'
                            : row.delayed
                              ? 'Late'
                              : row.damaged
                                ? 'Damaged'
                                : 'Clean'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </main>
      )}
    </div>
  )
}

export default App
