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
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const granted = await PermissionsAndroid.check(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      result.notifications = Boolean(granted);
    }
  } catch {}
  return result;
}

export async function requestRealOsPermission(key) {
  if (key === 'camera') {
    const { Camera } = require('expo-camera');
    const res = await Camera.requestCameraPermissionsAsync();
    return Boolean(res?.granted);
  }
  if (key === 'location') {
    const Location = require('expo-location');
    const res = await Location.requestForegroundPermissionsAsync();
    return Boolean(res?.granted);
  }
  if (key === 'notifications') {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      const res = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      return res === PermissionsAndroid.RESULTS.GRANTED;
    }
    await openDevicePermissionSettings('notifications');
    return true;
  }
  if (key === 'dnd') {
    // Opens actual Android Do Not Disturb Access Settings so user can allow DND override
    await openDevicePermissionSettings('dnd');
    return true;
  }
  return false;
}

// Revoke / Disallow opens actual OS App/DND Settings so Android/iOS really removes the permission
export async function revokeRealOsPermission(key) {
  const settingsType = key === 'dnd' ? 'dnd' : key === 'notifications' ? 'notifications' : 'app';
  await openDevicePermissionSettings(settingsType);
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
    throw new Error('Location permission denied. Please allow Location access in Phone Settings.');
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
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraError, setCameraError] = useState('');
  const [cameraReady, setCameraReady] = useState(false);
  const [detectedCode, setDetectedCode] = useState('');
  const scannedRef = useRef(false);
  const scanLineAnim = useRef(new Animated.Value(0)).current;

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
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: winW,
            height: winH,
            backgroundColor: '#0B1220',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 28,
          }}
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
          <TouchableOpacity
            onPress={requestPermission}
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
        </View>
      )}

      {/* Overlay UI Floating Above Live Camera */}
      <View
        style={{
          flex: 1,
          justifyContent: 'space-between',
          paddingTop: topInset,
          paddingBottom: bottomInset,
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

        {/* Center Transparent QR Target Box with Animated Red Laser Bar */}
        {permission?.granted && (
          <View style={{ alignItems: 'center' }}>
            <View
              pointerEvents="none"
              style={{
                width: 260,
                height: 260,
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
                marginTop: 20,
                backgroundColor: detectedCode ? 'rgba(22, 163, 74, 0.92)' : 'rgba(15, 23, 42, 0.72)',
                paddingHorizontal: 16,
                paddingVertical: 8,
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
                marginTop: 16,
                height: 46,
                paddingHorizontal: 28,
                borderRadius: 14,
                backgroundColor: flashOn ? C.amber : 'rgba(255,255,255,0.92)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '800',
                  color: flashOn ? C.white : C.ink,
                }}
              >
                {flashOn ? '🔦 Flash On' : 'Flash'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Bottom Manual Entry Fallback */}
        <TouchableOpacity
          onPress={onManualEntry}
          style={{
            alignSelf: 'center',
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            paddingHorizontal: 18,
            paddingVertical: 10,
            borderRadius: 12,
          }}
        >
          <Text style={{ fontSize: 14.5, fontWeight: '800', color: '#93C5FD' }}>
            Enter Panel ID manually
          </Text>
        </TouchableOpacity>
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
