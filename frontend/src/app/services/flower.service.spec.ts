import { TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  bouquet,
  catalogData,
  catalogKey,
  lily,
  loadCatalog,
  rose,
} from '../../../testing/catalog';
import { FlowerService } from './flower.service';

describe('FlowerService', () => {
  const all = { kind: null, occasionTags: undefined, term: '', sort: 'featured' };

  afterEach(() => vi.unstubAllGlobals());

  it('consumes the server catalog once without fetching it again', async () => {
    const fetchCatalog = vi.fn();
    vi.stubGlobal('fetch', fetchCatalog);

    const catalog = await loadCatalog();
    expect(catalog.getAll()).toEqual([rose, bouquet, lily]);
    expect(catalog.unavailable()).toBe(false);
    expect(TestBed.inject(TransferState).hasKey(catalogKey)).toBe(false);
    expect(fetchCatalog).not.toHaveBeenCalled();
  });

  it('matches every word across names, product kinds, composition and tags', async () => {
    const catalog = await loadCatalog();
    expect(catalog.search({ ...all, term: '  AMORE   te   singolo ' })).toEqual([rose]);
    expect(catalog.search({ ...all, term: 'festa\tPEONIE' })).toEqual([bouquet]);
    expect(catalog.search({ ...all, term: 'giglio white' })).toEqual([lily]);
    expect(catalog.search({ ...all, term: 'amore giglio' })).toEqual([]);
  });

  it('accepts any occasion tag while still requiring the selected kind', async () => {
    const catalog = await loadCatalog();
    expect(catalog.search({ ...all, kind: 'stem', occasionTags: ['party', 'love'] })).toEqual([
      rose,
    ]);
    expect(catalog.search({ ...all, kind: 'bouquet', occasionTags: ['white'] })).toEqual([]);
    expect(catalog.search({ ...all, occasionTags: ['white', 'party'] })).toEqual([bouquet, lily]);
  });

  it('sorts by price or rating without changing the featured order', async () => {
    const catalog = await loadCatalog();
    expect(catalog.search({ ...all, sort: 'price-ascending' })).toEqual([rose, lily, bouquet]);
    expect(catalog.search({ ...all, sort: 'price-descending' })).toEqual([bouquet, lily, rose]);
    expect(catalog.search({ ...all, sort: 'rating' })).toEqual([lily, rose, bouquet]);
    expect(catalog.search(all)).toEqual([rose, bouquet, lily]);
  });

  it('recommends other products of the same kind and excludes the current id', async () => {
    const catalog = await loadCatalog();
    expect(catalog.getRelated({ ...rose })).toEqual([lily]);
    expect(catalog.getRelated(bouquet)).toEqual([]);
    expect(catalog.getFlowerById('99')).toBeUndefined();
  });

  it('retains the last good catalog until a complete refresh succeeds', async () => {
    const catalog = await loadCatalog();
    const fetchCatalog = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ products: [] }))
      .mockResolvedValueOnce(Response.json(catalogData([lily])));
    vi.stubGlobal('fetch', fetchCatalog);

    await catalog.reload();
    expect(catalog.isLoading()).toBe(false);
    expect(catalog.getAll()).toEqual([rose, bouquet, lily]);
    await catalog.reload();
    expect(catalog.unavailable()).toBe(false);
    expect(catalog.search(all)).toEqual([rose, bouquet, lily]);
    await catalog.reload();
    expect(catalog.search(all)).toEqual([lily]);
  });

  it('skips overlapping requests and lets the user retry a failed initial load', async () => {
    const fetchCatalog = vi
      .fn()
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(Response.json(catalogData([])));
    vi.stubGlobal('fetch', fetchCatalog);
    const catalog = TestBed.inject(FlowerService);
    const initial = catalog.initialize();
    expect(catalog.isLoading()).toBe(true);
    await Promise.all([initial, catalog.reload()]);
    expect(fetchCatalog).toHaveBeenCalledTimes(1);
    expect(catalog.unavailable()).toBe(true);
    expect(catalog.isLoading()).toBe(false);

    await catalog.reload();
    expect(fetchCatalog).toHaveBeenCalledTimes(2);
    expect(catalog.unavailable()).toBe(false);
    expect(catalog.getAll()).toEqual([]);
  });
});
