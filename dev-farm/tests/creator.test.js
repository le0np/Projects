import test from 'node:test';
import assert from 'node:assert/strict';
import { bindCreator } from '../src/creator.js';

function creator(fresh = true) {
  const dialog = Object.assign(new EventTarget(), {
    open: true,
    close() {
      this.open = false;
      queueMicrotask(() => this.dispatchEvent(new Event('close')));
    },
    showModal() { this.open = true; },
  });
  const form = {
    valid: true,
    checkValidity() { return this.valid; },
    reportValidity() { this.reported = true; },
    requestSubmit() { this.onsubmit(new Event('submit', { cancelable:true })); },
  };
  const calls = [];
  bindCreator(dialog, form, fresh, () => calls.push('apply'), () => calls.push('cleanup'));
  return {dialog, form, calls};
}

test('second Escape forcing a fresh creator closed submits exactly once', async () => {
  const {dialog, calls} = creator();
  const first = new Event('cancel', {cancelable:true});
  dialog.oncancel(first);
  assert.ok(first.defaultPrevented);
  dialog.close();
  await Promise.resolve();
  assert.deepEqual(calls,['apply','cleanup']);
});

test('normal submit and subsequent close do not start the same farm twice', async () => {
  const {form,calls} = creator();
  form.requestSubmit();
  await Promise.resolve();
  assert.deepEqual(calls,['apply','cleanup']);
});

test('invalid name reopens the fresh creator until corrected', async () => {
  const {dialog,form,calls} = creator();
  form.valid = false;
  dialog.close();
  await Promise.resolve();
  assert.ok(dialog.open && form.reported);
  assert.deepEqual(calls,[]);
  form.valid = true;
  form.requestSubmit();
  await Promise.resolve();
  assert.deepEqual(calls,['apply','cleanup']);
});

test('Escape during appearance editing discards the draft', async () => {
  const {dialog,calls} = creator(false);
  const cancel = new Event('cancel', {cancelable:true});
  dialog.oncancel(cancel);
  assert.ok(!cancel.defaultPrevented);
  dialog.close();
  await Promise.resolve();
  assert.deepEqual(calls,['cleanup']);
});
