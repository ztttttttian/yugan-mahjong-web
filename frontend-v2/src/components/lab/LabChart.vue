<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { init, use } from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { AriaComponent, GridComponent, LegendComponent, MarkLineComponent, TitleComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Download } from '@lucide/vue';
import { usePreferences } from '../../stores/preferences.js';

use([BarChart, LineChart, AriaComponent, GridComponent, LegendComponent, MarkLineComponent, TitleComponent, TooltipComponent, CanvasRenderer]);
const props = defineProps({ title: String, subtitle: String, unit: String, labels: Array, series: Array, selected: Number,
  interactive: Boolean, presentation: Boolean });
const emit = defineEmits(['select']);
const root = ref(null);
const preferences = usePreferences();
let chart;
let resize;
function render(width = root.value?.clientWidth ?? 0) {
  if (!chart || !width) return;
  const narrow = width < 510;
  const large = props.presentation && !narrow;
  chart.setOption({
    animation: preferences.motion && props.labels.length < 60,
    animationDuration: 220, animationDurationUpdate: 150,
    backgroundColor: '#fbfbf2',
    textStyle: { color: '#22483f', fontSize: narrow ? 13 : 15, fontFamily: 'system-ui, "Microsoft YaHei", sans-serif' },
    color: ['#208477', '#a96725', '#6a8eb1'],
    title: { text: props.title, subtext: props.subtitle, left: 10, right: props.presentation ? 48 : undefined, top: 10,
      textStyle: { fontSize: large ? 24 : props.presentation ? 17 : narrow ? 15 : 19 },
      subtextStyle: { color: '#4b675b', fontSize: large ? 15 : props.presentation ? 13 : narrow ? 11 : 12,
        ...(props.presentation ? { width: width - 64, overflow: 'break', lineHeight: 18 } : {}) } },
    aria: { enabled: true },
    legend: props.series.length > 1 ? { left: 14, bottom: 4,
      ...(props.presentation ? { textStyle: { fontSize: large ? 15 : 13 } } : {}) } : { show: false },
    tooltip: { trigger: 'axis', confine: true, renderMode: 'richText',
      ...(props.presentation ? { textStyle: { fontSize: large ? 16 : 14 } } : {}) },
    grid: { top: props.presentation ? 107 : 85, left: large ? 74 : narrow ? 44 : 64, right: 16, bottom: props.series.length > 1 ? 66 : 37 },
    xAxis: { type: 'category', data: props.labels,
      axisLabel: { hideOverlap: true, color: '#35594d', fontSize: narrow ? 12 : 14, interval: props.labels.length > 24 ? 'auto' : undefined },
      axisLine: { lineStyle: { color: '#a7b8a8' } } },
    yAxis: { type: 'value', name: props.unit, ...(props.unit === '%' ? { min:0, max:100 } : {}), axisLabel: { color: '#35594d', fontSize: narrow ? 12 : 14 },
      splitLine: { lineStyle: { color: '#dbe3d7' } } },
    series: props.series.map(series => ({ ...series, barMaxWidth: 44, showSymbol: props.interactive || props.labels.length < 16,
      ...(props.interactive ? { symbolSize: 5, markLine: props.selected === undefined ? undefined :
        { symbol: ['none','none'], label: { show:false }, data: [{ xAxis: props.selected }] } } : {}),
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
      if (import.meta.env.DEV) root.value.chartPoint = index => {
        const value = props.series[0].data[index];
        const [x, y] = chart.convertToPixel({ seriesIndex: 0 },
          [index, props.series[0].type === 'bar' ? value / 2 : value]);
        const box = root.value.getBoundingClientRect();
        return { x: box.x + x, y: box.y + y };
      };
    } else chart.resize({ width, height });
    render(width);
  });
  resize.observe(root.value);
});
watch(() => [props.title, props.subtitle, props.labels, props.series], () => render(), { flush: 'post' });
watch(() => props.selected, selected => {
  if (!chart) return;
  if (props.interactive) {
    chart.setOption({ series:props.series.map(() => ({ markLine: {
      symbol:['none','none'], label:{ show:false }, data: selected === undefined ? [] : [{ xAxis:selected }],
    } })) }, { lazyUpdate:true });
  } else render();
}, { flush:'post' });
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
