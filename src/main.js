import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// ============================================================
// Scene Setup
// ============================================================
const canvas = document.querySelector('#webgl')
const scene = new THREE.Scene()

const sizes = { width: window.innerWidth, height: window.innerHeight }

const camera = new THREE.PerspectiveCamera(45, sizes.width / sizes.height, 0.1, 1000)
camera.position.set(0, 1.5, 3.5)
scene.add(camera)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.0

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.05
controls.minDistance = 1.5
controls.maxDistance = 8
controls.enablePan = false

// ============================================================
// Textures
// ============================================================
const textureLoader = new THREE.TextureLoader()
const earthDayMap = textureLoader.load('/earth_daymap.jpg')
const earthNightMap = textureLoader.load('/earth_night.jpg')
const earthBumpMap = textureLoader.load('/earth_bump.jpg')

earthDayMap.colorSpace = THREE.SRGBColorSpace
earthNightMap.colorSpace = THREE.SRGBColorSpace

// ============================================================
// Stars
// ============================================================
const starGeometry = new THREE.BufferGeometry()
const starCount = 6000
const starPositions = new Float32Array(starCount * 3)
const starSizes = new Float32Array(starCount)
for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    const r = 50 + Math.random() * 100
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    starPositions[i * 3 + 2] = r * Math.cos(phi)
    starSizes[i] = Math.random() * 1.5 + 0.5
}
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
starGeometry.setAttribute('size', new THREE.BufferAttribute(starSizes, 1))

const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.15,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.8,
})
const stars = new THREE.Points(starGeometry, starMaterial)
scene.add(stars)

// ============================================================
// Earth
// ============================================================
const EARTH_RADIUS = 1.0
const earthGeometry = new THREE.SphereGeometry(EARTH_RADIUS, 64, 64)
const earthMaterial = new THREE.MeshPhongMaterial({
    map: earthDayMap,
    bumpMap: earthBumpMap,
    bumpScale: 0.02,
    emissiveMap: earthNightMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.4,
    specular: new THREE.Color(0x000000),
    shininess: 0,
})
const earth = new THREE.Mesh(earthGeometry, earthMaterial)
scene.add(earth)

// Fresnel Atmosphere Shader
const atmosphereVertexShader = /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
`

const atmosphereFragmentShader = /* glsl */ `
    uniform vec3 uColor;
    uniform vec3 uColor2;
    uniform float uIntensity;
    uniform float uPower;
    uniform vec3 uSunDirection;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;

    void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        float fresnel = 1.0 - dot(viewDir, vNormal);
        fresnel = pow(fresnel, uPower);

        // Sun-facing side is brighter
        float sunFacing = dot(vNormal, uSunDirection) * 0.5 + 0.5;
        sunFacing = pow(sunFacing, 0.6);

        vec3 color = mix(uColor2, uColor, sunFacing);
        float alpha = fresnel * uIntensity * (0.5 + sunFacing * 0.5);

        gl_FragColor = vec4(color, alpha);
    }
`

const sunDirection = new THREE.Vector3(5, 3, 5).normalize()

const atmosphereGeometry = new THREE.SphereGeometry(EARTH_RADIUS * 1.04, 64, 64)
const atmosphereMaterial = new THREE.ShaderMaterial({
    vertexShader: atmosphereVertexShader,
    fragmentShader: atmosphereFragmentShader,
    uniforms: {
        uColor: { value: new THREE.Color(0x4ca6ff) },
        uColor2: { value: new THREE.Color(0x1a3a6e) },
        uIntensity: { value: 0.5 },
        uPower: { value: 5.0 },
        uSunDirection: { value: sunDirection },
    },
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
})
const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial)
scene.add(atmosphere)

// Outer atmosphere halo (larger, softer glow for bloom to catch)
const outerAtmoVertexShader = /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
`

const outerAtmoFragmentShader = /* glsl */ `
    uniform vec3 uColor;
    uniform float uIntensity;
    uniform float uPower;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;

    void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        float fresnel = 1.0 - dot(viewDir, vNormal);
        fresnel = pow(fresnel, uPower);
        float alpha = fresnel * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
    }
`

const outerAtmoGeometry = new THREE.SphereGeometry(EARTH_RADIUS * 1.08, 64, 64)
const outerAtmoMaterial = new THREE.ShaderMaterial({
    vertexShader: outerAtmoVertexShader,
    fragmentShader: outerAtmoFragmentShader,
    uniforms: {
        uColor: { value: new THREE.Color(0x3388ff) },
        uIntensity: { value: 0.15 },
        uPower: { value: 7.0 },
    },
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
})
const outerAtmosphere = new THREE.Mesh(outerAtmoGeometry, outerAtmoMaterial)
scene.add(outerAtmosphere)

// ============================================================
// Lighting
// ============================================================
const sunLight = new THREE.DirectionalLight(0xffffff, 1.5)
sunLight.position.set(5, 3, 5)
scene.add(sunLight)

const ambientLight = new THREE.AmbientLight(0x333355, 0.6)
scene.add(ambientLight)

// ============================================================
// ISS
// ============================================================
const ISS_ALTITUDE = EARTH_RADIUS * 1.06  // ~408km scaled

// ISS dot (glowing sphere)
const issGroup = new THREE.Group()

const issDotGeometry = new THREE.SphereGeometry(0.02, 16, 16)
const issDotMaterial = new THREE.MeshBasicMaterial({ color: 0xff4444 })
const issDot = new THREE.Mesh(issDotGeometry, issDotMaterial)
issGroup.add(issDot)

// ISS glow ring
const issGlowGeometry = new THREE.RingGeometry(0.03, 0.06, 32)
const issGlowMaterial = new THREE.MeshBasicMaterial({
    color: 0xff6644,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
})
const issGlow = new THREE.Mesh(issGlowGeometry, issGlowMaterial)
issGroup.add(issGlow)

scene.add(issGroup)

// ISS orbit trail (line)
const MAX_TRAIL_POINTS = 200
const trailPositions = new Float32Array(MAX_TRAIL_POINTS * 3)
const trailGeometry = new THREE.BufferGeometry()
trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3))
trailGeometry.setDrawRange(0, 0)

const trailMaterial = new THREE.LineBasicMaterial({
    color: 0xff6644,
    transparent: true,
    opacity: 0.6,
    linewidth: 1,
})
const trail = new THREE.Line(trailGeometry, trailMaterial)
scene.add(trail)

// Past positions (dots)
const MAX_PAST_DOTS = 60
const pastDotsGeometry = new THREE.BufferGeometry()
const pastDotsPositions = new Float32Array(MAX_PAST_DOTS * 3)
const pastDotsColors = new Float32Array(MAX_PAST_DOTS * 3)
pastDotsGeometry.setAttribute('position', new THREE.BufferAttribute(pastDotsPositions, 3))
pastDotsGeometry.setAttribute('color', new THREE.BufferAttribute(pastDotsColors, 3))
pastDotsGeometry.setDrawRange(0, 0)

const pastDotsMaterial = new THREE.PointsMaterial({
    size: 0.015,
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
    depthWrite: false,
})
const pastDots = new THREE.Points(pastDotsGeometry, pastDotsMaterial)
scene.add(pastDots)

// Predicted orbit path (full orbit circle)
const orbitPoints = []
const orbitSegments = 256
for (let i = 0; i <= orbitSegments; i++) {
    const angle = (i / orbitSegments) * Math.PI * 2
    orbitPoints.push(new THREE.Vector3(
        Math.cos(angle) * ISS_ALTITUDE,
        0,
        Math.sin(angle) * ISS_ALTITUDE
    ))
}
const orbitGeometry = new THREE.BufferGeometry().setFromPoints(orbitPoints)
const orbitMaterial = new THREE.LineBasicMaterial({
    color: 0x4488aa,
    transparent: true,
    opacity: 0.15,
})
const orbitLine = new THREE.Line(orbitGeometry, orbitMaterial)
// ISS inclination ~51.6 degrees
orbitLine.rotation.x = THREE.MathUtils.degToRad(51.6)
scene.add(orbitLine)

// ============================================================
// ISS Data
// ============================================================
let trailIndex = 0
let pastDotIndex = 0
let currentISSPosition = null

function latLonToVector3(lat, lon, radius) {
    const phi = THREE.MathUtils.degToRad(90 - lat)
    const theta = THREE.MathUtils.degToRad(lon + 180)
    return new THREE.Vector3(
        -radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
    )
}

function updateISSPosition(lat, lon) {
    const pos = latLonToVector3(lat, lon, ISS_ALTITUDE)
    currentISSPosition = pos

    // Update ISS dot
    issGroup.position.copy(pos)
    issGlow.lookAt(0, 0, 0)

    // Update trail
    const idx = (trailIndex % MAX_TRAIL_POINTS) * 3
    trailPositions[idx] = pos.x
    trailPositions[idx + 1] = pos.y
    trailPositions[idx + 2] = pos.z
    trailIndex++
    const drawCount = Math.min(trailIndex, MAX_TRAIL_POINTS)
    trailGeometry.setDrawRange(0, drawCount)
    trailGeometry.attributes.position.needsUpdate = true

    // Update past position dots
    const dIdx = (pastDotIndex % MAX_PAST_DOTS) * 3
    pastDotsPositions[dIdx] = pos.x
    pastDotsPositions[dIdx + 1] = pos.y
    pastDotsPositions[dIdx + 2] = pos.z

    // Color fading: newer = brighter red, older = dimmer
    const pDrawCount = Math.min(pastDotIndex + 1, MAX_PAST_DOTS)
    for (let i = 0; i < pDrawCount; i++) {
        const age = (pastDotIndex - i + MAX_PAST_DOTS) % MAX_PAST_DOTS
        const fade = 1.0 - (age / MAX_PAST_DOTS) * 0.8
        pastDotsColors[i * 3] = fade         // R
        pastDotsColors[i * 3 + 1] = fade * 0.3  // G
        pastDotsColors[i * 3 + 2] = fade * 0.2  // B
    }
    pastDotIndex++
    pastDotsGeometry.setDrawRange(0, pDrawCount)
    pastDotsGeometry.attributes.position.needsUpdate = true
    pastDotsGeometry.attributes.color.needsUpdate = true

    // Update UI
    document.getElementById('lat').textContent = lat.toFixed(4) + '\u00B0'
    document.getElementById('lon').textContent = lon.toFixed(4) + '\u00B0'
    document.getElementById('timestamp').textContent = `Last update: ${new Date().toLocaleTimeString()}`
}

async function fetchISSPosition() {
    try {
        // Where The ISS At API (CORS-friendly, HTTPS)
        const response = await fetch('https://api.wheretheiss.at/v1/satellites/25544')
        const data = await response.json()
        const lat = parseFloat(data.latitude)
        const lon = parseFloat(data.longitude)
        updateISSPosition(lat, lon)

        // Update velocity display
        if (data.velocity) {
            document.getElementById('speed').textContent =
                Math.round(data.velocity).toLocaleString() + ' km/h'
        }
        if (data.altitude) {
            document.getElementById('alt').textContent =
                data.altitude.toFixed(1) + ' km'
        }
    } catch (error) {
        console.warn('ISS API fetch failed, trying fallback:', error)
        // Fallback to Open Notify (may fail with CORS)
        try {
            const response = await fetch('http://api.open-notify.org/iss-now.json')
            const data = await response.json()
            if (data.message === 'success') {
                const lat = parseFloat(data.iss_position.latitude)
                const lon = parseFloat(data.iss_position.longitude)
                updateISSPosition(lat, lon)
            }
        } catch (e) {
            console.warn('Fallback also failed:', e)
        }
    }
}

async function fetchCrew() {
    try {
        const response = await fetch('http://api.open-notify.org/astros.json')
        const data = await response.json()
        if (data.message === 'success') {
            const issCrew = data.people.filter(p => p.craft === 'ISS')
            document.getElementById('crew-count').textContent = issCrew.length
            const list = document.getElementById('crew-list')
            list.innerHTML = issCrew.map(p =>
                `<li>${p.name}</li>`
            ).join('')
        }
    } catch (error) {
        console.warn('Crew API fetch failed:', error)
        document.getElementById('crew-count').textContent = '--'
    }
}

// Initial fetches
fetchISSPosition()
fetchCrew()

// Update ISS position every 5 seconds
setInterval(fetchISSPosition, 5000)
// Update crew every 5 minutes
setInterval(fetchCrew, 300000)

// ============================================================
// Post-processing (Bloom)
// ============================================================
const composer = new EffectComposer(renderer)

const renderPass = new RenderPass(scene, camera)
composer.addPass(renderPass)

const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(sizes.width, sizes.height),
    0.3,   // strength
    0.2,   // radius
    0.85   // threshold - high so only bright emissive objects bloom
)
composer.addPass(bloomPass)

const outputPass = new OutputPass()
composer.addPass(outputPass)

// ============================================================
// Resize
// ============================================================
window.addEventListener('resize', () => {
    sizes.width = window.innerWidth
    sizes.height = window.innerHeight
    camera.aspect = sizes.width / sizes.height
    camera.updateProjectionMatrix()
    renderer.setSize(sizes.width, sizes.height)
    composer.setSize(sizes.width, sizes.height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
})

// ============================================================
// Animation
// ============================================================
let startTime = performance.now()

function animate() {
    requestAnimationFrame(animate)

    const elapsed = (performance.now() - startTime) / 1000

    // Slow Earth rotation
    earth.rotation.y = elapsed * 0.02
    atmosphere.rotation.y = elapsed * 0.02
    outerAtmosphere.rotation.y = elapsed * 0.02

    // ISS glow pulsing
    if (issGlowMaterial) {
        issGlowMaterial.opacity = 0.4 + Math.sin(elapsed * 3) * 0.3
    }
    // ISS dot brightness pulse (bloom will pick this up)
    issDotMaterial.color.setRGB(
        1.0,
        0.2 + Math.sin(elapsed * 4) * 0.1,
        0.15 + Math.sin(elapsed * 4) * 0.1
    )

    // Stars subtle twinkle
    stars.rotation.y = elapsed * 0.001

    controls.update()
    composer.render()
}

animate()
