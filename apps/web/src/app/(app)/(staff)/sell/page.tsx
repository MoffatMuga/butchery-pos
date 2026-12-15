import type { Metadata } from 'next';
import SellScreen, { type SellProduct } from '@/components/owner/SellScreen';
import { Notice, PageHeader } from '@/components/ui';
import { apiSafe, getBranchSel, getSession, withBranch } from '@/lib/server';
import type { BranchView, Customer, Product, ShopDetails, StockRow, Subscription } from '@/lib/types';

export const metadata: Metadata = { title: 'Sell' };

interface Me {
  name: string;
  shopType?: string | null;
  tracksStock?: boolean;
  weighOnly?: boolean;
  sellByCount?: boolean;
  subscription: Subscription | null;
}

export default async function SellPage() {
  const isCashier = (await getSession())?.user.role === 'EMPLOYEE';
  // a cashier always sells at their own branch, so there is no branch to choose
  const sel = isCashier ? '' : await getBranchSel();
  const [me, shop, prods, stock, custs, br] = await Promise.all([
    apiSafe<Me>('/auth/me'),
    apiSafe<ShopDetails>('/shop'),
    apiSafe<Product[]>(await withBranch('/products')),
    apiSafe<StockRow[]>(await withBranch('/stock')),
    apiSafe<Customer[]>('/customers'),
    isCashier ? Promise.resolve({ data: [] as BranchView[], error: null }) : apiSafe<BranchView[]>('/branches'),
  ]);

  if (me.error !== null) return <Notice tone="error">{me.error}</Notice>;
  if (prods.error !== null) return <Notice tone="error">{prods.error}</Notice>;

  const branches = br.error === null ? br.data.filter((b) => b.active) : [];
  const branchName = branches.find((b) => b.id === sel)?.name ?? null;
  const needsBranch = branches.length > 1 && !sel;
  const left = new Map((stock.error === null ? stock.data : []).map((s) => [s.productId, s.remainingKg]));
  const tracksStock = me.data.tracksStock !== false;

  const products: SellProduct[] = prods.data
    .filter((p) => p.active && p.priceSet !== false)
    .map((p) => ({ id: p.id, name: p.name, priceCents: Math.round(p.pricePerKg * 100), remainingG: Math.round((left.get(p.id) ?? 0) * 1000) }));

  return (
    <>
      <PageHeader title="Sell" subtitle={branchName ? `Selling at ${branchName}` : 'Ring up a sale from this computer or phone'} />
      {needsBranch ? (
        <Notice tone="warn">You have more than one branch. Choose the branch you are selling at in the bar above.</Notice>
      ) : (
        <SellScreen
          key={sel || 'main'}
          products={products}
          customers={custs.error === null ? custs.data.map((c) => ({ id: c.id, name: c.name, phone: c.phone })) : []}
          shop={{ name: shop.error === null ? shop.data.name : 'Kilo Pay POS', phone: shop.error === null ? shop.data.phone : null, address: shop.error === null ? shop.data.address : null, footer: shop.error === null ? shop.data.receiptFooter : null }}
          cashier={me.data.name}
          branchId={sel}
          tracksStock={tracksStock}
          weighOnly={me.data.weighOnly === true}
          byCount={me.data.sellByCount === true}
          expired={me.data.subscription?.state === 'EXPIRED'}
        />
      )}
    </>
  );
}
