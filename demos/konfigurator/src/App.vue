<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import * as M from './model';
import { FINISH_COLOR } from './textures';
import { LANGS, euro, lang, setLang, t } from './i18n';
import PlanView from './PlanView.vue';
import type { FurnitureScene } from './scene';

const WALLS = ['#b9c5c4', '#e6e6e1', '#c9a994', '#5e7178', '#7e8a72'];

const config = shallowRef<M.Config>(M.decode(location.hash) ?? M.PRESETS.living);
const selected = ref<number | null>(null);
const view = reactive({ wall: WALLS[0], opened: false, decor: true, dimensions: true });
const failed = ref(false);
const toast = ref('');
const past = ref<M.Config[]>([]);

const cost = computed(() => M.price(config.value));
const parts = computed(() => M.parts(config.value));
const kg = computed(() => M.weight(config.value));
const cols = computed(() => M.colRange(config.value));
const rows = computed(() => M.rowRange(config.value));
const span = computed(() => Math.round(M.cellWidth(config.value)));
const hasMovers = computed(() => config.value.cells.some((k) => k !== 'open'));
const picked = computed(() => (selected.value === null ? null : config.value.cells[selected.value]));
const dark = computed(() => config.value.led || view.wall === '#5e7178' || view.wall === '#7e8a72');

/* ---------- Изменения и отмена ---------- */
let mark = 0;
function commit(next: M.Config) {
  const before = config.value;
  if (M.encode(next) === M.encode(before)) return;
  // Движение ползунка — одно действие, а не двадцать
  if (Date.now() - mark > 500) past.value = [...past.value.slice(-49), before];
  mark = Date.now();
  config.value = next;
  if (next.cols !== before.cols || next.rows !== before.rows) selected.value = null;
}
const set = (patch: Partial<M.Config>) => commit(M.update(config.value, patch));
function undo() {
  const last = past.value.at(-1);
  if (!last) return;
  past.value = past.value.slice(0, -1);
  config.value = last;
  selected.value = null;
  mark = 0;
}
function preset(id: M.PresetId) {
  mark = 0;
  selected.value = null;
  commit(M.PRESETS[id]);
}
function setKind(kind: M.CellKind) {
  if (selected.value === null) return;
  mark = 0;
  set({ cells: config.value.cells.map((k, i) => (i === selected.value ? kind : k)) });
}
function fillRow() {
  if (selected.value === null) return;
  mark = 0;
  const row = Math.floor(selected.value / config.value.cols);
  const kind = config.value.cells[selected.value];
  set({ cells: config.value.cells.map((k, i) => (Math.floor(i / config.value.cols) === row ? kind : k)) });
}
const pick = (i: number | null) => { selected.value = selected.value === i ? null : i; };

/* ---------- Цена плавно досчитывает до новой ---------- */
const shown = ref(cost.value.total);
let raf = 0;
watch(() => cost.value.total, (to) => {
  cancelAnimationFrame(raf);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { shown.value = to; return; }
  const from = shown.value;
  const start = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, Math.max(0, (now - start) / 350));
    shown.value = Math.round(from + (to - from) * (1 - (1 - k) ** 3));
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
});

/* ---------- 3D ---------- */
const stage = ref<HTMLElement>();
const lw = ref<HTMLElement>();
const lh = ref<HTMLElement>();
const ld = ref<HTMLElement>();
const bar = ref<HTMLElement>();
let scene: FurnitureScene | null = null;
let gone = false;
const options = () => ({ ...view, selected: selected.value });

onMounted(async () => {
  try {
    const { FurnitureScene } = await import('./scene');
    if (gone) return;
    scene = new FurnitureScene(stage.value!, { width: lw.value!, height: lh.value!, depth: ld.value!, toolbar: bar.value! }, pick);
    scene.setConfig(config.value, options());
  } catch (e) {
    console.warn('3D', e);
    failed.value = true;
  }
  addEventListener('keydown', onKey);
  addEventListener('hashchange', onHash);
});
onBeforeUnmount(() => {
  gone = true;
  removeEventListener('keydown', onKey);
  removeEventListener('hashchange', onHash);
  scene?.destroy();
});
watch(config, (c) => {
  scene?.setConfig(c, options());
  history.replaceState(null, '', '#' + M.encode(c));
});
watch(() => view.decor, () => scene?.setConfig(config.value, options()));
watch([() => view.wall, () => view.opened, () => view.dimensions, selected, lang], async () => {
  await nextTick();
  scene?.setView(options());
});

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); undo(); }
  if (e.key === 'Escape' && !spec.value?.open) selected.value = null;
}
function onHash() {
  const c = M.decode(location.hash);
  if (c) commit(c);
}

/* ---------- Файлы и ссылка ---------- */
const spec = ref<HTMLDialogElement>();
let toastTimer = 0;
function say(text: string) {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast.value = ''; }, 2600);
}
async function share() {
  history.replaceState(null, '', '#' + M.encode(config.value));
  try {
    await navigator.clipboard.writeText(location.href);
    say(t('shared'));
  } catch { say(t('shareFail')); }
}
function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const fileName = computed(() => `korpus-${config.value.width}x${config.value.height}x${config.value.depth}`);
async function photo() {
  const b = await scene?.snapshot();
  if (b) save(b, `${fileName.value}.png`);
}
const partName = (id: M.PartId) => t(id === 'door' ? 'p_door' : id === 'plinth' ? 'p_plinth' : id);
const materialName = (m: M.Part['material']) => t(m === 'glass' ? 'm_glass' : m);
function csv() {
  const lines = [[t('part'), t('qty'), 'A', 'B', 'T', t('material')], ...parts.value.map((p) => [partName(p.id), p.qty, p.a, p.b, p.t, materialName(p.material)])];
  // BOM и точка с запятой — чтобы Excel сразу открыл таблицу правильно
  save(new Blob(['\uFEFF' + lines.map((l) => l.join(lang.value === 'en' ? ',' : ';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }), `${fileName.value}.csv`);
}

const DIMS = ['width', 'height', 'depth'] as const;
const KIND_ICON: Record<M.CellKind, string> = {
  open: 'M4 4h16v16H4z',
  door: 'M4 4h16v16H4zM16 10v4',
  glass: 'M4 4h16v16H4zM8 13l5-5M9 17l8-8',
  drawer: 'M4 4h16v16H4zM4 12h16M10 8h4M10 16h4',
};
</script>

<template>
  <div class="lg:grid lg:h-full lg:grid-cols-[minmax(0,1fr)_400px]">
    <!-- Комната -->
    <main ref="stage" class="sticky top-0 z-10 h-[48svh] overflow-hidden transition-colors duration-300 lg:relative lg:h-full" :style="{ background: view.wall }">
      <p v-if="failed" class="absolute inset-0 grid place-items-center p-10 text-center">{{ t('no3d') }}</p>
      <div ref="lw" class="dim invisible">{{ config.width }} {{ t('cm') }}</div>
      <div ref="lh" class="dim invisible">{{ config.height }} {{ t('cm') }}</div>
      <div ref="ld" class="dim invisible">{{ config.depth }} {{ t('cm') }}</div>

      <div ref="bar" class="invisible absolute left-0 top-0 hidden gap-1 rounded-2xl bg-white p-1.5 shadow-lg lg:flex" role="group" :aria-label="t('cells')">
        <button v-for="k in M.CELL_KINDS" :key="k" type="button" :aria-pressed="picked === k" :title="t(k)" :aria-label="t(k)"
          class="grid size-10 place-items-center rounded-xl text-mute hover:text-ink aria-pressed:bg-ink aria-pressed:text-white" @click="setKind(k)">
          <svg class="ico" viewBox="0 0 24 24"><path :d="KIND_ICON[k]" /></svg>
        </button>
      </div>

      <header class="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 lg:p-7" :class="dark ? 'text-white' : 'text-ink'">
        <div>
          <h1 class="text-xl font-extrabold tracking-[.02em] lg:text-[28px]">KORPUS</h1>
          <a href="/#projects" class="mt-0.5 inline-block py-1 text-[13px] underline decoration-1 underline-offset-4 hover:decoration-2">{{ t('demo') }} {{ t('home') }}</a>
        </div>
        <div class="flex rounded-full bg-white/90 p-1 text-[13px] font-semibold text-ink shadow-sm" role="group" aria-label="Sprache / Язык / Language">
          <button v-for="l in LANGS" :key="l" type="button" :aria-pressed="lang === l" class="min-h-9 rounded-full px-3 uppercase aria-pressed:bg-ink aria-pressed:text-white" @click="setLang(l)">{{ l }}</button>
        </div>
      </header>

      <div v-if="!failed" class="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 lg:p-7">
        <div class="flex gap-1.5 lg:gap-2">
          <button type="button" class="tool" :disabled="!hasMovers" :aria-pressed="view.opened" :title="t(view.opened ? 'viewClose' : 'viewOpen')" :aria-label="t('viewOpen')" @click="view.opened = !view.opened">
            <svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM5 4l8 3v16l-8-3M10 13.5v1.5" /></svg>
          </button>
          <button type="button" class="tool" :aria-pressed="view.dimensions" :title="t('viewDims')" :aria-label="t('viewDims')" @click="view.dimensions = !view.dimensions">
            <svg viewBox="0 0 24 24"><path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4" /></svg>
          </button>
          <button type="button" class="tool" :aria-pressed="view.decor" :title="t('viewDecor')" :aria-label="t('viewDecor')" @click="view.decor = !view.decor">
            <svg viewBox="0 0 24 24"><path d="M4 5h4v15H4zM8 7h4v13H8zM13.5 7.6l3.8-1 3.4 12.6-3.8 1z" /></svg>
          </button>
          <button type="button" class="tool" :title="t('photo')" :aria-label="t('photo')" @click="photo">
            <svg viewBox="0 0 24 24"><path d="M3 8h4l2-3h6l2 3h4v11H3z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
          <button type="button" class="tool" :disabled="!past.length" :title="`${t('undo')} (Ctrl+Z)`" :aria-label="t('undo')" @click="undo">
            <svg viewBox="0 0 24 24"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-3" /></svg>
          </button>
        </div>
        <div class="hidden rounded-full bg-white/90 p-1.5 shadow-sm sm:flex" role="group" :aria-label="t('wallColor')">
          <button v-for="(w, i) in WALLS" :key="w" type="button" :aria-label="`${t('wallColor')} ${i + 1}`" :aria-pressed="view.wall === w" class="grid size-8 place-items-center rounded-full aria-pressed:ring-2 aria-pressed:ring-ink" @click="view.wall = w">
            <span class="size-6 rounded-full border border-black/15" :style="{ background: w }" />
          </button>
        </div>
      </div>
    </main>

    <!-- Настройки -->
    <aside class="relative flex flex-col bg-sheet lg:h-full lg:min-h-0 lg:border-l lg:border-rule">
      <div class="flex-1 px-5 pb-8 lg:overflow-y-auto lg:px-7">
        <section class="pt-6">
          <h2 class="text-[17px] font-semibold">{{ t('presets') }}</h2>
          <div class="mt-3 grid grid-cols-4 gap-2">
            <button v-for="(p, id) in M.PRESETS" :key="id" type="button" class="group text-[12.5px] leading-tight" @click="preset(id)">
              <span class="mb-1.5 block h-16 rounded-xl bg-[#e4eae9] p-2 transition-colors group-hover:bg-[#d6dfdd]"><PlanView :config="p" /></span>{{ t(id) }}
            </button>
          </div>
        </section>

        <section class="mt-7 border-t border-rule pt-6">
          <h2 class="text-[17px] font-semibold">{{ t('size') }}</h2>
          <label v-for="d in DIMS" :key="d" class="mt-3 block">
            <span class="flex items-baseline justify-between text-[15px]"><span>{{ t(d) }}</span><b class="font-semibold">{{ config[d] }} {{ t('cm') }}</b></span>
            <input type="range" :min="M.LIMITS[d].min" :max="M.LIMITS[d].max" :step="M.LIMITS[d].step" :value="config[d]"
              :style="{ '--ticks': (M.LIMITS[d].max - M.LIMITS[d].min) / (d === 'depth' ? 5 : 10) }" :aria-valuetext="`${config[d]} ${t('cm')}`"
              @input="set({ [d]: Number(($event.target as HTMLInputElement).value) })">
          </label>
        </section>

        <section class="mt-7 border-t border-rule pt-6">
          <h2 class="text-[17px] font-semibold">{{ t('cells') }}</h2>
          <div class="mt-3 grid grid-cols-2 gap-3">
            <div v-for="[k, r] in ([['cols', cols], ['rows', rows]] as const)" :key="k" role="group" :aria-label="t(k)">
              <span class="text-[15px]">{{ t(k) }}</span>
              <div class="mt-1.5 flex items-center justify-between rounded-xl bg-[#e4eae9] p-1">
                <button type="button" class="size-10 rounded-lg bg-white text-xl shadow-sm" :aria-label="t('less')" :disabled="config[k] <= r.min" @click="set({ [k]: config[k] - 1 })">−</button>
                <output class="font-semibold">{{ config[k] }}</output>
                <button type="button" class="size-10 rounded-lg bg-white text-xl shadow-sm" :aria-label="t('more')" :disabled="config[k] >= r.max" @click="set({ [k]: config[k] + 1 })">+</button>
              </div>
            </div>
          </div>
          <div v-if="M.sags(config)" class="mt-4 rounded-xl border border-pencil/40 bg-pencil/8 p-3.5 text-[14px] leading-snug" role="status">
            {{ t('sag', { w: span }) }}
            <button type="button" class="mt-1 block py-1 font-semibold text-pencil underline underline-offset-4" @click="commit(M.fixSag(config))">{{ t('sagFix') }}</button>
          </div>
          <div class="mt-5"><PlanView :config="config" :selected="selected" pickable @pick="pick" /></div>
          <p v-if="selected === null" class="mt-3 text-[14px] text-mute">{{ t('cellsHint') }}</p>
          <div v-else class="mt-4">
            <div class="mb-2 flex items-center justify-between text-[14px]">
              <span>{{ t('cell', { r: Math.floor(selected / config.cols) + 1, c: (selected % config.cols) + 1 }) }}</span>
              <button v-if="config.cols > 1" type="button" class="py-1 underline underline-offset-4" @click="fillRow">{{ t('rowFill') }}</button>
            </div>
            <div class="seg">
              <button v-for="k in M.CELL_KINDS" :key="k" type="button" :aria-pressed="picked === k" class="!min-h-14 flex-col !gap-1 !text-[12px]" @click="setKind(k)">
                <svg class="ico" viewBox="0 0 24 24"><path :d="KIND_ICON[k]" /></svg>{{ t(k) }}
              </button>
            </div>
          </div>
        </section>

        <section class="mt-7 border-t border-rule pt-6">
          <h2 class="text-[17px] font-semibold">{{ t('finish') }}</h2>
          <div v-for="k in (['body', 'front'] as const)" :key="k" class="mt-4" role="group" :aria-label="t(k)">
            <div class="flex justify-between text-[15px]"><span>{{ t(k) }}</span><b class="font-semibold">{{ t(config[k]) }}</b></div>
            <div class="mt-2 grid grid-cols-6 gap-2">
              <button v-for="f in M.FINISHES" :key="f" type="button" :aria-label="t(f)" :title="t(f)" :aria-pressed="config[k] === f"
                class="h-12 rounded-xl border border-black/10 ring-offset-2 ring-offset-sheet aria-pressed:ring-2 aria-pressed:ring-ink" :style="{ background: FINISH_COLOR[f] }" @click="set({ [k]: f })" />
            </div>
          </div>
        </section>

        <section class="mt-7 border-t border-rule pt-6">
          <h2 class="text-[17px] font-semibold">{{ t('details') }}</h2>
          <div class="mt-4 text-[15px]">{{ t('base') }}</div>
          <div class="seg mt-2" role="group" :aria-label="t('base')"><button v-for="b in M.BASES" :key="b" type="button" :aria-pressed="config.base === b" @click="set({ base: b })">{{ t(b) }}</button></div>
          <div class="mt-4 text-[15px]">{{ t('handle') }}</div>
          <div class="seg mt-2" role="group" :aria-label="t('handle')"><button v-for="h in M.HANDLES" :key="h" type="button" :aria-pressed="config.handle === h" @click="set({ handle: h })">{{ t(h) }}</button></div>
          <label v-for="[k, note] in ([['led', 'ledNote'], ['assembly', 'assemblyNote']] as const)" :key="k" class="mt-5 flex cursor-pointer items-center justify-between gap-4">
            <span class="text-[15px]">{{ t(k) }}<small class="block text-[13px] text-mute">{{ t(note) }}</small></span>
            <input type="checkbox" role="switch" class="peer sr-only" :checked="config[k]" @change="set({ [k]: !config[k] })">
            <span class="relative h-7 w-12 shrink-0 rounded-full bg-[#aab6b6] transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-ink peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pencil" aria-hidden="true" />
          </label>
          <p class="mt-7 text-[13px] leading-relaxed text-mute">{{ t('demoNote') }}</p>
        </section>
      </div>

      <footer class="sticky bottom-0 z-20 border-t border-rule bg-white px-5 pb-[max(.9rem,env(safe-area-inset-bottom))] pt-3.5 lg:px-7 lg:pb-6 lg:pt-5">
        <div class="flex items-end justify-between gap-4">
          <div>
            <div class="text-[13px] text-mute">{{ t('total') }}</div>
            <div class="text-[30px] font-bold leading-none tracking-[-.02em] lg:text-[38px]">{{ euro.format(shown) }}</div>
            <span class="sr-only" role="status">{{ euro.format(cost.total) }}</span>
          </div>
          <div class="text-right text-[13px] text-mute">{{ t('weight') }}<b class="block text-[15px] font-semibold text-ink">{{ kg }} {{ t('kg') }}</b></div>
        </div>
        <div class="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button type="button" class="min-h-12 rounded-xl bg-ink px-5 font-semibold text-white transition-colors hover:bg-[#33403f]" @click="spec?.showModal()">{{ t('spec') }}</button>
          <button type="button" class="flex min-h-12 items-center gap-2 rounded-xl border border-ink/25 px-4 font-semibold hover:border-ink" @click="share">
            <svg class="ico" viewBox="0 0 24 24"><path d="M10 14a4 4 0 006 0l3-3a4.2 4.2 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4.2 4.2 0 006 6l1-1" /></svg>{{ t('share') }}
          </button>
        </div>
      </footer>
    </aside>

    <dialog ref="spec" class="m-auto max-h-[88svh] w-[min(720px,calc(100vw-24px))] overflow-y-auto rounded-2xl bg-white p-5 text-ink sm:p-8" aria-labelledby="specTitle" @click.self="spec?.close()">
      <div class="flex items-start justify-between gap-4">
        <h2 id="specTitle" class="text-2xl font-bold">{{ t('specTitle') }}</h2>
        <button type="button" class="grid size-11 shrink-0 place-items-center rounded-full bg-[#e4eae9]" :aria-label="t('close')" @click="spec?.close()"><svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
      <table class="mt-4 w-full text-left text-[13px] sm:text-[15px]">
        <thead class="text-[13px] text-mute"><tr class="border-b border-rule"><th class="py-2 font-normal">{{ t('part') }}</th><th class="px-1 text-right font-normal sm:px-2">{{ t('qty') }}</th><th class="px-1 text-right font-normal sm:px-2">{{ t('dims') }}</th><th class="pl-1 sm:pl-2 font-normal">{{ t('material') }}</th></tr></thead>
        <tbody><tr v-for="p in parts" :key="p.id" class="border-b border-rule"><td class="hyphens-auto py-2.5 [overflow-wrap:anywhere]">{{ partName(p.id) }}</td><td class="px-1 text-right sm:px-2">{{ p.qty }}</td><td class="whitespace-nowrap px-1 text-right text-[12px] sm:px-2 sm:text-[15px]">{{ p.a }} × {{ p.b }} × {{ p.t }}</td><td class="pl-1 sm:pl-2">{{ materialName(p.material) }}</td></tr></tbody>
      </table>
      <button type="button" class="mt-4 min-h-11 rounded-xl border border-ink/25 px-4 font-semibold hover:border-ink" @click="csv">{{ t('csv') }}</button>
      <h3 class="mt-8 text-lg font-semibold">{{ t('priceTitle') }}</h3>
      <dl class="mt-2">
        <div v-for="l in cost.lines" :key="l.id" class="flex justify-between border-b border-rule py-2.5 text-[15px]"><dt>{{ t(`l_${l.id}`) }}</dt><dd>{{ euro.format(l.amount) }}</dd></div>
        <div class="flex justify-between py-3 text-lg font-bold"><dt>{{ t('total') }}</dt><dd>{{ euro.format(cost.total) }}</dd></div>
      </dl>
    </dialog>

    <div class="pointer-events-none fixed inset-x-0 bottom-36 z-50 grid place-items-center" role="status"><span v-if="toast" class="rounded-full bg-ink px-5 py-3 text-[15px] text-white shadow-lg">{{ toast }}</span></div>
  </div>
</template>
