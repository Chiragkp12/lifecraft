import * as THREE from "three";

export interface GameEntity {
  id: string;
  mesh: THREE.Object3D;
  update?: (dt: number) => void;
}

export class GameEngine {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  clock: THREE.Clock;
  entities: Map<string, GameEntity> = new Map();

  // Lighting
  sunLight: THREE.DirectionalLight;
  ambientLight: THREE.AmbientLight;
  hemisphereLight: THREE.HemisphereLight;

  // Player
  playerMesh: THREE.Group | null = null;
  playerPosition = new THREE.Vector3(0, 0, 0);
  playerRotation = 0;
  moveSpeed = 15;
  rotateSpeed = 3;

  // Camera
  cameraOffset = new THREE.Vector3(0, 12, 18);
  cameraTarget = new THREE.Vector3();

  // World
  worldSize = 500;
  timeOfDay = 12;

  // Weather particles
  weatherParticles: THREE.Points | null = null;
  currentWeather = "clear";
  weatherIntensity = 0;

  // Input
  keys: Set<string> = new Set();
  mouseX = 0;
  mouseY = 0;

  // Terrain
  terrain: THREE.Mesh | null = null;

  private animationId = 0;
  private onUpdate: ((dt: number) => void) | null = null;
  private container: HTMLElement | null = null;

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.clock = new THREE.Clock();

    // Renderer setup
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    // Lighting
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
    this.sunLight.position.set(100, 100, 50);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 500;
    this.sunLight.shadow.camera.left = -100;
    this.sunLight.shadow.camera.right = 100;
    this.sunLight.shadow.camera.top = 100;
    this.sunLight.shadow.camera.bottom = -100;
    this.scene.add(this.sunLight);

    this.ambientLight = new THREE.AmbientLight(0x404060, 0.4);
    this.scene.add(this.ambientLight);

    this.hemisphereLight = new THREE.HemisphereLight(0x87CEEB, 0x362D15, 0.5);
    this.scene.add(this.hemisphereLight);

    // Fog
    this.scene.fog = new THREE.FogExp2(0x87CEEB, 0.002);

    // Input handlers
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onResize = this._onResize.bind(this);
  }

  init(container: HTMLElement, onUpdate?: (dt: number) => void) {
    this.container = container;
    this.onUpdate = onUpdate || null;
    const w = container.clientWidth;
    const h = container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    container.appendChild(this.renderer.domElement);

    this._buildTerrain();
    this._buildSkybox();
    this._buildWater();
    this._buildTrees();
    this._createPlayer();

    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("resize", this._onResize);

    this._animate();
  }

  destroy() {
    cancelAnimationFrame(this.animationId);
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("resize", this._onResize);
    this.renderer.dispose();
    if (this.container && this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private _animate() {
    this.animationId = requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);

    this._updatePlayer(dt);
    this._updateCamera(dt);
    this._updateDayNight();
    this._updateWeather(dt);

    // Update all entities
    this.entities.forEach((e) => e.update?.(dt));
    this.onUpdate?.(dt);

    this.renderer.render(this.scene, this.camera);
  }

  // ---- Terrain ----
  private _buildTerrain() {
    const size = this.worldSize * 2;
    const segments = 128;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    // Procedural height
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h =
        Math.sin(x * 0.02) * 2 +
        Math.cos(z * 0.03) * 1.5 +
        Math.sin((x + z) * 0.01) * 4 +
        Math.sin(x * 0.005) * 8;
      pos.setY(i, Math.max(h, -0.5));
    }
    geo.computeVertexNormals();

    // Vertex colors for terrain
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y < 0) {
        colors[i * 3] = 0.76; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 0.5; // sand
      } else if (y < 3) {
        colors[i * 3] = 0.2; colors[i * 3 + 1] = 0.6; colors[i * 3 + 2] = 0.15; // grass
      } else if (y < 7) {
        colors[i * 3] = 0.15; colors[i * 3 + 1] = 0.45; colors[i * 3 + 2] = 0.1; // dark grass
      } else {
        colors[i * 3] = 0.5; colors[i * 3 + 1] = 0.5; colors[i * 3 + 2] = 0.5; // rock
      }
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.terrain = new THREE.Mesh(geo, mat);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
  }

  getTerrainHeight(x: number, z: number): number {
    const h =
      Math.sin(x * 0.02) * 2 +
      Math.cos(z * 0.03) * 1.5 +
      Math.sin((x + z) * 0.01) * 4 +
      Math.sin(x * 0.005) * 8;
    return Math.max(h, -0.5);
  }

  private _buildSkybox() {
    const skyGeo = new THREE.SphereGeometry(900, 32, 32);
    const skyMat = new THREE.MeshBasicMaterial({
      color: 0x87CEEB,
      side: THREE.BackSide,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.name = "sky";
    this.scene.add(sky);
  }

  private _buildWater() {
    const waterGeo = new THREE.PlaneGeometry(this.worldSize * 4, this.worldSize * 4);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhongMaterial({
      color: 0x0077be,
      transparent: true,
      opacity: 0.6,
      shininess: 100,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = -1;
    water.receiveShadow = true;
    this.scene.add(water);
  }

  private _buildTrees() {
    const treeCount = 200;
    for (let i = 0; i < treeCount; i++) {
      const x = (Math.random() - 0.5) * this.worldSize * 1.5;
      const z = (Math.random() - 0.5) * this.worldSize * 1.5;
      const h = this.getTerrainHeight(x, z);
      if (h < 0.5 || h > 8) continue;

      // Skip near center (player spawn)
      if (Math.abs(x) < 15 && Math.abs(z) < 15) continue;

      const tree = this._createTree();
      tree.position.set(x, h, z);
      tree.scale.setScalar(0.8 + Math.random() * 0.6);
      this.scene.add(tree);
    }
  }

  private _createTree(): THREE.Group {
    const tree = new THREE.Group();

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 3, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    tree.add(trunk);

    // Foliage (cone)
    const foliageGeo = new THREE.ConeGeometry(2.5, 5, 7);
    const foliageMat = new THREE.MeshLambertMaterial({ color: 0x228B22 });
    const foliage = new THREE.Mesh(foliageGeo, foliageMat);
    foliage.position.y = 5;
    foliage.castShadow = true;
    tree.add(foliage);

    return tree;
  }

  // ---- Player ----
  private _createPlayer() {
    const group = new THREE.Group();

    // Body
    const bodyGeo = new THREE.BoxGeometry(1, 1.5, 0.6);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x4169E1 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.25;
    body.castShadow = true;
    group.add(body);

    // Head
    const headGeo = new THREE.SphereGeometry(0.4, 8, 8);
    const headMat = new THREE.MeshLambertMaterial({ color: 0xFFDBB5 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.3;
    head.castShadow = true;
    group.add(head);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.3, 1, 0.3);
    const armMat = new THREE.MeshLambertMaterial({ color: 0x4169E1 });
    const leftArm = new THREE.Mesh(armGeo, armMat);
    leftArm.position.set(-0.8, 1.2, 0);
    group.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, armMat);
    rightArm.position.set(0.8, 1.2, 0);
    group.add(rightArm);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.35, 1, 0.35);
    const legMat = new THREE.MeshLambertMaterial({ color: 0x333355 });
    const leftLeg = new THREE.Mesh(legGeo, legMat);
    leftLeg.position.set(-0.25, 0.25, 0);
    group.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, legMat);
    rightLeg.position.set(0.25, 0.25, 0);
    group.add(rightLeg);

    this.playerMesh = group;
    this.scene.add(group);
  }

  private _updatePlayer(dt: number) {
    if (!this.playerMesh) return;

    let moveX = 0;
    let moveZ = 0;
    let rotate = 0;

    if (this.keys.has("w") || this.keys.has("arrowup")) moveZ -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) moveZ += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) rotate += 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) rotate -= 1;
    if (this.keys.has("q")) moveX -= 1;
    if (this.keys.has("e")) moveX += 1;

    // Sprint
    const speed = this.keys.has("shift") ? this.moveSpeed * 1.8 : this.moveSpeed;

    this.playerRotation += rotate * this.rotateSpeed * dt;

    const forward = new THREE.Vector3(
      -Math.sin(this.playerRotation),
      0,
      -Math.cos(this.playerRotation)
    );
    const right = new THREE.Vector3(
      Math.cos(this.playerRotation),
      0,
      -Math.sin(this.playerRotation)
    );

    this.playerPosition.addScaledVector(forward, moveZ * speed * dt);
    this.playerPosition.addScaledVector(right, moveX * speed * dt);

    // Clamp to world bounds
    const limit = this.worldSize;
    this.playerPosition.x = Math.max(-limit, Math.min(limit, this.playerPosition.x));
    this.playerPosition.z = Math.max(-limit, Math.min(limit, this.playerPosition.z));

    // Snap to terrain
    const terrainY = this.getTerrainHeight(this.playerPosition.x, this.playerPosition.z);
    this.playerPosition.y = Math.max(terrainY, 0);

    this.playerMesh.position.copy(this.playerPosition);
    this.playerMesh.rotation.y = this.playerRotation;
  }

  private _updateCamera(dt: number) {
    const offset = this.cameraOffset.clone().applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.playerRotation
    );
    const targetPos = this.playerPosition.clone().add(offset);
    this.camera.position.lerp(targetPos, 5 * dt);

    this.cameraTarget.copy(this.playerPosition);
    this.cameraTarget.y += 2;
    this.camera.lookAt(this.cameraTarget);
  }

  // ---- Day/Night ----
  setTimeOfDay(t: number) {
    this.timeOfDay = t;
  }

  private _updateDayNight() {
    const t = this.timeOfDay;
    const sunAngle = ((t - 6) / 24) * Math.PI * 2;
    this.sunLight.position.set(
      Math.cos(sunAngle) * 200,
      Math.sin(sunAngle) * 200,
      50
    );

    // Sky color
    const sky = this.scene.getObjectByName("sky") as THREE.Mesh | undefined;
    let skyColor: THREE.Color;
    let fogColor: THREE.Color;
    let sunIntensity: number;
    let ambientIntensity: number;

    if (t >= 6 && t < 8) {
      // Sunrise
      const f = (t - 6) / 2;
      skyColor = new THREE.Color(0xFF6B35).lerp(new THREE.Color(0x87CEEB), f);
      fogColor = skyColor.clone();
      sunIntensity = 0.5 + f;
      ambientIntensity = 0.2 + f * 0.3;
    } else if (t >= 8 && t < 17) {
      // Daytime
      skyColor = new THREE.Color(0x87CEEB);
      fogColor = skyColor.clone();
      sunIntensity = 1.5;
      ambientIntensity = 0.5;
    } else if (t >= 17 && t < 20) {
      // Sunset
      const f = (t - 17) / 3;
      skyColor = new THREE.Color(0x87CEEB).lerp(new THREE.Color(0xFF4500), f);
      fogColor = skyColor.clone();
      sunIntensity = 1.5 - f;
      ambientIntensity = 0.5 - f * 0.3;
    } else {
      // Night
      skyColor = new THREE.Color(0x0a0a2e);
      fogColor = skyColor.clone();
      sunIntensity = 0.1;
      ambientIntensity = 0.15;
    }

    if (sky) {
      (sky.material as THREE.MeshBasicMaterial).color.copy(skyColor);
    }
    (this.scene.fog as THREE.FogExp2).color.copy(fogColor);
    this.renderer.setClearColor(fogColor);
    this.sunLight.intensity = sunIntensity;
    this.ambientLight.intensity = ambientIntensity;
  }

  // ---- Weather ----
  setWeather(weather: string, intensity: number) {
    if (weather === this.currentWeather && Math.abs(intensity - this.weatherIntensity) < 0.1) return;
    this.currentWeather = weather;
    this.weatherIntensity = intensity;

    // Remove old particles
    if (this.weatherParticles) {
      this.scene.remove(this.weatherParticles);
      this.weatherParticles = null;
    }

    if (weather === "clear" || weather === "cloudy") return;

    const count = Math.floor(intensity * 3000);
    const positions = new Float32Array(count * 3);
    const range = 100;

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * range;
      positions[i * 3 + 1] = Math.random() * 50;
      positions[i * 3 + 2] = (Math.random() - 0.5) * range;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    let color = 0xaaaacc;
    let size = 0.15;
    if (weather === "rain") { color = 0x6688cc; size = 0.1; }
    if (weather === "snow") { color = 0xffffff; size = 0.25; }
    if (weather === "storm") { color = 0x4466aa; size = 0.12; }

    const mat = new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.6,
    });

    this.weatherParticles = new THREE.Points(geo, mat);
    this.scene.add(this.weatherParticles);

    // Adjust fog for weather
    if (weather === "fog") {
      (this.scene.fog as THREE.FogExp2).density = 0.008 + intensity * 0.01;
    } else if (weather === "storm") {
      (this.scene.fog as THREE.FogExp2).density = 0.004 + intensity * 0.005;
    } else {
      (this.scene.fog as THREE.FogExp2).density = 0.002;
    }
  }

  private _updateWeather(dt: number) {
    if (!this.weatherParticles) return;

    const pos = this.weatherParticles.geometry.attributes.position;
    const speed = this.currentWeather === "snow" ? 5 : 20;
    const windX = this.currentWeather === "storm" ? 10 : 0;

    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - speed * dt;
      let x = pos.getX(i) + windX * dt;
      if (y < 0) {
        y = 50;
        x = (Math.random() - 0.5) * 100;
        pos.setZ(i, (Math.random() - 0.5) * 100);
      }
      pos.setX(i, x);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    // Keep centered on player
    this.weatherParticles.position.x = this.playerPosition.x;
    this.weatherParticles.position.z = this.playerPosition.z;
  }

  // ---- Entities (NPCs, other players, buildings) ----
  addEntity(id: string, mesh: THREE.Object3D, update?: (dt: number) => void) {
    this.entities.set(id, { id, mesh, update });
    this.scene.add(mesh);
  }

  removeEntity(id: string) {
    const entity = this.entities.get(id);
    if (entity) {
      this.scene.remove(entity.mesh);
      this.entities.delete(id);
    }
  }

  getEntity(id: string): GameEntity | undefined {
    return this.entities.get(id);
  }

  createNPCMesh(npcType: string): THREE.Group {
    const group = new THREE.Group();
    let bodyColor = 0x00aa00;
    let headColor = 0xFFDBB5;
    let scale = 1;

    switch (npcType) {
      case "merchant": bodyColor = 0xDAA520; break;
      case "quest_giver": bodyColor = 0x9370DB; break;
      case "guard": bodyColor = 0x708090; scale = 1.2; break;
      case "enemy": bodyColor = 0xCC0000; headColor = 0x880000; break;
    }

    const bodyGeo = new THREE.BoxGeometry(0.9, 1.3, 0.5);
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: bodyColor }));
    body.position.y = 1.15;
    body.castShadow = true;
    group.add(body);

    const headGeo = new THREE.SphereGeometry(0.35, 8, 8);
    const head = new THREE.Mesh(headGeo, new THREE.MeshLambertMaterial({ color: headColor }));
    head.position.y = 2.1;
    group.add(head);

    // Health bar background
    const barBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.15),
      new THREE.MeshBasicMaterial({ color: 0x333333, side: THREE.DoubleSide })
    );
    barBg.position.y = 2.8;
    barBg.name = "healthBarBg";
    group.add(barBg);

    // Health bar
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.12),
      new THREE.MeshBasicMaterial({ color: npcType === "enemy" ? 0xff0000 : 0x00ff00, side: THREE.DoubleSide })
    );
    bar.position.y = 2.8;
    bar.position.z = 0.01;
    bar.name = "healthBar";
    group.add(bar);

    group.scale.setScalar(scale);
    return group;
  }

  createBuildingMesh(buildingType: string, sizeX: number, sizeZ: number): THREE.Group {
    const group = new THREE.Group();

    let color = 0x8B7355;
    let height = 3;

    switch (buildingType) {
      case "residential": color = 0xDEB887; height = 5; break;
      case "resource": color = 0x8B4513; height = 2.5; break;
      case "military": color = 0x696969; height = 4; break;
      case "commercial": color = 0xDAA520; height = 3.5; break;
      case "decoration": color = 0xB0C4DE; height = 2; break;
    }

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(sizeX * 2, height, sizeZ * 2),
      new THREE.MeshLambertMaterial({ color })
    );
    base.position.y = height / 2;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // Roof
    const roofGeo = new THREE.ConeGeometry(Math.max(sizeX, sizeZ) * 1.5, 2, 4);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshLambertMaterial({ color: 0x8B0000 }));
    roof.position.y = height + 1;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    return group;
  }

  createOtherPlayerMesh(_username: string): THREE.Group {
    const group = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(0.9, 1.4, 0.5);
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: 0x22AA22 }));
    body.position.y = 1.2;
    body.castShadow = true;
    group.add(body);

    const headGeo = new THREE.SphereGeometry(0.35, 8, 8);
    const head = new THREE.Mesh(headGeo, new THREE.MeshLambertMaterial({ color: 0xFFDBB5 }));
    head.position.y = 2.2;
    group.add(head);

    return group;
  }

  // ---- Input ----
  private _onKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.key.toLowerCase());
  }

  private _onKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.key.toLowerCase());
  }

  private _onResize() {
    if (!this.container) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}
