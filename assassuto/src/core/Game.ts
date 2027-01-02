import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { AssetRegistry } from '../assets/AssetRegistry';
import { canApplyLive, createPlayerView } from '../animation/characterFactory';
import type { CharacterView } from '../animation/CharacterView';
import { GltfCharacter } from '../animation/GltfCharacter';
import { bondLevels, creatures } from '../config/creatures';
import { CompanionFollow, changeCompanion, companionChoice } from '../creatures/companion';
import { isBonded, loadBond, saveBond } from '../creatures/bond';
import { CreatureEncounter, interactionTarget } from '../creatures/encounter';
import { creatureView, type CreatureView } from '../entities/CreatureView';
import { dunemane, mountNames, skyTrialConfig, skywing, type MountId } from '../config/mounts';
import { MountView } from '../entities/MountView';
import { SkyTrialView, SkywingView } from '../entities/SkywingView';
import { SkyTrial, skyTrialCourse } from '../world/SkyTrial';
import { playerConfig } from '../config/player';
import { cameraConfig } from '../config/camera';
import { echoDefaults, echoFollow as follow, echoIntroLines } from '../config/echo';
import { elementOrder, elements, type ElementId } from '../config/elements';
import { regions } from '../config/regions';
import type { CharacterLook } from '../entities/appearance';
import { EchoDialogue } from '../entities/EchoDialogue';
import { EchoFollow } from '../entities/EchoFollow';
import { EchoView } from '../entities/EchoView';
import { Player } from '../entities/Player';
import { InputManager } from '../input/InputManager';
import { Atmosphere } from '../render/Atmosphere';
import { CameraRig } from '../render/CameraRig';
import { Renderer } from '../render/Renderer';
import { LocalStorageBackend, SaveManager } from '../save/SaveManager';
import { newSave, type EchoConfig, type SaveData } from '../save/SaveSchema';
import { loadSettings, saveSettings, type Settings } from '../save/Settings';
import { resolveLoadPosition } from '../save/restore';
import { CharacterCreator, type CreatorState, type CreatorStep } from '../ui/CharacterCreator';
import { CreditsPanel } from '../ui/CreditsPanel';
import { toast } from '../ui/dom';
import { Hud } from '../ui/Hud';
import { IntroOverlay } from '../ui/IntroOverlay';
import { MainMenu } from '../ui/MainMenu';
import { LoadingScreen } from '../ui/LoadingScreen';
import { SettingsPanel } from '../ui/SettingsPanel';
import { Region } from '../world/Region';
import { CombatDirector } from '../combat/CombatDirector';
import { attachWeapon, buildWeapon, detachWeapon } from '../combat/WeaponModels';
import { combatConfig } from '../config/combat';
import { Fx } from '../render/Fx';
import { CombatHud } from '../ui/CombatHud';
import { ShrinePanel, type ShrineView } from '../ui/ShrinePanel';
import { abilities } from '../config/abilities';
import { progressionConfig } from '../config/progression';
import { hudConfig } from '../config/hud';
import { skills } from '../config/skills';
import { gainXp } from '../entities/Progression';
import { discoveryConfig, shrineId } from '../config/discovery';
import { EventBus, type GameEvents } from './EventBus';
import { FixedLoop } from './FixedLoop';
import { angleDelta, damp, lerp, smoothstep } from './math';
import { training } from '../config/story';
import { Flashback } from '../story/Flashback';
import { FlashbackStage } from '../render/FlashbackStage';
import { FlashbackOverlay } from '../ui/FlashbackOverlay';
import { Time } from './Time';

type Mode = 'menu' | 'creator' | 'flashback' | 'loading' | 'intro' | 'playing';

const AUTOSAVE_INTERVAL = 60;
const INTRO_LENGTH = 15;

/** Top-level orchestrator: owns systems and switches between menu, creator, intro and gameplay. */
export class Game {
  readonly bus = new EventBus<GameEvents>();
  readonly time = new Time();
  readonly audio = new AudioManager(this.bus);
  readonly assets = new AssetRegistry();
  private storage = new LocalStorageBackend();
  readonly saves = new SaveManager(this.storage);
  private settings: Settings = loadSettings(this.storage);
  private renderer: Renderer;
  private input: InputManager;
  private loop = new FixedLoop(1 / 60);
  private scene = new THREE.Scene();
  private ui: HTMLElement;
  private hud: Hud;
  private menu: MainMenu;
  private loading: LoadingScreen;
  private creator: CharacterCreator;
  private settingsPanel: SettingsPanel;
  private credits: CreditsPanel;
  private intro: IntroOverlay;
  private mode: Mode = 'menu';
  private region: Region | null = null;
  private atmosphere: Atmosphere | null = null;
  private mountView: MountView | null = null;
  private skywingView: SkywingView | null = null;
  private trial: { state: SkyTrial; view: SkyTrialView; last: { x: number; y: number; z: number } } | null = null;
  private player: Player | null = null;
  private rig: CameraRig | null = null;
  private companion: CompanionFollow | null = null;
  private wild: CreatureEncounter | null = null;
  private wildView: CreatureView | null = null;
  private companionView: CreatureView | null = null;
  private jumped = false;
  private echo: EchoView | null = null;
  private echoFollow = new EchoFollow();
  private dialogue = new EchoDialogue();
  private returning = false;
  private save: SaveData | null = null;
  private paused = false;
  private hadLock = false;
  /** Controls card: seconds shown this session, and whether the player asked for it with H. */
  private helpShownFor = 0;
  private helpPinned = false;
  private lockPauseAt = 0;
  private last = performance.now();
  private fps = 0;
  private frameCount = 0;
  private fpsTimer = 0;
  private autosaveTimer = 0;
  private menuAngle = 0;
  // Creator preview
  private preview: CharacterView | null = null;
  private previewLook: CharacterLook | null = null;
  private previewYaw = 0;
  private previewStep: CreatorStep = 'appearance';
  private previewToken = 0;
  private previewEchoKey = '';
  // Intro
  private memory: { story: Flashback; stage: FlashbackStage; overlay: FlashbackOverlay } | null = null;
  private get interactive() { return this.mode === 'playing' || this.mode === 'flashback'; }

  private introT = 0;
  private introLine = -1;
  // Combat
  private fx = new Fx();
  private director: CombatDirector;
  private combatHud: CombatHud;
  private hitstopT = 0;
  private slowmoT = 0;
  private slowmoScale = 1;
  private shot: { focus: THREE.Vector3; yaw: number } | null = null;
  private deathTimer = 0;
  private weaponShown = '';
  // Discovery
  private shrinePanel: ShrinePanel;
  private traveling = false;

  constructor(container: HTMLElement) {
    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    container.append(canvas);
    this.ui = container;
    // Capture before a menu action can replace the clicked control.
    const control = (target: EventTarget | null) => target instanceof Element
      ? target.closest('button:enabled, select:enabled, input:enabled, [role="button"]') : null;
    container.addEventListener('click', e => {
      if (e.isTrusted) this.bus.emit('userActivated', {});
      if (control(e.target)) this.bus.emit('uiClick', {});
    }, true);
    container.addEventListener('pointerover', e => {
      const next = control(e.target);
      if (next && next !== control(e.relatedTarget)) this.bus.emit('uiHover', {});
    });
    const params = new URLSearchParams(location.search);
    const q = params.get('quality');
    if (q === 'low' || q === 'medium' || q === 'high') this.settings.quality = q;
    this.renderer = new Renderer(canvas, this.settings.quality);
    this.input = new InputManager(canvas);
    this.hud = new Hud(container);
    this.hud.root.hidden = true;
    this.menu = new MainMenu(container, {
      newGame: () => this.openCreator(),
      continueGame: () => this.continueGame(),
      settings: () => this.settingsPanel.open(this.settings),
      credits: () => this.credits.open(),
    });
    this.creator = new CharacterCreator(container, {
      change: (s, step) => this.onCreatorChange(s, step),
      finish: (s) => this.startNewGame(s),
      cancel: () => this.showMenu(),
      rotatePreview: (dx) => (this.previewYaw += dx * 0.01),
    });
    this.intro = new IntroOverlay(container, () => this.finishIntro());
    this.loading = new LoadingScreen(container);
    this.settingsPanel = new SettingsPanel(container, (s) => this.applySettings(s));
    this.credits = new CreditsPanel(container);
    this.combatHud = new CombatHud(container);
    this.shrinePanel = new ShrinePanel(container, {
      mount: () => this.unlockMount(),
      selectMount: (id) => this.selectMount(id),
      skyTrial: () => void this.startSkyTrial(),
      upgrade: (el) => this.upgradeSkill(el),
      attune: () => this.attune(),
      rest: () => this.rest(),
      travel: (id) => void this.travel(id),
      close: () => this.closeShrine(),
    });
    this.combatHud.root.hidden = true;
    this.scene.add(this.fx.group);
    this.director = new CombatDirector(this.scene, this.bus, this.assets, this.fx, {
      hitstop: (s) => (this.hitstopT = Math.max(this.hitstopT, s)),
      slowmo: (s, scale) => {
        this.slowmoT = Math.max(this.slowmoT, s);
        this.slowmoScale = scale;
      },
      shake: (a) => this.rig?.shake(a),
      popup: (at, text, kind) => { if (!this.memory) this.combatHud.popup(at, text, kind); },
      cinematic: (shot) => (this.shot = shot),
    });
    this.bus.on('playerJumped', () => { this.jumped = true; });
    this.bus.on('enemyKilled', ({ xp, boss }) => {
      if (this.memory) return;
      if (boss) this.dialogue.cue('victory');
      this.awardXp(xp);
    });
    this.bus.on('weaponHit', ({ weapon }) => {
      if (this.memory || !this.save) return;
      const hits = this.save.progression.weaponMastery;
      hits[weapon] = (hits[weapon] ?? 0) + 1;
      this.hud.setMastery(hits);
    });
    this.bus.on('guardianEmbrace', () => this.dialogue.cue('rescue'));
    this.bus.on('discovered', ({ id }) => this.dialogue.cue(id.startsWith('shrine:') ? 'shrine' : 'waystone'));
    this.bus.on('echoLine', ({ speaker, text }) => this.combatHud.say(speaker, text));
    this.bus.on('playerDied', () => {
      this.deathTimer = 3.2;
      this.combatHud.setDefeated(true);
    });
    this.hud.onPauseAction((a) => {
      if (a === 'resume') this.resume();
      else if (a === 'save') this.saveNow(true);
      else if (a === 'settings') this.settingsPanel.open(this.settings);
      else {
        this.saveNow(false);
        this.showMenu();
      }
    });
    canvas.addEventListener('click', () => {
      if (this.interactive && !this.paused) this.input.requestPointerLock();
    });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (locked) this.hadLock = true;
      else if (this.interactive && this.hadLock && !this.paused && !this.shrinePanel.isOpen) {
        this.setPaused(true);
        this.lockPauseAt = performance.now();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.interactive) {
        // Browsers usually swallow Esc to release pointer lock (which pauses via pointerlockchange);
        // ignore an Esc that arrives right after that so it does not instantly unpause.
        if (performance.now() - this.lockPauseAt < 400) return;
        if (this.shrinePanel.isOpen) this.closeShrine();
        else if (this.settingsPanel.isOpen) this.settingsPanel.close();
        else if (this.paused) this.resume();
        else {
          this.setPaused(true);
          this.input.exitPointerLock();
        }
      }
      if (e.code === 'Enter' && this.mode === 'flashback' && !this.paused) {
        if (this.memory?.story.skip()) this.finishFlashback();
        return;
      }
      if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') && this.mode === 'intro') this.finishIntro();
    });
    window.addEventListener('beforeunload', () => {
      if (this.interactive) this.saveNow(false);
    });
    this.bus.on('regionEntered', ({ regionId }) => {
      const r = regions[regionId];
      this.hud.showBanner(r.name, r.subtitle);
      const key = `echo:visited:${regionId}`;
      if (this.returning) this.dialogue.cue('continue');
      else if (!this.save!.flags[key]) this.dialogue.cue('region');
      this.save!.flags[key] = true;
      this.returning = false;
    });
    this.applySettings(this.settings, false);
  }

  async init(): Promise<void> {
    await this.assets.init();
    const params = new URLSearchParams(location.search);
    // Dev shortcut: ?play&element=fire jumps straight into a fresh character.
    if (params.has('play')) {
      const el = params.get('element');
      const element = el && el in elements ? (el as keyof typeof elements) : 'earth';
      const s = { ...this.creatorDefaults(), element, regionId: elements[element].startRegion, name: 'Tester' };
      s.appearance.presentation = params.get('body') === 'masculine' ? 'masculine' : 'feminine';
      await this.startNewGame(s, false);
    } else this.showMenu();
    this.loading.hide();
    requestAnimationFrame(this.frame);
  }

  private creatorDefaults(): CreatorState {
    return { ...this.creator.state, appearance: { ...this.creator.state.appearance }, echo: { ...this.creator.state.echo } };
  }

  // ---------------------------------------------------------------- settings

  private applySettings(s: Settings, persist = true): void {
    const qualityChanged = s.quality !== this.settings.quality;
    this.settings = s;
    this.bus.emit('settingsChanged', s);
    if (s.echoFrequency === 'off') this.combatHud.silence();
    if (persist) saveSettings(this.storage, s);
    if (qualityChanged || !persist) this.renderer.setQuality(s.quality, this.scene);
    this.hud.setHelpVisible(!this.memory && s.showControls);
    if (this.rig) this.rig.sensitivity = cameraConfig.mouseSensitivity * s.mouseSensitivity;
  }

  // ---------------------------------------------------------------- world

  private buildRegion(id: string, flashback = false): void {
    const base = regions[id];
    if (!flashback && this.region?.def === base) return;
    this.region?.dispose();
    this.atmosphere?.dispose();
    const def = flashback ? { ...base, atmosphere: { ...base.atmosphere, ...training.atmosphere } } : base;
    this.region = new Region(def);
    this.bus.emit('environmentChanged', { element: def.element });
    this.scene.add(this.region.group);
    this.atmosphere = new Atmosphere(this.scene, this.renderer.renderer, def, this.renderer.renderer.shadowMap.enabled);
    this.renderer.exposure = def.atmosphere.exposure;
    this.rig = new CameraRig(this.renderer.camera, this.region.collision);
    this.rig.sensitivity = cameraConfig.mouseSensitivity * this.settings.mouseSensitivity;
  }

  private clearActors(): void {
    this.memory?.stage.dispose();
    this.memory?.overlay.root.remove();
    this.memory = null;
    this.companion = null;
    this.companionView?.dispose();
    this.companionView = null;
    this.wildView?.dispose();
    this.wildView = null;
    this.wild = null;
    this.mountView?.dispose();
    this.mountView = null;
    this.skywingView?.dispose();
    this.skywingView = null;
    this.endSkyTrial();
    this.player?.view.dispose();
    this.player = null;
    this.preview?.dispose();
    this.preview = null;
    this.previewLook = null;
    this.echo?.dispose();
    this.echo = null;
    this.previewEchoKey = '';
    this.director.clear();
    this.combatHud.clear();
    this.combatHud.root.hidden = true;
    this.shot = null;
    this.deathTimer = 0;
    this.weaponShown = '';
    this.shrinePanel.close();
    this.hud.setInteract(null);
  }

  private setEcho(cfg: EchoConfig): void {
    this.echo?.dispose();
    this.echo = new EchoView(cfg);
    this.scene.add(this.echo.object);
  }

  // ---------------------------------------------------------------- menu

  private showMenu(): void {
    this.mode = 'menu';
    this.input.exitPointerLock();
    this.clearActors();
    this.setPaused(false);
    this.hud.root.hidden = true;
    this.creator.close();
    this.intro.hide();
    const r = this.saves.load();
    this.save = r.ok ? r.data : null;
    this.buildRegion(this.save?.world.regionId ?? 'thornwall');
    this.menu.show(this.save);
  }

  private updateMenu(dt: number): void {
    if (!this.region) return;
    this.menuAngle += dt * 0.05;
    const c = this.region.landmark;
    const cam = this.renderer.camera;
    const x = c.x + Math.sin(this.menuAngle) * 30;
    const z = c.z + Math.cos(this.menuAngle) * 30;
    cam.position.set(x, Math.max(c.y + 5, this.region.terrain.heightAt(x, z) + 3), z);
    cam.lookAt(c.x, c.y + 9, c.z);
    this.atmosphere?.follow(c, this.time.realElapsed);
  }

  // ---------------------------------------------------------------- creator

  private openCreator(): void {
    this.menu.hide();
    this.mode = 'creator';
    this.previewYaw = 0;
    this.creator.open();
  }

  private lookOf(s: CreatorState): CharacterLook {
    return { element: s.element, appearance: { ...s.appearance } };
  }

  private onCreatorChange(s: CreatorState, step: CreatorStep): void {
    this.previewStep = step;
    this.buildRegion(s.regionId);
    const look = this.lookOf(s);
    if (this.preview && this.previewLook && canApplyLive(this.preview, this.previewLook, look) && this.previewLook.element === look.element) {
      (this.preview as GltfCharacter).applyAppearance(look.appearance);
      this.previewLook = look;
    } else {
      const token = ++this.previewToken;
      void createPlayerView(look, this.assets).then((view) => {
        if (token !== this.previewToken || this.mode !== 'creator') {
          view.dispose();
          return;
        }
        this.preview?.dispose();
        this.preview = view;
        this.previewLook = look;
        this.scene.add(view.object);
      });
    }
    const echoKey = JSON.stringify([s.echo.form, s.echo.hue]);
    if ((step === 'echo' || step === 'begin') && echoKey !== this.previewEchoKey) {
      this.setEcho(s.echo);
      this.previewEchoKey = echoKey;
    }
    if (this.echo) this.echo.object.visible = step === 'echo' || step === 'begin';
  }

  /**
   * The preview character stands on the shrine platform (stone floor, no grass), facing the camera which
   * looks in from the spawn side. The framing puts the character right of centre, clear of the panel.
   */
  private updateCreator(dt: number): void {
    const region = this.region;
    if (!region) return;
    const L = region.landmark;
    const toSpawn = new THREE.Vector3(region.spawn.x - L.x, 0, region.spawn.z - L.z).normalize();
    const p = L.clone().addScaledVector(toSpawn, 1.2);
    p.y = L.y + 0.6; // top of the platform
    const facing = Math.atan2(toSpawn.x, toSpawn.z);
    // Screen-right as seen from a camera looking along -toSpawn.
    const screenRight = new THREE.Vector3(toSpawn.z, 0, -toSpawn.x);
    const showEcho = this.previewStep === 'echo' || this.previewStep === 'begin';
    if (this.preview) {
      this.preview.object.position.copy(p);
      this.preview.object.rotation.y = facing + this.previewYaw;
      this.preview.update(dt, { grounded: true, speed: 0, vy: 0, sprinting: false, landing: 0 });
    }
    if (this.echo) {
      this.echo.object.position.copy(p).addScaledVector(screenRight, 1.5).addScaledVector(toSpawn, -0.9);
      this.echo.object.rotation.y = facing - (this.creator.state.echo.form === 'human' ? 0.35 : 1.1);
      this.echo.presence = 1;
      this.echo.update(dt);
    }
    const dist = showEcho ? 4.6 : 3.1;
    const shift = showEcho ? 1.6 : 0.95; // move the look target left so the subject sits right of centre
    const target = p.clone().add(new THREE.Vector3(0, showEcho ? 1.0 : 0.95, 0)).addScaledVector(screenRight, (showEcho ? 0.75 : 0) - shift);
    const camPos = p.clone().addScaledVector(toSpawn, dist).add(new THREE.Vector3(0, 1.2, 0)).addScaledVector(screenRight, (showEcho ? 0.75 : 0) - shift);
    const cam = this.renderer.camera;
    cam.position.lerp(camPos, damp(6, dt));
    cam.lookAt(target);
    this.atmosphere?.follow(p, this.time.realElapsed);
  }

  // ---------------------------------------------------------------- start / continue

  private async startNewGame(s: CreatorState, withIntro = true): Promise<void> {
    this.creator.close();
    const character = { name: s.name, element: s.element, appearance: { ...s.appearance } };
    this.dialogue = new EchoDialogue();
    this.director.newGame();
    this.save = newSave(character, { ...s.echo }, s.regionId);
    this.saves.save(this.save);
    await this.enterWorld(this.save, withIntro);
  }

  private async continueGame(): Promise<void> {
    const r = this.saves.load();
    if (!r.ok) {
      toast(this.ui, r.reason === 'future' ? 'This save was made by a newer version.' : 'The save could not be read.');
      return;
    }
    this.menu.hide();
    this.save = r.data;
    this.returning = true;
    this.dialogue = new EchoDialogue();
    await this.enterWorld(r.data, false);
  }

  private async enterWorld(save: SaveData, withIntro: boolean): Promise<void> {
    this.loading.show(`Entering ${regions[save.world.regionId].name}`);
    try {
      await this.loadWorld(save, withIntro);
    } finally {
      this.loading.hide();
    }
  }

  private async loadWorld(save: SaveData, withIntro: boolean): Promise<void> {
    this.menu.hide();
    this.clearActors();
    const flashback = withIntro && !save.tutorial.completed;
    this.buildRegion(save.world.regionId, flashback);
    const region = this.region!;
    const look: CharacterLook = { element: save.character.element, appearance: save.character.appearance };
    const view = await createPlayerView(look, this.assets);
    this.player = new Player(view, this.bus, save.equipment.weapon, save.character.element, save.progression.unlockedElements, save.equipment.ability, save.progression.skills);
    this.player.applyLevel(save.progression.level);
    this.player.weaponMastery = save.progression.weaponMastery;
    this.hud.setMastery(save.progression.weaponMastery);
    this.combatHud.setProgress(save.progression);
    this.player.abilities.loadCooldowns(save.cooldowns);
    this.player.echoProtection.loadCooldowns(save.cooldowns);
    this.director.echoShield.setHue(save.echo.hue);
    this.combatHud.setEchoHue(save.echo.hue);
    this.hud.setPassive(save.character.element);
    this.scene.add(view.object);
    region.setAttuned(save.discoveries.includes(shrineId(region.def.id)));
    for (const w of region.waystones) w.setLit(save.discoveries.includes(w.id));
    this.director.setElement(save.character.element);
    const soldier = flashback ? await this.director.prepareFlashback(region) : null;
    if (!soldier) await this.director.spawnCamp(region);

    const toShrine = Math.atan2(region.landmark.x - region.spawn.x, region.landmark.z - region.spawn.z);
    const pos = resolveLoadPosition(save.world.position, region.spawn, (x, z) => region.terrain.heightAt(x, z), region.collision.boundsRadius);
    const facing = pos.usedSpawn ? toShrine : save.world.facing;
    this.player.spawn(new THREE.Vector3(pos.x, pos.y, pos.z), facing);
    this.rig!.snapBehind(facing);
    if (!pos.usedSpawn && Number.isFinite(save.world.cameraYaw)) this.rig!.yaw = save.world.cameraYaw;
    if (soldier) {
      const story = new Flashback(save.tutorial, this.saves.readMeta().tutorialCompletedOnce);
      const stage = new FlashbackStage(this.scene, region, this.rig!, this.fx, soldier, save.echo);
      const overlay = new FlashbackOverlay(this.ui, save, story.canSkip, () => {
        if (!this.paused && story.skip()) this.finishFlashback();
      });
      this.memory = { story, stage, overlay };
      this.mode = 'flashback';
      this.hadLock = false;
      this.setPaused(false);
      this.hud.setHelpVisible(false);
      this.input.endStep();
      return;
    }
    this.placeCreatures();
    this.setEcho(save.echo);
    this.echoFollow.reset();
    this.dialogue.resetScene();
    this.autosaveTimer = 0;
    this.hud.root.hidden = true;

    if (withIntro) {
      this.mode = 'intro';
      this.introT = 0;
      this.introLine = -1;
      this.echo!.presence = 0;
      this.intro.show();
    } else this.beginPlaying();
  }

  private finishFlashback(): void {
    if (!this.memory?.story.done) return;
    this.saveNow(false);
    try {
      this.saves.writeMeta({ tutorialCompletedOnce: true });
    } catch {
      toast(this.ui, 'Saving failed: browser storage is unavailable or full.');
    }
    this.mode = 'loading';
    this.input.exitPointerLock();
    this.hitstopT = this.slowmoT = 0;
    this.fx.clear();
    void this.enterWorld(this.save!, true);
  }

  private updateFlashback(dt: number): void {
    const { story, stage, overlay } = this.memory!;
    const p = this.player!, rig = this.rig!, input = this.input, region = this.region!;
    const mouse = input.consumeMouse();
    if (this.paused) {
      input.endStep();
      return;
    }
    if (story.lesson || story.chapter === 'fight') {
      rig.rotate(mouse.dx, this.settings.invertY ? -mouse.dy : mouse.dy);
      if (mouse.wheel) rig.zoom(mouse.wheel);
    }
    const { steps, alpha } = this.loop.advance(dt);
    for (let i = 0; i < steps; i++) {
      const step = this.loop.step, now = this.time.elapsed - (steps - 1 - i) * step;
      const { x, z, grounded } = p.motor;
      if (story.lesson || story.chapter === 'fight') {
        const camForward = rig.forward();
        p.step(step, input, { now, camForward, world: region.collision, flashback: true,
          lockTarget: this.director.lockTarget, targets: [...this.director.enemies, ...stage.dummies] });
        this.director.step(step, now, p, input, camForward, region, input.wasPressed('interact'), null);
        // The fatal blow belongs to the scripted interception, never to normal combat.
        p.combatant.health = Math.max(training.healthFloor, p.combatant.health);
      }
      stage.step(step, now, story, p, this.director);
      const moved = Math.min(Math.hypot(p.motor.x - x, p.motor.z - z), p.motor.horizontalSpeed * step);
      const hit = stage.field.targets.visible ? stage.dummyHit(p) : undefined;
      if (hit && hit !== 'miss') this.bus.emit('hit', { attacker: 'player', target: 'dummy', damage: 0 });
      if (story.sparring && story.untilHit <= step && p.combatant.blocking) {
        if (story.chapter === 'parry' && now - p.combatant.blockPressedAt <= combatConfig.block.parryWindow)
          this.bus.emit('parry', { enemy: 'trainer' });
        else this.bus.emit('blocked', {});
      }
      const changed = story.step(step, {
        moved, looked: i === 0 ? Math.hypot(mouse.dx, mouse.dy) : 0, sprinted: p.sprinting ? moved : 0,
        jumped: grounded && !p.motor.grounded && p.motor.vy > 0,
        hit,
        blocking: p.combatant.blocking, sinceGuard: now - p.combatant.blockPressedAt,
        dodged: p.dodgeT >= 0 || !!p.edodge, cast: !!p.abilityEvent,
        next: input.wasPressed('interact'), cleared: this.director.enemies.every(e => !e.alive),
      });
      input.endStep();
      if (story.done) return this.finishFlashback();
      if (changed) {
        stage.enter(story, p, this.director);
        this.saveNow(false);
      }
    }
    this.syncWeapon(p);
    p.render(dt, alpha);
    this.director.render(dt, alpha, p);
    rig.lockTarget = this.director.lockTarget?.renderPosition ?? null;
    rig.update(dt, p.renderPosition, p.sprinting);
    stage.render(dt, story, this.renderer.camera);
    this.atmosphere!.follow(p.renderPosition, this.time.realElapsed);
    overlay.update(story, p.combatant.health);
  }

  private beginPlaying(): void {
    this.mode = 'playing';
    this.intro.hide();
    this.hud.root.hidden = false;
    this.combatHud.root.hidden = false;
    this.hud.setHelpVisible(this.settings.showControls);
    this.setPaused(false);
    this.hadLock = false;
    if (this.echo) this.echo.presence = 1;
    this.input.requestPointerLock();
    this.bus.emit('regionEntered', { regionId: this.region!.def.id });
  }

  // ---------------------------------------------------------------- intro cinematic

  private introScript(): { at: number; speaker: string; text: string }[] {
    const s = this.save!;
    const r = regions[s.world.regionId];
    const fill = (t: string) => t.replaceAll('{player}', s.character.name).replaceAll('{echo}', s.echo.name);
    const lines = echoIntroLines[s.echo.personality].map(fill);
    const out = [
      { at: 0.4, speaker: r.subtitle, text: r.name },
      { at: 5.2, speaker: s.echo.name, text: lines[0] },
      { at: 8.6, speaker: s.echo.name, text: lines[1] },
    ];
    if (s.echo.memory.trim()) out.push({ at: 11.8, speaker: `What ${s.echo.name} taught you`, text: `“${s.echo.memory.trim()}”` });
    return out;
  }

  private updateIntro(dt: number): void {
    const region = this.region!;
    const player = this.player!;
    this.introT += dt;
    const t = this.introT;
    const script = this.introScript();
    const idx = script.reduce((i, l, k) => (t >= l.at ? k : i), -1);
    if (idx !== this.introLine && idx >= 0) {
      this.introLine = idx;
      this.intro.say(script[idx].speaker, script[idx].text);
    }
    player.render(dt, 1);
    const p = player.renderPosition;
    // Echo manifests beside the player from 4.5 s.
    const echo = this.echo!;
    echo.presence = smoothstep(4.5, 6.5, t);
    const side = new THREE.Vector3(Math.cos(player.facing), 0, -Math.sin(player.facing));
    echo.object.position.copy(p).addScaledVector(side, -1.4);
    echo.object.position.y = region.terrain.heightAt(echo.object.position.x, echo.object.position.z);
    echo.object.rotation.y = player.facing + 0.6;
    echo.update(dt);
    // Camera: high orbit over the land, then a slow descent to a shot of the player and the Echo.
    const cam = this.renderer.camera;
    const k = smoothstep(2.5, 7.5, t);
    const orbit = t * 0.06 + player.facing + Math.PI * 0.75;
    const wide = new THREE.Vector3(p.x + Math.sin(orbit) * 45, p.y + 24, p.z + Math.cos(orbit) * 45);
    const closeAngle = player.facing + Math.PI * 0.85 + t * 0.015;
    const close = new THREE.Vector3(p.x + Math.sin(closeAngle) * 5.5, p.y + 1.9, p.z + Math.cos(closeAngle) * 5.5);
    cam.position.lerpVectors(wide, close, k);
    cam.position.y = Math.max(cam.position.y, region.terrain.heightAt(cam.position.x, cam.position.z) + 1);
    const look = new THREE.Vector3(lerp(region.landmark.x, p.x, k), lerp(region.landmark.y + 2, p.y + 1.3, k), lerp(region.landmark.z, p.z, k));
    cam.lookAt(look);
    this.atmosphere?.follow(p, this.time.realElapsed);
    if (t >= INTRO_LENGTH) this.finishIntro();
  }

  private finishIntro(): void {
    if (this.mode !== 'intro') return;
    this.rig!.snapBehind(this.player!.facing);
    this.beginPlaying();
  }

  // ---------------------------------------------------------------- saving

  private captureSave(): SaveData | null {
    if (!this.save || !this.player || !this.region) return null;
    // Continue always loads the present, even after Save & quit halfway through a memory.
    if (this.memory) return this.save;
    const m = this.player.motor;
    if (this.wild) saveBond(this.save, this.wild.trust);
    return {
      ...this.save,
      mount: { ...this.save.mount, riding: this.player.mount.riding && !this.trial },
      // In the air the rider is saved standing on the ground below.
      world: { regionId: this.region.def.id, position: { x: m.x, y: this.player.mount.flying ? this.region.collision.heightAt(m.x, m.z) : m.y, z: m.z }, facing: this.player.facing, cameraYaw: this.rig?.yaw ?? 0 },
      equipment: {
        ...this.save.equipment,
        weapon: this.player.weapon.id,
        unlockedWeapons: [...new Set([...this.save.equipment.unlockedWeapons, 'sword', 'spear', 'bow', 'fists'])],
        ability: this.player.abilities.selected,
      },
      progression: { ...this.save.progression, unlockedElements: this.player.abilities.list, skills: this.player.abilities.levelsToSave() },
      cooldowns: { ...this.save.cooldowns, ...this.player.abilities.toSave(), ...this.player.echoProtection.toSave() },
    };
  }

  private saveNow(announce: boolean): void {
    const data = this.captureSave();
    if (!data) return;
    try {
      this.saves.save(data);
      this.save = data;
      if (announce) toast(this.ui, 'Game saved');
    } catch {
      toast(this.ui, 'Saving failed: browser storage is unavailable or full.');
    }
  }

  // ---------------------------------------------------------------- pause

  private setPaused(p: boolean): void {
    if (p) this.player?.lowerBow();
    this.paused = p;
    this.bus.emit('pauseChanged', { paused: p });
    if (this.memory) {
      this.hud.root.hidden = !p;
      this.memory.overlay.root.hidden = p;
    }
    this.hud.setPaused(p && this.interactive);
    if (!p) this.settingsPanel.close();
  }

  private resume(): void {
    this.setPaused(false);
    this.input.requestPointerLock();
  }

  // ---------------------------------------------------------------- frame

  private frame = (now: number) => {
    requestAnimationFrame(this.frame);
    const realDt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.frameCount++;
    this.fpsTimer += realDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
    }
    // Hitstop and slow motion scale game time; real time keeps the camera and UI smooth.
    this.hitstopT = Math.max(0, this.hitstopT - realDt);
    this.slowmoT = Math.max(0, this.slowmoT - realDt);
    this.time.timeScale = this.hitstopT > 0 ? combatConfig.hitstopScale : this.slowmoT > 0 ? this.slowmoScale : 1;
    const dt = this.paused || this.shrinePanel.isOpen ? 0 : this.time.advance(realDt);
    if (this.mode === 'playing') this.updatePlaying(dt, realDt);
    else if (this.mode === 'flashback') this.updateFlashback(dt);
    else if (this.mode === 'loading') return;
    else if (this.mode === 'intro') this.updateIntro(realDt);
    else if (this.mode === 'creator') this.updateCreator(realDt);
    else this.updateMenu(realDt);
    this.region?.update(dt || realDt, this.time.realElapsed);
    this.renderer.render(this.scene);
  };

  private syncWeapon(player: Player) {
    if (player.weapon.id !== this.weaponShown) {
      this.weaponShown = player.weapon.id;
      if (player.armed) attachWeapon(player.view.weaponSocket, player.view.source, buildWeapon(player.weapon.id, elements[this.save!.character.element].color));
      else detachWeapon(player.view.weaponSocket);
    }
  }

  private updatePlaying(dt: number, realDt: number): void {
    const player = this.player!;
    const rig = this.rig!;
    const input = this.input;
    if (!this.paused && !this.shrinePanel.isOpen) this.helpShownFor += dt;
    const helpFolded = !this.helpPinned && this.helpShownFor > hudConfig.helpAutoHide;
    if (input.wasPressed('toggleHelp')) {
      // After the card folded away by itself, H brings it back instead of switching the setting off.
      if (this.settings.showControls && helpFolded) this.helpPinned = true;
      else {
        this.settings = { ...this.settings, showControls: !this.settings.showControls };
        this.helpPinned = this.settings.showControls;
        this.applySettings(this.settings);
      }
    }
    if (input.wasPressed('toggleDebug')) this.hud.toggleDebug();
    // The controls card covers the lower left; step it aside while a fight is on (#151).
    this.hud.setHelpSuppressed(this.director.enemies.some(e => e.engaged) || !!this.director.lockTarget || player.mount.flying || player.aiming ||
      (!this.helpPinned && this.helpShownFor > hudConfig.helpAutoHide));
    const mouse = input.consumeMouse();
    if (!this.paused && !this.shrinePanel.isOpen) {
      const target = this.updateDiscovery(input.wasPressed('interact'));
      if (this.shrinePanel.isOpen) {
        input.endStep();
        return;
      }
      rig.rotate(mouse.dx, this.settings.invertY ? -mouse.dy : mouse.dy);
      if (mouse.wheel) rig.zoom(mouse.wheel);
      const { steps, alpha } = this.loop.advance(dt);
      for (let i = 0; i < steps; i++) {
        const now = this.time.elapsed;
        const camForward = rig.forward();
        if (input.wasPressed('mount')) {
          const message = player.mount.toggle({
            selected: this.save!.mount.selected, motor: player.motor, world: this.region!.collision,
            combat: this.director.enemies.some(e => e.engaged) || !!this.director.lockTarget,
            busy: player.busy || player.scripted || player.combatant.blocking || !player.combatant.alive,
          });
          if (message) toast(this.ui, message);
          else if (player.mount.riding) player.view.stopAction(0);
        }
        this.jumped = false;
        const aimDir = this.renderer.camera.getWorldDirection(new THREE.Vector3());
        player.step(this.loop.step, input, { now, camForward, aim: { origin: this.renderer.camera.position, dir: aimDir }, world: this.region!.collision, lockTarget: this.director.lockTarget, targets: this.director.enemies });
        if (player.combatant.alive && !player.scripted) {
          if (input.wasPressed('companion')) this.chooseCompanion(false);
          else if (input.wasPressed('nextCompanion')) this.chooseCompanion(true);
        }
        const pressed = input.wasPressed('interact');
        this.director.step(this.loop.step, now, player, input, camForward, this.region!, pressed && target === 'spear', this.companion, !!this.trial);
        if (this.trial) this.stepSkyTrial(player);
        if (this.wild) this.stepEncounter(this.wild, pressed && target === 'hand');
        input.endStep();
      }
      this.syncWeapon(player);
      if (this.wild) this.wildView!.update(dt, this.wild, this.region!.collision.heightAt(this.wild.x, this.wild.z));
      player.render(dt, alpha);
      if (player.mount.riding && !player.mount.flying && !this.mountView) {
        this.mountView = new MountView(this.assets);
        this.scene.add(this.mountView.object);
      }
      if (player.mount.flying && !this.skywingView) {
        this.skywingView = new SkywingView();
        this.scene.add(this.skywingView.object);
      }
      this.mountView?.update(dt, player);
      this.skywingView?.update(dt, player);
      this.trial?.view.update(dt, this.trial.state.next);
      player.view.weaponSocket.visible = !player.mount.riding;
      this.director.render(dt, alpha, player);
      if (this.deathTimer > 0) {
        this.deathTimer -= realDt;
        if (this.deathTimer <= 0) this.respawnPlayer();
      }
      this.save!.playTime += dt;
      this.autosaveTimer += dt;
      if (this.autosaveTimer >= AUTOSAVE_INTERVAL) {
        this.autosaveTimer = 0;
        this.saveNow(false);
      }
    } else input.endStep();
    const lock = this.director.lockTarget;
    rig.lockTarget = lock ? lock.renderPosition : null;
    rig.aiming = player.aiming;
    rig.update(realDt, player.renderPosition, player.sprinting, player.mount.riding, player.mount.flying);
    if (this.shot) rig.finisher(this.shot, this.director.enemies);
    if (this.trial) {
      const { view, state } = this.trial;
      this.hud.setRingArrow(this.paused || this.shrinePanel.isOpen ? null :
        view.guide(this.renderer.camera, state.next, this.hud.root.clientWidth, this.hud.root.clientHeight));
    }
    if (!this.paused && !this.shrinePanel.isOpen) {
      this.updateEcho(dt);
      if (this.companion) this.updateCompanion(dt, this.companion);
    }
    this.atmosphere!.follow(player.renderPosition, this.time.realElapsed);
    this.combatHud.update(this.paused || this.shrinePanel.isOpen ? 0 : realDt, this.time.elapsed, this.renderer.camera, player, this.save!.character.name, this.director.enemies, lock, !!this.director.finisherCandidate(player), this.director.comboCount);
    const m = player.motor;
    const stamina = player.mount.flying ? player.mount.wings : player.mount.riding ? player.mount.stamina : player.stamina;
    const selected = this.save!.mount.selected as MountId | null;
    this.combatHud.setMount(selected && selected in mountNames ? mountNames[selected] : null, player.mount.riding, player.mount.flying);
    this.hud.update(realDt, stamina.ratio, stamina.exhausted, {
      fps: this.fps,
      region: this.region!.def.id,
      pos: `${m.x.toFixed(1)}, ${m.y.toFixed(1)}, ${m.z.toFixed(1)}`,
      speed: m.horizontalSpeed.toFixed(2),
      grounded: String(m.grounded),
      view: player.view.source,
      assets: this.assets.count,
      draws: this.renderer.info.render.calls,
      tris: this.renderer.info.render.triangles,
    });
  }

  private refreshCompanionHud() {
    const choice = companionChoice(this.save!);
    this.combatHud.setCompanion(choice.selected?.site, !!choice.selected?.bond.companion, choice.unlocked.length);
    return choice.selected;
  }

  /** A visiting companion and the local animal can coexist, but never duplicate the same creature. */
  private placeCreatures(): void {
    const region = this.region!;
    const selected = this.refreshCompanionHud();
    const active = selected?.bond.companion ? selected.site : null;
    this.companionView?.dispose();
    this.companion = active ? new CompanionFollow(active) : null;
    this.companionView = active ? creatureView(active) : null;
    if (this.companionView) {
      this.companionView.object.visible = false;
      this.scene.add(this.companionView.object);
    }
    const local = creatures.find(c => c.region === region.def.id && c !== active);
    if (local && this.wild?.trust.site === local) {
      this.wild.trust = loadBond(this.save!, local);
      return;
    }
    this.wildView?.dispose();
    this.wild = local ? new CreatureEncounter(loadBond(this.save!, local)) : null;
    this.wildView = local ? creatureView(local) : null;
    if (this.wild && this.wildView) {
      this.scene.add(this.wildView.object);
      this.wildView.update(0, this.wild, region.collision.heightAt(this.wild.x, this.wild.z));
    }
  }

  private chooseCompanion(cycle: boolean): void {
    if (this.wild) saveBond(this.save!, this.wild.trust);
    if (!changeCompanion(this.save!, cycle)) {
      toast(this.ui, cycle ? 'Bond with a second creature to switch companions.' : 'Reach Bonded with a creature to call it.');
      return;
    }
    this.placeCreatures();
    this.saveNow(false);
  }

  private updateCompanion(dt: number, animal: CompanionFollow): void {
    const world = this.region!.collision;
    const view = this.companionView!;
    animal.step(dt, {
      riding: this.player!.mount.riding, player: this.player!.renderPosition, forward: this.rig!.forward(), camera: this.renderer.camera.position,
      echo: this.echo!.object.position, enemies: this.director.enemies.filter(e => e.engaged).map(e => e.motor), world,
    });
    view.object.visible = animal.visible && !this.shot;
    view.update(dt, animal, world.heightAt(animal.x, animal.z) + animal.lift);
  }

  private stepEncounter(animal: CreatureEncounter, offerHand: boolean): void {
    const player = this.player!;
    const m = player.motor;
    const site = animal.trust.site;
    const combatNearby = this.director.enemies.some(e => e.engaged &&
      Math.hypot(animal.x - e.motor.x, animal.z - e.motor.z) <= site.frightRadius);
    const movement = player.sprinting ? 'sprint' : m.horizontalSpeed < site.stillSpeed ? 'still' :
      this.input.isDown('walk') || (site.stillOnly && m.horizontalSpeed <= playerConfig.walkSpeed) ? 'walk' : 'run';
    const { met, levelUp, offered } = animal.step(this.loop.step, {
      x: m.x, z: m.z, vx: m.vx, vz: m.vz, movement, combatNearby, offerHand, jumped: this.jumped,
      available: !player.mount.riding && player.combatant.alive && m.grounded && !player.busy && !player.combatant.blocking,
      attacking: player.runner.busy, casting: !!(player.cast || player.dash || player.edodge ||
        player.abilityEvent || player.imbueEvent || (this.input.wasPressed('spiritWard') && player.echoProtection.wardRemaining > 0)),
    }, this.region!.collision);
    if (met) this.dialogue.cue('creature');
    if (levelUp) {
      this.dialogue.cue('trust');
      if (isBonded(animal.trust.bond)) {
        saveBond(this.save!, animal.trust);
        this.refreshCompanionHud();
        this.saveNow(false);
      }
      this.hud.showBanner(bondLevels[animal.trust.bond.bondLevel].name, site.name + ' · Trust');
    }
    if (offered || levelUp) {
      const at = new THREE.Vector3(animal.x, this.region!.collision.heightAt(animal.x, animal.z) + site.sparkHeight, animal.z);
      this.fx.burst(at, site.glow, site.sparks, site.sparkSpeed);
    }
  }

  private updateEcho(dt: number): void {
    const echo = this.echo!;
    const player = this.player!;
    const region = this.region!;
    const save = this.save!;
    const enemies = this.director.enemies.filter(e => e.engaged).map(e => e.motor);
    const line = this.dialogue.step(dt, {
      echo: save.echo, player: save.character.name, place: region.def.name, species: this.wild?.trust.site.species, frequency: this.settings.echoFrequency,
    }, enemies.length > 0, player.combatant.health / player.combatant.opts.maxHealth, player.motor.horizontalSpeed, Math.random(), this.wild?.nearby);
    if (line) this.bus.emit('echoLine', { speaker: save.echo.name, text: line });

    const p = player.renderPosition;
    const pos = echo.object.position;
    if (player.echoProtection.embracing > 0) {
      this.echoFollow.reset();
      pos.copy(p);
      pos.x += Math.sin(player.facing) * echoDefaults.embraceOffset;
      pos.z += Math.cos(player.facing) * echoDefaults.embraceOffset;
      echo.object.rotation.y = player.facing;
      echo.presence = 1;
      echo.update(dt);
      return;
    }
    const motion = this.echoFollow;
    const { initial, snapped, presence } = motion.step(dt, {
      aiming: player.aiming, player: p, forward: this.rig!.forward(), camera: this.renderer.camera.position,
      fast: player.mount.riding || player.sprinting || !!player.dash, enemies, sights: region.sights, world: region.collision,
    });
    const ground = region.collision.heightAt(motion.x, motion.z);
    const y = ground + follow.height + Math.sin(this.time.elapsed * follow.bobRate) * follow.bob;
    pos.set(motion.x, initial || snapped ? y : Math.max(ground, lerp(pos.y, y, damp(follow.heightRate, dt))), motion.z);
    if (snapped) this.fx.burst(pos.clone().setY(y + echoDefaults.shieldHeight), save.echo.hue, follow.snapParticles, follow.snapSpeed);
    // Fade immediately on a camera cut, ease back in once the view is clear.
    echo.presence = this.shot ? 0 : Math.min(presence, echo.presence + damp(follow.fadeRate, dt));
    const yaw = Math.hypot(motion.vx, motion.vz) > follow.faceSpeed ? Math.atan2(motion.vx, motion.vz) : player.facing;
    echo.object.rotation.y += angleDelta(echo.object.rotation.y, yaw) * damp(follow.turnRate, dt);
    echo.update(dt);
  }

  // ---------------------------------------------------------------- discovery: shrines and waystones

  /** Shows the shrine prompt, opens the shrine on E and lights waystones the player walks up to. */
  private updateDiscovery(interact: boolean) {
    const player = this.player!;
    const region = this.region!;
    if (!player.combatant.alive || this.deathTimer > 0) {
      this.hud.setInteract(null);
      return;
    }
    const p = player.motor;
    const nearShrine = Math.hypot(p.x - region.landmark.x, p.z - region.landmark.z) < discoveryConfig.shrineRadius;
    const el = elements[region.def.element];
    const spear = !player.mount.riding && !nearShrine && this.director.spearNearby(player);
    const target = interactionTarget(nearShrine, spear, !player.mount.riding && !!this.wild?.ready);
    this.hud.setInteract(target === 'shrine' ? `Shrine of ${el.name}` :
      target === 'spear' ? 'Pick up spear' : target === 'hand' ? 'Offer a hand' : null);
    if (target === 'shrine' && interact) this.openShrine();
    for (const w of region.waystones) {
      if (w.lit || Math.hypot(p.x - w.pos.x, p.z - w.pos.z) > discoveryConfig.waystoneRadius) continue;
      w.setLit(true);
      this.discover(w.id, w.name);
      // A waystone restores the traveller.
      player.combatant.heal(player.combatant.opts.maxHealth);
      player.abilities.resetCooldowns();
      player.stamina.value = player.stamina.max;
      this.fx.ring(w.pos.clone(), el.glow, 5, 0.9);
      this.fx.burst(w.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), el.glow, 50, 6);
      const lit = region.waystones.filter((x) => x.lit).length;
      this.hud.showBanner(w.name, `${w.kind} lit · ${lit} / ${region.waystones.length}`);
      toast(this.ui, 'Health and abilities restored');
      this.saveNow(false);
    }
    return target;
  }

  private awardXp(xp: number): void {
    if (!this.player || !this.save || this.memory) return;
    const progress = this.save.progression;
    const gained = gainXp(progress, xp);
    this.combatHud.setProgress(progress);
    if (!gained) return;
    this.player.applyLevel(progress.level);
    const fx = progressionConfig.levelFx;
    const at = this.player.renderPosition.clone();
    this.fx.ring(at, fx.glow, fx.radius, fx.duration);
    at.y += fx.height;
    this.fx.burst(at, fx.glow, fx.sparks, fx.speed);
    this.combatHud.levelUp(progress.level, gained * progressionConfig.pointsPerLevel);
  }

  private discover(id: string, name: string): void {
    if (!this.save || this.save.discoveries.includes(id)) return;
    this.save.discoveries.push(id);
    if (id.startsWith('waystone:')) this.awardXp(progressionConfig.waystoneXp);
    this.bus.emit('discovered', { id, name });
  }

  private shrineView(): ShrineView {
    const region = this.region!;
    const save = this.save!;
    return {
      regionId: region.def.id,
      hasMount: save.mount.unlocked.includes(dunemane.id),
      mounts: save.mount.unlocked.filter((id): id is MountId => id in mountNames).map((id) => ({ id: id as MountId, name: mountNames[id as MountId], selected: save.mount.selected === id })),
      skyTrial: region.def.id === skyTrialConfig.region
        ? { open: save.mount.unlocked.includes(dunemane.id), done: save.mount.unlocked.includes(skywing.id), best: save.mount.skyTrialBest }
        : null,
      bonded: !!companionChoice(save).selected,
      attuned: save.discoveries.includes(shrineId(region.def.id)),
      unlocked: this.player!.abilities.list,
      attunedRegions: Object.keys(regions).filter((id) => save.discoveries.includes(shrineId(id))),
      waystones: region.waystones.map((w) => ({ name: w.name, lit: w.lit })),
      skillPoints: save.progression.skillPoints,
      passive: this.player!.abilities.passive,
      skills: elementOrder.map((el) => ({
        element: el,
        unlocked: this.player!.abilities.unlocked.has(el),
        level: this.player!.abilities.level(el),
        cost: this.player!.abilities.upgradeCost(el),
      })),
    };
  }

  private unlockMount(): void {
    if (!this.save || !this.shrinePanel.isOpen || !companionChoice(this.save).selected) return;
    this.save.mount.selected = dunemane.id;
    if (!this.save.mount.unlocked.includes(dunemane.id)) this.save.mount.unlocked.push(dunemane.id);
    this.saveNow(false);
    this.closeShrine();
    this.hud.showBanner('Dunemane', 'Mount unlocked');
  }

  /** Shrine: choose which unlocked mount M calls. */
  private selectMount(id: MountId): void {
    if (!this.save?.mount.unlocked.includes(id)) return;
    this.save.mount.selected = id;
    this.saveNow(false);
    this.shrinePanel.render(this.shrineView());
  }

  // ---------------------------------------------------------------- Sky Trial (#154)

  /** Galecrest shrine: a lent Skywing lifts the player into the ring course. */
  startSkyTrial(): boolean {
    const region = this.region, player = this.player, save = this.save;
    if (!region || !player || !save || this.trial || region.def.id !== skyTrialConfig.region) return false;
    if (!save.mount.unlocked.includes(dunemane.id)) return false;
    if (this.director.enemies.some(e => e.engaged)) {
      toast(this.ui, 'Cannot start the Sky Trial in combat.');
      return false;
    }
    this.closeShrine();
    const rings = skyTrialCourse(region.landmark, (x, z) => region.terrain.heightAt(x, z));
    const view = new SkyTrialView(rings);
    this.scene.add(view.group);
    this.trial = { state: new SkyTrial(rings), view, last: { x: player.motor.x, y: player.motor.y, z: player.motor.z } };
    player.mount.mountUp(skywing.id, player.motor);
    // Face the first ring.
    player.facing = Math.atan2(rings[0].x - player.motor.x, rings[0].z - player.motor.z);
    this.rig?.snapBehind(player.facing);
    this.hud.showBanner('Sky Trial', `Fly through ${rings.length} rings in ${skyTrialConfig.timeLimit} seconds`);
    return true;
  }

  private stepSkyTrial(player: Player): void {
    const trial = this.trial!;
    if (!player.mount.flying) {
      this.failSkyTrial('You left the saddle. Try again at the shrine.');
      return;
    }
    const m = player.motor;
    const now = { x: m.x, y: m.y, z: m.z };
    const from = trial.last;
    trial.last = now;
    for (const e of trial.state.step(from, now, this.loop.step)) {
      if (e.type === 'ring') this.fx.ring(new THREE.Vector3(m.x, m.y, m.z), 0xffd479, 3, 0.4);
      else if (e.type === 'wrongWay') trial.view.showDirection(e.index);
      else if (e.type === 'complete') this.completeSkyTrial(e.time);
      else this.failSkyTrial('Time is up. Try again at the shrine.');
    }
    if (this.trial) {
      const s = this.trial.state;
      this.hud.notice(`Sky Trial  ·  Ring ${s.next + 1} / ${s.rings.length}  ·  ${Math.ceil(s.remaining)} s`);
    }
  }

  private completeSkyTrial(time: number): void {
    const save = this.save!;
    const first = !save.mount.unlocked.includes(skywing.id);
    const best = save.mount.skyTrialBest;
    save.mount.skyTrialBest = best === null ? time : Math.min(best, time);
    if (first) {
      save.mount.unlocked.push(skywing.id);
      save.mount.selected = skywing.id;
    }
    this.endSkyTrial();
    if (first) this.awardXp(skyTrialConfig.xp);
    this.hud.showBanner(first ? 'Skywing' : 'Sky Trial', first ? 'Mount unlocked' : `${time.toFixed(1)} s${best === null || time < best ? '  ·  New best' : ''}`);
    this.saveNow(false);
  }

  private failSkyTrial(message: string): void {
    const player = this.player!, region = this.region!;
    this.endSkyTrial();
    player.mount.dismount(player.motor);
    const x = region.landmark.x + 3.5, z = region.landmark.z + 3;
    player.motor.teleport(x, region.terrain.heightAt(x, z) + 0.7, z);
    player.syncRender();
    toast(this.ui, message, 3200);
  }

  private endSkyTrial(): void {
    if (!this.trial) return;
    this.hud.setRingArrow(null);
    this.trial.view.dispose();
    this.trial = null;
    this.hud.notice(null);
  }

  private openShrine(): void {
    this.player!.lowerBow();
    this.player!.mount.dismount(this.player!.motor);
    this.hud.setInteract(null);
    this.input.exitPointerLock();
    this.shrinePanel.open(this.shrineView());
  }

  /** Spends skill points on the next level of an elemental skill (shrine panel). */
  private upgradeSkill(el: ElementId): void {
    const save = this.save!;
    const spent = this.player!.abilities.upgrade(el, save.progression.skillPoints);
    if (!spent) return;
    save.progression.skillPoints -= spent;
    const lvl = this.player!.abilities.level(el);
    toast(this.ui, `${skills[el].name} reached level ${lvl}: ${skills[el].levels[lvl - 1].note}`, 3600);
    this.saveNow(false);
    this.shrinePanel.render(this.shrineView());
  }

  private closeShrine(): void {
    this.shrinePanel.close();
    this.input.requestPointerLock();
  }

  /** First visit: the shrine is discovered and its element's ability is learned. */
  private attune(): void {
    const region = this.region!;
    const player = this.player!;
    const el = region.def.element;
    this.discover(shrineId(region.def.id), regions[region.def.id].name);
    region.setAttuned(true);
    this.save!.progression.skillPoints += progressionConfig.shrinePoints;
    const learned = player.abilities.unlock(el);
    if (learned) {
      player.abilities.selected = el;
      this.bus.emit('elementUnlocked', { element: el });
      toast(this.ui, `${abilities[el].name} learned — R to cast, V to switch element`, 4200);
    } else toast(this.ui, 'Shrine attuned');
    const at = region.landmark.clone();
    this.fx.ring(at, elements[el].glow, 12, 1.4);
    this.fx.burst(at.clone().add(new THREE.Vector3(0, 3, 0)), elements[el].glow, 120, 9);
    this.saveNow(false);
    this.closeShrine();
    this.hud.showBanner(learned ? abilities[el].name : regions[region.def.id].name, learned ? `${elements[el].name} attunement` : 'Shrine attuned');
  }

  private rest(): void {
    const player = this.player!;
    player.combatant.heal(player.combatant.opts.maxHealth);
    player.abilities.resetCooldowns();
    player.stamina.value = player.stamina.max;
    this.saveNow(false);
    toast(this.ui, 'You rest at the shrine. Health and abilities restored.');
    this.closeShrine();
  }

  /** Shrine travel: save, then load the destination region at its spawn (beside its shrine). */
  private async travel(regionId: string): Promise<void> {
    if (this.traveling || !this.region || regionId === this.region.def.id || !(regionId in regions)) return;
    const data = this.captureSave();
    if (!data) return;
    this.traveling = true;
    this.shrinePanel.close();
    data.world = { regionId, position: { x: NaN, y: NaN, z: NaN }, facing: 0, cameraYaw: 0 };
    try {
      this.saves.save(data);
    } catch {
      /* storage unavailable: travel anyway, the in-memory save is kept */
    }
    this.save = data;
    try {
      await this.enterWorld(data, false);
    } finally {
      this.traveling = false;
    }
  }

  /** Back at the shrine after defeat; the camp resets too. */
  private respawnPlayer(): void {
    const player = this.player!;
    const region = this.region!;
    player.combatant.revive();
    player.interrupt();
    player.endAegis();
    player.scripted = false;
    player.stamina.value = player.stamina.max;
    const facing = Math.atan2(region.landmark.x - region.spawn.x, region.landmark.z - region.spawn.z);
    player.spawn(region.spawn, facing);
    player.view.stopAction(0);
    this.rig!.snapBehind(facing);
    this.director.resetAll();
    this.combatHud.setDefeated(false);
    this.shot = null;
    this.echoFollow.reset();
    this.dialogue.resetScene();
  }

  /** Small read-only hook for automated smoke tests. */
  debugState() {
    const m = this.player?.motor;
    return {
      mode: this.mode,
      flashback: this.memory?.story.chapter ?? null,
      paused: this.paused,
      region: this.region?.def.id ?? null,
      view: (this.player?.view ?? this.preview)?.source ?? null,
      position: m ? { x: m.x, y: m.y, z: m.z } : null,
      grounded: m?.grounded ?? null,
      vy: m?.vy ?? null,
      stamina: this.player?.stamina.value ?? null,
      fps: this.fps,
      hasEcho: !!this.echo,
      hp: this.player?.combatant.health ?? null,
      playerState: this.player?.combatant.state ?? null,
      weapon: this.player?.weapon.id ?? null,
      attack: this.player?.runner.current?.def.id ?? null,
      bow: this.player ? { draw: this.player.bowDraw, aiming: this.player.aiming } : null,
      spear: { away: this.player?.spearAway ?? false, state: this.director.spear.state, x: this.director.spear.x, z: this.director.spear.z },
      imbue: this.player?.abilities.imbue?.element ?? null,
      imbueInfo: this.player?.abilities.imbue ? { ...this.player.abilities.imbue } : null,
      edodge: this.player?.edodge?.el ?? null,
      gliding: this.player?.gliding ?? false,
      gesture: this.player ? this.player.gestureT > 0 : false,
      frozen: this.director.enemies.filter((e) => e.status.frozen).map((e) => e.id),
      skills: this.player ? { levels: this.player.abilities.levelsToSave(), points: this.save?.progression.skillPoints ?? 0, xp: this.save?.progression.xp ?? 0 } : null,
      jumpBurst: this.player?.jumpBurst?.kind ?? null,
      enemies: this.director.enemies.map((e) => ({ id: e.id, hp: e.combatant.health, state: e.combatant.state, brain: e.brain, x: e.motor.x, z: e.motor.z })),
      lock: this.director.lockTarget?.id ?? null,
      camp: this.region ? { x: this.region.camp.center.x, z: this.region.camp.center.z } : null,
      saveName: this.save?.character.name ?? null,
      enemyTypes: this.director.enemies.map((e) => e.def.id),
      ability: this.player ? { selected: this.player.abilities.selected, unlocked: this.player.abilities.list, cooldowns: this.player.abilities.toSave(), aegis: this.player.aegisT, casting: !!this.player.cast } : null,
      projectiles: this.director.projectiles.list.filter((p) => !p.dead).length,
      discoveries: this.save?.discoveries ?? [],
      shrineOpen: this.shrinePanel.isOpen,
      mount: this.player ? { kind: this.player.mount.kind, flying: this.player.mount.flying, landing: this.player.mount.landing, selected: this.save?.mount.selected ?? null, unlocked: this.save?.mount.unlocked ?? [] } : null,
      trial: this.trial ? { next: this.trial.state.next, rings: this.trial.state.rings.length, remaining: this.trial.state.remaining } : null,
    };
  }
}
