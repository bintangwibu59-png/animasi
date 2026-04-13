import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// ========== INITIALIZATION ==========
const canvas = document.getElementById('canvas3d');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1e1e1e);
scene.fog = new THREE.FogExp2(0x1e1e1e, 0.008);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
camera.position.set(5, 5, 5);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(canvas.clientWidth, canvas.clientHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(window.devicePixelRatio);

// Controls
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.rotateSpeed = 1.0;
controls.zoomSpeed = 1.2;
controls.panSpeed = 0.8;
controls.enableZoom = true;
controls.enablePan = true;

// ========== HELPERS ==========
const gridHelper = new THREE.GridHelper(20, 20, 0x555555, 0x333333);
gridHelper.position.y = -0.5;
scene.add(gridHelper);

const axesHelper = new THREE.AxesHelper(5);
axesHelper.visible = false;
scene.add(axesHelper);

// ========== LIGHTING ==========
// Ambient light
const ambientLight = new THREE.AmbientLight(0x404040);
scene.add(ambientLight);

// Main directional light
const mainLight = new THREE.DirectionalLight(0xffffff, 1);
mainLight.position.set(5, 10, 7);
mainLight.castShadow = true;
mainLight.receiveShadow = true;
mainLight.shadow.mapSize.width = 1024;
mainLight.shadow.mapSize.height = 1024;
scene.add(mainLight);

// Fill light from below
const fillLight = new THREE.PointLight(0x444466, 0.3);
fillLight.position.set(0, -3, 0);
scene.add(fillLight);

// Back rim light
const rimLight = new THREE.PointLight(0xffaa66, 0.4);
rimLight.position.set(-3, 2, -4);
scene.add(rimLight);

// ========== OBJECT MANAGEMENT ==========
let objects = [];
let selectedObject = null;
let objectIdCounter = 1;

// Create default cube
function createDefaultCube() {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.5, roughness: 0.4 });
    const cube = new THREE.Mesh(geometry, material);
    cube.castShadow = true;
    cube.receiveShadow = true;
    cube.userData = { name: `Object_${objectIdCounter++}`, type: 'cube' };
    scene.add(cube);
    objects.push(cube);
    selectObject(cube);
    updateObjectList();
    return cube;
}

function createShape(type) {
    let geometry;
    switch(type) {
        case 'cube': geometry = new THREE.BoxGeometry(1, 1, 1); break;
        case 'sphere': geometry = new THREE.SphereGeometry(0.5, 32, 32); break;
        case 'cylinder': geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 32); break;
        case 'cone': geometry = new THREE.ConeGeometry(0.5, 1, 32); break;
        case 'torus': geometry = new THREE.TorusGeometry(0.5, 0.2, 32, 64); break;
        case 'plane': geometry = new THREE.PlaneGeometry(1.5, 1.5); break;
        default: geometry = new THREE.BoxGeometry(1, 1, 1);
    }
    const material = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.5, roughness: 0.4 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(Math.random() * 3 - 1.5, 0, Math.random() * 3 - 1.5);
    mesh.userData = { name: `Object_${objectIdCounter++}`, type: type };
    scene.add(mesh);
    objects.push(mesh);
    selectObject(mesh);
    updateObjectList();
    return mesh;
}

function selectObject(obj) {
    if (selectedObject) {
        selectedObject.material.emissiveIntensity = 0;
        document.querySelectorAll('.object-item').forEach(el => el.classList.remove('selected'));
    }
    selectedObject = obj;
    if (selectedObject) {
        selectedObject.material.emissiveIntensity = 0.15;
        updateTransformUI();
        updateMaterialUI();
        document.querySelectorAll('.object-item').forEach(el => {
            if (el.textContent === selectedObject.userData.name) el.classList.add('selected');
        });
    }
}

function updateTransformUI() {
    if (!selectedObject) return;
    document.getElementById('pos-x').value = selectedObject.position.x;
    document.getElementById('pos-y').value = selectedObject.position.y;
    document.getElementById('pos-z').value = selectedObject.position.z;
    document.getElementById('rot-x').value = selectedObject.rotation.x * 180 / Math.PI;
    document.getElementById('rot-y').value = selectedObject.rotation.y * 180 / Math.PI;
    document.getElementById('rot-z').value = selectedObject.rotation.z * 180 / Math.PI;
    document.getElementById('scale').value = selectedObject.scale.x;
}

function updateMaterialUI() {
    if (!selectedObject) return;
    document.getElementById('mat-color').value = '#' + selectedObject.material.color.getHexString();
    document.getElementById('mat-metal').value = selectedObject.material.metalness;
    document.getElementById('mat-rough').value = selectedObject.material.roughness;
    document.getElementById('mat-emit').value = selectedObject.material.emissiveIntensity;
}

function updateObjectList() {
    const container = document.getElementById('object-list');
    container.innerHTML = '';
    objects.forEach(obj => {
        const div = document.createElement('div');
        div.className = 'object-item' + (selectedObject === obj ? ' selected' : '');
        div.textContent = obj.userData.name;
        div.onclick = () => selectObject(obj);
        container.appendChild(div);
    });
    document.getElementById('object-count').textContent = `Objects: ${objects.length}`;
}

function deleteAllObjects() {
    objects.forEach(obj => scene.remove(obj));
    objects = [];
    selectedObject = null;
    updateObjectList();
    createDefaultCube();
}

// ========== ANIMATION SYSTEM ==========
let keyframes = [];
let isAnimating = false;
let animStartTime = 0;
let animDuration = 3;
let animLoop = true;

function recordKeyframe() {
    if (!selectedObject) return;
    const currentTime = performance.now() / 1000;
    keyframes.push({
        time: currentTime % animDuration,
        position: selectedObject.position.clone(),
        rotation: selectedObject.rotation.clone(),
        scale: selectedObject.scale.clone()
    });
    keyframes.sort((a,b) => a.time - b.time);
    drawTimeline();
}

function startAnimation() {
    isAnimating = true;
    animStartTime = performance.now() / 1000;
    animateObjects();
}

function stopAnimation() {
    isAnimating = false;
}

function animateObjects() {
    if (!isAnimating) return;
    const now = performance.now() / 1000;
    let elapsed = (now - animStartTime) % animDuration;
    document.getElementById('current-time').textContent = `${elapsed.toFixed(2)}s / ${animDuration.toFixed(2)}s`;
    
    objects.forEach(obj => {
        const objKeyframes = keyframes.filter(k => k.position !== undefined);
        if (objKeyframes.length < 2) return;
        
        let prev = null, next = null;
        for (let i = 0; i < objKeyframes.length; i++) {
            if (objKeyframes[i].time <= elapsed) prev = objKeyframes[i];
            if (objKeyframes[i].time >= elapsed && !next) next = objKeyframes[i];
        }
        if (!prev) prev = objKeyframes[objKeyframes.length - 1];
        if (!next) next = objKeyframes[0];
        
        let t = (elapsed - prev.time) / (next.time - prev.time);
        t = Math.max(0, Math.min(1, t));
        
        obj.position.lerpVectors(prev.position, next.position, t);
        obj.rotation.x = prev.rotation.x + (next.rotation.x - prev.rotation.x) * t;
        obj.rotation.y = prev.rotation.y + (next.rotation.y - prev.rotation.y) * t;
        obj.rotation.z = prev.rotation.z + (next.rotation.z - prev.rotation.z) * t;
        obj.scale.lerpVectors(prev.scale, next.scale, t);
    });
    
    requestAnimationFrame(animateObjects);
}

function drawTimeline() {
    const timelineCanvas = document.getElementById('timeline-canvas');
    const ctx = timelineCanvas.getContext('2d');
    timelineCanvas.width = 800;
    timelineCanvas.height = 60;
    ctx.fillStyle = '#222';
    ctx.fillRect(0, 0, 800, 60);
    ctx.strokeStyle = '#555';
    for (let i = 0; i <= animDuration; i++) {
        let x = (i / animDuration) * 800;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 60);
        ctx.stroke();
        ctx.fillStyle = '#888';
        ctx.fillText(`${i}s`, x - 5, 15);
    }
    keyframes.forEach(kf => {
        let x = (kf.time / animDuration) * 800;
        ctx.fillStyle = '#ffaa66';
        ctx.fillRect(x - 3, 25, 6, 12);
    });
}

// ========== EXPORT ==========
function exportGLTF() {
    const exporter = new GLTFExporter();
    const tempScene = new THREE.Scene();
    objects.forEach(obj => {
        const clone = obj.clone();
        tempScene.add(clone);
    });
    exporter.parse(tempScene, (result) => {
        const blob = new Blob([JSON.stringify(result)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'scene.gltf';
        link.click();
    }, { binary: false });
}

// ========== EVENT LISTENERS ==========
// Create buttons
document.querySelectorAll('.create-btn').forEach(btn => {
    btn.addEventListener('click', () => createShape(btn.dataset.shape));
});

// Transform listeners
document.getElementById('pos-x').addEventListener('input', (e) => { if(selectedObject) selectedObject.position.x = parseFloat(e.target.value); updateTransformUI(); });
document.getElementById('pos-y').addEventListener('input', (e) => { if(selectedObject) selectedObject.position.y = parseFloat(e.target.value); updateTransformUI(); });
document.getElementById('pos-z').addEventListener('input', (e) => { if(selectedObject) selectedObject.position.z = parseFloat(e.target.value); updateTransformUI(); });
document.getElementById('rot-x').addEventListener('input', (e) => { if(selectedObject) selectedObject.rotation.x = parseFloat(e.target.value) * Math.PI/180; updateTransformUI(); });
document.getElementById('rot-y').addEventListener('input', (e) => { if(selectedObject) selectedObject.rotation.y = parseFloat(e.target.value) * Math.PI/180; updateTransformUI(); });
document.getElementById('rot-z').addEventListener('input', (e) => { if(selectedObject) selectedObject.rotation.z = parseFloat(e.target.value) * Math.PI/180; updateTransformUI(); });
document.getElementById('scale').addEventListener('input', (e) => { if(selectedObject) selectedObject.scale.setScalar(parseFloat(e.target.value)); updateTransformUI(); });

// Material listeners
document.getElementById('mat-color').addEventListener('input', (e) => { if(selectedObject) selectedObject.material.color.set(e.target.value); });
document.getElementById('mat-metal').addEventListener('input', (e) => { if(selectedObject) selectedObject.material.metalness = parseFloat(e.target.value); });
document.getElementById('mat-rough').addEventListener('input', (e) => { if(selectedObject) selectedObject.material.roughness = parseFloat(e.target.value); });
document.getElementById('mat-emit').addEventListener('input', (e) => { if(selectedObject) selectedObject.material.emissiveIntensity = parseFloat(e.target.value); });

// Animation
document.getElementById('play-anim').addEventListener('click', startAnimation);
document.getElementById('stop-anim').addEventListener('click', stopAnimation);
document.getElementById('record-key').addEventListener('click', recordKeyframe);
document.getElementById('anim-duration').addEventListener('input', (e) => { animDuration = parseFloat(e.target.value); drawTimeline(); });
document.getElementById('anim-loop').addEventListener('change', (e) => { animLoop = e.target.checked; });

// Scene controls
document.getElementById('show-grid').addEventListener('click', () => { gridHelper.visible = !gridHelper.visible; });
document.getElementById('show-axes').addEventListener('click', () => { axesHelper.visible = !axesHelper.visible; });
document.getElementById('export-scene').addEventListener('click', exportGLTF);
document.getElementById('clear-scene').addEventListener('click', deleteAllObjects);

// Light
let lightCounter = 1;
document.getElementById('add-light').addEventListener('click', () => {
    const newLight = new THREE.PointLight(0xffaa66, 0.5);
    newLight.position.set(Math.random() * 6 - 3, Math.random() * 4, Math.random() * 6 - 3);
    scene.add(newLight);
});

// Tool buttons (visual feedback)
document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    });
});

// ========== RENDER LOOP ==========
function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let frameCount = 0;
let lastTime = performance.now();

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
    
    frameCount++;
    const now = performance.now();
    if (now - lastTime >= 1000) {
        document.getElementById('fps-counter').textContent = `${frameCount} FPS`;
        frameCount = 0;
        lastTime = now;
    }
}

// Start
createDefaultCube();
animate();
drawTimeline();