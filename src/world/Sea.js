import * as THREE from 'three';
import { X } from './layout.js';

// Mar com ondas, espuma na arrebentação e reflexo do sol — shader próprio, leve.

const vert = /* glsl */ `
uniform float uTime; uniform float uStorm;
varying vec3 vW;
#include <fog_pars_vertex>
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  float d = max(w.x - ${X.shore.toFixed(1)}, 0.0);
  w.y += sin(w.x * 0.18 - uTime * 1.3 + w.z * 0.03) * (0.12 + uStorm * 0.85) * smoothstep(4.0, 40.0, d);
  w.y += sin(w.z * 0.21 + uTime * 1.9 + w.x * 0.07) * uStorm * 0.45 * smoothstep(4.0, 30.0, d);
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */ `
uniform float uTime; uniform float uStorm; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uFoam;
varying vec3 vW;
#include <fog_pars_fragment>
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float waves(vec2 p){
  return sin(p.x*0.35 + uTime*1.1)*0.5 + sin(p.y*0.23 + p.x*0.12 - uTime*0.7)*0.35 + sin((p.x+p.y)*0.9 + uTime*2.0)*0.12
       + (noise(p*0.6 + uTime*0.25)-0.5)*0.6;
}
void main(){
  float shore = ${X.shore.toFixed(1)} + sin(uTime*0.55)*1.6 + sin(vW.z*0.045 + uTime*0.3)*1.1;
  float d = vW.x - shore;
  if (d < 0.0) discard;
  float e = 0.25; float h = waves(vW.xz);
  vec3 n = normalize(vec3(-(waves(vW.xz+vec2(e,0.0))-h)/e*0.45, 1.0, -(waves(vW.xz+vec2(0.0,e))-h)/e*0.45));
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
  vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 70.0, d));
  col = mix(col, uSky, clamp(fres * 0.75, 0.0, 1.0));
  vec3 R = reflect(-V, n);
  float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 140.0);
  col += uSunColor * spec * 1.6;
  float foamEdge = smoothstep(2.6, 0.0, d) * (0.65 + 0.35 * noise(vW.xz * 1.5 + uTime));
  float bands = smoothstep(0.86, 1.0, sin(d * 0.6 - uTime * 1.6 + sin(vW.z * 0.09) * 1.2 + noise(vW.xz * 0.15) * 2.0));
  float breakers = bands * smoothstep(38.0, 4.0, d) * smoothstep(0.35, 0.8, noise(vW.xz * vec2(0.5, 0.12) - uTime * 0.4));
  col = mix(col, uFoam, clamp(foamEdge * 0.95 + breakers * (0.75 + uStorm), 0.0, 1.0));
  col = mix(col, col * vec3(0.45, 0.5, 0.55), uStorm * 0.6);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Sea {
  constructor(scene) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uStorm: { value: 0 },
          uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.3) },
          uSunColor: { value: new THREE.Color('#fff4e0') },
          uDeep: { value: new THREE.Color('#2a6c86') },
          uShallow: { value: new THREE.Color('#6f9e93') },
          uSky: { value: new THREE.Color('#bfe1f5') },
          uFoam: { value: new THREE.Color('#f4f7f6') },
        },
      ]),
      vertexShader: vert,
      fragmentShader: frag,
      fog: true,
    });
    const geo = new THREE.PlaneGeometry(900, 1400, 120, 60);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.position.set(X.shore - 6 + 450, 0.05, 0);
    this.mesh.receiveShadow = false;
    scene.add(this.mesh);
  }

  setTime(sky) {
    this.mat.uniforms.uSunDir.value.copy(sky.sunDir);
    this.mat.uniforms.uSunColor.value.set(sky.preset.sunColor);
    this.mat.uniforms.uSky.value.set(sky.preset.horizon);
    const sunset = sky.preset === undefined ? false : sky.sunDir.y < 0.3;
    const n = sky.night || 0;
    const deep = new THREE.Color(sunset ? '#2d5577' : '#2a6c86').lerp(new THREE.Color('#0a1a2c'), n);
    const shal = new THREE.Color(sunset ? '#7c8f8e' : '#6f9e93').lerp(new THREE.Color('#1d3340'), n);
    this.mat.uniforms.uDeep.value.copy(deep);
    this.mat.uniforms.uShallow.value.copy(shal);
  }

  update(t) {
    this.mat.uniforms.uTime.value = t;
  }

  /** Mar agitado (0 = calmo, 1 = tempestade) — usado na missão do remo. */
  setStorm(k) {
    this.mat.uniforms.uStorm.value = k;
  }

  /** Altura aproximada da onda num ponto (pra boiar o barco). */
  heightAt(x, z, t) {
    const d = Math.max(x - X.shore, 0);
    const k = Math.min(1, Math.max(0, (d - 4) / 36));
    const st = this.mat.uniforms.uStorm.value;
    return 0.05 + Math.sin(x * 0.18 - t * 1.3 + z * 0.03) * (0.12 + st * 0.85) * k + Math.sin(z * 0.21 + t * 1.9 + x * 0.07) * st * 0.45 * Math.min(1, Math.max(0, (d - 4) / 26));
  }

  /** Linha d'água atual (igual ao shader) — usada para saber se o Stein está molhando os pés. */
  shoreAt(z, t) {
    return X.shore + Math.sin(t * 0.55) * 1.6 + Math.sin(z * 0.045 + t * 0.3) * 1.1;
  }
}
