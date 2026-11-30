import { Component } from '@angular/core';

@Component({
  selector: 'app-atencion-preferente',
  standalone: true,
  templateUrl: './atencion-preferente.component.html',
})
export class AtencionPreferenteComponent {
  readonly grupos = [
    { nombre: 'Gestantes', icon: 'pregnant_woman' },
    { nombre: 'Niñas y niños', icon: 'child_care' },
    { nombre: 'Adultos mayores', icon: 'elderly' },
    { nombre: 'Personas con discapacidad', icon: 'accessible' },
  ];
}
