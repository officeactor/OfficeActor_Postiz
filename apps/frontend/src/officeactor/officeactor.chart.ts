import type { Chart } from 'chart.js';

// OfficeActor's pink (#e91e63) for a line Postiz draws in its purple. A chart is
// drawn on a canvas, which the CSS theme does not reach, so the colors are set
// on the chart itself and the chart is drawn again.
const pink = '#e91e63';

export const paintOfficeActorLine = (chart: Chart, datasetIndex = 0) => {
  const dataset = chart.data.datasets[datasetIndex];
  if (!dataset) {
    return;
  }
  Object.assign(dataset, {
    borderColor: pink,
    pointHoverBackgroundColor: pink,
    // the fill fades over the chart area, as in Postiz's purple version
    backgroundColor: ({ chart: { ctx, chartArea } }: { chart: Chart }) => {
      if (!chartArea) {
        return 'transparent';
      }
      const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
      gradient.addColorStop(0, 'rgba(233, 30, 99, 0.15)');
      gradient.addColorStop(1, 'rgba(233, 30, 99, 0)');
      return gradient;
    },
  });
  chart.update();
};
