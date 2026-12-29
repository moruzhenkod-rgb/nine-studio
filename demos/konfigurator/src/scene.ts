import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BASE_HEIGHT, BOARD, DOUBLE_DOOR, GAP, cellHeight, cellWidth, type Config } from './model';
import { finishMaterials, rng } from './textures';

export interface ViewOptions { wall: string; opened: boolean; decor: boolean; dimensions: boolean; selected: number | null }
export interface Labels { width: HTMLElement; height: HTMLElement; depth: HTMLElement; toolbar: HTMLElement }

const U = 0.01; // сантиметры → метры
const BOOKS = ['#7a2f2a', '#23424f', '#d8cdb8', '#c08a3e', '#48523f', '#e9e4d8', '#30333a', '#9a5b45'];

type Mover = { obj: THREE.Object3D; axis: 'ry' | 'z'; to: number };

export class FurnitureScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  private controls: OrbitControls;
  private mats = finishMaterials();
  private group = new THREE.Group();
  private dims = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#c8371f' }));
  private hits: THREE.Mesh[] = [];
  private movers: Mover[] = [];
  private outline: THREE.LineSegments;
  private wallMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  private floorMat = new THREE.MeshStandardMaterial({ color: '#a39a8d', roughness: 0.8 });
  private metal = new THREE.MeshStandardMaterial({ color: '#24272a', roughness: 0.38, metalness: 0.7 });
  private glass = new THREE.MeshStandardMaterial({ color: '#cfdcdb', transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.1, depthWrite: false });
  private birch = new THREE.MeshStandardMaterial({ color: '#dcc39b', roughness: 0.7 });
  private ledMat = new THREE.MeshBasicMaterial({ color: '#ffe2b0' });
  private glowMat: THREE.MeshBasicMaterial;
  private sun = new THREE.DirectionalLight('#fff3e2', 2.4);
  private sky = new THREE.HemisphereLight('#ffffff', '#8c8377', 0.7);
  private frame = 0;
  private last = 0;
  private openness = 0;
  private config!: Config;
  private view!: ViewOptions;
  private anchors = { width: new THREE.Vector3(), height: new THREE.Vector3(), depth: new THREE.Vector3() };
  private fitKey = '';
  private goal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private resizer: ResizeObserver;
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private box: HTMLElement, private labels: Labels, private onPick: (cell: number | null) => void) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    box.prepend(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), this.wallMat);
    wall.position.set(0, 10, 0);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = 10;
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(40, 0.07, 0.012), this.wallMat);
    skirting.position.set(0, 0.035, 0.006);
    [wall, floor, skirting].forEach((m) => { m.receiveShadow = true; });

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.012;
    Object.assign(this.sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.8, bottom: -1.6, near: 0.5, far: 11 });
    this.sun.position.set(-2.6, 4.2, 4.6);
    this.sun.target.position.set(0, 0.9, 0);

    this.glowMat = new THREE.MeshBasicMaterial({ map: this.glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#c8371f' }));
    this.outline.visible = false;
    this.scene.add(wall, floor, skirting, this.sun, this.sun.target, this.sky, this.group, this.dims, this.outline);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, {
      enablePan: false, enableDamping: !this.still, dampingFactor: 0.09,
      minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25, minPolarAngle: 0.75, maxPolarAngle: 1.54,
    });
    this.controls.addEventListener('change', () => this.wake());
    this.controls.addEventListener('start', () => { this.goal = null; });

    let down: [number, number] | null = null;
    const el = this.renderer.domElement;
    el.setAttribute('aria-hidden', 'true');
    el.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', (e) => {
      // Отличаем клик по секции от вращения сцены
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) this.onPick(this.pick(e));
      down = null;
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !e.buttons) el.style.cursor = this.pick(e) === null ? 'grab' : 'pointer';
    });
    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(box);
  }

  /** Мягкое пятно света под полкой */
  private glowTexture() {
    const cv = document.createElement('canvas');
    cv.width = 4;
    cv.height = 128;
    const g = cv.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgb(255,196,120)');
    grad.addColorStop(0.35, 'rgb(130,84,40)');
    grad.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  private pick(e: PointerEvent): number | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = ray.intersectObjects(this.hits, false)[0];
    return hit ? (hit.object.userData.cell as number) : null;
  }

  /** Плита с рисунком дерева вдоль длинной стороны, в реальном масштабе */
  private board(w: number, h: number, d: number, mat: THREE.Material, seed = 0, grain?: 'x' | 'y') {
    const geo = new THREE.BoxGeometry(w * U, h * U, d * U);
    const uv = geo.attributes.uv;
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      const [fw, fh] = faces[f];
      const vertical = f >= 4 && grain ? grain === 'y' : fh > fw;
      for (let i = f * 4; i < f * 4 + 4; i++) {
        const a = uv.getX(i) * fw;
        const b = uv.getY(i) * fh;
        uv.setXY(i, (vertical ? b : a) / 120 + seed * 0.37, (vertical ? a : b) / 60 + seed * 0.61);
      }
    }
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  private at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, parent: THREE.Object3D = this.group): T {
    o.position.set(x * U, y * U, z * U);
    parent.add(o);
    return o;
  }

  private handle(kind: Config['handle'], horizontal: boolean, len: number) {
    if (kind === 'push') return null;
    if (kind === 'knob') {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * U, 1 * U, 2.4 * U, 20), this.metal);
      k.rotation.x = Math.PI / 2;
      k.castShadow = true;
      return k;
    }
    const k = new THREE.Mesh(new THREE.BoxGeometry((horizontal ? len : 1) * U, (horizontal ? 1 : len) * U, 2.2 * U), this.metal);
    k.castShadow = true;
    return k;
  }

  setConfig(c: Config, view: ViewOptions) {
    this.config = c;
    this.view = view;
    this.clear();
    const { width: W, depth: D } = c;
    const base = BASE_HEIGHT[c.base];
    // Подвесной корпус висит над полом, высокий — ниже
    const lift = c.base === 'wall' ? Math.max(8, Math.min(75, 190 - c.height)) : 0;
    const y0 = lift + base;
    const H = c.height - base;
    const top = lift + c.height;
    const body = this.mats[c.body];
    const front = this.mats[c.front];
    const cw = cellWidth(c);
    const ch = cellHeight(c);
    const zf = D + 0.2; // плоскость фасадов чуть впереди корпуса

    for (const s of [-1, 1]) this.at(this.board(BOARD, H, D, body, s + 2), s * (W - BOARD) / 2, y0 + H / 2, D / 2);
    this.at(this.board(W - 2 * BOARD, BOARD, D, body, 4), 0, y0 + BOARD / 2, D / 2);
    this.at(this.board(W - 2 * BOARD, BOARD, D, body, 5), 0, top - BOARD / 2, D / 2);
    this.at(this.board(W - 1, H - 1, 0.8, body, 6), 0, y0 + H / 2, 0.6);
    const x0 = -W / 2 + BOARD;
    for (let i = 1; i < c.cols; i++) this.at(this.board(BOARD, H - 2 * BOARD, D - 0.1, body, 7 + i), x0 + i * (cw + BOARD) - BOARD / 2, y0 + H / 2, D / 2);

    if (c.base === 'plinth') this.at(this.board(W - 4, base, D - 5, body, 30), 0, lift + base / 2, D / 2 - 1.5);
    if (c.base === 'legs') {
      const xs = W > 150 ? [-1, 0, 1] : [-1, 1];
      for (const x of xs) for (const z of [6, D - 6]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.5 * U, 0.95 * U, base * U, 18), this.metal);
        leg.castShadow = true;
        this.at(leg, x * (W / 2 - 9), base / 2, z);
      }
    }

    const books: { x: number; y: number; z: number; w: number; h: number; d: number; tilt: number; color: string }[] = [];
    c.cells.forEach((kind, i) => {
      const col = i % c.cols;
      const row = Math.floor(i / c.cols);
      const cx = x0 + col * (cw + BOARD) + cw / 2;
      const cy = top - BOARD - row * (ch + BOARD) - ch / 2;
      const floor = cy - ch / 2;
      if (row < c.rows - 1) this.at(this.board(cw, BOARD, D - 2, body, 40 + i), cx, floor - BOARD / 2, D / 2 + 0.4);

      const hit = new THREE.Mesh(new THREE.BoxGeometry((cw + BOARD) * U, (ch + BOARD) * U, D * U));
      hit.visible = false; // не рисуется, но Raycaster её находит
      hit.userData.cell = i;
      this.at(hit, cx, cy, D / 2);
      this.hits.push(hit);

      if (c.led && (kind === 'open' || kind === 'glass')) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry((cw - 2) * U, 0.5 * U, 0.8 * U), this.ledMat);
        this.at(strip, cx, cy + ch / 2 - 0.3, 3);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(cw * U, ch * U), this.glowMat);
        this.at(glow, cx, cy, 1.15);
      }
      if (view.decor && (kind === 'open' || kind === 'glass')) this.decorate(i, cx, floor, cw, ch, D, books);

      const fh = ch - GAP * 2;
      if (kind === 'door' || kind === 'glass') {
        const n = cw > DOUBLE_DOOR ? 2 : 1;
        const lw = (cw - GAP * (n + 1)) / n;
        for (let k = 0; k < n; k++) {
          const left = n === 2 ? k === 0 : col < c.cols / 2;
          const pivot = new THREE.Group();
          const edge = n === 2 ? (k === 0 ? -cw / 2 + GAP : cw / 2 - GAP) : left ? -cw / 2 + GAP : cw / 2 - GAP;
          this.at(pivot, cx + edge, cy, zf - BOARD);
          const dir = left ? 1 : -1;
          if (kind === 'door') this.at(this.board(lw, fh, BOARD, front, 80 + i + k, 'y'), dir * lw / 2, 0, BOARD / 2, pivot);
          else {
            const pane = new THREE.Mesh(new THREE.BoxGeometry(lw * U, fh * U, 0.6 * U), this.glass);
            this.at(pane, dir * lw / 2, 0, BOARD / 2, pivot);
            for (const [w, h, x, y] of [[lw, 1.6, 0, fh / 2 - 0.8], [lw, 1.6, 0, -fh / 2 + 0.8], [1.6, fh, -lw / 2 + 0.8, 0], [1.6, fh, lw / 2 - 0.8, 0]]) {
              this.at(this.board(w, h, 1.6, this.metal), dir * lw / 2 + x, y, BOARD / 2, pivot);
            }
          }
          const handle = this.handle(c.handle, false, Math.min(16, fh * 0.5));
          if (handle) this.at(handle, dir * (lw - 4), Math.min(fh / 2 - 9, fh * 0.2), BOARD + 1.1, pivot);
          this.movers.push({ obj: pivot, axis: 'ry', to: -dir * 1.75 });
        }
      }
      if (kind === 'drawer') {
        const drawer = new THREE.Group();
        this.at(drawer, cx, cy, 0);
        this.at(this.board(cw - GAP * 2, fh, BOARD, front, 80 + i, 'x'), 0, 0, zf - BOARD / 2, drawer);
        const bw = cw - 4;
        const bh = Math.max(6, Math.min(fh - 5, 22));
        const bd = D - 6;
        const by = -fh / 2 + bh / 2 + 1.5;
        const bz = zf - BOARD - bd / 2;
        this.at(this.board(bw, 1, bd, this.birch), 0, by - bh / 2, bz, drawer);
        for (const s of [-1, 1]) this.at(this.board(1.2, bh, bd, this.birch), s * (bw - 1.2) / 2, by, bz, drawer);
        this.at(this.board(bw, bh, 1.2, this.birch), 0, by, bz - bd / 2 + 0.6, drawer);
        const handle = this.handle(c.handle, true, Math.min(18, cw * 0.4));
        if (handle) this.at(handle, 0, Math.min(fh / 2 - 4, fh * 0.22), zf + 1.1, drawer);
        this.movers.push({ obj: drawer, axis: 'z', to: D * 0.55 * U * (0.55 + 0.45 * ((row + 1) / c.rows)) });
      }
    });
    this.addBooks(books);
    this.placeMovers();
    this.drawDimensions(W, D, lift, top);
    this.setView(view);
    this.fit(lift, top);
  }

  private decorate(i: number, x: number, floor: number, cw: number, ch: number, D: number,
    books: { x: number; y: number; z: number; w: number; h: number; d: number; tilt: number; color: string }[]) {
    const r = rng(i * 97 + 13);
    const kind = r();
    if (kind < 0.62) {
      const n = Math.min(12, 3 + Math.floor(r() * (cw / 6)));
      let px = x - cw / 2 + 2 + (r() < 0.4 ? cw * 0.3 : 0);
      for (let k = 0; k < n; k++) {
        const w = 2 + r() * 2.4;
        const h = Math.min(ch - 3, 17 + r() * 10);
        const d = Math.min(D - 8, 14 + r() * 7);
        if (px + w > x + cw / 2 - 3) break;
        books.push({ x: px + w / 2, y: floor + h / 2, z: D - 8 - d / 2, w, h, d, tilt: 0, color: BOOKS[Math.floor(r() * BOOKS.length)] });
        px += w + 0.15;
      }
    } else if (kind < 0.86) {
      const h = Math.min(ch * 0.72, 15 + r() * 12);
      const p = [[0, 0], [0.26, 0], [0.36, 0.2], [0.38, 0.42], [0.24, 0.72], [0.12, 0.86], [0.16, 1], [0.12, 1], [0.08, 0.86]]
        .map(([a, b]) => new THREE.Vector2(a * h * 0.8 * U, b * h * U));
      const vase = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(p.slice(1)).getPoints(28), 32),
        new THREE.MeshStandardMaterial({ color: ['#d9d2c3', '#3d4b4b', '#a9583f'][Math.floor(r() * 3)], roughness: 0.55, side: THREE.DoubleSide }));
      vase.userData.own = true;
      vase.castShadow = vase.receiveShadow = true;
      this.at(vase, x + (r() - 0.5) * cw * 0.3, floor, D * 0.55);
    }
  }

  private addBooks(list: { x: number; y: number; z: number; w: number; h: number; d: number; color: string }[]) {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(U, U, U), new THREE.MeshStandardMaterial({ roughness: 0.8 }), list.length);
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    list.forEach((b, i) => {
      m.makeScale(b.w, b.h, b.d).setPosition(b.x * U, b.y * U, b.z * U);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.set(b.color));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.own = true;
    this.group.add(mesh);
  }

  private drawDimensions(W: number, D: number, lift: number, top: number) {
    const p: number[] = [];
    const seg = (...v: number[]) => p.push(...v.map((n) => n * U));
    const y = top + 7;
    const x = -W / 2 - 8;
    const xr = W / 2 + 5;
    const t = 2;
    seg(-W / 2, y, D, W / 2, y, D, -W / 2, y - t, D, -W / 2, y + t, D, W / 2, y - t, D, W / 2, y + t, D);
    seg(x, lift, D, x, top, D, x - t, lift, D, x + t, lift, D, x - t, top, D, x + t, top, D);
    seg(xr, top, 0, xr, top, D, xr - t, top, 0, xr + t, top, 0, xr - t, top, D, xr + t, top, D);
    this.dims.geometry.dispose();
    this.dims.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    this.anchors.width.set(0, y * U, D * U);
    this.anchors.height.set(x * U, ((lift + top) / 2) * U, D * U);
    this.anchors.depth.set(xr * U, top * U, (D / 2) * U);
  }

  setView(v: ViewOptions) {
    this.view = v;
    this.wallMat.color.set(v.wall);
    // С подсветкой в комнате вечер: иначе светодиодов не видно
    const evening = this.config.led;
    this.sun.intensity = evening ? 0.5 : 1.75;
    this.sky.intensity = evening ? 0.2 : 0.45;
    this.scene.environmentIntensity = evening ? 0.22 : 0.5;
    this.dims.visible = v.dimensions;
    const hit = v.selected === null ? undefined : this.hits[v.selected];
    this.outline.visible = Boolean(hit);
    if (hit) {
      const g = (hit.geometry as THREE.BoxGeometry).parameters;
      this.outline.position.copy(hit.position).add(new THREE.Vector3(0, 0, 0.012));
      this.outline.scale.set(g.width, g.height, g.depth + 0.012);
    }
    this.wake();
  }

  private placeMovers() {
    const k = this.openness * this.openness * (3 - 2 * this.openness);
    for (const m of this.movers) {
      if (m.axis === 'ry') m.obj.rotation.y = m.to * k;
      else m.obj.position.z = m.to * k;
    }
  }

  /** Подбирает расстояние так, чтобы мебель целиком помещалась в окно */
  private fit(lift: number, top: number, force = false) {
    const c = this.config;
    const key = [c.width, c.height, c.depth, c.base].join();
    if (!force && key === this.fitKey) return;
    const first = !this.fitKey;
    this.fitKey = key;
    const narrow = this.camera.aspect < 1.1; // на телефоне сверху подпись и языки: мебель чуть ниже
    const target = new THREE.Vector3(0, ((lift + top) / 2 + (narrow ? 17 : 2)) * U, c.depth * 0.5 * U);
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const halfW = (c.width / 2 + (narrow ? 22 : 34)) * U;
    const halfH = ((top - lift) / 2 + (narrow ? 36 : 46)) * U;
    const dist = Math.max(halfH / tan, halfW / (tan * this.camera.aspect), 1.7) + c.depth * U * 0.8;
    const dir = first ? new THREE.Vector3(0.36, 0.13, 1) : this.camera.position.clone().sub(this.controls.target);
    const pos = target.clone().add(dir.normalize().multiplyScalar(dist));
    pos.y = Math.max(0.25, pos.y);
    this.controls.minDistance = dist * 0.4;
    this.controls.maxDistance = dist * 1.7;
    this.camera.far = dist * 4 + 10;
    this.camera.updateProjectionMatrix();
    if (first || force || this.still) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.controls.update();
      this.goal = null;
    } else this.goal = { pos, target };
    this.wake();
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.box;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.config) {
      const top = this.anchors.width.y / U - 7;
      this.fit(top - this.config.height, top, true);
    }
    this.wake();
  }

  /** Рисуем только когда что-то меняется — телефон не греется */
  wake() {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000);
    this.last = now;
    let busy = false;
    const want = this.view.opened ? 1 : 0;
    if (this.openness !== want) {
      const step = this.still ? 1 : dt / 0.8;
      this.openness = want ? Math.min(1, this.openness + step) : Math.max(0, this.openness - step);
      this.placeMovers();
      busy = true;
    }
    if (this.goal) {
      const k = 1 - Math.exp(-dt * 7);
      this.camera.position.lerp(this.goal.pos, k);
      this.controls.target.lerp(this.goal.target, k);
      if (this.camera.position.distanceTo(this.goal.pos) < 0.004) this.goal = null;
      busy = true;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
    if (busy) this.wake(); else if (!this.frame) this.last = 0;
  };

  private placeLabels() {
    const { clientWidth: w, clientHeight: h } = this.box;
    const put = (el: HTMLElement, p: THREE.Vector3, show: boolean, dy = 0) => {
      el.style.visibility = show ? 'visible' : 'hidden';
      if (!show) return;
      const v = p.clone().project(this.camera);
      const hw = el.offsetWidth / 2 + 8;
      const hh = el.offsetHeight / 2 + 8;
      const x = Math.min(w - hw, Math.max(hw, (v.x * 0.5 + 0.5) * w));
      const y = Math.min(h - hh, Math.max(hh, (-v.y * 0.5 + 0.5) * h + dy));
      el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
    };
    put(this.labels.width, this.anchors.width, this.view.dimensions);
    put(this.labels.height, this.anchors.height, this.view.dimensions);
    put(this.labels.depth, this.anchors.depth, this.view.dimensions);
    const hit = this.view.selected === null ? undefined : this.hits[this.view.selected];
    if (hit) {
      const g = (hit.geometry as THREE.BoxGeometry).parameters;
      put(this.labels.toolbar, hit.position.clone().add(new THREE.Vector3(0, g.height / 2, g.depth / 2)), true, -34);
    } else this.labels.toolbar.style.visibility = 'hidden';
  }

  /** Снимок без красных линий */
  snapshot(): Promise<Blob | null> {
    const v = this.view;
    this.setView({ ...v, dimensions: false, selected: null });
    this.renderer.render(this.scene, this.camera);
    return new Promise((done) => {
      this.renderer.domElement.toBlob((b) => { this.setView(v); done(b); }, 'image/png');
    });
  }

  private clear() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      if (m.userData.own) (m.material as THREE.Material).dispose();
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    });
    this.group.clear();
    this.hits = [];
    this.movers = [];
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.resizer.disconnect();
    this.controls.dispose();
    this.clear();
    this.renderer.dispose();
  }
}
