// GLB, GLTF, OBJ (+MTL, teksturalar) va STL fayllarini o'qish.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const draco = new DRACOLoader();
draco.setDecoderPath(new URL('../vendor/three/addons/libs/draco/gltf/', import.meta.url).href);

function gltfLoader(manager) {
  return new GLTFLoader(manager).setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
}

export async function loadFromUrl(url) {
  return (await gltfLoader().loadAsync(url)).scene;
}

const ext = name => name.toLowerCase().split('.').pop();
const base = path => decodeURIComponent(path).replace(/\\/g, '/').split('/').pop().toLowerCase();

export async function loadFromFiles(fileList) {
  const files = [...fileList];
  const main = files.find(f => ['glb', 'gltf', 'obj', 'stl'].includes(ext(f.name)));
  if (!main) throw new UserError('GLB, GLTF, OBJ yoki STL fayl tanlang.');

  const urls = new Map(files.map(f => [f.name.toLowerCase(), URL.createObjectURL(f)]));
  const missing = new Set();
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => {
    if (url.startsWith('data:') || [...urls.values()].includes(url)) return url;
    const hit = urls.get(base(url));
    if (hit) return hit;
    if (!url.includes('/draco/') && !url.startsWith('blob:')) missing.add(base(url));
    return url;
  });

  // tashqi teksturalar tugashini kutish uchun
  let pending = 0, settle = null;
  manager.onStart = () => { pending = 1; };
  manager.onLoad = () => { pending = 0; settle?.(); };

  try {
    let object;
    const kind = ext(main.name);
    if (kind === 'glb' || kind === 'gltf') {
      const data = kind === 'glb' ? await main.arrayBuffer() : await main.text();
      object = (await gltfLoader(manager).parseAsync(data, '')).scene;
    } else if (kind === 'stl') {
      const geo = new STLLoader().parse(await main.arrayBuffer());
      if (!geo.attributes.position?.count) throw new UserError('STL faylda geometriya topilmadi.');
      if (!geo.attributes.normal) geo.computeVertexNormals();
      object = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: geo.hasColors ? 0xffffff : 0x9aa7b5, vertexColors: !!geo.hasColors,
        metalness: .35, roughness: .5, side: THREE.DoubleSide
      }));
    } else {
      const loader = new OBJLoader(manager);
      const mtl = files.find(f => ext(f.name) === 'mtl');
      if (mtl) {
        const materials = new MTLLoader(manager).parse(await mtl.text(), '');
        materials.preload();
        loader.setMaterials(materials);
      }
      object = loader.parse(await main.text());
    }
    if (pending) await new Promise(r => { settle = r; setTimeout(r, 15000); });

    let meshes = 0;
    object.traverse(o => { if (o.isMesh) meshes++; });
    if (!meshes) throw new UserError('Faylda ko‘rsatiladigan 3D yuza topilmadi.');
    return { object, name: main.name, missing: [...missing] };
  } catch (e) {
    if (e instanceof UserError) throw e;
    console.error(e);
    if (kind(main) === 'gltf') throw new UserError('GLTF ochilmadi. .gltf bilan birga uning .bin va tekstura fayllarini ham tanlang.');
    throw new UserError(`«${main.name}» faylini o‘qib bo‘lmadi. Fayl buzilgan bo‘lishi mumkin.`);
  } finally {
    setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 30000);
  }
}
const kind = f => ext(f.name);

export class UserError extends Error {}
