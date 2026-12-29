<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch, watchEffect } from 'vue';
import { LANGS, days, fill, firstLang, locale, saveLang, span, TEXT, when } from './i18n.ts';
import type { Lang } from './i18n.ts';
import { loadHistory, setMode, useLive } from './live.ts';
import type { History, Mode, Note, Range, State } from './live.ts';
import Strip from './Strip.vue';
import type { Bar } from './Strip.vue';

const LINKS: Record<string, string> = { site: '/', korpus: '/demos/konfigurator/', pauza: '/demos/cafe/', kante: '/demos/booking/', bilanz: '/demos/sales/' };
const RANGES: Range[] = ['hour', 'day', 'quarter'], MODES: Mode[] = ['ok', 'slow', 'off'];
const lang = ref<Lang>(firstLang()), t = computed(() => TEXT[lang.value]);
watchEffect(() => { document.documentElement.lang = lang.value; document.title = t.value.page; });

const { snap, lab, lost, skew } = useLive();
const now = ref(Date.now()), clock = window.setInterval(() => { now.value = Date.now(); }, 1000);
onBeforeUnmount(() => clearInterval(clock));

const range = ref<Range>('hour'), hist = shallowRef<History | null>(null);
watch([range, () => snap.value?.checked], async () => {
  const want = range.value;
  try { const h = await loadHistory(want); if (want === range.value) hist.value = h; } catch { /* останется прежняя история, следующая проверка повторит запрос */ }
}, { immediate: true });

const name = (id: string) => t.value.what[id]?.[0] ?? id;
const overall = computed<State>(() => { const s = snap.value?.services.map((x) => x.state) ?? []; return s.includes('down') ? 'down' : s.includes('slow') ? 'slow' : !s.length || s.includes('unknown') ? 'unknown' : 'up'; });
const title = computed(() => {
  if (lost.value) return t.value.lost;
  const n = snap.value?.services.filter((s) => s.state === overall.value).map((s) => name(s.id)).join(', ') ?? '';
  return { up: t.value.allUp, unknown: t.value.wait, down: snap.value?.services.every((s) => s.state === 'down') ? t.value.allDown : fill(t.value.isDown, { n }), slow: fill(t.value.isSlow, { n }) }[overall.value];
});
const timing = computed(() => {
  const s = snap.value;
  if (lost.value) return t.value.lostNote;
  if (!s?.checked) return '';
  const past = now.value + skew.value - s.checked, left = s.every - past;
  return left < 1000 ? t.value.soon : fill(t.value.checked, { a: span(past, lang.value), b: span(left, lang.value) });
});
const certDays = computed(() => snap.value?.cert ? Math.max(0, Math.floor((snap.value.cert - now.value) / 864e5)) : null);
const ms = (n: number) => `${new Intl.NumberFormat(locale(lang.value)).format(n)} ${t.value.ms}`;

function bars(id: string): Bar[] {
  const h = hist.value;
  if (!h) return [];
  return (h.services[id]?.bins ?? []).map((b, i) => {
    const at = h.end - (h.n - i) * h.step;
    const label = h.range === 'quarter' ? when(Date.now() - (h.n - 1 - i) * 864e5, lang.value, { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }) : when(at, lang.value, { hour: '2-digit', minute: '2-digit' });
    if (!b) return { ms: null, text: fill(t.value.binNone, { t: label }) };
    return { ms: b.ms, level: b.level, text: b.fails ? fill(t.value.binFail, { t: label, f: b.fails, n: b.total }) : fill(t.value.bin, { t: label, ms: ms(b.ms), n: b.total }) };
  });
}
const uptime = (id: string) => { const u = hist.value?.services[id]?.uptime; return u === null || u === undefined ? t.value.noData : new Intl.NumberFormat(locale(lang.value), { style: 'percent', maximumFractionDigits: 2 }).format(Math.floor(u * 1e4) / 1e4); };

const why = (e: string) => t.value.err[e] ?? fill(t.value.http, { n: e.replace('HTTP ', '') });
const sec = (at: number) => when(at, lang.value, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const labBars = computed<Bar[]>(() => {
  const c = lab.value?.checks ?? [], pad: Bar[] = Array.from({ length: Math.max(0, 45 - c.length) }, () => ({ ms: null, text: t.value.noData }));
  return [...pad, ...c.slice(-45).map((x): Bar => ({ ms: x.ms, level: x.error ? 2 : x.ms > 1000 ? 1 : 0, text: `${sec(x.at)}: ${x.error ? why(x.error) : ms(x.ms)}` }))];
});
const line = (n: Note) => fill(t.value.note[n.type], { e: n.error ? why(n.error) : '', s: span(n.ms ?? 0, lang.value), ms: ms(n.ms ?? 0) });
const problem = ref('');
async function change(m: Mode) {
  if (!lab.value) return;
  problem.value = '';
  try { await setMode(lab.value.room, m); lab.value = { ...lab.value, mode: m }; } catch { problem.value = t.value.error; }
}
</script>

<template>
  <div class="top" :class="lost ? 'unknown' : overall">
    <header>
      <a class="logo" href="/demos/status/">PULS</a><a class="demo" href="/">{{ t.demo }}</a>
      <div class="seg" role="group" :aria-label="t.lang"><button v-for="l in LANGS" :key="l" type="button" :aria-pressed="lang === l" @click="lang = l; saveLang(l)">{{ l.toUpperCase() }}</button></div>
    </header>
    <h1 role="status">{{ title }}</h1>
    <p class="timing">{{ timing }}</p>
  </div>
  <main>
    <section class="services">
      <div class="head"><h2>{{ t.services }}</h2>
        <div class="seg" role="group" :aria-label="t.range"><button v-for="r in RANGES" :key="r" type="button" :aria-pressed="range === r" @click="range = r">{{ t[r] }}</button></div></div>
      <ul v-if="snap">
        <li v-for="s in snap.services" :key="s.id">
          <div class="who"><a :href="LINKS[s.id]">{{ name(s.id) }}</a><small>{{ t.what[s.id]?.[1] }}</small></div>
          <p class="state" :class="s.state"><i aria-hidden="true" />{{ t.st[s.state] }}<small v-if="s.ms !== null">{{ ms(s.ms) }}</small></p>
          <Strip :bars="bars(s.id)" :label="`${name(s.id)}, ${t[range]}: ${uptime(s.id)} ${t.uptime}`" :from="t.ago[range]" :to="t.now" />
          <p class="share"><b>{{ uptime(s.id) }}</b><small>{{ t.uptime }}</small></p>
        </li>
      </ul>
      <p class="facts"><span>{{ t.legend }}</span><span v-if="snap?.since">{{ fill(t.since, { d: when(Date.parse(snap.since + 'T12:00:00Z'), lang, { day: 'numeric', month: 'long', year: 'numeric' }) }) }}</span><span v-if="certDays !== null">{{ fill(t.cert, { n: days(certDays, lang) }) }}</span></p>
    </section>

    <section class="lab" :class="lab?.state">
      <div class="lab-main">
        <h2>{{ t.lab }}</h2><p>{{ t.labText }}</p>
        <div class="modes" role="group" :aria-label="t.mode"><button v-for="m in MODES" :key="m" type="button" :class="m" :disabled="!lab || lost" :aria-pressed="lab?.mode === m" @click="change(m)">{{ t.modes[m] }}</button></div>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <Strip :bars="labBars" :label="t.labStrip" from="" :to="t.now" />
      </div>
      <div class="lab-log">
        <p class="verdict" role="status">{{ t.st[lab?.state ?? 'unknown'] }}</p>
        <ol><li v-for="n in [...(lab?.notes ?? [])].reverse().slice(0, 6)" :key="`${n.at}${n.type}`" :class="n.type"><time>{{ sec(n.at) }}</time>{{ line(n) }}</li></ol>
      </div>
    </section>

    <div class="two">
      <section><h2>{{ t.history }}</h2>
        <p v-if="snap && !snap.incidents.length">{{ t.none }}</p>
        <ul v-else-if="snap" class="incidents"><li v-for="i in snap.incidents" :key="i.id"><b>{{ name(i.service) }}</b> {{ why(i.error) }}<small>{{ when(i.start, lang, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }}, {{ i.end ? fill(t.lasted, { s: span(i.end - i.start, lang) }) : t.going }}</small></li></ul>
      </section>
      <section><h2>{{ t.how }}</h2><p v-for="x in t.howText" :key="x">{{ x }}</p></section>
    </div>
  </main>
</template>
