import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { T } from '@/components/ui';
import { useSession } from '@/lib/session';

/**
 * Owner only, and only when the shop has more than one branch: pick the branch everything on the screen is about.
 * `noAll` hides "All branches" for screens that must be about one branch (selling, adding stock).
 */
export default function BranchBar({ noAll = false }: { noAll?: boolean }) {
  const { session, branches, branchSel, sellBranch, chooseBranch } = useSession();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  if (session?.user.role !== 'OWNER' || branches.length < 2) return null;

  // With "All branches" chosen, the till itself works for the owner's own branch
  const current = branchSel ?? (noAll ? (sellBranch?.id ?? null) : null);

  async function pick(id: string | null) {
    if (busy || id === branchSel) return;
    setBusy(true);
    setMsg(null);
    setMsg(await chooseBranch(id));
    setBusy(false);
  }

  const chip = (on: boolean) => `rounded-full border px-3.5 py-1.5 mr-2 ${on ? 'bg-brand-600 border-brand-600' : 'bg-surface border-stone-300'} ${busy ? 'opacity-60' : ''}`;
  return (
    <View className="mb-2">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="px-4">
        {noAll ? null : (
          <Pressable onPress={() => pick(null)} className={chip(current === null)}>
            <T className={`text-sm ${current === null ? 'text-white' : 'text-ink'}`}>All branches</T>
          </Pressable>
        )}
        {branches.map((b) => (
          <Pressable key={b.id} onPress={() => pick(b.id)} className={chip(current === b.id)}>
            <T className={`text-sm ${current === b.id ? 'text-white' : 'text-ink'}`}>{b.name}</T>
          </Pressable>
        ))}
      </ScrollView>
      {msg ? <T className="text-xs text-red-700 px-4 mt-1.5">{msg}</T> : null}
    </View>
  );
}
