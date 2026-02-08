import React, { useEffect, useMemo, useReducer, useState } from "react";
import {
  Home,
  Baby,
  Users,
  Folder,
  StickyNote,
  MoreHorizontal,
  Plus,
  Upload,
  CheckCircle2,
  Circle,
  Calendar,
  MapPin,
  Sparkles,
  Luggage,
  Scale,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

/**
 * SAHAYATRI — Mobile-first trip companion
 * Principal SWE + UX build
 *
 * ✅ Core
 * - Production-ready single-file React app
 * - Tailwind CSS + Lucide icons
 * - Persistent state across refreshes
 *
 * ✅ Sync (Shared Storage)
 * - Uses Firebase Firestore for cross-device sync (wife + you)
 * - Falls back to localStorage if Firebase config is not provided
 * - "Household Key" = shared tripId. Enter same key on both devices to sync.
 *
 * NOTE: To enable true shared sync when you publish the app:
 * 1) Create a Firebase project + Firestore
 * 2) Provide config via window.__SAHAYATRI_FIREBASE__ (see below)
 *
 * Security note:
 * - This demo stores data as JSON in Firestore under tripId.
 * - For stronger privacy, add client-side encryption (easy next step).
 */

// -----------------------------
// Styling helpers
// -----------------------------
const cx = (...xs) => xs.filter(Boolean).join(" ");

// --- Theme (Sober + India-inspired, premium) ---
// Goal: not stark white. Warm "paper" surfaces, sandstone background, teal accent.
// Sub-accents (very subtle): saffron + indigo.
const THEME = {
  accent: "#0D9488", // teal
  saffron: "#F59E0B", // warm amber
  indigo: "#4F46E5", // indigo
  bg: "#F6F3EE", // warm sand
  surface: "#FFFCF7", // warm paper
  border: "#E7E2DA", // soft stone
  text: {
    primary: "#111827",
    secondary: "#6B7280",
    muted: "#9CA3AF",
  },
};

const TEAL = THEME.accent;

// -----------------------------
// Date helpers
// -----------------------------
const pad2 = (n) => String(n).padStart(2, "0");
const toISODate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseISODate = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a, b) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);

function daysUntil(targetISO, fromISO) {
  const a = parseISODate(fromISO);
  const b = parseISODate(targetISO);
  return daysBetween(a, b);
}

function inRange(dateISO, startISO, endISO) {
  const t = parseISODate(dateISO).getTime();
  return t >= parseISODate(startISO).getTime() && t <= parseISODate(endISO).getTime();
}

// -----------------------------
// Timeline logic (STRICT IMPLEMENTATION)
// -----------------------------
const TIMELINE_RULES = {
  // Feb 12 – Feb 26: Hyderabad, WFH/Home Base
  r1: { start: "2026-02-12", end: "2026-02-26", location: "Hyderabad", mode: "WFH / Home Base" },
  // Feb 27 – Mar 1: Bangalore + events
  r2: {
    start: "2026-02-27",
    end: "2026-03-01",
    location: "Bangalore",
    mode: "City / Social",
    events: {
      "2026-02-27": ["SK (Fri)", "Bangalore transition"],
      "2026-02-28": ["Garima/Nikhil (Sat)"],
      "2026-03-01": ["Friends Lunch (Sun)"],
    },
  },
  // Mar 2: Anniversary Brunch. Split Travel Trigger.
  r3: {
    start: "2026-03-02",
    end: "2026-03-02",
    location: "Bangalore",
    mode: "Event Day",
    events: { "2026-03-02": ["Anniversary Brunch", "Split Travel Trigger"] },
  },
  // Mar 3 – Mar 17: Aikansh HYD / Ankita JAI, 1w work + 1w PD
  r4: {
    start: "2026-03-03",
    end: "2026-03-17",
    location: "Hyderabad (Aikansh) / Jaipur (Ankita)",
    mode: "Split-base",
    note: "1 week Work + 1 week Personal Development (Health/Study)",
  },
  // Mar 18 – Mar 24: Jaipur, Airbnb with Parents, Ava birthday Mar 23
  r5: {
    start: "2026-03-18",
    end: "2026-03-24",
    location: "Jaipur",
    mode: "Family Base",
    stay: "Airbnb with Parents",
    events: { "2026-03-23": ["Ava’s 1st Birthday 🎂"] },
  },
  // Mar 25 – Mar 27: Hyderabad final prep
  r6: { start: "2026-03-25", end: "2026-03-27", location: "Hyderabad", mode: "Final Prep" },
  // Mar 28: SEA return flight
  r7: { start: "2026-03-28", end: "2026-03-28", location: "SEA", mode: "Return Flight" },
};

function getStatusForDate(dateISO) {
  const rs = Object.values(TIMELINE_RULES);
  const rule = rs.find((r) => inRange(dateISO, r.start, r.end));
  if (!rule) return { location: "Hyderabad", mode: "Home Base", events: [] };
  const events = (rule.events && rule.events[dateISO]) || [];
  return { location: rule.location, mode: rule.mode, events, note: rule.note, stay: rule.stay };
}

// -----------------------------
// "DB" shape
// -----------------------------
const STORAGE_FALLBACK_KEY = "sahayatri_fallback_v2";

function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}

const DEFAULT_DB = {
  meta: {
    selectedDate: "2026-02-12",
    dayToggle: "family", // 'family' | 'focus'
    householdKey: "", // shared tripId for cloud sync
    lastSyncedAt: null,
  },
  // Health checkboxes by date
  healthByDate: {
    // "YYYY-MM-DD": { movement: bool, study: bool, protein: bool }
  },
  // Parent Hub
  parentHub: {
    categories: [
      {
        id: "ph1",
        name: "Banking/KYC",
        items: [
          { id: "ph1_1", label: "Update KYC where needed", done: false },
          { id: "ph1_2", label: "Bank app access / OTP setup", done: false },
        ],
      },
      {
        id: "ph2",
        name: "Home Maintenance",
        items: [
          { id: "ph2_1", label: "Check water/power backups", done: false },
          { id: "ph2_2", label: "Schedule any repairs", done: false },
        ],
      },
      {
        id: "ph3",
        name: "Medical Docs",
        items: [
          { id: "ph3_1", label: "Collect prescriptions + reports", done: false },
          { id: "ph3_2", label: "Insurance copies / scans", done: false },
        ],
      },
      {
        id: "ph4",
        name: "Utilities",
        items: [
          { id: "ph4_1", label: "Phone recharge / postpaid check", done: false },
          { id: "ph4_2", label: "Internet/broadband status", done: false },
        ],
      },
    ],
  },
  // Baby HQ
  baby: {
    sections: [
      {
        id: "bsec_flight",
        title: "Flight Survival",
        type: "checklist",
        items: [
          { id: "fs1", label: "Suction spinners (window/table)", done: false },
          { id: "fs2", label: "Busy board / felt book", done: false },
          { id: "fs3", label: "Pop-it / sensory book", done: false },
          { id: "fs4", label: "Teethers + pacifier clip", done: false },
          { id: "fs5", label: "Extra outfit x2 (carry-on)", done: false },
          { id: "fs6", label: "Diapers + wipes (flight + buffer)", done: false },
        ],
      },
      {
        id: "bsec_med",
        title: "Medical",
        type: "medical",
        medical: {
          checklist: [
            { id: "m1", label: "Eczema moisturizer", done: false },
            { id: "m2", label: "Ointment (flare) / as prescribed", done: false },
            { id: "m3", label: "Vitamins", done: false },
          ],
          entries: [],
        },
      },
      {
        id: "bsec_food",
        title: "Food Tracker",
        type: "food",
        entries: [],
      },
    ],
  },
  // Document Vault
  docs: {
    folders: [
      { id: "d1", name: "Passports", files: [{ id: "f1", name: "Aikansh_Passport.pdf", addedAt: Date.now() }] },
      { id: "d2", name: "Visas", files: [{ id: "f2", name: "Ava_India_Visa.pdf", addedAt: Date.now() }] },
      { id: "d3", name: "Property Docs", files: [] },
    ],
  },
  // Notes
  notes: {
    cards: [
      {
        id: "n1",
        title: "Trip Principle",
        body: "Comfort > sightseeing. Keep buffers for baby + parents + recovery days.",
        updatedAt: Date.now(),
      },
      {
        id: "n2",
        title: "Health Guardrails",
        body: "Light dinners, hydration, daily 30-min movement. Maintain > maximize on travel-heavy days.",
        updatedAt: Date.now(),
      },
    ],
  },
  // Reminders (sliding cards until done)
  reminders: {
    items: [
      {
        id: "rem1",
        title: "Ava’s 1st Birthday",
        dateISO: "2026-03-23",
        body: "Keep it simple: calm schedule, photos, and toddler-friendly food.",
        done: false,
        linked: { type: "event" },
      },
      {
        id: "rem2",
        title: "Anniversary Brunch",
        dateISO: "2026-03-02",
        body: "Plan a low-friction brunch and protect a quiet evening.",
        done: false,
        linked: { type: "home" },
      },
    ],
  },
  // Event Center
  event: {
    title: "Ava’s 1st Birthday",
    dateISO: "2026-03-23",
    tasks: [
      { id: "e1", label: "Book villa / Airbnb setup for gathering", done: false },
      { id: "e2", label: "Cake order (eggless option)", done: false },
      { id: "e3", label: "Decor essentials (minimal + photo corner)", done: false },
      { id: "e4", label: "Guest list (10–20) + confirmations", done: false },
      { id: "e5", label: "Ava outfit + backup", done: false },
      { id: "e6", label: "Photo/video plan (phone tripod ok)", done: false },
    ],
  },
  // More → Suitcase Planner
  baggage: {
    bags: [
      { id: "b1", code: "B1", label: "Large Seattle Suitcase", maxKg: 23, plannedKg: 0 },
      { id: "b2", code: "B2", label: "Large Seattle Suitcase", maxKg: 23, plannedKg: 0 },
      { id: "b3", code: "B3", label: "Large Seattle Suitcase", maxKg: 23, plannedKg: 0 },
      { id: "b4", code: "B4", label: "Large Seattle Suitcase", maxKg: 23, plannedKg: 0 },
      { id: "b5", code: "B5", label: "Guava Lotus Travel Crib (checked)", maxKg: 10, plannedKg: 0 },
      { id: "c1", code: "C1", label: "Cabin Roller", maxKg: 7, plannedKg: 0 },
      { id: "c2", code: "C2", label: "Cabin Roller", maxKg: 7, plannedKg: 0 },
      { id: "p1", code: "P", label: "Laptop Bag (personal)", maxKg: 99, plannedKg: 0 },
      { id: "p2", code: "D", label: "Diaper Bag (personal)", maxKg: 99, plannedKg: 0 },
    ],
    flights: [
      {
        id: "fl1",
        dateISO: "2026-02-12",
        route: "SEA → HYD",
        airline: "Lufthansa",
        checkedLimitKgPerBag: 23,
        checkedBagsAllowed: 4,
        cabinLimitKg: 7,
        notes: "Umbrella stroller gate-check (free). Crib stored inside B1–B4.",
      },
      {
        id: "fl2",
        dateISO: "2026-02-27",
        route: "HYD → BLR",
        airline: "Air India",
        checkedLimitKgPerBag: 20,
        checkedBagsAllowed: 2,
        infantAllowanceKg: 10,
        cabinLimitKg: 7,
        notes: "Use infant allowance to check crib where possible.",
      },
      {
        id: "fl3",
        dateISO: "2026-03-02",
        route: "BLR → JAI",
        airline: "AI Express",
        checkedLimitKgPerBag: 15,
        checkedBagsAllowed: 1,
        cabinLimitKg: 7,
        notes: "Brother assists (overflow into his allowance).",
      },
      {
        id: "fl4",
        dateISO: "2026-03-02",
        route: "BLR → HYD",
        airline: "AI Express",
        checkedLimitKgPerBag: 15,
        checkedBagsAllowed: 1,
        cabinLimitKg: 7,
        notes: "Keep one Seattle suitcase under-packed to 15kg.",
      },
      {
        id: "fl5",
        dateISO: "2026-03-18",
        route: "HYD → JAI",
        airline: "IndiGo",
        checkedLimitKgPerBag: 15,
        checkedBagsAllowed: 3,
        cabinLimitKg: 7,
        notes: "Domestic 15kg discipline to avoid excess fees.",
      },
      {
        id: "fl6",
        dateISO: "2026-03-25",
        route: "JAI → HYD",
        airline: "IndiGo (Super 6E)",
        checkedLimitKgPerBag: 25,
        checkedBagsAllowed: 4,
        cabinLimitKg: 7,
        notes: "Only domestic leg where Seattle bags can be fully packed.",
      },
      {
        id: "fl7",
        dateISO: "2026-03-28",
        route: "HYD → SEA",
        airline: "Lufthansa",
        checkedLimitKgPerBag: 23,
        checkedBagsAllowed: 4,
        cabinLimitKg: 7,
        notes: "Umbrella stroller gate-check (free). Crib stored inside B1–B4.",
      },
    ],
  },
};

// -----------------------------
// Shared storage: Firebase (optional) + fallback localStorage
// -----------------------------
/**
 * Provide Firebase config by defining on window:
 * window.__SAHAYATRI_FIREBASE__ = {
 *   apiKey: "...",
 *   authDomain: "...",
 *   projectId: "...",
 *   appId: "...",
 * }
 */

async function getFirebase() {
  const cfg = typeof window !== "undefined" ? window.__SAHAYATRI_FIREBASE__ : null;
  if (!cfg || !cfg.projectId) return null;
  // Dynamic imports keep the artifact self-contained & optional.
  const firebaseApp = await import("firebase/app");
  const firestore = await import("firebase/firestore");
  const auth = await import("firebase/auth");

  const app = firebaseApp.getApps().length ? firebaseApp.getApp() : firebaseApp.initializeApp(cfg);
  const db = firestore.getFirestore(app);
  const a = auth.getAuth(app);
  if (!a.currentUser) {
    await auth.signInAnonymously(a);
  }
  return { app, db, firestore, auth };
}

function loadFallback() {
  try {
    const raw = localStorage.getItem(STORAGE_FALLBACK_KEY);
    if (!raw) return DEFAULT_DB;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_DB,
      ...parsed,
      meta: { ...DEFAULT_DB.meta, ...(parsed.meta || {}) },
    };
  } catch {
    return DEFAULT_DB;
  }
}

function saveFallback(db) {
  localStorage.setItem(STORAGE_FALLBACK_KEY, JSON.stringify(db));
}

async function loadShared(tripId) {
  const fb = await getFirebase();
  if (!fb) return { ok: false, reason: "no-firebase" };
  const { db, firestore } = fb;
  const ref = firestore.doc(db, `sahayatriTrips/${tripId}`);
  const snap = await firestore.getDoc(ref);
  if (!snap.exists()) {
    // Initialize
    const init = { ...DEFAULT_DB, meta: { ...DEFAULT_DB.meta, householdKey: tripId, lastSyncedAt: Date.now() } };
    await firestore.setDoc(ref, init);
    return { ok: true, data: init };
  }
  const data = snap.data();
  return { ok: true, data };
}

async function saveShared(tripId, data) {
  const fb = await getFirebase();
  if (!fb) return { ok: false, reason: "no-firebase" };
  const { db, firestore } = fb;
  const ref = firestore.doc(db, `sahayatriTrips/${tripId}`);
  await firestore.setDoc(ref, { ...data, meta: { ...data.meta, householdKey: tripId, lastSyncedAt: Date.now() } }, { merge: true });
  return { ok: true };
}

function useDebouncedEffect(effect, deps, delayMs) {
  useEffect(() => {
    const t = setTimeout(() => effect(), delayMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

// -----------------------------
// Reducer
// -----------------------------
function reducer(state, action) {
  switch (action.type) {
    case "SET_DATE":
      return { ...state, meta: { ...state.meta, selectedDate: action.value } };
    case "SET_DAY_TOGGLE":
      return { ...state, meta: { ...state.meta, dayToggle: action.value } };
    case "SET_HOUSEHOLD_KEY":
      return { ...state, meta: { ...state.meta, householdKey: action.value } };

    case "TOGGLE_HEALTH": {
      const d = action.dateISO;
      const prev = state.healthByDate[d] || { movement: false, study: false, protein: false };
      return {
        ...state,
        healthByDate: { ...state.healthByDate, [d]: { ...prev, [action.key]: !prev[action.key] } },
      };
    }

    // Reminders
    case "DISMISS_REMINDER": {
      return {
        ...state,
        reminders: {
          ...state.reminders,
          items: (state.reminders.items || []).map((r) => (r.id === action.id ? { ...r, done: true } : r)),
        },
      };
    }

    // Parent Hub
    case "TOGGLE_PARENT_TASK": {
      const { catId, itemId } = action;
      return {
        ...state,
        parentHub: {
          ...state.parentHub,
          categories: (state.parentHub.categories || []).map((c) =>
            c.id !== catId
              ? c
              : {
                  ...c,
                  items: (c.items || []).map((it) => (it.id === itemId ? { ...it, done: !it.done } : it)),
                }
          ),
        },
      };
    }
    case "ADD_PARENT_TASK": {
      const { catId, label } = action;
      const item = { id: uid("ph"), label: label.trim(), done: false };
      return {
        ...state,
        parentHub: {
          ...state.parentHub,
          categories: (state.parentHub.categories || []).map((c) =>
            c.id === catId ? { ...c, items: [item, ...(c.items || [])] } : c
          ),
        },
      };
    }

    // Baby: add section
    case "ADD_BABY_SECTION": {
      const sec = {
        id: uid("bsec"),
        title: action.title?.trim() || "New Section",
        type: "checklist",
        items: [
          { id: uid("bi"), label: "First item", done: false },
        ],
      };
      return { ...state, baby: { ...state.baby, sections: [sec, ...(state.baby.sections || [])] } };
    }
    case "RENAME_BABY_SECTION": {
      return {
        ...state,
        baby: {
          ...state.baby,
          sections: (state.baby.sections || []).map((s) => (s.id === action.id ? { ...s, title: action.title } : s)),
        },
      };
    }
    case "TOGGLE_BABY_ITEM": {
      return {
        ...state,
        baby: {
          ...state.baby,
          sections: (state.baby.sections || []).map((s) => {
            if (s.id !== action.sectionId) return s;
            if (s.type !== "checklist") return s;
            return { ...s, items: (s.items || []).map((it) => (it.id === action.itemId ? { ...it, done: !it.done } : it)) };
          }),
        },
      };
    }
    case "ADD_BABY_ITEM": {
      return {
        ...state,
        baby: {
          ...state.baby,
          sections: (state.baby.sections || []).map((s) => {
            if (s.id !== action.sectionId) return s;
            if (s.type !== "checklist") return s;
            const it = { id: uid("bi"), label: action.label.trim(), done: false };
            return { ...s, items: [it, ...(s.items || [])] };
          }),
        },
      };
    }
    case "TOGGLE_BABY_MED_CHECK": {
      return {
        ...state,
        baby: {
          ...state.baby,
          sections: (state.baby.sections || []).map((s) => {
            if (s.id !== action.sectionId) return s;
            if (s.type !== "medical") return s;
            return {
              ...s,
              medical: {
                ...s.medical,
                checklist: (s.medical.checklist || []).map((it) => (it.id === action.itemId ? { ...it, done: !it.done } : it)),
              },
            };
          }),
        },
      };
    }
    case "ADD_BABY_MED_ENTRY": {
      return {
        ...state,
        baby: {
          ...state.baby,
          sections: (state.baby.sections || []).map((s) => {
            if (s.id !== action.sectionId) return s;
            if (s.type !== "medical") return s;
            const entry = { id: uid("med"), dateISO: action.dateISO, severity: action.severity, note: action.note, createdAt: Date.now() };
            return { ...s, medical: { ...s.medical, entries: [entry, ...(s.medical.entries || [])] } };
          }),
        },
      };
    }
    case "ADD_BABY_FOOD_ENTRY": {
      return {
        ...state,
        baby: {
          ...state.baby,
          sections: (state.baby.sections || []).map((s) => {
            if (s.id !== action.sectionId) return s;
            if (s.type !== "food") return s;
            const entry = { id: uid("food"), dateISO: action.dateISO, time: action.time, food: action.food, reaction: action.reaction, createdAt: Date.now() };
            return { ...s, entries: [entry, ...(s.entries || [])] };
          }),
        },
      };
    }

    // Docs
    case "UPLOAD_DOC": {
      const { folderId, fileName } = action;
      const f = { id: uid("file"), name: fileName, addedAt: Date.now() };
      return {
        ...state,
        docs: {
          ...state.docs,
          folders: (state.docs.folders || []).map((fo) => (fo.id === folderId ? { ...fo, files: [f, ...(fo.files || [])] } : fo)),
        },
      };
    }

    // Notes
    case "ADD_NOTE": {
      const card = { id: uid("note"), title: action.title || "Untitled", body: action.body || "", updatedAt: Date.now() };
      return { ...state, notes: { ...state.notes, cards: [card, ...(state.notes.cards || [])] } };
    }
    case "UPDATE_NOTE": {
      return {
        ...state,
        notes: {
          ...state.notes,
          cards: (state.notes.cards || []).map((c) => (c.id === action.id ? { ...c, title: action.title, body: action.body, updatedAt: Date.now() } : c)),
        },
      };
    }
    case "DELETE_NOTE": {
      return { ...state, notes: { ...state.notes, cards: (state.notes.cards || []).filter((c) => c.id !== action.id) } };
    }

    // Event tasks
    case "TOGGLE_EVENT_TASK": {
      return {
        ...state,
        event: {
          ...state.event,
          tasks: (state.event.tasks || []).map((t) => (t.id === action.id ? { ...t, done: !t.done } : t)),
        },
      };
    }

    // Baggage
    case "SET_BAG_WEIGHT": {
      return {
        ...state,
        baggage: {
          ...state.baggage,
          bags: (state.baggage.bags || []).map((b) => (b.id === action.id ? { ...b, plannedKg: action.value } : b)),
        },
      };
    }

    case "RESET_LOCAL": {
      return DEFAULT_DB;
    }
    default:
      return state;
  }
}

// -----------------------------
// UI Primitives
// -----------------------------
function Card({ children, className }) {
  return (
    <div
      className={cx("rounded-2xl border", className)}
      style={{
        backgroundColor: THEME.surface,
        borderColor: THEME.border,
        boxShadow: "0 1px 0 rgba(17,24,39,0.03)",
      }}
    >
      {children}
    </div>
  );
}

function CardHeader({ title, subtitle, right }) {
  return (
    
    <div className="px-4 pt-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-neutral-900 truncate">{title}</div>
        {subtitle ? <div className="mt-1 text-xs text-neutral-500">{subtitle}</div> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

function CardBody({ children, className }) {
  return <div className={cx("px-4 pb-4 pt-3", className)}>{children}</div>;
}

function Pill({ children, tone = "teal" }) {
  const base = "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs";
  const map = {
    teal: { border: "#BFE8E2", bg: "#E8F7F4", text: "#0F766E" },
    neutral: { border: THEME.border, bg: "#F3F0EA", text: "#374151" },
    warn: { border: "#F8D8A3", bg: "#FFF3E0", text: "#92400E" },
    indigo: { border: "#C7D2FE", bg: "#EEF2FF", text: "#3730A3" },
  };
  const t = map[tone] || map.neutral;
  return (
    <span className={base} style={{ borderColor: t.border, backgroundColor: t.bg, color: t.text }}>
      {children}
    </span>
  );
}

function Button({ children, onClick, variant = "primary", className, disabled, title }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition active:scale-[0.99] disabled:opacity-50 disabled:active:scale-100";

  const styles =
    variant === "primary"
      ? "text-white"
      : variant === "outline"
      ? "border bg-transparent"
      : variant === "ghost"
      ? "bg-transparent"
      : "bg-neutral-900 text-white";

  const inlineStyle =
    variant === "primary"
      ? { backgroundColor: THEME.accent, boxShadow: "0 1px 0 rgba(17,24,39,0.05)" }
      : variant === "outline"
      ? { borderColor: THEME.border, backgroundColor: "rgba(255,255,255,0.35)", color: THEME.text.primary }
      : variant === "ghost"
      ? { color: THEME.text.secondary }
      : undefined;

  return (
    <button
      title={title}
      className={cx(base, styles, className)}
      style={inlineStyle}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function IconButton({ icon: Icon, onClick, label, tone = "neutral" }) {
  const toneStyles =
    tone === "teal"
      ? { borderColor: "#BFE8E2", backgroundColor: "#E8F7F4", color: "#0F766E" }
      : tone === "warn"
      ? { borderColor: "#F8D8A3", backgroundColor: "#FFF3E0", color: "#92400E" }
      : tone === "indigo"
      ? { borderColor: "#C7D2FE", backgroundColor: "#EEF2FF", color: "#3730A3" }
      : { borderColor: THEME.border, backgroundColor: "rgba(255,255,255,0.35)", color: THEME.text.secondary };

  return (
    <button
      onClick={onClick}
      className="h-10 w-10 rounded-xl border flex items-center justify-center transition active:scale-[0.99]"
      style={toneStyles}
      title={label}
      aria-label={label}
    >
      <Icon className="h-4.5 w-4.5" style={{ color: toneStyles.color }} />
    </button>
  );
}

function Input({ value, onChange, placeholder, type = "text", className }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cx(
        "w-full rounded-xl border px-3 py-2 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2",
        className
      )}
      style={{
        borderColor: THEME.border,
        backgroundColor: "rgba(255,255,255,0.55)",
        color: THEME.text.primary,
      }}
    />
  );
}

function Textarea({ value, onChange, placeholder, rows = 5, className }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className={cx(
        "w-full resize-none rounded-xl border px-3 py-2 text-sm placeholder:text-neutral-400 focus:outline-none focus:ring-2",
        className
      )}
      style={{
        borderColor: THEME.border,
        backgroundColor: "rgba(255,255,255,0.55)",
        color: THEME.text.primary,
      }}
    />
  );
}

function CheckRow({ checked, label, onToggle, right }) {
  return (
    <button
      onClick={onToggle}
      className="w-full flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-neutral-50 transition"
    >
      {checked ? <CheckCircle2 className="h-5 w-5 text-teal-700" /> : <Circle className="h-5 w-5 text-neutral-300" />}
      <div className={cx("text-sm", checked ? "text-neutral-400 line-through" : "text-neutral-800")}>{label}</div>
      {right ? <div className="ml-auto shrink-0">{right}</div> : null}
    </button>
  );
}

function Modal({ open, title, children, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/25 p-4">
      <div className="mx-auto max-w-md">
        <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between">
            <div className="text-sm font-semibold text-neutral-900 truncate">{title}</div>
            <button
              onClick={onClose}
              className="h-9 w-9 rounded-xl border border-neutral-200 flex items-center justify-center hover:bg-neutral-50"
              aria-label="Close"
            >
              <X className="h-4.5 w-4.5 text-neutral-700" />
            </button>
          </div>
          <div className="px-4 py-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

// -----------------------------
// Reminders slider
// -----------------------------
function RemindersSlider({ db, dispatch, onNavigate }) {
  const dateISO = db.meta.selectedDate;
  const active = (db.reminders.items || [])
    .filter((r) => !r.done)
    .slice()
    .sort((a, b) => parseISODate(a.dateISO).getTime() - parseISODate(b.dateISO).getTime());

  const [idx, setIdx] = useState(0);
  useEffect(() => {
    setIdx(0);
  }, [dateISO]);

  if (active.length === 0) return null;
  const item = active[Math.min(idx, active.length - 1)];
  const dLeft = daysUntil(item.dateISO, dateISO);
  const label = dLeft > 0 ? `${dLeft}d left` : dLeft === 0 ? "Today" : `${Math.abs(dLeft)}d ago`;

  return (
    <Card className="overflow-hidden">
      <div className="px-4 pt-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4.5 w-4.5 text-teal-700" />
          <div>
            <div className="text-sm font-semibold text-neutral-900">Reminders</div>
            <div className="text-xs text-neutral-500">Stays until you mark done</div>
          </div>
        </div>
        <Pill tone="teal">{idx + 1}/{active.length}</Pill>
      </div>
      <div className="px-4 pb-4 pt-3">
        <div className="rounded-2xl border border-neutral-200 p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-neutral-900 truncate">{item.title}</div>
              <div className="mt-1 text-xs text-neutral-500 flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {item.dateISO}
                </span>
                <Pill tone={dLeft <= 7 && dLeft >= 0 ? "warn" : "neutral"}>{label}</Pill>
              </div>
              <div className="mt-2 text-sm text-neutral-700 leading-relaxed">{item.body}</div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (item.linked?.type) onNavigate(item.linked.type);
              }}
            >
              Open
            </Button>
            <Button onClick={() => dispatch({ type: "DISMISS_REMINDER", id: item.id })}>Done</Button>
            <div className="ml-auto flex items-center gap-1">
              <IconButton
                icon={ChevronLeft}
                label="Prev"
                onClick={() => setIdx((v) => Math.max(0, v - 1))}
              />
              <IconButton
                icon={ChevronRight}
                label="Next"
                onClick={() => setIdx((v) => Math.min(active.length - 1, v + 1))}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

// -----------------------------
// Pages
// -----------------------------
function CurrentStatusHeader({ db }) {
  const dateISO = db.meta.selectedDate;
  const status = getStatusForDate(dateISO);
  return (
    <Card>
      <CardHeader
        title="Current Status"
        subtitle="Auto-derived from the trip timeline"
        right={<Pill tone={db.meta.dayToggle === "focus" ? "teal" : "neutral"}>{db.meta.dayToggle === "focus" ? "Focus" : "Family"}</Pill>}
      />
      <CardBody className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-neutral-200 p-3">
            <div className="text-xs text-neutral-500">Date</div>
            <div className="mt-1 text-sm font-semibold text-neutral-900">{parseISODate(dateISO).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</div>
            <div className="mt-2">
              <Input type="date" value={dateISO} onChange={() => {}} className="hidden" />
            </div>
          </div>
          <div className="rounded-2xl border border-neutral-200 p-3">
            <div className="text-xs text-neutral-500 flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> Location
            </div>
            <div className="mt-1 text-sm font-semibold text-neutral-900">{status.location}</div>
            <div className="mt-1 text-xs text-neutral-500">{status.mode}</div>
          </div>
        </div>
        {(status.events?.length || status.note || status.stay) ? (
          <div className="rounded-2xl border border-neutral-200 p-3">
            <div className="text-xs text-neutral-500">Details</div>
            {status.stay ? <div className="mt-1 text-sm text-neutral-800">Stay: <span className="font-medium">{status.stay}</span></div> : null}
            {status.note ? <div className="mt-1 text-sm text-neutral-800">{status.note}</div> : null}
            {status.events?.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {status.events.map((e) => (
                  <Pill key={e} tone="teal">{e}</Pill>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

function DailyRhythm({ db, dispatch }) {
  const dateISO = db.meta.selectedDate;
  const status = getStatusForDate(dateISO);
  const toggle = db.meta.dayToggle;

  const health = db.healthByDate[dateISO] || { movement: false, study: false, protein: false };

  const dayPlan = useMemo(() => {
    // Lightweight split-view timeline (focus vs family)
    // Derived from status + your preferences
    const base = {
      focus: [
        { time: "AM", title: "Deep Work / Study", detail: "Protect 30–60 min. One meaningful outcome." },
        { time: "Mid", title: "Admin Sweep", detail: "Parent tasks + bookings + docs." },
        { time: "PM", title: "Health + Reset", detail: "Walk, hydration, light dinner." },
      ],
      family: [
        { time: "AM", title: "Baby Rhythm", detail: "Feed + nap windows. Keep plan light." },
        { time: "Mid", title: "Family Time", detail: "Parents + errands with buffer." },
        { time: "PM", title: "Calm Evening", detail: "Low stimulation, early wind-down." },
      ],
    };

    // If event day, highlight
    if ((status.events || []).length) {
      base.focus = [{ time: "Today", title: status.events.join(" • "), detail: "Keep schedule flexible. Preserve energy." }, ...base.focus];
      base.family = [{ time: "Today", title: status.events.join(" • "), detail: "Treat as a special day. Keep baby comfortable." }, ...base.family];
    }

    // Split-base period hint
    if (status.mode === "Split-base") {
      base.focus.unshift({ time: "Mode", title: "Split-base", detail: "Aikansh: HYD. Ankita: JAI. Stay synced via tasks + notes." });
      base.family.unshift({ time: "Mode", title: "Split-base", detail: "Do fewer things, but do them calmly." });
    }

    return base;
  }, [status]);

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader
          title="Daily Rhythm"
          subtitle="Split-view timeline + a simple health cadence"
          right={
            <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-1">
              <button
                className={cx(
                  "px-3 py-1.5 text-sm rounded-lg transition",
                  toggle === "focus" ? "text-white" : "text-neutral-700 hover:bg-neutral-50"
                )}
                style={toggle === "focus" ? { backgroundColor: TEAL } : undefined}
                onClick={() => dispatch({ type: "SET_DAY_TOGGLE", value: "focus" })}
              >
                Focus
              </button>
              <button
                className={cx(
                  "px-3 py-1.5 text-sm rounded-lg transition",
                  toggle === "family" ? "text-white" : "text-neutral-700 hover:bg-neutral-50"
                )}
                style={toggle === "family" ? { backgroundColor: TEAL } : undefined}
                onClick={() => dispatch({ type: "SET_DAY_TOGGLE", value: "family" })}
              >
                Family
              </button>
            </div>
          }
        />
        <CardBody className="space-y-3">
          <div className="rounded-2xl border border-neutral-200 p-3">
            <div className="text-xs text-neutral-500">Selected date</div>
            <div className="mt-1 flex items-center gap-2">
              <Input type="date" value={dateISO} onChange={(v) => dispatch({ type: "SET_DATE", value: v })} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            {dayPlan[toggle].map((row, i) => (
              <div key={i} className="rounded-2xl border border-neutral-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <Pill tone="neutral">{row.time}</Pill>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-neutral-900">{row.title}</div>
                    <div className="mt-1 text-sm text-neutral-700 leading-relaxed">{row.detail}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-neutral-200 p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-neutral-900">Health</div>
                <div className="text-xs text-neutral-500">Small check-ins beat perfect plans</div>
              </div>
              <Pill tone="teal">3 habits</Pill>
            </div>
            <div className="mt-2 space-y-1">
              <CheckRow
                checked={health.movement}
                label="30min Movement"
                onToggle={() => dispatch({ type: "TOGGLE_HEALTH", dateISO, key: "movement" })}
              />
              <CheckRow
                checked={health.study}
                label="Study Goal"
                onToggle={() => dispatch({ type: "TOGGLE_HEALTH", dateISO, key: "study" })}
              />
              <CheckRow
                checked={health.protein}
                label="Vegetarian Protein"
                onToggle={() => dispatch({ type: "TOGGLE_HEALTH", dateISO, key: "protein" })}
              />
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function ParentHub({ db, dispatch }) {
  const [addingCat, setAddingCat] = useState(null);
  const [newTask, setNewTask] = useState("");

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader title="Parent Work Hub" subtitle="Admin tasks organized by category" right={<Pill tone="teal">Ops</Pill>} />
        <CardBody className="space-y-2">
          {(db.parentHub.categories || []).map((c) => {
            const done = (c.items || []).filter((i) => i.done).length;
            const total = (c.items || []).length;
            return (
              <div key={c.id} className="rounded-2xl border border-neutral-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-neutral-900">{c.name}</div>
                    <div className="mt-1 text-xs text-neutral-500">{done}/{total} done</div>
                  </div>
                  <Button variant="outline" onClick={() => setAddingCat(c.id)}>
                    <Plus className="h-4 w-4" /> Add
                  </Button>
                </div>
                <div className="mt-2 space-y-1">
                  {(c.items || []).map((it) => (
                    <CheckRow
                      key={it.id}
                      checked={it.done}
                      label={it.label}
                      onToggle={() => dispatch({ type: "TOGGLE_PARENT_TASK", catId: c.id, itemId: it.id })}
                    />
                  ))}
                </div>
                {addingCat === c.id ? (
                  <div className="mt-3 flex items-center gap-2">
                    <Input value={newTask} onChange={setNewTask} placeholder="New task…" />
                    <Button
                      onClick={() => {
                        if (!newTask.trim()) return;
                        dispatch({ type: "ADD_PARENT_TASK", catId: c.id, label: newTask });
                        setNewTask("");
                        setAddingCat(null);
                      }}
                      disabled={!newTask.trim()}
                    >
                      Save
                    </Button>
                    <Button variant="ghost" onClick={() => setAddingCat(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </CardBody>
      </Card>
    </div>
  );
}

function BabyHQ({ db, dispatch }) {
  // Tabs derived from sections but still show key 3 first
  const sections = db.baby.sections || [];

  const [activeId, setActiveId] = useState(sections[0]?.id || "");
  useEffect(() => {
    if (!sections.find((s) => s.id === activeId)) setActiveId(sections[0]?.id || "");
  }, [sections, activeId]);

  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("New Checklist");

  const active = sections.find((s) => s.id === activeId) || sections[0];

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader
          title="Baby HQ"
          subtitle="Ava’s flight kit, eczema care, and food patterns"
          right={
            <div className="flex items-center gap-2">
              <IconButton icon={Plus} label="Add section" onClick={() => setAddOpen(true)} />
              <Pill tone="teal">Ava</Pill>
            </div>
          }
        />
        <CardBody>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={cx(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs transition",
                  activeId === s.id ? "text-white border-teal-600" : "border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                )}
                style={activeId === s.id ? { backgroundColor: TEAL } : undefined}
              >
                {s.title}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      {active ? (
        active.type === "checklist" ? (
          <BabyChecklistSection section={active} dispatch={dispatch} />
        ) : active.type === "medical" ? (
          <BabyMedicalSection section={active} dispatch={dispatch} />
        ) : (
          <BabyFoodSection section={active} dispatch={dispatch} />
        )
      ) : null}

      <Modal open={addOpen} title="Add Baby Section" onClose={() => setAddOpen(false)}>
        <div className="space-y-3">
          <div>
            <div className="text-xs text-neutral-500 mb-1">Section title</div>
            <Input value={newTitle} onChange={setNewTitle} />
          </div>
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                dispatch({ type: "ADD_BABY_SECTION", title: newTitle });
                setAddOpen(false);
              }}
            >
              Create
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
          </div>
          <div className="text-xs text-neutral-500">New sections default to a checklist. You can evolve them later.</div>
        </div>
      </Modal>
    </div>
  );
}

function BabyChecklistSection({ section, dispatch }) {
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("");
  const done = (section.items || []).filter((i) => i.done).length;
  const total = (section.items || []).length;

  return (
    <Card>
      <CardHeader title={section.title} subtitle={`${done}/${total} done`} right={<Pill tone={done === total ? "teal" : "neutral"}>{done === total ? "Ready" : "In progress"}</Pill>} />
      <CardBody className="space-y-2">
        <div className="space-y-1">
          {(section.items || []).map((it) => (
            <CheckRow
              key={it.id}
              checked={it.done}
              label={it.label}
              onToggle={() => dispatch({ type: "TOGGLE_BABY_ITEM", sectionId: section.id, itemId: it.id })}
            />
          ))}
        </div>
        {adding ? (
          <div className="flex items-center gap-2">
            <Input value={label} onChange={setLabel} placeholder="New item…" />
            <Button
              onClick={() => {
                if (!label.trim()) return;
                dispatch({ type: "ADD_BABY_ITEM", sectionId: section.id, label });
                setLabel("");
                setAdding(false);
              }}
              disabled={!label.trim()}
            >
              Add
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Add item
          </Button>
        )}
      </CardBody>
    </Card>
  );
}

function BabyMedicalSection({ section, dispatch }) {
  const [dateISO, setDateISO] = useState(toISODate(new Date()));
  const [severity, setSeverity] = useState("mild");
  const [note, setNote] = useState("");

  const checklist = section.medical?.checklist || [];
  const entries = section.medical?.entries || [];

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader title="Medical Checklist" subtitle="Eczema care + supplements" right={<Pill tone="warn">Skin</Pill>} />
        <CardBody className="space-y-1">
          {checklist.map((it) => (
            <CheckRow
              key={it.id}
              checked={it.done}
              label={it.label}
              onToggle={() => dispatch({ type: "TOGGLE_BABY_MED_CHECK", sectionId: section.id, itemId: it.id })}
            />
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Medical Log" subtitle="Short notes help spot triggers" />
        <CardBody className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={dateISO} onChange={setDateISO} />
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-200"
            >
              <option value="mild">Mild</option>
              <option value="moderate">Moderate</option>
              <option value="severe">Severe</option>
            </select>
          </div>
          <Textarea value={note} onChange={setNote} placeholder="What did you apply? Any triggers? Sleep impact?" rows={4} />
          <Button
            onClick={() => {
              if (!note.trim()) return;
              dispatch({ type: "ADD_BABY_MED_ENTRY", sectionId: section.id, dateISO, severity, note: note.trim() });
              setNote("");
            }}
            disabled={!note.trim()}
          >
            Save entry
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Recent Entries" subtitle={entries.length ? "Newest first" : "No entries yet"} />
        <CardBody className="space-y-2">
          {entries.length === 0 ? (
            <div className="text-sm text-neutral-600">Add the first entry above.</div>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="rounded-2xl border border-neutral-200 p-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold text-neutral-900">{e.dateISO}</div>
                    <div className="mt-1">
                      <Pill tone={e.severity === "severe" ? "warn" : e.severity === "moderate" ? "neutral" : "teal"}>{e.severity}</Pill>
                    </div>
                  </div>
                </div>
                <div className="mt-2 text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed">{e.note}</div>
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function BabyFoodSection({ section, dispatch }) {
  const [dateISO, setDateISO] = useState(toISODate(new Date()));
  const [time, setTime] = useState("08:00");
  const [food, setFood] = useState("");
  const [reaction, setReaction] = useState("");

  const entries = section.entries || [];

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader title="Food Tracker" subtitle="Log meals for patterns" />
        <CardBody className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Input type="date" value={dateISO} onChange={setDateISO} />
            <Input type="time" value={time} onChange={setTime} />
          </div>
          <Input value={food} onChange={setFood} placeholder="Food (e.g., banana mash, dal-rice)" />
          <Input value={reaction} onChange={setReaction} placeholder="Reaction (optional): rash, happy, gassy, none" />
          <Button
            onClick={() => {
              if (!food.trim()) return;
              dispatch({ type: "ADD_BABY_FOOD_ENTRY", sectionId: section.id, dateISO, time, food: food.trim(), reaction: reaction.trim() });
              setFood("");
              setReaction("");
            }}
            disabled={!food.trim()}
          >
            Add entry
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Recent Foods" subtitle={entries.length ? "Newest first" : "No entries yet"} />
        <CardBody className="space-y-2">
          {entries.length === 0 ? (
            <div className="text-sm text-neutral-600">Log a meal above.</div>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="rounded-2xl border border-neutral-200 p-3">
                <div className="text-sm font-semibold text-neutral-900">
                  {e.dateISO} • {e.time}
                </div>
                <div className="mt-1 text-sm text-neutral-700">{e.food}</div>
                {e.reaction ? <div className="mt-1 text-xs text-neutral-500">Reaction: {e.reaction}</div> : null}
              </div>
            ))
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function DocumentVault({ db, dispatch }) {
  const [uploadingTo, setUploadingTo] = useState(null);
  const [fileName, setFileName] = useState("");

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader title="Document Vault" subtitle="Folders + simulated uploads (metadata stored)" right={<Pill tone="teal">Vault</Pill>} />
        <CardBody className="space-y-2">
          {(db.docs.folders || []).map((fo) => (
            <div key={fo.id} className="rounded-2xl border border-neutral-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Folder className="h-4.5 w-4.5 text-teal-700" />
                    <div className="text-sm font-semibold text-neutral-900 truncate">{fo.name}</div>
                  </div>
                  <div className="mt-1 text-xs text-neutral-500">{(fo.files || []).length} files</div>
                </div>
                <Button variant="outline" onClick={() => setUploadingTo(fo.id)}>
                  <Upload className="h-4 w-4" /> Upload
                </Button>
              </div>
              {(fo.files || []).length ? (
                <div className="mt-3 grid grid-cols-1 gap-2">
                  {fo.files.map((f) => (
                    <div key={f.id} className="rounded-xl border border-neutral-200 px-3 py-2">
                      <div className="text-sm text-neutral-800">{f.name}</div>
                      <div className="text-xs text-neutral-500 mt-0.5">Added {new Date(f.addedAt).toLocaleDateString()}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-3 text-sm text-neutral-600">No files yet.</div>
              )}
            </div>
          ))}
        </CardBody>
      </Card>

      <Modal open={!!uploadingTo} title="Upload (Simulated)" onClose={() => setUploadingTo(null)}>
        <div className="space-y-3">
          <div className="text-sm text-neutral-700">
            This simulates a file upload by storing the <span className="font-medium">file name</span> + timestamp.
          </div>
          <Input value={fileName} onChange={setFileName} placeholder="e.g., Ankita_Passport.pdf" />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                if (!fileName.trim()) return;
                dispatch({ type: "UPLOAD_DOC", folderId: uploadingTo, fileName: fileName.trim() });
                setFileName("");
                setUploadingTo(null);
              }}
              disabled={!fileName.trim()}
            >
              Add
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setUploadingTo(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Notes({ db, dispatch }) {
  const [selected, setSelected] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickBody, setQuickBody] = useState("");

  const cards = db.notes.cards || [];

  const openCard = (c) => {
    setSelected(c);
    setEditTitle(c.title);
    setEditBody(c.body);
  };

  return (
    <div className="space-y-3 relative">
      <Card>
        <CardHeader title="Keep-Style Notes" subtitle="Tap a card to open & edit" right={<Pill tone="teal">Notes</Pill>} />
        <CardBody>
          {cards.length === 0 ? <div className="text-sm text-neutral-600">No notes yet.</div> : null}
          <div className="grid grid-cols-2 gap-2">
            {cards.map((c) => (
              <button
                key={c.id}
                onClick={() => openCard(c)}
                className="text-left rounded-2xl border border-neutral-200 p-3 hover:bg-neutral-50 transition"
              >
                <div className="text-sm font-semibold text-neutral-900 line-clamp-1">{c.title}</div>
                <div className="mt-1 text-xs text-neutral-500">{new Date(c.updatedAt).toLocaleDateString()}</div>
                <div className="mt-2 text-sm text-neutral-700 whitespace-pre-wrap leading-relaxed line-clamp-6">{c.body}</div>
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* Quick Add floating button */}
      <button
        onClick={() => setQuickOpen(true)}
        className="fixed bottom-20 right-4 z-40 h-12 w-12 rounded-2xl shadow-sm border border-teal-200 bg-teal-600 text-white flex items-center justify-center active:scale-[0.99]"
        style={{ backgroundColor: TEAL }}
        aria-label="Quick Add"
        title="Quick Add"
      >
        <Plus className="h-5 w-5" />
      </button>

      {/* Note editor modal */}
      <Modal
        open={!!selected}
        title={selected ? "Edit Note" : "Edit"}
        onClose={() => {
          setSelected(null);
        }}
      >
        <div className="space-y-3">
          <Input value={editTitle} onChange={setEditTitle} placeholder="Title" />
          <Textarea value={editBody} onChange={setEditBody} placeholder="Write…" rows={8} />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                if (!selected) return;
                dispatch({ type: "UPDATE_NOTE", id: selected.id, title: editTitle.trim() || "Untitled", body: editBody });
                setSelected(null);
              }}
            >
              Save
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                if (!selected) return;
                dispatch({ type: "DELETE_NOTE", id: selected.id });
                setSelected(null);
              }}
            >
              Delete
            </Button>
          </div>
          <div className="text-xs text-neutral-500">Edits persist and (if enabled) sync to your shared household.</div>
        </div>
      </Modal>

      {/* Quick add modal */}
      <Modal open={quickOpen} title="Quick Add" onClose={() => setQuickOpen(false)}>
        <div className="space-y-3">
          <Input value={quickTitle} onChange={setQuickTitle} placeholder="Title" />
          <Textarea value={quickBody} onChange={setQuickBody} placeholder="Note…" rows={6} />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={() => {
                if (!quickTitle.trim() && !quickBody.trim()) return;
                dispatch({ type: "ADD_NOTE", title: quickTitle.trim() || "Untitled", body: quickBody });
                setQuickTitle("");
                setQuickBody("");
                setQuickOpen(false);
              }}
              disabled={!quickTitle.trim() && !quickBody.trim()}
            >
              Add
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setQuickOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function EventCenter({ db, dispatch }) {
  const dateISO = db.meta.selectedDate;
  const target = db.event.dateISO;
  const dLeft = daysUntil(target, dateISO);
  const label = dLeft > 0 ? `${dLeft} days to go` : dLeft === 0 ? "Today!" : `${Math.abs(dLeft)} days ago`;
  const tasks = db.event.tasks || [];
  const done = tasks.filter((t) => t.done).length;

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader title="Event Center" subtitle={db.event.title} right={<Pill tone="teal">{target}</Pill>} />
        <CardBody className="space-y-3">
          <div className="rounded-2xl border border-neutral-200 p-4">
            <div className="text-xs text-neutral-500">Countdown</div>
            <div className="mt-1 text-2xl font-semibold text-neutral-900">{label}</div>
            <div className="mt-2 text-sm text-neutral-700">Keep it minimal: baby comfort, photos, and calm flow.</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-neutral-200 p-3">
              <div className="text-xs text-neutral-500">Progress</div>
              <div className="mt-1 text-sm font-semibold text-neutral-900">{done}/{tasks.length}</div>
            </div>
            <div className="rounded-2xl border border-neutral-200 p-3">
              <div className="text-xs text-neutral-500">Event date</div>
              <div className="mt-1 text-sm font-semibold text-neutral-900">{target}</div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Tasks" subtitle="Tap to check off" />
        <CardBody className="space-y-1">
          {tasks.map((t) => (
            <CheckRow key={t.id} checked={t.done} label={t.label} onToggle={() => dispatch({ type: "TOGGLE_EVENT_TASK", id: t.id })} />
          ))}
        </CardBody>
      </Card>
    </div>
  );
}

function MorePage({ db, dispatch }) {
  return (
    <div className="space-y-3">
      <SuitcasePlanner db={db} dispatch={dispatch} />
      <SyncPanel db={db} dispatch={dispatch} />
      <Card>
        <CardHeader title="Local Controls" subtitle="Fallback only" />
        <CardBody className="space-y-2">
          <div className="text-sm text-neutral-700">
            If cloud sync is enabled, resetting local fallback won’t delete cloud data.
          </div>
          <Button
            variant="outline"
            onClick={() => {
              localStorage.removeItem(STORAGE_FALLBACK_KEY);
              dispatch({ type: "RESET_LOCAL" });
            }}
          >
            Reset local fallback
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}

function SuitcasePlanner({ db, dispatch }) {
  const bags = db.baggage.bags || [];
  const flights = db.baggage.flights || [];

  const [flightId, setFlightId] = useState(flights[0]?.id || "");
  useEffect(() => {
    if (!flights.find((f) => f.id === flightId)) setFlightId(flights[0]?.id || "");
  }, [flightId, flights]);

  const flight = flights.find((f) => f.id === flightId) || flights[0];

  const violations = useMemo(() => {
    if (!flight) return [];
    const limit = flight.checkedLimitKgPerBag;
    const cabinLimit = flight.cabinLimitKg;
    const v = [];
    for (const b of bags) {
      const isCabin = b.code.startsWith("C");
      const isChecked = b.code.startsWith("B") && b.code !== "B5";
      const isCrib = b.code === "B5";
      if (isCabin && b.plannedKg > cabinLimit) v.push(`${b.code}: cabin ${b.plannedKg}kg > ${cabinLimit}kg`);
      if (isChecked && b.plannedKg > limit) v.push(`${b.code}: ${b.plannedKg}kg > ${limit}kg`);
      if (isCrib && flight.infantAllowanceKg && b.plannedKg > flight.infantAllowanceKg) v.push(`${b.code}: ${b.plannedKg}kg > infant ${flight.infantAllowanceKg}kg`);
    }
    return v;
  }, [bags, flight]);

  return (
    <Card>
      <CardHeader
        title="Suitcase Planner"
        subtitle="Weight calculator + flight rules"
        right={<Pill tone="teal"><Luggage className="h-3.5 w-3.5" /> Planner</Pill>}
      />
      <CardBody className="space-y-3">
        <div className="rounded-2xl border border-neutral-200 p-3">
          <div className="text-xs text-neutral-500 mb-2">Select flight</div>
          <select
            value={flightId}
            onChange={(e) => setFlightId(e.target.value)}
            className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-200"
          >
            {flights.map((f) => (
              <option key={f.id} value={f.id}>
                {f.dateISO} — {f.route} ({f.airline})
              </option>
            ))}
          </select>
          {flight ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-neutral-200 p-3">
                <div className="text-xs text-neutral-500">Checked limit</div>
                <div className="mt-1 text-sm font-semibold text-neutral-900">{flight.checkedLimitKgPerBag} kg/bag</div>
                <div className="mt-1 text-xs text-neutral-500">Bags allowed: {flight.checkedBagsAllowed ?? "—"}</div>
              </div>
              <div className="rounded-2xl border border-neutral-200 p-3">
                <div className="text-xs text-neutral-500">Cabin limit</div>
                <div className="mt-1 text-sm font-semibold text-neutral-900">{flight.cabinLimitKg} kg</div>
                <div className="mt-1 text-xs text-neutral-500">Infant: {flight.infantAllowanceKg ? `${flight.infantAllowanceKg} kg` : "—"}</div>
              </div>
            </div>
          ) : null}
          {flight?.notes ? <div className="mt-3 text-sm text-neutral-700">{flight.notes}</div> : null}
        </div>

        <div className="rounded-2xl border border-neutral-200 p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-neutral-900">Bag Weights</div>
              <div className="text-xs text-neutral-500">Enter planned weights (kg)</div>
            </div>
            <Pill tone={violations.length ? "warn" : "teal"}><Scale className="h-3.5 w-3.5" /> {violations.length ? "Check" : "OK"}</Pill>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2">
            {bags.map((b) => (
              <div key={b.id} className="rounded-2xl border border-neutral-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-neutral-900">{b.code}</div>
                    <div className="text-xs text-neutral-500">{b.label} • Max {b.maxKg}kg</div>
                  </div>
                  <div className="w-28">
                    <Input
                      type="number"
                      value={String(b.plannedKg)}
                      onChange={(v) => dispatch({ type: "SET_BAG_WEIGHT", id: b.id, value: Math.max(0, Number(v || 0)) })}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {violations.length ? (
            <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <div className="text-sm font-semibold text-amber-900">Potential Issues</div>
              <ul className="mt-2 list-disc pl-5 text-sm text-amber-900">
                {violations.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
              <div className="mt-2 text-xs text-amber-800">
                Tip: Domestic 15kg legs → keep Seattle bags under-packed to 15kg to avoid heavy excess fees.
              </div>
            </div>
          ) : (
            <div className="mt-3 text-sm text-neutral-600">Looks good for this flight’s limits.</div>
          )}
        </div>

        <Card className="border-neutral-200">
          <CardHeader title="Strategy Notes" subtitle="From your master plan" />
          <CardBody className="space-y-2">
            <div className="text-sm text-neutral-700 leading-relaxed">
              • Weight discipline on 15kg domestic legs (IndiGo/AI Express).<br />
              • Crib (Guava Lotus) is checked using infant allowance or helper allowance.<br />
              • IndiGo Super 6E (JAI→HYD) allows 25kg per person — use it to fully pack Seattle bags.<br />
              • Umbrella stroller gate-check is always free (zero weight impact).
            </div>
          </CardBody>
        </Card>
      </CardBody>
    </Card>
  );
}

function SyncPanel({ db, dispatch }) {
  const [status, setStatus] = useState({ state: "idle", msg: "" });
  const [key, setKey] = useState(db.meta.householdKey || "");

  const firebaseConfigured = typeof window !== "undefined" && window.__SAHAYATRI_FIREBASE__?.projectId;

  return (
    <Card>
      <CardHeader title="Shared Sync" subtitle="Use a Household Key to sync with Ankita" right={<Pill tone={firebaseConfigured ? "teal" : "warn"}>{firebaseConfigured ? "Cloud" : "Needs Firebase"}</Pill>} />
      <CardBody className="space-y-2">
        <div className="text-sm text-neutral-700 leading-relaxed">
          Enter a <span className="font-medium">Household Key</span> (any short phrase). Use the same key on both devices.
        </div>
        <Input value={key} onChange={setKey} placeholder="e.g., sahayatri-ava-2026" />
        <div className="flex gap-2">
          <Button
            className="flex-1"
            onClick={async () => {
              const tripId = key.trim();
              if (!tripId) return;
              setStatus({ state: "loading", msg: "Loading shared data…" });
              dispatch({ type: "SET_HOUSEHOLD_KEY", value: tripId });
              const res = await loadShared(tripId);
              if (res.ok) {
                setStatus({ state: "ok", msg: "Loaded shared data." });
              } else {
                setStatus({ state: "warn", msg: "Firebase not configured. Using local fallback only." });
              }
            }}
          >
            Connect
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={async () => {
              const tripId = (db.meta.householdKey || key).trim();
              if (!tripId) return;
              setStatus({ state: "loading", msg: "Pushing data to cloud…" });
              const res = await saveShared(tripId, db);
              if (res.ok) setStatus({ state: "ok", msg: "Synced." });
              else setStatus({ state: "warn", msg: "Firebase not configured. Cannot sync." });
            }}
          >
            Sync now
          </Button>
        </div>
        <div className={cx("text-xs", status.state === "warn" ? "text-amber-700" : status.state === "ok" ? "text-teal-700" : "text-neutral-500")}>
          {status.msg || (db.meta.lastSyncedAt ? `Last synced: ${new Date(db.meta.lastSyncedAt).toLocaleString()}` : "Not synced yet")}
        </div>
        {!firebaseConfigured ? (
          <div className="text-xs text-amber-800 rounded-2xl border border-amber-200 bg-amber-50 p-3">
            To enable real cross-device sync, add Firebase config to <span className="font-mono">window.__SAHAYATRI_FIREBASE__</span>.
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

function HomePage({ db, dispatch, onNavigate }) {
  return (
    <div className="space-y-3">
      <CurrentStatusHeader db={db} />
      <RemindersSlider db={db} dispatch={dispatch} onNavigate={onNavigate} />
      <DailyRhythm db={db} dispatch={dispatch} />
      <Card>
        <CardHeader title="Quick Links" subtitle="Jump to what matters" />
        <CardBody className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => onNavigate("baby")}>Baby HQ</Button>
          <Button variant="outline" onClick={() => onNavigate("parent")}>Parent Hub</Button>
          <Button variant="outline" onClick={() => onNavigate("docs")}>Docs</Button>
          <Button variant="outline" onClick={() => onNavigate("notes")}>Notes</Button>
        </CardBody>
      </Card>
    </div>
  );
}

// -----------------------------
// App Shell + persistence
// -----------------------------
const NAV = [
  { key: "home", label: "Home", icon: Home },
  { key: "baby", label: "Baby", icon: Baby },
  { key: "parent", label: "Parent", icon: Users },
  { key: "docs", label: "Docs", icon: Folder },
  { key: "notes", label: "Notes", icon: StickyNote },
  { key: "more", label: "More", icon: MoreHorizontal },
];

export default function SahayatriApp() {
  const [db, dispatch] = useReducer(reducer, undefined, loadFallback);
  const [page, setPage] = useState("home");

  // Load shared data when householdKey present
  useEffect(() => {
    let mounted = true;
    (async () => {
      const tripId = db.meta.householdKey?.trim();
      if (!tripId) return;
      const res = await loadShared(tripId);
      if (mounted && res.ok && res.data) {
        // Merge conservative: prefer cloud for canonical
        // Keep current selectedDate (UX) unless cloud has none
        const selectedDate = db.meta.selectedDate;
        const merged = { ...DEFAULT_DB, ...res.data, meta: { ...DEFAULT_DB.meta, ...(res.data.meta || {}), selectedDate } };
        // replace by dispatching a reset-like approach
        // (simple: assign via local fallback write then reload state? can't in reducer)
        // We'll do a shallow overwrite by storing to fallback and forcing reload.
        saveFallback(merged);
        window.location.reload();
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Always persist to fallback localStorage
  useEffect(() => {
    saveFallback(db);
  }, [db]);

  // Debounced cloud sync if enabled
  useDebouncedEffect(
    () => {
      const tripId = db.meta.householdKey?.trim();
      if (!tripId) return;
      saveShared(tripId, db).then(() => {
        // no-op UI; meta updated in cloud
      });
    },
    [db],
    900
  );

  const headerSubtitle = useMemo(() => {
    const hit = NAV.find((n) => n.key === page);
    return hit?.label || "Sahayatri";
  }, [page]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: THEME.bg }}>
      <div className="mx-auto max-w-md">
        {/* Top Bar */}
        <div
        className="sticky top-0 z-40 backdrop-blur border-b"
        style={{ backgroundColor: "rgba(255,252,247,0.88)", borderColor: THEME.border }}
      >
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-2xl border flex items-center justify-center" style={{ borderColor: THEME.border, backgroundColor: THEME.surface }}>
                <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: TEAL }} />
              </div>
              <div>
                <div className="text-sm font-semibold text-neutral-900">Sahayatri</div>
                <div className="text-xs text-neutral-500">{headerSubtitle}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Pill tone={db.meta.dayToggle === "focus" ? "teal" : "neutral"}>
                {db.meta.dayToggle === "focus" ? "Focus" : "Family"}
              </Pill>
            </div>
          </div>
        </div>

        {/* Main */}
        <main className="px-4 py-4 pb-24">
          {page === "home" ? <HomePage db={db} dispatch={dispatch} onNavigate={setPage} /> : null}
          {page === "baby" ? <BabyHQ db={db} dispatch={dispatch} /> : null}
          {page === "parent" ? <ParentHub db={db} dispatch={dispatch} /> : null}
          {page === "docs" ? <DocumentVault db={db} dispatch={dispatch} /> : null}
          {page === "notes" ? <Notes db={db} dispatch={dispatch} /> : null}
          {page === "more" ? <MorePage db={db} dispatch={dispatch} /> : null}
          {/* Optional: Event Center is reachable via Reminders Open, or extend More nav. */}
          {page === "event" ? <EventCenter db={db} dispatch={dispatch} /> : null}
        </main>

        {/* Bottom Nav */}
        <div className="fixed bottom-0 left-0 right-0 z-40">
          <div className="mx-auto max-w-md">
            <div className="border-t" style={{ backgroundColor: "rgba(255,252,247,0.92)", borderColor: THEME.border }}>
              <div className="grid grid-cols-6">
                {NAV.map((n) => {
                  const Icon = n.icon;
                  const active = page === n.key;
                  return (
                    <button
                      key={n.key}
                      onClick={() => setPage(n.key)}
                      className={cx(
                        "px-2 py-3 text-[11px] transition",
                        active ? "text-teal-700" : "text-neutral-500 hover:text-neutral-700"
                      )}
                      style={active ? { color: TEAL } : undefined}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <Icon className={cx("h-5 w-5", active ? "text-teal-700" : "text-neutral-500")} style={active ? { color: TEAL } : undefined} />
                        <div className="leading-none">{n.label}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
