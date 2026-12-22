import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { lily, loadCatalog, rose } from '../../../../../testing/catalog';
import { CartService } from '../../../services/cart.service';
import { FlowerFavoritesService } from '../../../services/flower-favorites.service';
import type { Flower } from '../../../shared/models/Flower';
import { FlowerCard } from './flower-card';

describe('FlowerCard', () => {
  async function renderCard(flower: Flower) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    await loadCatalog();
    const fixture = TestBed.createComponent(FlowerCard);
    fixture.componentRef.setInput('flower', flower);
    fixture.detectChanges();
    const card = fixture.nativeElement as HTMLElement;
    return { card, fixture };
  }

  afterEach(() => localStorage.clear());

  it('links to the correct flower and disables purchases of sold-out items', async () => {
    const { card } = await renderCard(lily);
    const link = card.querySelector('h3 a');
    expect(link?.textContent).toBe(lily.name);
    expect(link?.getAttribute('href')).toBe('/flower/' + lily.id);
    expect(card.textContent).toContain('Esaurito');
    expect(
      card.querySelector<HTMLButtonElement>('button[title="Aggiungi al carrello"]')?.disabled,
    ).toBe(true);
  });

  it('updates the visible count and disables the add button at the stock limit', async () => {
    const { card, fixture } = await renderCard(rose);
    const button = card.querySelector<HTMLButtonElement>('button[title="Aggiungi al carrello"]')!;
    expect(button.getAttribute('aria-label')).toContain(rose.name);
    expect(button.disabled).toBe(false);
    TestBed.inject(CartService).add(rose.id, 2);
    fixture.detectChanges();
    expect(button.textContent?.trim()).toBe('2');
    button.click();
    fixture.detectChanges();
    expect(button.textContent?.trim()).toBe('3');
    expect(button.disabled).toBe(true);
  });

  it('keeps the favorite toggle accessible and synchronized with the selection', async () => {
    const { card, fixture } = await renderCard(rose);
    const button = card.querySelector<HTMLButtonElement>('button[aria-pressed]')!;
    expect(button.getAttribute('aria-label')).toContain(rose.name);
    expect(button.getAttribute('aria-pressed')).toBe('false');
    button.click();
    fixture.detectChanges();
    const favorites = TestBed.inject(FlowerFavoritesService);
    expect(favorites.selectedFlowers()).toEqual([rose]);
    expect(button.getAttribute('aria-pressed')).toBe('true');

    favorites.toggle(rose);
    fixture.detectChanges();
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
});
