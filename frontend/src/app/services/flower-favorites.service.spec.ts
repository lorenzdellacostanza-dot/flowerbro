import { TestBed } from '@angular/core/testing';
import { bouquet, loadCatalog, rose } from '../../../testing/catalog';
import { FlowerFavoritesService } from './flower-favorites.service';

describe('FlowerFavoritesService', () => {
  const prefix = 'flowerbro.favorite.';

  function restoreFavorites() {
    const favorites = TestBed.inject(FlowerFavoritesService);
    TestBed.tick();
    return favorites;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('stores each choice independently and lists favorites in catalog order', async () => {
    await loadCatalog();
    const favorites = restoreFavorites();
    favorites.toggle(bouquet);
    favorites.toggle(rose);
    expect(favorites.selectedFlowers()).toEqual([rose, bouquet]);
    expect(localStorage.getItem(prefix + rose.id)).toBe('true');

    favorites.toggle({ ...rose });
    expect(favorites.selectedFlowers()).toEqual([bouquet]);
    expect(localStorage.getItem(prefix + rose.id)).toBe('false');
    expect(localStorage.getItem(prefix + bouquet.id)).toBe('true');
  });
});
