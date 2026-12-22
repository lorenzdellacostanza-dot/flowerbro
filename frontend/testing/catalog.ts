import { makeStateKey, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FlowerService } from '../src/app/services/flower.service';
import type { Flower } from '../src/app/shared/models/Flower';

export const rose: Flower = {
  id: '1',
  name: 'Rosa tè',
  kind: 'stem',
  price: 4.5,
  stars: 4.7,
  tags: ['love'],
  stockQuantity: 3,
  composition: null,
  imageUrl: '/rose.webp',
  description: null,
  origins: ['Italia'],
  deliveryTime: null,
};

export const bouquet: Flower = {
  ...rose,
  id: '2',
  name: 'Alba',
  kind: 'bouquet',
  price: 25,
  stars: 4.3,
  composition: 'Rose e peonie',
  tags: ['love', 'party'],
  stockQuantity: null,
};

export const lily: Flower = {
  ...rose,
  id: '3',
  name: 'Giglio',
  price: 6,
  stars: 4.9,
  tags: ['white'],
  stockQuantity: 0,
};

export function catalogData(products = [rose, bouquet, lily]) {
  return { products, tagLabels: { love: 'Amore', party: 'Festa' }, occasions: [] };
}

export const catalogKey = makeStateKey<ReturnType<typeof catalogData>>('flowerbro.catalog');

export async function loadCatalog(products?: Flower[]) {
  const catalog = TestBed.inject(FlowerService);
  TestBed.inject(TransferState).set(catalogKey, catalogData(products));
  await catalog.initialize();
  return catalog;
}
