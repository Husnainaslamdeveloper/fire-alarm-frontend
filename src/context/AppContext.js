// ============================================================================
// Smart Fire Alarm System — Live Application & Telemetry Context
// Connects React Native (Expo Go Android/iOS, Tablet, Web) to Node.js + SQL Backend
// ============================================================================

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { Platform, NativeModules } from 'react-native';
import Constants from 'expo-constants';

const SESSION_FILENAME = 'alert_shepherd_session.json';
const WEB_SESSION_KEY = 'alert_shepherd_session_v1';

async function loadSavedSession() {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(WEB_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    }
    const fsMod = require('expo-file-system');
    if (fsMod.File && fsMod.Paths) {
      const sessionFile = new fsMod.File(fsMod.Paths.document, SESSION_FILENAME);
      if (!sessionFile.exists) return null;
      const raw = await sessionFile.text();
      return raw ? JSON.parse(raw) : null;
    }
    if (fsMod.documentDirectory && fsMod.readAsStringAsync) {
      const filePath = `${fsMod.documentDirectory}${SESSION_FILENAME}`;
      const info = await fsMod.getInfoAsync(filePath);
      if (!info.exists) return null;
      const raw = await fsMod.readAsStringAsync(filePath);
      return raw ? JSON.parse(raw) : null;
    }
    return null;
  } catch {
    return null;
  }
}

async function saveSessionToDisk(userId, panelId = null, extra = {}) {
  try {
    const existing = (await loadSavedSession()) || {};
    const deviceUid =
      existing.deviceUid ||
      extra.deviceUid ||
      `Mobile-${String(Platform.OS || 'app').toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const payload = JSON.stringify({
      ...existing,
      ...extra,
      userId: userId !== null && userId !== undefined ? Number(userId) : existing.userId || null,
      panelId: panelId !== null && panelId !== undefined ? Number(panelId) : existing.panelId || null,
      deviceUid,
    });
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_SESSION_KEY, payload);
      return;
    }
    const fsMod = require('expo-file-system');
    if (fsMod.File && fsMod.Paths) {
      const sessionFile = new fsMod.File(fsMod.Paths.document, SESSION_FILENAME);
      sessionFile.write(payload);
      return;
    }
    if (fsMod.documentDirectory && fsMod.writeAsStringAsync) {
      const filePath = `${fsMod.documentDirectory}${SESSION_FILENAME}`;
      await fsMod.writeAsStringAsync(filePath, payload);
    }
  } catch {
    // Ignore storage write errors
  }
}

async function clearSessionFromDisk() {
  try {
    const existing = (await loadSavedSession()) || {};
    const keepDeviceOnly = JSON.stringify({
      deviceUid: existing.deviceUid || null,
      permissionsDone: existing.permissionsDone || false,
      userId: null,
      panelId: null,
    });
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_SESSION_KEY, keepDeviceOnly);
      return;
    }
    const fsMod = require('expo-file-system');
    if (fsMod.File && fsMod.Paths) {
      const sessionFile = new fsMod.File(fsMod.Paths.document, SESSION_FILENAME);
      sessionFile.write(keepDeviceOnly);
      return;
    }
    if (fsMod.documentDirectory && fsMod.writeAsStringAsync) {
      const filePath = `${fsMod.documentDirectory}${SESSION_FILENAME}`;
      await fsMod.writeAsStringAsync(filePath, keepDeviceOnly);
    }
  } catch {
    // Ignore storage clear errors
  }
}

export { loadSavedSession, saveSessionToDisk };

function extractLanHostFromExpo() {
  try {
    const candidates = [
      Constants?.expoConfig?.hostUri,
      Constants?.manifest2?.extra?.expoGo?.debuggerHost,
      Constants?.manifest?.debuggerHost,
      NativeModules?.SourceCode?.scriptURL,
    ].filter(Boolean);

    const ipv4Regex = /^(?:\d{1,3}\.){3}\d{1,3}$/;
    for (const raw of candidates) {
      const cleaned = String(raw).replace(/^https?:\/\//i, '').replace(/^exp:\/\//i, '');
      const host = cleaned.split('/')[0].split(':')[0].trim();
      if (host && host !== 'localhost' && host !== '127.0.0.1' && ipv4Regex.test(host)) {
        return host;
      }
    }
  } catch {
    // Fallback to env/default
  }
  return null;
}

function resolveApiBaseUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      if (!window.location.port || window.location.port === '80' || window.location.port === '443') {
        return `${window.location.origin}/api`;
      }
      return `${window.location.protocol}//${window.location.hostname}:4000/api`;
    }
    return `http://${window.location.hostname}:4000/api`;
  }
  // When testing locally via Expo Go (Metro bundler on LAN IP), connect to local PC backend on port 4000
  const metroHost = extractLanHostFromExpo();
  if (metroHost) {
    return `http://${metroHost}:4000/api`;
  }
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  // Fallback for standalone APK when no local Metro server is running
  return 'https://api.alertshepherd.com/api';
}

const POLL_INTERVAL_MS = Number(process.env.EXPO_PUBLIC_POLL_INTERVAL_MS || 2000);

const DEFAULT_API_BASE = resolveApiBaseUrl();

async function fetchWithTimeout(url, options = {}, timeoutMs = 5000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      ...options,
      signal: controller ? controller.signal : options.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const AppContext = createContext(null);

// Synthesize emergency fire alarm siren burst on Web / Browser (US-ADM-03, AD-052)
export function playEmergencyTone(type = 'fire') {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    if (type === 'fire') {
      // 3-pulse loud alternating fire siren burst (~1.35s)
      for (let i = 0; i < 3; i++) {
        const start = now + i * 0.45;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(840, start);
        osc.frequency.exponentialRampToValueAtTime(1420, start + 0.19);
        osc.frequency.exponentialRampToValueAtTime(840, start + 0.38);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.28, start + 0.03);
        gain.gain.setValueAtTime(0.26, start + 0.32);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.43);
      }
      setTimeout(() => {
        try { ctx.close(); } catch {}
      }, 1500);
    } else {
      // Non-fire / offline 2-tone chime
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587, now);
      osc.frequency.setValueAtTime(740, now + 0.16);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.43);
      setTimeout(() => {
        try { ctx.close(); } catch {}
      }, 600);
    }
  } catch {
    // Browser audio may require initial user interaction
  }
}

export function AppProvider({ children }) {
  const [apiBase] = useState(DEFAULT_API_BASE);
  const [serverConnected, setServerConnected] = useState(true);
  const [simulatedNoInternet, setSimulatedNoInternet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Selected User ID & Panel ID for Homeowner App (Restored from permanent device session on launch)
  const [currentUserId, setCurrentUserId] = useState(Platform.OS === 'web' ? 2 : null);
  const [selectedPanelId, setSelectedPanelIdState] = useState(Platform.OS === 'web' ? 1 : null);
  const [sessionReady, setSessionReady] = useState(Platform.OS === 'web');

  // Bootstrapped SQL Data
  const [mobileData, setMobileData] = useState(null);
  const [adminData, setAdminData] = useState(null);

  // Active Push Notification Banner on Mobile (N-01..N-05)
  const [activePushBanner, setActivePushBanner] = useState(null);

  // Real-Time Bidirectional WebSocket state (Panel <-> Server <-> Mobile App)
  const [wsConnected, setWsConnected] = useState(false);
  const [lastWsEvent, setLastWsEvent] = useState(null);
  const wsRef = useRef(null);

  const sendWsCommand = useCallback((cmdPayload) => {
    const sock = wsRef.current;
    if (sock && sock.readyState === 1) {
      try {
        sock.send(JSON.stringify(cmdPayload));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  const setSelectedPanelId = useCallback((pid) => {
    setSelectedPanelIdState(pid);
    if (Platform.OS !== 'web' && currentUserId) {
      saveSessionToDisk(currentUserId, pid);
    }
  }, [currentUserId]);

  const loginSession = useCallback(async (uid, pid = null) => {
    setCurrentUserId(uid);
    setSelectedPanelIdState(pid);
    await saveSessionToDisk(uid, pid);
  }, []);

  const logoutSession = useCallback(async (pushToken = '') => {
    const uidToClear = currentUserId;
    if (uidToClear || pushToken) {
      try {
        await fetchWithTimeout(
          `${apiBase}/user/push-token/remove`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: uidToClear, pushToken }),
          },
          4000
        );
      } catch {
        // Best-effort server token cleanup even if offline
      }
    }
    setCurrentUserId(null);
    setSelectedPanelIdState(null);
    setMobileData(null);
    await clearSessionFromDisk();
  }, [apiBase, currentUserId]);

  // Restore forever-login session on Mobile boot (10s timeout for slower 4G mobile data)
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    (async () => {
      const saved = await loadSavedSession();
      if (!mounted) return;
      if (saved?.userId) {
        setCurrentUserId(saved.userId);
        setSelectedPanelIdState(saved.panelId || null);
        try {
          const res = await fetchWithTimeout(
            `${apiBase}/mobile/bootstrap?userId=${saved.userId}${saved.panelId ? `&panelId=${saved.panelId}` : ''}`,
            {},
            10000
          );
          if (res.ok) {
            const mJson = await res.json();
            if (mounted && mJson?.user && mJson.user.account_status === 'Deleted') {
              setCurrentUserId(null);
              setSelectedPanelIdState(null);
              await clearSessionFromDisk();
            } else if (mounted && mJson?.user) {
              setCurrentUserId(saved.userId);
              setSelectedPanelIdState(saved.panelId || mJson.activePanel?.id || null);
              setMobileData(mJson);
              setServerConnected(true);
            }
          }
        } catch {
          if (mounted) {
            setServerConnected(false);
          }
        }
      } else {
        try {
          const hRes = await fetchWithTimeout(`${apiBase}/health`, {}, 6000);
          if (mounted) setServerConnected(hRes.ok);
        } catch {
          if (mounted) setServerConnected(false);
        }
      }
      if (mounted) setSessionReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, [apiBase]);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3200 ? null : prev));
    }, 3400);
  }, []);

  const isFetchingRef = useRef(false);
  const fetchSeqRef = useRef(0);

  const fetchAllData = useCallback(async (uid = currentUserId, pid = selectedPanelId, force = false) => {
    if (simulatedNoInternet) {
      setServerConnected(false);
      return;
    }
    if (!force && isFetchingRef.current) return;
    isFetchingRef.current = true;
    const reqSeq = ++fetchSeqRef.current;
    try {
      if (Platform.OS === 'web') {
        const requests = [fetchWithTimeout(`${apiBase}/admin/bootstrap`, {}, 4500)];
        if (uid) {
          requests.push(
            fetchWithTimeout(`${apiBase}/mobile/bootstrap?userId=${uid}${pid ? `&panelId=${pid}` : ''}`, {}, 4500)
          );
        }
        const [admRes, mobRes] = await Promise.all(requests);
        if (admRes && admRes.ok) {
          const aJson = await admRes.json();
          setAdminData(aJson);
        }
        if (mobRes && mobRes.ok) {
          const mJson = await mobRes.json();
          if (reqSeq === fetchSeqRef.current) setMobileData(mJson);
        } else if (!uid) {
          if (reqSeq === fetchSeqRef.current) setMobileData(null);
        }
        setServerConnected(true);
      } else {
        // Mobile App only fetches lightweight health/mobile bootstrap (9s timeout for 4G mobile data)
        if (uid) {
          const mobRes = await fetchWithTimeout(
            `${apiBase}/mobile/bootstrap?userId=${uid}${pid ? `&panelId=${pid}` : ''}`,
            {},
            9000
          );
          if (mobRes.ok) {
            const mJson = await mobRes.json();
            if (reqSeq === fetchSeqRef.current) setMobileData(mJson);
            setServerConnected(true);
            return mJson;
          }
          setServerConnected(false);
          return null;
        } else {
          const hRes = await fetchWithTimeout(`${apiBase}/health`, {}, 6000);
          if (reqSeq === fetchSeqRef.current) setMobileData(null);
          setServerConnected(hRes.ok);
          return null;
        }
      }
    } catch {
      setServerConnected(false);
      return null;
    } finally {
      if (reqSeq === fetchSeqRef.current) {
        isFetchingRef.current = false;
      }
    }
  }, [apiBase, currentUserId, selectedPanelId, simulatedNoInternet]);

  useEffect(() => {
    fetchAllData(currentUserId, selectedPanelId, true);
    const interval = setInterval(() => {
      fetchAllData(currentUserId, selectedPanelId, false);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchAllData, currentUserId, selectedPanelId]);

  // Connect persistent WebSocket on Mobile App (ws://<HOST>:4000/ws?role=app&user_id=...)
  useEffect(() => {
    if (Platform.OS === 'web' || !currentUserId || simulatedNoInternet) return;
    let closed = false;
    let reconnectTimer = null;

    const wsUrl = apiBase
      .replace(/^http:\/\//i, 'ws://')
      .replace(/^https:\/\//i, 'wss://')
      .replace(/\/api\/?$/i, '') + `/ws?role=app&user_id=${currentUserId}`;

    const connect = () => {
      if (closed) return;
      try {
        const sock = new WebSocket(wsUrl);
        wsRef.current = sock;
        sock.onopen = () => {
          if (!closed) setWsConnected(true);
        };
        sock.onmessage = (e) => {
          if (closed) return;
          try {
            const data = JSON.parse(e.data);
            setLastWsEvent({ ...data, _receivedAt: Date.now() });
            fetchAllData(currentUserId, selectedPanelId);
          } catch {}
        };
        sock.onclose = () => {
          if (closed) return;
          setWsConnected(false);
          reconnectTimer = setTimeout(connect, 2500);
        };
        sock.onerror = () => {
          if (!closed) setWsConnected(false);
        };
      } catch {
        reconnectTimer = setTimeout(connect, 2500);
      }
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
        wsRef.current = null;
      }
      setWsConnected(false);
    };
  }, [apiBase, currentUserId, selectedPanelId, simulatedNoInternet, fetchAllData]);

  // Connect to SSE stream on Web for instant sub-second telemetry updates (SYS-15)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.EventSource) return;
    let es;
    try {
      es = new window.EventSource(`${apiBase}/stream`);
      es.onmessage = () => {
        fetchAllData(currentUserId, selectedPanelId);
      };
      es.onerror = () => {
        // Polling fallback handles reconnect seamlessly
      };
    } catch {
      // Ignore if SSE unsupported
    }
    return () => {
      if (es) es.close();
    };
  }, [apiBase, currentUserId, selectedPanelId, fetchAllData]);

  // Generic API helper
  const apiRequest = useCallback(async (endpoint, method = 'POST', body = {}) => {
    if (simulatedNoInternet) {
      showToast('No internet connection. Check Wi-Fi or mobile data.', 'danger');
      throw new Error('No internet connection');
    }
    setLoading(true);
    try {
      const res = await fetchWithTimeout(
        `${apiBase}${endpoint}`,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: method === 'GET' ? undefined : JSON.stringify(body),
        },
        10000
      );
      let data = {};
      try {
        data = await res.json();
      } catch {
        data = { error: `Unexpected server response (${res.status})` };
      }
      if (!res.ok) {
        showToast(data.error || 'Request failed', 'danger');
        throw new Error(data.error || 'Request failed');
      }
      if (data.bootstrap) setMobileData(data.bootstrap);
      if (data.mobileBootstrap) setMobileData(data.mobileBootstrap);
      if (data.adminBootstrap) setAdminData(data.adminBootstrap);
      setServerConnected(true);
      // Refresh in background so UI navigation is never blocked waiting on an extra poll
      fetchAllData(currentUserId, selectedPanelId).catch(() => {});
      return data;
    } catch (err) {
      if (err?.name === 'AbortError') {
        showToast(`Server timed out (${apiBase}). Check PC Wi-Fi & Firewall.`, 'danger');
      } else if (!err?.message || err.message === 'Network request failed' || err.message === 'Failed to fetch') {
        showToast(`Cannot reach server (${apiBase}). Check PC Wi-Fi & Firewall.`, 'danger');
      }
      throw err;
    } finally {
      setLoading(false);
    }
  }, [apiBase, simulatedNoInternet, showToast, fetchAllData, currentUserId, selectedPanelId]);

  const value = {
    apiBase,
    serverConnected: serverConnected && !simulatedNoInternet,
    simulatedNoInternet,
    setSimulatedNoInternet,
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
    mobileData,
    adminData,
    activePushBanner,
    setActivePushBanner,
    wsConnected,
    lastWsEvent,
    sendWsCommand,
    refreshData: (uidOverride, pidOverride, force = false) =>
      fetchAllData(uidOverride ?? currentUserId, pidOverride ?? selectedPanelId, force),
    apiRequest,
    playEmergencyTone,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
