import * as THREE from 'three';
import type { Avatar } from '../sim/types';
import { type AvatarModel, buildAvatar, type Pose } from './avatar';

export interface PortraitOptions {
  turn: number;
  pose: Pose;
  time: number;
}

export interface Portraits {
  draw(look: Avatar, canvas: HTMLCanvasElement, options: PortraitOptions): void;
}

const KEEP = 8;

/** Draws single characters into menu pictures, with one small renderer for all of them. */
export class PortraitStudio implements Portraits {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20);
  private readonly models = new Map<string, AvatarModel>();

  constructor() {
    const sun = new THREE.DirectionalLight('#fff4d9', 2.2);
    sun.position.set(-2, 4, 5);
    this.scene.add(sun, new THREE.HemisphereLight('#ffffff', '#d8e8c8', 1.8));
    this.camera.position.set(0, 1.25, 4.6);
    this.camera.lookAt(0, 0.85, 0);
  }

  draw(look: Avatar, canvas: HTMLCanvasElement, { turn, pose, time }: PortraitOptions): void {
    this.renderer ??= new THREE.WebGLRenderer({ alpha: true, antialias: true });
    const model = this.model(look);
    model.setPose(pose, time);
    model.root.rotation.y = turn;
    this.scene.add(model.root);
    this.renderer.setSize(canvas.width, canvas.height, false);
    this.camera.aspect = canvas.width / canvas.height;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    this.scene.remove(model.root);
    const context = canvas.getContext('2d')!;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(this.renderer.domElement, 0, 0);
  }

  private model(look: Avatar): AvatarModel {
    const key = JSON.stringify(look);
    const model = this.models.get(key) ?? buildAvatar(look);
    this.models.delete(key);
    this.models.set(key, model);
    if (this.models.size > KEEP) {
      const [oldest, unused] = this.models.entries().next().value!;
      unused.dispose();
      this.models.delete(oldest);
    }
    return model;
  }
}
