// ============================================================================
// Alert Shepherd — Homeowner Mobile User App (Final Design 5 — Updated)
// • Zero mock data: Starts from Create Account (FD-06) & connects to live SQL DB
// • Zero testing shortcuts: Clean production UI matching Figma FD-01..FD-41
// • Fully responsive across all mobile screen sizes (useWindowDimensions)
// • Real-time live monitoring sync with Backend & Web Admin Console
// ============================================================================

import React, { useState, useEffect, useMemo, useRef, createContext, useContext } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  Platform,
  StatusBar,
  Image,
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  AppState,
  BackHandler,
  Switch,
  Linking,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { AS_COLORS as C } from '../theme/tokens';
import { useApp, loadSavedSession, saveSessionToDisk } from '../context/AppContext';
import {
  LiveQrScannerScreen,
  InteractiveMapPicker,
  getCurrentDeviceLocation,
  reverseGeocodeLocation,
  checkCurrentOsPermissions,
  requestRealOsPermission,
  requestRealOsPermissionDetailed,
  revokeRealOsPermission,
  openWifiSettings,
  NativeSirenAudioPlayer,
  ensureSystemNotificationChannels,
  registerForPushNotificationsAsync,
  showLocalSystemNotification,
  addNotificationTapListener,
} from './NativeHardwareWidgets';

// ============================================================================
// OFFICIAL ALERT SHEPHERD BRAND LOGO & HARDWARE VISUAL ASSETS
// ============================================================================
const BRAND_LOGO_IMG = require('../../assets/brand-logo.png');
const SMOKE_SENSOR_IMG = require('../../assets/smoke-sensor.png');
const CALL_POINT_IMG = require('../../assets/call-point.png');
const PANEL_HUB_IMG = require('../../assets/panel-hub.png');

function AlertShepherdLogo({ size = 40 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: C.white,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <Image
        source={BRAND_LOGO_IMG}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="contain"
        accessibilityLabel="Alert Shepherd Logo"
      />
    </View>
  );
}

function PanelHubGraphic({ size = 72 }) {
  return (
    <Image
      source={PANEL_HUB_IMG}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel="Alert Shepherd Wireless Fire Alarm Panel Hub"
    />
  );
}

// Upgraded 8-Tooth Settings Cog / Gear Icon
function SettingsGearIcon({ size = 22, color = C.blue, innerBg = C.blueSoft }) {
  const toothLen = size;
  const toothThick = Math.max(3, Math.round(size * 0.22));
  const bodySize = Math.round(size * 0.72);
  const holeSize = Math.round(size * 0.32);
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {[0, 45, 90, 135].map((deg) => (
        <View
          key={deg}
          style={{
            position: 'absolute',
            width: toothLen,
            height: toothThick,
            backgroundColor: color,
            borderRadius: 2,
            transform: [{ rotate: `${deg}deg` }],
          }}
        />
      ))}
      <View
        style={{
          width: bodySize,
          height: bodySize,
          borderRadius: bodySize / 2,
          backgroundColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: holeSize,
            height: holeSize,
            borderRadius: holeSize / 2,
            backgroundColor: innerBg,
          }}
        />
      </View>
    </View>
  );
}

// Official Smoke Sensor & Call Point Product Icons
function DeviceTypeIcon({ type = 'smoke', color = C.blue, size = 28 }) {
  const norm = String(type || 'smoke').toLowerCase();
  if (norm.includes('call')) {
    return (
      <Image
        source={CALL_POINT_IMG}
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.22) }}
        resizeMode="contain"
        accessibilityLabel="Call Point"
      />
    );
  }
  if (norm.includes('gas')) {
    return (
      <View style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            width: 13,
            height: 17,
            borderWidth: 2.2,
            borderColor: color,
            borderTopLeftRadius: 10,
            borderTopRightRadius: 3,
            borderBottomLeftRadius: 8,
            borderBottomRightRadius: 8,
            transform: [{ rotate: '-12deg' }],
            alignItems: 'center',
            justifyContent: 'flex-end',
            paddingBottom: 2,
          }}
        >
          <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
        </View>
      </View>
    );
  }
  return (
    <Image
      source={SMOKE_SENSOR_IMG}
      style={{ width: size + 2, height: size + 2 }}
      resizeMode="contain"
      accessibilityLabel="Smoke Sensor"
    />
  );
}

function ASBattery({ pct }) {
  const isDash = pct === null || pct === undefined || pct === '—';
  const val = isDash ? 0 : Math.max(0, Math.min(100, Number(pct)));
  const col = isDash ? C.muted : val <= 20 ? C.red : val <= 40 ? C.amber : C.green;
  const fillW = isDash ? 0 : Math.max(2, Math.round((val / 100) * 16));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View
        style={{
          width: 22,
          height: 12,
          borderRadius: 3,
          borderWidth: 1.6,
          borderColor: col,
          padding: 1.5,
          justifyContent: 'center',
        }}
      >
        {fillW > 0 && (
          <View
            style={{
              width: fillW,
              height: 6.5,
              borderRadius: 1,
              backgroundColor: col,
            }}
          />
        )}
      </View>
      <View
        style={{
          width: 2.5,
          height: 5,
          borderTopRightRadius: 1.5,
          borderBottomRightRadius: 1.5,
          backgroundColor: col,
          marginRight: 5,
        }}
      />
      <Text style={{ fontSize: 12, fontWeight: '800', color: col }}>
        {isDash ? '—' : `${val}%`}
      </Text>
    </View>
  );
}

function ASButton({ label, onPress, tone = 'blue', disabled = false, loading = false, height = 54, fontSize = 15.5, style = null }) {
  const map = {
    blue: { bg: C.blue, fg: C.white, bd: C.blue },
    green: { bg: C.green, fg: C.white, bd: C.green },
    red: { bg: C.red, fg: C.white, bd: C.red },
    amber: { bg: C.amber, fg: C.white, bd: C.amber },
    outline: { bg: C.white, fg: C.ink, bd: C.borderStrong },
    softBlue: { bg: C.blueSoft, fg: C.blue, bd: C.blueBorder },
    softRed: { bg: C.redSoft, fg: C.red, bd: C.redBorder },
    softAmber: { bg: C.amberSoft, fg: C.amber, bd: C.amberBorder },
    ghost: { bg: C.cardAlt, fg: C.sub, bd: C.border },
  };
  const s = map[tone] || map.blue;
  const isDisabled = disabled || loading;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.82}
      style={[
        {
          height,
          borderRadius: 16,
          backgroundColor: s.bg,
          borderWidth: 1.6,
          borderColor: s.bd,
          flexDirection: 'row',
          gap: 8,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 14,
          opacity: isDisabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      {loading && <ActivityIndicator size="small" color={s.fg} />}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.82}
        style={{ fontSize, fontWeight: '800', color: s.fg, textAlign: 'center', flexShrink: 1 }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

// ============================================================================
// CLIENT-SIDE INPUT VALIDATORS (Mirror Backend Rules for Instant UX)
// ============================================================================
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

function hasEmojiClient(val) {
  return EMOJI_RE.test(String(val || ''));
}

function validateEmailClient(email) {
  const s = String(email || '').trim().toLowerCase();
  if (!s) return 'Email address is required.';
  if (/\s/.test(s) || hasEmojiClient(s)) return 'Email cannot contain spaces or emojis.';
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s)) {
    return 'Please enter a valid email address (e.g. name@gmail.com).';
  }
  return null;
}

function validateFullNameClient(name) {
  const s = String(name || '').trim();
  if (!s) return 'Full Name is required.';
  if (s.length < 2 || s.length > 20) return 'Full Name must be between 2 and 20 characters.';
  if (hasEmojiClient(s)) return 'Full Name cannot contain emojis.';
  if (/^\d+$/.test(s)) return 'Full Name cannot contain only numbers.';
  if (!/^[A-Za-z][A-Za-z\s.'-]{1,19}$/.test(s)) {
    return 'Full Name can only contain letters, spaces, dots, or hyphens.';
  }
  return null;
}

function validatePasswordClient(pass) {
  const p = String(pass || '');
  if (!p) return 'Password is required.';
  if (/\s/.test(p)) return 'Password cannot contain spaces.';
  if (p.length < 8) return 'Password must be at least 8 characters.';
  if (p.length > 64) return 'Password cannot exceed 64 characters.';
  return null;
}

function normalizePkPhoneClient(phone) {
  let digits = String(phone || '').trim().replace(/[\s\-().]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00') && digits.length >= 12) return '+' + digits.slice(2);
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('92') && digits.length === 12) return '+' + digits;
  if (digits.startsWith('03') && digits.length === 11) return '+92' + digits.slice(1);
  if (digits.startsWith('3') && digits.length === 10) return '+92' + digits;
  return digits;
}

function validatePkPhoneClient(phone, required = true) {
  const raw = String(phone || '').trim();
  if (!raw) return required ? 'Phone number is required.' : null;
  if (hasEmojiClient(raw) || /[A-Za-z]/.test(raw)) {
    return 'Phone number must contain digits only (with optional + country code).';
  }
  const norm = normalizePkPhoneClient(raw);
  const digitsOnly = norm.replace(/^\+/, '');
  if (!/^\+?\d{10,15}$/.test(norm) || /^0+$/.test(digitsOnly)) {
    return 'Enter a valid phone number with country code (10–15 digits, e.g. +92 300 1234567 or +1 415 5552671).';
  }
  if (norm.startsWith('+92') && !/^\+923\d{9}$/.test(norm)) {
    return 'Pakistan (+92) numbers must have 10 digits after +92 (e.g. +92 300 1234567).';
  }
  return null;
}

function validateCleanLabelClient(value, fieldLabel, maxLen = 60) {
  const s = String(value || '').trim();
  if (!s) return `${fieldLabel} is required.`;
  if (s.length > maxLen) return `${fieldLabel} must be at most ${maxLen} characters.`;
  if (hasEmojiClient(s)) return `${fieldLabel} cannot contain emojis.`;
  return null;
}

const KeyboardFocusContext = createContext(null);

function ASField({
  label,
  value,
  onChangeText,
  placeholder = '',
  secureTextEntry = false,
  readOnly = false,
  focus = false,
  error = false,
  required = false,
  optional = false,
  maxLength = undefined,
  rightText = '',
  onRightPress = null,
  height = 46,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  style = null,
}) {
  const onFieldFocus = useContext(KeyboardFocusContext);
  const fieldContainerRef = useRef(null);
  const bd = error ? C.red : focus ? C.blue : C.borderStrong;
  const bg = readOnly ? C.cardAlt : C.white;
  return (
    <View ref={fieldContainerRef} collapsable={false} style={[{ marginBottom: 12 }, style]}>
      {label ? (
        <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.sub, marginBottom: 5, marginLeft: 2 }}>
          {label}
          {required ? <Text style={{ color: C.red, fontWeight: '900' }}> *</Text> : null}
          {optional ? <Text style={{ color: C.muted, fontWeight: '600' }}> (Optional)</Text> : null}
        </Text>
      ) : null}
      <View
        style={{
          height,
          borderRadius: 14,
          backgroundColor: bg,
          borderWidth: focus || error ? 2 : 1.4,
          borderColor: bd,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
        }}
      >
        <TextInput
          style={{
            flex: 1,
            fontSize: 14,
            fontWeight: '700',
            color: readOnly ? C.sub : C.ink,
            paddingVertical: 6,
          }}
          value={String(value ?? '')}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={C.muted}
          secureTextEntry={secureTextEntry}
          editable={!readOnly}
          maxLength={maxLength}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          onFocus={() => {
            if (typeof onFieldFocus === 'function') {
              onFieldFocus(fieldContainerRef.current);
            }
          }}
        />
        {rightText ? (
          <TouchableOpacity disabled={!onRightPress} onPress={onRightPress}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: error ? C.red : C.blue }}>
              {rightText}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

function ASChip({ label, active = false, tone = 'blue', onPress, style = null }) {
  const bg = active ? (tone === 'green' ? C.greenSoft : C.blueSoft) : C.cardAlt;
  const bd = active ? (tone === 'green' ? C.green : C.blue) : C.borderStrong;
  const fg = active ? (tone === 'green' ? C.green : C.blue) : C.ink;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        {
          height: 36,
          paddingHorizontal: 14,
          borderRadius: 14,
          backgroundColor: bg,
          borderWidth: active ? 2 : 1.2,
          borderColor: bd,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Text style={{ fontSize: 12, fontWeight: '800', color: fg }}>{label}</Text>
    </TouchableOpacity>
  );
}

function ASBadge({ label, tone = 'green', onPress = null }) {
  const map = {
    green: { bg: C.greenSoft, fg: C.green, bd: C.greenBorder },
    red: { bg: C.redSoft, fg: C.red, bd: C.redBorder },
    amber: { bg: C.amberSoft, fg: C.amber, bd: C.amberBorder },
    blue: { bg: C.blueSoft, fg: C.blue, bd: C.blueBorder },
    grey: { bg: C.cardAlt, fg: C.sub, bd: C.borderStrong },
  };
  const s = map[tone] || map.green;
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      onPress={onPress}
      style={{
        paddingHorizontal: 11,
        height: 24,
        borderRadius: 12,
        backgroundColor: s.bg,
        borderWidth: 1.2,
        borderColor: s.bd,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: 11, fontWeight: '800', color: s.fg }}>{label}</Text>
    </Wrapper>
  );
}

function DeviceTypeDropdown({ selectedType, onSelectType, disabled = false }) {
  const [expanded, setExpanded] = useState(!disabled);
  const options = [
    { key: 'smoke', label: 'Smoke Sensor' },
    { key: 'gas', label: 'Gas Sensor' },
    { key: 'call', label: 'Call Point' },
  ];
  const current = options.find((o) => o.key === selectedType) || options[0];

  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.sub, marginBottom: 5, marginLeft: 2 }}>
        {disabled ? 'Device Type' : 'Select Device Type'}
      </Text>
      <TouchableOpacity
        disabled={disabled}
        activeOpacity={0.85}
        onPress={() => !disabled && setExpanded(!expanded)}
        style={{
          height: 46,
          borderRadius: 14,
          backgroundColor: disabled ? C.softBg : C.white,
          borderWidth: disabled ? 1.4 : 2,
          borderColor: disabled ? C.border : C.blue,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <DeviceTypeIcon type={current.key} color={disabled ? C.sub : C.blue} />
          <Text style={{ fontSize: 14, fontWeight: '800', color: disabled ? C.sub : C.ink }}>{current.label}</Text>
        </View>
        {!disabled && (
          <Text style={{ fontSize: 16, fontWeight: '900', color: C.blue }}>{expanded ? '▴' : '▾'}</Text>
        )}
      </TouchableOpacity>

      {!disabled && expanded && (
        <View
          style={{
            marginTop: 6,
            borderRadius: 14,
            backgroundColor: C.white,
            borderWidth: 1.5,
            borderColor: C.borderStrong,
            overflow: 'hidden',
          }}
        >
          {options.map((opt, idx) => {
            const active = opt.key === selectedType;
            return (
              <TouchableOpacity
                key={opt.key}
                onPress={() => onSelectType(opt.key)}
                style={{
                  height: 44,
                  marginHorizontal: 4,
                  marginVertical: 2,
                  borderRadius: 10,
                  backgroundColor: active ? C.blueSoft : 'transparent',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 12,
                  borderBottomWidth: idx < 2 && !active ? 1 : 0,
                  borderBottomColor: C.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <DeviceTypeIcon type={opt.key} color={active ? C.blue : C.sub} />
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: active ? '900' : '700',
                      color: active ? C.blue : C.ink,
                    }}
                  >
                    {opt.label}
                  </Text>
                </View>
                {active && <Text style={{ fontSize: 14, fontWeight: '900', color: C.blue }}>✓</Text>}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

// ============================================================================
// MAIN MOBILE USER APP COMPONENT
// ============================================================================
export default function MobileUserApp() {
  const { width: winW, height: winH } = useWindowDimensions();
  const isCompact = winH < 720 || winW < 360;
  const hPad = winW < 360 ? 14 : winW > 600 ? 28 : 20;
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 10 : 8;
  const bottomInset = Platform.OS === 'android' ? 48 : 26;
  const safeMinHeight = Math.max(480, winH - topInset - bottomInset - 36);

  const {
    apiBase,
    mobileData,
    serverConnected,
    loading,
    toast,
    showToast,
    currentUserId,
    setCurrentUserId,
    selectedPanelId,
    setSelectedPanelId,
    sessionReady,
    loginSession,
    logoutSession,
    activePushBanner,
    setActivePushBanner,
    lastWsEvent,
    sendWsCommand,
    apiRequest,
    refreshData,
    playEmergencyTone,
  } = useApp();

  // Start at FD-01 Splash Screen -> Auto-routes to FD-15/FD-08 (if logged in) or FD-03 Login
  const [screenId, setScreenId] = useState('FD-01');

  // Auth & Account states (FD-03..FD-07) — Clean empty inputs (no mock values)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showSignupPass, setShowSignupPass] = useState(false);
  const [showSignupConfirm, setShowSignupConfirm] = useState(false);
  const [showResetPass, setShowResetPass] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetOtpDigits, setResetOtpDigits] = useState(['', '', '', '', '', '']);
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');

  // Create Account states (FD-06: Exact 6 fields, empty initial values)
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPass, setSignupPass] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [signupPhone1, setSignupPhone1] = useState('');
  const [signupPhone2, setSignupPhone2] = useState('');
  const [verifyOtpDigits, setVerifyOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpSeconds, setOtpSeconds] = useState(59);

  const resetSignupForm = () => {
    setSignupName('');
    setSignupEmail('');
    setSignupPass('');
    setSignupConfirm('');
    setSignupPhone1('');
    setSignupPhone2('');
    setShowSignupPass(false);
    setShowSignupConfirm(false);
    setVerifyOtpDigits(['', '', '', '', '', '']);
  };

  // Track currentUserId & sessionReady in refs for OS notification tap security guard without Login flash (UA-074 / UA-101)
  const currentUserIdRef = useRef(currentUserId);
  const sessionReadyRef = useRef(sessionReady);
  const pendingNotifTapRef = useRef(null);
  const [notifTab, setNotifTab] = useState('unread'); // 'unread' | 'read'
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
  }, [currentUserId]);
  useEffect(() => {
    sessionReadyRef.current = sessionReady;
  }, [sessionReady]);

  // Permissions state (Permanent once granted until user explicitly turns OFF in app or OS settings)
  const [perms, setPerms] = useState({
    camera: false,
    location: false,
    notifications: false,
    dnd: true,
    battery: true,
  });
  const [permStepBanner, setPermStepBanner] = useState(null);
  const [panelListening, setPanelListening] = useState(false);
  const [sirenTriggerId, setSirenTriggerId] = useState(0);
  const [sirenPlaying, setSirenPlaying] = useState(false);
  const [showCurrPass, setShowCurrPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfPass, setShowConfPass] = useState(false);
  const [helpTab, setHelpTab] = useState('faq');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const triggerMobileSiren = (shouldPlay = true) => {
    playEmergencyTone('fire');
    setSirenPlaying(shouldPlay);
    setSirenTriggerId((n) => n + 1);
  };

  // Guards against the OS popup closing (AppState -> 'active') re-syncing stale values mid-request
  const permBusyRef = useRef(false);

  // Read real OS status + in-app toggles and update the UI (single source of truth)
  const syncPermsNow = async () => {
    const current = await checkCurrentOsPermissions();
    const saved = await loadSavedSession();
    const ov = saved?.permsOverride || {};
    const next = {
      camera: Boolean(current.camera) && ov.camera !== false,
      location: Boolean(current.location) && ov.location !== false,
      notifications: Boolean(current.notifications) && ov.notifications !== false,
      dnd: Boolean(current.notifications) && ov.notifications !== false && ov.dnd !== false,
      battery: Boolean(current.notifications) && ov.notifications !== false && ov.battery !== false,
    };
    setPerms(next);
    return next;
  };

  // Sync real OS permission status + in-app toggles on app boot, screen changes, and app foreground
  useEffect(() => {
    let active = true;
    const syncPerms = async () => {
      if (permBusyRef.current) return;
      const current = await checkCurrentOsPermissions();
      const saved = await loadSavedSession();
      if (!active || permBusyRef.current) return;
      const ov = saved?.permsOverride || {};
      setPerms({
        camera: Boolean(current.camera) && ov.camera !== false,
        location: Boolean(current.location) && ov.location !== false,
        notifications: Boolean(current.notifications) && ov.notifications !== false,
        dnd: Boolean(current.notifications) && ov.notifications !== false && ov.dnd !== false,
        battery: Boolean(current.notifications) && ov.notifications !== false && ov.battery !== false,
      });
    };
    syncPerms();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncPerms();
    });
    return () => {
      active = false;
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, [screenId]);

  const PERM_LABELS = {
    camera: 'Camera',
    location: 'Location',
    notifications: 'Notifications & Fire Alerts',
    dnd: 'Silent / DND Override',
    battery: 'Background Alerts',
  };

  // In-app permission switch: ON shows the real system popup, OFF disables it inside the app
  const setPermissionToggle = async (key, targetVal) => {
    if (permBusyRef.current) return;
    permBusyRef.current = true;
    const label = PERM_LABELS[key] || key;
    try {
      const saved = (await loadSavedSession()) || {};
      const ov = { ...(saved.permsOverride || {}) };
      if (!targetVal) {
        ov[key] = false;
        // Single "Notifications & Fire Alerts" switch controls push + silent/DND siren + 24/7 background alerts
        if (key === 'notifications') {
          ov.dnd = false;
          ov.battery = false;
        }
        await saveSessionToDisk(currentUserId, activePanel?.id || null, { permsOverride: ov });
        setPerms((prev) =>
          key === 'notifications'
            ? { ...prev, notifications: false, dnd: false, battery: false }
            : { ...prev, [key]: false }
        );
        showToast(`${label} turned off for this app`);
        return;
      }
      const res = await requestRealOsPermissionDetailed(key);
      ov[key] = Boolean(res.granted);
      if (key === 'notifications') {
        ov.dnd = Boolean(res.granted);
        ov.battery = Boolean(res.granted);
      }
      await saveSessionToDisk(currentUserId, activePanel?.id || null, {
        permsOverride: ov,
        permissionsDone: true,
      });
      setPerms((prev) =>
        key === 'notifications'
          ? { ...prev, notifications: Boolean(res.granted), dnd: Boolean(res.granted), battery: Boolean(res.granted) }
          : { ...prev, [key]: Boolean(res.granted) }
      );
      if (res.granted) {
        showToast(`${label} allowed`);
      } else if (res.blocked) {
        showToast(`${label} was blocked earlier ("Don't ask again"). Android won't show the popup again.`, 'danger');
      } else {
        showToast(`${label} not allowed`, 'danger');
      }
    } finally {
      permBusyRef.current = false;
    }
  };

  // First-time sequential animated OS permission prompts (Camera -> Location -> Notifications)
  const runSequentialPermissionsOnboarding = async (openScannerAfter = false) => {
    if (permBusyRef.current) return;
    permBusyRef.current = true;
    let camOk = false;
    try {
      const saved = (await loadSavedSession()) || {};
      const ov = { ...(saved.permsOverride || {}) };
      const current = await checkCurrentOsPermissions();
      camOk = Boolean(current.camera);
      let locOk = Boolean(current.location);
      let notifOk = Boolean(current.notifications);

      if (!camOk) {
        setPermStepBanner({
          step: 1,
          total: 3,
          icon: '📷',
          title: 'Allow Camera Access (Step 1 of 3)',
          sub: 'Tap "Allow" in the popup to scan your Fire Alarm Panel QR code',
        });
        camOk = (await requestRealOsPermissionDetailed('camera')).granted;
      }

      if (!locOk) {
        setPermStepBanner({
          step: 2,
          total: 3,
          icon: '📍',
          title: 'Allow Location Access (Step 2 of 3)',
          sub: 'Tap "Allow" in the popup to pin your home address for fire dispatch',
        });
        locOk = (await requestRealOsPermissionDetailed('location')).granted;
      }

      if (!notifOk) {
        setPermStepBanner({
          step: 3,
          total: 3,
          icon: '🔔',
          title: 'Allow Fire Alert Notifications (Step 3 of 3)',
          sub: 'Tap "Allow" in the popup to receive instant emergency fire alarms',
        });
        notifOk = (await requestRealOsPermissionDetailed('notifications')).granted;
      }

      setPermStepBanner(null);
      // Granting from the onboarding popup re-enables that permission inside the app too
      ov.camera = camOk;
      ov.location = locOk;
      ov.notifications = notifOk;
      ov.dnd = notifOk;
      ov.battery = notifOk;
      await saveSessionToDisk(currentUserId, activePanel?.id || null, {
        permissionsDone: true,
        permsOverride: ov,
      });
      setPerms({
        camera: camOk,
        location: locOk,
        notifications: notifOk,
        dnd: ov.dnd !== false,
        battery: ov.battery !== false,
      });
    } catch {
      setPermStepBanner(null);
    } finally {
      permBusyRef.current = false;
    }

    if (openScannerAfter) {
      if (camOk) {
        setScreenId('FD-10');
      } else {
        showToast('Camera permission is required to scan the QR code', 'danger');
        setScreenId('FD-09');
      }
    }
  };

  // Register real OS Notification Channels + Push Token (for background / app-closed alerts) whenever logged in & notifications allowed
  const registeredPushTokenRef = useRef('');
  useEffect(() => {
    if (!currentUserId || !perms.notifications || Platform.OS === 'web') return;
    let active = true;
    (async () => {
      await ensureSystemNotificationChannels();
      const token = await registerForPushNotificationsAsync();
      if (!active || !token || token === registeredPushTokenRef.current) return;
      registeredPushTokenRef.current = token;
      try {
        await fetch(`${apiBase}/user/push-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUserId,
            pushToken: token,
            platform: Platform.OS === 'ios' ? 'iOS' : 'Android',
            deviceName: Platform.OS === 'ios' ? 'iPhone' : 'Android Phone',
          }),
        });
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, [currentUserId, perms.notifications, apiBase]);

  // Helper to apply an OS notification tap strictly AFTER sessionReady is resolved (zero Login screen flash — UA-074 #3)
  const applyNotificationTapData = (data) => {
    if (!data) return;
    if (!currentUserIdRef.current) {
      setScreenId('FD-03');
      return;
    }
    if (data.panelId) {
      setSelectedPanelId(Number(data.panelId));
    }
    if (data.detectedPanelUid) {
      setManualPanelId(String(data.detectedPanelUid).toUpperCase());
      setPanelNameInput((prev) => prev || 'My Home');
      setPanelStreetInput((prev) => prev || user?.street_address || '');
      setPanelCityInput((prev) => prev || user?.city || 'Lahore');
    }
    if (data.sensorId) {
      setNewlyPairedSensorId(Number(data.sensorId));
      setSetupDeviceType('smoke');
      setSetupFloorName(floors[0]?.floor_name || '1st Floor');
      setSetupDeviceName('');
    }
    if (data.targetScreen) {
      setScreenId(data.targetScreen);
    }
  };

  // Handle tapping a native Android/iOS system notification from lock screen or notification shade
  useEffect(() => {
    const sub = addNotificationTapListener((data) => {
      if (!data) return;
      // If session is still hydrating on cold launch, queue tap and stay on Splash (never flash FD-03 Login!)
      if (!sessionReadyRef.current) {
        pendingNotifTapRef.current = data;
        return;
      }
      applyNotificationTapData(data);
    });
    return () => {
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, [user?.street_address, user?.city, floors]);

  // Open QR Scanner directly if Camera is allowed (OS + in-app); otherwise show FD-09 in-app permission screen
  const handleOpenAddPanelScanner = async () => {
    const latest = await syncPermsNow();
    if (latest.camera) {
      setScreenId('FD-10');
      return;
    }
    const saved = await loadSavedSession();
    if (saved?.permsOverride?.camera === false || saved?.permissionsDone) {
      // Camera turned off in-app (or denied before) -> show in-app Permissions screen
      setScreenId('FD-09');
      return;
    }
    await runSequentialPermissionsOnboarding(true);
  };

  // Panel Pairing & Details states (FD-10..FD-18)
  const [flashOn, setFlashOn] = useState(false);
  const [manualPanelId, setManualPanelId] = useState('');
  const [panelPairTimer, setPanelPairTimer] = useState(59);
  const [panelNameInput, setPanelNameInput] = useState('');
  const [panelManualAddrInput, setPanelManualAddrInput] = useState('');
  const [panelStreetInput, setPanelStreetInput] = useState('');
  const [panelCityInput, setPanelCityInput] = useState('Lahore');
  const [panelLat, setPanelLat] = useState(31.4697);
  const [panelLng, setPanelLng] = useState(74.4111);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [showSettingsMap, setShowSettingsMap] = useState(false);
  const [mapDragging, setMapDragging] = useState(false);
  const [heldPanel, setHeldPanel] = useState(null);

  const handleUseCurrentLocation = async () => {
    setLoadingLocation(true);
    try {
      const loc = await getCurrentDeviceLocation();
      setPanelLat(loc.latitude);
      setPanelLng(loc.longitude);
      if (loc.streetAddress) setPanelStreetInput(loc.streetAddress);
      if (loc.city) setPanelCityInput(loc.city);
      showToast(`Address updated: ${loc.streetAddress}${loc.city ? ', ' + loc.city : ''}`);
    } catch (err) {
      showToast(err.message || 'Could not detect current location', 'danger');
    } finally {
      setLoadingLocation(false);
    }
  };

  const handleMapPinMoved = async (lat, lng) => {
    setPanelLat(lat);
    setPanelLng(lng);
    setLoadingLocation(true);
    try {
      const geo = await reverseGeocodeLocation(lat, lng);
      if (geo.streetAddress) setPanelStreetInput(geo.streetAddress);
      if (geo.city) setPanelCityInput(geo.city);
    } catch {
      // Keep coordinates even if reverse geocode fails offline
    } finally {
      setLoadingLocation(false);
    }
  };
  const [confirmPanelMode, setConfirmPanelMode] = useState('reset'); // 'reset' | 'remove'

  // Floor & Device states (FD-19..FD-28)
  const [floorFilter, setFloorFilter] = useState('All');
  const [devicePairTimer, setDevicePairTimer] = useState(60);
  const [pairingCmdWaitSeconds, setPairingCmdWaitSeconds] = useState(30);
  const [setupDeviceType, setSetupDeviceType] = useState('smoke');
  const [setupFloorName, setSetupFloorName] = useState('1st Floor');
  const [setupDeviceName, setSetupDeviceName] = useState('');
  const [newlyPairedSensorId, setNewlyPairedSensorId] = useState(null);
  const [lastAddedDevice, setLastAddedDevice] = useState(null);

  // Edit Device states (FD-25..FD-26)
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);
  const [editDeviceType, setEditDeviceType] = useState('smoke');
  const [editDeviceName, setEditDeviceName] = useState('');
  const [editFloorName, setEditFloorName] = useState('1st Floor');

  // Self-Test states (FD-27..FD-28 — ONLY 'Waiting' and 'Passed' for current session)
  const [selfTestPassedCount, setSelfTestPassedCount] = useState(0);
  const [selfTestSessionIds, setSelfTestSessionIds] = useState([]);
  const [lastTestTotal, setLastTestTotal] = useState(0);
  const selfTestStartedAtRef = useRef(0);
  // Track exact silenced trigger keys ("incidentId:raisedAt") so silencing NEVER permanently blocks future re-triggers (Issue #3)
  const silencedTriggerKeysRef = useRef(new Set());
  const [alarmOverlayIncident, setAlarmOverlayIncident] = useState(null);
  const [lastSilencedSummary, setLastSilencedSummary] = useState(null);

  // Global keyboard height & ScrollView auto-scroll so keyboard NEVER covers inputs on any screen (Issue #8)
  const mainScrollRef = useRef(null);
  const scrollOffsetYRef = useRef(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEv = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEv = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s1 = Keyboard.addListener(showEv, (e) => {
      setKeyboardHeight(Math.max(0, Math.round(e?.endCoordinates?.height || 0)));
    });
    const s2 = Keyboard.addListener(hideEv, () => {
      setKeyboardHeight(0);
    });
    return () => {
      if (s1 && typeof s1.remove === 'function') s1.remove();
      if (s2 && typeof s2.remove === 'function') s2.remove();
    };
  }, []);

  const handleFieldFocus = (fieldNode) => {
    if (Platform.OS === 'web' || !fieldNode || typeof fieldNode.measureInWindow !== 'function') return;
    setTimeout(() => {
      try {
        fieldNode.measureInWindow((_x, y, _w, h) => {
          const kbH = keyboardHeight || Math.round(winH * 0.36);
          const visibleBottom = winH - kbH - 76;
          if (y + h > visibleBottom && mainScrollRef.current && typeof mainScrollRef.current.scrollTo === 'function') {
            const delta = y + h - visibleBottom + 24;
            mainScrollRef.current.scrollTo({
              y: Math.max(0, scrollOffsetYRef.current + delta),
              animated: true,
            });
          }
        });
      } catch {}
    }, 220);
  };

  // Unlimited Paginated Notifications & History (Never capped at 60/40 — Issue #1)
  const [pagedNotifs, setPagedNotifs] = useState([]);
  const [notifHasMore, setNotifHasMore] = useState(false);
  const [notifLoadingMore, setNotifLoadingMore] = useState(false);
  const [notifCounts, setNotifCounts] = useState({ unread: 0, read: 0, total: 0 });
  const [pagedHistory, setPagedHistory] = useState([]);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [historyTotalCount, setHistoryTotalCount] = useState(0);

  const loadNotificationsPage = async (tab = notifTab, offset = 0, append = false) => {
    if (!currentUserId) return;
    setNotifLoadingMore(true);
    try {
      const res = await fetch(
        `${apiBase}/user/notifications?userId=${currentUserId}&tab=${encodeURIComponent(tab)}&limit=50&offset=${offset}`
      );
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data.notifications) ? data.notifications : [];
        setNotifCounts({
          unread: Number(data.unreadCount ?? 0),
          read: Number(data.readCount ?? 0),
          total: Number(data.unreadCount ?? 0) + Number(data.readCount ?? 0),
        });
        setNotifHasMore(Boolean(data.hasMore));
        setPagedNotifs((prev) => {
          if (!append) return rows;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...rows.filter((x) => !seen.has(x.id))];
        });
      }
    } catch {
      // Fallback to bootstrap notifications gracefully
    } finally {
      setNotifLoadingMore(false);
    }
  };

  const loadHistoryPage = async (offset = 0, append = false) => {
    if (!currentUserId) return;
    setHistoryLoadingMore(true);
    try {
      const res = await fetch(`${apiBase}/user/history?userId=${currentUserId}&limit=50&offset=${offset}`);
      if (res.ok) {
        const data = await res.json();
        const rows = Array.isArray(data.history) ? data.history : [];
        setHistoryTotalCount(Number(data.total ?? rows.length));
        setHistoryHasMore(Boolean(data.hasMore));
        setPagedHistory((prev) => {
          if (!append) return rows;
          const seen = new Set(prev.map((x) => x.id));
          return [...prev, ...rows.filter((x) => !seen.has(x.id))];
        });
      }
    } catch {
      // Fallback to bootstrap history gracefully
    } finally {
      setHistoryLoadingMore(false);
    }
  };

  useEffect(() => {
    if (screenId === 'FD-32' && currentUserId) {
      loadNotificationsPage(notifTab, 0, false);
    }
  }, [screenId, notifTab, currentUserId, mobileData?.unreadNotificationCount, mobileData?.totalNotificationCount]);

  useEffect(() => {
    if (screenId === 'FD-33' && currentUserId) {
      loadHistoryPage(0, false);
    }
  }, [screenId, currentUserId, mobileData?.totalHistoryCount]);

  // Custom floor input for FD-23 & FD-25 (UA-124)
  const [customFloorInput, setCustomFloorInput] = useState('');

  // History filter & back-navigation origin tracking (FD-33 / FD-32 / FD-25)
  const [historyFilter, setHistoryFilter] = useState('All');
  const [historyReturnScreen, setHistoryReturnScreen] = useState('FD-32');
  const [sensorDetailReturnScreen, setSensorDetailReturnScreen] = useState('FD-19');
  const [sensorDetailReadOnly, setSensorDetailReadOnly] = useState(false);
  const [notifSensorPreview, setNotifSensorPreview] = useState(null);

  // Profile & Settings states (FD-34..FD-41)
  const [profName, setProfName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profPhone1, setProfPhone1] = useState('');
  const [profPhone2, setProfPhone2] = useState('');
  const [profStreet, setProfStreet] = useState('');
  const [profCity, setProfCity] = useState('');
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');
  const [deletePassInput, setDeletePassInput] = useState('');
  const [showHelpModal, setShowHelpModal] = useState(false);

  // Per-Panel Member Invite states (FD-37 — Per-Panel Primary & Guest ONLY)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('guest');

  // Local / Hardware RF Slot input for FD-20 (e.g. 0x01 -> ASPNL000000-S01)
  const [rfSlotInput, setRfSlotInput] = useState('0x01');

  // OTP Box refs for smooth auto-advance on typing
  const verifyOtpRefs = useRef([]);
  const resetOtpRefs = useRef([]);

  // Live data strictly from SQLite Backend (Zero mock data fallbacks)
  const user = mobileData?.user || null;
  const panels = mobileData?.panels || [];
  const activePanel = useMemo(() => {
    if (!panels.length) return null;
    return panels.find((p) => p.id === Number(selectedPanelId)) || mobileData?.activePanel || panels[0];
  }, [panels, selectedPanelId, mobileData?.activePanel]);
  const hasAllScopedData = Array.isArray(mobileData?.allSensors) && Array.isArray(mobileData?.allFloors);
  const isPanelDataReady = Boolean(
    activePanel &&
    (hasAllScopedData || Number(mobileData?.activePanel?.id) === Number(activePanel.id))
  );
  const floors = useMemo(() => {
    if (!activePanel) return [];
    if (Array.isArray(mobileData?.allFloors)) {
      return mobileData.allFloors.filter((f) => Number(f.panel_id) === Number(activePanel.id));
    }
    if (Number(mobileData?.activePanel?.id) === Number(activePanel.id)) {
      return mobileData?.floors || [];
    }
    return [];
  }, [activePanel?.id, mobileData?.allFloors, mobileData?.activePanel?.id, mobileData?.floors]);
  const allPanelSensors = useMemo(() => {
    if (!activePanel) return [];
    if (Array.isArray(mobileData?.allSensors)) {
      return mobileData.allSensors.filter((s) => Number(s.panel_id) === Number(activePanel.id));
    }
    if (Number(mobileData?.activePanel?.id) === Number(activePanel.id)) {
      return mobileData?.sensors || [];
    }
    return [];
  }, [activePanel?.id, mobileData?.allSensors, mobileData?.activePanel?.id, mobileData?.sensors]);
  // Only saved sensors (with a confirmed room_name) appear in panel sensor lists & counts (Issue #1)
  const sensors = useMemo(() => {
    return allPanelSensors.filter((s) => !s.is_unnamed && s.room_name && String(s.room_name).trim().length > 0);
  }, [allPanelSensors]);
  const panelMembers = mobileData?.panelMembers || [];
  const activeIncident = mobileData?.activeIncident || null;
  const history = mobileData?.history || [];
  const devices = mobileData?.devices || [];
  const notifications = mobileData?.notifications || [];
  const unreadNotificationCount =
    mobileData?.unreadNotificationCount !== undefined
      ? Number(mobileData.unreadNotificationCount)
      : notifications.filter((n) => !n.is_read).length;
  const unlinkedPanels = useMemo(() => {
    const ownedUids = new Set(panels.map((p) => String(p.panel_uid || '').toUpperCase()));
    return (mobileData?.unlinkedPanels || []).filter(
      (up) => Boolean(up.online) && !ownedUids.has(String(up.panel_uid || '').toUpperCase())
    );
  }, [mobileData?.unlinkedPanels, panels]);
  const [detectedReadyPanel, setDetectedReadyPanel] = useState(null);

  // Per-Panel Access Role ('primary' | 'guest') specific to the currently selected panel!
  const currentDeviceRole = useMemo(() => {
    const raw = activePanel?.my_role || mobileData?.activePanelRole;
    if (raw) return raw === 'primary' ? 'primary' : 'guest';
    const cur = devices.find((d) => d.is_current) || devices[0];
    return cur?.access_role === 'guest' ? 'guest' : 'primary';
  }, [activePanel?.my_role, mobileData?.activePanelRole, devices]);

  // Sync profile inputs when real user record loads
  useEffect(() => {
    if (user?.id) {
      setProfName(user.full_name || '');
      setProfEmail(user.email || '');
      setProfPhone1(user.primary_phone || '');
      setProfPhone2(user.secondary_phone || '');
      setProfStreet(user.street_address || '');
      setProfCity(user.city || '');
    }
  }, [user?.id, user?.full_name, user?.primary_phone, user?.secondary_phone, user?.street_address, user?.city]);

  // Sync panel settings inputs when active panel changes
  useEffect(() => {
    if (activePanel?.id) {
      setPanelNameInput(activePanel.panel_name || '');
      setPanelManualAddrInput(activePanel.manual_address || '');
      setPanelStreetInput(activePanel.street_address || user?.street_address || '');
      setPanelCityInput(activePanel.city || user?.city || 'Lahore');
    }
  }, [activePanel?.id]);

  // Auto-redirect FD-08 (Empty Home) -> FD-15 (My Panels) whenever panels finish loading (UA-003 / UA-005)
  useEffect(() => {
    if (screenId === 'FD-08' && currentUserId && panels.length > 0) {
      setScreenId('FD-15');
    }
  }, [screenId, currentUserId, panels.length]);

  // Auto-recover FD-13 (Panel Offline) -> FD-19 / FD-38 as soon as activePanel comes back Online (UA-126 / Manual #11)
  useEffect(() => {
    if (screenId === 'FD-13' && currentUserId && activePanel && activePanel.status === 'Working' && activePanel.is_online !== false) {
      showToast(`${activePanel.panel_name} is back Online!`);
      setScreenId(currentDeviceRole === 'guest' ? 'FD-38' : 'FD-19');
    }
  }, [screenId, currentUserId, activePanel?.id, activePanel?.status, activePanel?.is_online, currentDeviceRole]);

  // Splash Screen (FD-01) auto-route logic (US-01 + cold-launch notification tap without Login flash — UA-074)
  useEffect(() => {
    if (screenId !== 'FD-01' || !sessionReady) return;
    if (pendingNotifTapRef.current) {
      const queuedTap = pendingNotifTapRef.current;
      pendingNotifTapRef.current = null;
      if (currentUserId) {
        applyNotificationTapData(queuedTap);
      } else {
        setScreenId('FD-03');
      }
      return;
    }
    const t = setTimeout(() => {
      if (!serverConnected) {
        setScreenId('FD-02');
      } else if (currentUserId) {
        setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08');
      } else {
        setScreenId('FD-03');
      }
    }, 1400);
    return () => clearTimeout(t);
  }, [screenId, sessionReady, serverConnected, currentUserId, panels.length]);

  // ==========================================================================
  // REAL-TIME LIVE MONITORING SYNC (Fire Alarm, Panel Offline/Online, Low Batt)
  // ==========================================================================
  const lastIncidentTriggerKeyRef = useRef(null);
  const panelStatusMapRef = useRef(new Map());
  const lastBannerNotifIdRef = useRef(0);
  const reopenedBannerCheckedRef = useRef(false);
  const sensorCountBeforePairRef = useRef(0);

  // Auto-dismiss Panel Offline / Online & non-emergency in-app banners after 10 seconds (Issue #6)
  useEffect(() => {
    if (!activePushBanner) return;
    if (activePushBanner.code === 'N-01' || activePushBanner.code === 'N-02') return;
    const t = setTimeout(() => {
      setActivePushBanner((cur) => (cur === activePushBanner ? null : cur));
    }, 10000);
    return () => clearTimeout(t);
  }, [activePushBanner]);

  // Reset banner tracking cleanly when user logs out / switches account
  useEffect(() => {
    if (!currentUserId) {
      panelStatusMapRef.current = new Map();
      reopenedBannerCheckedRef.current = false;
      lastBannerNotifIdRef.current = 0;
    }
  }, [currentUserId]);

  // Show missed Panel Offline / Online banner once on app reopen after being closed/backgrounded (Issue #6)
  useEffect(() => {
    if (!currentUserId || !sessionReady || !notifications.length) return;
    let cancelled = false;
    (async () => {
      if (!reopenedBannerCheckedRef.current) {
        reopenedBannerCheckedRef.current = true;
        const saved = (await loadSavedSession()) || {};
        const savedLastId = Number(saved.lastBannerNotifId || 0);
        if (savedLastId > lastBannerNotifIdRef.current) {
          lastBannerNotifIdRef.current = savedLastId;
        }
      }
      if (cancelled) return;
      const latestStatusNotif = notifications.find(
        (n) => !n.is_read && (n.event_type === 'panel_offline' || n.event_type === 'panel_online')
      );
      if (latestStatusNotif && Number(latestStatusNotif.id) > lastBannerNotifIdRef.current) {
        lastBannerNotifIdRef.current = Number(latestStatusNotif.id);
        saveSessionToDisk(currentUserId, activePanel?.id || null, {
          lastBannerNotifId: Number(latestStatusNotif.id),
        });
        const isOff = latestStatusNotif.event_type === 'panel_offline';
        setActivePushBanner({
          code: isOff ? 'N-04' : 'N-05',
          title: latestStatusNotif.title || (isOff ? 'Panel Offline' : 'Panel Back Online'),
          body: latestStatusNotif.body || (isOff ? 'Panel disconnected from Wi-Fi' : 'Panel reconnected to Wi-Fi'),
          tone: isOff ? 'danger' : 'safe',
          targetScreen: isOff ? 'FD-13' : 'FD-15',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUserId, sessionReady, notifications]);

  // Re-check for missed status notifications whenever the app returns from background to foreground (Issue #6)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && currentUserId) {
        refreshData(currentUserId, selectedPanelId, true);
      }
    });
    return () => {
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, [currentUserId, selectedPanelId]);

  useEffect(() => {
    if (!currentUserId) return;

    // 1. Live Fire Alarm / Call Point Triggered across ANY user panel (N-01 / N-02 -> Auto-open FD-29 & Activate Mobile Siren — Issue #3)
    const liveTrigKey = activeIncident
      ? `${activeIncident.id}:${activeIncident.raised_at || activeIncident.raised_pkt || ''}`
      : null;
    if (
      activeIncident &&
      !activeIncident.siren_silenced &&
      liveTrigKey &&
      !silencedTriggerKeysRef.current.has(liveTrigKey)
    ) {
      if (lastIncidentTriggerKeyRef.current !== liveTrigKey || screenId !== 'FD-29') {
        const shouldAlert = lastIncidentTriggerKeyRef.current !== liveTrigKey;
        lastIncidentTriggerKeyRef.current = liveTrigKey;
        setAlarmOverlayIncident(activeIncident);
        if (activeIncident.panel_id && Number(selectedPanelId) !== Number(activeIncident.panel_id)) {
          setSelectedPanelId(Number(activeIncident.panel_id));
        }
        if (shouldAlert) {
          triggerMobileSiren(true);
          setActivePushBanner({
            code: 'N-01',
            title: `FIRE ALARM — ${activeIncident.panel_name || activePanel?.panel_name || 'Panel'} (${activeIncident.city || activePanel?.city || 'Lahore'})`,
            body: `${activeIncident.primary_floor} • ${activeIncident.primary_room} triggered!`,
            tone: 'danger',
            targetScreen: 'FD-29',
          });
          setScreenId('FD-29');
        }
      }
    } else if (!activeIncident || activeIncident.siren_silenced || (liveTrigKey && silencedTriggerKeysRef.current.has(liveTrigKey))) {
      if (!activeIncident || activeIncident.siren_silenced) {
        lastIncidentTriggerKeyRef.current = null;
      }
      if (sirenPlaying && screenId !== 'FD-39') setSirenPlaying(false);
    }

    // 2. Per-Panel Live Offline / Back Online Detection (Keyed strictly by panel.id so switching panels NEVER triggers false banners — Issue #6)
    const statusMap = panelStatusMapRef.current;
    for (const p of panels) {
      const prevStatus = statusMap.get(p.id);
      if (prevStatus && prevStatus !== p.status) {
        if (p.status === 'Offline') {
          setActivePushBanner({
            code: 'N-04',
            title: `Panel Offline — ${p.panel_name}`,
            body: 'Panel disconnected from Wi-Fi (red LED blinks every 10s)',
            tone: 'danger',
            targetScreen: 'FD-13',
          });
        } else if (prevStatus === 'Offline' && p.status === 'Working') {
          setActivePushBanner({
            code: 'N-05',
            title: 'Panel Back Online',
            body: `${p.panel_name} panel reconnected to Wi-Fi`,
            tone: 'safe',
            targetScreen: 'FD-15',
          });
        }
      }
      statusMap.set(p.id, p.status);
    }
  }, [
    currentUserId,
    panels,
    activePanel?.id,
    activeIncident?.id,
    activeIncident?.raised_at,
    activeIncident?.siren_silenced,
  ]);

  // ==========================================================================
  // INSTANT WEBSOCKET EVENT HANDLER (Panel <-> Server <-> Mobile App < 100ms)
  // Handles: PAIRING_MODE_ACTIVE, PAIRING_TIMEOUT, SENSOR_PAIRED,
  //          ALARM_TRIGGERED, SIREN_SILENCED, PANEL_ONLINE, PANEL_OFFLINE
  // ==========================================================================
  useEffect(() => {
    if (!lastWsEvent || !currentUserId) return;
    const ev = String(lastWsEvent.event || '').toUpperCase();

    if (ev === 'UNLINKED_PANEL_DETECTED') {
      const detectedUid = String(lastWsEvent.panel_id || '').toUpperCase();
      if (detectedUid && !panels.some((p) => String(p.panel_uid || '').toUpperCase() === detectedUid)) {
        setDetectedReadyPanel({
          panel_uid: detectedUid,
          main_address: lastWsEvent.main_address || '0x01',
          source_event: lastWsEvent.source_event || 'HEARTBEAT',
        });
        // If user is currently waiting on FD-12 for this panel (or hasn't typed an ID yet), auto-advance to FD-14!
        if (screenId === 'FD-12') {
          const cleanId = (manualPanelId || '').trim().toUpperCase();
          if (!cleanId || cleanId === detectedUid) {
            setManualPanelId(detectedUid);
            setPanelNameInput(panelNameInput || 'My Home');
            setPanelStreetInput(panelStreetInput || user?.street_address || '');
            setPanelCityInput(panelCityInput || user?.city || 'Lahore');
            setScreenId('FD-14');
            return;
          }
        }
        setActivePushBanner({
          code: 'N-DETECT',
          title: `🟢 Panel ${detectedUid} Ready to Pair!`,
          body: `Tap here to pair ${detectedUid} (Main Addr ${lastWsEvent.main_address || '0x01'}) with your account`,
          tone: 'safe',
          targetScreen: 'FD-14',
          detectedPanelUid: detectedUid,
        });
        if (perms.notifications && !registeredPushTokenRef.current) {
          showLocalSystemNotification({
            title: `🟢 Panel ${detectedUid} Ready to Pair`,
            body: `Tap to pair Panel ${detectedUid} (Main Addr ${lastWsEvent.main_address || '0x01'}) with your account`,
            channelId: 'panel-status',
            data: { targetScreen: 'FD-14', detectedPanelUid: detectedUid },
          });
        }
      }
    } else if (ev === 'PAIRING_MODE_ACTIVE') {
      setPanelListening(true);
      if (lastWsEvent.expires_in) setDevicePairTimer(Number(lastWsEvent.expires_in));
      const pUid = String(lastWsEvent.panel_id || '').toUpperCase();
      if (lastWsEvent.is_unlinked_panel && pUid) {
        setDetectedReadyPanel({
          panel_uid: pUid,
          main_address: '0x01',
          source_event: 'PAIRING_MODE_ACTIVE',
        });
        setActivePushBanner({
          code: 'N-PAIR',
          title: `🟢 Panel ${pUid} is in Pairing Mode!`,
          body: `Tap to pair Panel ${pUid} directly without typing the ID`,
          tone: 'safe',
          targetScreen: 'FD-14',
          detectedPanelUid: pUid,
        });
      } else if (screenId !== 'FD-20') {
        setActivePushBanner({
          code: 'N-PAIR',
          title: `🟢 ${lastWsEvent.panel_name || pUid} is in Sensor Pairing Mode`,
          body: 'Tap here to open the 60s Sensor Pairing screen',
          tone: 'safe',
          targetScreen: 'FD-20',
        });
      }
    } else if (ev === 'PAIRING_TIMEOUT' && screenId === 'FD-20') {
      setPanelListening(false);
      setScreenId('FD-21');
    } else if (ev === 'SENSOR_PAIR_REJECTED') {
      setPanelListening(false);
      showToast(
        lastWsEvent.message || 'Sensor pairing blocked: this sensor is already paired.',
        'danger'
      );
      if (screenId === 'FD-20') {
        setScreenId('FD-19');
      }
    } else if (ev === 'SENSOR_PAIRED') {
      setPanelListening(false);
      if (lastWsEvent.sensor_id) setNewlyPairedSensorId(lastWsEvent.sensor_id);
      const sAddr = lastWsEvent.sensor_address || '0x01';
      const pUid = lastWsEvent.panel_id || activePanel?.panel_uid || 'Panel';
      if (screenId === 'FD-20') {
        setScreenId('FD-22');
      } else {
        setActivePushBanner({
          code: 'N-SENSOR',
          title: `🟢 New Sensor ${sAddr} Paired on ${pUid}!`,
          body: `Battery: ${lastWsEvent.battery_percent ?? 100}% • Tap here to name this sensor (e.g. Drawing Room)`,
          tone: 'safe',
          targetScreen: 'FD-23',
          sensorId: lastWsEvent.sensor_id,
          detectedPanelUid: lastWsEvent.is_unlinked_panel ? pUid : null,
        });
        if (perms.notifications && !registeredPushTokenRef.current) {
          showLocalSystemNotification({
            title: `✅ New Sensor ${sAddr} Paired on ${pUid}`,
            body: `Battery: ${lastWsEvent.battery_percent ?? 100}% • Tap to assign Floor & Name`,
            channelId: 'panel-status',
            data: { targetScreen: 'FD-23', sensorId: lastWsEvent.sensor_id },
          });
        }
      }
    } else if (ev === 'SELF_TEST_RESULT') {
      const testedSensorId = lastWsEvent.sensor_id ? Number(lastWsEvent.sensor_id) : null;
      if (testedSensorId) {
        setSelfTestSessionIds((prev) => (prev.includes(testedSensorId) ? prev : [...prev, testedSensorId]));
      }
      showToast(
        `✓ Self-Test Passed: ${lastWsEvent.sensor_name || lastWsEvent.sensor_address} (Battery ${lastWsEvent.battery_percent ?? 100}%)`
      );
      if (perms.notifications && !registeredPushTokenRef.current) {
        showLocalSystemNotification({
          title: `🧪 Self-Test Passed — ${lastWsEvent.panel_name || activePanel?.panel_name || 'Panel'}`,
          body: `${lastWsEvent.sensor_name || lastWsEvent.sensor_address} verified • Battery ${lastWsEvent.battery_percent ?? 100}%`,
          channelId: 'panel-status',
          data: { targetScreen: 'FD-27' },
        });
      }
    } else if (ev === 'PANEL_ONLINE' && screenId === 'FD-12') {
      const cleanId = (manualPanelId || '').trim().toUpperCase();
      if (!cleanId || String(lastWsEvent.panel_id || '').toUpperCase() === cleanId) {
        setPanelNameInput(panelNameInput || 'My Home');
        setPanelStreetInput(panelStreetInput || user?.street_address || '');
        setPanelCityInput(panelCityInput || user?.city || 'Lahore');
        setScreenId('FD-14');
      }
    } else if (ev === 'ALARM_TRIGGERED') {
      const incId = lastWsEvent.incident_id ? Number(lastWsEvent.incident_id) : null;
      const wsTrigKey = `${incId || lastWsEvent.panel_db_id || 'p'}:${lastWsEvent.raised_at || lastWsEvent.timestamp || ''}`;
      if (silencedTriggerKeysRef.current.has(wsTrigKey)) {
        return;
      }
      lastIncidentTriggerKeyRef.current = wsTrigKey;
      const overlayInc = lastWsEvent.incident
        ? {
            ...lastWsEvent.incident,
            panel_id: lastWsEvent.panel_db_id || lastWsEvent.incident.panel_id,
            panel_uid: lastWsEvent.panel_id || lastWsEvent.incident.panel_uid,
            panel_name: lastWsEvent.panel_name || lastWsEvent.incident.panel_name,
            city: lastWsEvent.city || lastWsEvent.incident.city,
            primary_floor: lastWsEvent.floor_name || lastWsEvent.incident.primary_floor,
            primary_room: lastWsEvent.sensor_name || lastWsEvent.incident.primary_room,
            raised_at: lastWsEvent.raised_at || lastWsEvent.incident.raised_at,
            raised_pkt: lastWsEvent.raised_pkt || lastWsEvent.incident.raised_pkt || 'Just now',
            siren_silenced: false,
          }
        : {
            id: incId,
            panel_id: lastWsEvent.panel_db_id || activePanel?.id || null,
            panel_uid: lastWsEvent.panel_id || activePanel?.panel_uid || '',
            panel_name: lastWsEvent.panel_name || activePanel?.panel_name || 'Panel',
            city: lastWsEvent.city || activePanel?.city || 'Lahore',
            primary_floor: lastWsEvent.floor_name || '1st Floor',
            primary_room: lastWsEvent.sensor_name || 'Sensor',
            raised_at: lastWsEvent.raised_at || String(lastWsEvent.timestamp || Date.now()),
            raised_pkt: lastWsEvent.raised_pkt || 'Just now',
            siren_silenced: false,
          };
      setAlarmOverlayIncident(overlayInc);
      if (lastWsEvent.panel_db_id) {
        setSelectedPanelId(Number(lastWsEvent.panel_db_id));
      }
      if (lastWsEvent.siren_active !== false) {
        triggerMobileSiren(true);
      } else {
        setSirenPlaying(false);
      }
      const alarmTitle = `🔥 FIRE ALARM — ${overlayInc.panel_name} (${overlayInc.city || 'Lahore'})`;
      const alarmBody = `${overlayInc.primary_floor} • ${overlayInc.primary_room} triggered!`;
      setActivePushBanner({
        code: lastWsEvent.device_type === 'call' ? 'N-02' : 'N-01',
        title: alarmTitle,
        body: alarmBody,
        tone: 'danger',
        targetScreen: 'FD-29',
      });
      if (perms.notifications && !registeredPushTokenRef.current) {
        showLocalSystemNotification({
          title: alarmTitle,
          body: alarmBody,
          channelId: 'fire-alerts-v2',
          data: { targetScreen: 'FD-29', panelUid: lastWsEvent.panel_id },
        });
      }
      setScreenId('FD-29');
    } else if (ev === 'SIREN_SILENCED') {
      const curInc = alarmOverlayIncident || activeIncident;
      if (curInc?.id) {
        silencedTriggerKeysRef.current.add(`${curInc.id}:${curInc.raised_at || curInc.raised_pkt || ''}`);
      }
      if (lastIncidentTriggerKeyRef.current) {
        silencedTriggerKeysRef.current.add(lastIncidentTriggerKeyRef.current);
      }
      setSirenPlaying(false);
      setActivePushBanner((prev) => (prev && (prev.code === 'N-01' || prev.code === 'N-02') ? null : prev));
      refreshData(currentUserId, selectedPanelId, true);
      if (screenId === 'FD-29') {
        if (curInc) setLastSilencedSummary(`${curInc.primary_floor} • ${curInc.primary_room}`);
        setAlarmOverlayIncident(null);
        setScreenId('FD-30');
      }
    } else if (ev === 'PANEL_OFFLINE') {
      if (lastWsEvent.panel_db_id) {
        panelStatusMapRef.current.set(Number(lastWsEvent.panel_db_id), 'Offline');
      }
      refreshData();
      const offTitle = `🔴 Panel Offline — ${lastWsEvent.panel_name || activePanel?.panel_name || 'Panel'}`;
      const offBody = 'Panel disconnected from power or Wi-Fi (red LED blinks every 10s)';
      setActivePushBanner({
        code: 'N-04',
        title: offTitle,
        body: offBody,
        tone: 'danger',
        targetScreen: 'FD-13',
      });
      if (perms.notifications && !registeredPushTokenRef.current) {
        showLocalSystemNotification({
          title: offTitle,
          body: offBody,
          channelId: 'fire-alerts-v2',
          data: { targetScreen: 'FD-13', panelUid: lastWsEvent.panel_id },
        });
      }
    } else if (ev === 'PANEL_ONLINE') {
      if (lastWsEvent.panel_db_id) {
        panelStatusMapRef.current.set(Number(lastWsEvent.panel_db_id), 'Working');
      }
      refreshData();
      const onTitle = '🟢 Panel Back Online';
      const onBody = `${lastWsEvent.panel_name || activePanel?.panel_name || 'Panel'} panel reconnected to Wi-Fi`;
      setActivePushBanner({
        code: 'N-05',
        title: onTitle,
        body: onBody,
        tone: 'safe',
        targetScreen: 'FD-15',
      });
      if (perms.notifications && !registeredPushTokenRef.current) {
        showLocalSystemNotification({
          title: onTitle,
          body: onBody,
          channelId: 'panel-status',
          data: { targetScreen: 'FD-15', panelUid: lastWsEvent.panel_id },
        });
      }
    } else if (ev === 'PANEL_ACTIVITY_ALERT') {
      setActivePushBanner({
        code: 'N-03',
        title: lastWsEvent.title || 'Panel Activity Alert',
        body: lastWsEvent.body || 'Panel status updated',
        tone: 'warning',
        targetScreen: 'FD-19',
      });
      if (perms.notifications && !registeredPushTokenRef.current) {
        showLocalSystemNotification({
          title: lastWsEvent.title || 'Panel Activity Alert',
          body: lastWsEvent.body || 'Panel status updated',
          channelId: 'panel-status',
          data: { targetScreen: 'FD-19' },
        });
      }
    } else if (ev === 'PANEL_ACCESS_UPDATED') {
      showToast(`Access granted to ${lastWsEvent.panel_name || 'Panel'} as GUEST (View-Only)`);
      refreshData();
    }
  }, [lastWsEvent?._receivedAt]);

  // 3. Live Device Pairing Detection during FD-20 (60s Timer — REST fallback)
  useEffect(() => {
    if (screenId === 'FD-20' && allPanelSensors.length > sensorCountBeforePairRef.current) {
      const newest = allPanelSensors.find((s) => s.is_unnamed) || allPanelSensors[allPanelSensors.length - 1];
      if (newest?.id && !newlyPairedSensorId) {
        setNewlyPairedSensorId(newest.id);
      }
      setPanelListening(false);
      setScreenId('FD-22');
    }
  }, [screenId, allPanelSensors, newlyPairedSensorId]);

  // 60-Second Countdown Timers for FD-07 (OTP), FD-12 (Panel Pairing), FD-20 (Device Pairing — Issue #7)
  // In FD-20, the 60s countdown starts ONLY AFTER panelListening === true (confirmed PAIRING_MODE_ACTIVE)
  useEffect(() => {
    const timer = setInterval(() => {
      setOtpSeconds((s) => (s > 0 ? s - 1 : 0));
      if (screenId === 'FD-12') {
        setPanelPairTimer((s) => {
          if (s <= 1) {
            setScreenId('FD-13');
            return 0;
          }
          return s - 1;
        });
      }
      if (screenId === 'FD-20') {
        if (panelListening) {
          setDevicePairTimer((s) => {
            if (s <= 1) {
              setPanelListening(false);
              setScreenId('FD-21');
              return 0;
            }
            return s - 1;
          });
        } else {
          setPairingCmdWaitSeconds((w) => {
            if (w <= 1) {
              setScreenId('FD-21');
              return 0;
            }
            return w - 1;
          });
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [screenId, panelListening]);

  // FD-12 Real Backend Hardware Panel Verification during 60s Panel Pairing Countdown
  // Polls every 2.5 seconds during the 60s timer and ONLY moves to FD-14 (Paired!) when physical hardware is connected
  useEffect(() => {
    if (screenId !== 'FD-12') return;
    let cancelled = false;

    const verifyHardwarePanel = async () => {
      try {
        const cleanId = (manualPanelId || '').trim().toUpperCase();
        const res = await apiRequest('/panels/check-connection', 'POST', {
          panelUid: cleanId,
          userId: currentUserId,
        });
        if (cancelled) return;
        if (res && res.online === true) {
          setPanelNameInput((prev) => prev || 'My Home');
          setPanelStreetInput((prev) => prev || user?.street_address || '');
          setPanelCityInput((prev) => prev || user?.city || 'Lahore');
          setScreenId('FD-14');
        }
        // If res.online === false, stay on FD-12 while 60s timer counts down and waits for physical hardware to connect
      } catch {
        // Invalid ID format or panel already registered to another homeowner account -> return to FD-11
        if (!cancelled) setScreenId('FD-11');
      }
    };

    const initialTimer = setTimeout(verifyHardwarePanel, 1200);
    const pollInterval = setInterval(verifyHardwarePanel, 2500);
    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(pollInterval);
    };
  }, [screenId, manualPanelId, currentUserId]);

  // Auto-advance FD-22 (Pairing Done!) -> FD-23 (Device Setup Dropdown) after 1.2s
  useEffect(() => {
    if (screenId === 'FD-22') {
      const t = setTimeout(() => {
        setSetupDeviceType('smoke');
        setSetupFloorName(floors[0]?.floor_name || '1st Floor');
        setSetupDeviceName('');
        setSensorDetailReturnScreen('FD-19');
        setSensorDetailReadOnly(false);
        setNotifSensorPreview(null);
        setScreenId('FD-23');
      }, 1200);
      return () => clearTimeout(t);
    }
  }, [screenId, floors]);

  // FD-27 Real Hardware Self-Test Watcher (Strictly tracks sensors passed during THIS test session — UA-073)
  useEffect(() => {
    if (screenId !== 'FD-27') return;
    const total = sensors.length;
    setLastTestTotal(total);
    const passedInSession = sensors.filter((s) => {
      if (selfTestSessionIds.includes(s.id)) return true;
      if (s.last_test_result === 'Passed' && s.last_test_at && selfTestStartedAtRef.current > 0) {
        const ts = Date.parse(String(s.last_test_at).replace(' ', 'T') + (String(s.last_test_at).includes('Z') ? '' : 'Z'));
        return Number.isFinite(ts) && ts >= selfTestStartedAtRef.current - 2000;
      }
      return false;
    }).length;
    setSelfTestPassedCount(passedInSession);
    if (total > 0 && passedInSession >= total) {
      const tDone = setTimeout(() => setScreenId('FD-28'), 700);
      return () => clearTimeout(tDone);
    }
  }, [screenId, sensors, selfTestSessionIds]);

  // Group real paired devices floor-wise from SQLite database (Zero mock sensors)
  const floorGroups = useMemo(() => {
    if (!floors.length && !sensors.length) return [];
    const mapItem = (s, flName) => ({
      id: s.id,
      type: s.device_type || 'smoke',
      typeLabel: s.device_type_label || 'Smoke Sensor',
      name: s.display_name || s.room_name || 'Smoke Sensor',
      sensorUid:
        s.sensor_uid ||
        `${activePanel?.panel_uid || 'ASPNL000000'}-S${String(s.hex_address || '01').padStart(2, '0')}`,
      hexAddress: s.hex_address || '01',
      floorName: flName,
      battery: s.battery_percent ?? 100,
      lowBatt: (s.battery_percent ?? 100) <= 20,
      isNew: lastAddedDevice && lastAddedDevice.id === s.id,
    });
    const groups = floors
      .map((fl) => {
        const flItems = sensors.filter((s) => s.floor_id === fl.id);
        return {
          id: fl.id,
          floorName: fl.floor_name,
          items: flItems.map((s) => mapItem(s, fl.floor_name)),
        };
      })
      .filter((g) => g.items.length > 0);
    // Also show any newly paired hardware sensors that haven't been assigned to a floor yet
    const floorIdSet = new Set(floors.map((f) => f.id));
    const unassigned = sensors.filter((s) => !s.floor_id || !floorIdSet.has(s.floor_id));
    if (unassigned.length > 0) {
      groups.push({
        id: 'unassigned',
        floorName: 'Unassigned Floor',
        items: unassigned.map((s) => mapItem(s, 'Unassigned Floor')),
      });
    }
    return groups;
  }, [floors, sensors, lastAddedDevice, activePanel?.panel_uid]);

  const lowBatteryDevices = useMemo(() => {
    return sensors.filter((s) => (s.battery_percent ?? 100) <= 20);
  }, [sensors]);

  // Reusable Auto-Detected Ready-to-Pair Panel Card (shown on FD-08, FD-11, FD-15 whenever an unlinked panel is powered ON)
  const renderAutoDetectedPanelsCard = (allowSuppressed = false) => {
    const ownedUids = new Set(panels.map((p) => String(p.panel_uid || '').toUpperCase()));
    const candidates = unlinkedPanels.filter((up) => allowSuppressed || !up.suppressed);
    if (
      detectedReadyPanel &&
      !candidates.some((c) => String(c.panel_uid).toUpperCase() === detectedReadyPanel.panel_uid) &&
      !ownedUids.has(detectedReadyPanel.panel_uid)
    ) {
      candidates.unshift({
        panel_uid: detectedReadyPanel.panel_uid,
        main_address: detectedReadyPanel.main_address || '0x01',
        online: true,
      });
    }
    if (candidates.length === 0) return null;

    return (
      <View
        style={{
          borderRadius: 18,
          backgroundColor: C.greenSoft,
          borderWidth: 1.8,
          borderColor: C.green,
          padding: 14,
          marginBottom: 14,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 8,
          }}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={{ fontSize: 13.5, fontWeight: '900', color: C.green, flex: 1, minWidth: 0 }}
          >
            🟢 Panel Detected Online
          </Text>
          <View style={{ flexShrink: 0 }}>
            <ASBadge label="Ready to Pair" tone="green" />
          </View>
        </View>
        {candidates.map((cand) => (
          <View
            key={cand.panel_uid}
            style={{
              borderRadius: 14,
              backgroundColor: C.white,
              borderWidth: 1.3,
              borderColor: C.greenBorder,
              padding: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginTop: 4,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
              <PanelHubGraphic size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '900', color: C.ink }}>
                  {cand.panel_uid}
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                  DIP Addr: {cand.main_address || '0x01'} • Signal Active
                </Text>
              </View>
            </View>
            <View style={{ flexShrink: 0 }}>
              <ASButton
                label="Pair Now"
                tone="green"
                height={38}
                fontSize={13}
                onPress={() => {
                  setManualPanelId(cand.panel_uid);
                  setPanelNameInput((prev) => prev || 'My Home');
                  setPanelStreetInput((prev) => prev || user?.street_address || '');
                  setPanelCityInput((prev) => prev || user?.city || 'Lahore');
                  setDetectedReadyPanel(null);
                  setScreenId('FD-14');
                }}
              />
            </View>
          </View>
        ))}
      </View>
    );
  };

  // Top Header for Home Screens (FD-08, FD-15, FD-16)
  const renderHomeHeader = () => (
    <View style={styles.homeHeader}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <AlertShepherdLogo size={40} />
        <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink }}>Alert Shepherd</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {/* Notifications Bell Button -> FD-32 with Live Unread Badge (UA-092 / Manual #4) */}
        <TouchableOpacity
          onPress={() => setScreenId('FD-32')}
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: C.cardAlt,
            borderWidth: 1.5,
            borderColor: unreadNotificationCount > 0 ? C.blueBorder : C.borderStrong,
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <Text style={{ fontSize: 17 }}>🔔</Text>
          {unreadNotificationCount > 0 && (
            <View
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 20,
                height: 20,
                borderRadius: 10,
                paddingHorizontal: 5,
                backgroundColor: C.red,
                borderWidth: 1.8,
                borderColor: C.white,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: '900', color: C.white }}>
                {unreadNotificationCount > 99 ? '99+' : String(unreadNotificationCount)}
              </Text>
            </View>
          )}
        </TouchableOpacity>
        {/* Blue 8-Tooth Settings Gear Button -> FD-34 */}
        <TouchableOpacity
          onPress={() => setScreenId('FD-34')}
          style={{
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: C.blueSoft,
            borderWidth: 1.8,
            borderColor: C.blueBorder,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SettingsGearIcon size={22} color={C.blue} innerBg={C.blueSoft} />
        </TouchableOpacity>
      </View>
    </View>
  );

  // Standard Screen Top Navigation Bar (registers onBack so Android hardware back button works too)
  const currentBackRef = useRef(null);
  currentBackRef.current = null;

  const renderTopBar = (title, onBack, rightContent = null, dark = false) => {
    if (typeof onBack === 'function') {
      currentBackRef.current = onBack;
    }
    return (
      <View style={styles.topBar}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
          {onBack && (
            <TouchableOpacity
              onPress={onBack}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                backgroundColor: dark ? '#1E293B' : C.cardAlt,
                borderWidth: 1.4,
                borderColor: dark ? '#334155' : C.borderStrong,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  lineHeight: 22,
                  fontWeight: '900',
                  color: dark ? C.white : C.ink,
                  includeFontPadding: false,
                  textAlign: 'center',
                  textAlignVertical: 'center',
                }}
              >
                ←
              </Text>
            </TouchableOpacity>
          )}
          <Text
            numberOfLines={1}
            style={{
              fontSize: 21,
              lineHeight: 26,
              fontWeight: '900',
              color: dark ? C.white : C.ink,
              includeFontPadding: false,
              flex: 1,
            }}
          >
            {title}
          </Text>
        </View>
        {rightContent}
      </View>
    );
  };

  // Handle Android Bottom OS Hardware Back Button + Gesture Back inside the app (never exits to Expo Go)
  useEffect(() => {
    const onHardwareBack = () => {
      if (showHelpModal) {
        setShowHelpModal(false);
        return true;
      }
      if (typeof currentBackRef.current === 'function') {
        currentBackRef.current();
        return true;
      }
      const homeScreen = panels.length > 0 ? 'FD-15' : 'FD-08';
      const fallbackMap = {
        'FD-10': () => {
          setFlashOn(false);
          setScreenId(homeScreen);
        },
        'FD-13': () => setScreenId(homeScreen),
        'FD-16': () => setScreenId('FD-15'),
        'FD-21': () => setScreenId('FD-19'),
        'FD-22': () => setScreenId('FD-23'),
        'FD-28': () => setScreenId('FD-19'),
        'FD-30': () => setScreenId(homeScreen),
      };
      if (fallbackMap[screenId]) {
        fallbackMap[screenId]();
        return true;
      }
      // On root screens (Splash, Login, Home, or active Fire Alarm FD-29), consume back press so it doesn't exit to Expo Go
      return true;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => {
      if (sub && typeof sub.remove === 'function') sub.remove();
    };
  }, [screenId, panels.length, showHelpModal]);

  // Reusable Floor-Wise Grouped Panel View for FD-19, FD-24, FD-31, FD-38
  const renderFloorWisePanelView = (opts = {}) => {
    const isGuest = opts.guest === true || currentDeviceRole === 'guest';
    const isPanelOffline = Boolean(activePanel && (activePanel.status === 'Offline' || activePanel.is_online === false));
    const hasLowBatt = opts.lowBatt === true || lowBatteryDevices.length > 0;
    const isAddedToast = opts.addedToast === true && lastAddedDevice;

    const totalDevices = sensors.length;
    const filteredGroups =
      floorFilter === 'All'
        ? floorGroups
        : floorGroups.filter((g) => g.floorName.toLowerCase() === floorFilter.toLowerCase());

    return (
      <View style={{ flex: 1, justifyContent: 'space-between' }}>
        <View>
          {renderTopBar(
            activePanel?.panel_name || 'Panel',
            () => setScreenId(opts.guest ? 'FD-37' : panels.length > 0 ? 'FD-15' : 'FD-08'),
            isGuest ? (
              <ASBadge label="Guest View" tone="amber" />
            ) : isPanelOffline ? (
              <ASBadge label="Offline (View-Only)" tone="red" />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {/* Quick Test Button -> FD-27 (Blocked when 0 paired devices exist) */}
                <TouchableOpacity
                  onPress={async () => {
                    if (sensors.length === 0) {
                      showToast('No paired sensors or call points to test. Pair a device first.', 'danger');
                      return;
                    }
                    if (!activePanel?.id) return;
                    try {
                      setSelfTestSessionIds([]);
                      setSelfTestPassedCount(0);
                      selfTestStartedAtRef.current = Date.now();
                      setScreenId('FD-27');
                      await apiRequest(`/panels/${activePanel.id}/self-test`, 'POST', {
                        userId: currentUserId,
                      });
                    } catch {
                      setScreenId('FD-19');
                    }
                  }}
                  style={{
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 12,
                    backgroundColor: C.blueSoft,
                    borderWidth: 1.4,
                    borderColor: C.blueBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: C.blue }}>Test</Text>
                </TouchableOpacity>
                {/* Blue 8-Tooth Panel Settings Gear Button -> FD-17 */}
                <TouchableOpacity
                  onPress={() => setScreenId('FD-17')}
                  style={{
                    width: 40,
                    height: 36,
                    borderRadius: 12,
                    backgroundColor: C.blueSoft,
                    borderWidth: 1.6,
                    borderColor: C.blueBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SettingsGearIcon size={20} color={C.blue} innerBg={C.blueSoft} />
                </TouchableOpacity>
              </View>
            )
          )}

          {/* Live Hardware Panel Connectivity Status Pill + Panel Details (ID, Addr, Floors & Devices — Issue #9) */}
          {activePanel && (
            <View
              style={{
                borderRadius: 12,
                backgroundColor:
                  activePanel.status === 'In Alarm'
                    ? C.redSoft
                    : activePanel.status === 'Offline'
                    ? C.redSoft
                    : C.greenSoft,
                borderWidth: 1.3,
                borderColor:
                  activePanel.status === 'In Alarm' || activePanel.status === 'Offline'
                    ? C.redBorder
                    : C.greenBorder,
                paddingVertical: 9,
                paddingHorizontal: 12,
                marginBottom: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 12.5,
                    fontWeight: '800',
                    color:
                      activePanel.status === 'In Alarm' || activePanel.status === 'Offline'
                        ? C.red
                        : C.green,
                    flex: 1,
                  }}
                >
                  {activePanel.status === 'In Alarm'
                    ? `🔥 Panel In Alarm • ${activePanel.panel_uid}`
                    : activePanel.status === 'Offline'
                    ? `🔴 Panel Offline • ${activePanel.panel_uid}`
                    : `🟢 Panel Online • ${activePanel.panel_uid}`}
                </Text>
                {activePanel.main_address ? (
                  <Text style={{ fontSize: 11, fontWeight: '700', color: C.sub, flexShrink: 0 }}>
                    Addr {activePanel.main_address}
                  </Text>
                ) : null}
              </View>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.sub, marginTop: 4 }}>
                {activePanel.city || user?.city || 'Lahore'} • {floorGroups.length}{' '}
                {floorGroups.length === 1 ? 'Floor' : 'Floors'} • {totalDevices}{' '}
                {totalDevices === 1 ? 'Device' : 'Devices'}
              </Text>
            </View>
          )}

          {/* Guest Mode Banner (FD-38) */}
          {isGuest && (
            <View
              style={{
                borderRadius: 14,
                backgroundColor: C.amberSoft,
                borderWidth: 1.4,
                borderColor: C.amberBorder,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 18 }}>🔒</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: C.amber }}>
                  Guest Mode (View-Only Access)
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                  Can view status & battery. Only Primary can add/edit.
                </Text>
              </View>
            </View>
          )}

          {/* Low Battery Warning Banner (FD-31) */}
          {hasLowBatt && lowBatteryDevices.length > 0 && (
            <View
              style={{
                borderRadius: 14,
                backgroundColor: C.amberSoft,
                borderWidth: 1.4,
                borderColor: C.amberBorder,
                paddingVertical: 11,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <Text style={{ fontSize: 16 }}>⚠️</Text>
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.amber }}>
                {lowBatteryDevices.length} Device{lowBatteryDevices.length > 1 ? 's Have' : ' Has'} Low Battery (
                {lowBatteryDevices[0]?.battery_percent ?? 15}%)
              </Text>
            </View>
          )}

          {/* Floor Filter Chips */}
          {floorGroups.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, marginBottom: 14 }}
            >
              <ASChip
                label={`All (${totalDevices})`}
                active={floorFilter === 'All'}
                onPress={() => setFloorFilter('All')}
              />
              {floorGroups.map((g) => (
                <ASChip
                  key={g.floorName}
                  label={g.floorName}
                  active={floorFilter.toLowerCase() === g.floorName.toLowerCase()}
                  onPress={() => setFloorFilter(g.floorName)}
                />
              ))}
            </ScrollView>
          )}

          {/* Loading / Empty Devices State (Strictly scoped to activePanel.id — Issue #5) */}
          {!isPanelDataReady ? (
            <View
              style={{
                borderRadius: 18,
                backgroundColor: C.softBg,
                borderWidth: 1.4,
                borderColor: C.border,
                paddingVertical: 42,
                paddingHorizontal: 20,
                alignItems: 'center',
                marginVertical: 20,
              }}
            >
              <ActivityIndicator size="large" color={C.blue} />
              <Text style={{ fontSize: 14.5, fontWeight: '800', color: C.ink, marginTop: 12 }}>
                Loading panel devices…
              </Text>
            </View>
          ) : floorGroups.length === 0 ? (
            <View
              style={{
                borderRadius: 18,
                backgroundColor: C.softBg,
                borderWidth: 1.4,
                borderStyle: 'dashed',
                borderColor: C.borderStrong,
                paddingVertical: 38,
                paddingHorizontal: 20,
                alignItems: 'center',
                marginVertical: 20,
              }}
            >
              <DeviceTypeIcon type="smoke" color={C.blue} />
              <Text style={{ fontSize: 16.5, fontWeight: '900', color: C.ink, marginTop: 12 }}>
                No Sensors or Call Points Yet
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: C.sub,
                  textAlign: 'center',
                  marginTop: 4,
                }}
              >
                Tap "+ Add Sensor / Call Point" below to pair your first device with{' '}
                {activePanel?.panel_name || 'your panel'}.
              </Text>
            </View>
          ) : (
            filteredGroups.map((fl) => (
              <View key={fl.floorName} style={{ marginBottom: 14 }}>
                <View
                  style={{
                    height: 30,
                    borderRadius: 8,
                    backgroundColor: C.cardAlt,
                    paddingHorizontal: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 13, color: C.blue }}>🏠</Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', color: C.ink }}>
                      {fl.floorName} ({fl.items.length})
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted }}>Battery</Text>
                </View>

                {fl.items.map((item) => {
                  const isCall = item.type === 'call';
                  const isGas = item.type === 'gas';
                  const iconBg = item.lowBatt
                    ? C.redSoft
                    : isCall
                    ? C.amberSoft
                    : isGas
                    ? C.purpleSoft
                    : C.blueSoft;
                  const iconFg = item.lowBatt
                    ? C.red
                    : isCall
                    ? C.amber
                    : isGas
                    ? C.purple
                    : C.blue;

                  return (
                    <TouchableOpacity
                      key={`${fl.floorName}-${item.id}`}
                      disabled={isGuest}
                      activeOpacity={0.8}
                      onPress={() => {
                        setSelectedDeviceId(item.id);
                        setEditDeviceType(item.type || 'smoke');
                        setEditDeviceName(item.name);
                        setEditFloorName(fl.floorName);
                        setNotifSensorPreview(null);
                        setSensorDetailReturnScreen('FD-19');
                        setSensorDetailReadOnly(isPanelOffline);
                        setScreenId('FD-25');
                      }}
                      style={{
                        minHeight: 68,
                        borderRadius: 16,
                        backgroundColor: item.isNew ? C.greenSoft : C.white,
                        borderWidth: item.isNew || item.lowBatt ? 1.8 : 1.3,
                        borderColor: item.isNew ? C.green : item.lowBatt ? C.redBorder : C.border,
                        paddingHorizontal: 13,
                        paddingVertical: 11,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        marginBottom: 8,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, minWidth: 0 }}>
                        <View
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 19,
                            backgroundColor: iconBg,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <DeviceTypeIcon type={item.type} color={iconFg} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            numberOfLines={2}
                            style={{ fontSize: 14.5, fontWeight: '800', color: C.ink, lineHeight: 19 }}
                          >
                            {item.name}
                          </Text>
                          <Text
                            numberOfLines={2}
                            style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginTop: 2, lineHeight: 16 }}
                          >
                            {item.typeLabel} • {item.sensorUid} • {fl.floorName}
                          </Text>
                        </View>
                      </View>

                      <View style={{ alignItems: 'flex-end', justifyContent: 'center', gap: 5, flexShrink: 0 }}>
                        <ASBattery pct={item.battery} />
                        {item.lowBatt && <ASBadge label="Low Battery" tone="red" />}
                        {item.isNew && !item.lowBatt && <ASBadge label="New" tone="green" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))
          )}
        </View>

        <View style={{ marginTop: 12 }}>
          {isAddedToast && (
            <View
              style={{
                height: 44,
                borderRadius: 14,
                backgroundColor: C.green,
                paddingHorizontal: 14,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <Text style={{ color: C.white, fontSize: 15, fontWeight: '900' }}>✓</Text>
              <Text style={{ color: C.white, fontSize: 13.5, fontWeight: '800' }}>
                {lastAddedDevice.name} added to {lastAddedDevice.floorName}
              </Text>
            </View>
          )}

          {!isGuest && !isPanelOffline && (
            <ASButton
              label="+ Add Sensor / Call Point"
              tone="blue"
              onPress={async () => {
                if (!activePanel?.id) return;
                try {
                  setPanelListening(false);
                  setDevicePairTimer(60);
                  setPairingCmdWaitSeconds(30);
                  sensorCountBeforePairRef.current = allPanelSensors.length;
                  const res = await apiRequest(`/panels/${activePanel.id}/pairing-mode`, 'POST', {});
                  // Start 60s countdown ONLY once panel actually confirms PAIRING_MODE_ACTIVE (Issue #7)
                  setPanelListening(Boolean(res?.panelListening));
                  setScreenId('FD-20');
                } catch {}
              }}
            />
          )}
        </View>
      </View>
    );
  };

  const screenBg =
    screenId === 'FD-29'
      ? C.red
      : screenId === 'FD-10'
      ? '#0B1220'
      : C.appBg;

  const isDarkScreen = ['FD-10', 'FD-29'].includes(screenId);

  // Render FD-10 (Scan QR Code) as a dedicated full-screen CameraView OUTSIDE ScrollView
  // (Prevents Android black-screen clipping when CameraView is nested in ScrollView)
  if (screenId === 'FD-10') {
    return (
      <View style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" translucent={false} />
        <LiveQrScannerScreen
          flashOn={flashOn}
          onToggleFlash={() => setFlashOn((f) => !f)}
          onBack={() => {
            setFlashOn(false);
            setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08');
          }}
          onManualEntry={() => {
            setFlashOn(false);
            setManualPanelId('');
            setScreenId('FD-11');
          }}
          onCodeScanned={async (parsedQr) => {
            setFlashOn(false);
            if (parsedQr?.kind === 'wifi_ap') {
              showToast(`Connect to "${parsedQr.ssid}" Wi-Fi, then scan Step #2 QR`);
              await openWifiSettings();
              return;
            }
            if (parsedQr?.kind === 'portal_url') {
              showToast(`Opening Alert Shepherd Panel Setup (${parsedQr.url})`);
              try {
                await Linking.openURL(parsedQr.url);
              } catch {
                showToast(`Connect to "Alert Shephard" Wi-Fi first, then open ${parsedQr.url}`, 'danger');
              }
              return;
            }
            if (parsedQr?.kind === 'panel_id' && parsedQr.panelId) {
              const cleanQrUid = String(parsedQr.panelId).trim().toUpperCase();
              if (panels.some((p) => String(p.panel_uid || '').toUpperCase() === cleanQrUid)) {
                showToast(`Panel ${cleanQrUid} is already added to your account.`, 'danger');
                setScreenId('FD-15');
                return;
              }
              setManualPanelId(cleanQrUid);
              setPanelPairTimer(59);
              showToast(`QR Scanned: ${cleanQrUid}`);
              setScreenId('FD-12');
            }
          }}
          topInset={topInset}
          bottomInset={bottomInset}
        />
        {toast && (
          <View
            pointerEvents="none"
            style={[
              styles.toastBox,
              { bottom: bottomInset + 14, backgroundColor: toast.tone === 'danger' ? C.red : C.green },
            ]}
          >
            <Text style={{ color: C.white, fontSize: 13.5, fontWeight: '800' }}>
              {toast.tone === 'danger' ? '⚠ ' : '✓ '}
              {toast.message}
            </Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <KeyboardFocusContext.Provider value={handleFieldFocus}>
    <KeyboardAvoidingView
      style={[
        styles.root,
        {
          backgroundColor: screenBg,
          paddingTop: topInset,
          paddingBottom: keyboardHeight > 0 ? 4 : bottomInset,
        },
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? topInset : 0}
    >
      <StatusBar
        barStyle={isDarkScreen ? 'light-content' : 'dark-content'}
        backgroundColor={screenBg}
        translucent={false}
      />

      {/* First-Time Animated Step-by-Step Permission Guide Banner (Camera -> Location -> Notifications) */}
      {permStepBanner && (
        <View
          style={{
            marginHorizontal: hPad,
            marginTop: 10,
            marginBottom: 4,
            borderRadius: 16,
            backgroundColor: C.blue,
            padding: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: 'rgba(255,255,255,0.2)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 22 }}>{permStepBanner.icon}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.white, fontSize: 14.5, fontWeight: '900' }}>
              {permStepBanner.title}
            </Text>
            <Text style={{ color: '#E0F2FE', fontSize: 12, fontWeight: '600', marginTop: 2 }}>
              {permStepBanner.sub}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
              {[1, 2, 3].map((stepNum) => (
                <View
                  key={stepNum}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor:
                      stepNum <= permStepBanner.step ? C.white : 'rgba(255,255,255,0.3)',
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      )}

      {/* Live Push Notification Banner (N-01..N-05 + Live Hardware Auto-Discovery) when triggered by backend events */}
      {activePushBanner && (
        <TouchableOpacity
          onPress={() => {
            const banner = activePushBanner;
            const target = banner.targetScreen || 'FD-15';
            if (banner.detectedPanelUid) {
              setManualPanelId(banner.detectedPanelUid);
              setPanelNameInput((prev) => prev || 'My Home');
              setPanelStreetInput((prev) => prev || user?.street_address || '');
              setPanelCityInput((prev) => prev || user?.city || 'Lahore');
            }
            if (banner.sensorId) {
              setNewlyPairedSensorId(banner.sensorId);
              setSetupDeviceType('smoke');
              setSetupFloorName(floors[0]?.floor_name || '1st Floor');
              setSetupDeviceName('');
            }
            setActivePushBanner(null);
            setScreenId(target);
          }}
          style={[
            styles.pushBanner,
            {
              backgroundColor:
                activePushBanner.tone === 'danger'
                  ? C.red
                  : activePushBanner.tone === 'warning'
                  ? C.amber
                  : C.green,
            },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.white, fontSize: 13, fontWeight: '900' }}>
              {activePushBanner.title}
            </Text>
            <Text style={{ color: '#F8FAFC', fontSize: 11.5, fontWeight: '600', marginTop: 2 }}>
              {activePushBanner.body}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setActivePushBanner(null)}>
            <Text style={{ color: C.white, fontSize: 14, fontWeight: '900' }}>✕</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      <ScrollView
        ref={mainScrollRef}
        style={{ flex: 1 }}
        scrollEnabled={!mapDragging}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={(e) => {
          scrollOffsetYRef.current = e?.nativeEvent?.contentOffset?.y || 0;
        }}
        scrollEventThrottle={16}
        refreshControl={
          currentUserId && !['FD-01', 'FD-10', 'FD-29'].includes(screenId) ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                try {
                  await refreshData();
                } finally {
                  setRefreshing(false);
                }
              }}
              colors={[C.blue]}
              tintColor={C.blue}
            />
          ) : undefined
        }
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: hPad,
            paddingTop: isCompact ? 12 : 18,
            paddingBottom: (isCompact ? 18 : 28) + (keyboardHeight > 0 ? keyboardHeight + 56 : 0),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.responsiveInner}>
          {/* ================================================================
              FD-01: SPLASH SCREEN (US-01 — 0 taps, auto-routes after 1.4s)
             ================================================================ */}
          {screenId === 'FD-01' && (
            <View style={[styles.centerScreenFull, { minHeight: safeMinHeight }]}>
              <View
                style={{
                  width: 132,
                  height: 132,
                  borderRadius: 66,
                  backgroundColor: C.white,
                  borderWidth: 2,
                  borderColor: C.redSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  shadowColor: '#000',
                  shadowOpacity: 0.08,
                  shadowRadius: 12,
                  elevation: 3,
                }}
              >
                <AlertShepherdLogo size={114} />
              </View>
              <Text style={{ fontSize: 28, fontWeight: '900', color: C.ink, marginTop: 20 }}>
                Alert Shepherd
              </Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: C.sub, marginTop: 4 }}>
                Smart Wireless Fire Alarm System
              </Text>
              <View style={{ marginTop: 22, alignItems: 'center' }}>
                <PanelHubGraphic size={136} />
              </View>
              <ActivityIndicator size="small" color={C.red} style={{ marginTop: 22 }} />
            </View>
          )}

          {/* ================================================================
              FD-02: NO INTERNET (US-02)
             ================================================================ */}
          {screenId === 'FD-02' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View />
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.heroOuter, { backgroundColor: C.amberSoft }]}>
                  <View style={styles.heroInner}>
                    <Text style={{ fontSize: 34 }}>📡</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 24, fontWeight: '900', color: C.ink, marginTop: 24 }}>
                  No Internet
                </Text>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: C.sub, marginTop: 8 }}>
                  Check your phone connection
                </Text>
              </View>
              <ASButton
                label={loading ? 'Retrying…' : 'Retry'}
                tone="blue"
                loading={loading}
                onPress={async () => {
                  const res = await refreshData();
                  if (!res?.ok) {
                    showToast('Still unable to reach Alert Shepherd server. Check internet.', 'danger');
                    return;
                  }
                  if (currentUserId) {
                    const livePanels = res?.mobileData?.panels || panels;
                    setScreenId(livePanels.length > 0 ? 'FD-15' : 'FD-08');
                  } else {
                    setScreenId('FD-03');
                  }
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-03: LOGIN (US-03)
             ================================================================ */}
          {screenId === 'FD-03' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                <View style={{ alignItems: 'center', marginTop: isCompact ? 10 : 22, marginBottom: 22 }}>
                  <AlertShepherdLogo size={72} />
                  <Text style={{ fontSize: 26, fontWeight: '900', color: C.ink, marginTop: 14 }}>
                    Log In
                  </Text>
                </View>

                <ASField
                  label="Email or Phone"
                  required
                  value={loginEmail}
                  onChangeText={setLoginEmail}
                  placeholder="Enter your email or +92 300 1234567"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <ASField
                  label="Password"
                  required
                  value={loginPassword}
                  onChangeText={setLoginPassword}
                  placeholder="Enter your password"
                  secureTextEntry={!showPass}
                  rightText={showPass ? 'Hide' : 'Show'}
                  onRightPress={() => setShowPass(!showPass)}
                  autoCapitalize="none"
                />

                <TouchableOpacity
                  onPress={() => {
                    setForgotEmail(loginEmail.includes('@') ? loginEmail : '');
                    setResetNewPass('');
                    setResetConfirmPass('');
                    setShowResetPass(false);
                    setShowResetConfirm(false);
                    setScreenId('FD-04');
                  }}
                  style={{ alignSelf: 'flex-end', marginBottom: 18 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '800', color: C.blue }}>
                    Forgot password?
                  </Text>
                </TouchableOpacity>

                <ASButton
                  label={loading ? 'Logging In…' : 'Log In'}
                  tone="blue"
                  loading={loading}
                  onPress={async () => {
                    if (!loginEmail.trim()) {
                      showToast('Please enter your Email or Phone', 'danger');
                      return;
                    }
                    if (!loginPassword) {
                      showToast('Please enter your Password', 'danger');
                      return;
                    }
                    if (/\s/.test(loginPassword)) {
                      showToast('Password cannot contain spaces', 'danger');
                      return;
                    }
                    try {
                      const savedSess = await loadSavedSession();
                      const devUid =
                        savedSess?.deviceUid ||
                        `Mobile-${String(Platform.OS || 'app').toUpperCase()}-${Math.random()
                          .toString(36)
                          .slice(2, 6)
                          .toUpperCase()}`;
                      const res = await apiRequest('/auth/login', 'POST', {
                        email: loginEmail.trim(),
                        password: loginPassword,
                        platform: Platform.OS,
                        deviceName: devUid,
                      });
                      if (res?.requiresOtp) {
                        // Do NOT setCurrentUserId yet! User MUST verify OTP first (Manual #10)
                        setSignupEmail(res.email || loginEmail.trim());
                        setVerifyOtpDigits(['', '', '', '', '', '']);
                        setOtpSeconds(59);
                        if (res.emailError) {
                          showToast(`OTP email issue: ${res.emailError}`, 'danger');
                        } else {
                          showToast(`Verification code sent to ${res.email || loginEmail.trim()}`);
                        }
                        setScreenId('FD-07');
                        return;
                      }
                      if (res?.user?.id) {
                        setLoginPassword('');
                        setShowPass(false);
                        try {
                          const bJson = await apiRequest(
                            `/mobile/bootstrap?userId=${res.user.id}`,
                            'GET'
                          );
                          const hasPanels = (bJson?.panels || []).length > 0;
                          const firstPid = hasPanels ? bJson.panels[0].id : null;
                          await loginSession(res.user.id, firstPid);
                          setScreenId(hasPanels ? 'FD-15' : 'FD-08');
                          return;
                        } catch {
                          await loginSession(res.user.id, null);
                        }
                      }
                      setScreenId('FD-08');
                    } catch {}
                  }}
                />
              </View>

              <View style={{ alignItems: 'center', marginTop: 28 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub, marginBottom: 10 }}>
                  Don't have an account?
                </Text>
                <ASButton
                  label="Create Account"
                  tone="outline"
                  style={{ width: '100%' }}
                  onPress={() => {
                    resetSignupForm();
                    setScreenId('FD-06');
                  }}
                />
              </View>
            </View>
          )}

          {/* ================================================================
              FD-04: FORGOT PASSWORD (US-04)
             ================================================================ */}
          {screenId === 'FD-04' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Forgot Password', () => setScreenId('FD-03'))}
                <View style={{ alignItems: 'center', marginVertical: 18 }}>
                  <View style={[styles.heroOuter, { backgroundColor: C.blueSoft }]}>
                    <View style={styles.heroInner}>
                      <Text style={{ fontSize: 32 }}>🔒</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: C.ink, marginTop: 18 }}>
                    Reset your password
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub, marginTop: 6 }}>
                    We will send a 6-digit reset code
                  </Text>
                </View>

                <ASField
                  label="Email"
                  required
                  value={forgotEmail}
                  onChangeText={setForgotEmail}
                  placeholder="Enter your registered Gmail"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={Boolean(forgotEmail.trim() && validateEmailClient(forgotEmail))}
                  focus
                />
              </View>

              <ASButton
                label={loading ? 'Sending Code…' : 'Send Code'}
                tone="blue"
                loading={loading}
                disabled={Boolean(validateEmailClient(forgotEmail))}
                onPress={async () => {
                  const err = validateEmailClient(forgotEmail);
                  if (err) {
                    showToast(err, 'danger');
                    return;
                  }
                  try {
                    const res = await apiRequest('/auth/forgot-password', 'POST', { email: forgotEmail.trim() });
                    setResetOtpDigits(['', '', '', '', '', '']);
                    setResetNewPass('');
                    setResetConfirmPass('');
                    setShowResetPass(false);
                    setShowResetConfirm(false);
                    setOtpSeconds(59);
                    if (res?.emailError) {
                      showToast(`Reset code email issue: ${res.emailError}`, 'danger');
                    } else {
                      showToast(`6-digit reset code sent to ${forgotEmail.trim()}`);
                    }
                    setScreenId('FD-05');
                  } catch {}
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-05: RESET PASSWORD (US-05)
             ================================================================ */}
          {screenId === 'FD-05' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Reset Password', () => {
                  setResetNewPass('');
                  setResetConfirmPass('');
                  setScreenId('FD-04');
                })}
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.sub, marginBottom: 8 }}>
                  6-Digit Reset Code <Text style={{ color: C.red, fontWeight: '900' }}>*</Text>
                </Text>
                <View style={styles.otpRow}>
                  {resetOtpDigits.map((digit, i) => (
                    <TextInput
                      key={i}
                      ref={(el) => (resetOtpRefs.current[i] = el)}
                      value={digit}
                      maxLength={i === 0 ? 6 : 2}
                      keyboardType="number-pad"
                      onKeyPress={({ nativeEvent }) => {
                        if (nativeEvent.key === 'Backspace' && !resetOtpDigits[i] && i > 0) {
                          const next = [...resetOtpDigits];
                          next[i - 1] = '';
                          setResetOtpDigits(next);
                          if (resetOtpRefs.current[i - 1]) resetOtpRefs.current[i - 1].focus();
                        }
                      }}
                      onChangeText={(val) => {
                        const clean = val.replace(/[^0-9]/g, '');
                        if (clean.length > 1) {
                          const next = [...resetOtpDigits];
                          for (let k = 0; k < clean.length && i + k < 6; k++) {
                            next[i + k] = clean[k];
                          }
                          setResetOtpDigits(next);
                          const focusIdx = Math.min(5, i + clean.length);
                          if (resetOtpRefs.current[focusIdx]) resetOtpRefs.current[focusIdx].focus();
                          return;
                        }
                        const next = [...resetOtpDigits];
                        next[i] = clean;
                        setResetOtpDigits(next);
                        if (clean && i < 5 && resetOtpRefs.current[i + 1]) {
                          resetOtpRefs.current[i + 1].focus();
                        }
                      }}
                      style={[
                        styles.otpBox,
                        digit !== '' && { borderColor: C.blue, borderWidth: 2 },
                      ]}
                    />
                  ))}
                </View>

                <TouchableOpacity
                  disabled={otpSeconds > 0}
                  onPress={async () => {
                    try {
                      const res = await apiRequest('/auth/resend-otp', 'POST', {
                        email: forgotEmail.trim(),
                        purpose: 'reset',
                      });
                      setResetOtpDigits(['', '', '', '', '', '']);
                      setOtpSeconds(59);
                      if (res?.emailError) {
                        showToast(`Resend issue: ${res.emailError}`, 'danger');
                      } else {
                        showToast(`New 6-digit reset code sent to ${forgotEmail.trim()}`);
                      }
                    } catch {}
                  }}
                  style={{ alignItems: 'center', marginBottom: 12 }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: otpSeconds > 0 ? C.muted : C.blue }}>
                    {otpSeconds > 0 ? `Resend code in 0:${String(otpSeconds).padStart(2, '0')}` : 'Resend Reset Code'}
                  </Text>
                </TouchableOpacity>

                <ASField
                  label="New Password"
                  required
                  value={resetNewPass}
                  onChangeText={setResetNewPass}
                  placeholder="Minimum 8 characters (no spaces)"
                  secureTextEntry={!showResetPass}
                  rightText={showResetPass ? 'Hide' : 'Show'}
                  onRightPress={() => setShowResetPass((v) => !v)}
                  autoCapitalize="none"
                  error={Boolean(resetNewPass && validatePasswordClient(resetNewPass))}
                  focus
                />
                {Boolean(resetNewPass && validatePasswordClient(resetNewPass)) && (
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                    {validatePasswordClient(resetNewPass)}
                  </Text>
                )}
                <ASField
                  label="Confirm Password"
                  required
                  value={resetConfirmPass}
                  onChangeText={setResetConfirmPass}
                  placeholder="Re-enter new password"
                  secureTextEntry={!showResetConfirm}
                  rightText={showResetConfirm ? 'Hide' : 'Show'}
                  onRightPress={() => setShowResetConfirm((v) => !v)}
                  autoCapitalize="none"
                  error={Boolean(resetConfirmPass && resetNewPass !== resetConfirmPass)}
                />
                {Boolean(resetConfirmPass && resetNewPass !== resetConfirmPass) && (
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                    Passwords do not match
                  </Text>
                )}
              </View>

              <ASButton
                label={loading ? 'Saving Password…' : 'Save New Password'}
                tone="blue"
                loading={loading}
                disabled={
                  resetOtpDigits.join('').length !== 6 ||
                  Boolean(validatePasswordClient(resetNewPass)) ||
                  resetNewPass !== resetConfirmPass
                }
                onPress={async () => {
                  const pErr = validatePasswordClient(resetNewPass);
                  if (pErr) {
                    showToast(pErr, 'danger');
                    return;
                  }
                  try {
                    await apiRequest('/auth/reset-password', 'POST', {
                      email: forgotEmail.trim(),
                      code: resetOtpDigits.join(''),
                      newPassword: resetNewPass,
                    });
                    setResetNewPass('');
                    setResetConfirmPass('');
                    setResetOtpDigits(['', '', '', '', '', '']);
                    setLoginPassword('');
                    setShowPass(false);
                    setShowResetPass(false);
                    setShowResetConfirm(false);
                    showToast('Password updated! Please log in with your new password.');
                    setScreenId('FD-03');
                  } catch {}
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-06: CREATE ACCOUNT (US-06)
             ================================================================ */}
          {screenId === 'FD-06' && (
            <View>
              {renderTopBar('Create Account', () => {
                resetSignupForm();
                setScreenId('FD-03');
              })}

              <ASField
                label="Full Name"
                required
                maxLength={20}
                value={signupName}
                onChangeText={setSignupName}
                placeholder="Enter your full name (2–20 chars)"
                error={Boolean(signupName.trim() && validateFullNameClient(signupName))}
                height={isCompact ? 42 : 46}
              />
              {Boolean(signupName.trim() && validateFullNameClient(signupName)) && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                  {validateFullNameClient(signupName)}
                </Text>
              )}
              <ASField
                label="Email"
                required
                value={signupEmail}
                onChangeText={setSignupEmail}
                placeholder="yourname@gmail.com"
                keyboardType="email-address"
                autoCapitalize="none"
                error={Boolean(signupEmail.trim() && validateEmailClient(signupEmail))}
                height={isCompact ? 42 : 46}
              />
              {Boolean(signupEmail.trim() && validateEmailClient(signupEmail)) && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                  {validateEmailClient(signupEmail)}
                </Text>
              )}
              <ASField
                label="Password"
                required
                value={signupPass}
                onChangeText={setSignupPass}
                placeholder="Minimum 8 characters (no spaces)"
                secureTextEntry={!showSignupPass}
                rightText={showSignupPass ? 'Hide' : 'Show'}
                onRightPress={() => setShowSignupPass((v) => !v)}
                autoCapitalize="none"
                error={Boolean(signupPass.length > 0 && validatePasswordClient(signupPass))}
                height={isCompact ? 42 : 46}
              />
              {Boolean(signupPass.length > 0 && validatePasswordClient(signupPass)) && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                  {validatePasswordClient(signupPass)}
                </Text>
              )}
              <ASField
                label="Confirm Password"
                required
                value={signupConfirm}
                onChangeText={setSignupConfirm}
                placeholder="Re-enter your password"
                secureTextEntry={!showSignupConfirm}
                rightText={showSignupConfirm ? 'Hide' : 'Show'}
                onRightPress={() => setShowSignupConfirm((v) => !v)}
                autoCapitalize="none"
                focus
                error={Boolean(signupConfirm && signupPass !== signupConfirm)}
                height={isCompact ? 42 : 46}
              />
              {Boolean(signupConfirm && signupPass !== signupConfirm) && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                  Passwords do not match
                </Text>
              )}
              <ASField
                label="Primary Phone Number"
                required
                value={signupPhone1}
                onChangeText={setSignupPhone1}
                placeholder="+92 300 1234567"
                keyboardType="phone-pad"
                error={Boolean(signupPhone1.trim() && validatePkPhoneClient(signupPhone1, true))}
                height={isCompact ? 42 : 46}
              />
              {Boolean(signupPhone1.trim() && validatePkPhoneClient(signupPhone1, true)) && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                  {validatePkPhoneClient(signupPhone1, true)}
                </Text>
              )}
              <ASField
                label="Secondary Phone Number"
                optional
                value={signupPhone2}
                onChangeText={setSignupPhone2}
                placeholder="+92 321 7654321"
                keyboardType="phone-pad"
                error={Boolean(signupPhone2.trim() && validatePkPhoneClient(signupPhone2, false))}
                height={isCompact ? 42 : 46}
              />
              {Boolean(signupPhone2.trim() && validatePkPhoneClient(signupPhone2, false)) && (
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.red, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                  {validatePkPhoneClient(signupPhone2, false)}
                </Text>
              )}

              <ASButton
                label={loading ? 'Creating Account…' : 'Create Account'}
                tone="blue"
                loading={loading}
                style={{ marginTop: 6 }}
                onPress={async () => {
                  const nameErr = validateFullNameClient(signupName);
                  if (nameErr) { showToast(nameErr, 'danger'); return; }
                  const emailErr = validateEmailClient(signupEmail);
                  if (emailErr) { showToast(emailErr, 'danger'); return; }
                  const passErr = validatePasswordClient(signupPass);
                  if (passErr) { showToast(passErr, 'danger'); return; }
                  if (signupPass !== signupConfirm) {
                    showToast('Passwords do not match', 'danger');
                    return;
                  }
                  const p1Err = validatePkPhoneClient(signupPhone1, true);
                  if (p1Err) { showToast(p1Err, 'danger'); return; }
                  const p2Err = validatePkPhoneClient(signupPhone2, false);
                  if (p2Err) { showToast(p2Err, 'danger'); return; }
                  if (
                    signupPhone2.trim() &&
                    normalizePkPhoneClient(signupPhone1) === normalizePkPhoneClient(signupPhone2)
                  ) {
                    showToast('Secondary phone number cannot be the same as Primary phone number', 'danger');
                    return;
                  }
                  try {
                    const res = await apiRequest('/auth/signup', 'POST', {
                      fullName: signupName.trim(),
                      email: signupEmail.trim(),
                      mobileNumber: signupPhone1.trim(),
                      secondaryPhone: signupPhone2.trim(),
                      password: signupPass,
                    });
                    // STRICT SECURITY FIX (Manual #10): NEVER log user in before OTP is verified!
                    setVerifyOtpDigits(['', '', '', '', '', '']);
                    setOtpSeconds(59);
                    if (res?.emailError) {
                      showToast(`OTP email could not be sent: ${res.emailError}. Tap Resend.`, 'danger');
                    } else {
                      showToast(`6-digit verification code sent to ${signupEmail.trim()}`);
                    }
                    setScreenId('FD-07');
                  } catch {}
                }}
              />

              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub }}>
                  Already have an account?
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    resetSignupForm();
                    setScreenId('FD-03');
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '900', color: C.blue }}>Log In</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ================================================================
              FD-07: VERIFY OTP (60s Timer — Sent to Gmail) (US-07)
             ================================================================ */}
          {screenId === 'FD-07' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Verify Account', () => setScreenId('FD-06'))}
                <View style={{ alignItems: 'center', marginVertical: 16 }}>
                  <View style={[styles.heroOuter, { backgroundColor: C.blueSoft }]}>
                    <View style={styles.heroInner}>
                      <Text style={{ fontSize: 32 }}>✉️</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: C.ink, marginTop: 18 }}>
                    Enter 6-digit code
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub, marginTop: 6 }}>
                    Sent to {signupEmail || loginEmail || 'your Gmail'}
                  </Text>
                </View>

                <View style={styles.otpRow}>
                  {verifyOtpDigits.map((digit, i) => (
                    <TextInput
                      key={i}
                      ref={(el) => (verifyOtpRefs.current[i] = el)}
                      value={digit}
                      maxLength={i === 0 ? 6 : 2}
                      keyboardType="number-pad"
                      onKeyPress={({ nativeEvent }) => {
                        if (nativeEvent.key === 'Backspace' && !verifyOtpDigits[i] && i > 0) {
                          const next = [...verifyOtpDigits];
                          next[i - 1] = '';
                          setVerifyOtpDigits(next);
                          if (verifyOtpRefs.current[i - 1]) verifyOtpRefs.current[i - 1].focus();
                        }
                      }}
                      onChangeText={(val) => {
                        const clean = val.replace(/[^0-9]/g, '');
                        if (clean.length > 1) {
                          const next = [...verifyOtpDigits];
                          for (let k = 0; k < clean.length && i + k < 6; k++) {
                            next[i + k] = clean[k];
                          }
                          setVerifyOtpDigits(next);
                          const focusIdx = Math.min(5, i + clean.length);
                          if (verifyOtpRefs.current[focusIdx]) verifyOtpRefs.current[focusIdx].focus();
                          return;
                        }
                        const next = [...verifyOtpDigits];
                        next[i] = clean;
                        setVerifyOtpDigits(next);
                        if (clean && i < 5 && verifyOtpRefs.current[i + 1]) {
                          verifyOtpRefs.current[i + 1].focus();
                        }
                      }}
                      style={[
                        styles.otpBox,
                        digit !== '' && { borderColor: C.blue, borderWidth: 2 },
                      ]}
                    />
                  ))}
                </View>

                <TouchableOpacity
                  disabled={otpSeconds > 0}
                  onPress={async () => {
                    try {
                      const res = await apiRequest('/auth/resend-otp', 'POST', {
                        email: (signupEmail || loginEmail).trim(),
                        purpose: 'signup',
                      });
                      setVerifyOtpDigits(['', '', '', '', '', '']);
                      setOtpSeconds(59);
                      if (res?.emailError) {
                        showToast(`Resend failed: ${res.emailError}`, 'danger');
                      } else {
                        showToast(`New 6-digit code sent to ${signupEmail || loginEmail}`);
                      }
                    } catch {}
                  }}
                  style={{ alignItems: 'center', marginTop: 10 }}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '700',
                      color: otpSeconds > 0 ? C.muted : C.blue,
                    }}
                  >
                    {otpSeconds > 0
                      ? `Resend code in 0:${String(otpSeconds).padStart(2, '0')} (60s timer)`
                      : 'Resend Code'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ASButton
                label={loading ? 'Verifying…' : 'Verify'}
                tone="blue"
                loading={loading}
                disabled={verifyOtpDigits.join('').length !== 6}
                onPress={async () => {
                  try {
                    const res = await apiRequest('/auth/verify-otp', 'POST', {
                      email: (signupEmail || loginEmail).trim(),
                      code: verifyOtpDigits.join(''),
                    });
                    if (res?.user?.id) {
                      await loginSession(res.user.id, null);
                    }
                    resetSignupForm();
                    showToast('Account verified!');
                    setScreenId('FD-08');
                  } catch {}
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-08: HOME — NO PANEL (EMPTY STATE) (US-08)
             ================================================================ */}
          {screenId === 'FD-08' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderHomeHeader()}
                {renderAutoDetectedPanelsCard(false)}
              </View>

              <View style={{ alignItems: 'center', marginVertical: 24 }}>
                <View
                  style={{
                    width: 184,
                    height: 184,
                    borderRadius: 92,
                    backgroundColor: C.cardAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 146,
                      height: 146,
                      borderRadius: 73,
                      backgroundColor: C.white,
                      borderWidth: 2,
                      borderStyle: 'dashed',
                      borderColor: C.borderStrong,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <PanelHubGraphic size={118} />
                  </View>
                </View>
                <Text style={{ fontSize: 21, fontWeight: '900', color: C.ink, marginTop: 26 }}>
                  No Alert Shepherd yet
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub, marginTop: 6 }}>
                  Add your panel to get started
                </Text>
              </View>

              <ASButton
                label="+ Add Alert Shepherd"
                tone="blue"
                height={58}
                fontSize={17}
                onPress={handleOpenAddPanelScanner}
              />
            </View>
          )}

          {/* ================================================================
              FD-09: PERMISSIONS (BEFORE SCANNER OPENS) (US-09)
             ================================================================ */}
          {screenId === 'FD-09' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Permissions', () =>
                  setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08')
                )}
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: C.sub, marginBottom: 14 }}>
                  Allow permissions to scan & receive alerts
                </Text>

                {[
                  {
                    key: 'camera',
                    icon: '📷',
                    title: 'Camera',
                    sub: 'To scan the QR code on your panel',
                    bg: C.blueSoft,
                  },
                  {
                    key: 'location',
                    icon: '📍',
                    title: 'Location',
                    sub: 'To pin your panel address on the map',
                    bg: C.greenSoft,
                  },
                  {
                    key: 'notifications',
                    icon: '🔔',
                    title: 'Notifications & Fire Alerts',
                    sub: 'Push alerts, siren on Silent/DND & 24/7 alerts',
                    bg: C.redSoft,
                  },
                ].map((p) => {
                  const isOn = Boolean(perms[p.key]);
                  const handleToggle = async () => {
                    await setPermissionToggle(p.key, !isOn);
                  };

                  return (
                    <TouchableOpacity
                      key={p.key}
                      activeOpacity={0.85}
                      onPress={handleToggle}
                      style={{
                        borderRadius: 18,
                        backgroundColor: isOn ? C.greenSoft : C.white,
                        borderWidth: 1.5,
                        borderColor: isOn ? C.greenBorder : C.border,
                        padding: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 10,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 }}>
                        <View
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: 21,
                            backgroundColor: p.bg,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 19 }}>{p.icon}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 15, fontWeight: '900', color: C.ink }}>{p.title}</Text>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                            {p.sub}
                          </Text>
                        </View>
                      </View>
                      <View style={{ alignItems: 'center' }}>
                        <Switch
                          value={isOn}
                          onValueChange={handleToggle}
                          trackColor={{ false: C.borderStrong, true: C.green }}
                          thumbColor={C.white}
                        />
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            color: isOn ? C.green : C.muted,
                            marginTop: 2,
                          }}
                        >
                          {isOn ? 'Allowed' : 'Off'}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <ASButton
                label="Allow & Open Scanner"
                tone="blue"
                style={{ marginTop: 16 }}
                onPress={async () => {
                  if (permBusyRef.current) return;
                  permBusyRef.current = true;
                  let camRes = { granted: false, blocked: false };
                  try {
                    const saved = (await loadSavedSession()) || {};
                    const ov = { ...(saved.permsOverride || {}) };
                    camRes = await requestRealOsPermissionDetailed('camera');
                    const locRes = await requestRealOsPermissionDetailed('location');
                    const notifRes = await requestRealOsPermissionDetailed('notifications');
                    ov.camera = camRes.granted;
                    ov.location = locRes.granted;
                    ov.notifications = notifRes.granted;
                    ov.dnd = notifRes.granted;
                    ov.battery = notifRes.granted;
                    await saveSessionToDisk(currentUserId, activePanel?.id || null, {
                      permissionsDone: true,
                      permsOverride: ov,
                    });
                    setPerms({
                      camera: camRes.granted,
                      location: locRes.granted,
                      notifications: notifRes.granted,
                      dnd: ov.dnd !== false,
                      battery: ov.battery !== false,
                    });
                  } finally {
                    permBusyRef.current = false;
                  }
                  if (!camRes.granted) {
                    showToast(
                      camRes.blocked
                        ? 'Camera was blocked earlier ("Don\'t ask again"). Use "Enter Panel ID manually".'
                        : 'Camera permission is required to open the QR scanner',
                      'danger'
                    );
                    return;
                  }
                  setScreenId('FD-10');
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-11: ENTER PANEL ID MANUALLY (US-11)
             ================================================================ */}
          {screenId === 'FD-11' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Enter Panel ID', () => setScreenId('FD-10'))}
                <View
                  style={{
                    borderRadius: 18,
                    backgroundColor: C.softBg,
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: C.borderStrong,
                    padding: 18,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 16,
                    marginVertical: 14,
                  }}
                >
                  <PanelHubGraphic size={72} />
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C.sub, marginBottom: 4 }}>
                      Panel ID
                    </Text>
                    <View
                      style={{
                        borderRadius: 8,
                        backgroundColor: C.amberSoft,
                        borderWidth: 1.2,
                        borderColor: C.amberBorder,
                        paddingHorizontal: 14,
                        paddingVertical: 6,
                      }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '900', color: C.amber }}>
                        ASPNL000000
                      </Text>
                    </View>
                  </View>
                </View>

                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    color: C.sub,
                    textAlign: 'center',
                    marginBottom: 14,
                  }}
                >
                  Type the Panel ID printed on your panel (e.g. ASPNL000000)
                </Text>

                <ASField
                  label="Panel ID"
                  required
                  value={manualPanelId}
                  onChangeText={setManualPanelId}
                  placeholder="e.g. ASPNL000001"
                  autoCapitalize="characters"
                  focus
                />

                {renderAutoDetectedPanelsCard(true)}
              </View>

              <ASButton
                label="Continue"
                tone="blue"
                disabled={!manualPanelId.trim()}
                onPress={() => {
                  const cleanId = manualPanelId.trim().toUpperCase();
                  if (panels.some((p) => String(p.panel_uid || '').toUpperCase() === cleanId)) {
                    showToast(`Panel ${cleanId} is already added to your account.`, 'danger');
                    return;
                  }
                  setManualPanelId(cleanId);
                  setPanelPairTimer(59);
                  setScreenId('FD-12');
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-12: PANEL PAIRING (60s TIMER — Real Backend Handshake) (US-12)
             ================================================================ */}
          {screenId === 'FD-12' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              {renderTopBar('Pair Panel', () => setScreenId('FD-10'))}

              <View style={{ alignItems: 'center' }}>
                <View style={{ marginBottom: 10 }}>
                  <PanelHubGraphic size={92} />
                </View>
                <ASBadge
                  label={`Connecting to Panel ${(manualPanelId || 'ASPNL000000').toUpperCase()}`}
                  tone="blue"
                />

                <View style={styles.timerCircleOuter}>
                  <View style={styles.timerCircleRing}>
                    <Text style={{ fontSize: 36, fontWeight: '900', color: C.blue }}>
                      00:{String(panelPairTimer).padStart(2, '0')}
                    </Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: C.sub, marginTop: 2 }}>
                      60s Timer
                    </Text>
                  </View>
                </View>

                <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink, marginTop: 18 }}>
                  Pairing Alert Shepherd Panel…
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    color: C.sub,
                    marginTop: 6,
                    marginBottom: 12,
                    textAlign: 'center',
                  }}
                >
                  Keep panel powered on and connected to Wi-Fi
                </Text>
                <ASBadge label="Linking panel…" tone="amber" />
              </View>

              <ASButton
                label="Cancel"
                tone="outline"
                onPress={() => setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08')}
              />
            </View>
          )}

          {/* ================================================================
              FD-13: PANEL OFFLINE (RED LED 10s BLINK WARNING) (US-13)
             ================================================================ */}
          {screenId === 'FD-13' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View />
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.heroOuter, { backgroundColor: C.redSoft }]}>
                  <View style={styles.heroInner}>
                    <Text style={{ fontSize: 34 }}>📡</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 24, fontWeight: '900', color: C.ink, marginTop: 20 }}>
                  Panel is Offline
                </Text>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: C.sub, marginTop: 6 }}>
                  Check panel power and home Wi-Fi
                </Text>

                {/* Exact Pink Warning Card from Final Design 5 */}
                <View
                  style={{
                    width: '100%',
                    borderRadius: 16,
                    backgroundColor: C.redSoft,
                    borderWidth: 1.5,
                    borderColor: C.redBorder,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    alignItems: 'center',
                    marginTop: 22,
                  }}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.red }}>
                    Panel red LED blinks every 10 seconds
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.sub, marginTop: 4 }}>
                    when disconnected from Wi-Fi
                  </Text>
                </View>
              </View>

              <View style={{ width: '100%', gap: 10 }}>
                <ASButton
                  label="Retry Connection"
                  tone="blue"
                  onPress={() => {
                    setPanelPairTimer(59);
                    setScreenId('FD-12');
                  }}
                />
                <ASButton
                  label={sensorDetailReturnScreen === 'FD-32' ? 'Back to Notifications' : 'Back to Home'}
                  tone="outline"
                  height={50}
                  onPress={() => {
                    if (sensorDetailReturnScreen === 'FD-32') {
                      setSensorDetailReturnScreen('FD-19');
                      setScreenId('FD-32');
                    } else {
                      setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08');
                    }
                  }}
                />
              </View>
            </View>
          )}

          {/* ================================================================
              FD-14: PANEL DETAILS (+ ADDRESS, CITY & MAP LOCATION) (US-14)
             ================================================================ */}
          {screenId === 'FD-14' && (
            <View>
              {renderTopBar('Panel Details', () => setScreenId('FD-10'))}
              <View
                style={{
                  borderRadius: 14,
                  backgroundColor: C.greenSoft,
                  borderWidth: 1.4,
                  borderColor: C.greenBorder,
                  padding: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <Text style={{ fontSize: 18, color: C.green, fontWeight: '900' }}>✓</Text>
                <View>
                  <Text style={{ fontSize: 14.5, fontWeight: '900', color: C.green }}>
                    Panel Paired!
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub }}>
                    ID: {(manualPanelId || 'AS-48210').toUpperCase()}
                  </Text>
                </View>
              </View>

              <ASField
                label="Panel Name"
                required
                maxLength={50}
                value={panelNameInput}
                onChangeText={setPanelNameInput}
                placeholder="e.g. My Home"
                error={Boolean(panelNameInput.trim() && hasEmojiClient(panelNameInput))}
                height={44}
              />
              <ASField
                label="Manual Address / House / Landmark"
                optional
                maxLength={120}
                value={panelManualAddrInput}
                onChangeText={setPanelManualAddrInput}
                placeholder="e.g. House 12-B, Near Park (kept when map pin moves)"
                error={Boolean(panelManualAddrInput.trim() && hasEmojiClient(panelManualAddrInput))}
                height={44}
              />
              <ASField
                label="Street Address (Map Pin)"
                required
                maxLength={120}
                value={panelStreetInput}
                onChangeText={setPanelStreetInput}
                placeholder="e.g. Street 5, DHA Phase 6"
                error={Boolean(panelStreetInput.trim() && hasEmojiClient(panelStreetInput))}
                height={44}
              />
              <ASField
                label="City"
                required
                maxLength={40}
                value={panelCityInput}
                onChangeText={setPanelCityInput}
                placeholder="e.g. Lahore"
                error={Boolean(panelCityInput.trim() && hasEmojiClient(panelCityInput))}
                focus
                height={44}
              />

              {/* Quick City Chips */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                {['Lahore', 'Islamabad', 'Karachi', 'Rawalpindi'].map((ct) => (
                  <ASChip
                    key={ct}
                    label={ct}
                    active={panelCityInput.toLowerCase() === ct.toLowerCase()}
                    onPress={() => setPanelCityInput(ct)}
                  />
                ))}
              </View>

              <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.sub, marginBottom: 6 }}>
                Location Pin on Map (Drag or tap map to set Street Address)
              </Text>
              <InteractiveMapPicker
                latitude={panelLat}
                longitude={panelLng}
                loadingLocation={loadingLocation}
                onMapTouchChange={setMapDragging}
                onLocationPicked={handleMapPinMoved}
                onUseCurrentLocation={handleUseCurrentLocation}
              />

              <ASButton
                label="Save Panel"
                tone="blue"
                disabled={!panelNameInput.trim() || !panelStreetInput.trim() || !panelCityInput.trim()}
                onPress={async () => {
                  const nErr = validateCleanLabelClient(panelNameInput, 'Panel Name', 60);
                  if (nErr) { showToast(nErr, 'danger'); return; }
                  const sErr = validateCleanLabelClient(panelStreetInput, 'Street Address', 120);
                  if (sErr) { showToast(sErr, 'danger'); return; }
                  const cErr = validateCleanLabelClient(panelCityInput, 'City', 40);
                  if (cErr) { showToast(cErr, 'danger'); return; }
                  if (panelManualAddrInput.trim() && hasEmojiClient(panelManualAddrInput)) {
                    showToast('Manual Address cannot contain emojis', 'danger');
                    return;
                  }
                  try {
                    const res = await apiRequest('/panels/link', 'POST', {
                      userId: currentUserId || 2,
                      panelUid: (manualPanelId || 'AS-48210').trim().toUpperCase(),
                      panelName: panelNameInput.trim(),
                      manualAddress: panelManualAddrInput.trim(),
                      streetAddress: panelStreetInput.trim(),
                      city: panelCityInput.trim(),
                      latitude: panelLat,
                      longitude: panelLng,
                    });
                    if (res?.panel?.id) setSelectedPanelId(res.panel.id);
                    showToast(`${panelNameInput.trim()} saved and connected to live monitoring!`);
                    setScreenId('FD-15');
                  } catch {}
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-15: HOME — PAIRED PANELS (1 Tap = Sensors | Hold = FD-16)
             ================================================================ */}
          {screenId === 'FD-15' && (
            <View>
              {renderHomeHeader()}
              {renderAutoDetectedPanelsCard()}
              <Text style={{ fontSize: 18, fontWeight: '900', color: C.ink, marginBottom: 12 }}>
                My Panels
              </Text>

              {panels.length === 0 ? (
                <View
                  style={{
                    borderRadius: 18,
                    backgroundColor: C.softBg,
                    borderWidth: 1.4,
                    borderColor: C.border,
                    padding: 24,
                    alignItems: 'center',
                    marginBottom: 14,
                  }}
                >
                  <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>
                    No Alert Shepherd panel paired yet
                  </Text>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: C.sub, marginTop: 4 }}>
                    Tap below to pair your first panel
                  </Text>
                </View>
              ) : (
                panels.map((p, i) => {
                  const isSelected = activePanel ? activePanel.id === p.id : i === 0;
                  const pCity = p.city || user?.city || 'Lahore';
                  const fCnt = p.floor_count ?? 0;
                  const sCnt = p.sensor_count ?? 0;
                  const isOffline = p.status === 'Offline' || p.is_online === false;
                  const isAlarm = p.status === 'In Alarm';
                  const statusLabel = isAlarm ? '🔥 In Alarm' : isOffline ? '● Offline' : '● Online';
                  const statusTone = isAlarm || isOffline ? 'red' : 'green';
                  const pRole = p.my_role === 'primary' ? 'primary' : 'guest';
                  const roleLabel = pRole === 'primary' ? 'Primary' : 'Guest';
                  const roleTone = pRole === 'primary' ? 'blue' : 'amber';

                  return (
                    <TouchableOpacity
                      key={p.id}
                      activeOpacity={0.85}
                      delayLongPress={350}
                      onPress={() => {
                        setSelectedPanelId(p.id);
                        setFloorFilter('All');
                        setLastAddedDevice(null);
                        setNewlyPairedSensorId(null);
                        refreshData(currentUserId, p.id, true);
                        if (isOffline) {
                          setScreenId('FD-13');
                        } else if (pRole === 'guest') {
                          setScreenId('FD-38');
                        } else {
                          setScreenId('FD-19');
                        }
                      }}
                      onLongPress={() => {
                        if (pRole === 'guest') {
                          showToast('Guest users have view-only access on this panel', 'danger');
                          return;
                        }
                        setSelectedPanelId(p.id);
                        setHeldPanel(p);
                        setPanelNameInput(p.panel_name);
                        setPanelStreetInput(p.street_address || user?.street_address || '');
                        setPanelCityInput(pCity);
                        setScreenId('FD-16');
                      }}
                      style={{
                        borderRadius: 18,
                        backgroundColor: isOffline ? '#FFF5F5' : C.white,
                        borderWidth: isSelected || isOffline || isAlarm ? 2 : 1.4,
                        borderColor: isAlarm || isOffline ? C.red : isSelected ? C.blue : C.border,
                        padding: 15,
                        marginBottom: 14,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                        <View
                          style={{
                            width: 50,
                            height: 50,
                            borderRadius: 25,
                            backgroundColor: isOffline || isAlarm ? C.redSoft : C.softBg,
                            borderWidth: 1.5,
                            borderColor: isOffline || isAlarm ? C.redBorder : C.greenBorder,
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <PanelHubGraphic size={42} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text numberOfLines={1} style={{ fontSize: 16.5, fontWeight: '900', color: C.ink }}>
                              {p.panel_name}
                            </Text>
                            <ASBadge label={statusLabel} tone={statusTone} />
                            <ASBadge label={roleLabel} tone={roleTone} />
                          </View>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: isOffline ? C.red : C.sub,
                              marginTop: 6,
                            }}
                          >
                            {isOffline
                              ? 'Panel Powered Off / No Wi-Fi • Hold for Settings'
                              : pRole === 'primary'
                              ? `${pCity} • Tap to open panel • Hold for settings`
                              : `${pCity} • Primary Owner: ${p.primary_owner_name || p.primary_owner_email || 'Owner'}`}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={{
                          fontSize: 24,
                          fontWeight: '700',
                          color: isOffline ? C.red : isSelected ? C.blue : C.muted,
                          marginLeft: 6,
                          flexShrink: 0,
                        }}
                      >
                        ›
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}

              {currentDeviceRole !== 'guest' && (
                <ASButton
                  label="+ Add Alert Shepherd"
                  tone="softBlue"
                  style={{ marginTop: 6 }}
                  onPress={handleOpenAddPanelScanner}
                />
              )}
            </View>
          )}

          {/* ================================================================
              FD-16: PRESS & HOLD PANEL (QUICK OPTIONS MENU IN ROW 2) (US-16)
             ================================================================ */}
          {screenId === 'FD-16' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderHomeHeader()}
                <Text style={{ fontSize: 18, fontWeight: '900', color: C.ink, marginBottom: 12 }}>
                  My Panels
                </Text>

                <View
                  style={{
                    borderRadius: 18,
                    backgroundColor: C.white,
                    borderWidth: 3,
                    borderColor: C.blue,
                    padding: 16,
                    marginBottom: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View
                      style={{
                        width: 50,
                        height: 50,
                        borderRadius: 25,
                        backgroundColor: C.softBg,
                        borderWidth: 1.5,
                        borderColor: C.blueBorder,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <PanelHubGraphic size={42} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 17.5, fontWeight: '900', color: C.ink }}>
                        {heldPanel?.panel_name || activePanel?.panel_name || 'Panel'}
                      </Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.blue, marginTop: 2 }}>
                        {heldPanel?.city || activePanel?.city || 'Lahore'} •{' '}
                        {heldPanel?.floor_count ?? activePanel?.floor_count ?? 2} Floors •{' '}
                        {heldPanel?.sensor_count ?? activePanel?.sensor_count ?? 0} Devices
                      </Text>
                    </View>
                  </View>
                  <ASBadge label="Held (Long Press)" tone="blue" />
                </View>
              </View>

              <View style={styles.bottomSheetCard}>
                <View style={styles.sheetHandle} />
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '900',
                    color: C.ink,
                    textAlign: 'center',
                    marginBottom: 14,
                  }}
                >
                  {heldPanel?.panel_name || activePanel?.panel_name || 'Panel'} — Panel Options
                </Text>
                <View style={{ gap: 10 }}>
                  <ASButton
                    label="Panel Settings (Edit Name / City)"
                    tone="blue"
                    height={52}
                    onPress={() => setScreenId('FD-17')}
                  />
                  <ASButton
                    label="Factory Reset Panel"
                    tone="softAmber"
                    height={50}
                    onPress={() => {
                      setConfirmPanelMode('reset');
                      setScreenId('FD-18');
                    }}
                  />
                  <ASButton
                    label="Remove Panel"
                    tone="softRed"
                    height={50}
                    onPress={() => {
                      setConfirmPanelMode('remove');
                      setScreenId('FD-18');
                    }}
                  />
                  <ASButton
                    label="Cancel"
                    tone="outline"
                    height={48}
                    onPress={() => setScreenId('FD-15')}
                  />
                </View>
              </View>
            </View>
          )}

          {/* ================================================================
              FD-17: PANEL SETTINGS (+ CITY & FACTORY RESET IN ROW 2) (US-17)
             ================================================================ */}
          {screenId === 'FD-17' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Panel Settings', () => setScreenId('FD-15'))}

                <ASField
                  label="Panel Name"
                  required
                  maxLength={50}
                  value={panelNameInput}
                  onChangeText={setPanelNameInput}
                  error={Boolean(panelNameInput.trim() && hasEmojiClient(panelNameInput))}
                  height={44}
                />
                <ASField
                  label="Manual Address / House / Landmark"
                  optional
                  maxLength={120}
                  value={panelManualAddrInput}
                  onChangeText={setPanelManualAddrInput}
                  placeholder="Optional custom address (preserved when map pin moves)"
                  error={Boolean(panelManualAddrInput.trim() && hasEmojiClient(panelManualAddrInput))}
                  height={44}
                />
                <ASField
                  label="Street Address (Map Pin)"
                  required
                  maxLength={120}
                  value={panelStreetInput}
                  onChangeText={setPanelStreetInput}
                  error={Boolean(panelStreetInput.trim() && hasEmojiClient(panelStreetInput))}
                  height={44}
                />
                <ASField
                  label="City"
                  required
                  maxLength={40}
                  value={panelCityInput}
                  onChangeText={setPanelCityInput}
                  error={Boolean(panelCityInput.trim() && hasEmojiClient(panelCityInput))}
                  focus
                  height={44}
                />

                <TouchableOpacity
                  onPress={() => setShowSettingsMap(!showSettingsMap)}
                  style={styles.menuRowCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Text style={{ fontSize: 18 }}>📍</Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>
                      Update Map Location
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.sub }}>
                      {showSettingsMap ? 'Hide Map' : panelCityInput}
                    </Text>
                    <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
                  </View>
                </TouchableOpacity>

                {showSettingsMap && (
                  <InteractiveMapPicker
                    latitude={panelLat}
                    longitude={panelLng}
                    loadingLocation={loadingLocation}
                    onMapTouchChange={setMapDragging}
                    onLocationPicked={handleMapPinMoved}
                    onUseCurrentLocation={handleUseCurrentLocation}
                  />
                )}

                <TouchableOpacity
                  onPress={() => setScreenId('FD-37')}
                  style={styles.menuRowCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <Text style={{ fontSize: 18 }}>👥</Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>
                      Panel Users & Access
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.blue }}>
                      {panelMembers.length || 1} {panelMembers.length === 1 ? 'User' : 'Users'}
                    </Text>
                    <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={async () => {
                    if (sensors.length === 0) {
                      showToast('No paired sensors or call points to test. Pair a device first.', 'danger');
                      return;
                    }
                    if (!activePanel?.id) return;
                    try {
                      setSelfTestSessionIds([]);
                      setSelfTestPassedCount(0);
                      selfTestStartedAtRef.current = Date.now();
                      setScreenId('FD-27');
                      await apiRequest(`/panels/${activePanel.id}/self-test`, 'POST', {
                        userId: currentUserId,
                      });
                    } catch {
                      setScreenId('FD-17');
                    }
                  }}
                  style={styles.menuRowCard}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Text style={{ fontSize: 18, color: C.green, fontWeight: '900' }}>✓</Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>
                      Run System Self-Test
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.sub }}>
                      {sensors.length} Devices
                    </Text>
                    <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
                  </View>
                </TouchableOpacity>
              </View>

              <View style={{ gap: 10, marginTop: 18 }}>
                <ASButton
                  label="Save Changes"
                  tone="blue"
                  height={54}
                  disabled={!panelNameInput.trim()}
                  onPress={async () => {
                    const nErr = validateCleanLabelClient(panelNameInput, 'Panel Name', 60);
                    if (nErr) { showToast(nErr, 'danger'); return; }
                    const sErr = validateCleanLabelClient(panelStreetInput, 'Street Address', 120);
                    if (sErr) { showToast(sErr, 'danger'); return; }
                    const cErr = validateCleanLabelClient(panelCityInput, 'City', 40);
                    if (cErr) { showToast(cErr, 'danger'); return; }
                    if (panelManualAddrInput.trim() && hasEmojiClient(panelManualAddrInput)) {
                      showToast('Manual Address cannot contain emojis', 'danger');
                      return;
                    }
                    if (activePanel?.id) {
                      try {
                        await apiRequest(`/panels/${activePanel.id}`, 'PUT', {
                          userId: currentUserId,
                          panelName: panelNameInput.trim(),
                          manualAddress: panelManualAddrInput.trim(),
                          streetAddress: panelStreetInput.trim(),
                          city: panelCityInput.trim(),
                          latitude: panelLat,
                          longitude: panelLng,
                        });
                        showToast('Panel settings saved');
                        setScreenId('FD-15');
                      } catch {}
                    }
                  }}
                />
                {currentDeviceRole === 'primary' && (
                  <>
                    <ASButton
                      label="Factory Reset Panel"
                      tone="softAmber"
                      height={50}
                      onPress={() => {
                        setConfirmPanelMode('reset');
                        setScreenId('FD-18');
                      }}
                    />
                    <ASButton
                      label="Remove Panel"
                      tone="softRed"
                      height={50}
                      onPress={() => {
                        setConfirmPanelMode('remove');
                        setScreenId('FD-18');
                      }}
                    />
                  </>
                )}
              </View>
            </View>
          )}

          {/* ================================================================
              FD-18: FACTORY RESET / REMOVE PANEL CONFIRM (US-18)
             ================================================================ */}
          {screenId === 'FD-18' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              {renderTopBar('Panel Settings', () => setScreenId('FD-17'))}
              <View style={styles.bottomSheetCard}>
                <View style={styles.sheetHandle} />
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '900',
                    color: C.ink,
                    textAlign: 'center',
                    marginTop: 8,
                  }}
                >
                  {confirmPanelMode === 'remove' ? 'Remove Panel?' : 'Factory Reset Panel?'}
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    color: C.sub,
                    textAlign: 'center',
                    marginVertical: 12,
                  }}
                >
                  {confirmPanelMode === 'remove'
                    ? `This will unlink and remove ${activePanel?.panel_name || 'this'} panel from your account and clear its paired hardware sensors`
                    : `This will reset ${activePanel?.panel_name || 'this'} panel name, address, floors, and unpair all sensors from both the app and physical hardware`}
                </Text>
                <View style={{ gap: 10, marginTop: 8 }}>
                  <ASButton
                    label={confirmPanelMode === 'remove' ? 'Remove Panel' : 'Factory Reset'}
                    tone="red"
                    onPress={async () => {
                      if (activePanel?.id) {
                        try {
                          if (confirmPanelMode === 'remove') {
                            const res = await apiRequest(`/panels/${activePanel.id}`, 'DELETE', {
                              userId: currentUserId,
                            });
                            setDetectedReadyPanel(null);
                            setActivePushBanner(null);
                            setHeldPanel(null);
                            const remaining = res?.panels || [];
                            setSelectedPanelId(remaining[0]?.id || null);
                            showToast('Panel removed from your account');
                            setScreenId(remaining.length > 0 ? 'FD-15' : 'FD-08');
                            return;
                          } else {
                            await apiRequest(`/panels/${activePanel.id}/factory-reset`, 'POST', {
                              userId: currentUserId,
                            });
                            showToast('Panel factory reset complete');
                          }
                        } catch {}
                      }
                      setScreenId('FD-15');
                    }}
                  />
                  <ASButton
                    label="Cancel"
                    tone="outline"
                    height={50}
                    onPress={() => setScreenId('FD-17')}
                  />
                </View>
              </View>
            </View>
          )}

          {/* ================================================================
              FD-19: PANEL — FLOOR-WISE SENSORS & CALL POINTS (US-19)
             ================================================================ */}
          {screenId === 'FD-19' && renderFloorWisePanelView()}

          {/* ================================================================
              FD-20: PRESS BUTTON (60s TIMER — Strictly Waits for Real Hardware Signal) (US-20)
             ================================================================ */}
          {screenId === 'FD-20' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              {renderTopBar('Add Device', async () => {
                if (activePanel?.id) {
                  sendWsCommand({
                    cmd: 'EXIT_PAIRING_MODE',
                    panel_id: activePanel.panel_uid,
                    timestamp: Math.floor(Date.now() / 1000),
                  });
                  try {
                    await apiRequest(`/panels/${activePanel.id}/exit-pairing-mode`, 'POST', {});
                  } catch {}
                }
                setScreenId('FD-19');
              })}

              <View style={{ alignItems: 'center' }}>
                <ASBadge
                  label={`Pairing with ${activePanel?.panel_name || 'Panel'} (${activePanel?.panel_uid || 'ASPNL000000'})`}
                  tone="blue"
                />

                <View style={styles.timerCircleOuter}>
                  <View style={styles.timerCircleRing}>
                    {panelListening ? (
                      <>
                        <Text style={{ fontSize: 36, fontWeight: '900', color: C.blue }}>
                          00:{String(devicePairTimer).padStart(2, '0')}
                        </Text>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: C.sub, marginTop: 2 }}>
                          60s Timer
                        </Text>
                      </>
                    ) : (
                      <>
                        <ActivityIndicator size="large" color={C.blue} />
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: C.blue, marginTop: 10 }}>
                          Sending RF…
                        </Text>
                      </>
                    )}
                  </View>
                </View>

                <Text style={{ fontSize: 22, fontWeight: '900', color: C.ink, marginTop: 18 }}>
                  {panelListening ? 'Press the button' : 'Connecting to Panel…'}
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    color: C.sub,
                    marginTop: 6,
                    marginBottom: 14,
                    textAlign: 'center',
                  }}
                >
                  {panelListening
                    ? 'on your Smoke Sensor, Gas Sensor or Call Point'
                    : 'Waiting for panel to confirm RF pairing mode…'}
                </Text>
                <ASBadge
                  label={
                    panelListening
                      ? '🟢 Panel Listening for RF Sensor Button Press…'
                      : '🟡 Sending RF Pairing Command to Panel…'
                  }
                  tone={panelListening ? 'green' : 'amber'}
                />
              </View>

              <ASButton
                label="Cancel"
                tone="outline"
                onPress={async () => {
                  if (activePanel?.id) {
                    sendWsCommand({
                      cmd: 'EXIT_PAIRING_MODE',
                      panel_id: activePanel.panel_uid,
                      timestamp: Math.floor(Date.now() / 1000),
                    });
                    try {
                      await apiRequest(`/panels/${activePanel.id}/exit-pairing-mode`, 'POST', {});
                    } catch {}
                  }
                  setScreenId('FD-19');
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-21: PAIRING TIMEOUT (60s EXPIRED) (US-21)
             ================================================================ */}
          {screenId === 'FD-21' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View />
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.heroOuter, { backgroundColor: C.amberSoft }]}>
                  <View style={styles.heroInner}>
                    <Text style={{ fontSize: 36 }}>⚠️</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 24, fontWeight: '900', color: C.ink, marginTop: 24 }}>
                  60s Timer Expired
                </Text>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: C.sub, marginTop: 8 }}>
                  No button press was detected
                </Text>
              </View>

              <View style={{ width: '100%', gap: 10 }}>
                <ASButton
                  label="Try Again (60s)"
                  tone="blue"
                  onPress={async () => {
                    if (!activePanel?.id) return;
                    try {
                      setPanelListening(false);
                      setDevicePairTimer(60);
                      setPairingCmdWaitSeconds(30);
                      sensorCountBeforePairRef.current = allPanelSensors.length;
                      const res = await apiRequest(`/panels/${activePanel.id}/pairing-mode`, 'POST', {});
                      setPanelListening(Boolean(res?.panelListening));
                      setScreenId('FD-20');
                    } catch {}
                  }}
                />
                <ASButton
                  label="Cancel"
                  tone="outline"
                  height={50}
                  onPress={() => setScreenId('FD-19')}
                />
              </View>
            </View>
          )}

          {/* ================================================================
              FD-22: PAIRING DONE! (NO SENSOR NUMBER) (US-22)
             ================================================================ */}
          {screenId === 'FD-22' && (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => setScreenId('FD-23')}
              style={[styles.centerScreenFull, { minHeight: safeMinHeight }]}
            >
              <View
                style={{
                  width: 164,
                  height: 164,
                  borderRadius: 82,
                  backgroundColor: C.greenSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: 56,
                    backgroundColor: C.green,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 48, color: C.white, fontWeight: '900' }}>✓</Text>
                </View>
              </View>
              <Text style={{ fontSize: 27, fontWeight: '900', color: C.ink, marginTop: 26 }}>
                Pairing Done!
              </Text>
              <Text style={{ fontSize: 15, fontWeight: '600', color: C.sub, marginTop: 8 }}>
                Connected to {activePanel?.panel_name || 'Panel'}
              </Text>
            </TouchableOpacity>
          )}

          {/* ================================================================
              FD-23: DEVICE SETUP (DROPDOWN: SMOKE / GAS / CALL POINT + FLOOR + NAME) (US-23)
             ================================================================ */}
          {screenId === 'FD-23' && (() => {
            const isPanelOfflineNow = Boolean(activePanel && (activePanel.status === 'Offline' || activePanel.is_online === false));
            const isSetupLocked = isPanelOfflineNow || sensorDetailReadOnly;
            const pendingDraftSensor =
              allPanelSensors.find((s) => s.id === newlyPairedSensorId) ||
              allPanelSensors.find((s) => s.is_unnamed) ||
              null;
            const handleSetupBack = async () => {
              if (sensorDetailReturnScreen === 'FD-32') {
                setSensorDetailReadOnly(false);
                setNotifSensorPreview(null);
                setScreenId('FD-32');
                return;
              }
              // Issue #1: Leaving Device Setup via Back without clicking "Save Device" must NOT save an "Unassigned" sensor
              if (
                !isSetupLocked &&
                pendingDraftSensor &&
                (pendingDraftSensor.is_unnamed || !pendingDraftSensor.room_name || !String(pendingDraftSensor.room_name).trim())
              ) {
                try {
                  await apiRequest(`/sensors/${pendingDraftSensor.id}`, 'DELETE', {
                    userId: currentUserId,
                    discard: true,
                  });
                } catch {}
                setNewlyPairedSensorId(null);
                showToast('Sensor setup cancelled — device was not saved', 'danger');
              }
              setScreenId(isPanelOfflineNow ? (panels.length > 0 ? 'FD-15' : 'FD-08') : 'FD-19');
            };
            return (
            <View>
              {renderTopBar(isSetupLocked ? 'Sensor Details' : 'Device Setup', handleSetupBack)}

              {isPanelOfflineNow && (
                <View
                  style={{
                    borderRadius: 14,
                    backgroundColor: C.redSoft,
                    borderWidth: 1.4,
                    borderColor: C.redBorder,
                    padding: 12,
                    marginBottom: 14,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: C.red }}>
                    🔴 Panel Offline — View-Only Mode
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: C.sub, marginTop: 3 }}>
                    Editing or configuring sensors is disabled while this panel is offline.
                  </Text>
                </View>
              )}

              {(() => {
                const targetSensor =
                  pendingDraftSensor ||
                  allPanelSensors[allPanelSensors.length - 1] ||
                  null;
                return targetSensor ? (
                  <View
                    style={{
                      borderRadius: 14,
                      backgroundColor: C.greenSoft,
                      borderWidth: 1.4,
                      borderColor: C.greenBorder,
                      padding: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.green }}>
                        ✓ Hardware Sensor Paired
                      </Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: C.sub, marginTop: 2 }}>
                        ID: {targetSensor.sensor_uid} • Addr 0x{targetSensor.hex_address}
                      </Text>
                    </View>
                    <ASBattery pct={targetSensor.battery_percent ?? 100} />
                  </View>
                ) : null;
              })()}

              <DeviceTypeDropdown
                selectedType={setupDeviceType}
                onSelectType={setSetupDeviceType}
                disabled={isSetupLocked}
              />

              <ASField
                label="Assign Floor / Apartment"
                required={!isSetupLocked}
                readOnly={isSetupLocked}
                maxLength={40}
                value={setupFloorName}
                onChangeText={setSetupFloorName}
                placeholder="e.g. 1st Floor or Basement"
                error={Boolean(!isSetupLocked && setupFloorName.trim() && hasEmojiClient(setupFloorName))}
                height={44}
              />
              {!isSetupLocked && (
                <>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    {['Ground Floor', '1st Floor', '2nd Floor', 'Basement', 'Rooftop'].map((fl) => (
                      <ASChip
                        key={fl}
                        label={fl}
                        active={setupFloorName.toLowerCase() === fl.toLowerCase()}
                        onPress={() => setSetupFloorName(fl)}
                      />
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                    <TextInput
                      value={customFloorInput}
                      onChangeText={setCustomFloorInput}
                      maxLength={40}
                      placeholder="+ Custom Floor (e.g. Mezzanine)"
                      placeholderTextColor={C.muted}
                      style={{
                        flex: 1,
                        height: 40,
                        borderRadius: 12,
                        borderWidth: 1.3,
                        borderColor: C.borderStrong,
                        backgroundColor: C.white,
                        paddingHorizontal: 12,
                        fontSize: 13,
                        fontWeight: '700',
                        color: C.ink,
                      }}
                    />
                    <ASButton
                      label="+ Use"
                      tone="softBlue"
                      height={40}
                      fontSize={12.5}
                      disabled={!customFloorInput.trim()}
                      onPress={() => {
                        const fErr = validateCleanLabelClient(customFloorInput, 'Floor Name', 40);
                        if (fErr) { showToast(fErr, 'danger'); return; }
                        setSetupFloorName(customFloorInput.trim());
                        setCustomFloorInput('');
                      }}
                    />
                  </View>
                </>
              )}

              <ASField
                label="Device Name (Room / Area)"
                required={!isSetupLocked}
                readOnly={isSetupLocked}
                maxLength={50}
                value={setupDeviceName}
                onChangeText={setSetupDeviceName}
                placeholder="e.g. Kitchen Sensor"
                error={Boolean(!isSetupLocked && setupDeviceName.trim() && hasEmojiClient(setupDeviceName))}
                focus={!isSetupLocked}
              />
              {!isSetupLocked && (() => {
                const dup = sensors.find(
                  (s) =>
                    s.id !== newlyPairedSensorId &&
                    String(s.floor_name || '').toLowerCase() === setupFloorName.trim().toLowerCase() &&
                    String(s.display_name || s.room_name || '').toLowerCase() === setupDeviceName.trim().toLowerCase()
                );
                return dup ? (
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.amber, marginTop: -8, marginBottom: 8, marginLeft: 4 }}>
                    ⚠ Another sensor named "{setupDeviceName.trim()}" already exists on {setupFloorName.trim()}.
                  </Text>
                ) : null;
              })()}
              {!isSetupLocked && (
                <>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: C.sub, marginBottom: 8 }}>
                    Quick Room Names
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
                    {['Kitchen', 'Bedroom', 'Lounge', 'Hallway'].map((rm) => (
                      <ASChip
                        key={rm}
                        label={rm}
                        active={setupDeviceName.toLowerCase() === rm.toLowerCase()}
                        onPress={() => setSetupDeviceName(rm)}
                      />
                    ))}
                  </View>

                  <ASButton
                    label="Save Device"
                    tone="blue"
                    disabled={!setupDeviceName.trim() || !setupFloorName.trim()}
                    onPress={async () => {
                      const fErr = validateCleanLabelClient(setupFloorName, 'Floor Name', 40);
                      if (fErr) { showToast(fErr, 'danger'); return; }
                      const dErr = validateCleanLabelClient(setupDeviceName, 'Device Name', 60);
                      if (dErr) { showToast(dErr, 'danger'); return; }
                      try {
                        const targetSensorId =
                          newlyPairedSensorId ||
                          allPanelSensors.find((s) => s.is_unnamed)?.id ||
                          allPanelSensors[allPanelSensors.length - 1]?.id ||
                          null;
                        if (!targetSensorId) {
                          showToast('No hardware sensor detected yet. Press the physical sensor button first.', 'danger');
                          setScreenId('FD-19');
                          return;
                        }
                        await apiRequest(`/sensors/${targetSensorId}`, 'PUT', {
                          userId: currentUserId,
                          floorName: setupFloorName.trim(),
                          roomName: setupDeviceName.trim(),
                          deviceType: setupDeviceType,
                        });
                        setLastAddedDevice({
                          id: targetSensorId,
                          name: setupDeviceName.trim(),
                          floorName: setupFloorName.trim(),
                        });
                        setNewlyPairedSensorId(null);
                        // Send CMD: EXIT_PAIRING_MODE to panel after saving device mapping
                        if (activePanel?.id) {
                          sendWsCommand({
                            cmd: 'EXIT_PAIRING_MODE',
                            panel_id: activePanel.panel_uid,
                            timestamp: Math.floor(Date.now() / 1000),
                          });
                          try {
                            await apiRequest(`/panels/${activePanel.id}/exit-pairing-mode`, 'POST', {});
                          } catch {}
                        }
                        setScreenId('FD-24');
                      } catch {}
                    }}
                  />
                </>
              )}
            </View>
            );
          })()}

          {/* ================================================================
              FD-24: PANEL — ADDED UNDER ASSIGNED FLOOR (US-24)
             ================================================================ */}
          {screenId === 'FD-24' && renderFloorWisePanelView({ addedToast: true })}

          {/* ================================================================
              FD-25: EDIT DEVICE / OFFLINE READ-ONLY SENSOR DETAILS (US-25)
             ================================================================ */}
          {screenId === 'FD-25' && (() => {
            const isPanelOfflineNow = Boolean(activePanel && (activePanel.status === 'Offline' || activePanel.is_online === false));
            const isReadOnlySensorView = isPanelOfflineNow || sensorDetailReadOnly || currentDeviceRole === 'guest';
            const liveSensor = sensors.find((s) => s.id === Number(selectedDeviceId)) || null;
            const displayUid =
              liveSensor?.sensor_uid ||
              notifSensorPreview?.sensorUid ||
              `${activePanel?.panel_uid || 'ASPNL000000'}-S01`;
            const displayBattery =
              liveSensor?.battery_percent ?? notifSensorPreview?.batteryPercent ?? 100;
            const handleSensorBack = () => {
              if (sensorDetailReturnScreen === 'FD-32') {
                setSensorDetailReadOnly(false);
                setNotifSensorPreview(null);
                setScreenId('FD-32');
                return;
              }
              setSensorDetailReadOnly(false);
              setNotifSensorPreview(null);
              setScreenId(isPanelOfflineNow ? (panels.length > 0 ? 'FD-15' : 'FD-08') : 'FD-19');
            };
            return (
            <View>
              {renderTopBar(isReadOnlySensorView ? 'Sensor Details' : 'Edit Device', handleSensorBack)}

              {isPanelOfflineNow && (
                <View
                  style={{
                    borderRadius: 14,
                    backgroundColor: C.redSoft,
                    borderWidth: 1.4,
                    borderColor: C.redBorder,
                    padding: 12,
                    marginBottom: 14,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: C.red }}>
                    🔴 Panel Offline — Read-Only View
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: C.sub, marginTop: 3 }}>
                    Sensor details are read-only while {notifSensorPreview?.panelName || activePanel?.panel_name || 'this panel'} is offline. Live editing and adding sensors are unavailable.
                  </Text>
                </View>
              )}

              <View
                style={{
                  borderRadius: 18,
                  backgroundColor: C.softBg,
                  borderWidth: 1.4,
                  borderColor: C.border,
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 14,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: C.blueSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <DeviceTypeIcon type={editDeviceType} color={C.blue} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '900', color: C.ink }}>
                      {editDeviceName || liveSensor?.display_name || notifSensorPreview?.sensorName || 'Sensor'}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C.blue, marginTop: 2 }}>
                      ID: {displayUid}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                      {editFloorName || liveSensor?.floor_name || notifSensorPreview?.floorName || '1st Floor'} •{' '}
                      {editDeviceType === 'call'
                        ? 'Call Point'
                        : editDeviceType === 'gas'
                        ? 'Gas Sensor'
                        : 'Smoke Sensor'}
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: C.muted, marginBottom: 4 }}>
                    Battery
                  </Text>
                  <ASBattery pct={displayBattery} />
                </View>
              </View>

              <DeviceTypeDropdown
                selectedType={editDeviceType}
                onSelectType={setEditDeviceType}
                disabled={isReadOnlySensorView}
              />

              <ASField
                label="Device Name (Room / Area)"
                required={!isReadOnlySensorView}
                readOnly={isReadOnlySensorView}
                maxLength={50}
                value={editDeviceName}
                onChangeText={setEditDeviceName}
                error={Boolean(!isReadOnlySensorView && editDeviceName.trim() && hasEmojiClient(editDeviceName))}
                focus={!isReadOnlySensorView}
                height={44}
              />

              <ASField
                label="Assigned Floor"
                required={!isReadOnlySensorView}
                readOnly={isReadOnlySensorView}
                maxLength={40}
                value={editFloorName}
                onChangeText={setEditFloorName}
                placeholder="e.g. 1st Floor or Custom Floor"
                error={Boolean(!isReadOnlySensorView && editFloorName.trim() && hasEmojiClient(editFloorName))}
                height={44}
              />

              {!isReadOnlySensorView && (
                <>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
                    {['Ground Floor', '1st Floor', '2nd Floor', 'Basement', 'Rooftop'].map((fl) => (
                      <ASChip
                        key={fl}
                        label={fl}
                        active={editFloorName.toLowerCase() === fl.toLowerCase()}
                        onPress={() => setEditFloorName(fl)}
                      />
                    ))}
                  </View>

                  <View style={{ gap: 10 }}>
                    <ASButton
                      label="Save Changes"
                      tone="blue"
                      disabled={!editDeviceName.trim() || !editFloorName.trim()}
                      onPress={async () => {
                        const dErr = validateCleanLabelClient(editDeviceName, 'Device Name', 60);
                        if (dErr) { showToast(dErr, 'danger'); return; }
                        const fErr = validateCleanLabelClient(editFloorName, 'Floor Name', 40);
                        if (fErr) { showToast(fErr, 'danger'); return; }
                        if (selectedDeviceId) {
                          try {
                            await apiRequest(`/sensors/${selectedDeviceId}`, 'PUT', {
                              userId: currentUserId,
                              roomName: editDeviceName.trim(),
                              floorName: editFloorName.trim(),
                              deviceType: editDeviceType,
                            });
                            showToast('Device updated');
                            handleSensorBack();
                          } catch {}
                        }
                      }}
                    />
                    <ASButton
                      label="Remove Device"
                      tone="softRed"
                      height={50}
                      onPress={() => setScreenId('FD-26')}
                    />
                  </View>
                </>
              )}
            </View>
            );
          })()}

          {/* ================================================================
              FD-26: REMOVE DEVICE CONFIRM (US-26)
             ================================================================ */}
          {screenId === 'FD-26' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              {renderTopBar('Edit Device', () => setScreenId('FD-25'))}
              <View style={styles.bottomSheetCard}>
                <View style={styles.sheetHandle} />
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '900',
                    color: C.ink,
                    textAlign: 'center',
                    marginTop: 8,
                  }}
                >
                  Remove {editDeviceName}?
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    color: C.sub,
                    textAlign: 'center',
                    marginVertical: 12,
                  }}
                >
                  This device will be unlinked from {activePanel?.panel_name || 'your'} panel
                </Text>
                <View style={{ gap: 10, marginTop: 8 }}>
                  <ASButton
                    label="Remove Device"
                    tone="red"
                    onPress={async () => {
                      if (selectedDeviceId) {
                        try {
                          await apiRequest(`/sensors/${selectedDeviceId}`, 'DELETE', {
                            userId: currentUserId,
                          });
                        } catch {}
                      }
                      showToast(`${editDeviceName} removed`);
                      setScreenId('FD-19');
                    }}
                  />
                  <ASButton
                    label="Cancel"
                    tone="outline"
                    height={50}
                    onPress={() => setScreenId('FD-25')}
                  />
                </View>
              </View>
            </View>
          )}

          {/* ================================================================
              FD-27: TEST SYSTEM (ONLY WAITING & PASSED — Real Paired Sensors) (US-27)
             ================================================================ */}
          {screenId === 'FD-27' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Test System', () => {
                  if (activePanel?.id) {
                    apiRequest(`/panels/${activePanel.id}/exit-test-mode`, 'POST', {}).catch(() => {});
                  }
                  setScreenId('FD-19');
                })}
                <View style={{ alignItems: 'center', marginVertical: 14 }}>
                  <View
                    style={{
                      width: 140,
                      height: 140,
                      borderRadius: 70,
                      backgroundColor: C.blueSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 86,
                        height: 86,
                        borderRadius: 43,
                        backgroundColor: C.blue,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 34, color: C.white }}>◎</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 22, fontWeight: '900', color: C.ink, marginTop: 16 }}>
                    System Self-Test
                  </Text>
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: C.sub,
                      textAlign: 'center',
                      marginTop: 6,
                      paddingHorizontal: 10,
                    }}
                  >
                    Panel is entering Test Mode. Press the physical button on each sensor to verify live signal &amp; battery %.
                  </Text>

                  <View
                    style={{
                      width: '88%',
                      height: 10,
                      borderRadius: 5,
                      backgroundColor: C.cardAlt,
                      marginTop: 12,
                      overflow: 'hidden',
                    }}
                  >
                    <View
                      style={{
                        width:
                          sensors.length > 0
                            ? `${Math.round((selfTestPassedCount / sensors.length) * 100)}%`
                            : '0%',
                        height: '100%',
                        borderRadius: 5,
                        backgroundColor: C.blue,
                      }}
                    />
                  </View>
                </View>

                {sensors.map((s) => {
                  const isPassed =
                    selfTestSessionIds.includes(s.id) ||
                    (s.last_test_result === 'Passed' &&
                      s.last_test_at &&
                      selfTestStartedAtRef.current > 0 &&
                      Date.parse(String(s.last_test_at).replace(' ', 'T') + (String(s.last_test_at).includes('Z') ? '' : 'Z')) >=
                        selfTestStartedAtRef.current - 2000);
                  return (
                    <View
                      key={s.id}
                      style={{
                        minHeight: 52,
                        borderRadius: 12,
                        backgroundColor: isPassed ? C.greenSoft : C.softBg,
                        borderWidth: 1.3,
                        borderColor: isPassed ? C.greenBorder : C.border,
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        marginBottom: 10,
                      }}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800', color: C.ink }}>
                          {s.floor_name} • {s.display_name}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                          Addr 0x{s.hex_address} • Battery {s.battery_percent ?? '—'}%
                        </Text>
                      </View>
                      {/* Strictly ONLY real hardware "Passed" or "Waiting" */}
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '900',
                          color: isPassed ? C.green : C.muted,
                          flexShrink: 0,
                        }}
                      >
                        {isPassed ? '✓ Passed' : 'Waiting…'}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <ASButton
                label="Stop Test"
                tone="outline"
                height={50}
                onPress={() => {
                  if (activePanel?.id) {
                    apiRequest(`/panels/${activePanel.id}/exit-test-mode`, 'POST', {}).catch(() => {});
                  }
                  setScreenId('FD-19');
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-28: TEST RESULT (ALL PASSED!) (US-28)
             ================================================================ */}
          {screenId === 'FD-28' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                <View style={{ alignItems: 'center', marginTop: 20, marginBottom: 18 }}>
                  <View style={[styles.heroOuter, { backgroundColor: C.greenSoft }]}>
                    <View style={styles.heroInner}>
                      <Text style={{ fontSize: 36, color: C.green, fontWeight: '900' }}>✓</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 25, fontWeight: '900', color: C.ink, marginTop: 16 }}>
                    All Passed!
                  </Text>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub, marginTop: 4 }}>
                    {sensors.length || lastTestTotal} of {sensors.length || lastTestTotal} passed •
                    Battery % updated
                  </Text>
                </View>

                {sensors.map((s) => (
                  <View
                    key={s.id}
                    style={{
                      height: 46,
                      borderRadius: 12,
                      backgroundColor: C.greenSoft,
                      borderWidth: 1.3,
                      borderColor: C.greenBorder,
                      paddingHorizontal: 16,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 10,
                    }}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '700', color: C.ink }}>
                      {s.floor_name} • {s.display_name}
                    </Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.green }}>Passed</Text>
                  </View>
                ))}
              </View>

              <ASButton
                label="Done"
                tone="blue"
                onPress={() => {
                  if (activePanel?.id) {
                    apiRequest(`/panels/${activePanel.id}/exit-test-mode`, 'POST', {}).catch(() => {});
                  }
                  setScreenId('FD-19');
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-29: FIRE ALARM! (FULL-SCREEN RED — SILENCE SIREN ONLY) (US-29)
             ================================================================ */}
          {screenId === 'FD-29' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View style={{ alignItems: 'center', marginTop: 18 }}>
                <View
                  style={{
                    width: 196,
                    height: 196,
                    borderRadius: 98,
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 146,
                      height: 146,
                      borderRadius: 73,
                      backgroundColor: 'rgba(255,255,255,0.22)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 100,
                        height: 100,
                        borderRadius: 50,
                        backgroundColor: C.white,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 46 }}>🔥</Text>
                    </View>
                  </View>
                </View>

                <Text style={{ fontSize: 40, fontWeight: '900', color: C.white, marginTop: 24 }}>
                  FIRE ALARM!
                </Text>
                {(() => {
                  const displayAlarm = alarmOverlayIncident || activeIncident;
                  return (
                    <>
                      <Text style={{ fontSize: 19, fontWeight: '800', color: '#FEE2E2', marginTop: 6 }}>
                        {displayAlarm?.panel_name || activePanel?.panel_name || 'Panel'} •{' '}
                        {displayAlarm?.city || activePanel?.city || 'Lahore'}
                      </Text>

                      <View
                        style={{
                          width: '100%',
                          borderRadius: 18,
                          backgroundColor: 'rgba(255,255,255,0.18)',
                          paddingVertical: 20,
                          paddingHorizontal: 16,
                          alignItems: 'center',
                          marginTop: 22,
                        }}
                      >
                        <Text style={{ fontSize: 19, fontWeight: '900', color: C.white }}>
                          {displayAlarm
                            ? `${displayAlarm.primary_floor} • ${displayAlarm.primary_room}`
                            : `${sensors[0]?.floor_name || '1st Floor'} • ${sensors[0]?.display_name || 'Sensor'}`}
                        </Text>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#FEE2E2', marginTop: 8 }}>
                          Triggered {displayAlarm?.raised_pkt || 'Just now'}
                        </Text>
                      </View>
                    </>
                  );
                })()}
              </View>

              <TouchableOpacity
                activeOpacity={0.88}
                onPress={async () => {
                  setSirenPlaying(false);
                  const liveInc =
                    (alarmOverlayIncident && !alarmOverlayIncident.siren_silenced ? alarmOverlayIncident : null) ||
                    (activeIncident && !activeIncident.siren_silenced ? activeIncident : null) ||
                    alarmOverlayIncident ||
                    activeIncident;
                  const targetPanelId = Number(liveInc?.panel_id || activePanel?.id || selectedPanelId || 0);
                  const targetPanelObj = panels.find((p) => Number(p.id) === targetPanelId) || activePanel;
                  if (liveInc?.id) {
                    const tKey = `${liveInc.id}:${liveInc.raised_at || liveInc.raised_pkt || ''}`;
                    silencedTriggerKeysRef.current.add(tKey);
                  }
                  if (lastIncidentTriggerKeyRef.current) {
                    silencedTriggerKeysRef.current.add(lastIncidentTriggerKeyRef.current);
                  }
                  setLastSilencedSummary(
                    liveInc ? `${liveInc.primary_floor} • ${liveInc.primary_room}` : (targetPanelObj?.panel_name || 'Panel')
                  );
                  if (targetPanelObj?.panel_uid) {
                    sendWsCommand({
                      cmd: 'SILENCE_SIREN',
                      panel_id: targetPanelObj.panel_uid,
                      timestamp: Math.floor(Date.now() / 1000),
                    });
                  }
                  try {
                    if (liveInc?.id) {
                      await apiRequest(`/incidents/${liveInc.id}/silence-siren`, 'POST', {
                        userId: currentUserId,
                      });
                    } else if (targetPanelId) {
                      await apiRequest(`/panels/${targetPanelId}/silence-siren`, 'POST', {
                        userId: currentUserId,
                      });
                    }
                  } catch {
                    if (targetPanelId) {
                      try {
                        await apiRequest(`/panels/${targetPanelId}/silence-siren`, 'POST', {
                          userId: currentUserId,
                        });
                      } catch {}
                    }
                  }
                  setAlarmOverlayIncident(null);
                  setActivePushBanner((prev) => (prev && (prev.code === 'N-01' || prev.code === 'N-02') ? null : prev));
                  showToast('Siren silenced — command sent to hardware panel');
                  setScreenId('FD-30');
                  refreshData(currentUserId, targetPanelId || selectedPanelId, true);
                }}
                style={{
                  width: '100%',
                  height: 68,
                  borderRadius: 18,
                  backgroundColor: C.white,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <Text style={{ fontSize: 22 }}>🔕</Text>
                <Text style={{ fontSize: 20, fontWeight: '900', color: C.red }}>
                  Silence Siren
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ================================================================
              FD-30: SIREN SILENCED (US-29)
             ================================================================ */}
          {screenId === 'FD-30' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View />
              <View style={{ alignItems: 'center' }}>
                <View style={[styles.heroOuter, { backgroundColor: C.greenSoft }]}>
                  <View style={styles.heroInner}>
                    <Text style={{ fontSize: 36 }}>🔕</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 25, fontWeight: '900', color: C.ink, marginTop: 22 }}>
                  Siren Silenced
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.sub, marginTop: 6 }}>
                  {lastSilencedSummary ||
                    (activeIncident
                      ? `${activeIncident.primary_floor} • ${activeIncident.primary_room}`
                      : `${activePanel?.panel_name || 'Panel'}`)}
                </Text>

                <View
                  style={{
                    width: '100%',
                    borderRadius: 16,
                    backgroundColor: C.amberSoft,
                    borderWidth: 1.4,
                    borderColor: C.amberBorder,
                    paddingVertical: 16,
                    paddingHorizontal: 14,
                    alignItems: 'center',
                    marginTop: 24,
                  }}
                >
                  <Text style={{ fontSize: 14.5, fontWeight: '900', color: C.amber }}>
                    Status: Siren Silenced
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: C.sub, marginTop: 4 }}>
                    All logged-in family phones have been updated
                  </Text>
                </View>
              </View>

              <ASButton
                label="Back to Home"
                tone="blue"
                onPress={() => setScreenId('FD-15')}
              />
            </View>
          )}

          {/* ================================================================
              FD-31: LOW BATTERY WARNING (FLOOR-WISE) (US-30)
             ================================================================ */}
          {screenId === 'FD-31' && renderFloorWisePanelView({ lowBatt: true })}

          {/* ================================================================
              FD-32: LIVE NOTIFICATION CENTER (Light Mode • Unread / Read Tabs • No Delete)
             ================================================================ */}
          {screenId === 'FD-32' && (() => {
            const fallbackUnread = notifications.filter((n) => !n.is_read);
            const fallbackRead = notifications.filter((n) => Boolean(n.is_read));
            const totalUnread = Math.max(
              notifCounts.unread,
              Number(mobileData?.unreadNotificationCount ?? fallbackUnread.length)
            );
            const totalRead = Math.max(
              notifCounts.read,
              Number(mobileData?.readNotificationCount ?? fallbackRead.length)
            );
            const displayedList =
              pagedNotifs.length > 0 || notifCounts.total > 0
                ? pagedNotifs
                : notifTab === 'read'
                ? fallbackRead
                : fallbackUnread;
            return (
            <View>
              {renderTopBar(
                `Notifications${totalUnread > 0 ? ` (${totalUnread})` : ''}`,
                () => setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08'),
                <TouchableOpacity
                  onPress={() => {
                    setHistoryReturnScreen('FD-32');
                    setScreenId('FD-33');
                  }}
                  style={{
                    height: 36,
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    backgroundColor: C.blueSoft,
                    borderWidth: 1.3,
                    borderColor: C.blueBorder,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: C.blue }}>History</Text>
                </TouchableOpacity>
              )}

              {/* Separate Unread & Read Tab Switcher (Light Mode • Unlimited Uncapped Totals — Issue #1) */}
              <View
                style={{
                  flexDirection: 'row',
                  backgroundColor: C.cardAlt,
                  borderRadius: 14,
                  borderWidth: 1.2,
                  borderColor: C.borderStrong,
                  padding: 4,
                  gap: 6,
                  marginBottom: 14,
                }}
              >
                <TouchableOpacity
                  onPress={() => setNotifTab('unread')}
                  style={{
                    flex: 1,
                    height: 40,
                    borderRadius: 10,
                    backgroundColor: notifTab === 'unread' ? C.blue : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '900',
                      color: notifTab === 'unread' ? C.white : C.sub,
                    }}
                  >
                    Unread ({totalUnread})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setNotifTab('read')}
                  style={{
                    flex: 1,
                    height: 40,
                    borderRadius: 10,
                    backgroundColor: notifTab === 'read' ? C.blue : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'row',
                    gap: 6,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '900',
                      color: notifTab === 'read' ? C.white : C.sub,
                    }}
                  >
                    Read ({totalRead})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Action Bar: Tab Counter + Mark All Read (Unread tab only) */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 14,
                  gap: 10,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.sub }}>
                  {notifTab === 'unread'
                    ? totalUnread > 0
                      ? `${totalUnread} unread notification${totalUnread === 1 ? '' : 's'}`
                      : 'All caught up'
                    : `${totalRead} read notification${totalRead === 1 ? '' : 's'}`}
                </Text>
                {notifTab === 'unread' && (
                  <TouchableOpacity
                    disabled={totalUnread === 0}
                    onPress={async () => {
                      try {
                        await apiRequest('/notifications/mark-all-read', 'POST', {
                          userId: currentUserId,
                        });
                        showToast('All notifications marked as read');
                        refreshData();
                        loadNotificationsPage(notifTab, 0, false);
                      } catch {}
                    }}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 10,
                      backgroundColor: totalUnread > 0 ? C.blue : C.cardAlt,
                      borderWidth: 1,
                      borderColor: totalUnread > 0 ? C.blue : C.border,
                      opacity: totalUnread > 0 ? 1 : 0.55,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: totalUnread > 0 ? C.white : C.muted,
                      }}
                    >
                      ✓ Mark All Read
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {displayedList.length === 0 ? (
                <View
                  style={{
                    borderRadius: 18,
                    backgroundColor: C.softBg,
                    borderWidth: 1.4,
                    borderColor: C.border,
                    padding: 28,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 30, marginBottom: 8 }}>{notifTab === 'unread' ? '✅' : '📭'}</Text>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: C.ink }}>
                    {notifTab === 'unread' ? 'No Unread Notifications' : 'No Read Notifications Yet'}
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, marginTop: 4, textAlign: 'center' }}>
                    {notifTab === 'unread'
                      ? 'You are all caught up! New fire alarms, panel alerts, and sensor updates will appear here.'
                      : 'Notifications you have opened or marked as read will appear here for reference.'}
                  </Text>
                </View>
              ) : (
                displayedList.map((n) => {
                  const isRead = Boolean(n.is_read);
                  const sev = n.severity || n.tone || 'info';
                  const toneCol =
                    sev === 'critical' || sev === 'danger'
                      ? C.red
                      : sev === 'warning'
                      ? C.amber
                      : sev === 'safe'
                      ? C.green
                      : C.blue;
                  return (
                    <TouchableOpacity
                      key={n.id}
                      activeOpacity={0.88}
                      onPress={async () => {
                        if (!isRead) {
                          try {
                            await apiRequest(`/notifications/${n.id}/read`, 'PUT', {
                              userId: currentUserId,
                            });
                            refreshData();
                          } catch {}
                        }
                        if (n.panel_id) {
                          setSelectedPanelId(Number(n.panel_id));
                        }
                        const targetPanel = n.panel_id
                          ? panels.find((p) => Number(p.id) === Number(n.panel_id))
                          : activePanel;
                        const targetPanelOffline = Boolean(
                          targetPanel && (targetPanel.status === 'Offline' || targetPanel.is_online === false)
                        );
                        let meta = n.meta && typeof n.meta === 'object' ? n.meta : {};
                        if (!Object.keys(meta).length && n.meta_json) {
                          try {
                            meta = JSON.parse(n.meta_json);
                          } catch {}
                        }
                        const isSensorNotif =
                          ['FD-23', 'FD-25'].includes(n.target_screen) ||
                          ['sensor_paired', 'sensor_edited', 'sensor_configured'].includes(n.event_type) ||
                          Boolean(meta.sensorId);

                        if (isSensorNotif) {
                          const matchedSensor = meta.sensorId
                            ? sensors.find((s) => Number(s.id) === Number(meta.sensorId))
                            : null;
                          const sId = meta.sensorId || matchedSensor?.id || null;
                          if (sId) {
                            setSelectedDeviceId(Number(sId));
                            setNewlyPairedSensorId(Number(sId));
                          }
                          setEditDeviceName(
                            matchedSensor?.display_name || meta.sensorName || 'Sensor'
                          );
                          setEditFloorName(
                            matchedSensor?.floor_name || meta.floorName || 'Unassigned Floor'
                          );
                          setEditDeviceType(
                            matchedSensor?.device_type || meta.deviceType || 'smoke'
                          );
                          setNotifSensorPreview({
                            sensorUid: matchedSensor?.sensor_uid || meta.sensorUid || '',
                            sensorName: matchedSensor?.display_name || meta.sensorName || 'Sensor',
                            deviceType: matchedSensor?.device_type || meta.deviceType || 'smoke',
                            floorName: matchedSensor?.floor_name || meta.floorName || 'Unassigned Floor',
                            batteryPercent: matchedSensor?.battery_percent ?? meta.batteryPercent ?? 100,
                            panelName: targetPanel?.panel_name || meta.panelName || 'Panel',
                            panelUid: targetPanel?.panel_uid || meta.panelUid || n.panel_uid || '',
                          });
                          setSensorDetailReturnScreen('FD-32');
                          if (targetPanelOffline) {
                            // Strictly read-only Sensor Details while panel is offline; Back returns to FD-32
                            setSensorDetailReadOnly(true);
                            setScreenId('FD-25');
                          } else {
                            setSensorDetailReadOnly(false);
                            if (n.target_screen === 'FD-23' && (!matchedSensor || matchedSensor.is_unnamed)) {
                              setSetupDeviceName(matchedSensor?.display_name || '');
                              setSetupFloorName(matchedSensor?.floor_name || meta.floorName || '1st Floor');
                              setSetupDeviceType(matchedSensor?.device_type || meta.deviceType || 'smoke');
                              setScreenId('FD-23');
                            } else {
                              setScreenId('FD-25');
                            }
                          }
                          return;
                        }

                        if (n.target_screen === 'FD-19' && targetPanelOffline) {
                          setSensorDetailReturnScreen('FD-32');
                          setScreenId('FD-13');
                          return;
                        }

                        if (n.target_screen) {
                          setScreenId(n.target_screen);
                        }
                      }}
                      style={{
                        borderRadius: 16,
                        backgroundColor: isRead ? C.softBg : C.white,
                        borderWidth: isRead ? 1.2 : 2,
                        borderColor: isRead ? C.border : toneCol,
                        padding: 14,
                        marginBottom: 10,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 6,
                          gap: 8,
                        }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                          {!isRead && (
                            <View
                              style={{
                                width: 9,
                                height: 9,
                                borderRadius: 4.5,
                                backgroundColor: toneCol,
                              }}
                            />
                          )}
                          <AlertShepherdLogo size={18} />
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: isRead ? C.muted : toneCol }}>
                            {isRead ? 'READ' : 'UNREAD'}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: C.muted }}>
                          {n.created_pkt || ''}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 14.5, fontWeight: isRead ? '700' : '900', color: isRead ? C.ink : toneCol }}>
                        {n.title}
                      </Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, marginTop: 3, lineHeight: 18 }}>
                        {n.body}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
              {notifHasMore && (
                <View style={{ marginTop: 6, marginBottom: 10 }}>
                  <ASButton
                    label={notifLoadingMore ? 'Loading older notifications…' : 'Load Older Notifications'}
                    tone="softBlue"
                    height={46}
                    loading={notifLoadingMore}
                    onPress={() => loadNotificationsPage(notifTab, pagedNotifs.length, true)}
                  />
                </View>
              )}
            </View>
            );
          })()}

          {/* ================================================================
              FD-33: HISTORY (Real SQL History Events, No Sensor Offline) (US-32)
             ================================================================ */}
          {screenId === 'FD-33' && (
            <View>
              {renderTopBar('History', () =>
                setScreenId(historyReturnScreen || 'FD-32')
              )}

              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                {['All', 'Fire', 'Battery', 'Tests'].map((tab) => (
                  <ASChip
                    key={tab}
                    label={tab}
                    active={historyFilter === tab}
                    onPress={() => setHistoryFilter(tab)}
                    style={{ flex: 1 }}
                  />
                ))}
              </View>

              {(() => {
                const sourceHistory = pagedHistory.length > 0 ? pagedHistory : history;
                const validEvents = sourceHistory
                  .filter(
                    (h) =>
                      h.event_type !== 'sensor_offline' &&
                      h.event_type !== 'sensor_online'
                  )
                  .map((h) => {
                    const isFire =
                      h.event_type === 'fire_alarm' || h.event_type === 'siren_silenced';
                    const isTest = h.event_type === 'self_test';
                    const isBatt = String(h.title || '').toLowerCase().includes('battery');
                    const isOffline = h.event_type === 'panel_offline';
                    return {
                      id: h.id,
                      cat: isFire ? 'Fire' : isBatt ? 'Battery' : isTest ? 'Tests' : 'All',
                      icon:
                        h.event_type === 'fire_alarm'
                          ? '🔥'
                          : h.event_type === 'siren_silenced'
                          ? '🔕'
                          : isBatt
                          ? '⚠️'
                          : isOffline
                          ? '📡'
                          : isTest
                          ? '✓'
                          : '◎',
                      bg:
                        h.event_type === 'fire_alarm' || isOffline
                          ? C.redSoft
                          : h.event_type === 'siren_silenced' || isTest
                          ? C.greenSoft
                          : isBatt
                          ? C.amberSoft
                          : C.blueSoft,
                      title: h.title,
                      sub: h.location_text || activePanel?.panel_name || '',
                      time: h.duration_text || h.created_pkt || '',
                    };
                  })
                  .filter((ev) => historyFilter === 'All' || ev.cat === historyFilter);

                if (validEvents.length === 0) {
                  return (
                    <View
                      style={{
                        borderRadius: 16,
                        backgroundColor: C.softBg,
                        borderWidth: 1.4,
                        borderColor: C.border,
                        padding: 28,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>
                        No History Events Yet
                      </Text>
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, marginTop: 4 }}>
                        Events appear here automatically as you pair panels, devices, or run tests.
                      </Text>
                    </View>
                  );
                }

                return validEvents.map((ev) => (
                  <View
                    key={ev.id}
                    style={{
                      borderRadius: 16,
                      backgroundColor: C.white,
                      borderWidth: 1.4,
                      borderColor: C.border,
                      padding: 14,
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 12,
                      marginBottom: 10,
                    }}
                  >
                    <View
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 21,
                        backgroundColor: ev.bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginTop: 2,
                      }}
                    >
                      <Text style={{ fontSize: 17, fontWeight: '900' }}>{ev.icon}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '800',
                          color: C.ink,
                          lineHeight: 20,
                        }}
                      >
                        {ev.title}
                      </Text>
                      {ev.sub ? (
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '600',
                            color: C.sub,
                            marginTop: 3,
                            lineHeight: 17,
                          }}
                        >
                          {ev.sub}
                        </Text>
                      ) : null}
                      {ev.time ? (
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            alignSelf: 'flex-start',
                            backgroundColor: C.softBg,
                            borderRadius: 8,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            marginTop: 7,
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: '700', color: C.muted }}>
                            🕒 {ev.time}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                ));
              })()}
              {historyHasMore && (
                <View style={{ marginTop: 6, marginBottom: 10 }}>
                  <ASButton
                    label={historyLoadingMore ? 'Loading older history…' : `Load Older History (${pagedHistory.length}/${historyTotalCount})`}
                    tone="softBlue"
                    height={46}
                    loading={historyLoadingMore}
                    onPress={() => loadHistoryPage(pagedHistory.length, true)}
                  />
                </View>
              )}
            </View>
          )}

          {/* ================================================================
              FD-34: PROFILE & SETTINGS (US-33)
             ================================================================ */}
          {screenId === 'FD-34' && (
            <View>
              {renderTopBar('Profile & Settings', () =>
                setScreenId(panels.length > 0 ? 'FD-15' : 'FD-08')
              )}

              <View
                style={{
                  borderRadius: 18,
                  backgroundColor: C.softBg,
                  borderWidth: 1.4,
                  borderColor: C.border,
                  padding: 15,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: C.blueSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Text style={{ fontSize: 22 }}>👤</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={{ fontSize: 17, fontWeight: '900', color: C.ink, flex: 1 }}
                    >
                      {user?.full_name || profName || 'Homeowner'}
                    </Text>
                    <View style={{ flexShrink: 0 }}>
                      <ASBadge
                        label={currentDeviceRole === 'guest' ? 'Guest' : 'Primary (Owner)'}
                        tone={currentDeviceRole === 'guest' ? 'amber' : 'blue'}
                      />
                    </View>
                  </View>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="tail"
                    style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, marginTop: 4 }}
                  >
                    {user?.email || profEmail}
                    {user?.city || profCity ? ` • ${user?.city || profCity}` : ''}
                  </Text>
                </View>
              </View>

              {[
                {
                  icon: '👤',
                  label: 'Edit Profile & Phones',
                  right: '',
                  target: 'FD-35',
                },
                {
                  icon: '🔒',
                  label: 'Change Password',
                  right: '',
                  target: 'FD-36',
                },
                {
                  icon: '📱',
                  label: 'Users & Access (Per-Panel)',
                  right: `${panelMembers.length || 1} ${(panelMembers.length || 1) === 1 ? 'User' : 'Users'}`,
                  target: 'FD-37',
                },
                {
                  icon: '🕒',
                  label: 'Event History & Logs',
                  right: '',
                  onPress: () => {
                    setHistoryReturnScreen('FD-34');
                    setScreenId('FD-33');
                  },
                },
                {
                  icon: '🔔',
                  label: 'Permissions & Sound',
                  right: `${[perms.camera, perms.location, perms.notifications].filter(Boolean).length}/3 Allowed`,
                  target: 'FD-39',
                },
                {
                  icon: '🛡️',
                  label: 'Help, Privacy & Terms',
                  right: '',
                  target: 'FD-42',
                },
                {
                  icon: '🗑️',
                  label: 'Delete Account',
                  right: '',
                  color: C.red,
                  target: 'FD-40',
                },
              ].map((row) => (
                <TouchableOpacity
                  key={row.label}
                  onPress={() => (row.onPress ? row.onPress() : setScreenId(row.target))}
                  style={styles.menuRowCard}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 11,
                      flex: 1,
                      minWidth: 0,
                      paddingRight: 8,
                    }}
                  >
                    <Text style={{ fontSize: 18, flexShrink: 0 }}>{row.icon}</Text>
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={{
                        fontSize: 14.5,
                        fontWeight: '800',
                        color: row.color || C.ink,
                        flex: 1,
                      }}
                    >
                      {row.label}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {row.right ? (
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: C.sub }}>
                        {row.right}
                      </Text>
                    ) : null}
                    <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
                  </View>
                </TouchableOpacity>
              ))}

              <ASButton
                label="Log Out"
                tone="softRed"
                style={{ marginTop: 20 }}
                onPress={() => setScreenId('FD-41')}
              />
            </View>
          )}

          {/* ================================================================
              FD-35: EDIT PROFILE & PHONES (+ CITY, ONLY 2 PHONES) (US-33)
             ================================================================ */}
          {screenId === 'FD-35' && (
            <View>
              {renderTopBar('Edit Profile', () => setScreenId('FD-34'))}

              <ASField
                label="Full Name"
                required
                maxLength={20}
                value={profName}
                onChangeText={setProfName}
                error={Boolean(profName.trim() && validateFullNameClient(profName))}
                height={44}
              />
              <ASField label="Email" value={profEmail} readOnly height={44} />
              <ASField
                label="Primary Phone Number"
                required
                value={profPhone1}
                onChangeText={setProfPhone1}
                keyboardType="phone-pad"
                error={Boolean(profPhone1.trim() && validatePkPhoneClient(profPhone1, true))}
                focus
                height={44}
              />
              <ASField
                label="Secondary Phone Number"
                optional
                value={profPhone2}
                onChangeText={setProfPhone2}
                keyboardType="phone-pad"
                error={Boolean(profPhone2.trim() && validatePkPhoneClient(profPhone2, false))}
                height={44}
              />
              <ASField
                label="Street Address"
                optional
                value={profStreet}
                onChangeText={setProfStreet}
                error={Boolean(profStreet.trim() && hasEmojiClient(profStreet))}
                height={44}
              />
              <ASField
                label="City"
                optional
                value={profCity}
                onChangeText={setProfCity}
                error={Boolean(profCity.trim() && hasEmojiClient(profCity))}
                height={44}
              />

              <ASButton
                label="Save Changes"
                tone="blue"
                style={{ marginTop: 18 }}
                disabled={!profName.trim() || !profPhone1.trim()}
                onPress={async () => {
                  const nErr = validateFullNameClient(profName);
                  if (nErr) { showToast(nErr, 'danger'); return; }
                  const p1Err = validatePkPhoneClient(profPhone1, true);
                  if (p1Err) { showToast(p1Err, 'danger'); return; }
                  const p2Err = validatePkPhoneClient(profPhone2, false);
                  if (p2Err) { showToast(p2Err, 'danger'); return; }
                  if (profPhone2.trim() && normalizePkPhoneClient(profPhone1) === normalizePkPhoneClient(profPhone2)) {
                    showToast('Secondary phone cannot be the same as Primary phone', 'danger');
                    return;
                  }
                  if (hasEmojiClient(profStreet) || hasEmojiClient(profCity)) {
                    showToast('Address and City cannot contain emojis', 'danger');
                    return;
                  }
                  try {
                    await apiRequest('/user/profile', 'PUT', {
                      userId: currentUserId,
                      full_name: profName.trim(),
                      primary_phone: profPhone1.trim(),
                      secondary_phone: profPhone2.trim(),
                      street_address: profStreet.trim(),
                      city: profCity.trim(),
                    });
                    showToast('Profile & phone numbers saved');
                    setScreenId('FD-34');
                  } catch {}
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-36: CHANGE PASSWORD (REAL-TIME CHECKLIST & VALIDATION) (US-33)
             ================================================================ */}
          {screenId === 'FD-36' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Change Password', () => setScreenId('FD-34'))}

                <ASField
                  label="Current Password"
                  required
                  value={currPass}
                  onChangeText={setCurrPass}
                  placeholder="Enter your current password"
                  secureTextEntry={!showCurrPass}
                  rightText={showCurrPass ? 'Hide' : 'Show'}
                  onRightPress={() => setShowCurrPass(!showCurrPass)}
                  autoCapitalize="none"
                />
                <ASField
                  label="New Password"
                  required
                  value={newPass}
                  onChangeText={setNewPass}
                  placeholder="Minimum 8 characters (no spaces)"
                  secureTextEntry={!showNewPass}
                  rightText={showNewPass ? 'Hide' : 'Show'}
                  onRightPress={() => setShowNewPass(!showNewPass)}
                  autoCapitalize="none"
                  error={Boolean(newPass && /\s/.test(newPass))}
                  focus
                />
                <ASField
                  label="Confirm New Password"
                  required
                  value={confPass}
                  onChangeText={setConfPass}
                  placeholder="Re-enter new password"
                  secureTextEntry={!showConfPass}
                  rightText={showConfPass ? 'Hide' : 'Show'}
                  onRightPress={() => setShowConfPass(!showConfPass)}
                  autoCapitalize="none"
                  error={Boolean(confPass && newPass !== confPass)}
                />

                {/* Real-Time Password Security Checklist */}
                <View
                  style={{
                    borderRadius: 16,
                    backgroundColor: C.softBg,
                    borderWidth: 1.3,
                    borderColor: C.border,
                    padding: 14,
                    marginTop: 8,
                    gap: 8,
                  }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: C.ink, marginBottom: 2 }}>
                    Password Requirements
                  </Text>
                  {[
                    {
                      ok: newPass.length >= 8 && !/\s/.test(newPass),
                      text: 'At least 8 characters long (no spaces)',
                    },
                    {
                      ok: /[A-Za-z]/.test(newPass) && /[0-9]/.test(newPass),
                      text: 'Contains both letters and numbers',
                    },
                    {
                      ok: Boolean(newPass && currPass && newPass !== currPass),
                      text: 'Different from your current password',
                    },
                    {
                      ok: Boolean(newPass && confPass && newPass === confPass),
                      text: 'Confirm password matches new password',
                    },
                  ].map((req, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: '900',
                          color: req.ok ? C.green : C.muted,
                        }}
                      >
                        {req.ok ? '✓' : '○'}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: req.ok ? '800' : '600',
                          color: req.ok ? C.green : C.sub,
                        }}
                      >
                        {req.text}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <ASButton
                label={loading ? 'Updating Password…' : 'Update Password'}
                tone="blue"
                loading={loading}
                disabled={
                  !currPass ||
                  newPass.length < 8 ||
                  /\s/.test(newPass) ||
                  !(/[A-Za-z]/.test(newPass) && /[0-9]/.test(newPass)) ||
                  newPass === currPass ||
                  newPass !== confPass
                }
                onPress={async () => {
                  try {
                    await apiRequest('/auth/change-password', 'POST', {
                      userId: currentUserId,
                      currentPassword: currPass,
                      newPassword: newPass,
                    });
                    setCurrPass('');
                    setNewPass('');
                    setConfPass('');
                    showToast('Password updated successfully!');
                    setScreenId('FD-34');
                  } catch {}
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-37: USERS & ACCESS (PER-PANEL PRIMARY & GUEST ONLY) (US-34)
             ================================================================ */}
          {screenId === 'FD-37' && (
            <View>
              {renderTopBar('Panel Users & Access', () => setScreenId('FD-34'))}

              {/* Panel Selector Chips so the user can view/manage access separately for each Panel */}
              {panels.length > 0 && (
                <View style={{ marginBottom: 14 }}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: C.sub, marginBottom: 6 }}>
                    Select Panel (Each panel has its own Primary Owner & Guest users)
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8 }}
                  >
                    {panels.map((p) => {
                      const isSel = activePanel && activePanel.id === p.id;
                      const roleShort = p.my_role === 'primary' ? 'Primary' : 'Guest';
                      return (
                        <ASChip
                          key={p.id}
                          label={`${p.panel_name} (${p.panel_uid}) • ${roleShort}`}
                          active={Boolean(isSel)}
                          onPress={() => setSelectedPanelId(p.id)}
                        />
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <View
                style={{
                  borderRadius: 16,
                  backgroundColor: C.blueSoft,
                  borderWidth: 1.4,
                  borderColor: C.blueBorder,
                  padding: 14,
                  marginBottom: 14,
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.blue }}>
                  Primary (Panel Owner): Full Control
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.ink, marginTop: 2 }}>
                  Owns this panel, adds/removes Guest users, manages sensors & floors, runs self-tests, and silences sirens.
                </Text>
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.amber, marginTop: 8 }}>
                  Guest (View-Only): View Status & Alerts Only
                </Text>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.ink, marginTop: 2 }}>
                  Receives fire alarms & panel status alerts and can check sensor status/battery. Cannot add, edit, or delete devices.
                </Text>
              </View>

              {/* Add Guest User to Selected Panel (Only Primary Owner of this Panel) */}
              {activePanel && currentDeviceRole === 'primary' && (
                <View
                  style={{
                    borderRadius: 18,
                    backgroundColor: C.white,
                    borderWidth: 1.6,
                    borderColor: C.blueBorder,
                    padding: 14,
                    marginBottom: 16,
                  }}
                >
                  <Text style={{ fontSize: 14.5, fontWeight: '900', color: C.ink, marginBottom: 4 }}>
                    Invite Guest to {activePanel.panel_name} ({activePanel.panel_uid})
                  </Text>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginBottom: 10 }}>
                    Guests get view-only access & real-time fire alerts for this panel
                  </Text>

                  <ASField
                    label="Guest Email (Registered or Invited Gmail)"
                    required
                    value={inviteEmail}
                    onChangeText={setInviteEmail}
                    placeholder="e.g. family.member@gmail.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    error={Boolean(inviteEmail.trim() && validateEmailClient(inviteEmail))}
                    height={42}
                  />
                  <ASField
                    label="Guest Name"
                    optional
                    value={inviteName}
                    onChangeText={setInviteName}
                    placeholder="e.g. Ali / Sara"
                    height={42}
                  />

                  <ASButton
                    label={`+ Add Guest User to ${activePanel.panel_name}`}
                    tone="blue"
                    height={46}
                    fontSize={14}
                    loading={loading}
                    onPress={async () => {
                      const eErr = validateEmailClient(inviteEmail);
                      if (eErr) {
                        showToast(eErr, 'danger');
                        return;
                      }
                      try {
                        await apiRequest(`/panels/${activePanel.id}/members`, 'POST', {
                          userId: currentUserId,
                          email: inviteEmail.trim(),
                          name: inviteName.trim(),
                          accessRole: 'guest',
                        });
                        showToast(
                          `${inviteEmail.trim()} added to ${activePanel.panel_name} as GUEST`
                        );
                        setInviteEmail('');
                        setInviteName('');
                      } catch {}
                    }}
                  />
                </View>
              )}

              <Text style={{ fontSize: 14, fontWeight: '900', color: C.ink, marginBottom: 10 }}>
                {activePanel
                  ? `Users Linked to ${activePanel.panel_name} (${activePanel.panel_uid}) (${panelMembers.length})`
                  : 'Panel Users (0)'}
              </Text>

              {panelMembers.map((mem) => {
                const isPri = mem.access_role === 'primary';
                const canManage = currentDeviceRole === 'primary' && !isPri;
                return (
                  <View
                    key={mem.id}
                    style={{
                      borderRadius: 18,
                      backgroundColor: C.white,
                      borderWidth: isPri ? 2 : 1.4,
                      borderColor: isPri ? C.blue : C.border,
                      padding: 14,
                      marginBottom: 12,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: canManage ? 12 : 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                        <View
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 18,
                            backgroundColor: isPri ? C.blueSoft : C.amberSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 16 }}>👤</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '900', color: C.ink }}>
                            {mem.member_name}
                            {mem.is_self ? ' (You)' : ''}
                          </Text>
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                            {mem.member_email}
                            {mem.member_phone ? ` • ${mem.member_phone}` : ''}
                          </Text>
                        </View>
                      </View>
                      <ASBadge
                        label={isPri ? 'Primary (Owner)' : 'Guest (View-Only)'}
                        tone={isPri ? 'blue' : 'amber'}
                      />
                    </View>

                    {canManage && activePanel && (
                      <TouchableOpacity
                        onPress={async () => {
                          try {
                            await apiRequest(
                              `/panels/${activePanel.id}/members/${mem.id}`,
                              'DELETE',
                              {
                                userId: currentUserId,
                              }
                            );
                            showToast(`${mem.member_name} removed from ${activePanel.panel_name}`);
                          } catch {}
                        }}
                        style={{
                          height: 38,
                          borderRadius: 12,
                          backgroundColor: C.redSoft,
                          borderWidth: 1.4,
                          borderColor: C.redBorder,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: C.red }}>
                          Remove Guest Access
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* ================================================================
              FD-38: GUEST MODE (VIEW-ONLY SCREEN) (US-34)
             ================================================================ */}
          {screenId === 'FD-38' && renderFloorWisePanelView({ guest: true })}

          {/* ================================================================
              FD-39: PERMISSIONS, ALERT SOUND & DND CHECK (REAL-TIME SWITCHES & SIREN) (US-33)
             ================================================================ */}
          {screenId === 'FD-39' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Permissions & Sound', () => {
                  if (sirenPlaying) triggerMobileSiren(false);
                  setScreenId('FD-34');
                })}
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: C.sub, marginBottom: 12 }}>
                  Manage live app permissions & test your emergency fire alarm siren
                </Text>

                {[
                  {
                    key: 'camera',
                    icon: '📷',
                    title: 'Camera Permission',
                    sub: perms.camera
                      ? 'Allowed • Ready to scan Panel QR code'
                      : 'Off • Will ask permission before scanning QR',
                    enabled: Boolean(perms.camera),
                    bg: C.blueSoft,
                  },
                  {
                    key: 'location',
                    icon: '📍',
                    title: 'Location Permission',
                    sub: perms.location
                      ? 'Allowed • GPS street address pin active'
                      : 'Off • Tap switch to allow GPS location',
                    enabled: Boolean(perms.location),
                    bg: C.greenSoft,
                  },
                  {
                    key: 'notifications',
                    icon: '🔔',
                    title: 'Notifications & Fire Alerts',
                    sub: perms.notifications
                      ? 'Allowed • Push alerts, siren on Silent/DND & 24/7 background alerts'
                      : 'Off • Tap switch to allow all fire alarm notifications',
                    enabled: Boolean(perms.notifications),
                    bg: C.redSoft,
                  },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    activeOpacity={0.85}
                    onPress={() => setPermissionToggle(item.key, !item.enabled)}
                    style={{
                      borderRadius: 16,
                      backgroundColor: item.enabled ? C.greenSoft : C.white,
                      borderWidth: 1.5,
                      borderColor: item.enabled ? C.greenBorder : C.border,
                      padding: 13,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 10,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1, paddingRight: 8 }}>
                      <View
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: item.bg,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ fontSize: 18 }}>{item.icon}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14.5, fontWeight: '900', color: C.ink }}>
                          {item.title}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: C.sub, marginTop: 2 }}>
                          {item.sub}
                        </Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Switch
                        value={item.enabled}
                        onValueChange={(val) => setPermissionToggle(item.key, val)}
                        trackColor={{ false: C.borderStrong, true: C.green }}
                        thumbColor={C.white}
                      />
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '800',
                          color: item.enabled ? C.green : C.muted,
                          marginTop: 2,
                        }}
                      >
                        {item.enabled ? 'Allowed' : 'Off'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}

                <ASButton
                  label={
                    sirenPlaying
                      ? '🔊 Stop Test Alarm Sound'
                      : '🔊 Play Test Alarm Sound'
                  }
                  tone={sirenPlaying ? 'red' : 'softBlue'}
                  style={{ marginTop: 4 }}
                  onPress={() => {
                    if (sirenPlaying) {
                      triggerMobileSiren(false);
                      showToast('Test alarm siren stopped');
                    } else {
                      triggerMobileSiren(true);
                      showToast('Playing emergency fire alarm siren');
                    }
                  }}
                />
                {Platform.OS === 'android' && (
                  <ASButton
                    label="⚙️ Open Phone Notification & DND Settings"
                    tone="outline"
                    height={46}
                    fontSize={13.5}
                    style={{ marginTop: 10 }}
                    onPress={async () => {
                      try {
                        await Linking.openSettings();
                      } catch {
                        showToast('Open Android Settings > Apps > Alert Shepherd > Notifications', 'danger');
                      }
                    }}
                  />
                )}
              </View>

              <ASButton
                label="Done"
                tone="blue"
                style={{ marginTop: 14 }}
                onPress={() => {
                  if (sirenPlaying) triggerMobileSiren(false);
                  setScreenId('FD-34');
                }}
              />
            </View>
          )}

          {/* ================================================================
              FD-42: HELP, PRIVACY & TERMS (REAL-TIME INTERACTIVE CENTER)
             ================================================================ */}
          {screenId === 'FD-42' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Help, Privacy & Terms', () => setScreenId('FD-34'))}

                {/* Interactive Tab Switcher (equal-width segmented tabs, single-line labels) */}
                <View
                  style={{
                    flexDirection: 'row',
                    backgroundColor: C.cardAlt,
                    borderRadius: 14,
                    borderWidth: 1.2,
                    borderColor: C.border,
                    padding: 4,
                    gap: 4,
                    marginBottom: 14,
                  }}
                >
                  {[
                    { id: 'faq', label: 'Help & FAQs' },
                    { id: 'privacy', label: 'Privacy' },
                    { id: 'terms', label: 'Terms' },
                  ].map((tb) => {
                    const isActive = helpTab === tb.id;
                    return (
                      <TouchableOpacity
                        key={tb.id}
                        activeOpacity={0.8}
                        onPress={() => setHelpTab(tb.id)}
                        style={{
                          flex: 1,
                          height: 38,
                          borderRadius: 10,
                          backgroundColor: isActive ? C.white : 'transparent',
                          borderWidth: isActive ? 1.5 : 0,
                          borderColor: isActive ? C.blue : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingHorizontal: 4,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.85}
                          style={{
                            fontSize: 12.5,
                            fontWeight: '800',
                            color: isActive ? C.blue : C.sub,
                          }}
                        >
                          {tb.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {helpTab === 'faq' && (
                  <View>
                    {[
                      {
                        q: '1. How do I pair my Alert Shepherd Fire Alarm Panel?',
                        a: 'Power on your hardware panel and connect it to home Wi-Fi. Tap "+ Add Alert Shepherd" on the Home screen and scan the QR code on the panel (e.g. ASPNL000001). Once the physical panel is connected to the server, the 60s pairing screen automatically confirms pairing.',
                      },
                      {
                        q: '2. How do I pair wireless RF Smoke, Gas, or Call Point sensors?',
                        a: 'Open your panel and tap "+ Add Sensor / Call Point". The server sends ENTER_PAIRING_MODE to your panel for 60 seconds. Press the physical button on your RF sensor (addresses 0x01 to 0xFE) — the app will immediately detect the sensor and let you assign its Floor and Room Name.',
                      },
                      {
                        q: '3. What does the Panel Red LED blinking every 10 seconds mean?',
                        a: 'If your panel loses home Wi-Fi or internet connection, its red LED blinks every 10 seconds and all linked family phones receive an instant Panel Offline alert. Local RF sensors and the local panel siren continue protecting your home even while Wi-Fi is offline.',
                      },
                      {
                        q: '4. How do Primary and Guest user roles work?',
                        a: '• Primary (Owner): Full control over panel, sensors, floors, self-tests, siren silencing, and inviting/removing Guest users.\n• Guest: View-only access to monitor panel/sensor status, battery levels, and receive instant emergency fire alerts.',
                      },
                      {
                        q: '5. How do I review or turn off Camera / Location / Notification permissions?',
                        a: 'Go to Profile & Settings -> "Alert Sound & DND Check". Turn Camera, Location, Notifications, Silent/DND Override or Background Alerts ON or OFF right inside the app. Turning a switch ON shows the system "Allow" popup; turning it OFF stops the app from using it.',
                      },
                    ].map((faq, idx) => {
                      const isOpen = openFaqIdx === idx;
                      return (
                        <TouchableOpacity
                          key={idx}
                          activeOpacity={0.85}
                          onPress={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                          style={{
                            borderRadius: 16,
                            backgroundColor: C.white,
                            borderWidth: 1.4,
                            borderColor: isOpen ? C.blueBorder : C.border,
                            padding: 14,
                            marginBottom: 10,
                          }}
                        >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <Text style={{ fontSize: 13.5, fontWeight: '900', color: C.ink, flex: 1 }}>
                              {faq.q}
                            </Text>
                            <Text style={{ fontSize: 16, fontWeight: '900', color: C.blue }}>
                              {isOpen ? '−' : '+'}
                            </Text>
                          </View>
                          {isOpen && (
                            <Text style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, marginTop: 8, lineHeight: 18 }}>
                              {faq.a}
                            </Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {helpTab === 'privacy' && (
                  <View
                    style={{
                      borderRadius: 16,
                      backgroundColor: C.white,
                      borderWidth: 1.4,
                      borderColor: C.border,
                      padding: 16,
                      gap: 10,
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '900', color: C.ink }}>
                      Privacy & Data Protection Policy
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, lineHeight: 19 }}>
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Camera Data:</Text> Your camera is used strictly on-device to scan the QR code on your Alert Shepherd panel. No camera images or video are ever uploaded or stored.{'\n\n'}
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Location & Address Data:</Text> Your panel street address and GPS coordinates are stored solely so the 24/7 Central Monitoring Console can verify and dispatch emergency responders during a confirmed fire incident.{'\n\n'}
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Read-Only Admin Protection:</Text> Central Monitoring Operators have strictly read-only visibility into your panel and sensor layout during monitoring and cannot modify or delete your household devices.{'\n\n'}
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Account Deletion:</Text> Deleting your account immediately unlinks your panels, revokes all device tokens, and purges personal app sessions.
                    </Text>
                  </View>
                )}

                {helpTab === 'terms' && (
                  <View
                    style={{
                      borderRadius: 16,
                      backgroundColor: C.white,
                      borderWidth: 1.4,
                      borderColor: C.border,
                      padding: 16,
                      gap: 10,
                    }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: '900', color: C.ink }}>
                      Terms of Service & Emergency SLA
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: C.sub, lineHeight: 19 }}>
                      • <Text style={{ fontWeight: '800', color: C.ink }}>24/7 Telemetry & Alerts:</Text> Keep your Alert Shepherd panel connected to AC power and home Wi-Fi for continuous cloud telemetry and multi-phone alerts.{'\n\n'}
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Routine Self-Tests:</Text> We recommend running the in-app System Self-Test monthly to verify sensor batteries (2.6V–3.3V) and RF connectivity.{'\n\n'}
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Siren Silencing:</Text> Silencing the local panel siren from the mobile app mutes the physical buzzer while keeping the monitoring incident open until verified safe.{'\n\n'}
                      • <Text style={{ fontWeight: '800', color: C.ink }}>Immutable Audit Trail:</Text> All alarm events, operator actions, and user role changes are recorded in a tamper-proof SQL audit log.
                    </Text>
                  </View>
                )}
              </View>

              <ASButton
                label="Back to Profile & Settings"
                tone="blue"
                style={{ marginTop: 14 }}
                onPress={() => setScreenId('FD-34')}
              />
            </View>
          )}

          {/* ================================================================
              FD-40: DELETE ACCOUNT (CONFIRM WITH PASSWORD) (US-33)
             ================================================================ */}
          {screenId === 'FD-40' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              <View>
                {renderTopBar('Delete Account', () => setScreenId('FD-34'))}
                <View style={{ alignItems: 'center', marginVertical: 16 }}>
                  <View style={[styles.heroOuter, { backgroundColor: C.redSoft }]}>
                    <View style={styles.heroInner}>
                      <Text style={{ fontSize: 32 }}>🗑️</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 23, fontWeight: '900', color: C.ink, marginTop: 18 }}>
                    Delete your account?
                  </Text>
                  <Text
                    style={{
                      fontSize: 13.5,
                      fontWeight: '600',
                      color: C.sub,
                      textAlign: 'center',
                      marginTop: 8,
                    }}
                  >
                    All panels, floors & devices will be unlinked and all connected family phones
                    will be logged out.
                  </Text>
                </View>

                <ASField
                  label="Enter Password to Confirm"
                  value={deletePassInput}
                  onChangeText={setDeletePassInput}
                  placeholder="Enter your password"
                  secureTextEntry
                  autoCapitalize="none"
                  error
                />
              </View>

              <View style={{ gap: 10 }}>
                <ASButton
                  label="Delete My Account"
                  tone="red"
                  disabled={!deletePassInput.trim()}
                  onPress={async () => {
                    try {
                      await apiRequest('/user/account', 'DELETE', {
                        userId: currentUserId,
                        password: deletePassInput,
                      });
                      setDeletePassInput('');
                      const tok = registeredPushTokenRef.current;
                      registeredPushTokenRef.current = '';
                      await logoutSession(tok);
                      showToast('Account deleted');
                      setScreenId('FD-03');
                    } catch {}
                  }}
                />
                <ASButton
                  label="Cancel"
                  tone="outline"
                  height={50}
                  onPress={() => setScreenId('FD-34')}
                />
              </View>
            </View>
          )}

          {/* ================================================================
              FD-41: LOG OUT (CONFIRM) (US-33)
             ================================================================ */}
          {screenId === 'FD-41' && (
            <View style={[styles.betweenScreenFull, { minHeight: safeMinHeight }]}>
              {renderTopBar('Profile & Settings', () => setScreenId('FD-34'))}
              <View style={styles.bottomSheetCard}>
                <View style={styles.sheetHandle} />
                <Text
                  style={{
                    fontSize: 22,
                    fontWeight: '900',
                    color: C.ink,
                    textAlign: 'center',
                    marginTop: 8,
                  }}
                >
                  Log out on this phone?
                </Text>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '600',
                    color: C.sub,
                    textAlign: 'center',
                    marginVertical: 12,
                  }}
                >
                  Other connected phones will keep getting alerts
                </Text>
                <View style={{ gap: 10, marginTop: 8 }}>
                  <ASButton
                    label="Log Out"
                    tone="red"
                    onPress={async () => {
                      const tok = registeredPushTokenRef.current;
                      registeredPushTokenRef.current = '';
                      await logoutSession(tok);
                      showToast('Logged out on this phone');
                      setScreenId('FD-03');
                    }}
                  />
                  <ASButton
                    label="Cancel"
                    tone="outline"
                    height={50}
                    onPress={() => setScreenId('FD-34')}
                  />
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Native Mobile Fire Alarm Siren Audio & Vibration Synthesizer */}
      <NativeSirenAudioPlayer
        playTriggerId={sirenTriggerId}
        playing={sirenPlaying}
        onFinished={() => setSirenPlaying(false)}
      />

      {/* Toast Feedback Banner */}
      {toast && (
        <View
          pointerEvents="none"
          style={[
            styles.toastBox,
            {
              bottom: bottomInset + 76,
              backgroundColor: toast.tone === 'danger' ? C.red : C.green,
            },
          ]}
        >
          <Text
            numberOfLines={2}
            style={{ color: C.white, fontSize: 13, fontWeight: '800', textAlign: 'center' }}
          >
            {toast.tone === 'danger' ? '⚠ ' : '✓ '}
            {toast.message}
          </Text>
        </View>
      )}

      {/* Modal: Help, Privacy & Terms */}
      <Modal visible={showHelpModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: C.ink, marginBottom: 8 }}>
              Alert Shepherd — Help, Privacy & Terms
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: C.sub, lineHeight: 20 }}>
              • 24/7 Smart Fire & Gas Protection for Homes & Offices.{'\n'}
              • Panel red LED blinks every 10 seconds when disconnected from Wi-Fi.{'\n'}
              • Primary (Admin) users have full add/edit control; Guest users have view-only access.{'\n'}
              • Emergency support: support@alertshepherd.pk
            </Text>
            <ASButton
              label="Close"
              tone="blue"
              height={48}
              style={{ marginTop: 16 }}
              onPress={() => setShowHelpModal(false)}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
    </KeyboardFocusContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pushBanner: {
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  scrollContent: {
    flexGrow: 1,
  },
  responsiveInner: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    flexGrow: 1,
  },
  centerScreenFull: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  betweenScreenFull: {
    flex: 1,
    justifyContent: 'space-between',
  },
  homeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    marginTop: 4,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    marginTop: 2,
  },
  heroOuter: {
    width: 148,
    height: 148,
    borderRadius: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInner: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 18,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: 14,
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.borderStrong,
    textAlign: 'center',
    fontSize: 21,
    fontWeight: '900',
    color: C.ink,
  },
  timerCircleOuter: {
    width: 204,
    height: 204,
    borderRadius: 102,
    backgroundColor: C.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  timerCircleRing: {
    width: 164,
    height: 164,
    borderRadius: 82,
    backgroundColor: C.white,
    borderWidth: 6,
    borderColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetCard: {
    borderRadius: 26,
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.borderStrong,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  sheetHandle: {
    width: 50,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: C.borderStrong,
    alignSelf: 'center',
    marginBottom: 10,
  },
  menuRowCard: {
    height: 56,
    borderRadius: 16,
    backgroundColor: C.white,
    borderWidth: 1.4,
    borderColor: C.border,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  toastBox: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    zIndex: 999,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 22,
    backgroundColor: C.white,
    padding: 18,
  },
});
