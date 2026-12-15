import {assembly, billOfMaterials, catalog, positionAt} from './assembly.mjs';

const view = document.querySelector('#view');
const slider = document.querySelector('#explode');
const amount = document.querySelector('#amount');
const detail = document.querySelector('#detail');
const status = document.querySelector('#graphics-status');
const parts = document.querySelector('#parts');
const buttons = new Map();
const bom = billOfMaterials();
let selected = null;
let refresh = () => {};
document.querySelector('#count').textContent = `${assembly.length} pieces · ${bom.length} part numbers`;

function select(id, moveFocus = false) {
  const item = assembly.find(part => part.id === id);
  if (!item) return;
  selected = id;
  for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(id === key));
  const spec = catalog[item.key];
  detail.textContent = `${spec.name} · ${id} · ${spec.material}. ${spec.purpose}`;
  if (moveFocus) buttons.get(id).focus({preventScroll: true});
  refresh();
}

for (const row of bom) {
  const group = document.createElement('div');
  group.className = 'part-category';
  const name = document.createElement('strong');
  name.textContent = `${row.name} · ${row.key} × ${row.quantity}`;
  group.append(name);
  for (const id of row.ids) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = id;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => select(id));
    buttons.set(id, button);
    group.append(button);
  }
  parts.append(group);
}

slider.addEventListener('input', () => {
  amount.value = `${slider.value}%`;
  refresh();
});

async function boot() {
  const [THREE, {OrbitControls}, {RoomEnvironment}] = await Promise.all([
    import('three'),
    import('three/addons/controls/OrbitControls.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]);
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x152333);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xeaf4ff, 2.1);
  key.position.set(0.5, 0.6, 0.6);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(39, 1, 0.01, 10);
  camera.position.set(0.52, 0.31, 0.75);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0.02);
  controls.minDistance = 0.20;
  controls.maxDistance = 2.0;
  controls.update();

  const material = (color, metalness, roughness) => new THREE.MeshStandardMaterial({color, metalness, roughness});
  const rubber = material(0x24262b, 0.05, 0.79);
  const tread = material(0x16181b, 0.04, 0.9);
  const aluminum = material(0xb6c3cf, 0.86, 0.36);
  const coated = material(0x445368, 0.72, 0.48);
  const steel = material(0xe2c19a, 0.82, 0.3);
  const edge = new THREE.BoxGeometry(0.022, 0.015, 0.018);
  const fastenerMesh = new THREE.CylinderGeometry(0.009, 0.009, 0.009, 6);
  const shankMesh = new THREE.CylinderGeometry(0.004, 0.004, 0.025, 16);

  function add(parent, geom, mat, x=0, y=0, z=0, rotationX=0) {
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rotationX;
    parent.add(mesh);
    return mesh;
  }
  function cylinder(parent, radius, length, mat, z=0) {
    add(parent, new THREE.CylinderGeometry(radius, radius, length, 64), mat, 0, 0, z, Math.PI / 2);
  }
  function profile(parent, points, mat) {
    const ring = new THREE.LatheGeometry(points.map(([r,z]) => new THREE.Vector2(r,z)), 80);
    add(parent, ring, mat, 0, 0, 0, Math.PI / 2);
  }
  function build(group, partKey) {
    if (partKey === 'TIRE') {
      profile(group, [[.093,-.031],[.117,-.038],[.136,-.031],[.146,-.02],[.148,.02],
        [.136,.031],[.117,.038],[.093,.031],[.093,-.031]], rubber);
      for (let i = 0; i < 32; i++) {
        for (const side of [-1, 1]) {
          const a = (i + side * .19) * 2 * Math.PI / 32;
          const block = add(group, edge, tread, .145 * Math.cos(a), .145 * Math.sin(a), side * .014);
          block.rotation.z = a - Math.PI / 2;
          block.rotation.y = side * .20;
        }
      }
    } else if (partKey === 'RIM') {
      profile(group, [[.082,-.027],[.099,-.027],[.099,.027],[.082,.027],[.082,-.027]], aluminum);
      cylinder(group, .061, .016, aluminum, .018);
      for (let i = 0; i < 10; i++) {
        const a = i * 2 * Math.PI / 10;
        const m = add(group, new THREE.BoxGeometry(.046,.013,.017), aluminum,
          .068 * Math.cos(a), .068 * Math.sin(a), .013);
        m.rotation.z = a;
      }
    } else if (partKey === 'HUB') {
      cylinder(group, .061, .027, coated);
      cylinder(group, .026, .036, coated, -.021);
    } else {
      add(group, fastenerMesh, steel, 0, 0, 0, Math.PI / 2);
      add(group, shankMesh, steel, 0, 0, -.014, Math.PI / 2);
    }
  }

  const objects = new Map(assembly.map(item => {
    const group = new THREE.Group();
    group.userData.instanceId = item.id;
    build(group, item.key);
    scene.add(group);
    return [item.id, group];
  }));
  // A separate presentation marker never alters the assembly transforms.
  const marker = new THREE.Box3Helper(new THREE.Box3(), 0x8df4de);
  scene.add(marker);
  const draw = () => renderer.render(scene, camera);
  refresh = () => {
    for (const instance of assembly) {
      objects.get(instance.id).position.fromArray(positionAt(instance, Number(slider.value) / 100));
    }
    scene.updateMatrixWorld(true);
    marker.visible = selected !== null;
    if (selected) marker.box.setFromObject(objects.get(selected));
    draw();
  };
  const resize = () => {
    const {clientWidth: width, clientHeight: height} = view;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    draw();
  };
  const {domElement: canvas} = renderer;
  canvas.setAttribute('aria-label', '3D rover wheel. Parts are also selectable in the parts list.');
  canvas.setAttribute('role', 'img');
  view.append(canvas);
  const ray = new THREE.Raycaster();
  let start = null;
  canvas.addEventListener('pointerdown', e => {
    start = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
  });
  canvas.addEventListener('pointercancel', () => { start = null; });
  canvas.addEventListener('pointerup', e => {
    const down = start;
    start = null;
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      (e.clientX - rect.left) * 2 / rect.width - 1,
      1 - (e.clientY - rect.top) * 2 / rect.height,
    ), camera);
    const hit = ray.intersectObjects([...objects.values()], true)[0];
    let node = hit?.object;
    while (node && !node.userData.instanceId) node = node.parent;
    if (node) select(node.userData.instanceId, true);
  });
  controls.addEventListener('change', draw);
  new ResizeObserver(resize).observe(view);
  resize();
  refresh();
  status.hidden = true;
}

boot().catch(error => {
  status.textContent = '3D preview unavailable. Check WebGL 2 and the local setup described in the README.';
  console.error(error);
});
