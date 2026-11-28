// ============================================================================
// Smart Fire Alarm System — Exact Figma Design System Tokens
// Extracted from Figma File 8hW8RobkmjvMc9VpEF0L6W (All 77 UI Screens v0.1)
// ============================================================================

export const COLORS = {
  // Core Canvas & Surfaces
  bgCanvas: '#080d1a',
  bgPrimary: '#0b1120',
  bgSurface: '#0f172a',
  bgCard: '#131c31',
  bgCardElevated: '#17223b',
  bgInput: '#0d1526',

  // Borders & Dividers
  borderSubtle: '#1e293b',
  borderDefault: '#26354d',
  borderFocus: '#38bdf8',

  // Typography
  textPrimary: '#f8fafc',
  textSecondary: '#94a3b8',
  textMuted: '#64748b',

  // Brand & Interactive Blue
  primary: '#2563eb',
  primaryHover: '#1d4ed8',
  primarySoftBg: '#172554',
  primaryBorder: '#3b82f6',
  accentCyan: '#38bdf8',

  // System Working / Safe / Online (Green)
  safe: '#10b981',
  safeText: '#34d399',
  safeLight: '#a7f3d0',
  safeBg: '#063e31',
  safeCardBg: '#08382c',
  safeBorder: '#10b981',

  // Fire Alarm / Emergency / Fault (Red)
  danger: '#dc2626',
  dangerBright: '#ef4444',
  dangerText: '#f87171',
  dangerLight: '#fecaca',
  dangerSoftText: '#fca5a5',
  dangerBg: '#2a0a0e',
  dangerCardBg: '#451015',
  dangerHeaderBg: '#7f1d1d',
  dangerBorder: '#ef4444',

  // Offline / SLA Warning / False Alarm (Amber)
  warning: '#d97706',
  warningText: '#fbbf24',
  warningLight: '#fde68a',
  warningBg: '#3b2106',
  warningBorder: '#f59e0b',

  // Phase 2 / Supervisor Accent (Violet)
  purpleText: '#c4b5fd',
  purpleBg: '#2e1065',
  purpleBorder: '#7c3aed',
};

// Exact Alert Shepherd Mobile App Design System Tokens (Final Design 5 - Updated)
export const AS_COLORS = {
  canvas: '#090D16',
  appBg: '#FFFFFF',
  softBg: '#F8FAFC',
  card: '#FFFFFF',
  cardAlt: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  ink: '#0F172A',
  sub: '#475569',
  muted: '#94A3B8',
  white: '#FFFFFF',
  blue: '#2563EB',
  blueSoft: '#EFF6FF',
  blueBorder: '#93C5FD',
  green: '#16A34A',
  greenSoft: '#F0FDF4',
  greenBorder: '#86EFAC',
  red: '#DC2626',
  redSoft: '#FEF2F2',
  redBorder: '#FCA5A5',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  amberBorder: '#FCD34D',
  purple: '#7C3AED',
  purpleSoft: '#F5F3FF',
};

export const MOBILE_SCREENS = [
  { id: 'FD-01', title: 'Splash', group: 'Row 1: Auth', story: 'US-01' },
  { id: 'FD-02', title: 'No Internet', group: 'Row 1: Auth', story: 'US-02' },
  { id: 'FD-03', title: 'Login', group: 'Row 1: Auth', story: 'US-03' },
  { id: 'FD-04', title: 'Forgot Password', group: 'Row 1: Auth', story: 'US-04' },
  { id: 'FD-05', title: 'Reset Password', group: 'Row 1: Auth', story: 'US-05' },
  { id: 'FD-06', title: 'Create Account', group: 'Row 1: Auth', story: 'US-06' },
  { id: 'FD-07', title: 'Verify OTP (60s)', group: 'Row 1: Auth', story: 'US-07' },
  { id: 'FD-08', title: 'Home — No Panel (Empty)', group: 'Row 2: Panels', story: 'US-08' },
  { id: 'FD-09', title: 'Permissions (Before Scanner)', group: 'Row 2: Panels', story: 'US-09' },
  { id: 'FD-10', title: 'Scan QR Code', group: 'Row 2: Panels', story: 'US-10' },
  { id: 'FD-11', title: 'Enter Panel ID Manually', group: 'Row 2: Panels', story: 'US-11' },
  { id: 'FD-12', title: 'Panel Pairing (60s Timer)', group: 'Row 2: Panels', story: 'US-12' },
  { id: 'FD-13', title: 'Panel Offline (Red LED Warning)', group: 'Row 2: Panels', story: 'US-13' },
  { id: 'FD-14', title: 'Panel Details (+ City & Map)', group: 'Row 2: Panels', story: 'US-14' },
  { id: 'FD-15', title: 'Home — Paired Panels', group: 'Row 2: Panels', story: 'US-15' },
  { id: 'FD-16', title: 'Press & Hold Panel (Quick Menu)', group: 'Row 2: Panels', story: 'US-16' },
  { id: 'FD-17', title: 'Panel Settings (+ City & Reset)', group: 'Row 2: Panels', story: 'US-17' },
  { id: 'FD-18', title: 'Factory Reset / Remove Confirm', group: 'Row 2: Panels', story: 'US-18' },
  { id: 'FD-19', title: 'Panel — Floor-Wise Sensors', group: 'Row 3: Pairing', story: 'US-19' },
  { id: 'FD-20', title: 'Press Button (60s Timer)', group: 'Row 3: Pairing', story: 'US-20' },
  { id: 'FD-21', title: 'Pairing Timeout (60s)', group: 'Row 3: Pairing', story: 'US-21' },
  { id: 'FD-22', title: 'Pairing Done!', group: 'Row 3: Pairing', story: 'US-22' },
  { id: 'FD-23', title: 'Device Setup (Type Dropdown)', group: 'Row 3: Pairing', story: 'US-23' },
  { id: 'FD-24', title: 'Panel — Added Under Floor', group: 'Row 4: Devices & Test', story: 'US-24' },
  { id: 'FD-25', title: 'Edit Device (Type Dropdown)', group: 'Row 4: Devices & Test', story: 'US-25' },
  { id: 'FD-26', title: 'Remove Device Confirm', group: 'Row 4: Devices & Test', story: 'US-26' },
  { id: 'FD-27', title: 'Test System (Waiting / Passed)', group: 'Row 4: Devices & Test', story: 'US-27' },
  { id: 'FD-28', title: 'Test Result (All Passed)', group: 'Row 4: Devices & Test', story: 'US-28' },
  { id: 'FD-29', title: 'FIRE ALARM! (Full Screen Red)', group: 'Row 5: Alarm & Alerts', story: 'US-29' },
  { id: 'FD-30', title: 'Siren Silenced', group: 'Row 5: Alarm & Alerts', story: 'US-29' },
  { id: 'FD-31', title: 'Low Battery Warning (Floor-Wise)', group: 'Row 5: Alarm & Alerts', story: 'US-30' },
  { id: 'FD-32', title: 'Push Notifications (N-01..N-05)', group: 'Row 5: Alarm & Alerts', story: 'US-31' },
  { id: 'FD-33', title: 'History', group: 'Row 6: Profile & Roles', story: 'US-32' },
  { id: 'FD-34', title: 'Profile & Settings', group: 'Row 6: Profile & Roles', story: 'US-33' },
  { id: 'FD-35', title: 'Edit Profile & Phones (+ City)', group: 'Row 6: Profile & Roles', story: 'US-33' },
  { id: 'FD-36', title: 'Change Password', group: 'Row 6: Profile & Roles', story: 'US-33' },
  { id: 'FD-37', title: 'Users & Access (Primary / Guest)', group: 'Row 6: Profile & Roles', story: 'US-34' },
  { id: 'FD-38', title: 'Guest Mode (View-Only Screen)', group: 'Row 6: Profile & Roles', story: 'US-34' },
  { id: 'FD-39', title: 'Alert Sound & DND Check', group: 'Row 6: Profile & Roles', story: 'US-33' },
  { id: 'FD-40', title: 'Delete Account (Confirm)', group: 'Row 6: Profile & Roles', story: 'US-33' },
  { id: 'FD-41', title: 'Log Out (Confirm)', group: 'Row 6: Profile & Roles', story: 'US-33' },
];

export const ADMIN_WEB_SCREENS = [
  { id: 'W-01', title: 'Admin Console Login', group: 'Auth', story: 'US-AUTH-02..03' },
  { id: 'W-02', title: 'Admin Forgot Password', group: 'Auth', story: 'US-AUTH-08' },
  { id: 'W-03', title: 'Admin OTP Verification', group: 'Auth', story: 'US-AUTH-09' },
  { id: 'W-04', title: 'Admin Reset Password', group: 'Auth', story: 'US-AUTH-10' },
  { id: 'W-05', title: 'Password Reset Success', group: 'Auth', story: 'US-AUTH-11' },
  { id: 'W-06', title: 'Overview Dashboard', group: 'Console', story: 'US-ADM-02', navLabel: 'Dashboard' },
  { id: 'W-07', title: 'Global Incident Alert Overlay', group: 'Console', story: 'US-ADM-03' },
  { id: 'W-08', title: 'Incidents List (Active & History)', group: 'Console', story: 'US-ADM-04', navLabel: 'Incidents' },
  { id: 'W-09', title: 'Incident Detail Command Card', group: 'Console', story: 'US-ADM-05..09 / 11' },
  { id: 'W-10', title: 'Close Incident Modal Dialog', group: 'Console', story: 'US-ADM-10' },
  { id: 'W-11', title: 'Notify Authorities Dialog (Phase 2)', group: 'Console', story: 'US-ADM-12' },
  { id: 'W-12', title: 'Panels Directory (Read-Only)', group: 'Console', story: 'US-ADM-13', navLabel: 'Panels (Read-Only)' },
  { id: 'W-13', title: 'Panel & Customer Full Record', group: 'Console', story: 'US-ADM-14..16' },
  { id: 'W-14', title: 'Customers Directory', group: 'Console', story: 'US-ADM-17', navLabel: 'Customers' },
  { id: 'W-15', title: 'Offline & Faults Monitor', group: 'Console', story: 'US-ADM-18..19', navLabel: 'Offline & Faults' },
  { id: 'W-16', title: 'Immutable Legal Audit Log', group: 'Console', story: 'US-ADM-20', navLabel: 'Audit Log' },
  { id: 'W-17', title: 'Admin Notifications Center', group: 'Console', story: 'US-ADM-21', navLabel: 'Notifications' },
  { id: 'W-18', title: 'Operators, Roles & Shifts (P2)', group: 'Console', story: 'US-ADM-22..23', navLabel: 'Operators (P2)' },
  { id: 'W-19', title: 'Admin Console Settings', group: 'Console', story: 'US-ADM-24..26', navLabel: 'Settings' },
  { id: 'W-20', title: 'Error & Lost Connection States', group: 'Console', story: 'US-ADM-27' },
  { id: 'W-21', title: 'Master Layout Shell & States', group: 'Console', story: 'US-ADM-01' },
];
