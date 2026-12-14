// ============================================================================
// Alert Shepherd — Real Native Camera QR Scanner & Interactive Street Map Picker
// Uses: expo-camera, expo-location, react-native-webview (Leaflet + OSM)
// ============================================================================

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Platform,
  PermissionsAndroid,
  Linking,
  Animated,
  AppState,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { AS_COLORS as C } from '../theme/tokens';

// Open actual Android/iOS System Settings for Permissions, Notifications, DND, or Battery
export async function openDevicePermissionSettings(type = 'app') {
  try {
    if (Platform.OS === 'android') {
      if (type === 'dnd') {
        await Linking.sendIntent('android.settings.NOTIFICATION_POLICY_ACCESS_SETTINGS');
        return true;
      }
      if (type === 'battery') {
        await Linking.sendIntent('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS');
        return true;
      }
      if (type === 'notifications') {
        await Linking.openSettings();
        return true;
      }
    }
    await Linking.openSettings();
    return true;
  } catch {
    try {
      await Linking.openSettings();
      return true;
    } catch {
      return false;
    }
  }
}

// Request REAL OS permissions for FD-09 (Camera, Location, Notifications, DND)
export async function checkCurrentOsPermissions() {
  const result = { camera: false, location: false, notifications: false, dnd: false };
  try {
    const { Camera } = require('expo-camera');
    const cam = await Camera.getCameraPermissionsAsync();
    result.camera = Boolean(cam?.granted);
  } catch {}
  try {
    const Location = require('expo-location');
    const loc = await Location.getForegroundPermissionsAsync();
    result.location = Boolean(loc?.granted);
  } catch {}
  try {
    if (Platform.OS === 'android') {
      if (Platform.Version >= 33) {
        const granted = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        result.notifications = Boolean(granted);
      } else {
        result.notifications = true;
      }
    } else if (Platform.OS === 'web') {
      result.notifications = true;
    }
  } catch {}
  return result;
}

// Shows the REAL Android/iOS system permission popup (in-app, no Phone Settings redirect).
// Returns { granted, blocked } — blocked = OS will no longer show the popup ("Don't ask again").
export async function requestRealOsPermissionDetailed(key) {
  try {
    if (key === 'camera') {
      const { Camera } = require('expo-camera');
      const cur = await Camera.getCameraPermissionsAsync();
      if (cur?.granted) return { granted: true, blocked: false };
      const res = await Camera.requestCameraPermissionsAsync();
      return { granted: Boolean(res?.granted), blocked: !res?.granted && res?.canAskAgain === false };
    }
    if (key === 'location') {
      const Location = require('expo-location');
      const cur = await Location.getForegroundPermissionsAsync();
      if (cur?.granted) return { granted: true, blocked: false };
      const res = await Location.requestForegroundPermissionsAsync();
      return { granted: Boolean(res?.granted), blocked: !res?.granted && res?.canAskAgain === false };
    }
    if (key === 'notifications') {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        const already = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (already) return { granted: true, blocked: false };
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        return {
          granted: res === PermissionsAndroid.RESULTS.GRANTED,
          blocked: res === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
        };
      }
      return { granted: true, blocked: false };
    }
    // DND / Silent override & Battery are handled by the app itself (in-app siren), no OS screen needed
    if (key === 'dnd' || key === 'battery') return { granted: true, blocked: false };
  } catch {
    return { granted: false, blocked: false };
  }
  return { granted: false, blocked: false };
}

export async function requestRealOsPermission(key) {
  const res = await requestRealOsPermissionDetailed(key);
  return Boolean(res.granted);
}

// Disallow is handled inside the app (app stops using that permission) — no Phone Settings redirect
export async function revokeRealOsPermission() {
  return true;
}

// ============================================================================
// REAL ANDROID / iOS SYSTEM NOTIFICATIONS (WhatsApp-style Heads-Up + Lock Screen + Background Push)
// ============================================================================
let _notifConfigured = false;

export async function ensureSystemNotificationChannels() {
  if (Platform.OS === 'web') return;
  try {
    const Notifications = require('expo-notifications');
    if (!_notifConfigured) {
      _notifConfigured = true;
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('fire-alerts-v2', {
        name: 'Emergency Fire Alarms (Siren)',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 700, 200, 700, 200, 700, 200, 700],
        lightColor: '#DC2626',
        sound: 'siren.wav',
        enableVibrate: true,
        bypassDnd: true,
        audioAttributes: {
          usage: Notifications.AndroidAudioUsage?.ALARM ?? 4,
          contentType: Notifications.AndroidAudioContentType?.SONIFICATION ?? 4,
          flags: { enforceAudibility: true, requestHardwareAudioVideoSynchronization: false },
        },
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
      await Notifications.setNotificationChannelAsync('fire-alerts', {
        name: 'Emergency Fire Alarms',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 200, 500, 200, 500],
        lightColor: '#DC2626',
        sound: 'siren.wav',
        enableVibrate: true,
        bypassDnd: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
      await Notifications.setNotificationChannelAsync('panel-status', {
        name: 'Panel & Sensor Status',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: '#2563EB',
        sound: 'default',
        enableVibrate: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
  } catch {}
}

// Register device with Expo Push Service (FCM/APNs) so notifications arrive even when app is CLOSED
export async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'web') return null;
  try {
    await ensureSystemNotificationChannels();
    const Notifications = require('expo-notifications');
    const perm = await Notifications.getPermissionsAsync();
    if (perm?.status !== 'granted') return null;
    const tokenRes = await Notifications.getExpoPushTokenAsync({
      projectId: '557bd9d8-312c-488a-81c8-133b7bf565b5',
    });
    return tokenRes?.data || null;
  } catch {
    return null;
  }
}

// Fire an immediate Android/iOS system-tray notification (heads-up banner + lock screen + sound + vibration)
export async function showLocalSystemNotification({ title, body, channelId = 'fire-alerts-v2', data = {} }) {
  if (Platform.OS === 'web') return false;
  try {
    await ensureSystemNotificationChannels();
    const Notifications = require('expo-notifications');
    const isFire = String(channelId || '').includes('fire-alerts');
    await Notifications.scheduleNotificationAsync({
      content: {
        title: title || 'Alert Shepherd',
        body: body || '',
        sound: isFire ? 'siren.wav' : true,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data,
        ...(Platform.OS === 'android' ? { channelId: isFire ? 'fire-alerts-v2' : channelId } : {}),
      },
      trigger: null,
    });
    return true;
  } catch {
    return false;
  }
}

// Subscribe to user tapping a system notification in the Android/iOS notification shade or lock screen
// Also checks cold-launch notification response when the app was completely closed
export function addNotificationTapListener(callback) {
  if (Platform.OS === 'web') return { remove: () => {} };
  try {
    const Notifications = require('expo-notifications');
    if (typeof Notifications.getLastNotificationResponseAsync === 'function') {
      Notifications.getLastNotificationResponseAsync()
        .then((response) => {
          const data = response?.notification?.request?.content?.data || null;
          if (data && typeof callback === 'function') callback(data);
        })
        .catch(() => {});
    }
    return Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data || {};
      if (typeof callback === 'function') callback(data);
    });
  } catch {
    return { remove: () => {} };
  }
}

// Clean city name (e.g. "Lahore District" -> "Lahore", avoids local town/suburb like "Amar Sidhu")
function cleanCityName(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/\b(District|Division|Metropolitan|Cantonment|Tehsil|City District)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Reverse geocode (lat, lng) -> { streetAddress, city } using OSM Nominatim + expo-location
export async function reverseGeocodeLocation(latitude, longitude) {
  let streetAddress = '';
  let city = '';

  // 1. OpenStreetMap Nominatim (detailed street, society, road, and district/city)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        latitude
      )}&lon=${encodeURIComponent(longitude)}&addressdetails=1`,
      {
        headers: {
          'Accept-Language': 'en',
          'User-Agent': 'AlertShepherdApp/1.0',
        },
      }
    );
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const parts = [
        addr.house_number,
        addr.road || addr.street || addr.pedestrian,
        addr.neighbourhood || addr.suburb || addr.quarter || addr.residential,
      ].filter(Boolean);

      // Extract true major city (prefer addr.city or cleaned state_district/county over small town/suburb)
      const districtCity = cleanCityName(addr.state_district || addr.county);
      const majorCity = cleanCityName(addr.city) || districtCity || cleanCityName(addr.town || addr.village);
      city = majorCity;

      // If addr.town is a local area (e.g. Amar Sidhu) different from the major city (Lahore), include it in streetAddress
      if (addr.town && majorCity && addr.town.toLowerCase() !== majorCity.toLowerCase() && !parts.includes(addr.town)) {
        parts.push(addr.town);
      }

      streetAddress =
        parts.join(', ') ||
        (data?.display_name ? data.display_name.split(',').slice(0, 3).join(', ').trim() : '');
    }
  } catch {
    // Fallback to native reverse geocoder below
  }

  // 2. Native expo-location reverseGeocodeAsync (great for exact major city name)
  try {
    const Location = require('expo-location');
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (results && results.length > 0) {
      const g = results[0];
      if (!streetAddress) {
        const nativeParts = [g.streetNumber, g.street || g.name, g.district || g.subregion].filter(Boolean);
        streetAddress = nativeParts.join(', ');
      }
      if (g.city && (!city || city.length < 3)) {
        city = cleanCityName(g.city);
      } else if (!city) {
        city = cleanCityName(g.subregion || g.region || '');
      }
    }
  } catch {
    // Ignore if native geocoder unavailable
  }

  return {
    streetAddress: streetAddress || `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`,
    city: city || '',
  };
}

// Get real high-accuracy device GPS coordinates + exact street address & city
export async function getCurrentDeviceLocation() {
  const Location = require('expo-location');
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission is off. Turn it on in Profile > Alert Sound & DND Check.');
  }
  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });
  const latitude = Number(pos.coords.latitude.toFixed(6));
  const longitude = Number(pos.coords.longitude.toFixed(6));
  const geo = await reverseGeocodeLocation(latitude, longitude);
  return {
    latitude,
    longitude,
    streetAddress: geo.streetAddress,
    city: geo.city,
  };
}

// Official Alert Shepherd Panel ID validator:
// Primary 3rd-Step QR format: ASPNL000000, ASPNL000001, ASPNL000002... (ASPNL + 6 digits)
// Also supports legacy/seed IDs: AS-48210, PNL-PK-55B2, 0x1A
export function isValidAlertShepherdPanelId(id) {
  const clean = String(id || '').trim().toUpperCase();
  return /^(ASPNL\d{6,}|(?:AS|PNL)-[A-Z0-9-]+|0X[0-9A-F]{2,8})$/.test(clean);
}

// Parse official Alert Shepherd QR codes:
// 1. Step #1 Wi-Fi AP QR:  WIFI:T:nopass;S:Alert Shephard;P:;H:false;
// 2. Step #2 Setup Portal: http://192.168.4.1
// 3. Step #3 Panel Pairing QR:
//    - HTTPS URL: https://<domain>/pair/ASPNL000000 (or ?panel_id=ASPNL000000)
//    - Direct ID: ASPNL000000, ASPNL000001, ...
//    - JSON:      {"panel_id":"ASPNL000000"}
function parseAlertShepherdQr(rawData) {
  const text = String(rawData || '').trim();
  if (!text) return null;

  // 1. Step #1: Alert Shepherd Wi-Fi Provisioning QR
  if (/^WIFI:/i.test(text) && /alert\s*sheph[ae]rd/i.test(text)) {
    const ssidMatch = text.match(/S:([^;]+)/i);
    const passMatch = text.match(/P:([^;]*)/i);
    return {
      kind: 'wifi_ap',
      ssid: ssidMatch ? ssidMatch[1] : 'Alert Shephard',
      password: passMatch ? passMatch[1] : '',
      raw: text,
    };
  }

  // 2. Step #2: ESP32 / Alert Shepherd Local Setup Portal (http://192.168.4.1)
  if (/^https?:\/\/192\.168\.4\.1(\/.*)?$/i.test(text)) {
    return {
      kind: 'portal_url',
      url: text,
      raw: text,
    };
  }

  // 3. Step #3: Server-generated HTTPS Pairing URL (e.g. https://<domain>/pair/ASPNL000000)
  const pairUrlMatch = text.match(/\/pair\/([A-Za-z0-9x_-]+)/i);
  if (pairUrlMatch && pairUrlMatch[1]) {
    const candidate = pairUrlMatch[1].toUpperCase();
    if (isValidAlertShepherdPanelId(candidate)) {
      return { kind: 'panel_id', panelId: candidate, raw: text };
    }
  }

  const queryUidMatch = text.match(/[?&](?:panel_id|panelUid|uid|id)=(ASPNL\d{6,}|(?:AS|PNL)-[A-Za-z0-9-]+)/i);
  if (queryUidMatch && queryUidMatch[1]) {
    return { kind: 'panel_id', panelId: queryUidMatch[1].toUpperCase(), raw: text };
  }

  // 4. Direct Panel Hardware ID (JSON or ASPNL000000 / AS-XXXXX / PNL-XXXX / 0x1A)
  try {
    const parsed = JSON.parse(text);
    const candidate = String(parsed.panelId || parsed.panel_uid || parsed.panel_id || parsed.id || '').trim().toUpperCase();
    if (isValidAlertShepherdPanelId(candidate)) {
      return { kind: 'panel_id', panelId: candidate, raw: text };
    }
  } catch {}

  const match = text.match(/\b(ASPNL\d{6,}|(?:AS|PNL)-[A-Z0-9-]+|0x[0-9a-f]{2,8})\b/i);
  if (match) {
    return { kind: 'panel_id', panelId: match[1].toUpperCase(), raw: text };
  }

  return null;
}

export async function openWifiSettings() {
  try {
    if (Platform.OS === 'android') {
      await Linking.sendIntent('android.settings.WIFI_SETTINGS');
      return true;
    }
    await Linking.openSettings();
    return true;
  } catch {
    try {
      await Linking.openSettings();
      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// 1. REAL FULL-SCREEN LIVE CAMERA QR SCANNER (FD-10 — Animated Red Scan Bar)
// ============================================================================
export function LiveQrScannerScreen({
  flashOn,
  onToggleFlash,
  onBack,
  onManualEntry,
  onCodeScanned,
  topInset = 36,
  bottomInset = 36,
}) {
  const { width: winW, height: winH } = useWindowDimensions();
  const { CameraView, useCameraPermissions } = require('expo-camera');
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [detectedCode, setDetectedCode] = useState('');
  const scannedRef = useRef(false);
  const autoAskedRef = useRef(false);
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  // Show the real system camera popup automatically once if not yet granted
  useEffect(() => {
    if (!permission || permission.granted || autoAskedRef.current) return;
    if (permission.canAskAgain !== false) {
      autoAskedRef.current = true;
      requestPermission();
    }
  }, [permission?.granted, permission?.canAskAgain]);

  // Re-check real camera permission + restart preview whenever the app returns to foreground
  // (Android can leave the camera preview black after a system popup / background switch)
  const [cameraKey, setCameraKey] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (typeof getPermission === 'function') getPermission();
        setCameraReady(false);
        setCameraKey((k) => k + 1);
      }
    });
    return () => {
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, []);

  // If the camera has not reported ready within 3s after permission is granted, restart the preview once
  const retriedRef = useRef(false);
  useEffect(() => {
    if (!permission?.granted || cameraReady || retriedRef.current) return;
    const t = setTimeout(() => {
      if (!retriedRef.current) {
        retriedRef.current = true;
        setCameraKey((k) => k + 1);
      }
    }, 3000);
    return () => clearTimeout(t);
  }, [permission?.granted, cameraReady, cameraKey]);

  useEffect(() => {
    scannedRef.current = false;
    setDetectedCode('');
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanLineAnim]);

  const handleBarcode = ({ data }) => {
    if (scannedRef.current) return;
    const parsed = parseAlertShepherdQr(data);
    if (!parsed) {
      setCameraError('Invalid QR Code — Not an Alert Shepherd Panel');
      return;
    }
    setCameraError('');
    scannedRef.current = true;
    const label =
      parsed.kind === 'wifi_ap'
        ? `Step #1 Wi-Fi: ${parsed.ssid}`
        : parsed.kind === 'portal_url'
        ? `Step #2 Setup Portal (${parsed.url})`
        : parsed.panelId;
    setDetectedCode(label);
    // Smooth 700ms visual confirmation before executing the scanned step
    setTimeout(() => {
      onCodeScanned(parsed);
      // Allow scanning Step #2 after Step #1 if user stays on scanner
      if (parsed.kind === 'wifi_ap') {
        scannedRef.current = false;
        setDetectedCode('');
      }
    }, 700);
  };

  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-96, 96],
  });

  return (
    <View style={{ flex: 1, width: winW, height: winH, backgroundColor: '#000000' }}>
      {permission?.granted ? (
        <CameraView
          key={`as-camera-${cameraKey}`}
          style={{ position: 'absolute', top: 0, left: 0, width: winW, height: winH }}
          facing="back"
          mode="picture"
          active={true}
          enableTorch={Boolean(flashOn)}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onCameraReady={() => {
            setCameraReady(true);
            setCameraError('');
          }}
          onMountError={(e) => {
            setCameraError(e?.message || 'Camera failed to initialize on this device.');
          }}
          onBarcodeScanned={handleBarcode}
        />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFillObject,
            {
              backgroundColor: '#0B1220',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 28,
            },
          ]}
        >
          <Text style={{ fontSize: 42, marginBottom: 12 }}>📷</Text>
          <Text
            style={{
              color: C.white,
              fontSize: 16,
              fontWeight: '800',
              textAlign: 'center',
              marginBottom: 16,
            }}
          >
            Camera access is required to scan your panel QR code
          </Text>
          {permission && permission.canAskAgain === false ? (
            <Text
              style={{
                color: '#CBD5E1',
                fontSize: 13,
                fontWeight: '600',
                textAlign: 'center',
                marginBottom: 14,
                lineHeight: 19,
              }}
            >
              Camera was denied earlier with "Don't ask again", so Android won't show the popup.
              You can still add your panel by entering its Panel ID below.
            </Text>
          ) : null}
          <TouchableOpacity
            onPress={async () => {
              const res = await requestPermission();
              if (!res?.granted && res?.canAskAgain === false) {
                setCameraError('Camera blocked by Android. Use "Enter Panel ID manually".');
              }
            }}
            style={{
              backgroundColor: C.blue,
              paddingHorizontal: 22,
              paddingVertical: 13,
              borderRadius: 14,
            }}
          >
            <Text style={{ color: C.white, fontSize: 14.5, fontWeight: '800' }}>
              Allow Camera Access
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onManualEntry}
            style={{
              marginTop: 14,
              height: 46,
              paddingHorizontal: 22,
              borderRadius: 14,
              backgroundColor: 'rgba(15, 23, 42, 0.9)',
              borderWidth: 1.5,
              borderColor: 'rgba(147, 197, 253, 0.55)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#93C5FD' }}>
              ⌨️ Enter Panel ID manually
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Overlay UI Floating Above Live Camera */}
      <View
        style={{
          flex: 1,
          justifyContent: 'space-between',
          paddingTop: topInset,
          paddingBottom: bottomInset + 16,
          paddingHorizontal: 20,
        }}
      >
        {/* Top Bar */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity
            onPress={onBack}
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              backgroundColor: 'rgba(15, 23, 42, 0.72)',
              borderWidth: 1.4,
              borderColor: 'rgba(255,255,255,0.28)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: '900', color: C.white }}>←</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 21, fontWeight: '900', color: C.white }}>
            Scan QR Code
          </Text>
        </View>

        {/* Center Transparent QR Target Box with Animated Red Laser Bar + Controls */}
        {permission?.granted && (
          <View style={{ alignItems: 'center' }}>
            <View
              pointerEvents="none"
              style={{
                width: 256,
                height: 256,
                borderRadius: 24,
                borderWidth: 1.5,
                borderColor: detectedCode ? C.green : 'rgba(255,255,255,0.35)',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
              }}
            >
              <View style={[styles.corner, styles.cornerTL, detectedCode && { borderColor: C.green }]} />
              <View style={[styles.corner, styles.cornerTR, detectedCode && { borderColor: C.green }]} />
              <View style={[styles.corner, styles.cornerBL, detectedCode && { borderColor: C.green }]} />
              <View style={[styles.corner, styles.cornerBR, detectedCode && { borderColor: C.green }]} />
              <Animated.View
                style={[
                  styles.laserLine,
                  {
                    backgroundColor: detectedCode ? C.green : C.red,
                    transform: [{ translateY: scanLineTranslateY }],
                  },
                ]}
              />
            </View>

            {cameraError ? (
              <View
                style={{
                  marginTop: 14,
                  backgroundColor: 'rgba(220, 38, 38, 0.9)',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 12,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: C.white, textAlign: 'center' }}>
                  {cameraError}
                </Text>
              </View>
            ) : null}

            <View
              style={{
                marginTop: 18,
                backgroundColor: detectedCode ? 'rgba(22, 163, 74, 0.92)' : 'rgba(15, 23, 42, 0.78)',
                paddingHorizontal: 18,
                paddingVertical: 9,
                borderRadius: 12,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: '800', color: C.white, textAlign: 'center' }}>
                {detectedCode
                  ? `✓ QR Detected: ${detectedCode}`
                  : cameraReady
                  ? 'Scan the QR on your panel'
                  : 'Starting camera…'}
              </Text>
            </View>

            <TouchableOpacity
              onPress={onToggleFlash}
              style={{
                marginTop: 14,
                height: 46,
                minWidth: 132,
                paddingHorizontal: 28,
                borderRadius: 14,
                backgroundColor: flashOn ? C.amber : 'rgba(255,255,255,0.94)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 14.5,
                  fontWeight: '800',
                  color: flashOn ? C.white : C.ink,
                }}
              >
                {flashOn ? '🔦 Flash On' : 'Flash'}
              </Text>
            </TouchableOpacity>

            {/* Manual Entry Action Positioned Cleanly Right Below Flash */}
            <TouchableOpacity
              onPress={onManualEntry}
              style={{
                marginTop: 14,
                height: 48,
                paddingHorizontal: 24,
                borderRadius: 14,
                backgroundColor: 'rgba(15, 23, 42, 0.86)',
                borderWidth: 1.5,
                borderColor: 'rgba(147, 197, 253, 0.6)',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#93C5FD' }}>
                ⌨️ Enter Panel ID manually
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Balanced Bottom Spacer */}
        <View style={{ height: 16 }} />
      </View>
    </View>
  );
}

// ============================================================================
// 2. REAL INTERACTIVE SCROLLABLE / DRAGGABLE STREET MAP PICKER (FD-14 / FD-17)
// ============================================================================
function buildLeafletMapHtml(initLat, initLng) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #E7F2E9; }
    .center-pin {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -100%);
      z-index: 1000;
      pointer-events: none;
      font-size: 34px;
      filter: drop-shadow(0 3px 4px rgba(0,0,0,0.35));
    }
    .drag-hint {
      position: fixed;
      top: 8px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 1000;
      pointer-events: none;
      background: rgba(15, 23, 42, 0.82);
      color: #ffffff;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 11px;
      font-weight: 700;
      padding: 5px 10px;
      border-radius: 999px;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="center-pin">📍</div>
  <div class="drag-hint">Drag map or tap to select exact address</div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', { zoomControl: true, attributionControl: false }).setView([${initLat}, ${initLng}], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);

    var suppressNext = false;
    function postCenter() {
      var c = map.getCenter();
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'location_selected',
          lat: Number(c.lat.toFixed(6)),
          lng: Number(c.lng.toFixed(6))
        }));
      }
    }

    map.on('moveend', function() {
      if (suppressNext) {
        suppressNext = false;
        return;
      }
      postCenter();
    });

    map.on('click', function(e) {
      map.panTo(e.latlng, { animate: true });
    });

    window.moveMapTo = function(lat, lng) {
      suppressNext = true;
      map.setView([lat, lng], 16, { animate: true });
    };
  </script>
</body>
</html>`;
}

export function InteractiveMapPicker({
  latitude,
  longitude,
  onLocationPicked,
  onUseCurrentLocation,
  onMapTouchChange = null,
  loadingLocation = false,
}) {
  const { WebView } = require('react-native-webview');
  const webViewRef = useRef(null);
  const fullWebViewRef = useRef(null);
  const initialCoordsRef = useRef({ lat: latitude || 31.4697, lng: longitude || 74.4111 });
  const [fullScreenOpen, setFullScreenOpen] = useState(false);

  // Sync map view when parent updates coordinates (e.g. from Use Current Location)
  useEffect(() => {
    const js = `if (window.moveMapTo) { window.moveMapTo(${Number(latitude)}, ${Number(longitude)}); } true;`;
    if (webViewRef.current) webViewRef.current.injectJavaScript(js);
    if (fullWebViewRef.current) fullWebViewRef.current.injectJavaScript(js);
  }, [latitude, longitude]);

  const handleMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'location_selected' && typeof msg.lat === 'number' && typeof msg.lng === 'number') {
        onLocationPicked(msg.lat, msg.lng);
      }
    } catch {}
  };

  const mapHtml = buildLeafletMapHtml(initialCoordsRef.current.lat, initialCoordsRef.current.lng);

  return (
    <View style={{ marginBottom: 16 }}>
      <View
        onTouchStart={() => onMapTouchChange && onMapTouchChange(true)}
        onTouchEnd={() => onMapTouchChange && onMapTouchChange(false)}
        onTouchCancel={() => onMapTouchChange && onMapTouchChange(false)}
        style={{
          height: 225,
          borderRadius: 16,
          overflow: 'hidden',
          borderWidth: 1.5,
          borderColor: C.borderStrong,
          backgroundColor: '#E7F2E9',
        }}
      >
        <WebView
          ref={webViewRef}
          source={{ html: mapHtml }}
          onMessage={handleMessage}
          nestedScrollEnabled
          scrollEnabled
          javaScriptEnabled
          domStorageEnabled
          style={{ flex: 1 }}
        />

        {/* Expand to Full-Screen Map button so dragging never conflicts with page scroll */}
        <TouchableOpacity
          onPress={() => setFullScreenOpen(true)}
          style={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            backgroundColor: C.white,
            borderWidth: 1.4,
            borderColor: C.borderStrong,
            borderRadius: 10,
            paddingHorizontal: 10,
            paddingVertical: 6,
            elevation: 3,
          }}
        >
          <Text style={{ fontSize: 11.5, fontWeight: '800', color: C.ink }}>⛶ Expand Map</Text>
        </TouchableOpacity>
      </View>

      {/* Use Current Location Button */}
      <TouchableOpacity
        onPress={onUseCurrentLocation}
        disabled={loadingLocation}
        activeOpacity={0.82}
        style={{
          marginTop: 10,
          height: 44,
          borderRadius: 12,
          backgroundColor: C.blueSoft,
          borderWidth: 1.5,
          borderColor: C.blueBorder,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: loadingLocation ? 0.65 : 1,
        }}
      >
        {loadingLocation ? (
          <ActivityIndicator size="small" color={C.blue} />
        ) : (
          <Text style={{ fontSize: 15 }}>📍</Text>
        )}
        <Text style={{ fontSize: 13.5, fontWeight: '800', color: C.blue }}>
          {loadingLocation ? 'Finding Current Address…' : 'Use Current Location'}
        </Text>
      </TouchableOpacity>

      {/* Full-Screen Interactive Map Modal */}
      <Modal visible={fullScreenOpen} animationType="slide">
        <View style={{ flex: 1, backgroundColor: C.white }}>
          <View
            style={{
              paddingTop: Platform.OS === 'android' ? 42 : 54,
              paddingBottom: 14,
              paddingHorizontal: 16,
              backgroundColor: C.white,
              borderBottomWidth: 1,
              borderBottomColor: C.border,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontSize: 17, fontWeight: '900', color: C.ink }}>
              Select Panel Location on Map
            </Text>
            <TouchableOpacity
              onPress={() => setFullScreenOpen(false)}
              style={{
                backgroundColor: C.blue,
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 10,
              }}
            >
              <Text style={{ color: C.white, fontWeight: '800', fontSize: 13 }}>Done</Text>
            </TouchableOpacity>
          </View>

          <WebView
            ref={fullWebViewRef}
            source={{ html: buildLeafletMapHtml(latitude || 31.4697, longitude || 74.4111) }}
            onMessage={handleMessage}
            javaScriptEnabled
            domStorageEnabled
            style={{ flex: 1 }}
          />

          <View
            style={{
              padding: 16,
              paddingBottom: Platform.OS === 'android' ? 44 : 28,
              backgroundColor: C.white,
              borderTopWidth: 1,
              borderTopColor: C.border,
              gap: 10,
            }}
          >
            <TouchableOpacity
              onPress={onUseCurrentLocation}
              disabled={loadingLocation}
              style={{
                height: 48,
                borderRadius: 14,
                backgroundColor: C.blueSoft,
                borderWidth: 1.5,
                borderColor: C.blueBorder,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.blue }}>
                {loadingLocation ? 'Finding Current Address…' : '📍 Use Current Location'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setFullScreenOpen(false)}
              style={{
                height: 52,
                borderRadius: 14,
                backgroundColor: C.blue,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: '800', color: C.white }}>
                Confirm Selected Location
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scannerBox: {
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#111827',
    borderWidth: 2,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerHint: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 8,
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laserLine: {
    width: '82%',
    height: 3,
    borderRadius: 2,
    backgroundColor: C.red,
  },
  corner: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderColor: '#FFFFFF',
  },
  cornerTL: {
    top: 14,
    left: 14,
    borderTopWidth: 5,
    borderLeftWidth: 5,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 14,
    right: 14,
    borderTopWidth: 5,
    borderRightWidth: 5,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 14,
    left: 14,
    borderBottomWidth: 5,
    borderLeftWidth: 5,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 14,
    right: 14,
    borderBottomWidth: 5,
    borderRightWidth: 5,
    borderBottomRightRadius: 12,
  },
});

// ============================================================================
// REAL NATIVE MOBILE FIRE ALARM SIREN AUDIO & VIBRATION ENGINE
// Plays a loud dual-tone (880Hz <-> 1320Hz) 16-bit PCM WAV Fire Alarm Siren
// + Web Audio Oscillator + Haptic Vibration on Android & iOS
// ============================================================================
export function NativeSirenAudioPlayer({ playTriggerId = 0, playing = false, onFinished }) {
  const webviewRef = useRef(null);

  useEffect(() => {
    if (!playTriggerId) return;
    try {
      const { Vibration } = require('react-native');
      if (Vibration && typeof Vibration.vibrate === 'function') {
        if (playing) {
          Vibration.vibrate([0, 450, 150, 450, 150, 450, 150, 600]);
        } else if (typeof Vibration.cancel === 'function') {
          Vibration.cancel();
        }
      }
    } catch {}

    if (webviewRef.current && typeof webviewRef.current.injectJavaScript === 'function') {
      if (playing) {
        webviewRef.current.injectJavaScript('window.startFireSiren && window.startFireSiren(); true;');
      } else {
        webviewRef.current.injectJavaScript('window.stopFireSiren && window.stopFireSiren(); true;');
      }
    }
  }, [playTriggerId, playing]);

  if (Platform.OS === 'web') return null;

  let WebViewComponent = null;
  try {
    WebViewComponent = require('react-native-webview').WebView;
  } catch {
    return null;
  }
  if (!WebViewComponent) return null;

  const sirenHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body>
<audio id="sirenAudio" preload="auto"></audio>
<script>
(function() {
  // Generate 3.2-second 16-bit PCM WAV dual-tone emergency siren (880Hz <-> 1320Hz)
  function buildSirenWavDataUri() {
    var sampleRate = 22050;
    var durationSec = 3.2;
    var numSamples = Math.floor(sampleRate * durationSec);
    var buffer = new ArrayBuffer(44 + numSamples * 2);
    var view = new DataView(buffer);
    function writeStr(offset, str) {
      for (var i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);

    var phase = 0;
    for (var i = 0; i < numSamples; i++) {
      var t = i / sampleRate;
      var cycle = (t % 0.45) / 0.45;
      var freq = cycle < 0.5 ? 880 + (440 * (cycle * 2)) : 1320 - (440 * ((cycle - 0.5) * 2));
      phase += (2 * Math.PI * freq) / sampleRate;
      // Rich harmonic square-saw wave for loud phone speaker output
      var sample = Math.sin(phase) * 0.7 + (Math.sin(phase * 2) * 0.25) + (Math.sin(phase * 3) * 0.15);
      if (sample > 1) sample = 1;
      if (sample < -1) sample = -1;
      view.setInt16(44 + i * 2, Math.floor(sample * 31000), true);
    }

    var bytes = new Uint8Array(buffer);
    var binary = '';
    var chunkSize = 8192;
    for (var j = 0; j < bytes.length; j += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(j, j + chunkSize));
    }
    return 'data:audio/wav;base64,' + btoa(binary);
  }

  var wavUri = buildSirenWavDataUri();
  var audioEl = document.getElementById('sirenAudio');
  audioEl.src = wavUri;
  audioEl.volume = 1.0;

  var activeCtx = null;
  var stopTimer = null;

  window.stopFireSiren = function() {
    try {
      if (stopTimer) { clearTimeout(stopTimer); stopTimer = null; }
      audioEl.pause();
      audioEl.currentTime = 0;
      if (activeCtx) { activeCtx.close(); activeCtx = null; }
    } catch (e) {}
  };

  window.startFireSiren = function() {
    window.stopFireSiren();
    try {
      audioEl.currentTime = 0;
      var p = audioEl.play();
      if (p && p.catch) p.catch(function(){});
    } catch (e) {}

    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        var ctx = new AudioCtx();
        activeCtx = ctx;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sawtooth';
        var now = ctx.currentTime;
        for (var c = 0; c < 7; c++) {
          osc.frequency.setValueAtTime(880, now + c * 0.45);
          osc.frequency.linearRampToValueAtTime(1320, now + c * 0.45 + 0.22);
          osc.frequency.linearRampToValueAtTime(880, now + c * 0.45 + 0.44);
        }
        gain.gain.setValueAtTime(0.45, now);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 3.15);
      }
    } catch (e) {}

    stopTimer = setTimeout(function() {
      window.stopFireSiren();
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage('SIREN_FINISHED');
      }
    }, 3250);
  };
})();
</script>
</body>
</html>`;

  return (
    <View style={{ width: 1, height: 1, opacity: 0, position: 'absolute', bottom: 0, right: 0 }} pointerEvents="none">
      <WebViewComponent
        ref={webviewRef}
        originWhitelist={['*']}
        source={{ html: sirenHtml }}
        javaScriptEnabled
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        onMessage={(e) => {
          if (e?.nativeEvent?.data === 'SIREN_FINISHED' && onFinished) {
            onFinished();
          }
        }}
      />
    </View>
  );
}
