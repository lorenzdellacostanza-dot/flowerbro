import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Rating } from './rating';

describe('Rating', () => {
  it('announces one localized rating and hides decorative stars from screen readers', () => {
    registerLocaleData(localeIt);
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'it-IT' }] });
    const fixture = TestBed.createComponent(Rating);
    fixture.componentRef.setInput('value', 4.5);
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const rating = element.querySelector('[role="img"]');
    expect(rating?.getAttribute('aria-label')).toBe('Valutazione 4,5 su 5');
    expect(rating?.querySelector('[aria-hidden="true"]')?.textContent).toContain('★★★★★');
  });
});
