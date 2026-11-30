import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { AtencionPreferenteComponent } from './components/atencion-preferente/atencion-preferente.component';
import { CalendarioMensualComponent } from './components/calendario-mensual/calendario-mensual.component';
import { HigieneManosComponent } from './components/higiene-manos/higiene-manos.component';
import { LineasEmergenciaComponent } from './components/lineas-emergencia/lineas-emergencia.component';
import { PoliticasModalComponent } from './components/politicas-modal/politicas-modal.component';
import { RutaAtencionComponent } from './components/ruta-atencion/ruta-atencion.component';
import { proximaFechaSalud } from './data/fechas-salud';
import { POLITICAS } from './data/politicas';
import { obtenerHoyLima, ZONA_HORARIA } from './utils/fecha-lima';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [
    AtencionPreferenteComponent,
    CalendarioMensualComponent,
    HigieneManosComponent,
    LineasEmergenciaComponent,
    PoliticasModalComponent,
    RutaAtencionComponent,
  ],
  templateUrl: './inicio.component.html',
})
export class InicioComponent {
  private readonly ahora = signal(new Date());

  private readonly formatoHora = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZone: ZONA_HORARIA,
  });

  private readonly formatoFecha = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: ZONA_HORARIA,
  });

  readonly politicas = POLITICAS;
  readonly proximaFecha = proximaFechaSalud(obtenerHoyLima());
  readonly politicaAbierta = signal<string | null>(null);

  readonly hora = computed(() => this.formatoHora.format(this.ahora()));
  readonly fecha = computed(() => this.formatoFecha.format(this.ahora()));

  readonly saludo = computed(() => {
    const hora = Number(this.hora().slice(0, 2));

    if (hora < 12) return 'Buenos días';
    if (hora < 19) return 'Buenas tardes';
    return 'Buenas noches';
  });

  constructor() {
    const intervalo = setInterval(() => this.ahora.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(intervalo));
  }
}
