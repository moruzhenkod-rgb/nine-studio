<script setup lang="ts">
import { computed, ref } from 'vue';

export type Bar = { ms: number; level: 0 | 1 | 2; text: string } | { ms: null; text: string };
const props = defineProps<{ bars: Bar[]; label: string; from: string; to: string }>();
const at = ref<number | null>(null);
const top = computed(() => Math.max(120, ...props.bars.map((b) => b.ms ?? 0)));
// Корень сглаживает выбросы: обычные ответы остаются различимы рядом с медленными
const height = (b: Bar) => b.ms === null ? undefined : `${b.level === 2 ? 100 : 14 + 80 * Math.sqrt(b.ms / top.value)}%`;
function move(e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  at.value = Math.min(props.bars.length - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * props.bars.length)));
}
function key(e: KeyboardEvent) {
  const n = props.bars.length, to = { ArrowLeft: (at.value ?? n) - 1, ArrowRight: (at.value ?? n - 2) + 1, Home: 0, End: n - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  at.value = Math.min(n - 1, Math.max(0, to));
}
</script>

<template>
  <div class="strip">
    <div class="bars" role="group" tabindex="0" :aria-label="label" @pointermove="move" @pointerdown="move" @pointerleave="at = null" @keydown="key" @blur="at = null">
      <i v-for="(b, i) in bars" :key="i" :class="[b.ms === null ? 'none' : `l${b.level}`, { on: i === at }]" :style="{ height: height(b) }" />
    </div>
    <p v-if="at !== null && bars[at]" class="read" role="status">{{ bars[at]!.text }}</p>
    <p v-else class="read ends"><span>{{ from }}</span><span>{{ to }}</span></p>
  </div>
</template>
