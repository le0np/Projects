import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudio, soundScene, soundFor, volume } from '../src/audio.js';
import { SOUND } from '../src/data.js';
import { actionFor, keymap } from '../src/keys.js';

test('Node has no audio side effects and can run all controls', () => {
  const engine = createAudio({});
  engine.unlock();
  engine.mix();
  engine.play('fair');
  engine.update({ clock: 360, weather: 'rain' }, false);
  engine.hide(true);
  assert.equal(actionFor(keymap(), 'N'), 'mute');
});

test('sliders accept silence, clamp bad saves and default to quiet music', () => {
  assert.equal(volume({music:0}, 'music'), 0);
  assert.equal(volume({ambient:-3}, 'ambient'), 0);
  assert.equal(volume({effects:102}, 'effects'), 1);
  assert.ok(volume({},'effects') > volume({},'ambient'));
  assert.ok(volume({},'ambient') > volume({},'music'));
});

test('sale threshold, sleep and farm events select the right effects', () => {
  for (const type of ['sale', 'marketsale', 'posted']) {
    assert.equal(soundFor({type, money:SOUND.largeSale - 1}), 'coin');
    assert.equal(soundFor({type, money:SOUND.largeSale}), 'bonus');
  }
  for (const type of ['plant','water','harvest','clear','chopped','quarried','laid',
    'hatched','eggs','honey','caught','sprint','fair','slept','passout']) assert.ok(soundFor({type}), type);
  assert.equal(soundFor({type:'unrelated'}), undefined);
});

test('ambient layers follow weather, time, animation settings and the fair', () => {
  assert.deepEqual(soundScene(360,'sun',true,false), {tune:'day',bed:'wind',call:'birds'});
  assert.deepEqual(soundScene(1200,'sun',false,false), {tune:'evening',bed:null,call:'crickets'});
  assert.deepEqual(soundScene(1020,'rain',false,false), {tune:'evening',bed:'rain',call:null});
  assert.deepEqual(soundScene(360,'rain',true,true), {tune:'fair',bed:null,call:null});
  assert.equal(soundScene(1500,'sun',true,false).call,'crickets');
});

test('music joins on consecutive beats and slows down in the evening', () => {
  assert.ok(SOUND.tunes.evening.beat > SOUND.tunes.day.beat);
  assert.ok(SOUND.changePause >= 1 && SOUND.changePause <= 3);
  for (const {notes} of Object.values(SOUND.tunes)) assert.ok(notes[0] && notes.at(-1));
});
