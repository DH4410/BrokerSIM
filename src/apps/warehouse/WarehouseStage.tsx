import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import type { ItemCategory } from '../../types/game'
import { clamp } from '../../utils/math'

interface WarehouseStageProps {
  itemCategory: ItemCategory
  itemModel: string
  onPackagePicked: (seconds: number) => void
  onPackageReady: (seconds: number) => void
}

export function WarehouseStage({ itemCategory, itemModel, onPackagePicked, onPackageReady }: WarehouseStageProps) {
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
    if (!host) return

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
          new THREE.MeshPhysicalMaterial({ color: '#fcfdff', roughness: 0.02, transmission: 0.36, thickness: 0.58, metalness: 0.02 }),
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

    /* ── Lights ── */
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

    /* ── Floor ── */
    const floorCanvas = document.createElement('canvas')
    floorCanvas.width = 256
    floorCanvas.height = 256
    const floorCtx = floorCanvas.getContext('2d')
    if (floorCtx) {
      floorCtx.fillStyle = '#1a3555'
      floorCtx.fillRect(0, 0, 256, 256)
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

    /* ── Player character ── */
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

    /* ── Crate helper ── */
    const createCrate = (x: number, y: number, z: number, color: string, w = 1, h = 1, d = 1) => {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.66, metalness: 0.12 }),
      )
      crate.position.set(x, y, z)
      crate.castShadow = true
      crate.receiveShadow = true
      scene.add(crate)
    }

    /* ── Package ── */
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
      new THREE.MeshStandardMaterial({ color: '#4c96f2', roughness: 0.34, metalness: 0.24, map: packageTexture }),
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

    /* ── Dispatch pad ── */
    const dispatchTarget = new THREE.Vector3(4.5, 0.15, -1.2)
    const dispatchPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.24, 1.24, 0.26, 38),
      new THREE.MeshStandardMaterial({ color: '#33c286', roughness: 0.45, metalness: 0.34, emissive: '#0f4230', emissiveIntensity: 0.46 }),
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

    /* ── Walls ── */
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

    /* ── Shelving racks ── */
    const shelfRailMat = new THREE.MeshStandardMaterial({ color: '#5f7790', roughness: 0.46, metalness: 0.45 })
    const shelfDeckMat = new THREE.MeshStandardMaterial({ color: '#3a5572', roughness: 0.62, metalness: 0.28 })
    const makeRack = (x: number, z: number) => {
      const postGeo = new THREE.BoxGeometry(0.12, 3.1, 0.12)
      const shelfGeo = new THREE.BoxGeometry(2.2, 0.1, 0.82)
      const offsets: [number, number, number][] = [[-1.05, 1.55, -0.3], [1.05, 1.55, -0.3], [-1.05, 1.55, 0.3], [1.05, 1.55, 0.3]]
      offsets.forEach(([px, py, pz]) => {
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

    /* ── Conveyor belt ── */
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

    /* ── Ceiling pipes & strip lights ── */
    const pipeMat = new THREE.MeshStandardMaterial({ color: '#32485f', roughness: 0.46, metalness: 0.5 })
    for (let i = -5; i <= 5; i += 2.5) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 16, 20), pipeMat)
      pipe.rotation.z = Math.PI / 2
      pipe.position.set(0, 3.66, i * 0.25)
      pipe.receiveShadow = true
      scene.add(pipe)
    }
    const stripLightMaterial = new THREE.MeshStandardMaterial({
      color: '#d6f5ff', emissive: '#7ec6ff', emissiveIntensity: 0.88, roughness: 0.25, metalness: 0.22,
    })
    for (let i = -3; i <= 3; i += 3) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.22), stripLightMaterial)
      strip.position.set(i, 3.72, 0)
      strip.castShadow = true
      scene.add(strip)
    }

    /* ── Showcases ── */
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
        new THREE.MeshPhysicalMaterial({ color: '#cfe9ff', roughness: 0.02, transmission: 0.45, thickness: 0.42, transparent: true, opacity: 0.28, metalness: 0.06 }),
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

    /* ── Animation ── */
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
      if (lastHint !== text) { lastHint = text; setHint(text) }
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

    /* ── Keyboard (scoped to renderer element for windowed mode) ── */
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'KeyW' || event.code === 'ArrowUp') moveRef.current.up = true
      if (event.code === 'KeyS' || event.code === 'ArrowDown') moveRef.current.down = true
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') moveRef.current.left = true
      if (event.code === 'KeyD' || event.code === 'ArrowRight') moveRef.current.right = true
      if (event.code === 'KeyE' || event.code === 'Space') { event.preventDefault(); tryInteract() }
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'KeyW' || event.code === 'ArrowUp') moveRef.current.up = false
      if (event.code === 'KeyS' || event.code === 'ArrowDown') moveRef.current.down = false
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') moveRef.current.left = false
      if (event.code === 'KeyD' || event.code === 'ArrowRight') moveRef.current.right = false
    }
    const onPointerDown = () => { renderer.domElement.focus() }

    /* ── ResizeObserver (replaces window.resize for windowed mode) ── */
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

    renderer.domElement.addEventListener('keydown', onKeyDown)
    renderer.domElement.addEventListener('keyup', onKeyUp)
    renderer.domElement.addEventListener('pointerdown', onPointerDown)

    const animate = () => {
      frame = requestAnimationFrame(animate)
      const delta = clock.getDelta()

      /* Player movement */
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

      /* Animations */
      const tick = performance.now() * 0.001
      packageItem.rotation.y += delta * 0.95
      packageItem.position.y = 0.66 + Math.sin(tick * 2.5) * 0.012
      packageMarker.scale.setScalar(1 + Math.sin(tick * 2.2) * 0.05)
      dispatchHalo.scale.setScalar(1 + Math.sin(tick * 2.2 + 0.8) * 0.05)
      rotatingShowItems.forEach((showItem, index) => {
        showItem.rotation.y += delta * (0.35 + index * 0.05)
      })
      rollers.forEach((roller) => { roller.rotation.x += delta * 3.2 })

      /* Package carry / dispatch */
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

      /* Camera follow */
      const cameraTarget = new THREE.Vector3(playerRoot.position.x, 7.6, playerRoot.position.z + 9.3)
      camera.position.lerp(cameraTarget, 0.08)
      camera.lookAt(playerRoot.position.x, 1.2, playerRoot.position.z - 0.2)

      /* Distance & hint updates */
      const nearestTarget = !pickedRef.current ? packageTarget : dispatchTarget
      const nextDistance = Number(playerRoot.position.distanceTo(nearestTarget).toFixed(1))
      if (Math.abs(nextDistance - lastDistance) >= 0.2 || lastDistance < 0) {
        lastDistance = nextDistance
        setDistance(nextDistance)
      }

      if (!pickedRef.current) {
        if (playerRoot.position.distanceTo(packageTarget) < 2.2) updateHint('Press E near the blue ring to pick up secured inventory.')
        else updateHint('Move to inbound package and press E.')
      } else if (!readyRef.current) {
        if (playerRoot.position.distanceTo(dispatchTarget) < 2.2) updateHint('Press E on dispatch ring to stage outbound shipment.')
        else updateHint('Carry inventory crate to the green dispatch ring.')
      } else {
        updateHint('Shipment staged. Use dispatch console to finalize delivery.')
      }

      renderer.render(scene, camera)
    }
    animate()

    /* ── Cleanup ── */
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('keydown', onKeyDown)
      renderer.domElement.removeEventListener('keyup', onKeyUp)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      moveRef.current = { up: false, down: false, left: false, right: false }
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose())
          else mesh.material.dispose()
        }
      })
      generatedTextures.forEach((t) => t.dispose())
      renderer.dispose()
      if (host.contains(renderer.domElement)) host.removeChild(renderer.domElement)
    }
  }, [itemCategory, itemModel, onPackagePicked, onPackageReady])

  const setMove = (dir: keyof typeof moveRef.current, value: boolean) => {
    moveRef.current[dir] = value
  }
  const interactNow = () => { interactRef.current() }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div ref={canvasRef} style={{ flex: 1, minHeight: 0, background: '#122645' }} />

      {/* Status bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: 'rgba(1,8,18,0.94)', borderTop: '1px solid #2a4466', color: '#8ab4dd', fontFamily: 'var(--mono-font)', fontSize: 12 }}>
        <p style={{ flex: 1, margin: 0 }}>{hint}</p>
        <div style={{ display: 'flex', gap: 6 }}>
          <span style={badgeStyle(picked)}>{`Pickup${picked ? ' \u2713' : ''}`}</span>
          <span style={badgeStyle(ready)}>{`Dispatch${ready ? ' \u2713' : ''}`}</span>
          <span style={badgeStyle(false)}>{distance}m</span>
        </div>
      </div>

      {/* On-screen controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: '8px 10px', background: 'linear-gradient(180deg, #1a2d45, #13233a)', borderTop: '1px solid #2a4466' }}>
        <div style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
          <button type="button" style={dpadStyle} onMouseDown={() => setMove('up', true)} onMouseUp={() => setMove('up', false)} onMouseLeave={() => setMove('up', false)} onTouchStart={() => setMove('up', true)} onTouchEnd={() => setMove('up', false)}>Up</button>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" style={dpadStyle} onMouseDown={() => setMove('left', true)} onMouseUp={() => setMove('left', false)} onMouseLeave={() => setMove('left', false)} onTouchStart={() => setMove('left', true)} onTouchEnd={() => setMove('left', false)}>Left</button>
            <button type="button" style={dpadStyle} onMouseDown={() => setMove('down', true)} onMouseUp={() => setMove('down', false)} onMouseLeave={() => setMove('down', false)} onTouchStart={() => setMove('down', true)} onTouchEnd={() => setMove('down', false)}>Down</button>
            <button type="button" style={dpadStyle} onMouseDown={() => setMove('right', true)} onMouseUp={() => setMove('right', false)} onMouseLeave={() => setMove('right', false)} onTouchStart={() => setMove('right', true)} onTouchEnd={() => setMove('right', false)}>Right</button>
          </div>
        </div>
        <button type="button" style={interactBtnStyle} onClick={interactNow}>Interact (E)</button>
      </div>
    </div>
  )
}

const badgeStyle = (done: boolean): React.CSSProperties => ({
  padding: '2px 8px',
  borderRadius: 999,
  border: '1px solid #2a4a6a',
  color: done ? '#81f9b4' : '#6a8aaa',
  fontWeight: 700,
  fontSize: 11,
})

const dpadStyle: React.CSSProperties = {
  width: 56, height: 32, border: '1px solid #3a5a7a', borderRadius: 4,
  background: '#1e3352', color: '#8ab4dd', fontFamily: 'var(--mono-font)',
  fontSize: 11, fontWeight: 700, cursor: 'pointer', boxShadow: 'none',
}

const interactBtnStyle: React.CSSProperties = {
  height: 56, padding: '0 24px', border: '2px solid #c07a10', borderRadius: 8,
  background: 'linear-gradient(180deg, #ff9f1a, #d66a00)', color: '#1a1a1a',
  fontFamily: 'var(--mono-font)', fontSize: 13, fontWeight: 800, cursor: 'pointer',
  boxShadow: '0 4px 0 #8a4a00',
}
