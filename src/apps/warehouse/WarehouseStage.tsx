import { useEffect, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { ItemCategory } from '../../types/game'
import { clamp } from '../../utils/math'

type StageMode = 'laptop' | 'fps' | 'transitionToWarehouse' | 'transitionToLaptop'

interface WarehouseStageProps {
  itemCategory: ItemCategory
  itemModel: string
  shippingMethodId: string
  onPackagePicked: (seconds: number) => void
  onPackageReady: (seconds: number) => void
  onReturnToLaptop?: () => void
}

interface DeliveryTheme {
  vehicleLabel: string
  accent: string
  truckBody: string
  truckCabin: string
}

const DELIVERY_THEME_BY_METHOD: Record<string, DeliveryTheme> = {
  economy: { vehicleLabel: 'Freight Truck', accent: '#69d98f', truckBody: '#4fbd84', truckCabin: '#2f7ab1' },
  insured: { vehicleLabel: 'Secure Truck', accent: '#7ecaff', truckBody: '#4a8fd0', truckCabin: '#3569a2' },
  whiteglove: { vehicleLabel: 'Armored Truck', accent: '#ffd57a', truckBody: '#c39a49', truckCabin: '#86622e' },
}

const DEFAULT_THEME: DeliveryTheme = {
  vehicleLabel: 'Freight Truck',
  accent: '#69d98f',
  truckBody: '#4fbd84',
  truckCabin: '#2f7ab1',
}

const easeCinematic = (t: number) => {
  if (t < 0.5) return 4 * t * t * t
  return 1 - Math.pow(-2 * t + 2, 3) / 2
}

const POINTER_LOCK_HINT = 'Click the 3D view to lock mouse look.'

const EXTERNAL_MODEL_URLS = {
  shelf: new URL('../../../Assets/Shelves/uploads_files_6462104_BasicShelve_GLB.glb', import.meta.url).href,
}

export function WarehouseStage({
  itemCategory,
  itemModel,
  shippingMethodId,
  onPackagePicked,
  onPackageReady,
  onReturnToLaptop,
}: WarehouseStageProps) {
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const pickedRef = useRef(false)
  const readyRef = useRef(false)
  const modeRef = useRef<StageMode>('laptop')
  const moveRef = useRef({ forward: false, backward: false, left: false, right: false, sprint: false })
  const interactRef = useRef<() => void>(() => undefined)
  const pointerLockedRef = useRef(false)

  const [picked, setPicked] = useState(false)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState<StageMode>('laptop')
  const [hint, setHint] = useState('Preparing warehouse route...')
  const [distance, setDistance] = useState(0)
  const [pointerLocked, setPointerLocked] = useState(false)

  const deliveryTheme = DELIVERY_THEME_BY_METHOD[shippingMethodId] ?? DEFAULT_THEME

  useEffect(() => {
    pickedRef.current = picked
    readyRef.current = ready
    modeRef.current = mode
  }, [picked, ready, mode])

  useEffect(() => {
    const host = canvasRef.current
    if (!host) return
    let effectDisposed = false

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#88b1d3')
    scene.fog = new THREE.Fog('#8ab1d2', 24, 118)

    const width = host.clientWidth || 960
    const height = host.clientHeight || 540
    const camera = new THREE.PerspectiveCamera(68, width / height, 0.1, 180)
    camera.position.set(-8.15, 1.58, -8.15)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.04
    renderer.domElement.tabIndex = 0
    host.appendChild(renderer.domElement)

    const generatedTextures: THREE.Texture[] = []
    const disposeSet = new Set<THREE.Object3D>()
    const fallbackShellObjects: THREE.Object3D[] = []

    const register = <T extends THREE.Object3D>(obj: T) => {
      disposeSet.add(obj)
      return obj
    }

    const markFallbackShell = <T extends THREE.Object3D>(obj: T) => {
      fallbackShellObjects.push(obj)
      return obj
    }

    const registerTree = (root: THREE.Object3D) => {
      root.traverse((node) => {
        disposeSet.add(node)
      })
    }

    const gltfLoader = new GLTFLoader()
    const boxHelper = new THREE.Box3()
    const sizeHelper = new THREE.Vector3()
    const centerHelper = new THREE.Vector3()

    const loadGltf = (url: string) =>
      new Promise<THREE.Group>((resolve, reject) => {
        gltfLoader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          (error) => reject(error),
        )
      })

    const normalizeModelToTarget = (model: THREE.Object3D, targetSize: THREE.Vector3, position: THREE.Vector3) => {
      boxHelper.setFromObject(model)
      boxHelper.getSize(sizeHelper)
      boxHelper.getCenter(centerHelper)

      const sx = sizeHelper.x > 0.0001 ? targetSize.x / sizeHelper.x : 1
      const sy = sizeHelper.y > 0.0001 ? targetSize.y / sizeHelper.y : 1
      const sz = sizeHelper.z > 0.0001 ? targetSize.z / sizeHelper.z : 1
      const uniformScale = Math.min(sx, sy, sz)

      model.scale.multiplyScalar(uniformScale)
      boxHelper.setFromObject(model)
      boxHelper.getCenter(centerHelper)

      model.position.x += position.x - centerHelper.x
      model.position.z += position.z - centerHelper.z
      model.position.y += position.y - boxHelper.min.y
    }

    const cloneAndPlaceModel = (
      source: THREE.Object3D,
      targetSize: THREE.Vector3,
      position: THREE.Vector3,
      rotationY = 0,
      addCollision = false,
      collisionPadding = 0.08,
    ) => {
      const instance = source.clone(true)
      instance.rotation.y = rotationY
      normalizeModelToTarget(instance, targetSize, position)
      markShadowed(instance)
      registerTree(instance)
      scene.add(instance)

      if (addCollision) {
        boxHelper.setFromObject(instance)
        const width = Math.max(0.5, (boxHelper.max.x - boxHelper.min.x) * 0.5 + collisionPadding)
        const depth = Math.max(0.3, (boxHelper.max.z - boxHelper.min.z) * 0.5 + collisionPadding)
        addObstacle(position.x, position.z, width, depth)
      }
    }

    const createLabelTexture = (text: string, topStripe: string, bg: string) => {
      const labelCanvas = document.createElement('canvas')
      labelCanvas.width = 768
      labelCanvas.height = 160
      const ctx = labelCanvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, labelCanvas.width, labelCanvas.height)
        ctx.fillStyle = topStripe
        ctx.fillRect(0, 0, labelCanvas.width, 20)
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'
        ctx.lineWidth = 4
        ctx.strokeRect(6, 6, labelCanvas.width - 12, labelCanvas.height - 12)
        ctx.fillStyle = '#f4f9ff'
        ctx.font = '700 48px "Segoe UI", sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, labelCanvas.width / 2, labelCanvas.height / 2 + 6)
      }
      const texture = new THREE.CanvasTexture(labelCanvas)
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
      generatedTextures.push(texture)
      return texture
    }

    const createConcreteTexture = () => {
      const texCanvas = document.createElement('canvas')
      texCanvas.width = 512
      texCanvas.height = 512
      const ctx = texCanvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#b8c2cb'
        ctx.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 14000; i += 1) {
          const shade = 170 + Math.floor(Math.random() * 50)
          ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 8}, ${0.03 + Math.random() * 0.08})`
          const x = Math.random() * 512
          const y = Math.random() * 512
          const size = 1 + Math.random() * 2.6
          ctx.fillRect(x, y, size, size)
        }
        ctx.strokeStyle = 'rgba(90, 110, 126, 0.2)'
        ctx.lineWidth = 2
        for (let i = 0; i <= 512; i += 64) {
          ctx.beginPath()
          ctx.moveTo(i, 0)
          ctx.lineTo(i, 512)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(0, i)
          ctx.lineTo(512, i)
          ctx.stroke()
        }
      }
      const texture = new THREE.CanvasTexture(texCanvas)
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(7, 7)
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
      generatedTextures.push(texture)
      return texture
    }

    const createRoadTexture = () => {
      const texCanvas = document.createElement('canvas')
      texCanvas.width = 512
      texCanvas.height = 512
      const ctx = texCanvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#59656d'
        ctx.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 18000; i += 1) {
          const gray = 95 + Math.floor(Math.random() * 40)
          ctx.fillStyle = `rgba(${gray}, ${gray}, ${gray}, ${0.03 + Math.random() * 0.06})`
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
        }
        ctx.fillStyle = 'rgba(255, 230, 150, 0.55)'
        ctx.fillRect(236, 0, 40, 512)
      }
      const texture = new THREE.CanvasTexture(texCanvas)
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(4, 3)
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
      generatedTextures.push(texture)
      return texture
    }

    const createGrassTexture = () => {
      const texCanvas = document.createElement('canvas')
      texCanvas.width = 512
      texCanvas.height = 512
      const ctx = texCanvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#4e8b45'
        ctx.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 18000; i += 1) {
          const green = 95 + Math.floor(Math.random() * 95)
          const red = Math.max(30, green - 52)
          const blue = Math.max(25, green - 62)
          ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${0.07 + Math.random() * 0.12})`
          const x = Math.random() * 512
          const y = Math.random() * 512
          const size = 1 + Math.random() * 2.5
          ctx.fillRect(x, y, size, size)
        }
      }
      const texture = new THREE.CanvasTexture(texCanvas)
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(12, 12)
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
      generatedTextures.push(texture)
      return texture
    }

    const createWallPanelTexture = () => {
      const texCanvas = document.createElement('canvas')
      texCanvas.width = 512
      texCanvas.height = 512
      const ctx = texCanvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#7e8f9f'
        ctx.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 512; i += 32) {
          ctx.fillStyle = i % 64 === 0 ? 'rgba(60, 74, 88, 0.35)' : 'rgba(72, 86, 101, 0.24)'
          ctx.fillRect(i, 0, 2, 512)
        }
        for (let i = 0; i < 12000; i += 1) {
          const shade = 95 + Math.floor(Math.random() * 40)
          ctx.fillStyle = `rgba(${shade}, ${shade + 8}, ${shade + 14}, ${0.03 + Math.random() * 0.07})`
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 1.8, 1.8)
        }
      }
      const texture = new THREE.CanvasTexture(texCanvas)
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(6, 2)
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
      generatedTextures.push(texture)
      return texture
    }

    const createWoodTexture = () => {
      const texCanvas = document.createElement('canvas')
      texCanvas.width = 512
      texCanvas.height = 512
      const ctx = texCanvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#9c7a55'
        ctx.fillRect(0, 0, 512, 512)
        for (let i = 0; i < 512; i += 14) {
          const band = 118 + Math.floor(Math.random() * 28)
          ctx.fillStyle = `rgba(${band}, ${band - 22}, ${band - 45}, 0.24)`
          ctx.fillRect(0, i, 512, 7 + Math.random() * 6)
        }
      }
      const texture = new THREE.CanvasTexture(texCanvas)
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.repeat.set(2, 2)
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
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
      'Luxury Watch': { primary: '#1f2e45', secondary: '#f3e2b1', metal: '#b99957' },
      'Fine Jewelry': { primary: '#3d2555', secondary: '#f0dcff', metal: '#d1b67d' },
      'Rare Sneakers': { primary: '#1e4a54', secondary: '#54d5ca', metal: '#74818b' },
      'Designer Handbag': { primary: '#5a3824', secondary: '#d7a684', metal: '#bc8f5f' },
    }

    const createDisplayItem = (category: ItemCategory, scale = 1) => {
      const palette = paletteByCategory[category]
      const group = register(new THREE.Group())

      if (category === 'Luxury Watch') {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.28 * scale, 0.055 * scale, 16, 48),
          new THREE.MeshStandardMaterial({ color: palette.primary, roughness: 0.32, metalness: 0.6 }),
        )
        band.rotation.x = Math.PI / 2
        const dial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16 * scale, 0.16 * scale, 0.07 * scale, 32),
          new THREE.MeshStandardMaterial({ color: palette.secondary, roughness: 0.18, metalness: 0.34 }),
        )
        dial.rotation.x = Math.PI / 2
        dial.position.z = 0.045 * scale
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022 * scale, 0.022 * scale, 0.065 * scale, 10),
          new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.24, metalness: 0.9 }),
        )
        crown.rotation.z = Math.PI / 2
        crown.position.set(0.2 * scale, 0, 0.04 * scale)
        group.add(band, dial, crown)
      }

      if (category === 'Fine Jewelry') {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.2 * scale, 0.034 * scale, 16, 52),
          new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.16, metalness: 0.98 }),
        )
        ring.rotation.x = Math.PI / 2
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.08 * scale),
          new THREE.MeshPhysicalMaterial({
            color: '#fdfdff',
            roughness: 0.02,
            transmission: 0.42,
            thickness: 0.56,
            metalness: 0.03,
          }),
        )
        gem.position.set(0, 0.12 * scale, 0.03 * scale)
        group.add(ring, gem)
      }

      if (category === 'Rare Sneakers') {
        const sole = new THREE.Mesh(
          new THREE.BoxGeometry(0.5 * scale, 0.08 * scale, 0.21 * scale),
          new THREE.MeshStandardMaterial({ color: '#ecf5ff', roughness: 0.46, metalness: 0.06 }),
        )
        sole.position.y = -0.045 * scale
        const upper = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.09 * scale, 0.25 * scale, 8, 12),
          new THREE.MeshStandardMaterial({ color: palette.primary, roughness: 0.56, metalness: 0.12 }),
        )
        upper.rotation.z = Math.PI / 2
        upper.position.set(-0.02 * scale, 0.055 * scale, 0)
        const lace = new THREE.Mesh(
          new THREE.BoxGeometry(0.18 * scale, 0.014 * scale, 0.1 * scale),
          new THREE.MeshStandardMaterial({ color: palette.secondary, roughness: 0.5, metalness: 0.08 }),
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
          new THREE.MeshStandardMaterial({ color: palette.secondary, roughness: 0.6, metalness: 0.14 }),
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

    const skyCanvas = document.createElement('canvas')
    skyCanvas.width = 1024
    skyCanvas.height = 512
    const skyCtx = skyCanvas.getContext('2d')
    if (skyCtx) {
      const grad = skyCtx.createLinearGradient(0, 0, 0, 512)
      grad.addColorStop(0, '#8cc3ff')
      grad.addColorStop(0.6, '#aacceb')
      grad.addColorStop(1, '#d4e3ef')
      skyCtx.fillStyle = grad
      skyCtx.fillRect(0, 0, 1024, 512)
      skyCtx.fillStyle = 'rgba(255,255,255,0.2)'
      for (let i = 0; i < 28; i += 1) {
        const x = Math.random() * 1024
        const y = Math.random() * 250
        const w = 120 + Math.random() * 220
        const h = 26 + Math.random() * 60
        skyCtx.fillRect(x, y, w, h)
      }
    }
    const skyTexture = new THREE.CanvasTexture(skyCanvas)
    generatedTextures.push(skyTexture)

    const skyDome = register(
      new THREE.Mesh(
        new THREE.SphereGeometry(120, 32, 24),
        new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, depthWrite: false }),
      ),
    )
    scene.add(skyDome)

    const hemi = new THREE.HemisphereLight('#f3f7ff', '#6f8597', 0.95)
    scene.add(hemi)

    const sun = new THREE.DirectionalLight('#fff2d7', 1.15)
    sun.position.set(26, 34, -16)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.camera.left = -30
    sun.shadow.camera.right = 30
    sun.shadow.camera.top = 30
    sun.shadow.camera.bottom = -30
    sun.shadow.camera.near = 0.5
    sun.shadow.camera.far = 120
    scene.add(sun)

    const interiorFill = new THREE.PointLight('#bcd7f5', 0.48, 45)
    interiorFill.position.set(0, 5.4, 0)
    scene.add(interiorFill)

    const gateLight = new THREE.SpotLight('#c5ffd7', 1.3, 50, Math.PI / 6, 0.3, 1.2)
    gateLight.position.set(0, 6.3, 10)
    gateLight.target.position.set(0, 0.1, 15)
    gateLight.castShadow = true
    scene.add(gateLight)
    scene.add(gateLight.target)

    const interiorFloor = register(
      markFallbackShell(new THREE.Mesh(
        new THREE.PlaneGeometry(24, 24),
        new THREE.MeshStandardMaterial({
          color: '#aab7c2',
          roughness: 0.82,
          metalness: 0.08,
          map: createConcreteTexture(),
        }),
      )),
    )
    interiorFloor.rotation.x = -Math.PI / 2
    interiorFloor.receiveShadow = true
    scene.add(interiorFloor)

    const roadMaterial = new THREE.MeshStandardMaterial({
      color: '#5f6a72',
      roughness: 0.88,
      metalness: 0.06,
      map: createRoadTexture(),
    })

    const exteriorRoad = register(markFallbackShell(new THREE.Mesh(new THREE.PlaneGeometry(160, 18), roadMaterial)))
    exteriorRoad.rotation.x = -Math.PI / 2
    exteriorRoad.position.set(0, 0.01, 19)
    exteriorRoad.receiveShadow = true
    scene.add(exteriorRoad)

    const sideRoad = register(markFallbackShell(new THREE.Mesh(new THREE.PlaneGeometry(18, 86), roadMaterial.clone())))
    sideRoad.rotation.x = -Math.PI / 2
    sideRoad.position.set(-37, 0.012, 32)
    sideRoad.receiveShadow = true
    scene.add(sideRoad)

    const crossRoad = register(markFallbackShell(new THREE.Mesh(new THREE.PlaneGeometry(92, 14), roadMaterial.clone())))
    crossRoad.rotation.x = -Math.PI / 2
    crossRoad.position.set(-14, 0.013, 34)
    crossRoad.receiveShadow = true
    scene.add(crossRoad)

    const addRoadStripe = (x: number, z: number, w: number, h: number, opacity = 0.7) => {
      const stripe = register(
        markFallbackShell(new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: '#f1d87e', transparent: true, opacity }),
        )),
      )
      stripe.rotation.x = -Math.PI / 2
      stripe.position.set(x, 0.022, z)
      scene.add(stripe)
    }

    addRoadStripe(0, 19, 156, 0.65, 0.55)
    addRoadStripe(-37, 32, 0.65, 82, 0.55)
    for (let i = -56; i <= 56; i += 7) {
      addRoadStripe(i, 22.2, 3.2, 0.22, 0.6)
      addRoadStripe(i, 15.8, 3.2, 0.22, 0.6)
    }
    for (let z = -6; z <= 66; z += 7.5) {
      addRoadStripe(-40.2, z, 0.22, 3.2, 0.58)
      addRoadStripe(-33.8, z, 0.22, 3.2, 0.58)
    }

    const outerGrass = register(
      markFallbackShell(new THREE.Mesh(
        new THREE.PlaneGeometry(180, 180),
        new THREE.MeshStandardMaterial({ color: '#4f8f45', roughness: 0.96, metalness: 0.02, map: createGrassTexture() }),
      )),
    )
    outerGrass.rotation.x = -Math.PI / 2
    outerGrass.position.set(0, -0.03, 40)
    outerGrass.receiveShadow = true
    scene.add(outerGrass)

    const vergeLeft = register(
      markFallbackShell(new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.06, 20),
        new THREE.MeshStandardMaterial({ color: '#74b36d', roughness: 0.9, metalness: 0.04 }),
      )),
    )
    vergeLeft.position.set(-11.5, 0.04, 19)
    const vergeRight = markFallbackShell(vergeLeft.clone())
    vergeRight.position.x = 11.5
    scene.add(vergeLeft, vergeRight)

    const createTree = (x: number, z: number, scale = 1) => {
      const tree = register(new THREE.Group())
      const trunk = register(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.16 * scale, 0.2 * scale, 1.8 * scale, 10),
          new THREE.MeshStandardMaterial({ color: '#6f4b2d', roughness: 0.86, metalness: 0.04 }),
        ),
      )
      trunk.position.y = 0.9 * scale
      tree.add(trunk)

      const foliageMat = new THREE.MeshStandardMaterial({ color: '#3f8d4b', roughness: 0.9, metalness: 0.02 })
      const crownA = register(new THREE.Mesh(new THREE.SphereGeometry(0.85 * scale, 14, 12), foliageMat))
      crownA.position.set(0, 2.15 * scale, 0)
      const crownB = register(new THREE.Mesh(new THREE.SphereGeometry(0.6 * scale, 12, 10), foliageMat))
      crownB.position.set(-0.48 * scale, 1.92 * scale, 0.22 * scale)
      const crownC = register(new THREE.Mesh(new THREE.SphereGeometry(0.55 * scale, 12, 10), foliageMat))
      crownC.position.set(0.42 * scale, 1.86 * scale, -0.3 * scale)
      tree.add(crownA, crownB, crownC)

      tree.position.set(x, 0, z)
      markShadowed(tree)
      scene.add(tree)
    }

    const createCloud = (x: number, y: number, z: number, scale = 1) => {
      const cloud = register(new THREE.Group())
      const material = new THREE.MeshStandardMaterial({
        color: '#f9fdff',
        roughness: 0.94,
        metalness: 0,
        transparent: true,
        opacity: 0.9,
      })
      const puffs: Array<[number, number, number, number]> = [
        [0, 0, 0, 1],
        [1.4, 0.2, 0, 0.78],
        [-1.3, 0.15, 0.25, 0.72],
        [0.35, 0.35, 0.95, 0.62],
        [-0.4, 0.24, -0.8, 0.66],
      ]
      puffs.forEach(([px, py, pz, size]) => {
        const puff = register(new THREE.Mesh(new THREE.SphereGeometry(1.2 * size * scale, 18, 14), material))
        puff.position.set(px * scale, py * scale, pz * scale)
        cloud.add(puff)
      })
      cloud.position.set(x, y, z)
      scene.add(cloud)
    }

    ;[
      [-24, 6],
      [-28, 44],
      [-20, 58],
      [20, 6],
      [24, 44],
      [30, 58],
      [-9, 64],
      [10, 66],
    ].forEach(([x, z], idx) => createTree(x, z, 0.95 + (idx % 3) * 0.15))

    createCloud(-20, 19, -24, 2.1)
    createCloud(-4, 17, -32, 1.7)
    createCloud(14, 18.5, -26, 1.95)
    createCloud(28, 21, -36, 2.3)

    const createBuilding = (x: number, z: number, w: number, d: number, h: number, color: string) => {
      const building = register(new THREE.Group())
      const body = register(
        new THREE.Mesh(
          new RoundedBoxGeometry(w, h, d, 3, 0.2),
          new THREE.MeshStandardMaterial({ color, roughness: 0.74, metalness: 0.18 }),
        ),
      )
      body.position.y = h * 0.5
      building.add(body)

      const rows = Math.max(2, Math.floor(h / 2.2))
      const cols = Math.max(2, Math.floor(Math.max(w, d) / 1.6))
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          if ((r + c) % 2 === 0) continue
          const wx = -w * 0.35 + (c / Math.max(1, cols - 1)) * w * 0.7
          const wy = 1 + r * (h * 0.7 / rows)
          const frontWin = register(
            new THREE.Mesh(
              new THREE.PlaneGeometry(0.42, 0.32),
              new THREE.MeshStandardMaterial({ color: '#d7ebf6', emissive: '#9fd9ff', emissiveIntensity: 0.25 }),
            ),
          )
          frontWin.position.set(wx, wy, d * 0.5 + 0.01)
          building.add(frontWin)
          const backWin = frontWin.clone()
          backWin.position.z = -(d * 0.5 + 0.01)
          backWin.rotation.y = Math.PI
          building.add(backWin)
        }
      }

      building.position.set(x, 0, z)
      markShadowed(building)
      scene.add(building)
    }

    createBuilding(-28, -18, 9, 10, 10, '#788694')
    createBuilding(26, -16, 8, 9, 9, '#6f8391')
    createBuilding(-52, 4, 7, 11, 12, '#7a8f9c')
    createBuilding(46, 2, 10, 12, 11, '#6d7f8d')
    createBuilding(-58, 66, 12, 10, 14, '#7b8692')
    createBuilding(40, 62, 11, 11, 13, '#748592')
    createBuilding(-18, 72, 15, 8, 8, '#627986')

    const wallMat = new THREE.MeshStandardMaterial({
      color: '#8193a3',
      roughness: 0.72,
      metalness: 0.22,
      map: createWallPanelTexture(),
    })
    const trimMat = new THREE.MeshStandardMaterial({ color: '#556472', roughness: 0.45, metalness: 0.44 })

    const backWall = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(24, 7.2, 0.4), wallMat)))
    backWall.position.set(0, 3.6, -12)
    backWall.receiveShadow = true
    scene.add(backWall)

    const leftWall = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.2, 24), wallMat)))
    leftWall.position.set(-12, 3.6, 0)
    leftWall.receiveShadow = true
    scene.add(leftWall)

    const rightWall = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.2, 24), wallMat)))
    rightWall.position.set(12, 3.6, 0)
    rightWall.receiveShadow = true
    scene.add(rightWall)

    const frontLeftWall = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(9.2, 7.2, 0.4), wallMat)))
    frontLeftWall.position.set(-7.4, 3.6, 12)
    frontLeftWall.receiveShadow = true
    const frontRightWall = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(9.2, 7.2, 0.4), wallMat)))
    frontRightWall.position.set(7.4, 3.6, 12)
    frontRightWall.receiveShadow = true
    scene.add(frontLeftWall, frontRightWall)

    const gateHeader = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.35, 0.5), trimMat)))
    gateHeader.position.set(0, 6.5, 12)
    scene.add(gateHeader)

    const gateFrameL = register(markFallbackShell(new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.1, 0.45), trimMat)))
    gateFrameL.position.set(-2.8, 3.05, 12)
    const gateFrameR = markFallbackShell(gateFrameL.clone())
    gateFrameR.position.x = 2.8
    scene.add(gateFrameL, gateFrameR)

    const ceiling = register(
      markFallbackShell(new THREE.Mesh(
        new THREE.PlaneGeometry(24, 24),
        new THREE.MeshStandardMaterial({ color: '#d6dbe0', roughness: 0.74, metalness: 0.16 }),
      )),
    )
    ceiling.rotation.x = Math.PI / 2
    ceiling.position.y = 7.2
    scene.add(ceiling)

    for (let i = -10; i <= 10; i += 4) {
      const beam = register(
        markFallbackShell(new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.35, 23.8),
          new THREE.MeshStandardMaterial({ color: '#667887', roughness: 0.52, metalness: 0.4 }),
        )),
      )
      beam.position.set(i, 6.9, 0)
      scene.add(beam)
    }

    for (let i = -8; i <= 8; i += 4) {
      const strip = register(
        markFallbackShell(new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.08, 0.24),
          new THREE.MeshStandardMaterial({
            color: '#f3fbff',
            emissive: '#9ad7ff',
            emissiveIntensity: 0.72,
            roughness: 0.2,
            metalness: 0.24,
          }),
        )),
      )
      strip.position.set(i, 6.82, -2)
      scene.add(strip)
    }

    const hazardPad = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 2.2),
        new THREE.MeshBasicMaterial({ color: '#f0b449', transparent: true, opacity: 0.35 }),
      ),
    )
    hazardPad.rotation.x = -Math.PI / 2
    hazardPad.position.set(-3.2, 0.03, 6.1)
    scene.add(hazardPad)

    const aisleGuide = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.22, 14),
        new THREE.MeshBasicMaterial({ color: '#d5ebff', transparent: true, opacity: 0.48 }),
      ),
    )
    aisleGuide.rotation.x = -Math.PI / 2
    aisleGuide.position.set(0, 0.03, -0.6)
    scene.add(aisleGuide)

    const bannerTex = createLabelTexture('WAREHOUSE OPS', '#9fd6ff', '#1f3d56')
    const banner = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(3.6, 0.62),
        new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true, opacity: 0.93 }),
      ),
    )
    banner.position.set(0, 5.4, -11.76)
    scene.add(banner)

    const safetyTex = createLabelTexture('SAFETY FIRST', '#ffd26f', '#5a4526')
    const safetyBoard = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 0.5),
        new THREE.MeshBasicMaterial({ map: safetyTex, transparent: true, opacity: 0.92 }),
      ),
    )
    safetyBoard.rotation.y = Math.PI / 2
    safetyBoard.position.set(-11.73, 3.4, 1.4)
    scene.add(safetyBoard)

    const obstacleBoxes: Array<{ cx: number; cz: number; hx: number; hz: number }> = []
    const addObstacle = (cx: number, cz: number, hx: number, hz: number) => {
      obstacleBoxes.push({ cx, cz, hx, hz })
    }

    const rackMat = new THREE.MeshStandardMaterial({ color: '#6b7f91', roughness: 0.52, metalness: 0.44 })
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#8e704c',
      roughness: 0.72,
      metalness: 0.12,
      map: createWoodTexture(),
    })
    const proceduralRacks: THREE.Group[] = []

    const makeRack = (x: number, z: number) => {
      const rack = register(new THREE.Group())
      const postGeo = new THREE.BoxGeometry(0.12, 5.7, 0.12)
      const deckGeo = new THREE.BoxGeometry(2.8, 0.12, 1.2)
      const postOffsets: Array<[number, number]> = [
        [-1.34, -0.54],
        [1.34, -0.54],
        [-1.34, 0.54],
        [1.34, 0.54],
      ]

      postOffsets.forEach(([px, pz]) => {
        const post = register(new THREE.Mesh(postGeo, rackMat))
        post.position.set(px, 2.85, pz)
        rack.add(post)
      })

      const deckLevels = [0.65, 1.9, 3.15]
      deckLevels.forEach((y) => {
        const deck = register(new THREE.Mesh(deckGeo, deckMat))
        deck.position.set(0, y, 0)
        rack.add(deck)
      })

      for (let level = 0; level < 3; level += 1) {
        const y = 0.92 + level * 1.18
        for (let slot = -1; slot <= 1; slot += 1) {
          if (Math.random() > 0.38) {
            const w = 0.5 + Math.random() * 0.42
            const h = 0.45 + Math.random() * 0.35
            const d = 0.4 + Math.random() * 0.36
            const crate = register(
              new THREE.Mesh(
                new RoundedBoxGeometry(w, h, d, 3, 0.04),
                new THREE.MeshStandardMaterial({
                  color: Math.random() > 0.5 ? '#8e663f' : '#7a5433',
                  roughness: 0.74,
                  metalness: 0.1,
                  map: createWoodTexture(),
                }),
              ),
            )
            crate.position.set(slot * 0.83 + (Math.random() * 0.1 - 0.05), y, Math.random() * 0.4 - 0.2)
            rack.add(crate)
          }
        }
      }

      rack.position.set(x, 0, z)
      markShadowed(rack)
      scene.add(rack)
      proceduralRacks.push(rack)
      addObstacle(x, z, 1.6, 0.9)
    }

    const rackPositions: Array<[number, number]> = [
      [-6.4, -2.4],
      [-2.6, -2.4],
      [1.2, -2.4],
      [5.0, -2.4],
      [-6.4, 2.4],
      [-2.6, 2.4],
      [1.2, 2.4],
      [5.0, 2.4],
    ]

    const shelfSlotPositions: THREE.Vector3[] = []
    const shelfLevels = [0.8, 1.95]
    const shelfSlots = [-0.85, 0, 0.85]
    rackPositions.forEach(([x, z]) => {
      shelfLevels.forEach((y) => {
        shelfSlots.forEach((slotX) => {
          shelfSlotPositions.push(new THREE.Vector3(x + slotX + (Math.random() * 0.12 - 0.06), y, z + (Math.random() * 0.28 - 0.14)))
        })
      })
    })

    const targetShelfIndex = Math.floor(Math.random() * shelfSlotPositions.length)
    const packageHomePos = shelfSlotPositions[targetShelfIndex].clone().add(new THREE.Vector3(0, 0.2, 0))

    const stockPalette = ['#906a43', '#7f5d39', '#8f7a54', '#aa8d62', '#6c7988']
    shelfSlotPositions.forEach((slot, index) => {
      if (index === targetShelfIndex || Math.random() < 0.25) return
      const stock = register(
        new THREE.Mesh(
          new RoundedBoxGeometry(0.42 + Math.random() * 0.12, 0.3 + Math.random() * 0.14, 0.34 + Math.random() * 0.1, 3, 0.05),
          new THREE.MeshStandardMaterial({
            color: stockPalette[Math.floor(Math.random() * stockPalette.length)],
            roughness: 0.75,
            metalness: 0.08,
          }),
        ),
      )
      stock.position.copy(slot)
      stock.position.y += 0.16
      stock.rotation.y = (Math.random() - 0.5) * 0.3
      markShadowed(stock)
      scene.add(stock)
    })

    rackPositions.forEach(([x, z]) => makeRack(x, z))

    const createPallet = (x: number, z: number, stack = 2) => {
      const group = register(new THREE.Group())
      const base = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.14, 1.1),
          new THREE.MeshStandardMaterial({ color: '#75512e', roughness: 0.78, metalness: 0.08 }),
        ),
      )
      base.position.y = 0.07
      group.add(base)
      for (let i = 0; i < stack; i += 1) {
        const crate = register(
          new THREE.Mesh(
            new THREE.BoxGeometry(0.8, 0.58, 0.8),
            new THREE.MeshStandardMaterial({ color: '#986a40', roughness: 0.72, metalness: 0.1 }),
          ),
        )
        crate.position.y = 0.43 + i * 0.62
        group.add(crate)
      }
      group.position.set(x, 0, z)
      markShadowed(group)
      scene.add(group)
      addObstacle(x, z, 0.68, 0.68)
    }

    createPallet(-9.2, 0.8, 2)
    createPallet(8.8, -0.5, 3)
    createPallet(8.5, 4.9, 2)

    const createForklift = (x: number, z: number) => {
      const group = register(new THREE.Group())
      const body = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 1, 1.3),
          new THREE.MeshStandardMaterial({ color: '#ec9f2f', roughness: 0.42, metalness: 0.28 }),
        ),
      )
      body.position.y = 0.62
      group.add(body)

      const cabin = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.9, 1),
          new THREE.MeshPhysicalMaterial({
            color: '#d9edf9',
            roughness: 0.12,
            metalness: 0.12,
            transmission: 0.4,
            transparent: true,
            opacity: 0.5,
          }),
        ),
      )
      cabin.position.set(-0.1, 1.3, 0)
      group.add(cabin)

      const mast = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 2.1, 0.95),
          new THREE.MeshStandardMaterial({ color: '#384a5c', roughness: 0.4, metalness: 0.64 }),
        ),
      )
      mast.position.set(0.7, 1.35, 0)
      group.add(mast)

      const forkLeft = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.05, 0.12),
          new THREE.MeshStandardMaterial({ color: '#8f9cad', roughness: 0.42, metalness: 0.78 }),
        ),
      )
      forkLeft.position.set(1.15, 0.2, -0.2)
      const forkRight = forkLeft.clone()
      forkRight.position.z = 0.2
      group.add(forkLeft, forkRight)

      for (const wx of [-0.55, 0.55]) {
        for (const wz of [-0.45, 0.45]) {
          const wheel = register(
            new THREE.Mesh(
              new THREE.CylinderGeometry(0.24, 0.24, 0.2, 16),
              new THREE.MeshStandardMaterial({ color: '#24282d', roughness: 0.62, metalness: 0.24 }),
            ),
          )
          wheel.rotation.z = Math.PI / 2
          wheel.position.set(wx, 0.24, wz)
          group.add(wheel)
        }
      }

      group.position.set(x, 0, z)
      markShadowed(group)
      scene.add(group)
      addObstacle(x, z, 1, 0.95)
    }

    createForklift(7.9, -5.8)

    const createBarrelCluster = (x: number, z: number, count: number) => {
      const cluster = register(new THREE.Group())
      for (let i = 0; i < count; i += 1) {
        const barrel = register(
          new THREE.Mesh(
            new THREE.CylinderGeometry(0.19, 0.2, 0.52, 16),
            new THREE.MeshStandardMaterial({
              color: i % 2 === 0 ? '#3a82b9' : '#de9e35',
              roughness: 0.52,
              metalness: 0.48,
            }),
          ),
        )
        barrel.position.set((i % 3) * 0.44, 0.26, Math.floor(i / 3) * 0.42)
        cluster.add(barrel)
      }
      cluster.position.set(x, 0, z)
      markShadowed(cluster)
      scene.add(cluster)
      addObstacle(x + 0.45, z + 0.2, 0.8, 0.55)
    }

    createBarrelCluster(-10.3, -5.4, 5)
    createBarrelCluster(9.3, 1.3, 4)

    void (async () => {
      try {
        const [shelfSource] = await Promise.all([
          loadGltf(EXTERNAL_MODEL_URLS.shelf),
        ])
        if (effectDisposed) return

        proceduralRacks.forEach((rack) => {
          rack.visible = false
        })

        rackPositions.forEach(([x, z]) => {
          cloneAndPlaceModel(shelfSource, new THREE.Vector3(2.8, 5.7, 1.2), new THREE.Vector3(x, 0, z), 0, false)
        })

      } catch (error) {
        console.warn('External warehouse models failed to load. Keeping procedural fallback.', error)
      }
    })()

    const deskAnchor = new THREE.Vector3(-8.3, 0, -9.2)
    const laptopCamPos = new THREE.Vector3(-8.15, 1.58, -8.15)
    const laptopLook = new THREE.Vector3(-8.22, 1.28, -9.55)
    const laptopInteractPoint = new THREE.Vector3(-8.35, 0, -7.65)

    const deskGroup = register(new THREE.Group())
    const deskTop = register(
      new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.14, 1.3),
        new THREE.MeshStandardMaterial({ color: '#795437', roughness: 0.72, metalness: 0.1 }),
      ),
    )
    deskTop.position.y = 1.07
    deskGroup.add(deskTop)
    for (const lx of [-1.05, 1.05]) {
      for (const lz of [-0.48, 0.48]) {
        const leg = register(
          new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 1, 0.12),
            new THREE.MeshStandardMaterial({ color: '#6a472d', roughness: 0.7, metalness: 0.1 }),
          ),
        )
        leg.position.set(lx, 0.5, lz)
        deskGroup.add(leg)
      }
    }

    const laptopBase = register(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.04, 0.48),
        new THREE.MeshStandardMaterial({ color: '#3d4650', roughness: 0.36, metalness: 0.58 }),
      ),
    )
    laptopBase.position.set(0, 1.16, -0.06)
    deskGroup.add(laptopBase)

    const laptopScreenBack = register(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.36, 0.03),
        new THREE.MeshStandardMaterial({ color: '#202830', roughness: 0.34, metalness: 0.62 }),
      ),
    )
    laptopScreenBack.position.set(0, 1.34, -0.25)
    laptopScreenBack.rotation.x = -0.1
    deskGroup.add(laptopScreenBack)

    const laptopScreen = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.54, 0.3),
        new THREE.MeshStandardMaterial({ color: '#74f0d7', emissive: '#29c3aa', emissiveIntensity: 0.85 }),
      ),
    )
    laptopScreen.position.set(0, 1.34, -0.232)
    laptopScreen.rotation.x = -0.1
    deskGroup.add(laptopScreen)

    const laptopHeaderTex = createLabelTexture('DISPATCH TERMINAL', '#77ffe0', '#123635')
    const laptopHeader = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.75, 0.17),
        new THREE.MeshBasicMaterial({ map: laptopHeaderTex, transparent: true, opacity: 0.95 }),
      ),
    )
    laptopHeader.position.set(0, 2, -0.6)
    deskGroup.add(laptopHeader)

    const laptopDeliveryTex = createLabelTexture('DELIVERY OPTIONS', '#95dbff', '#1b3a56')
    const laptopDeliveryScreen = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.48, 0.12),
        new THREE.MeshBasicMaterial({ map: laptopDeliveryTex, transparent: true, opacity: 0.94 }),
      ),
    )
    laptopDeliveryScreen.position.set(0, 1.34, -0.229)
    laptopDeliveryScreen.rotation.x = -0.1
    laptopDeliveryScreen.visible = false
    deskGroup.add(laptopDeliveryScreen)

    deskGroup.position.copy(deskAnchor)
    markShadowed(deskGroup)
    scene.add(deskGroup)
    addObstacle(deskAnchor.x, deskAnchor.z, 1.5, 1.05)

    const laptopIndicatorRing = register(
      new THREE.Mesh(
        new THREE.RingGeometry(0.58, 0.82, 32),
        new THREE.MeshBasicMaterial({ color: '#90dbff', transparent: true, opacity: 0.62 }),
      ),
    )
    laptopIndicatorRing.rotation.x = -Math.PI / 2
    laptopIndicatorRing.position.set(laptopInteractPoint.x, 0.03, laptopInteractPoint.z)
    scene.add(laptopIndicatorRing)

    const packageGroup = register(new THREE.Group())
    const packageBox = register(
      new THREE.Mesh(
        new RoundedBoxGeometry(0.58, 0.38, 0.46, 4, 0.06),
        new THREE.MeshStandardMaterial({ color: '#b88a58', roughness: 0.78, metalness: 0.08 }),
      ),
    )
    const topLid = register(
      new THREE.Mesh(
        new RoundedBoxGeometry(0.6, 0.06, 0.48, 4, 0.04),
        new THREE.MeshStandardMaterial({ color: '#c69964', roughness: 0.76, metalness: 0.06 }),
      ),
    )
    topLid.position.y = 0.18
    const strapX = register(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.04, 0.09),
        new THREE.MeshStandardMaterial({ color: '#d9c074', roughness: 0.64, metalness: 0.14 }),
      ),
    )
    strapX.position.y = 0.05
    const strapZ = strapX.clone()
    strapZ.rotation.y = Math.PI / 2
    const packageItem = createDisplayItem(itemCategory, 0.19)
    packageItem.position.set(0, 0.29, 0)
    const packageLabelTex = createLabelTexture(itemModel, '#a8d7ff', '#1f405f')
    const packageLabel = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.44, 0.12),
        new THREE.MeshBasicMaterial({ map: packageLabelTex, transparent: true, opacity: 0.96 }),
      ),
    )
    packageLabel.position.set(0, 0.08, 0.24)
    packageGroup.add(packageBox, topLid, strapX, strapZ, packageItem, packageLabel)
    packageGroup.position.copy(packageHomePos)
    markShadowed(packageGroup)
    scene.add(packageGroup)

    const packageRing = register(
      new THREE.Mesh(
        new THREE.RingGeometry(0.6, 0.88, 36),
        new THREE.MeshBasicMaterial({ color: '#77ffa1', transparent: true, opacity: 0.74 }),
      ),
    )
    packageRing.rotation.x = -Math.PI / 2
    packageRing.position.set(packageHomePos.x, 0.04, packageHomePos.z)
    scene.add(packageRing)

    const packageBeam = register(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.24, Math.max(1.6, packageHomePos.y + 0.9), 20, 1, true),
        new THREE.MeshBasicMaterial({ color: '#7bffa5', transparent: true, opacity: 0.15, side: THREE.DoubleSide }),
      ),
    )
    packageBeam.position.set(packageHomePos.x, Math.max(0.8, (packageHomePos.y + 0.9) * 0.5), packageHomePos.z)
    scene.add(packageBeam)

    const deliveryYardLabelTex = createLabelTexture(`DELIVERY: ${deliveryTheme.vehicleLabel.toUpperCase()}`, deliveryTheme.accent, '#1f3446')
    const deliveryYardLabel = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 0.8),
        new THREE.MeshBasicMaterial({ map: deliveryYardLabelTex, transparent: true, opacity: 0.92 }),
      ),
    )
    deliveryYardLabel.position.set(0, 3.8, 14.4)
    scene.add(deliveryYardLabel)

    const buildTruck = (x: number, z: number) => {
      const group = register(new THREE.Group())
      const trailer = register(
        new THREE.Mesh(
          new RoundedBoxGeometry(3.1, 1.45, 1.58, 4, 0.14),
          new THREE.MeshStandardMaterial({ color: deliveryTheme.truckBody, roughness: 0.44, metalness: 0.3 }),
        ),
      )
      trailer.position.set(0.5, 1.05, 0)
      group.add(trailer)

      const cabin = register(
        new THREE.Mesh(
          new RoundedBoxGeometry(1.15, 1.18, 1.36, 4, 0.12),
          new THREE.MeshStandardMaterial({ color: deliveryTheme.truckCabin, roughness: 0.36, metalness: 0.34 }),
        ),
      )
      cabin.position.set(-1.65, 0.92, 0)
      group.add(cabin)

      const bumper = register(
        new THREE.Mesh(
          new RoundedBoxGeometry(0.2, 0.35, 1.35, 4, 0.05),
          new THREE.MeshStandardMaterial({ color: '#cdd7e0', roughness: 0.3, metalness: 0.72 }),
        ),
      )
      bumper.position.set(-2.28, 0.45, 0)
      group.add(bumper)

      const windshield = register(
        new THREE.Mesh(
          new THREE.PlaneGeometry(0.88, 0.56),
          new THREE.MeshPhysicalMaterial({
            color: '#d7e7f5',
            roughness: 0.1,
            metalness: 0.12,
            transmission: 0.36,
            transparent: true,
            opacity: 0.56,
          }),
        ),
      )
      windshield.position.set(-2.18, 1.06, 0)
      windshield.rotation.y = Math.PI / 2
      group.add(windshield)

      for (const wx of [-1.85, -0.9, 0.15, 1.4]) {
        for (const wz of [-0.66, 0.66]) {
          const wheel = register(
            new THREE.Mesh(
              new THREE.CylinderGeometry(0.27, 0.27, 0.2, 18),
              new THREE.MeshStandardMaterial({ color: '#20252c', roughness: 0.68, metalness: 0.22 }),
            ),
          )
          wheel.rotation.z = Math.PI / 2
          wheel.position.set(wx, 0.28, wz)
          group.add(wheel)
        }
      }

      group.position.set(x, 0, z)
      markShadowed(group)
      scene.add(group)
      addObstacle(x, z, 2.35, 0.95)
      return { group, dropPoint: new THREE.Vector3(x + 3.15, 0.15, z), parkedPoint: new THREE.Vector3(x, 0, z) }
    }

    const buildBus = (x: number, z: number) => {
      const group = register(new THREE.Group())
      const body = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(3.5, 1.35, 1.45),
          new THREE.MeshStandardMaterial({ color: '#4592d6', roughness: 0.4, metalness: 0.3 }),
        ),
      )
      body.position.y = 0.98
      group.add(body)

      const roof = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(3.3, 0.3, 1.35),
          new THREE.MeshStandardMaterial({ color: '#b8d3ea', roughness: 0.26, metalness: 0.38 }),
        ),
      )
      roof.position.y = 1.72
      group.add(roof)

      for (let i = -1; i <= 1; i += 1) {
        const windowPanel = register(
          new THREE.Mesh(
            new THREE.PlaneGeometry(0.5, 0.4),
            new THREE.MeshPhysicalMaterial({
              color: '#d6ecff',
              roughness: 0.08,
              metalness: 0.22,
              transmission: 0.4,
              transparent: true,
              opacity: 0.5,
            }),
          ),
        )
        windowPanel.rotation.y = Math.PI / 2
        windowPanel.position.set(-1.2 + i * 0.78, 1.26, 0.74)
        group.add(windowPanel)
        const mirrored = windowPanel.clone()
        mirrored.position.z = -0.74
        group.add(mirrored)
      }

      for (const wx of [-1.25, 0, 1.25]) {
        for (const wz of [-0.62, 0.62]) {
          const wheel = register(
            new THREE.Mesh(
              new THREE.CylinderGeometry(0.26, 0.26, 0.2, 18),
              new THREE.MeshStandardMaterial({ color: '#252a31', roughness: 0.68, metalness: 0.2 }),
            ),
          )
          wheel.rotation.z = Math.PI / 2
          wheel.position.set(wx, 0.26, wz)
          group.add(wheel)
        }
      }

      group.position.set(x, 0, z)
      markShadowed(group)
      scene.add(group)
      addObstacle(x, z, 1.95, 0.95)
      return { group, dropPoint: new THREE.Vector3(x + 2, 0.15, z), parkedPoint: new THREE.Vector3(x, 0, z) }
    }

    const truck = buildTruck(-7.2, 19.2)
    const bus = buildBus(2.8, 20.1)
    const activeVehicle: { group: THREE.Group; dropPoint: THREE.Vector3; parkedPoint: THREE.Vector3 } = truck

    const truckLabelTex = createLabelTexture('TRUCK BAY', '#8ae3b4', '#1d364a')
    const truckLabel = register(
      new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 0.34),
        new THREE.MeshBasicMaterial({ map: truckLabelTex, transparent: true, opacity: 0.95 }),
      ),
    )
    truckLabel.position.set(-7.2, 2.8, 16.9)
    scene.add(truckLabel)

    bus.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.emissive = new THREE.Color('#7eb3df')
        obj.material.emissiveIntensity = 0.08
      }
    })

    activeVehicle.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.emissive = new THREE.Color(deliveryTheme.accent)
        obj.material.emissiveIntensity = 0.15
      }
    })

    const dropRing = register(
      new THREE.Mesh(
        new THREE.RingGeometry(0.7, 1.02, 40),
        new THREE.MeshBasicMaterial({ color: deliveryTheme.accent, transparent: true, opacity: 0.8 }),
      ),
    )
    dropRing.rotation.x = -Math.PI / 2
    dropRing.position.set(activeVehicle.dropPoint.x, 0.04, activeVehicle.dropPoint.z)
    scene.add(dropRing)

    const dropBeam = register(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.33, 3, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: deliveryTheme.accent, transparent: true, opacity: 0.17, side: THREE.DoubleSide }),
      ),
    )
    dropBeam.position.set(activeVehicle.dropPoint.x, 1.5, activeVehicle.dropPoint.z)
    scene.add(dropBeam)

    for (let i = -3; i <= 3; i += 3) {
      const lampPole = register(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.1, 5.2, 14),
          new THREE.MeshStandardMaterial({ color: '#566575', roughness: 0.44, metalness: 0.6 }),
        ),
      )
      lampPole.position.set(i * 3.5, 2.6, 13.6)
      scene.add(lampPole)

      const lampHead = register(
        new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.2, 0.56),
          new THREE.MeshStandardMaterial({ color: '#e6eef7', emissive: '#bad9ff', emissiveIntensity: 0.78 }),
        ),
      )
      lampHead.position.set(i * 3.5, 5.2, 13.6)
      scene.add(lampHead)

      const lampGlow = new THREE.PointLight('#d2e8ff', 0.7, 15)
      lampGlow.position.set(i * 3.5, 5.1, 13.6)
      scene.add(lampGlow)
    }

    const playerPosition = new THREE.Vector3(-8.35, 0, -7.2)
    const playerRadius = 0.38
    const eyeHeight = 1.66
    const forwardDir = new THREE.Vector3(0, 0, 1)
    const rightDir = new THREE.Vector3(1, 0, 0)
    const worldUp = new THREE.Vector3(0, 1, 0)
    const movement = new THREE.Vector3()
    const candidatePos = new THREE.Vector3()
    const desiredVelocity = new THREE.Vector3()
    const inputVelocity = new THREE.Vector3()
    const playerVelocity = new THREE.Vector3()
    const zeroVelocity = new THREE.Vector3()
    const carryPos = new THREE.Vector3()
    const truckCargoWorld = new THREE.Vector3()
    const packageDropSpot = new THREE.Vector3(activeVehicle.dropPoint.x, 0.56, activeVehicle.dropPoint.z)
    const truckDeparture = { started: false, timer: 0, progress: 0 }
    const truckRoute = [
      truck.group.position.clone(),
      new THREE.Vector3(-21.5, truck.group.position.y, 19.2),
      new THREE.Vector3(-36.8, truck.group.position.y, 19.2),
      new THREE.Vector3(-37, truck.group.position.y, 32),
      new THREE.Vector3(-37, truck.group.position.y, 57),
    ]

    let yaw = 0.8
    let pitch = -0.05

    const transitionRef = {
      active: false,
      to: 'fps' as 'fps' | 'laptop',
      progress: 0,
      duration: 1.2,
      startPos: new THREE.Vector3(),
      endPos: new THREE.Vector3(),
      startLook: new THREE.Vector3(),
      endLook: new THREE.Vector3(),
    }

    const startTime = performance.now()
    const getElapsed = () => Number(((performance.now() - startTime) / 1000).toFixed(1))

    let lastHint = ''
    let lastDistance = -1

    const updateHint = (next: string) => {
      if (lastHint !== next) {
        lastHint = next
        setHint(next)
      }
    }

    const requestPointerLock = () => {
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock()
      }
    }

    const beginTransition = (to: 'fps' | 'laptop') => {
      if (transitionRef.active) return

      if (to === 'laptop' && document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock()
      }

      transitionRef.active = true
      transitionRef.to = to
      transitionRef.progress = 0
      transitionRef.duration = to === 'fps' ? 1.26 : 1.1

      camera.getWorldDirection(forwardDir)
      transitionRef.startPos.copy(camera.position)
      transitionRef.startLook.copy(camera.position).addScaledVector(forwardDir, 8)

      if (to === 'fps') {
        setMode('transitionToWarehouse')
        modeRef.current = 'transitionToWarehouse'
        const fpStart = new THREE.Vector3(playerPosition.x, eyeHeight, playerPosition.z)
        transitionRef.endPos.copy(fpStart)
        transitionRef.endLook
          .copy(fpStart)
          .add(new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(8))
      } else {
        setMode('transitionToLaptop')
        modeRef.current = 'transitionToLaptop'
        transitionRef.endPos.copy(laptopCamPos)
        transitionRef.endLook.copy(laptopLook)
      }
    }

    const autoWarehouseTimer = window.setTimeout(() => {
      if (!effectDisposed && modeRef.current === 'laptop' && !pickedRef.current && !readyRef.current) {
        beginTransition('fps')
      }
    }, 480)

    const resolveBoundariesAndCollisions = (nextPos: THREE.Vector3) => {
      nextPos.z = clamp(nextPos.z, -11.5, 26)
      if (nextPos.z <= 11.3) {
        nextPos.x = clamp(nextPos.x, -11.45, 11.45)
      } else {
        nextPos.x = clamp(nextPos.x, -13.8, 13.8)
      }

      if (nextPos.z > 10.6 && nextPos.z < 12.8) {
        nextPos.x = clamp(nextPos.x, -2.7, 2.7)
      }

      for (const obstacle of obstacleBoxes) {
        const dx = nextPos.x - obstacle.cx
        const dz = nextPos.z - obstacle.cz
        const overlapX = obstacle.hx + playerRadius - Math.abs(dx)
        const overlapZ = obstacle.hz + playerRadius - Math.abs(dz)
        if (overlapX > 0 && overlapZ > 0) {
          if (overlapX < overlapZ) {
            nextPos.x += dx > 0 ? overlapX : -overlapX
          } else {
            nextPos.z += dz > 0 ? overlapZ : -overlapZ
          }
        }
      }
    }

    const flatDistance = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z)

    const tryInteract = () => {
      const currentMode = modeRef.current
      if (currentMode === 'laptop') {
        beginTransition('fps')
        return
      }
      if (currentMode !== 'fps') return

      const packageDist = flatDistance(playerPosition, packageHomePos)
      const dropDist = flatDistance(playerPosition, activeVehicle.dropPoint)
      const laptopDist = flatDistance(playerPosition, laptopInteractPoint)

      if (!pickedRef.current && packageDist < 1.9) {
        pickedRef.current = true
        setPicked(true)
        onPackagePicked(getElapsed())
        return
      }

      if (pickedRef.current && !readyRef.current && dropDist < 2) {
        readyRef.current = true
        setReady(true)
        onPackageReady(getElapsed())
        return
      }

      if (laptopDist < 2.2) {
        beginTransition('laptop')
      }
    }

    interactRef.current = tryInteract

    const onPointerDown = () => {
      renderer.domElement.focus()
      if (modeRef.current === 'fps') {
        requestPointerLock()
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat && event.code !== 'KeyW' && event.code !== 'KeyA' && event.code !== 'KeyS' && event.code !== 'KeyD') {
        return
      }

      if (event.code === 'KeyW') moveRef.current.forward = true
      if (event.code === 'KeyS') moveRef.current.backward = true
      if (event.code === 'KeyA') moveRef.current.left = true
      if (event.code === 'KeyD') moveRef.current.right = true
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') moveRef.current.sprint = true

      if (event.code === 'KeyE') {
        event.preventDefault()
        tryInteract()
      }

      if (event.code === 'Enter' && modeRef.current === 'laptop') {
        event.preventDefault()
        beginTransition('fps')
      }

      if (event.code === 'KeyL' && modeRef.current === 'fps') {
        requestPointerLock()
      }
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'KeyW') moveRef.current.forward = false
      if (event.code === 'KeyS') moveRef.current.backward = false
      if (event.code === 'KeyA') moveRef.current.left = false
      if (event.code === 'KeyD') moveRef.current.right = false
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') moveRef.current.sprint = false
    }

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === renderer.domElement
      pointerLockedRef.current = locked
      setPointerLocked(locked)
    }

    const onMouseMove = (event: MouseEvent) => {
      if (document.pointerLockElement !== renderer.domElement) return
      if (modeRef.current !== 'fps') return
      yaw -= event.movementX * 0.0024
      pitch = clamp(pitch - event.movementY * 0.0019, -1.15, 1.1)
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width: rw, height: rh } = entry.contentRect
        if (rw > 0 && rh > 0) {
          camera.aspect = rw / rh
          camera.updateProjectionMatrix()
          renderer.setSize(rw, rh)
        }
      }
    })
    resizeObserver.observe(host)

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    document.addEventListener('pointerlockchange', onPointerLockChange)
    document.addEventListener('mousemove', onMouseMove)

    renderer.domElement.focus()

    const clock = new THREE.Clock()
    let frame = 0

    const animate = () => {
      frame = requestAnimationFrame(animate)
      const delta = clock.getDelta()
      const tick = performance.now() * 0.001

      if (!transitionRef.active && modeRef.current === 'fps') {
        movement.set(0, 0, 0)
        if (moveRef.current.forward) movement.z += 1
        if (moveRef.current.backward) movement.z -= 1
        if (moveRef.current.left) movement.x += 1
        if (moveRef.current.right) movement.x -= 1
        if (movement.lengthSq() > 0) movement.normalize()

        forwardDir.set(Math.sin(yaw), 0, Math.cos(yaw))
        rightDir.crossVectors(worldUp, forwardDir).normalize()

        inputVelocity
          .set(0, 0, 0)
          .addScaledVector(forwardDir, movement.z)
          .addScaledVector(rightDir, movement.x * 0.9)

        if (inputVelocity.lengthSq() > 0) {
          inputVelocity.normalize()
        }

        const targetSpeed = moveRef.current.sprint ? 6.2 : 4.45
        desiredVelocity.copy(inputVelocity).multiplyScalar(targetSpeed)

        const accel = 1 - Math.exp(-10 * delta)
        const drag = 1 - Math.exp(-7 * delta)

        if (inputVelocity.lengthSq() > 0) {
          playerVelocity.lerp(desiredVelocity, accel)
        } else {
          playerVelocity.lerp(zeroVelocity, drag)
        }

        candidatePos.copy(playerPosition).addScaledVector(playerVelocity, delta)
        resolveBoundariesAndCollisions(candidatePos)
        playerPosition.copy(candidatePos)
      } else {
        playerVelocity.lerp(zeroVelocity, 1 - Math.exp(-9 * delta))
      }

      if (readyRef.current) {
        if (!truckDeparture.started) {
          truckDeparture.started = true
          truckDeparture.timer = 0
          truckDeparture.progress = 0
        }

        truckDeparture.timer += delta

        if (truckDeparture.timer > 1.35 && truckDeparture.progress < truckRoute.length - 1) {
          truckDeparture.progress = Math.min(truckRoute.length - 1, truckDeparture.progress + delta * 0.24)
          const routeIndex = Math.floor(truckDeparture.progress)
          const routeT = truckDeparture.progress - routeIndex
          const from = truckRoute[routeIndex]
          const to = truckRoute[Math.min(routeIndex + 1, truckRoute.length - 1)]
          const easedRouteT = THREE.MathUtils.smoothstep(routeT, 0, 1)
          truck.group.position.lerpVectors(from, to, easedRouteT)
          const driveDir = new THREE.Vector3().subVectors(to, from)
          if (driveDir.lengthSq() > 0.0001) {
            truck.group.rotation.y = THREE.MathUtils.lerp(truck.group.rotation.y, Math.atan2(driveDir.x, driveDir.z) + Math.PI / 2, 0.15)
          }
        }
      }

      packageItem.rotation.y += delta * 0.9
      packageItem.position.y = 0.63 + Math.sin(tick * 2.8) * 0.015

      if (pickedRef.current && !readyRef.current) {
        forwardDir.set(Math.sin(yaw), 0, Math.cos(yaw))
        rightDir.crossVectors(worldUp, forwardDir).normalize()
        carryPos
          .copy(playerPosition)
          .addScaledVector(forwardDir, 0.78)
          .addScaledVector(rightDir, 0.32)
        carryPos.y = 1.03 + Math.sin(tick * 8) * 0.024
        packageGroup.position.lerp(carryPos, 0.18)
        packageGroup.rotation.y = THREE.MathUtils.lerp(packageGroup.rotation.y, yaw + 0.25, 0.14)
      } else if (readyRef.current) {
        if (truckDeparture.timer < 1.1) {
          packageGroup.position.lerp(packageDropSpot, 0.09)
          packageGroup.rotation.y = THREE.MathUtils.lerp(packageGroup.rotation.y, -Math.PI / 2, 0.07)
        } else {
          truckCargoWorld.set(0.88, 1.22, 0)
          truck.group.localToWorld(truckCargoWorld)
          packageGroup.position.lerp(truckCargoWorld, 0.12)
          packageGroup.rotation.y = THREE.MathUtils.lerp(packageGroup.rotation.y, truck.group.rotation.y, 0.12)
        }
      } else {
        packageGroup.position.set(packageHomePos.x, packageHomePos.y + Math.sin(tick * 2.3) * 0.025, packageHomePos.z)
        packageGroup.rotation.y += delta * 0.4
      }

      packageRing.visible = !pickedRef.current
      packageBeam.visible = !pickedRef.current
      dropRing.visible = pickedRef.current && !readyRef.current
      dropBeam.visible = pickedRef.current && !readyRef.current

      packageRing.scale.setScalar(1 + Math.sin(tick * 3.2) * 0.06)
      dropRing.scale.setScalar(1 + Math.sin(tick * 2.8 + 0.3) * 0.05)
      laptopIndicatorRing.scale.setScalar(1 + Math.sin(tick * 2.1 + 1.2) * 0.04)
      laptopDeliveryScreen.visible = readyRef.current && modeRef.current === 'laptop' && !transitionRef.active

      let targetDistance = 0

      if (transitionRef.active) {
        transitionRef.progress = Math.min(1, transitionRef.progress + delta / transitionRef.duration)
        const eased = easeCinematic(transitionRef.progress)
        camera.position.lerpVectors(transitionRef.startPos, transitionRef.endPos, eased)
        const look = new THREE.Vector3().lerpVectors(transitionRef.startLook, transitionRef.endLook, eased)
        camera.lookAt(look)

        if (transitionRef.progress >= 1) {
          transitionRef.active = false
          if (transitionRef.to === 'fps') {
            setMode('fps')
            modeRef.current = 'fps'
            updateHint(`${POINTER_LOCK_HINT} WASD to move, Shift to sprint, E to interact.`)
          } else {
            setMode('laptop')
            modeRef.current = 'laptop'
            updateHint(
              readyRef.current
                ? 'Back at laptop terminal. Delivery options are open for dispatch.'
                : 'Back at laptop terminal. Press Enter Warehouse to run another warehouse route.',
            )
            onReturnToLaptop?.()
          }
        }
      } else if (modeRef.current === 'fps') {
        const bobOffset = movement.lengthSq() > 0 ? Math.sin(tick * (moveRef.current.sprint ? 15 : 11)) * 0.035 : 0
        const eye = new THREE.Vector3(playerPosition.x, eyeHeight + bobOffset, playerPosition.z)
        camera.position.lerp(eye, 0.34)

        const lookDir = new THREE.Vector3(
          Math.sin(yaw) * Math.cos(pitch),
          Math.sin(pitch),
          Math.cos(yaw) * Math.cos(pitch),
        )
        const lookPoint = new THREE.Vector3().copy(camera.position).addScaledVector(lookDir, 7)
        camera.lookAt(lookPoint)

        if (!pickedRef.current) {
          targetDistance = flatDistance(playerPosition, packageHomePos)
          if (targetDistance < 2) {
            updateHint('Press E to grab the highlighted package. Green marker confirms pickup target.')
          } else {
            updateHint(
              pointerLockedRef.current
                ? 'Search the shelves for the highlighted package, then press E.'
                : `${POINTER_LOCK_HINT} Then search shelves for the highlighted package.`,
            )
          }
        } else if (!readyRef.current) {
          targetDistance = flatDistance(playerPosition, activeVehicle.dropPoint)
          if (targetDistance < 2.1) {
            updateHint(`Press E to load onto ${deliveryTheme.vehicleLabel}.`)
          } else {
            updateHint(`Take the package outside through the gate to the ${deliveryTheme.vehicleLabel}.`)
          }
        } else {
          targetDistance = flatDistance(playerPosition, laptopInteractPoint)
          if (targetDistance < 2.1) {
            updateHint('Shipment loaded. Truck is rolling out. Press E at the laptop marker to return.')
          } else {
            updateHint('Truck departing slowly. Walk back to the laptop station to continue operations.')
          }
        }
      } else {
        camera.position.lerp(laptopCamPos, 0.18)
        camera.lookAt(laptopLook)
        targetDistance = 0
        updateHint(
          readyRef.current
            ? 'Back at laptop terminal. Delivery options are available.'
            : 'Starting cinematic zoom-out from laptop to warehouse...',
        )
      }

      if (Math.abs(targetDistance - lastDistance) > 0.15 || lastDistance < 0) {
        lastDistance = targetDistance
        setDistance(Number(targetDistance.toFixed(1)))
      }

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      effectDisposed = true
      window.clearTimeout(autoWarehouseTimer)
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      document.removeEventListener('pointerlockchange', onPointerLockChange)
      document.removeEventListener('mousemove', onMouseMove)

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock()
      }

      moveRef.current = { forward: false, backward: false, left: false, right: false, sprint: false }

      disposeSet.forEach((object) => {
        const mesh = object as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose())
          else mesh.material.dispose()
        }
      })

      generatedTextures.forEach((tex) => tex.dispose())
      renderer.dispose()
      if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement)
    }
  }, [deliveryTheme.accent, deliveryTheme.truckBody, deliveryTheme.truckCabin, deliveryTheme.vehicleLabel, itemCategory, itemModel, onPackagePicked, onPackageReady, onReturnToLaptop])

  const setMove = (dir: keyof typeof moveRef.current, value: boolean) => {
    moveRef.current[dir] = value
  }

  const interactNow = () => {
    interactRef.current()
  }

  const actionLabel =
    mode === 'laptop'
      ? 'Enter Warehouse'
      : mode === 'fps'
        ? ready
          ? 'Return To Laptop (E)'
          : 'Interact (E)'
        : 'Transitioning...'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', minWidth: 0, minHeight: 0 }}>
      <div ref={canvasRef} style={{ flex: 1, minHeight: 0, background: '#6d91b2' }} />

      <div style={statusBarStyle}>
        <p style={{ flex: 1, margin: 0 }}>{hint}</p>
        <div style={{ display: 'flex', gap: 6 }}>
          <span style={badgeStyle(picked)}>{`Pickup${picked ? ' \u2713' : ''}`}</span>
          <span style={badgeStyle(ready)}>{`Loaded${ready ? ' \u2713' : ''}`}</span>
          <span style={badgeStyle(false)}>{distance > 0 ? `${distance}m` : 'Desk'}</span>
        </div>
      </div>

      <div style={controlBarStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            style={interactBtnStyle}
            onClick={interactNow}
            disabled={mode === 'transitionToLaptop' || mode === 'transitionToWarehouse'}
          >
            {actionLabel}
          </button>
          {mode === 'fps' && (
            <button type="button" style={lockBtnStyle} onClick={interactNow}>
              Interact / Pickup
            </button>
          )}
          {mode === 'fps' && (
            <button
              type="button"
              style={lockBtnStyle}
              onClick={() => {
                const host = canvasRef.current
                if (host?.firstChild instanceof HTMLCanvasElement) {
                  host.firstChild.requestPointerLock()
                }
              }}
            >
              {pointerLocked ? 'Mouse Locked' : 'Lock Mouse'}
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
            <button
              type="button"
              style={dpadStyle}
              onMouseDown={() => setMove('forward', true)}
              onMouseUp={() => setMove('forward', false)}
              onMouseLeave={() => setMove('forward', false)}
              onTouchStart={() => setMove('forward', true)}
              onTouchEnd={() => setMove('forward', false)}
            >
              W
            </button>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                style={dpadStyle}
                onMouseDown={() => setMove('left', true)}
                onMouseUp={() => setMove('left', false)}
                onMouseLeave={() => setMove('left', false)}
                onTouchStart={() => setMove('left', true)}
                onTouchEnd={() => setMove('left', false)}
              >
                A
              </button>
              <button
                type="button"
                style={dpadStyle}
                onMouseDown={() => setMove('backward', true)}
                onMouseUp={() => setMove('backward', false)}
                onMouseLeave={() => setMove('backward', false)}
                onTouchStart={() => setMove('backward', true)}
                onTouchEnd={() => setMove('backward', false)}
              >
                S
              </button>
              <button
                type="button"
                style={dpadStyle}
                onMouseDown={() => setMove('right', true)}
                onMouseUp={() => setMove('right', false)}
                onMouseLeave={() => setMove('right', false)}
                onTouchStart={() => setMove('right', true)}
                onTouchEnd={() => setMove('right', false)}
              >
                D
              </button>
            </div>
          </div>

          <div style={{ color: '#b9d8f1', fontFamily: 'var(--mono-font)', fontSize: 11, lineHeight: 1.4 }}>
            <div>WASD move, mouse look, Shift sprint, E interact.</div>
            <div>{`Delivery vehicle: ${deliveryTheme.vehicleLabel}`}</div>
            <div>{pointerLocked ? 'Mouse active' : POINTER_LOCK_HINT}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

const badgeStyle = (done: boolean): CSSProperties => ({
  padding: '2px 8px',
  borderRadius: 999,
  border: '1px solid #2a4a6a',
  color: done ? '#91ffbc' : '#87a8c7',
  fontWeight: 700,
  fontSize: 11,
})

const statusBarStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '7px 10px',
  background: 'rgba(4, 14, 26, 0.94)',
  borderTop: '1px solid #2a4466',
  color: '#9ec5e4',
  fontFamily: 'var(--mono-font)',
  fontSize: 12,
}

const controlBarStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  padding: '8px 10px',
  background: 'linear-gradient(180deg, #1b3147, #13273c)',
  borderTop: '1px solid #2a4466',
}

const dpadStyle: CSSProperties = {
  width: 46,
  height: 30,
  border: '1px solid #3a5a7a',
  borderRadius: 4,
  background: '#1f3654',
  color: '#b8d7f3',
  fontFamily: 'var(--mono-font)',
  fontSize: 11,
  fontWeight: 700,
  cursor: 'pointer',
}

const interactBtnStyle: CSSProperties = {
  height: 42,
  padding: '0 18px',
  border: '2px solid #2f8b56',
  borderRadius: 8,
  background: 'linear-gradient(180deg, #66ce8f, #3f9e67)',
  color: '#103120',
  fontFamily: 'var(--mono-font)',
  fontSize: 12,
  fontWeight: 800,
  cursor: 'pointer',
  boxShadow: '0 3px 0 #276448',
}

const lockBtnStyle: CSSProperties = {
  height: 38,
  padding: '0 12px',
  border: '1px solid #4d6f90',
  borderRadius: 7,
  background: '#1e3a57',
  color: '#c6e1f7',
  fontFamily: 'var(--mono-font)',
  fontSize: 11,
  fontWeight: 700,
  cursor: 'pointer',
}
