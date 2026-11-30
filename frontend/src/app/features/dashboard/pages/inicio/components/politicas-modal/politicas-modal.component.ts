import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  signal,
  ViewChild,
} from '@angular/core';

import { POLITICAS } from '../../data/politicas';

@Component({
  selector: 'app-politicas-modal',
  standalone: true,
  templateUrl: './politicas-modal.component.html',
  host: {
    '(document:keydown.escape)': 'cerrar.emit()',
  },
})
export class PoliticasModalComponent implements AfterViewInit {
  @Input() set seccionInicial(id: string) {
    this.activa.set(id);
  }

  @Output() readonly cerrar = new EventEmitter<void>();

  @ViewChild('botonCerrar') private botonCerrar?: ElementRef<HTMLButtonElement>;

  readonly politicas = POLITICAS;
  readonly activa = signal(POLITICAS[0].id);

  readonly politica = computed(
    () => this.politicas.find((item) => item.id === this.activa()) ?? this.politicas[0],
  );

  ngAfterViewInit(): void {
    this.botonCerrar?.nativeElement.focus();
  }
}
