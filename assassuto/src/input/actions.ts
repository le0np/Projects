/** Logical actions. Gameplay code only ever asks about actions, never raw keys, so rebinding is a config change. */
export type Action =
  | 'moveForward' | 'moveBack' | 'moveLeft' | 'moveRight'
  | 'sprint' | 'walk' | 'jump' | 'mount'
  | 'attackLight' | 'attackHeavy' | 'block' | 'dodge' | 'lockOn' | 'finisher' | 'weapon1' | 'weapon2' | 'weapon3' | 'weapon4' | 'sheathe' | 'throwWeapon' | 'imbue'
  | 'ability' | 'spiritWard' | 'cycleAbility' | 'interact' | 'companion' | 'nextCompanion'
  | 'toggleHelp' | 'toggleDebug' | 'pause';

/** Mouse buttons use the codes Mouse0 (left), Mouse1 (middle), Mouse2 (right). */
export const defaultBindings: Record<Action, string[]> = {
  moveForward: ['KeyW', 'ArrowUp'],
  moveBack: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  walk: ['ControlLeft'],
  jump: ['Space'],
  mount: ['KeyM'],
  attackLight: ['Mouse0', 'KeyJ'],
  attackHeavy: ['Mouse2', 'KeyK'],
  block: ['KeyQ', 'KeyL'],
  dodge: ['KeyC', 'AltLeft'],
  lockOn: ['Tab', 'Mouse1'],
  finisher: ['KeyF'],
  weapon1: ['Digit1'],
  weapon2: ['Digit2'],
  weapon3: ['Digit3'],
  weapon4: ['Digit4'],
  sheathe: ['KeyX'],
  throwWeapon: ['KeyG'],
  imbue: ['KeyZ'],
  ability: ['KeyR'],
  spiritWard: ['KeyT'],
  cycleAbility: ['KeyV'],
  interact: ['KeyE'],
  companion: ['KeyB'],
  nextCompanion: ['KeyN'],
  toggleHelp: ['F1', 'KeyH'],
  toggleDebug: ['F3'],
  pause: ['Escape'],
};
