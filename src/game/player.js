// First-person player: pointer-lock mouse look, WASD walking with
// collisions, head bob, footsteps and a flashlight with a dying battery.

import * as THREE from 'three';

export class Player {
  constructor(game) {
    this.game = game;
    this.cam = game.camera;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.height = 1.6;
    this.radius = 0.28;
    this.keys = {};
    this.enabled = false;
    this.bob = 0;
    this.stepTimer = 0;
    this.sens = 0.0022;
    this.speed = 1.55;

    addEventListener('keydown', (e) => { this.keys[e.code] = true; if (e.code === 'KeyF' && this.enabled) this.toggleLight(); });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled || document.pointerLockElement !== game.canvas) return;
      this.yaw -= e.movementX * this.sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * this.sens, -1.3, 1.3);
    });

    // Flashlight: a spot light following the camera, plus the CC0 torch model in view.
    this.flash = new THREE.SpotLight(0xfff1d6, 14, 16, 0.42, 0.55, 1.6);
    this.flash.castShadow = true;
    this.flash.shadow.mapSize.set(1024, 1024);
    this.flash.shadow.camera.near = 0.1;
    this.flash.shadow.bias = -0.0008;
    this.flash.position.set(0.18, -0.15, 0);
    this.flashTarget = new THREE.Object3D();
    this.flashTarget.position.set(0.05, -0.1, -3);
    this.cam.add(this.flash, this.flashTarget);
    this.flash.target = this.flashTarget;
    this.torch = game.assets.model('vintage_flashlight', 0.075);
    this.torch.position.set(0.17, -0.19, -0.3);
    this.torch.rotation.set(0.12, Math.PI + 0.12, 0);
    this.torch.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    this.cam.add(this.torch);
    this.lightOn = true;
    this.battery = 1;
    this.flickerT = 0;
  }

  toggleLight() { this.lightOn = !this.lightOn; this.game.sound.clack(); }

  place(v, yaw = -Math.PI / 2) {
    this.pos.copy(v);
    this.yaw = yaw;
    this.pitch = 0;
    this.apply();
  }

  // Look at a point (used by cutscenes and duels).
  lookAt(p) {
    const d = new THREE.Vector3().subVectors(p, this.cam.position);
    this.yaw = Math.atan2(-d.x, -d.z);
    this.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  }

  apply(bobY = 0) {
    this.cam.position.set(this.pos.x, this.pos.y + this.height + bobY, this.pos.z);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  collide(next) {
    const r = this.radius;
    for (const c of this.game.floor?.colliders ?? []) {
      if (!c.on) continue;
      const cx = THREE.MathUtils.clamp(next.x, c.x0, c.x1);
      const cz = THREE.MathUtils.clamp(next.z, c.z0, c.z1);
      const dx = next.x - cx, dz = next.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.sqrt(d2) || 0.0001;
        if (d2 === 0) { next.x += r; continue; }
        next.x = cx + (dx / d) * r;
        next.z = cz + (dz / d) * r;
      }
    }
  }

  update(dt, ghostNear = 0) {
    // Flashlight flickers when a ghost is near.
    this.flickerT -= dt;
    let fi = this.lightOn && !this.game.inDuel ? 14 : 0;
    if (this.lightOn && ghostNear > 0 && Math.random() < ghostNear * dt * 6) this.flickerT = 0.08 + Math.random() * 0.2;
    if (this.flickerT > 0) fi *= Math.random() * 0.3;
    this.flash.intensity = fi;
    this.torch.visible = !!this.game.playing && !this.game.inDuel && !this.game.cutscene;
    if (!this.game.playing) this.flash.intensity = 0;

    if (!this.enabled) { if (this.game.playing && !this.game.cutscene && !this.game.inDuel) this.apply(); return; }
    const k = this.keys;
    const f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const s = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    const moving = f || s;
    const sp = this.speed * (k.ShiftLeft || k.ShiftRight ? 1.7 : 1);
    const dir = new THREE.Vector3(s, 0, -f);
    if (moving) dir.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).multiplyScalar(sp * dt);
    const next = this.pos.clone().add(dir);
    this.collide(next);
    this.pos.copy(next);
    if (moving) {
      this.bob += dt * sp * 5.2;
      this.stepTimer -= dt * sp;
      if (this.stepTimer <= 0) { this.stepTimer = 0.95; this.game.sound.step(this.game.surface?.(this.pos) ?? 'concrete'); }
    } else this.bob *= 0.9;
    this.apply(Math.sin(this.bob) * 0.035);
  }
}
