import { Stack } from 'expo-router';
import { AuthProvider } from '../src/contexts/AuthContext';
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { Asset } from 'expo-asset';
import { Image } from 'react-native';
import React from 'react';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useEffect(() => {
    async function prepare() {
      try {
        // Pre-warm icon assets for expo-go android app
        const iconModules = [
          require('../assets/images/adaptive-icon.png'),
          require('../assets/images/icon.png'),
          require('../assets/images/favicon.png'),
        ];
        
        const cacheImages = iconModules.map((icon) => {
          return Asset.fromModule(icon).downloadAsync();
        });
        
        await Promise.all(cacheImages);
      } catch (e) {
        console.warn(e);
      } finally {
        await SplashScreen.hideAsync();
      }
    }

    prepare();
  }, []);

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth/phone" />
        <Stack.Screen name="auth/verify" />
        <Stack.Screen name="auth/register" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </AuthProvider>
  );
}
