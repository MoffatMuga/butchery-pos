import '../../global.css';
import { useEffect } from 'react';
import { KeyboardAvoidingView } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
// Import only the four weights we use, so the app does not ship all 18 Poppins files
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { SessionProvider, useSession } from '@/lib/session';
import Splash from '@/components/Splash';
import { loadSavedPrinter } from '@/lib/btprinter';
import { ThemeProvider, useTheme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

/** Sends signed-out people to the login screen and signed-in people away from it. */
function Gate() {
  const { ready, session } = useSession();
  const { c } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (ready) loadSavedPrinter().catch(() => undefined);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const first = segments[0] as string | undefined;
    const onAuth = first === 'login' || first === 'signup' || first === 'forgot';
    if (!session) {
      // signed out: only the sign-in, sign-up and forgot-password screens
      if (!onAuth) router.replace('/login');
      return;
    }
    if (!session.user.businessId) {
      // an owner part-way through signing up: confirm the email first, then create the shop. No tabs until then.
      const want = session.user.emailVerified ? '/shop' : '/verify';
      if (first !== want.slice(1)) router.replace(want);
      return;
    }
    // a finished account never sees the sign-up screens
    if (onAuth || first === 'verify' || first === 'shop') router.replace('/');
  }, [ready, session, segments, router]);

  // while the saved login is being restored, show the animated splash instead of a blank screen
  if (!ready) return <Splash />;

  return (
    // Lifts every screen above the keyboard, so the field you are typing in stays visible (Android and iOS)
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="shop" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="receipt/[id]" options={{ presentation: 'modal' }} />
    </Stack>
    </KeyboardAvoidingView>
  );
}

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function Root() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  // A failed font load should never lock the cashier out of selling, so only wait while it is still loading.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStatusBar />
        <SessionProvider>
          <Gate />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
