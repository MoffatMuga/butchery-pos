import '../../global.css';
import { useEffect } from 'react';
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

SplashScreen.preventAutoHideAsync();

/** Sends signed-out people to the login screen and signed-in people away from it. */
function Gate() {
  const { ready, session } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (ready) loadSavedPrinter().catch(() => undefined);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const onAuth = segments[0] === 'login' || segments[0] === 'signup' || segments[0] === 'forgot';
    if (!session && !onAuth) router.replace('/login');
    else if (session && onAuth) router.replace('/');
  }, [ready, session, segments, router]);

  // while the saved login is being restored, show the animated splash instead of a blank screen
  if (!ready) return <Splash />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FAF7F5' } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="receipt/[id]" options={{ presentation: 'modal' }} />
    </Stack>
  );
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
      <StatusBar style="dark" />
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
