// Avtomatik yaratilgan (make-sw.sh). Qo'lda tahrirlamang.
const VERSION = 'detal-ar-1692625064';
const FILES = ['./',
  'css/style.css',
  'icons/192.png',
  'icons/512.png',
  'icons/maskable.png',
  'index.html',
  'js/app.js',
  'js/loaders.js',
  'manifest.webmanifest',
  'marker-yaratish.html',
  'markers/detal-tozalangan.png',
  'markers/gayka-rasm.png',
  'markers/marker-gayka.mind',
  'markers/marker-gayka.png',
  'markers/marker.mind',
  'markers/marker.png',
  'models/birikma.glb',
  'models/gayka.glb',
  'sw.template.js',
  'vendor/mindar/LICENSE',
  'vendor/mindar/controller-mGt1s8dJ.js',
  'vendor/mindar/mindar-image-three.prod.js',
  'vendor/mindar/mindar-image.prod.js',
  'vendor/mindar/ui-fBadYuor.js',
  'vendor/three/LICENSE',
  'vendor/three/addons/controls/OrbitControls.js',
  'vendor/three/addons/environments/RoomEnvironment.js',
  'vendor/three/addons/libs/draco/gltf/draco_decoder.js',
  'vendor/three/addons/libs/draco/gltf/draco_decoder.wasm',
  'vendor/three/addons/libs/draco/gltf/draco_wasm_wrapper.js',
  'vendor/three/addons/libs/meshopt_decoder.module.js',
  'vendor/three/addons/loaders/DRACOLoader.js',
  'vendor/three/addons/loaders/GLTFLoader.js',
  'vendor/three/addons/loaders/MTLLoader.js',
  'vendor/three/addons/loaders/OBJLoader.js',
  'vendor/three/addons/loaders/STLLoader.js',
  'vendor/three/addons/renderers/CSS3DRenderer.js',
  'vendor/three/addons/utils/BufferGeometryUtils.js',
  'vendor/three/three.module.js',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
