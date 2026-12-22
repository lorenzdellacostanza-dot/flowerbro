import { TestBed } from '@angular/core/testing';
import { bouquet, lily, loadCatalog, rose } from '../../../testing/catalog';
import { CartService } from './cart.service';

describe('CartService', () => {
  const storageKey = 'flowerbro.cart';

  function restoreCart() {
    const cart = TestBed.inject(CartService);
    TestBed.tick();
    return cart;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(storageKey);
  });

  it('combines repeated additions and counts units across products', async () => {
    await loadCatalog();
    const cart = restoreCart();
    cart.add(rose.id);
    cart.add(bouquet.id);
    cart.add(rose.id, 2);

    expect(cart.items()).toEqual([
      { flower: rose, quantity: 3, subtotal: 13.5 },
      { flower: bouquet, quantity: 1, subtotal: 25 },
    ]);
    expect(cart.count()).toBe(4);
    expect(cart.total()).toBe(38.5);
  });

  it('refuses excess quantities without partially adding the requested units', async () => {
    await loadCatalog();
    const cart = restoreCart();
    cart.add(rose.id, 2);
    expect(cart.availableToAdd(rose)).toBe(1);
    cart.add(rose.id, 2);
    cart.add(lily.id);
    expect(cart.quantity(rose.id)).toBe(2);
    expect(cart.quantity(lily.id)).toBe(0);
    cart.add(rose.id);
    expect(cart.availableToAdd(rose)).toBe(0);
    expect(cart.exceedsStock()).toBe(false);
  });
});
