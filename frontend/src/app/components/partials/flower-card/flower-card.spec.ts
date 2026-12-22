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
});
