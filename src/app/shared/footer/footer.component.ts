import { Component, OnInit } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.css'],
  standalone: true,
  imports: [TranslocoPipe],
})
export class FooterComponent implements OnInit {
  fecha = new Date();
  year: number;

  constructor() {}

  ngOnInit(): void {
    this.year = this.fecha.getFullYear();
  }
}
