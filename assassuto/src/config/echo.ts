/** Echo (spirit companion) creation options and the lines it speaks during the intro. */
export const echoRelationships = [
  'Father', 'Mother', 'Brother', 'Sister', 'Friend', 'Mentor', 'Partner', 'Beloved animal', 'Fictional guardian',
] as const;
export type EchoRelationship = (typeof echoRelationships)[number];

export const echoPersonalities = {
  warm: { label: 'Warm', blurb: 'Gentle and encouraging. Believes in you before you do.' },
  stern: { label: 'Stern', blurb: 'Demanding but fair. Pushes you to be stronger.' },
  playful: { label: 'Playful', blurb: 'Teasing and light-hearted, even in danger.' },
  wise: { label: 'Wise', blurb: 'Calm and thoughtful. Speaks in lessons.' },
} as const;
export type EchoPersonality = keyof typeof echoPersonalities;

export const echoForms = {
  human: { label: 'Human', blurb: 'A luminous figure, the way you remember them.' },
  wolf: { label: 'Wolf', blurb: 'A great spirit wolf that never leaves your side.' },
  bird: { label: 'Bird', blurb: 'A graceful spirit bird of light and wind.' },
} as const;
export type EchoForm = keyof typeof echoForms;

export const echoConnections = [
  'Protector', 'Teacher', 'Companion', 'Unfinished promise', 'Guiding light',
] as const;
export type EchoConnection = (typeof echoConnections)[number];

/** Spirit colour choices (hex). */
export const echoHues = [0xbfefff, 0xffe2a8, 0xd7c2ff, 0xb8ffd9, 0xffc4d6];

export const echoMemoryExamples = [
  'Courage is being afraid and going anyway.',
  'We protect what we love, even when it costs us.',
  'Every storm runs out of rain.',
  'You are never as alone as you feel.',
];

/** Intro greeting by personality. {player} and {echo} are replaced. */
export const echoIntroLines: Record<EchoPersonality, string[]> = {
  warm: ['{player}... it is really you. I am still here.', 'Wherever this road leads, you will not walk it alone.'],
  stern: ['On your feet, {player}. The world will not wait.', 'I will watch. You will grow stronger.'],
  playful: ['Took you long enough, {player}! Did you miss me?', 'Come on, the world is huge and we have a lot of mischief to catch up on.'],
  wise: ['Breathe, {player}. Every journey begins with a single, honest step.', 'Listen to the land. It remembers more than people do.'],
};

export const echoDefaults = {
  /** Cooldowns and durations in seconds of game time. */
  guardianEmbraceCooldown: 600,
  spiritWardCooldown: 25,
  wardDuration: 6,
  wardHits: 2,
  embraceHealth: 0.15,
  embraceInvulnerability: 2,
  embraceSlowmoSeconds: 1.2,
  embraceTimeScale: 0.28,
  embraceRadius: 5,
  embracePush: 13,
  embraceOffset: 1.4,
  lineDuration: 3.5,
  shieldRadius: 1.16,
  shieldHeight: 1.02,
  flashDuration: 0.35,
  burstCount: 28,
  burstSpeed: 5,
};

export const echoEmbraceLines: Record<EchoPersonality, string> = {
  warm: "I've got you. Take a breath.",
  stern: 'On your feet. Stay close to me.',
  playful: 'You owe me a rematch with that one!',
  wise: 'A second chance. Choose your next step.',
};

export const echoIntervals = { frequent: 6, normal: 16, rare: 45, off: Infinity };
export type EchoFrequency = keyof typeof echoIntervals;
export const echoDialogue = {
  idleSeconds: 35,
  stillSpeed: 0.15,
  lowHealth: 0.25,
  recoveredHealth: 0.4,
  pendingSeconds: 8,
  memoryChance: 0.3,
  memoryLimit: 80,
};

export type EchoCue = 'region' | 'shrine' | 'waystone' | 'combat' | 'low' | 'victory' | 'idle' | 'continue' | 'rescue' | 'creature' | 'trust';
export const echoLines: Record<EchoPersonality, Record<EchoCue, readonly [string, string]>> = {
  warm: {
    region: ['Here we are, {player}. Welcome to {place}.', 'Let’s explore {place} together.'],
    shrine: ['A little light to guide us home.', 'You can rest here, {player}.'],
    waystone: ['Feel that warmth? You’re safe here.', 'One more light along our way.'],
    combat: ['Stay close, {player}. They’ve seen us.', 'I’m with you. Watch the camp.'],
    low: ['You’re hurt, {player}. Step back!', 'Take a breath. We can fall back.'],
    victory: ['It’s over, {player}. You’re safe.', 'The chief has fallen. Come rest.'],
    idle: ['We can stay as long as you like.', 'It’s good to have a quiet moment together.'],
    continue: ['Welcome back, {player}. I missed you.', 'Your {echo} is right here. Ready?'],
    creature: ['Look, {player}. An Emberfox! Walk softly.', 'An Emberfox! Let it come to you.'],
    trust: ['It trusts you a little more, {player}.', 'See how its ears perk up for you?'],
    rescue: [echoEmbraceLines.warm, 'Hold on, {player}. You’re safe with me.'],
  },
  stern: {
    region: ['{place}. Learn the terrain, {player}.', 'Look for high ground in {place}.'],
    shrine: ['Remember this shrine. We may need it.', 'A foothold secured. Move out.'],
    waystone: ['Mark this path, {player}.', 'Good. The next marker awaits.'],
    combat: ['Camp alerted. Keep your guard up.', 'They’ve spotted us, {player}. Focus.'],
    low: ['Fall back, {player}. Now!', 'You’re wounded. Make space.'],
    victory: ['Their chief is down. Check the camp.', 'Well fought, {player}. Stay alert.'],
    idle: ['Rested? Then move.', 'Keep your eyes on the path, {player}.'],
    continue: ['{echo} reporting. Let’s move.', 'Back to work, {player}.'],
    creature: ['Emberfox ahead. Slow your steps.', 'An Emberfox. Keep your weapon down.'],
    trust: ['Good. It trusts you.', 'Steady hands earn trust, {player}.'],
    rescue: [echoEmbraceLines.stern, 'Steady, {player}. Regain your footing.'],
  },
  playful: {
    region: ['Race you across {place}, {player}!', 'Hello, {place}! Try to keep up.'],
    shrine: ['This shrine likes you. I can tell.', 'Shiny! Can we keep it?'],
    waystone: ['One more spark for the collection!', 'I bet they can see that from camp.'],
    combat: ['So much for sneaking in, {player}!', 'Looks like the camp wants company!'],
    low: ['A little less hero, a little more run!', 'Time for a tactical breather!'],
    victory: ['Who’s the chief now, {player}?', 'I’d take a bow if I were you.'],
    idle: ['Are we playing statues? I’m winning.', 'Blink twice if you’re still here.'],
    continue: ['Miss me? {echo} is back on duty!', 'There you are, {player}! My turn to lead?'],
    creature: ['An Emberfox! Quick, act casual.', 'That little flame has paws! Easy now.'],
    trust: ['I think it likes you, {player}!', 'Did you see that tail wag?'],
    rescue: [echoEmbraceLines.playful, 'Caught you! Try landing on your feet.'],
  },
  wise: {
    region: ['Listen, {player}. {place} has its own rhythm.', 'What will {place} teach us?'],
    shrine: ['A shrine remembers every traveller.', 'Take this quiet with you, {player}.'],
    waystone: ['Each light makes the path a little clearer.', 'One stone, many journeys.'],
    combat: ['They see us. Watch how they move.', 'Read the camp, {player}. Then act.'],
    low: ['Survival is a victory too. Retreat.', 'Know when to step away, {player}.'],
    victory: ['The chief is gone. Let the dust settle.', 'Patience won this fight, {player}.'],
    idle: ['Even a pause can teach us something.', 'What do you hear when you stand still?'],
    continue: ['Our path continues, {player}.', 'Time passes. {echo} remembers the way.'],
    creature: ['An Emberfox. Let curiosity bring it closer.', 'Walk softly. The Emberfox is listening.'],
    trust: ['Trust grows a little at a time.', 'Patience has brought you closer, {player}.'],
    rescue: [echoEmbraceLines.wise, 'Breathe, {player}. The path is still open.'],
  },
};

/** Distances in metres, speeds in m/s, times in game seconds. */
export const echoFollow = {
  radius: 0.55, side: 1.95, ahead: 0.65, combatBack: 1.25, enemyClearance: 3.8,
  switchCost: 1.2, combatSide: 2.3,
  maxSpeed: 12, acceleration: 11, braking: 6, sprintCarry: 0.94,
  lookAhead: 0.85, turnAngles: [0, 30, -30, 60, -60, 90, -90, 120, -120],
  snapDistance: 15, snapParticles: 24, snapSpeed: 4,
  cameraClear: 0.92, cameraFade: 1.55, fadeRate: 7,
  height: 0.18, bob: 0.08, bobRate: 1.8, heightRate: 9, turnRate: 5, faceSpeed: 0.4,
  visitRange: 10, visitNear: 3, visitStop: 1.8, visitDuration: 3.8,
  firstVisit: 5, visitInterval: 18, visitSpeed: 2.5,
};

/** The original two Emberfox greetings stay in echoLines for existing saves. */
export const firstMeeting = {
  tidecrane: {
    warm: 'A Tidecrane, {player}! Stand still and let it find its courage.',
    stern: 'Tidecrane ahead. Stop moving. Even a run will scare it off.',
    playful: 'Let’s play statues, {player}. The Tidecrane gets to be the judge.',
    wise: 'Be still as the lake, and the Tidecrane will come to you.',
  },
  mossback: {
    warm: 'See those flowers, {player}? A Mossback carries its garden everywhere.',
    stern: 'Mossback. Be patient. You’ll have to earn its trust slowly.',
    playful: 'That garden just blinked at us! Hello, little Mossback.',
    wise: 'A Mossback takes its time. Give its trust a chance to grow.',
  },
  zephyrhare: {
    warm: 'Look at that Zephyrhare! Try jumping with it, {player}.',
    stern: 'A Zephyrhare. Match its jump and it’ll pay attention.',
    playful: 'A Zephyrhare! Bet you can’t jump as high as those ears.',
    wise: 'The Zephyrhare speaks in leaps. Answer it with one of your own.',
  },
} as const;
