import { useState, useEffect, useCallback } from "react";
import {
  Coffee, ShoppingCart, Plus, Minus, Check, ChefHat, QrCode,
  ArrowLeft, Smartphone, Banknote, Loader2, CheckCircle2, Eye, RefreshCcw,
  Lock, History as HistoryIcon, LogOut, Download, MapPin, Clock, Instagram,
  CalendarCheck, Phone, Users,
} from "lucide-react";
import { motion } from "framer-motion";
import SnakeGame from "./SnakeGame";
import { supabase } from "./supabaseClient";

const CAFE_NAME = "Lentinisocial50";
const CURRENCY = "₹";
const UPI_ID = "9828845123-2@ybl";
const OWNER_PIN = "198145";
const KITCHEN_PIN = "198739";
const STAFF_PATH = "/staff-k7m2qz";

const CAFE_TAGLINE = "Coffee, conversation, and a little bit of home.";
const CAFE_ABOUT = "We're a neighborhood cafe serving fresh coffee, all-day breakfast, and honest food in a space made for lingering. Every cup is made to order, every dish made with care. Come sit a while.";
const CAFE_ADDRESS = "Vyas Colony, Bikaner, Rajasthan, India";
const CAFE_HOURS = "Mon–Sun · 8:00 AM – 10:00 PM";
const CAFE_PHONE = "+91 9700300837";
const CAFE_INSTAGRAM = "https://www.instagram.com/lentinisocial50?igsh=N2ZkczI3c2NqOThr";

const INK = "#2A1B12";
const PAPER = "#F1E8D6";
const COPPER = "#BB5B29";
const SAGE = "#6E7F5C";
const CLAY = "#9C3D34";
const GOLD = "#C9A15B";
const FADE = "#8A8371";

const STATUS_META = {
  new: { label: "New", color: CLAY },
  preparing: { label: "Preparing", color: COPPER },
  ready: { label: "Ready", color: SAGE },
  served: { label: "Served", color: FADE },
};

async function fetchMenu() {
  const { data, error } = await supabase.from("menu_items").select("*").order("category");
  if (error) { console.error(error); return []; }
  return data.map((d) => ({ id: d.id, category: d.category, name: d.name, price: d.price, desc: d.description }));
}

async function fetchOrders() {
  const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: true });
  if (error) { console.error(error); return []; }
  return data.map((d) => ({
    id: d.id, table: d.table_number, items: d.items, subtotal: d.subtotal,
    paymentMethod: d.payment_method, paymentStatus: d.payment_status, status: d.status,
    customerName: d.customer_name, createdAt: new Date(d.created_at).getTime(),
  }));
}

async function insertOrder(order) {
  const { data, error } = await supabase.from("orders").insert([{
    table_number: order.table, items: order.items, subtotal: order.subtotal,
    payment_method: order.paymentMethod, payment_status: order.paymentStatus,
    status: "new", customer_name: order.customerName,
  }]).select().single();
  if (error) throw error;
  return data.id;
}

async function updateOrderRow(id, patch) {
  const dbPatch = {};
  if (patch.status) dbPatch.status = patch.status;
  if (patch.paymentStatus) dbPatch.payment_status = patch.paymentStatus;
  const { error } = await supabase.from("orders").update(dbPatch).eq("id", id);
  if (error) console.error(error);
}

async function fetchTableCount() {
  const { data, error } = await supabase.from("settings").select("value").eq("key", "table_count").single();
  if (error || !data) return 12;
  return Number(data.value);
}

async function saveTableCount(n) {
  await supabase.from("settings").update({ value: n }).eq("key", "table_count");
}

async function markOrderPaid(id) {
  await updateOrderRow(id, { paymentStatus: "paid" });
}

async function fetchReservations() {
  const { data, error } = await supabase.from("reservations").select("*").order("reservation_date", { ascending: true });
  if (error) { console.error(error); return []; }
  return data;
}

async function insertReservation(r) {
  const { error } = await supabase.from("reservations").insert([{
    name: r.name, phone: r.phone, party_size: r.partySize,
    reservation_date: r.date, reservation_time: r.time, message: r.message || null,
  }]);
  if (error) throw error;
}

async function updateReservationStatus(id, status) {
  const { error } = await supabase.from("reservations").update({ status }).eq("id", id);
  if (error) console.error(error);
}

function minutesAgo(ts, now) {
  const m = Math.floor((now - ts) / 60000);
  if (m <= 0) return "just now";
  if (m === 1) return "1 min ago";
  return `${m} min ago`;
}

function paymentLabel(order) {
  if (order.paymentStatus === "paid") {
    return order.paymentMethod === "upi" ? "Paid via UPI" : "Cash received";
  }
  return order.paymentMethod === "upi" ? "UPI — unconfirmed" : "Cash due";
}

/* ---------------------------------- public landing page ---------------------------------- */

function LandingPage({ menu }) {
  const [form, setForm] = useState({ name: "", phone: "", partySize: 2, date: "", time: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const categories = [...new Set(menu.map((m) => m.category))];

  async function submitReservation(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await insertReservation(form);
      setSubmitted(true);
      setForm({ name: "", phone: "", partySize: 2, date: "", time: "", message: "" });
    } catch (err) {
      alert("Something went wrong — please try again or call us directly.");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  }

  const navLinks = [
    { id: "home", label: "Home" },
    { id: "about", label: "About" },
    { id: "menu", label: "Menu" },
    { id: "gallery", label: "Gallery" },
    { id: "reservation", label: "Reservation" },
    { id: "contact", label: "Contact" },
  ];

  return (
    <div style={{ background: PAPER }} className="min-h-screen">
      <div style={{ background: INK }} className="sticky top-0 z-30 px-3 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center gap-1 overflow-x-auto">
          <span style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-sm mr-3 whitespace-nowrap">{CAFE_NAME}</span>
          {navLinks.map((l) => (
            <a key={l.id} href={`#${l.id}`}
              style={{ fontFamily: "Inter", color: PAPER }}
              className="text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap transition-colors hover:bg-[#3a2a1c]">
              {l.label}
            </a>
          ))}
        </div>
      </div>

      <div id="home" style={{ background: `linear-gradient(180deg, rgba(42,27,18,0.55), rgba(42,27,18,0.85)), url(/images/hero.jpg)`, backgroundSize: "cover", backgroundPosition: "center", position: "relative", overflow: "hidden" }} className="px-6 py-28 text-center">
        <motion.div animate={{ y: [0, -14, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} style={{ position: "absolute", top: "18%", left: "8%", opacity: 0.35 }}>
          <Coffee size={36} color={GOLD} />
        </motion.div>
        <motion.div animate={{ y: [0, 14, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} style={{ position: "absolute", top: "65%", right: "10%", opacity: 0.3 }}>
          <Coffee size={28} color={GOLD} />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} style={{ color: GOLD, fontFamily: "Inter" }} className="text-xs uppercase tracking-[0.25em] mb-3">Welcome to</motion.div>
        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.15 }} style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-5xl mb-4">{CAFE_NAME}</motion.h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.3 }} style={{ fontFamily: "Inter", color: "#e8dfc9" }} className="text-sm max-w-md mx-auto mb-7">{CAFE_TAGLINE}</motion.p>
        <motion.a initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.45 }} whileHover={{ scale: 1.08 }} href="#reservation" style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="inline-block text-sm font-semibold px-6 py-3 rounded-full">
          Reserve a table
        </motion.a>
      </div>

      <motion.div id="about" initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.7 }} className="max-w-5xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-8 items-center">
        <img src="/images/about.jpg" alt={CAFE_NAME} className="rounded-2xl w-full h-72 object-cover" style={{ border: `1px solid ${GOLD}55` }} />
        <div>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-3xl mb-4">Our story</h2>
          <p style={{ fontFamily: "Inter", color: INK }} className="text-base leading-relaxed">{CAFE_ABOUT}</p>
        </div>
      </motion.div>

      <div id="menu" style={{ background: "#EDE3D0" }} className="px-6 py-16">
        <div className="max-w-4xl mx-auto">
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-3xl text-center mb-2">A taste of what's inside</h2>
          <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm text-center mb-8">Scan the QR code on your table to see the full menu and order.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {categories.map((cat) => (
              <motion.div key={cat} whileHover={{ y: -6, boxShadow: "0 12px 24px rgba(0,0,0,0.12)" }} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-5">
                <div style={{ fontFamily: "Fraunces", color: COPPER }} className="text-lg mb-2">{cat}</div>
                {menu.filter((m) => m.category === cat).slice(0, 3).map((item) => (
                  <div key={item.id} style={{ fontFamily: "Inter", color: INK }} className="text-sm py-0.5">{item.name}</div>
                ))}
                <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-2 italic">& more on our full menu</div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

<div id="gallery" className="max-w-5xl mx-auto px-6 py-16">
        <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-3xl text-center mb-8">A look inside</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <img key={n} src={`/images/gallery-${n}.jpg`} alt="" className="rounded-xl w-full h-40 object-cover transition-transform hover:scale-[1.03]" style={{ border: `1px solid ${GOLD}55` }} />
          ))}
        </div>
      </div>

      <div id="reservation" style={{ background: INK }} className="px-6 py-16">
        <div className="max-w-md mx-auto">
          <h2 style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-3xl text-center mb-2">Reserve a table</h2>
          <p style={{ fontFamily: "Inter", color: GOLD }} className="text-sm text-center mb-7">We'll confirm by phone shortly after you submit.</p>

          {submitted ? (
            <div style={{ background: SAGE }} className="rounded-xl p-6 text-center">
              <CheckCircle2 color="#fff" size={28} className="mx-auto mb-2" />
              <p style={{ fontFamily: "Inter", color: "#fff" }} className="text-sm font-semibold">Reservation request sent! We'll be in touch.</p>
            </div>
          ) : (
            <form onSubmit={submitReservation} className="space-y-3">
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name"
                style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="w-full rounded-lg px-3 py-2.5 text-sm" />
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone number" type="tel"
                style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="w-full rounded-lg px-3 py-2.5 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} type="date"
                  style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="w-full rounded-lg px-3 py-2.5 text-sm" />
                <input required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} type="time"
                  style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="w-full rounded-lg px-3 py-2.5 text-sm" />
              </div>
              <input required min={1} value={form.partySize} onChange={(e) => setForm({ ...form, partySize: Number(e.target.value) })} type="number" placeholder="Party size"
                style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="w-full rounded-lg px-3 py-2.5 text-sm" />
              <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Anything we should know? (optional)" rows={2}
                style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="w-full rounded-lg px-3 py-2.5 text-sm resize-none" />
              <button type="submit" disabled={submitting} style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="w-full py-3 rounded-full text-sm font-semibold transition-transform hover:scale-[1.02]">
                {submitting ? "Sending…" : "Request reservation"}
              </button>
            </form>
          )}
        </div>
      </div>

      <div id="contact" style={{ background: "#EDE3D0" }} className="px-6 py-16">
        <div className="max-w-md mx-auto text-center">
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-3xl mb-6">Visit us</h2>
          <div className="flex items-center justify-center gap-2 mb-3">
            <MapPin size={16} color={COPPER} />
            <span style={{ fontFamily: "Inter", color: INK }} className="text-sm">{CAFE_ADDRESS}</span>
          </div>
          <div className="flex items-center justify-center gap-2 mb-3">
            <Clock size={16} color={COPPER} />
            <span style={{ fontFamily: "Inter", color: INK }} className="text-sm">{CAFE_HOURS}</span>
          </div>
          <a href={`tel:${CAFE_PHONE}`} className="flex items-center justify-center gap-2 mb-3">
            <Phone size={16} color={COPPER} />
            <span style={{ fontFamily: "Inter", color: INK }} className="text-sm">{CAFE_PHONE}</span>
          </a>
          <a href={CAFE_INSTAGRAM} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 mt-4 transition-opacity hover:opacity-70">
            <Instagram size={16} color={COPPER} />
            <span style={{ fontFamily: "Inter", color: COPPER }} className="text-sm underline">Follow us</span>
          </a>
        </div>
      </div>

      <div className="px-6 py-8 text-center">
        <p style={{ fontFamily: "Inter", color: FADE }} className="text-xs">Dining in? Scan the QR code on your table to order.</p>
      </div>
    </div>
  );
}

/* ---------------------------------- staff PIN gate ---------------------------------- */

function StaffGate({ onUnlock }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  function submit(e) {
    e.preventDefault();
    let role = null;
    if (pin === OWNER_PIN) role = "owner";
    else if (pin === KITCHEN_PIN) role = "kitchen";
    if (role) {
      localStorage.setItem("staff_role", role);
      onUnlock(role);
    } else {
      setError(true);
    }
  }
  return (
    <div style={{ background: INK, minHeight: "100vh" }} className="flex items-center justify-center px-6">
      <form onSubmit={submit} className="w-full max-w-xs text-center">
        <div style={{ background: COPPER }} className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4">
          <Lock color="#fff" size={22} />
        </div>
        <h1 style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-2xl mb-1">{CAFE_NAME}</h1>
        <p style={{ fontFamily: "Inter", color: GOLD }} className="text-xs mb-5">Staff access — enter PIN</p>
        <input
          type="password" inputMode="numeric" value={pin}
          onChange={(e) => { setPin(e.target.value); setError(false); }}
          style={{ fontFamily: "JetBrains Mono", border: `1px solid ${error ? CLAY : "#4a3a2c"}`, background: "#3a2a1c", color: PAPER }}
          className="w-full text-center text-lg tracking-[0.4em] rounded-lg px-3 py-3 mb-3"
          placeholder="••••" autoFocus
        />
        {error && <p style={{ fontFamily: "Inter", color: "#e07a6e" }} className="text-xs mb-3">Incorrect PIN, try again.</p>}
        <button type="submit" style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="w-full py-3 rounded-full text-sm font-semibold">
          Unlock
        </button>
      </form>
    </div>
  );
}

/* ---------------------------------- top nav ---------------------------------- */

function TopNav({ view, setView, table, setTable, tableCount, onLogout }) {
  const tabs = [
    { id: "customer", label: "Preview menu", icon: Coffee },
    { id: "kitchen", label: "Kitchen display", icon: ChefHat },
    { id: "history", label: "Sales history", icon: HistoryIcon },
    { id: "reservations", label: "Reservations", icon: CalendarCheck },
    { id: "qr", label: "Table QR codes", icon: QrCode },
  ];
  return (
    <div style={{ background: INK }} className="sticky top-0 z-30 px-3 py-2">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-2">
        <span style={{ fontFamily: "Inter", color: GOLD }} className="text-[10px] uppercase tracking-widest mr-1 hidden sm:inline">Owner view</span>
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = view === t.id;
          return (
            <button key={t.id} onClick={() => setView(t.id)}
              style={{ background: active ? COPPER : "transparent", color: active ? "#fff" : PAPER, border: `1px solid ${active ? COPPER : "#4a3a2c"}`, fontFamily: "Inter" }}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full transition-colors">
              <Icon size={13} /> {t.label}
            </button>
          );
        })}
        {view === "customer" && (
          <select value={table} onChange={(e) => setTable(Number(e.target.value))}
            style={{ fontFamily: "JetBrains Mono", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }}
            className="text-xs rounded-full px-3 py-1.5">
            {Array.from({ length: tableCount }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>Table {n}</option>
            ))}
          </select>
        )}
        <button onClick={onLogout} style={{ color: GOLD, fontFamily: "Inter" }} className="ml-auto flex items-center gap-1 text-xs">
          <LogOut size={13} /> Log out
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------- customer view ---------------------------------- */

function CustomerView({ table, menu, orders, now, refresh }) {
  const [step, setStep] = useState("browse");
  const [activeCat, setActiveCat] = useState(menu[0]?.category || "");
  const [cart, setCart] = useState([]);
  const [name, setName] = useState("");
  const [placing, setPlacing] = useState(false);
  const [payMethod, setPayMethod] = useState(null);
  const [confirmedId, setConfirmedId] = useState(null);
  const [showGame, setShowGame] = useState(false);

  useEffect(() => {
    if (menu.length && !activeCat) setActiveCat(menu[0].category);
  }, [menu, activeCat]);

  const categories = [...new Set(menu.map((m) => m.category))];
  const cartQty = (id) => cart.find((c) => c.itemId === id)?.qty || 0;
  const addItem = (id) =>
    setCart((prev) => {
      const ex = prev.find((c) => c.itemId === id);
      if (ex) return prev.map((c) => (c.itemId === id ? { ...c, qty: c.qty + 1 } : c));
      return [...prev, { itemId: id, qty: 1 }];
    });
  const decItem = (id) =>
    setCart((prev) => prev.map((c) => (c.itemId === id ? { ...c, qty: c.qty - 1 } : c)).filter((c) => c.qty > 0));

  const detailed = cart.map((c) => ({ ...menu.find((m) => m.id === c.itemId), qty: c.qty })).filter((c) => c.id);
  const subtotal = detailed.reduce((s, i) => s + i.price * i.qty, 0);
  const totalCount = detailed.reduce((s, i) => s + i.qty, 0);

  async function placeOrder(method) {
    setPlacing(true);
    try {
      const id = await insertOrder({
        table,
        items: detailed.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
        subtotal, paymentMethod: method,
        paymentStatus: "due",
        customerName: name || null,
      });
      await refresh();
      setConfirmedId(id);
      setStep("confirm");
      setCart([]);
      if (method === "upi") {
        const upiLink = `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(CAFE_NAME)}&am=${subtotal}&cu=INR&tn=${encodeURIComponent("Table " + table + " order")}`;
        setTimeout(() => { window.location.href = upiLink; }, 400);
      }
    } catch (e) {
      alert("Couldn't place the order — check your connection and try again.");
      console.error(e);
    } finally {
      setPlacing(false);
    }
  }

  if (step === "confirm" && confirmedId) {
    const live = orders.find((o) => o.id === confirmedId);
    const status = live?.status || "new";
    const steps = ["new", "preparing", "ready", "served"];
    const idx = steps.indexOf(status);
    return (
      <div style={{ background: PAPER, minHeight: "100vh" }} className="px-4 py-8">
        <div className="max-w-md mx-auto text-center">
          <div style={{ background: SAGE }} className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 color="#fff" size={32} />
          </div>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl font-semibold">Order placed</h2>
        <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm mt-1">
            Table {table} · {live?.paymentMethod === "upi" ? "Complete payment in your UPI app" : "Pay with cash at counter"}
          </p>
          {live?.paymentMethod === "upi" && live?.paymentStatus === "due" && (
            <div className="mt-4">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(CAFE_NAME)}&am=${live.subtotal}&cu=INR&tn=${encodeURIComponent("Table " + table + " order")}`)}`}
                alt="Scan to pay via UPI"
                className="mx-auto rounded-lg"
                style={{ border: `1px solid ${GOLD}88` }}
              />
              <p style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-1.5">Or scan this to pay directly</p>
            </div>
          )}
          <div className="mt-6 bg-white rounded-xl p-4 text-left" style={{ border: `1px solid ${GOLD}55` }}>
            <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xs mb-2 tracking-widest">
              #{confirmedId.slice(-5).toUpperCase()}
            </div>
            {live?.items.map((i) => (
              <div key={i.id} style={{ fontFamily: "Inter", color: INK }} className="flex justify-between text-sm py-1">
                <span>{i.qty}× {i.name}</span>
                <span style={{ fontFamily: "JetBrains Mono" }}>{CURRENCY}{i.price * i.qty}</span>
              </div>
            ))}
            <div style={{ borderTop: `1px dashed ${GOLD}88`, fontFamily: "JetBrains Mono", color: INK }} className="flex justify-between text-sm font-semibold pt-2 mt-2">
              <span style={{ fontFamily: "Inter" }}>Total</span>
              <span>{CURRENCY}{live?.subtotal}</span>
            </div>
          </div>
          <div className="mt-6 flex justify-between">
            {steps.map((s, i) => (
              <div key={s} className="flex-1 flex flex-col items-center">
                <div style={{ background: i <= idx ? SAGE : "#e2d8c3", color: i <= idx ? "#fff" : FADE }} className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold">
                  {i < idx ? <Check size={14} /> : i + 1}
                </div>
                <span style={{ fontFamily: "Inter", color: i <= idx ? INK : FADE }} className="text-[10px] mt-1 capitalize">{STATUS_META[s].label}</span>
              </div>
            ))}
          </div>
          <button onClick={() => setShowGame(true)} style={{ background: SAGE, color: "#fff", fontFamily: "Inter" }} className="mt-4 w-full py-3 rounded-full text-sm font-medium">
            🎮 Play while you wait
          </button>
          <button onClick={() => setStep("browse")} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="mt-3 w-full py-3 rounded-full text-sm font-medium">
            Order more from Table {table}
          </button>
        </div>

        {showGame && (
          <div style={{ background: "rgba(42,27,18,0.9)" }} className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="relative">
              <button onClick={() => setShowGame(false)} style={{ background: "#fff", color: INK }} className="absolute -top-3 -right-3 w-8 h-8 rounded-full flex items-center justify-center font-bold z-10 shadow-lg">✕</button>
              <SnakeGame />
            </div>
          </div>
        )}
      </div>
    );
  }

  if (step === "pay") {
    return (
      <div style={{ background: PAPER, minHeight: "100vh" }} className="px-4 py-6">
        <div className="max-w-md mx-auto">
          <button onClick={() => setStep("cart")} style={{ color: INK, fontFamily: "Inter" }} className="flex items-center gap-1 text-sm mb-4">
            <ArrowLeft size={16} /> Back to cart
          </button>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-xl font-semibold mb-4">Choose payment</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (optional)" style={{ fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2.5 text-sm mb-4 bg-white" />
          <button onClick={() => setPayMethod("upi")} style={{ border: `2px solid ${payMethod === "upi" ? COPPER : "#e2d8c3"}`, background: "#fff" }} className="w-full flex items-center gap-3 rounded-xl p-4 mb-3 text-left">
            <Smartphone color={COPPER} size={20} />
            <div>
              <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">Pay via UPI</div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">Opens your UPI app · confirmed by staff</div>
            </div>
          </button>
          <button onClick={() => setPayMethod("cash")} style={{ border: `2px solid ${payMethod === "cash" ? COPPER : "#e2d8c3"}`, background: "#fff" }} className="w-full flex items-center gap-3 rounded-xl p-4 mb-6 text-left">
            <Banknote color={SAGE} size={20} />
            <div>
              <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">Cash at counter</div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">Pay when your order arrives</div>
            </div>
          </button>
          <button disabled={!payMethod || placing} onClick={() => placeOrder(payMethod)} style={{ background: payMethod ? INK : "#c9bfa8", color: PAPER, fontFamily: "Inter" }} className="w-full py-3.5 rounded-full text-sm font-medium flex items-center justify-center gap-2">
            {placing ? (<><Loader2 className="animate-spin" size={16} /> Placing order…</>) : (`Place order · ${CURRENCY}${subtotal}`)}
          </button>
        </div>
      </div>
    );
  }

  if (step === "cart") {
    return (
      <div style={{ background: PAPER, minHeight: "100vh" }} className="px-4 py-6">
        <div className="max-w-md mx-auto">
          <button onClick={() => setStep("browse")} style={{ color: INK, fontFamily: "Inter" }} className="flex items-center gap-1 text-sm mb-4">
            <ArrowLeft size={16} /> Back to menu
          </button>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-xl font-semibold mb-4">Your order · Table {table}</h2>
          {detailed.length === 0 && <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm">Your cart is empty.</p>}
          {detailed.map((item) => (
            <div key={item.id} className="flex items-center justify-between bg-white rounded-xl p-3 mb-2" style={{ border: "1px solid #e2d8c3" }}>
              <div>
                <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-medium">{item.name}</div>
                <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xs">{CURRENCY}{item.price} each</div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => decItem(item.id)} style={{ background: PAPER }} className="w-7 h-7 rounded-full flex items-center justify-center"><Minus size={14} color={INK} /></button>
                <span style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm w-4 text-center">{item.qty}</span>
                <button onClick={() => addItem(item.id)} style={{ background: COPPER }} className="w-7 h-7 rounded-full flex items-center justify-center"><Plus size={14} color="#fff" /></button>
              </div>
            </div>
          ))}
          {detailed.length > 0 && (
            <>
              <div style={{ fontFamily: "JetBrains Mono", color: INK, borderTop: `1px dashed ${GOLD}88` }} className="flex justify-between text-base font-semibold pt-3 mt-3">
                <span style={{ fontFamily: "Inter" }}>Subtotal</span>
                <span>{CURRENCY}{subtotal}</span>
              </div>
              <button onClick={() => setStep("pay")} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="w-full mt-5 py-3.5 rounded-full text-sm font-medium">
                Proceed to payment
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="pb-24">
      <div style={{ background: INK }} className="px-4 pt-6 pb-8 text-center">
        <div style={{ color: GOLD, fontFamily: "Inter" }} className="text-[10px] uppercase tracking-[0.2em] mb-1">Table {table}</div>
        <h1 style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-3xl">{CAFE_NAME}</h1>
        <p style={{ fontFamily: "Inter", color: "#c9bfa8" }} className="text-xs mt-1">Scan · Order · Relax. We'll bring it to your table.</p>
      </div>
      <div className="sticky top-0 z-10 flex gap-2 overflow-x-auto px-4 py-3" style={{ background: PAPER, borderBottom: `1px solid #e2d8c3` }}>
        {categories.map((c) => (
          <button key={c} onClick={() => setActiveCat(c)} style={{ background: activeCat === c ? COPPER : "#fff", color: activeCat === c ? "#fff" : INK, border: `1px solid ${activeCat === c ? COPPER : "#e2d8c3"}`, fontFamily: "Inter" }} className="text-xs font-medium px-4 py-2 rounded-full whitespace-nowrap">
            {c}
          </button>
        ))}
      </div>
      <div className="max-w-md mx-auto px-4 mt-2">
        {menu.filter((m) => m.category === activeCat).map((item) => {
          const qty = cartQty(item.id);
          return (
            <div key={item.id} className="flex items-center justify-between bg-white rounded-xl p-3.5 mb-3" style={{ border: "1px solid #e2d8c3" }}>
              <div className="pr-3">
                <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">{item.name}</div>
                <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-0.5">{item.desc}</div>
                <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-sm mt-1">{CURRENCY}{item.price}</div>
              </div>
              {qty === 0 ? (
                <button onClick={() => addItem(item.id)} style={{ border: `1.5px solid ${COPPER}`, color: COPPER, fontFamily: "Inter" }} className="px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap">Add +</button>
              ) : (
                <div className="flex items-center gap-2.5 shrink-0">
                  <button onClick={() => decItem(item.id)} style={{ background: PAPER }} className="w-7 h-7 rounded-full flex items-center justify-center"><Minus size={14} color={INK} /></button>
                  <span style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm w-4 text-center">{qty}</span>
                  <button onClick={() => addItem(item.id)} style={{ background: COPPER }} className="w-7 h-7 rounded-full flex items-center justify-center"><Plus size={14} color="#fff" /></button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {totalCount > 0 && (
        <button onClick={() => setStep("cart")} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="fixed bottom-4 left-4 right-4 max-w-md mx-auto py-3.5 rounded-full text-sm font-medium flex items-center justify-center gap-2 shadow-lg z-20">
          <ShoppingCart size={16} /> View cart · {totalCount} item{totalCount > 1 ? "s" : ""} · {CURRENCY}{subtotal}
        </button>
      )}
    </div>
  );
}

/* ---------------------------------- kitchen view ---------------------------------- */

function TicketCard({ order, now, onAdvance, onMarkPaid, canManagePayments }) {
  const meta = STATUS_META[order.status];
  const next = { new: "preparing", preparing: "ready", ready: "served" }[order.status];
  const nextLabel = { new: "Start preparing", preparing: "Mark ready", ready: "Mark served" }[order.status];
  return (
    <div style={{ background: "#fff", borderLeft: `5px solid ${meta.color}`, borderTop: "1px dashed #e2d8c3" }} className="rounded-lg p-3.5 mb-3 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-2xl font-bold leading-none">T{order.table}</div>
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[11px] mt-1">#{order.id.slice(-5).toUpperCase()} · {minutesAgo(order.createdAt, now)}</div>
        </div>
        <span style={{ background: `${meta.color}1A`, color: meta.color, fontFamily: "Inter" }} className="text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide">{meta.label}</span>
      </div>
      <div className="mt-2.5">
        {order.items.map((i) => (
          <div key={i.id} style={{ fontFamily: "Inter", color: INK }} className="text-sm flex justify-between py-0.5"><span>{i.qty}× {i.name}</span></div>
        ))}
      </div>
      {order.customerName && <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-1.5">For {order.customerName}</div>}
      <div className="flex items-center justify-between mt-3">
        <span style={{ fontFamily: "Inter", color: order.paymentStatus === "paid" ? SAGE : CLAY }} className="text-[11px] font-semibold">
          {paymentLabel(order)}
        </span>
        {order.paymentStatus === "due" && canManagePayments && (
          <button onClick={() => onMarkPaid(order.id)} style={{ color: SAGE, fontFamily: "Inter" }} className="text-[11px] font-semibold underline">
            Mark {order.paymentMethod === "upi" ? "UPI" : "cash"} received
          </button>
        )}
      </div>
      {next && (
        <button onClick={() => onAdvance(order.id, next)} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="w-full mt-3 py-2 rounded-full text-xs font-semibold">{nextLabel}</button>
      )}
    </div>
  );
}

function KitchenView({ orders, now, refresh, canManagePayments }) {
  async function advance(id, status) {
    await updateOrderRow(id, { status });
    refresh();
  }
  async function markPaid(id) {
    await updateOrderRow(id, { paymentStatus: "paid" });
    refresh();
  }
  const cols = ["new", "preparing", "ready"];
  const active = orders.filter((o) => o.status !== "served").sort((a, b) => a.createdAt - b.createdAt);
  const servedToday = orders.filter((o) => o.status === "served").length;

  return (
    <div style={{ background: "#EDE3D0", minHeight: "100vh" }} className="p-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl">Kitchen display</h1>
            <p style={{ fontFamily: "Inter", color: FADE }} className="text-xs">{active.length} active · {servedToday} served · updates live</p>
          </div>
          <button onClick={refresh} style={{ border: `1px solid ${GOLD}`, color: INK, fontFamily: "Inter" }} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full">
            <RefreshCcw size={13} /> Refresh
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {cols.map((c) => {
            const list = active.filter((o) => o.status === c);
            return (
              <div key={c}>
                <div style={{ fontFamily: "Inter", color: STATUS_META[c].color }} className="text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-1.5">
                  <span style={{ background: STATUS_META[c].color }} className="w-2 h-2 rounded-full inline-block" /> {STATUS_META[c].label} ({list.length})
                </div>
                {list.length === 0 && <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs italic p-3">No orders here.</div>}
                {list.map((o) => (<TicketCard key={o.id} order={o} now={now} onAdvance={advance} onMarkPaid={markPaid} canManagePayments={canManagePayments} />))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- sales history view ---------------------------------- */

function HistoryView({ orders, onMarkPaid }) {
  const [filter, setFilter] = useState("today");
  const todayStr = new Date().toDateString();
  const filtered = filter === "today" ? orders.filter((o) => new Date(o.createdAt).toDateString() === todayStr) : orders;
  const sorted = [...filtered].sort((a, b) => {
    if (a.paymentStatus !== b.paymentStatus) return a.paymentStatus === "due" ? -1 : 1;
    return b.createdAt - a.createdAt;
  });
  const totalRevenue = filtered.reduce((s, o) => s + o.subtotal, 0);
  const paidRevenue = filtered.filter((o) => o.paymentStatus === "paid").reduce((s, o) => s + o.subtotal, 0);
  const dueRevenue = totalRevenue - paidRevenue;

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl">Sales history</h1>
          <div className="flex gap-2">
            <button onClick={() => setFilter("today")} style={{ background: filter === "today" ? COPPER : "#fff", color: filter === "today" ? "#fff" : INK, border: `1px solid ${GOLD}88`, fontFamily: "Inter" }} className="text-xs px-3 py-1.5 rounded-full">Today</button>
            <button onClick={() => setFilter("all")} style={{ background: filter === "all" ? COPPER : "#fff", color: filter === "all" ? "#fff" : INK, border: `1px solid ${GOLD}88`, fontFamily: "Inter" }} className="text-xs px-3 py-1.5 rounded-full">All time</button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-5">
          <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-3 text-center">
            <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xl font-bold">{filtered.length}</div>
            <div style={{ fontFamily: "Inter", color: FADE }} className="text-[11px]">Orders</div>
          </div>
          <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-3 text-center">
            <div style={{ fontFamily: "JetBrains Mono", color: SAGE }} className="text-xl font-bold">{CURRENCY}{paidRevenue}</div>
            <div style={{ fontFamily: "Inter", color: FADE }} className="text-[11px]">Collected</div>
          </div>
          <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-3 text-center">
            <div style={{ fontFamily: "JetBrains Mono", color: CLAY }} className="text-xl font-bold">{CURRENCY}{dueRevenue}</div>
            <div style={{ fontFamily: "Inter", color: FADE }} className="text-[11px]">Pending</div>
          </div>
        </div>

        {sorted.length === 0 && <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm">No orders in this range.</p>}
        {sorted.map((o) => (
          <div key={o.id} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-3.5 mb-2 flex items-center justify-between">
            <div>
              <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">
                Table {o.table} · <span style={{ fontFamily: "JetBrains Mono", color: COPPER }}>#{o.id.slice(-5).toUpperCase()}</span>
              </div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-0.5">
                {new Date(o.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · {o.items.reduce((s, i) => s + i.qty, 0)} items · {STATUS_META[o.status].label}
              </div>
            </div>
            <div className="text-right">
              <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm font-bold">{CURRENCY}{o.subtotal}</div>
              <div style={{ fontFamily: "Inter", color: o.paymentStatus === "paid" ? SAGE : CLAY }} className="text-[10px] font-semibold">{paymentLabel(o)}</div>
              {o.paymentStatus === "due" && (
                <button onClick={() => onMarkPaid(o.id)} style={{ color: SAGE, fontFamily: "Inter" }} className="text-[10px] font-semibold underline mt-1">
                  Mark received
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- reservations view (owner only) ---------------------------------- */

function ReservationsView() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setReservations(await fetchReservations());
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function setStatus(id, status) {
    await updateReservationStatus(id, status);
    load();
  }

  const statusColor = { pending: CLAY, confirmed: SAGE, cancelled: FADE };

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4">
      <div className="max-w-3xl mx-auto">
        <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-4">Reservations</h1>
        {loading && <Loader2 className="animate-spin" color={COPPER} size={24} />}
        {!loading && reservations.length === 0 && <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm">No reservation requests yet.</p>}
        {reservations.map((r) => (
          <div key={r.id} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4 mb-3">
            <div className="flex items-center justify-between mb-2">
              <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">{r.name}</div>
              <span style={{ background: `${statusColor[r.status]}1A`, color: statusColor[r.status], fontFamily: "Inter" }} className="text-[10px] font-semibold px-2 py-1 rounded-full uppercase">{r.status}</span>
            </div>
            <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs space-y-1">
              <div className="flex items-center gap-1.5"><Phone size={12} /> {r.phone}</div>
              <div className="flex items-center gap-1.5"><Users size={12} /> {r.party_size} people</div>
              <div className="flex items-center gap-1.5"><CalendarCheck size={12} /> {r.reservation_date} at {r.reservation_time}</div>
              {r.message && <div className="italic mt-1">"{r.message}"</div>}
            </div>
            {r.status === "pending" && (
              <div className="flex gap-2 mt-3">
                <button onClick={() => setStatus(r.id, "confirmed")} style={{ background: SAGE, color: "#fff", fontFamily: "Inter" }} className="flex-1 py-2 rounded-full text-xs font-semibold">Confirm</button>
                <button onClick={() => setStatus(r.id, "cancelled")} style={{ border: `1px solid ${CLAY}`, color: CLAY, fontFamily: "Inter" }} className="flex-1 py-2 rounded-full text-xs font-semibold">Decline</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------- QR admin view ---------------------------------- */

function QRAdminView({ tableCount, setTableCount, onPreview }) {
  const [draft, setDraft] = useState(tableCount);
  const origin = window.location.origin;
  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4">
      <div className="max-w-5xl mx-auto">
        <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-1">Table QR codes</h1>
        <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm mb-4 max-w-2xl">
          Print one card per table. Each code links straight to <code style={{ fontFamily: "JetBrains Mono" }}>{origin}/order?table=N</code>, so scanning it opens the menu with that table pre-selected.
        </p>
        <div style={{ background: "#fff", border: `1px solid ${GOLD}55` }} className="rounded-xl p-4 mb-5 max-w-sm">
          <label style={{ fontFamily: "Inter", color: INK }} className="text-xs font-semibold block mb-2">Number of tables</label>
          <div className="flex gap-2">
            <input type="number" min={1} max={60} value={draft} onChange={(e) => setDraft(Number(e.target.value))} style={{ fontFamily: "JetBrains Mono", border: `1px solid ${GOLD}88` }} className="w-24 rounded-lg px-3 py-2 text-sm" />
            <button onClick={() => setTableCount(draft)} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="px-4 py-2 rounded-lg text-xs font-semibold">Save</button>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: tableCount }, (_, i) => i + 1).map((n) => {
            const url = `${origin}/order?table=${n}`;
            const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(url)}`;
            return (
              <div key={n} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-3 text-center">
                <div style={{ fontFamily: "Fraunces", color: INK }} className="text-sm mb-1.5">{CAFE_NAME}</div>
                <img src={qrSrc} alt={`QR for table ${n}`} className="w-full rounded-lg mb-2" />
                <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-lg font-bold mb-2">TABLE {n}</div>
                <div className="flex gap-1.5">
                  <a href={qrSrc} download={`table-${n}-qr.png`} style={{ color: INK, fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="flex-1 flex items-center justify-center gap-1 text-[11px] py-1.5 rounded-full">
                    <Download size={12} /> Download
                  </a>
                  <button onClick={() => onPreview(n)} style={{ color: INK, fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="flex-1 flex items-center justify-center gap-1 text-[11px] py-1.5 rounded-full">
                    <Eye size={12} /> Preview
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- app ---------------------------------- */

export default function App() {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const tableParam = params.get("table");
  const isOrderPath = path === "/order";
  const isStaffPath = path === STAFF_PATH;

  const [view, setView] = useState("customer");
  const [table, setTable] = useState(Number(tableParam) || 1);
  const [menu, setMenu] = useState([]);
  const [tableCount, setTableCountState] = useState(12);
  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [loaded, setLoaded] = useState(false);
  const [staffRole, setStaffRole] = useState(null);

  useEffect(() => {
    const r = localStorage.getItem("staff_role");
    if (r) setStaffRole(r);
  }, []);

  function logout() {
    localStorage.removeItem("staff_role");
    setStaffRole(null);
  }

  const refresh = useCallback(async () => {
    setOrders(await fetchOrders());
  }, []);

  useEffect(() => {
    (async () => {
      setMenu(await fetchMenu());
      setTableCountState(await fetchTableCount());
      await refresh();
      setLoaded(true);
    })();
  }, [refresh]);

  useEffect(() => {
    const channel = supabase
      .channel("orders-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => refresh())
      .subscribe();
    const iv = setInterval(() => {
      setNow(Date.now());
      refresh();
    }, 10000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(iv);
    };
  }, [refresh]);

  async function setTableCount(n) {
    setTableCountState(n);
    await saveTableCount(n);
  }
  function previewTable(n) {
    setTable(n);
    setView("customer");
  }

  if (!loaded) {
    return (
      <div style={{ background: PAPER }} className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" color={COPPER} size={28} />
      </div>
    );
  }

  if (!isOrderPath && !isStaffPath) {
    return <LandingPage menu={menu} />;
  }

  if (isOrderPath) {
    return <CustomerView table={table} menu={menu} orders={orders} now={now} refresh={refresh} />;
  }

  if (!staffRole) {
    return <StaffGate onUnlock={(role) => setStaffRole(role)} />;
  }

  if (staffRole === "kitchen") {
    return (
      <div style={{ fontFamily: "Inter" }} className="min-h-screen">
        <div style={{ background: INK }} className="sticky top-0 z-30 px-4 py-3 flex items-center justify-between">
          <span style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-lg">{CAFE_NAME} · Kitchen</span>
          <button onClick={logout} style={{ color: GOLD, fontFamily: "Inter" }} className="flex items-center gap-1 text-xs">
            <LogOut size={13} /> Log out
          </button>
        </div>
        <KitchenView orders={orders} now={now} refresh={refresh} canManagePayments={false} />
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "Inter" }} className="min-h-screen">
      <TopNav view={view} setView={setView} table={table} setTable={setTable} tableCount={tableCount} onLogout={logout} />
      {view === "customer" && <CustomerView table={table} menu={menu} orders={orders} now={now} refresh={refresh} />}
      {view === "kitchen" && <KitchenView orders={orders} now={now} refresh={refresh} canManagePayments={true} />}
      {view === "history" && <HistoryView orders={orders} onMarkPaid={async (id) => { await markOrderPaid(id); refresh(); }} />}
      {view === "reservations" && <ReservationsView />}
      {view === "qr" && <QRAdminView tableCount={tableCount} setTableCount={setTableCount} onPreview={previewTable} />}
    </div>
  );
    }
