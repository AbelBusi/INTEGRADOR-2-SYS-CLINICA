import { Component } from '@angular/core';

@Component({
  selector: 'app-lineas-emergencia',
  standalone: true,
  templateUrl: './lineas-emergencia.component.html',
})
export class LineasEmergenciaComponent {
  readonly lineas = [
    { numero: '106', nombre: 'SAMU', icon: 'medical_services', color: 'bg-[#D9182A]' },
    { numero: '116', nombre: 'Bomberos', icon: 'local_fire_department', color: 'bg-[#D9182A]' },
    { numero: '105', nombre: 'Policía', icon: 'local_police', color: 'bg-[#58595B]' },
    { numero: '113', nombre: 'Orientación en salud', icon: 'support_agent', color: 'bg-[#58595B]' },
    {
      numero: '100',
      nombre: 'Violencia familiar y sexual',
      icon: 'phone_in_talk',
      color: 'bg-[#58595B]',
    },
  ];
}
