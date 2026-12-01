import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  ViewChild,
  effect,
  signal,
} from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-chart',
  standalone: true,
  template: `<canvas #canvas role="img" [attr.aria-label]="label"></canvas>`,
  styles: [':host { display: block; position: relative; height: 280px; }'],
})
export class ChartComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') private canvas!: ElementRef<HTMLCanvasElement>;

  /** A short description read aloud by screen readers. */
  @Input() label = 'Chart';

  private readonly configState = signal<ChartConfiguration | null>(null);
  private readonly viewReady = signal(false);
  private chart?: Chart;

  @Input({ required: true })
  set config(value: ChartConfiguration) {
    this.configState.set(value);
  }

  constructor() {
    effect(() => {
      const config = this.configState();
      if (!this.viewReady() || !config) return;

      this.chart?.destroy();
      this.chart = new Chart(this.canvas.nativeElement, config);
    });
  }

  ngAfterViewInit(): void {
    this.viewReady.set(true);
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }
}
