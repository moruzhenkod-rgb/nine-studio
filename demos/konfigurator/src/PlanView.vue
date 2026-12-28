<script setup lang="ts">
// Плоский вид спереди: миниатюра для готовых вариантов и схема для выбора секции
import { computed } from 'vue';
import { BASE_HEIGHT, type Config } from './model';
import { FINISH_COLOR } from './textures';
import { t } from './i18n';

const props = defineProps<{ config: Config; selected?: number | null; pickable?: boolean }>();
const emit = defineEmits<{ pick: [cell: number] }>();
const base = computed(() => BASE_HEIGHT[props.config.base]);
const H = computed(() => props.config.height - base.value);
const cw = computed(() => props.config.width / props.config.cols);
const ch = computed(() => H.value / props.config.rows);
const label = (i: number) => `${t('cell', { r: Math.floor(i / props.config.cols) + 1, c: (i % props.config.cols) + 1 })}: ${t(props.config.cells[i])}`;
</script>

<template>
  <div v-if="pickable" class="mx-auto grid gap-[3px] rounded-lg p-[3px]"
    :style="{ gridTemplateColumns: `repeat(${config.cols}, 1fr)`, background: FINISH_COLOR[config.body], width: `min(100%, ${190 * config.width / H}px)`, aspectRatio: `${config.width} / ${H}` }">
    <button v-for="(k, i) in config.cells" :key="i" type="button" :aria-label="label(i)" :aria-pressed="selected === i"
      class="relative min-h-0 min-w-0 rounded-[3px] outline-offset-0 transition-shadow aria-pressed:z-10 aria-pressed:ring-3 aria-pressed:ring-pencil"
      :style="{ background: k === 'open' ? '#d5dedc' : k === 'glass' ? '#c3d6d6' : FINISH_COLOR[config.front] }" @click="emit('pick', i)">
      <span v-if="k === 'drawer'" class="absolute inset-x-[30%] top-[30%] h-[2px] rounded bg-ink outline outline-white/60" />
      <span v-if="k === 'door' || k === 'glass'" class="absolute right-[12%] top-[25%] h-[35%] w-[2px] rounded bg-ink outline outline-white/60" />
    </button>
  </div>
  <svg v-else :viewBox="`-4 -4 ${config.width + 8} ${config.height + 8}`" class="h-full w-full" aria-hidden="true">
    <rect :width="config.width" :height="H" :fill="FINISH_COLOR[config.body]" />
    <rect v-for="(k, i) in config.cells" :key="i" :x="(i % config.cols) * cw + 2" :y="Math.floor(i / config.cols) * ch + 2" :width="cw - 4" :height="ch - 4"
      :fill="k === 'open' ? '#d5dedc' : k === 'glass' ? '#c3d6d6' : FINISH_COLOR[config.front]" />
    <template v-if="config.base === 'legs'">
      <rect v-for="x in [6, config.width - 10]" :key="x" :x="x" :y="H" width="4" :height="base" fill="#24272a" />
    </template>
    <rect v-if="config.base === 'plinth'" x="3" :y="H" :width="config.width - 6" :height="base" fill="#24272a" />
  </svg>
</template>
