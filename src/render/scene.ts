import * as THREE from 'three';
import { PLACES } from '../data/layout';
import type { DrawTarget } from '../game';
import type { GameEvent } from '../sim/step';
import { ROOM_FRONT } from '../data/house';
import { WOODS } from '../data/forest';
import { HALLS, SLOPE } from '../data/mountains';
import { hallAt } from '../sim/mountains';
import { regionOf, type Region } from '../sim/regions';
import type { Slot, World } from '../sim/types';
import { AnimalView } from './animals';
import { FARM_X, PLOT_WIDTH, PLOTS, plotX } from '../data/farms';
import { dwellingAt } from '../data/house';
import { plotAt } from '../sim/farms';
import { FieldView } from './crops';
import { FarmView } from './farms';
import { DecorationView } from './decorations';
import { daylight } from './daylight';
import { SAND } from '../data/beach';
import { VALLEY } from '../data/snow';
import { LAND } from '../data/island';
import { BeachView } from './beach';
import { Effects, NEW_HOMES } from './effects';
import { FestivalView } from './festivals';
import { FlowerView } from './flowers';
import { ForestView } from './forest';
import { MountainView } from './mountains';
import { InsectView } from './insects';
import { IslandView } from './island';
import { SnowView } from './snow';
import { FishingView } from './fishing';
import { HouseView } from './house';
import { type InteriorId, INTERIORS } from '../data/interiors';
import { MuseumView, SchoolView } from './interiors';
import { shopViews } from './shops';
import { People } from './people';
import { seasonOf } from '../sim/seasons';
import { WeatherView } from './weather';
import { graphicsCard, QUALITY, type Quality } from './quality';
import { Props, setHidden } from './props';
import { type View, viewports } from './views';

const CAMERA_OFFSET = new THREE.Vector3(0, 7.6, 8);
const INDOOR_OFFSET = new THREE.Vector3(0, 6, 6.8);
/** Indoors the view stays near the back wall, where there is something to see. */
const INDOOR_FRONT = 0.8;
const FAR = 1000;
const DUSK = new THREE.Color('#3d3350');
/** How long everybody looks at the new neighbour. */
const GLANCE_SECONDS = 5;
const SUN = new THREE.Vector3(-14, 26, 16);
const SUNNY = { village: new THREE.Vector3(), beach: new THREE.Vector3((SAND.x0 + SAND.x1) / 2, 0, 0), forest: new THREE.Vector3((WOODS.x0 + WOODS.x1) / 2, 0, -1), mountains: new THREE.Vector3((SLOPE.x0 + SLOPE.x1) / 2, 0, -1), snow: new THREE.Vector3((VALLEY.x0 + VALLEY.x1) / 2, 0, -1), island: new THREE.Vector3((LAND.x0 + LAND.x1) / 2, 0, -1), farms: new THREE.Vector3(FARM_X, 0, 0) };
const GROUND = { village: '#9ac47a', farms: '#9ac47a', house: '#e8c9a8', farmhouse: '#e8c9a8', beach: '#f1dfb4', forest: '#7fb868', mountains: '#a5b08c', cave: '#8a7690', snow: '#dbe8f5', sledge: '#dbe8f5', island: '#d9dfa0', reef: '#5fb0b8', museum: '#e8d9c4', school: '#e8c9a8', shop: '#e8d3b0', bakery: '#f0cfa0', flowerShop: '#eed9d0', workshop: '#cfc4ba' };
/** On a sledge you look where you are going. */
const AHEAD = 2.8;
/** In the cave the view stays between the walls. */
const CAVE_REACH = { side: 5, front: 2 };
const CAVE_DARK = new THREE.Color('#2a2438');
const SEA_BLUE = new THREE.Color('#1f86b4');
/** How far you can see, in air and in water. */
const HAZE = { air: [26, 60], water: [12, 38] } as const;
const PICTURE = { width: 320, height: 180 };

const isInside = (region: Region): region is 'house' | 'farmhouse' | InteriorId => region === 'house' || region === 'farmhouse' || region in INTERIORS;

/** Draws the village, once for each player. Only reads the world. */
export class VillageScene implements DrawTarget {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly people = new People();
  private readonly effects = new Effects();
  private glanceLeft = 0;
  private quality: Quality = 2;
  private world: World | null = null;
  private readonly field = new FieldView();
  private readonly animals = new AnimalView();
  private readonly decorations = new DecorationView();
  private readonly props = new Props();
  private readonly weather = new WeatherView();
  private readonly festivals = new FestivalView();
  /** Holds the festival things, so they show in the village only. */
  private readonly partyGround = new THREE.Group().add(this.festivals.group);
  private readonly house = new HouseView();
  private readonly farms = new FarmView();
  private readonly farmhouses = Array.from({ length: PLOTS }, (_, plot) => new HouseView(plot + 1));
  private readonly museum = new MuseumView();
  private readonly school = new SchoolView();
  private readonly shops = shopViews();
  private light = { sky: new THREE.Color(), sun: 1, hemisphere: 1, color: new THREE.Color() };
  private readonly beach = new BeachView();
  private readonly forest = new ForestView();
  private readonly mountains = new MountainView();
  private readonly snow = new SnowView();
  private readonly island = new IslandView();
  private readonly insects = new InsectView();
  private readonly fishing = new FishingView();
  private readonly flowers = new FlowerView();
  /** Whose shadows are drawn now; views of the same place share them. */
  private shadowsOf: string | null = null;
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2.4);
  private readonly sky = new THREE.HemisphereLight('#ffffff', '#9ac47a', 1.6);
  private readonly cameras = [0, 1].map(() => new THREE.PerspectiveCamera(45, 1, 0.5, 90));
  private readonly focus = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly started = [false, false];
  private readonly pictureCamera = new THREE.PerspectiveCamera(42, PICTURE.width / PICTURE.height, 0.5, 90);
  private views = new Map<Slot, View>();
  private width = 1;
  private height = 1;
  private time = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;
    this.sun.position.copy(SUN);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.fog = new THREE.Fog('#a8e0f7', ...HAZE.air);
    this.scene.add(this.sun, this.sun.target, this.sky, this.props.group, this.weather.group, this.partyGround, this.farms.group, ...this.farmhouses.map((house) => house.group), this.house.group, this.museum.group, this.school.group, ...Object.values(this.shops).map((shop) => shop.group), this.beach.group, this.forest.group, this.mountains.slope, this.mountains.cave, this.snow.valley, this.snow.hill, this.island.island, this.island.reef, this.insects.group, this.fishing.group, this.flowers.group, this.field.group, this.animals.group, this.decorations.group, this.people.group, this.effects.mesh);
    this.pictureCamera.position.set(-2, 11, 13);
    this.pictureCamera.lookAt(-2, 0, -2);
  }

  onEvent(event: GameEvent): void {
    this.people.onEvent(event);
    this.animals.onEvent(event);
    this.island.onEvent(event);
    if (this.world) this.effects.onEvent(event, this.world);
    if (event.type === 'rocket' || event.type === 'allEggs' || event.type === 'soupEaten') this.people.everyVillager('cheer', 1.6);
    if (event.type === 'villagerArrived') {
      this.celebrating = true;
      const { x, z } = NEW_HOMES[event.id];
      this.newHome = new THREE.Vector3(x, 0, z);
    }
  }

  everyoneWaves(): void {
    this.people.everyVillager('wave', 3);
  }

  get graphicsCard(): string {
    return graphicsCard(this.renderer.getContext());
  }

  get contextLost(): boolean {
    return this.renderer.getContext().isContextLost();
  }

  setQuality(quality: Quality): void {
    this.quality = quality;
    const { shadows } = QUALITY[quality];
    this.sun.castShadow = shadows > 0;
    if (shadows > 0) this.sun.shadow.mapSize.set(shadows, shadows);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.width = 0;
  }

  update(world: World, seconds: number): void {
    this.time += seconds;
    this.world = world;
    const light = daylight(world.clock);
    this.light = { sky: light.sky, color: light.sun, sun: 2.4 * light.strength, hemisphere: 1.6 * light.strength + 0.15 };
    this.house.update(world, light.sky, light.lamps);
    this.farms.update(world, light.lamps);
    // Only a house with somebody in it needs to be ready.
    for (const plot of new Set(world.players.filter((p) => regionOf(p.x) === 'farmhouse').map((p) => plotAt(p.x)!))) if (world.farms[plot]) this.farmhouses[plot]!.update(world, light.sky, light.lamps);
    this.museum.update(world, this.time);
    this.school.update(world);
    for (const shop of Object.values(this.shops)) shop.update(world, this.time);
    this.props.update(world, this.time, light.lamps);
    this.weather.update(world, this.time);
    this.festivals.update(world, this.time, light.lamps);
    this.field.update(world, this.time);
    this.animals.update(world, this.time, seconds);
    this.decorations.update(world, this.time, light.lamps);
    this.people.update(world, this.time, seconds);
    this.beach.update(world, this.time);
    this.forest.update(world, this.time);
    this.mountains.update(world, this.time);
    this.snow.update(world, this.time, light.lamps ? 1 : 0, (slot) => this.people.position(`player${slot}`));
    this.island.update(world, this.time, seconds, (slot) => this.people.position(`player${slot}`));
    this.insects.update(world, this.time, seconds);
    this.flowers.update(world, this.time);
    this.fishing.update(world, (slot) => this.people.rodTip(slot), this.time);
    if (this.celebrating) {
      // The newcomer exists only now, after the characters were updated.
      this.celebrating = false;
      this.glanceLeft = GLANCE_SECONDS;
      this.people.everyVillager('cheer', 9);
    }
    this.glanceLeft = Math.max(0, this.glanceLeft - seconds);
    this.effects.update(seconds);
    for (const slot of [0, 1] as Slot[]) this.follow(slot, seconds);
  }

  private celebrating = false;
  private newHome = new THREE.Vector3();

  private follow(slot: Slot, seconds: number): void {
    const player = this.people.position(`player${slot}`);
    const region = player ? regionOf(player.x) : 'village';
    const inside = isInside(region);
    const target = player && this.glanceLeft > 0 && region === 'village' ? this.newHome : region === 'sledge' ? player!.clone().setZ(player!.z - AHEAD) : player;
    const focus = this.focus[slot]!;
    if (!target) {
      // Still choosing a character: look at the place where players appear.
      const { x, z } = slot === 0 ? PLACES.spawn0 : PLACES.spawn1;
      focus.set(x, 0, z);
      this.started[slot] = false;
    } else if (this.started[slot] && regionOf(focus.x) === region && !(region === 'cave' && hallAt(focus.x) !== hallAt(target.x))) focus.lerp(target, 1 - Math.exp(-7 * seconds));
    else focus.copy(target);
    this.started[slot] = target !== null;
    const camera = this.cameras[slot]!;
    if (inside) focus.z = Math.min(focus.z, INDOOR_FRONT);
    if (region === 'cave') {
      const { middle } = HALLS[hallAt(focus.x)]!;
      focus.x = Math.max(middle - CAVE_REACH.side, Math.min(focus.x, middle + CAVE_REACH.side));
      focus.z = Math.min(focus.z, CAVE_REACH.front);
    }
    camera.position.copy(focus).add(inside ? INDOOR_OFFSET : CAMERA_OFFSET);
    camera.lookAt(focus.x, 0.6, focus.z);
  }

  /** Draws the given players' views, or the whole village when nobody has joined. */
  draw(slots: Slot[]): void {
    this.fitCanvas();
    this.renderer.info.reset();
    this.shadowsOf = null;
    this.views.clear();
    if (slots.length === 0) {
      this.pictureCamera.aspect = this.width / this.height;
      this.pictureCamera.updateProjectionMatrix();
      this.render(this.pictureCamera, { x: 0, y: 0, width: this.width, height: this.height }, null);
      return;
    }
    const areas = viewports(slots.length === 2 ? 2 : 1, this.width, this.height);
    slots.forEach((slot, i) => {
      const view = areas[i]!;
      const camera = this.cameras[slot]!;
      camera.aspect = view.width / view.height;
      camera.fov = camera.aspect < 1.2 ? 52 : 45;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      this.views.set(slot, view);
      this.snow.showStars(slot);
      this.render(camera, view, this.people.position(`player${slot}`));
    });
  }

  /** The places are far apart, so each view draws only one of them, in its own light. */
  private show(region: Region, x: number): void {
    const inside = isInside(region);
    const cave = region === 'cave';
    const under = region === 'reef';
    const house = region === 'house' ? this.house : region === 'farmhouse' ? this.farmhouses[dwellingAt(x) - 1]! : null;
    for (const each of [this.house, ...this.farmhouses]) each.group.visible = each === house;
    this.farms.group.visible = region === 'farms';
    this.museum.group.visible = region === 'museum';
    this.school.group.visible = region === 'school';
    for (const [place, shop] of Object.entries(this.shops)) shop.group.visible = region === place;
    this.beach.group.visible = region === 'beach';
    this.forest.group.visible = region === 'forest';
    this.mountains.slope.visible = region === 'mountains';
    this.mountains.cave.visible = cave;
    if (cave) this.mountains.showHall(x);
    this.snow.valley.visible = region === 'snow';
    this.snow.hill.visible = region === 'sledge';
    this.island.island.visible = region === 'island';
    this.island.reef.visible = under;
    this.insects.show(region);
    this.props.group.visible = this.partyGround.visible = region === 'village';
    this.weather.group.visible = this.field.group.visible = this.flowers.group.visible = region === 'village' || region === 'farms';
    // The farms are wide, so weather and shadows are where the player is.
    const plot = region === 'farms' ? plotAt(x)! : 0;
    const middle = region === 'farms' ? plotX(plot) + PLOT_WIDTH / 2 : 0;
    this.weather.group.position.x = middle;
    const { sky, color, sun, hemisphere } = this.light;
    const brightness = house?.brightness ?? 1;
    if (house) this.decorations.keepLightWithin(house.span.x0, house.span.x1, ROOM_FRONT);
    else this.decorations.keepLightWithin(-FAR, FAR, FAR);
    this.sky.groundColor.set((region === 'village' || region === 'farms') && this.world && seasonOf(this.world) === 'winter' ? GROUND.snow : GROUND[region]);
    const behind = inside ? DUSK : cave ? CAVE_DARK : under ? SEA_BLUE : sky;
    this.scene.background = behind;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(behind);
    [fog.near, fog.far] = HAZE[under ? 'water' : 'air'];
    if (inside || cave) this.sun.color.set('#fff1d6');
    else if (under) this.sun.color.set('#c9f4ff');
    else this.sun.color.copy(color);
    // The cave and the reef are as light by night as by day.
    this.sun.intensity = inside ? 1.6 * brightness : cave ? 1.3 : under ? 1.7 : sun;
    this.sky.intensity = inside ? 2.3 * brightness : cave ? 1.9 : under ? 1.7 : hemisphere;
    // Shadows only fall outside.
    this.renderer.shadowMap.needsUpdate = !inside && !cave && !under && region !== 'sledge' && this.shadowsOf !== region + plot;
    if (isInside(region) || region === 'cave' || region === 'sledge' || region === 'reef') return;
    this.shadowsOf = region + plot;
    this.sun.target.position.copy(SUNNY[region]);
    if (region === 'farms') this.sun.target.position.x = middle;
    this.sun.position.copy(this.sun.target.position).add(SUN);
  }

  private render(camera: THREE.PerspectiveCamera, view: View, player: THREE.Vector3 | null): void {
    this.show(player ? regionOf(player.x) : 'village', player?.x ?? 0);
    for (const occluder of [...this.props.occluders, ...this.farms.occluders, ...this.festivals.occluders, ...this.beach.occluders, ...this.forest.occluders, ...this.mountains.occluders, ...this.snow.occluders, ...this.island.occluders]) {
      const hides =
        player !== null &&
        Math.abs(player.x - occluder.x) < occluder.halfWidth + 0.3 &&
        player.z < occluder.front &&
        occluder.front - player.z < occluder.height;
      setHidden(occluder, hides);
    }
    this.renderer.setScissorTest(true);
    this.renderer.setViewport(view.x, view.y, view.width, view.height);
    this.renderer.setScissor(view.x, view.y, view.width, view.height);
    this.renderer.render(this.scene, camera);
  }

  private fitCanvas(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === this.width && clientHeight === this.height) return;
    this.width = Math.max(1, clientWidth);
    this.height = Math.max(1, clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.quality].pixelRatio));
    this.renderer.setSize(this.width, this.height, false);
  }

  /** Where a point in the village is on screen for one player, in page pixels. */
  screenPosition(slot: Slot, x: number, y: number, z: number): { x: number; y: number } | null {
    const view = this.views.get(slot);
    if (!view) return null;
    const point = new THREE.Vector3(x, y, z).project(this.cameras[slot]!);
    return { x: view.x + ((point.x + 1) / 2) * view.width, y: view.y + ((1 - point.y) / 2) * view.height };
  }

  /** A small picture of the village for its save. */
  takePicture(): string {
    const small = document.createElement('canvas');
    small.width = PICTURE.width;
    small.height = PICTURE.height;
    this.fitCanvas();
    this.pictureCamera.aspect = PICTURE.width / PICTURE.height;
    this.pictureCamera.updateProjectionMatrix();
    this.shadowsOf = null;
    const view = { x: 0, y: 0, width: PICTURE.width, height: PICTURE.height };
    this.render(this.pictureCamera, view, null);
    const ratio = this.renderer.getPixelRatio();
    const top = this.canvas.height - PICTURE.height * ratio;
    small.getContext('2d')!.drawImage(this.canvas, 0, top, PICTURE.width * ratio, PICTURE.height * ratio, 0, 0, PICTURE.width, PICTURE.height);
    return small.toDataURL('image/jpeg', 0.75);
  }
}
