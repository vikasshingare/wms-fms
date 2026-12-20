import {IS_WMS} from '../lib/application';
import React from "react";
import { ActivityIndicator, Platform, StyleSheet, View } from "react-native";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider, useStore } from "../lib/store";
import { C } from "../components/ui";

function Routes() {
  const { ready } = useStore();
  const [fontsLoaded, fontError] = useFonts({
    Inter: require("../../assets/fonts/Inter-Variable.ttf"),
  });
  return (
    <View style={styles.outer}>
      <View style={styles.phone}>
        <StatusBar style={IS_WMS?"dark":"light"} />
        {ready && (fontsLoaded || fontError) ? (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: C.bg },
              animation: "slide_from_right",
            }}
          >
            <Stack.Screen name="login" />
            <Stack.Protected guard={IS_WMS} redirectTo="/login">
              <Stack.Screen name="warehouse-home" />
              <Stack.Screen name="warehouse-inbound" />
              <Stack.Screen name="warehouse-scanner" />
              <Stack.Screen name="scanner-check" />
              <Stack.Screen name="warehouse-outbound" />
              <Stack.Screen name="warehouse-putaway" />
              <Stack.Screen name="warehouse-product-scanner" options={{animation:"none",gestureEnabled:false}} />
              <Stack.Screen name="warehouse-inventory" />
            </Stack.Protected>
            <Stack.Protected guard={!IS_WMS} redirectTo="/login">
            <Stack.Screen name="marketplace" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="work-order/[id]" />
            <Stack.Screen name="attendance" />
            <Stack.Screen name="receive-stock" />
            <Stack.Screen name="return-stock" />
            </Stack.Protected>
            <Stack.Screen name="sync" />
          </Stack>
        ) : (
          <ActivityIndicator
            style={{ flex: 1 }}
            color={C.purple}
            size="large"
          />
        )}
      </View>
    </View>
  );
}
export default function Root() {
  return (
    <SafeAreaProvider>
      <Provider>
        <Routes />
      </Provider>
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: "#EDE9F7", alignItems: "center" },
  phone: {
    flex: 1,
    width: "100%",
    maxWidth: 480,
    overflow: "hidden",
    backgroundColor: C.bg,
    ...(Platform.OS === "web" ? { boxShadow: "0 0 80px #2B155214" } : {}),
  },
});
