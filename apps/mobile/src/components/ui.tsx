import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextProps, View, ViewProps } from 'react-native';
import { useEmailState } from '@/lib/emailstate';
import { useSession } from '@/lib/session';

/**
 * React Native text does not inherit fonts, and a custom font needs a different
 * family name for each weight, so every piece of text goes through <T>.
 */
type Weight = 'regular' | 'medium' | 'semibold' | 'bold';
const WEIGHT_CLASS: Record<Weight, string> = {
  regular: 'font-poppins',
  medium: 'font-poppins-medium',
  semibold: 'font-poppins-semibold',
  bold: 'font-poppins-bold',
};

export function T({
  weight = 'regular',
  className = '',
  ...props
}: TextProps & { weight?: Weight; className?: string }) {
  return <Text {...props} className={`${WEIGHT_CLASS[weight]} text-ink ${className}`} />;
}

export function Card({ className = '', ...props }: ViewProps & { className?: string }) {
  return <View {...props} className={`bg-white rounded-2xl border border-stone-200 p-4 ${className}`} />;
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const BTN: Record<Variant, { box: string; text: string }> = {
  primary: { box: 'bg-brand-600 active:bg-brand-700', text: 'text-white' },
  secondary: { box: 'bg-white border border-stone-300 active:bg-stone-100', text: 'text-ink' },
  danger: { box: 'bg-white border border-brand-300 active:bg-brand-50', text: 'text-brand-700' },
  ghost: { box: 'active:bg-stone-100', text: 'text-brand-700' },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  className = '',
  small,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  small?: boolean;
}) {
  const v = BTN[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      className={`rounded-xl items-center justify-center flex-row ${small ? 'px-3 py-2' : 'px-4 py-3.5'} ${v.box} ${off ? 'opacity-40' : ''} ${className}`}
    >
      {loading ? <ActivityIndicator color={variant === 'primary' ? '#fff' : '#B42318'} className="mr-2" /> : null}
      <T weight="semibold" className={`${v.text} ${small ? 'text-sm' : 'text-base'}`}>
        {title}
      </T>
    </Pressable>
  );
}

export function Pill({ label, tone }: { label: string; tone: 'green' | 'amber' | 'red' | 'gray' }) {
  const tones = {
    green: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-800',
    gray: 'bg-stone-200 text-stone-700',
  }[tone];
  const [bg, fg] = [tones.split(' ')[0], tones.split(' ')[1]];
  return (
    <View className={`${bg} rounded-full px-2.5 py-0.5 self-start`}>
      <T weight="semibold" className={`${fg} text-xs`}>
        {label}
      </T>
    </View>
  );
}

const SUPPORT_PHONE = process.env.EXPO_PUBLIC_SUPPORT_PHONE ?? '';

/** Tells the owner (and cashiers) when the free trial is nearly over, or the shop has to renew. Silent otherwise. */
export function TrialBanner() {
  const { subscription, session } = useSession();
  if (!subscription) return null;
  const { state, daysLeft } = subscription;
  const owner = session?.user.role === 'OWNER';
  const how = owner ? ' Open More, then Subscription, to subscribe.' : ' Ask the owner to renew.';
  let text: string | null = null;
  let tone = 'bg-amber-50 border-amber-200 text-amber-900';
  if (state === 'TRIAL' && daysLeft !== null) {
    text = daysLeft <= 0 ? `You are on the free trial, which ends today.${how}` : `You are on the free trial: ${daysLeft} day${daysLeft === 1 ? '' : 's'} left.${how}`;
    if (daysLeft > 5) tone = 'bg-sky-50 border-sky-200 text-sky-900';
  } else if (state === 'ACTIVE' && daysLeft !== null && daysLeft <= 5) text = `Your plan ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}.${how}`;
  else if (state === 'GRACE') text = `Your plan has ended. Renew now to keep selling.${how}`;
  else if (state === 'EXPIRED') {
    text = `Your plan has ended. Selling is switched off until you renew.${how}`;
    tone = 'bg-red-50 border-red-200 text-red-900';
  }
  if (!text) return null;
  return (
    <View className={`mx-4 mb-2 rounded-xl border px-3 py-2 ${tone.split(' ').slice(0, 2).join(' ')}`}>
      <T className={`text-xs ${tone.split(' ')[2]}`}>
        {text}
        {SUPPORT_PHONE ? ` Help: ${SUPPORT_PHONE}.` : ''}
      </T>
    </View>
  );
}

/** Owners without a confirmed email can not reset a forgotten password, so say so until it is done. */
export function EmailBanner() {
  const { session } = useSession();
  const { confirmed } = useEmailState(session);
  if (session?.user.role !== 'OWNER' || confirmed !== false) return null;
  return (
    <View className="mx-4 mb-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
      <T className="text-xs text-amber-900">Confirm your email so you can reset your password if you forget it. Open More, then Password and email, and tap Send me a code.</T>
    </View>
  );
}

export function ScreenHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <>
      <View className="flex-row items-center justify-between px-4 pt-3 pb-2">
        <View className="flex-1 pr-3">
          <T weight="bold" className="text-xl" numberOfLines={1}>
            {title}
          </T>
          {subtitle ? (
            <T className="text-xs text-stone-500" numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
      </View>
      <TrialBanner />
      <EmailBanner />
    </>
  );
}

/** Small status pill at the top of the screens: are we synced, offline, or waiting to upload? */
export function SyncBadge() {
  const { sync, syncNow } = useSession();
  let label: string;
  let tone: 'green' | 'amber' | 'red' | 'gray';

  if (sync.syncing) {
    label = 'Syncing…';
    tone = 'gray';
  } else if (sync.pending > 0 || sync.rejected > 0) {
    const parts = [];
    if (sync.pending > 0) parts.push(`${sync.pending} to send`);
    if (sync.rejected > 0) parts.push(`${sync.rejected} need attention`);
    label = (sync.reachable === false ? 'Offline · ' : '') + parts.join(' · ');
    tone = sync.rejected > 0 ? 'red' : 'amber';
  } else if (sync.reachable === false) {
    label = 'Offline';
    tone = 'amber';
  } else if (sync.reachable === true) {
    label = 'Synced';
    tone = 'green';
  } else {
    label = 'Not synced yet';
    tone = 'gray';
  }

  return (
    <Pressable onPress={syncNow} hitSlop={8}>
      <Pill label={label} tone={tone} />
    </Pressable>
  );
}

export function EmptyState({ emoji, title, hint }: { emoji: string; title: string; hint?: string }) {
  return (
    <View className="items-center py-12 px-6">
      <Text className="text-4xl mb-2">{emoji}</Text>
      <T weight="semibold" className="text-base text-center">
        {title}
      </T>
      {hint ? <T className="text-sm text-stone-500 text-center mt-1">{hint}</T> : null}
    </View>
  );
}
