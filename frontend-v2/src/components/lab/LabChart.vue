<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { init, use } from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { AriaComponent, GridComponent, LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Download } from '@lucide/vue';
import { usePreferences } from '../../stores/preferences.js';

use([BarChart, LineChart, AriaComponent, GridComponent, LegendComponent, TitleComponent, TooltipComponent, CanvasRenderer]);
const props = defineProps({ title: String, subtitle: String, unit: String, labels: Array, series: Array, selected: Number });
const emit = defineEmits(['select']);
const root = ref(null);
const preferences = usePreferences();
let chart;
let resize;
function render(width = root.value?.clientWidth ?? 0) {
  if (!chart || !width) return;
  const narrow = width < 510;
  chart.setOption({
    animation: preferences.motion && props.labels.length < 60,
    animationDuration: 220, animationDurationUpdate: 150,
    backgroundColor: '#fbfbf2',
    textStyle: { color: '#22483f', fontFamily: 'system-ui, "Microsoft YaHei", sans-serif' },
    color: ['#208477', '#a96725', '#6a8eb1'],
    title: { text: props.title, subtext: props.subtitle, left: 10, top: 10,
      textStyle: { fontSize: narrow ? 15 : 19 }, subtextStyle: { color: '#4b675b', fontSize: narrow ? 11 : 12 } },
    aria: { enabled: true },
    legend: props.series.length > 1 ? { left: 14, bottom: 4 } : { show: false },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText' },
    grid: { top: 85, left: narrow ? 44 : 64, right: 16, bottom: props.series.length > 1 ? 66 : 37 },
    xAxis: { type: 'category', data: props.labels,
      axisLabel: { hideOverlap: true, color: '#35594d', interval: props.labels.length > 24 ? 'auto' : undefined },
      axisLine: { lineStyle: { color: '#a7b8a8' } } },
    yAxis: { type: 'value', name: props.unit, ...(props.unit === '%' ? { min:0, max:100 } : {}), axisLabel: { color: '#35594d' },
      splitLine: { lineStyle: { color: '#dbe3d7' } } },
    series: props.series.map(series => ({ ...series, barMaxWidth: 44, showSymbol: props.labels.length < 16,
      data: series.type === 'line' || props.selected === undefined ? series.data :
        series.data.map((value, index) => index === props.selected ? { value, itemStyle: { color: '#c1833e' } } : value),
    })),
  }, { notMerge: true });
}
onMounted(() => {
  resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (width <= 0 || height <= 0) return;
    if (!chart) {
      chart = init(root.value, null, { renderer: 'canvas', width, height });
      chart.on('click', 'series', event => emit('select', event.dataIndex));
    } else chart.resize({ width, height });
    render(width);
  });
  resize.observe(root.value);
});
watch(() => [props.title, props.subtitle, props.labels, props.series, props.selected], () => render(), { flush: 'post' });
onBeforeUnmount(() => { resize?.disconnect(); chart?.dispose(); });
function save() {
  if (!chart) return;
  const anchor = document.createElement('a');
  anchor.href = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#fbfbf2' });
  anchor.download = props.title + '.png';
  anchor.click();
}
</script>

<template>
  <div class="lab-chart-wrap">
    <div ref="root" class="lab-chart"></div>
    <button type="button" class="lab-chart-save" aria-label="导出图表 PNG" title="导出图表 PNG" @click="save"><Download :size="17" /></button>
  </div>
</template>
