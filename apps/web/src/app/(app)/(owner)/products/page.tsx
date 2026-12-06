import type { Metadata } from 'next';
import ProductsManager from '@/components/owner/ProductsManager';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe, getBranchSel, getSellByCount, withBranch } from '@/lib/server';
import type { Product } from '@/lib/types';

export const metadata: Metadata = { title: 'Products' };

export default async function ProductsPage() {
  const res = await apiSafe<Product[]>(await withBranch('/products?includeInactive=true'));
  const byCount = await getSellByCount();
  const branchSel = await getBranchSel();
  return (
    <>
      <PageHeader title="Products" subtitle={byCount ? "What you sell and the price per cylinder" : "What you sell and the price per kg"} />
      {res.error !== null ? <Notice tone="error">{res.error}</Notice> : <ProductsManager products={res.data} unit={byCount ? 'cylinder' : 'kg'} branchId={branchSel} />}
    </>
  );
}
