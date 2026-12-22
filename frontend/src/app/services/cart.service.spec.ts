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

  it('rejects invalid quantities and caps untracked inventory at the API limit', async () => {
    await loadCatalog();
    const cart = restoreCart();
    cart.add(bouquet.id, 5);
    for (const quantity of [-1, 0.5, NaN, Infinity, 2_147_483_648]) {
      cart.setQuantity(bouquet.id, quantity);
      expect(cart.quantity(bouquet.id)).toBe(5);
    }
    cart.setQuantity(bouquet.id, 2_147_483_647);
    expect(cart.availableToAdd(bouquet)).toBe(0);
    cart.add('99');
    expect(cart.quantity('99')).toBe(0);
  });

  it('keeps the last unit until removal and persists the other lines', async () => {
    await loadCatalog();
    const cart = restoreCart();
    cart.add(rose.id, 2);
    cart.add(bouquet.id);
    cart.decrease(rose.id);
    cart.decrease(rose.id);
    expect(cart.quantity(rose.id)).toBe(1);
    cart.remove(rose.id);
    expect(cart.quantity(rose.id)).toBe(0);
    expect(cart.total()).toBe(bouquet.price);
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual({ [bouquet.id]: 1 });
  });

  it('restores valid lines but ignores malformed identifiers and stored quantities', async () => {
    await loadCatalog();
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        [rose.id]: 2,
        '02': 1,
        '0': 3,
        '4': -1,
        '5': 1.5,
        '6': '2',
        '7': 2_147_483_648,
        '12345678901234567890': 2,
      }),
    );

    const cart = restoreCart();
    expect(cart.count()).toBe(2);
    expect(cart.quantity(rose.id)).toBe(2);
    expect(cart.missingItems()).toBe(false);
  });

  it('lets the buyer reduce an old quantity after stock drops', async () => {
    await loadCatalog();
    localStorage.setItem(storageKey, JSON.stringify({ [rose.id]: 5 }));
    const cart = restoreCart();
    expect(cart.exceedsStock()).toBe(true);
    expect(cart.availableToAdd(rose)).toBe(0);
    cart.decrease(rose.id);
    expect(cart.exceedsStock()).toBe(true);
    cart.decrease(rose.id);
    expect(cart.exceedsStock()).toBe(false);
    expect(cart.quantity(rose.id)).toBe(3);
  });

  it('waits for the catalog before removing only discontinued lines', async () => {
    localStorage.setItem(storageKey, JSON.stringify({ [rose.id]: 2, '99': 1 }));
    const cart = restoreCart();
    expect(cart.missingItems()).toBe(false);
    cart.removeMissing();
    expect(cart.quantity('99')).toBe(1);

    await loadCatalog();
    expect(cart.missingItems()).toBe(true);
    cart.removeMissing();
    expect(cart.missingItems()).toBe(false);
    expect(cart.quantity('99')).toBe(0);
    expect(cart.count()).toBe(2);
    expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual({ [rose.id]: 2 });
  });

  it('subtracts purchased lines without losing new units or creating negative balances', async () => {
    await loadCatalog();
    const cart = restoreCart();
    cart.add(rose.id, 3);
    cart.add(bouquet.id);
    cart.removePurchased([
      { productId: rose.id, quantity: 2 },
      { productId: bouquet.id, quantity: 2 },
    ]);
    expect(cart.items()).toEqual([{ flower: rose, quantity: 1, subtotal: 4.5 }]);
    expect(cart.quantity(bouquet.id)).toBe(0);
    expect(cart.total()).toBe(4.5);
  });

  it('survives corrupted JSON and keeps working when the storage quota is exhausted', async () => {
    await loadCatalog();
    localStorage.setItem(storageKey, '{');
    const cart = restoreCart();
    expect(cart.count()).toBe(0);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    cart.add(rose.id);
    expect(cart.total()).toBe(rose.price);
    cart.remove(rose.id);
    expect(cart.items()).toEqual([]);
  });
});
