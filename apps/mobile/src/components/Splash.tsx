import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { T } from '@/components/ui';

/** The K mark. Neutral on purpose, so it suits a butchery, a fish stall or a laundry. */
export function KMark({ size = 80 }: { size?: number }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
      className="bg-brand-600 items-center justify-center"
    >
      <T weight="bold" style={{ color: '#fff', fontSize: size * 0.55, lineHeight: size * 0.7 }}>
        K
      </T>
    </View>
  );
}

/** Shown while the app opens: the mark pops in, a ring pulses around it and three dots bounce. */
export default function Splash() {
  const pop = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
    const ring = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    ring.start();
    const bounce = dots.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 320, useNativeDriver: true }),
          Animated.delay(480 - i * 160),
        ]),
      ),
    );
    bounce.forEach((a) => a.start());
    return () => {
      ring.stop();
      bounce.forEach((a) => a.stop());
    };
  }, [pop, pulse, dots]);

  return (
    <View className="flex-1 items-center justify-center bg-[#FAF7F5]">
      <View className="w-32 h-32 items-center justify-center">
        <Animated.View
          style={{
            position: 'absolute',
            width: 96,
            height: 96,
            borderRadius: 30,
            backgroundColor: '#D92D20',
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }],
          }}
        />
        <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
          <KMark size={84} />
        </Animated.View>
      </View>
      <T weight="semibold" className="text-lg mt-5">
        Kilo Pay POS
      </T>
      <View className="flex-row mt-3" style={{ gap: 6 }}>
        {dots.map((v, i) => (
          <Animated.View
            key={i}
            className="bg-brand-600"
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }],
            }}
          />
        ))}
      </View>
    </View>
  );
}
