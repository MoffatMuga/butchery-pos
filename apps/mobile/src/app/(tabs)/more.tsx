import { useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, ScreenHeader, SyncBadge, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useTracksStock } from '@/lib/shop';
import Sales from './sales';
import Stock from './stock';
import Settings from './settings';
import TeamPage from '@/components/more/TeamPage';
import ProductsPage from '@/components/more/ProductsPage';
import AccountPage from '@/components/more/AccountPage';
import StatementPage from '@/components/more/StatementPage';
import BranchesPage from '@/components/more/BranchesPage';
import AppearanceCard from '@/components/more/AppearanceCard';
import HelpPage from '@/components/more/HelpPage';
import SubscriptionPage from '@/components/more/SubscriptionPage';
import { useTheme } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Page = 'sales' | 'statements' | 'stock' | 'products' | 'team' | 'branches' | 'subscription' | 'help' | 'account' | 'settings';

/**
 * The screens that did not fit in the tab bar. They open right here instead of through the
 * router, so there is nothing to navigate to and nothing that can bounce back to the Sell tab.
 */
export default function More() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const isOwner = session?.user.role === 'OWNER';
  const tracksStock = useTracksStock();
  const [page, setPage] = useState<Page | null>(null);

  // The phone's back button returns to this list instead of leaving the screen
  useEffect(() => {
    if (!page) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPage(null);
      return true;
    });
    return () => sub.remove();
  }, [page]);

  const items: { icon: IconName; title: string; hint: string; page: Page; show: boolean }[] = [
    { icon: 'trending-up-outline', title: 'Sales graph', hint: 'Sales per day', page: 'sales', show: isOwner },
    { icon: 'document-text-outline', title: 'Statements', hint: 'Download sales and expenses as a PDF', page: 'statements', show: isOwner },
    { icon: 'cube-outline', title: 'Stock', hint: 'What is left, restock, wastage', page: 'stock', show: tracksStock },
    { icon: 'pricetags-outline', title: 'Items and prices', hint: 'Add items, change the price per kg', page: 'products', show: isOwner },
    { icon: 'people-outline', title: 'Cashiers', hint: 'Add, reset password, switch off', page: 'team', show: isOwner },
    { icon: 'storefront-outline', title: 'Branches', hint: 'Add shop locations and see sales for each', page: 'branches', show: isOwner },
    { icon: 'card-outline', title: 'Subscription', hint: 'Your plan, renew with M-Pesa', page: 'subscription', show: isOwner },
    { icon: 'help-buoy-outline', title: 'Help', hint: 'Write to the Kilo Pay team, see replies', page: 'help', show: isOwner },
    { icon: 'key-outline', title: 'Password and email', hint: 'Change your password, confirm your email', page: 'account', show: true },
    { icon: 'settings-outline', title: 'Settings', hint: 'Printer, scale, sign out', page: 'settings', show: true },
  ];

  if (page) {
    return (
      <View className="flex-1 bg-paper">
        {page === 'sales' ? <Sales /> : page === 'statements' ? <StatementPage /> : page === 'stock' ? <Stock /> : page === 'products' ? <ProductsPage /> : page === 'team' ? <TeamPage /> : page === 'branches' ? <BranchesPage /> : page === 'subscription' ? <SubscriptionPage /> : page === 'help' ? <HelpPage /> : page === 'account' ? <AccountPage /> : <Settings />}
        <Pressable
          onPress={() => setPage(null)}
          hitSlop={8}
          className="absolute self-center flex-row items-center gap-1 bg-surface border border-stone-300 rounded-full px-4 py-2.5 shadow"
          style={{ bottom: 14 }}
        >
          <Ionicons name="chevron-back" size={18} color={c.brand} />
          <T weight="semibold" className="text-brand-700 text-sm">
            Back to More
          </T>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-paper" style={{ paddingTop: insets.top }}>
      <ScreenHeader title="More" right={<SyncBadge />} />
      <ScrollView contentContainerClassName="px-4 pb-8 gap-2">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <Pressable key={i.page} onPress={() => setPage(i.page)}>
              <Card className="flex-row items-center gap-3">
                <View className="h-11 w-11 rounded-xl bg-brand-50 items-center justify-center">
                  <Ionicons name={i.icon} size={22} color={c.brand} />
                </View>
                <View className="flex-1">
                  <T weight="semibold">{i.title}</T>
                  <T className="text-xs text-stone-500">{i.hint}</T>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.placeholder} />
              </Card>
            </Pressable>
          ))}
        <AppearanceCard />
      </ScrollView>
    </View>
  );
}
