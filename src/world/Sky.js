import * as THREE from 'three';
import { cloudTexture } from './textures.js';
import { rng } from '../core/util.js';

// Horários do dia por fase: o sol nasce no mar (leste, +x) e se põe atrás dos prédios (oeste).
export const TIMES = {
  1: { label: '10:00', sun: [0.62, 0.66, 0.42], top: '#2f82d0', horizon: '#bfe1f5', sunColor: '#fff3dc', sunI: 3.1, env: 0.75, fog: '#cfe6f3', cloud: '#ffffff', exposure: 1.0 },
  2: { label: '11:30', sun: [0.32, 0.86, 0.38], top: '#2a7fd1', horizon: '#c8e6f7', sunColor: '#fffaf0', sunI: 3.4, env: 0.8, fog: '#d3e9f5', cloud: '#ffffff', exposure: 1.0 },
  3: { label: '13:30', sun: [-0.12, 0.97, 0.2], top: '#1f78d3', horizon: '#e4f2fb', sunColor: '#ffffff', sunI: 3.9, env: 0.85, fog: '#e6f1f6', cloud: '#ffffff', exposure: 1.04 },
  4: { label: '16:00', sun: [-0.6, 0.6, 0.3], top: '#3279c4', horizon: '#f2dcbd', sunColor: '#ffdcaa', sunI: 2.9, env: 0.7, fog: '#ecdcc6', cloud: '#fff2e0', exposure: 1.0 },
  5: { label: '18:20', sun: [-0.86, 0.2, 0.32], top: '#46609e', horizon: '#ffb27c', sunColor: '#ff9e55', sunI: 2.2, env: 0.55, fog: '#e9b493', cloud: '#ffc9a3', exposure: 1.08 },
};

const skyVert = /* glsl */ `
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const skyFrag = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float y = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.5));
  if (y < 0.0) col = mix(uHorizon, uHorizon * 0.82, clamp(-y * 4.0, 0.0, 1.0));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(s, 900.0) * 6.0 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.12);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class SkySystem {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.sunDir = new THREE.Vector3(0.5, 0.8, 0.3).normalize();

    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uSunDir: { value: this.sunDir.clone() },
        uSunColor: { value: new THREE.Color() },
      },
      vertexShader: skyVert,
      fragmentShader: skyFrag,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), this.skyMat);
    this.dome.scale.setScalar(900);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = -42;
    cam.right = 42;
    cam.top = 42;
    cam.bottom = -42;
    cam.near = 1;
    cam.far = 320;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    scene.add(this.sun);
    scene.add(this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0xd8c49b, 0.35);
    scene.add(this.hemi);

    scene.fog = new THREE.Fog(0xcfe6f3, 140, 620);

    // nuvens (sprites suaves, como no céu das fotos)
    this.clouds = new THREE.Group();
    this.cloudMats = [];
    const r = rng(77);
    const texes = [1, 2, 3, 4].map((i) => cloudTexture(i));
    for (let i = 0; i < 70; i++) {
      const mat = new THREE.SpriteMaterial({ map: texes[i % 4], transparent: true, depthWrite: false, fog: false, opacity: 0.92 });
      this.cloudMats.push(mat);
      const s = new THREE.Sprite(mat);
      const ang = r() * Math.PI * 2;
      const rad = 220 + r() * 440;
      s.position.set(Math.cos(ang) * rad, 80 + r() * 140, Math.sin(ang) * rad);
      const k = 120 + r() * 200;
      s.scale.set(k, k * 0.45, 1);
      s.userData.speed = 0.6 + r() * 1.2;
      this.clouds.add(s);
    }
    scene.add(this.clouds);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envDome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.skyMat);
    this.envScene.add(this.envDome);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0xb9a888 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.5;
    this.envScene.add(ground);
    this.envRT = null;
    this.preset = null;
  }

  apply(phase) {
    const p = TIMES[phase] || TIMES[1];
    this.preset = p;
    this.sunDir.set(...p.sun).normalize();
    this.skyMat.uniforms.uTop.value.set(p.top);
    this.skyMat.uniforms.uHorizon.value.set(p.horizon);
    this.skyMat.uniforms.uSunDir.value.copy(this.sunDir);
    this.skyMat.uniforms.uSunColor.value.set(p.sunColor);
    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sunI;
    this.hemi.color.set(p.horizon);
    this.scene.fog.color.set(p.fog);
    this.cloudMats.forEach((m) => m.color.set(p.cloud));
    this.renderer.toneMappingExposure = p.exposure;
    // reflexos (IBL) a partir do próprio céu
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(this.envScene, 0.02);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = p.env;
  }

  update(dt, camera, focus) {
    this.dome.position.copy(camera.position);
    this.clouds.position.set(camera.position.x * 0.9, 0, camera.position.z * 0.9);
    for (const c of this.clouds.children) {
      c.position.z += c.userData.speed * dt;
      if (c.position.z > 700) c.position.z = -700;
    }
    // luz do sol acompanha o jogador (sombras nítidas por perto)
    this.sun.position.set(focus.x + this.sunDir.x * 140, this.sunDir.y * 140, focus.z + this.sunDir.z * 140);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sun.target.updateMatrixWorld();
  }
}
