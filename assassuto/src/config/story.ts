import type { EchoPersonality, EchoRelationship } from './echo';
import { abilities } from './abilities';
import type { SaveData } from '../save/SaveSchema';

export const names = { ruler: 'King Veyr', mineral: 'Lumenite' };

export const lessons = ['move', 'sprint', 'jump', 'light', 'heavy', 'block', 'parry', 'dodge', 'ability'] as const;
export type Lesson = typeof lessons[number];
export const chapters = ['arrival', ...lessons, 'quake', 'fight', 'embrace', 'farewell', 'white'] as const;
export type Chapter = typeof chapters[number];

export const training = {
  arrival: 12, practice: 25, praise: 3, hintAfter: 15, timeout: 42, misses: 4,
  swingPeriod: 4.5, warning: 1.25, movement: 5, sprint: 8, look: 35,
  radius: 10, dummyRadius: 0.46, dummies: [[0.65, -1.85], [2.8, -2.6]],
  quake: 22, fight: 62, bandits: [[-3, -7], [3, -8]], healthFloor: 32,
  echoInterval: 4, echoDamage: 7, echoPoise: 10, echoKnockback: 1, echoReach: 2.1, echoSpeed: 5.4,
  intercept: 1.85, impact: 3.8, embrace: 7, farewell: 13, white: 3,
  atmosphere: { skyTop: 0x408ded, skyHorizon: 0xffdfab, sunColor: 0xffd38d, sunElevation: 19,
    sunAzimuth: 157, sunIntensity: 3, cloud: 0xfff3da, cloudShadow: 0xe7b5a0,
    hemiSky: 0xd5e9ff, hemiGround: 0xba9472, fogColor: 0xffe3c9 },
} as const;

export const story = {
  title: 'Years ago', count: '{step} of {total}', skip: 'Skip flashback  ·  Enter', next: 'Keep practising or press E to move on',
  help: 'Let’s try it together. I’ll take the lead.', success: 'Well done', assisted: 'Follow my lead',
  incoming: 'Watch closely…', parry: 'Q  ·  Now!', pause: 'Esc  ·  Pause', guard: 'Hold Q',
  speaker: '{echo}  ·  {relationship}', remembered: 'What {echo} taught you',
  fight: 'Stand with {echo}   ·   Tab to lock on   /   J or K to strike',
  against: 'The king’s guard', embrace: 'Guardian’s Embrace', quake: 'The fault line',
  quakeLines: [
    'Back, {player}! The ground is splitting!',
    'See the light in the cracks? That’s {mineral}. They’ve dug right under us.',
    '{ruler} led the Greenhoods before he took the crown. The ore gives him and his soldiers strength.',
    'The mines poison our water, and they send the Greenhoods to silence us. Stay close!',
  ],
  fightLines: ['I’ll take the one on the left. Watch my back!', 'Remember the drills. Watch their hands.', 'I’m with you, {player}.'],
  warning: 'Get down, {player}!', memory: '“{memory}”',
};

// A short prompt remains visible while Echo talks. Both lines can be read at the player's own pace.
export const drills: Record<Lesson, [string, string, string]> = {
  move: ['W A S D  ·  Move and turn the camera with the mouse', 'Click the field to look around. Keep me in sight.', 'See those towers? There were orchards there when I was young.'],
  sprint: ['Shift + W A S D  ·  Sprint across the clearing', 'Race you to the edge and back, {player}.', 'The road used to wind down to the market. The miners fenced it off last spring.'],
  jump: ['Space  ·  Jump', 'Bend your knees. Push off and feel the air catch you.', 'We used to leap over the brook. Nothing grows along its banks now.'],
  light: ['Left click or J  ·  Hit a wooden target', 'Step close. Face the red circle and strike quickly.', 'String a few quick hits together. Leave yourself enough breath to move.'],
  heavy: ['Right click or K  ·  Land a heavy hit', 'Plant your feet. Let the weight carry you through.', 'Try a quick strike first, then put your whole weight into the next one.'],
  block: ['Hold Q  ·  Block my strike', 'I’ll swing slowly. Hold your guard until I make contact.', 'Keep breathing. Release your guard between blows.'],
  parry: ['Tap Q as the ring closes  ·  Parry', 'Release your guard. Tap just before I hit.', 'See the opening? That’s your chance to strike back.'],
  dodge: ['C + direction  ·  Dodge', 'Slip past me. Give yourself room to turn.', 'If they surround you, move out of the circle first.'],
  ability: ['R  ·  Cast {ability}', 'Now call on your element. Show me {ability}.', 'The king draws his strength from the mines. Yours was always there.'],
};

export const greetings: Record<EchoRelationship, string> = {
  Father: 'Come on, {player}. One more afternoon with your old man.',
  Mother: 'There you are, {player}. Your mother still has a few tricks to teach you.',
  Brother: 'Remember when you wanted to fight like your big brother, {player}?',
  Sister: 'Your sister kept her promise, {player}. A whole afternoon to train together.',
  Mentor: 'My student, {player}. Today you’ll learn to read a fight.',
  Friend: 'Just us today, {player}. No one keeps score between friends.',
  Partner: 'Side by side, {player}. Just like the day we met.',
  'Beloved animal': 'I remember when you carried me home, {player}. Now it’s my turn to look after you.',
  'Fictional guardian': 'You dreamed me up to keep you safe, {player}. Let’s start with the basics.',
};

export const voice: Record<EchoPersonality, { welcome: string; praise: string; retry: string; last: string }> = {
  warm: { welcome: 'Take all the time you need. I’m right here.', praise: 'Look at you, {player}! I knew you could.', retry: 'Easy now. Try again with me.', last: 'I’d do it again, {player}. Every time. Go on and live.' },
  playful: { welcome: 'Loser does the washing up. Ready?', praise: 'Show-off! Save some glory for me.', retry: 'Ha! Let’s pretend that was the warm-up.', last: 'Looks like I owe you a rematch, {player}… Keep that laugh for me.' },
  wise: { welcome: 'Listen. Even the wind pauses before it changes direction.', praise: 'Remember how that felt. Your body already knows.', retry: 'Find your balance, then begin again.', last: 'I’ll be in the quiet between your heartbeats, {player}. Listen for me.' },
  stern: { welcome: 'Eyes up. Pay attention and you’ll make it home.', praise: 'Good. Now make it second nature.', retry: 'Reset your stance. Once more.', last: 'On your feet, {player}. You’re ready. I’m proud of you.' },
};

export function storyText(template: string, save: SaveData): string {
  const values: Record<string, string> = { ...names, player: save.character.name, echo: save.echo.name,
    memory: save.echo.memory.trim(), relationship: save.echo.relationship, ability: abilities[save.character.element].name };
  return template.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token);
}
