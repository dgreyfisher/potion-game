// src/main.ts
import { createCharacter } from './core/character';
import { inspectCharacter } from './core/description';
import { Registry } from './core/registry';
import type { CharacterState, PotionSpec } from './core/types';
import { applyPotion } from './core/potions';

// --- Simple dev UI wiring ---
const out = document.getElementById('out')!;
const app = document.getElementById('app')!;

// UI container
const ui = document.createElement('div');
ui.style.margin = '1rem 0';
ui.innerHTML = `
  <div style="display:flex; gap:.5rem; flex-wrap:wrap; align-items:center;">
    <button id="newChar">New Character</button>
    <select id="potionSelect"></select>
    <button id="applyPotion">Apply Potion</button>
  </div>
  <div style="margin-top:1rem;">
    <h3 style="margin:.75rem 0;">Description</h3>
    <pre id="desc"></pre>
    <h3 style="margin:.75rem 0;">Change Log</h3>
    <pre id="log"></pre>
  </div>
`;
app.appendChild(ui);

const sel = ui.querySelector<HTMLSelectElement>('#potionSelect')!;
const btnNew = ui.querySelector<HTMLButtonElement>('#newChar')!;
const btnApply = ui.querySelector<HTMLButtonElement>('#applyPotion')!;
const desc = ui.querySelector<HTMLPreElement>('#desc')!;
const log = ui.querySelector<HTMLPreElement>('#log')!;

let state: CharacterState;

function refresh() {
  desc.textContent = inspectCharacter(state);

  log.textContent = state.history.slice(-5).map(e => {
    const p = Registry.getPotion(e.potionId);
    const title = p ? `${p.name} (${p.id})` : e.potionId;
    const date = new Date(e.time).toLocaleTimeString();

    const nar = e.narration
      ? [
          e.narration.during ? `  → During: ${e.narration.during}` : null,
          e.narration.after  ? `  → After:  ${e.narration.after}`  : null
        ].filter(Boolean).join('\n')
      : '';

    const changes = e.changes.length
      ? e.changes.map(c => ` • ${c.partId}.${c.attr}: ${JSON.stringify(c.before)} → ${JSON.stringify(c.after)}`).join('\n')
      : ' • (no attribute changes recorded)';

    return `[Round ${e.round} — ${date}] ${title}\n${nar}${nar ? '\n' : ''}${changes}`;
  }).join('\n\n') || '(no changes yet)';
}


function populatePotions() {
  const list = Registry.listPotions();
  sel.innerHTML = '';
  for (const p of list) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (weirdness ${p.weirdness ?? 0})`;
    sel.appendChild(opt);
  }
}

function newCharacter() {
  // robust random 32-bit seed
  const seed =
    (window.crypto && 'getRandomValues' in window.crypto)
      ? window.crypto.getRandomValues(new Uint32Array(1))[0]
      : Math.floor(Math.random() * 0x1_0000_0000); // fallback

  state = createCharacter(
    'Jill',
    { subject: 'they', object: 'them', possessive: 'their' },
    'Human',
    seed
  );
  state.history = [];
  refresh();

  // (optional) show the seed in console for reproducible debugging
  console.log('New character seed:', seed);
}

btnNew.onclick = newCharacter;
btnApply.onclick = () => {
  const pid = sel.value;
  const p = Registry.getPotion(pid) as PotionSpec | undefined;
  if (!p) return;
  applyPotion(state, p);
  refresh();
};

populatePotions();
newCharacter();

// initial console message
out.textContent = [
  'Engine loaded. Use the UI above:',
  ' • New Character — rolls a fresh Jill',
  ' • Apply Potion — applies the selected potion',
  '',
  'We will expand parts and potions next.'
].join('\n');
