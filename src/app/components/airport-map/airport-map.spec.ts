import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AirportMap } from './airport-map';

describe('AirportMap', () => {
  it('creates the map holder and starts with the loading message', async () => {
    await TestBed.configureTestingModule({
      imports: [AirportMap],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(AirportMap);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.airport-map')).not.toBeNull();
    expect(fixture.componentInstance.message()).toBe('Loading map...');
  });
});
