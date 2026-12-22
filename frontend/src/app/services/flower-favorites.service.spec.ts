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

  it('restores valid choices before catalog loading and hides unavailable products', async () => {
    localStorage.setItem(prefix + rose.id, 'true');
    localStorage.setItem(prefix + bouquet.id, 'false');
    localStorage.setItem('another.favorite.' + bouquet.id, 'true');
    localStorage.setItem(prefix + '99', 'true');
    localStorage.setItem(prefix + '01', 'true');

    const favorites = restoreFavorites();
    expect(favorites.isFavorite(rose)).toBe(true);
    expect(favorites.isFavorite({ ...rose, id: '01' })).toBe(false);
    expect(favorites.selectedFlowers()).toEqual([]);
    await loadCatalog();
    expect(favorites.selectedFlowers()).toEqual([rose]);
  });

  it('keeps favorites usable for the session when storage access is denied', async () => {
    await loadCatalog();
    const denied = () => {
      throw new DOMException('Denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'length', 'get').mockImplementation(denied);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);

    const favorites = restoreFavorites();
    favorites.toggle(rose);
    expect(favorites.selectedFlowers()).toEqual([rose]);
    favorites.toggle(rose);
    expect(favorites.selectedFlowers()).toEqual([]);
  });
});
