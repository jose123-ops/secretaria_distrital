import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

/** Envoltorio sencillo de Chart.js: se redibuja cuando cambian los datos. */
@Component({
  selector: 'app-chart',
  standalone: true,
  template: `<canvas #lienzo></canvas>`,
  styles: [':host{display:block;position:relative;width:100%;height:100%}'],
})
export class ChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() type: string = 'bar';
  @Input() data: any;
  @Input() options: any = {};

  @ViewChild('lienzo') lienzo!: ElementRef<HTMLCanvasElement>;
  private chart?: Chart;

  ngAfterViewInit() {
    this.dibujar();
  }

  ngOnChanges() {
    if (this.chart) this.dibujar();
  }

  private dibujar() {
    this.chart?.destroy();
    if (!this.data) return;
    this.chart = new Chart(this.lienzo.nativeElement, {
      type: this.type as any,
      data: this.data,
      options: { responsive: true, maintainAspectRatio: false, ...this.options },
    });
  }

  ngOnDestroy() {
    this.chart?.destroy();
  }
}
