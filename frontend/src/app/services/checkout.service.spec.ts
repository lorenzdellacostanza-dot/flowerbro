import { TestBed } from '@angular/core/testing';
import { bouquet, loadCatalog, rose } from '../../../testing/catalog';
import { CartService } from './cart.service';
import { CheckoutService } from './checkout.service';

describe('CheckoutService', () => {
  const delivery = {
    recipient: 'Fiore Test',
    email: 'regalo@example.invalid',
    street: 'Via Prova 10',
    postcode: '00100',
    city: 'Roma',
    message: 'Auguri!',
  };
  const receipt = { id: '42', count: 2, total: 9 };
  const sendOrder = vi.fn<typeof fetch>();

  async function setup(quantities: Record<string, number> = { [rose.id]: 2 }) {
    const catalog = await loadCatalog();
    const reload = vi.spyOn(catalog, 'reload').mockResolvedValue(undefined);
    vi.stubGlobal('fetch', sendOrder);
    localStorage.setItem('flowerbro.cart', JSON.stringify(quantities));
    const cart = TestBed.inject(CartService);
    const checkout = TestBed.inject(CheckoutService);
    TestBed.tick();
    return { cart, checkout, reload };
  }

  function submittedOrder(index: number) {
    return JSON.parse(String(sendOrder.mock.calls[index][1]?.body));
  }

  afterEach(() => {
    sendOrder.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.removeItem('flowerbro.cart');
  });

  it('sends the displayed unit price and preserves the postal code as text', async () => {
    const { checkout, cart, reload } = await setup();
    sendOrder.mockResolvedValueOnce(Response.json(receipt, { status: 201 }));
    const result = await checkout.confirmOrder(delivery);

    expect(sendOrder).toHaveBeenCalledWith(
      '/api/orders',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    expect(submittedOrder(0)).toEqual({
      checkoutKey: expect.any(String),
      delivery,
      items: [{ productId: rose.id, expectedPrice: rose.price, quantity: 2 }],
    });
    expect(result).toEqual({ status: 'confirmed', receipt });
    expect(cart.count()).toBe(0);
    expect(reload).toHaveBeenCalledOnce();
  });

  it.each([
    { reason: 'empty', quantities: {} },
    { reason: 'discontinued item', quantities: { [rose.id]: 1, '99': 1 } },
    { reason: 'insufficient stock', quantities: { [rose.id]: 4 } },
  ])('stops checkout locally for an invalid cart ($reason)', async ({ quantities }) => {
    const { checkout } = await setup(quantities);
    const result = await checkout.confirmOrder(delivery);
    expect(result.status).toBe('error');
    expect(sendOrder).not.toHaveBeenCalled();
  });

  it('shares an in-flight submission across repeated clicks', async () => {
    const { checkout, reload } = await setup();
    sendOrder.mockResolvedValueOnce(Response.json(receipt, { status: 201 }));
    const first = checkout.confirmOrder(delivery);
    const second = checkout.confirmOrder(delivery);
    expect(second).toBe(first);
    expect(await second).toEqual({ status: 'confirmed', receipt });
    expect(sendOrder).toHaveBeenCalledOnce();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('retries the same purchase with the original key after a connection loss', async () => {
    const { checkout, cart } = await setup();
    sendOrder
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json(receipt, { status: 201 }));
    expect((await checkout.confirmOrder(delivery)).status).toBe('error');
    expect(cart.count()).toBe(2);

    expect((await checkout.confirmOrder({ ...delivery })).status).toBe('confirmed');
    expect(submittedOrder(0).checkoutKey).toBeTruthy();
    expect(submittedOrder(1)).toEqual(submittedOrder(0));
    expect(cart.count()).toBe(0);
  });

  it('starts fresh attempts when the delivery details or quantities change', async () => {
    const { checkout, cart } = await setup();
    sendOrder.mockRejectedValue(new Error('offline'));
    await checkout.confirmOrder(delivery);
    const updated = { ...delivery, street: 'Via Prova 12' };
    await checkout.confirmOrder(updated);
    cart.add(rose.id);
    await checkout.confirmOrder(updated);

    const keys = [0, 1, 2].map((index) => submittedOrder(index).checkoutKey);
    expect(new Set(keys).size).toBe(3);
    expect(cart.count()).toBe(3);
  });

  it('refreshes prices on a conflict and leaves the cart available for review', async () => {
    const { checkout, cart, reload } = await setup();
    const error = 'Prezzo aggiornato';
    sendOrder.mockResolvedValueOnce(Response.json({ error }, { status: 409 }));

    expect(await checkout.confirmOrder(delivery)).toEqual({ status: 'error', error });
    expect(reload).toHaveBeenCalledOnce();
    expect(cart.quantity(rose.id)).toBe(2);
  });

  it.each([
    { ...receipt, id: 42 },
    { ...receipt, count: 1.5 },
    { ...receipt, total: null },
  ])('retains the cart when the receipt is malformed (%j)', async (invalid) => {
    const { checkout, cart, reload } = await setup();
    sendOrder.mockResolvedValueOnce(Response.json(invalid, { status: 201 }));

    expect((await checkout.confirmOrder(delivery)).status).toBe('error');
    expect(cart.quantity(rose.id)).toBe(2);
    expect(reload).not.toHaveBeenCalled();
  });

  it('keeps new additions and assigns a new key to a repeat purchase after success', async () => {
    const { checkout, cart } = await setup();
    sendOrder
      .mockResolvedValueOnce(Response.json(receipt, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ ...receipt, id: '43' }, { status: 201 }));
    const pending = checkout.confirmOrder(delivery);
    cart.add(bouquet.id);
    await pending;
    expect(cart.quantity(bouquet.id)).toBe(1);
    expect(cart.quantity(rose.id)).toBe(0);

    cart.remove(bouquet.id);
    cart.add(rose.id, 2);
    const result = await checkout.confirmOrder(delivery);
    expect(result).toMatchObject({ status: 'confirmed', receipt: { id: '43' } });
    expect(submittedOrder(1).items).toEqual(submittedOrder(0).items);
    expect(submittedOrder(1).checkoutKey).not.toBe(submittedOrder(0).checkoutKey);
  });
});
