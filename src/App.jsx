import { useState, useEffect, useCallback, useRef } from "react";
import {
  Coffee, ShoppingCart, Plus, Minus, Check, ChefHat, QrCode,
  ArrowLeft, Smartphone, Banknote, Loader2, CheckCircle2, Eye, RefreshCcw,
  Lock, LogOut, Download, MapPin, Clock, Instagram, CalendarCheck, Phone,
  Users, LayoutGrid, CreditCard, Utensils, Menu as MenuIcon, X, Pencil, Trash2, Table2, Upload,
} from "lucide-react";
import { motion } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from "recharts";
import { jsPDF } from "jspdf";
import SnakeGame from "./SnakeGame";
import { supabase } from "./supabaseClient";

const CAFE_NAME = "Lentini Social 50";
const LEGAL_BUSINESS_NAME = "Lentini Social 40"; // Exactly as written on your FSSAI certificate

const CURRENCY = "₹";
const CASHFREE_MODE = "production"; // Changed from "sandbox"
const OWNER_PIN = "198145";
const KITCHEN_PIN = "198739";
const STAFF_PATH = "/staff-k7m2qz";

const CAFE_TAGLINE = "Coffee · Food · Conversations";
const CAFE_ABOUT = "We're a neighborhood cafe serving fresh coffee, all-day breakfast, and honest food in a space made for lingering. Every cup is made to order, every dish made with care. Come sit a while.";
const CAFE_ADDRESS = "1D-72, NEAR COFFEIO, JAI NARAYAN VYAS COLONY, BIKANER [RAJ]-334001";
const CAFE_HOURS = "Mon–Sun · 8:00 AM – 10:00 PM";
const CAFE_PHONE = "+91 97003-00837, +91 77928-18901";
const CAFE_INSTAGRAM = "https://www.instagram.com/lentinisocial50?igsh=N2ZkczI3c2NqOThr";
const CAFE_GSTIN = "08AXIPS9659Q2Z1";

const INK = "#2A1B12";
const PAPER = "#F1E8D6";
const SIDEBAR_BG = "#F7F1E4";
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
  return data.map((d) => ({ id: d.id, category: d.category, name: d.name, price: d.price, desc: d.description, imageUrl: d.image_url }));
}

async function insertMenuItem(item) {
  const id = item.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) + Date.now().toString(36).slice(-4);
  const { error } = await supabase.from("menu_items").insert([{
    id, category: item.category, name: item.name, price: item.price, description: item.desc, image_url: item.imageUrl || null,
  }]);
  if (error) throw error;
}

async function updateMenuItem(id, patch) {
  await supabase.from("menu_items").update({
    category: patch.category, name: patch.name, price: patch.price, description: patch.desc, image_url: patch.imageUrl || null,
  }).eq("id", id);
}

async function deleteMenuItem(id) {
  await supabase.from("menu_items").delete().eq("id", id);
}

async function fetchOrders() {
  const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: true });
  if (error) { console.error(error); return []; }
  return data.map((d) => ({
    id: d.id, table: d.table_number, items: d.items, subtotal: d.subtotal,
    paymentMethod: d.payment_method, paymentStatus: d.payment_status, status: d.status,
    customerName: d.customer_name, customerPhone: d.customer_phone, createdAt: new Date(d.created_at).getTime(),
  }));
}

async function insertOrder(order) {
  const { data, error } = await supabase.from("orders").insert([{
    table_number: order.table, items: order.items, subtotal: order.subtotal,
    payment_method: order.paymentMethod, payment_status: order.paymentStatus,
    status: "new", customer_name: order.customerName, customer_phone: order.customerPhone,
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

async function markOrderPaid(id) {
  await updateOrderRow(id, { paymentStatus: "paid" });
}

async function fetchTableCount() {
  const { data, error } = await supabase.from("settings").select("value").eq("key", "table_count").single();
  if (error || !data) return 12;
  return Number(data.value);
}

async function saveTableCount(n) {
  await supabase.from("settings").update({ value: n }).eq("key", "table_count");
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
  await supabase.from("reservations").update({ status }).eq("id", id);
}

function minutesAgo(ts, now) {
  const m = Math.floor((now - ts) / 60000);
  if (m <= 0) return "just now";
  if (m === 1) return "1 min ago";
  return `${m} min ago`;
}

function paymentLabel(order) {
  if (order.paymentStatus === "paid") {
    if (order.paymentMethod === "online") return "Paid online";
    if (order.paymentMethod === "upi") return "Paid via UPI";
    if (order.paymentMethod === "card") return "Paid by card";
    return "Cash received";
  }
  if (order.paymentMethod === "online") return "Online — processing";
  if (order.paymentMethod === "upi") return "UPI — unconfirmed";
  if (order.paymentMethod === "card") return "Card — unconfirmed";
  return "Cash due";
}

function generateBillPDF(order, cafeName) {
  const doc = new jsPDF();
  let y = 30;
  doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text(cafeName, 40, y); y += 18;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(`GSTIN/HST: ${CAFE_GSTIN}`, 40, y); y += 14;
  doc.text(`Address: ${CAFE_ADDRESS}`, 40, y); y += 20;
  doc.line(40, y, 555, y); y += 18;

  doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text(`Order #${order.id.slice(-5).toUpperCase()}`, 40, y); y += 14;
  doc.setFont("helvetica", "normal");
  doc.text(`Date: ${new Date(order.createdAt).toLocaleString()}`, 40, y); y += 14;
  doc.text(`Table: ${order.table}`, 40, y); y += 14;
  doc.text(`Customer: ${order.customerName || "-"} (${order.customerPhone || "-"})`, 40, y); y += 20;
  
  doc.line(40, y, 555, y); y += 18;
  doc.setFont("helvetica", "bold");
  doc.text("Item", 40, y); doc.text("Qty", 320, y); doc.text("Price", 400, y); doc.text("Total", 480, y);
  y += 15; doc.setFont("helvetica", "normal");

  order.items.forEach((i) => {
    doc.text(i.name, 40, y);
    doc.text(String(i.qty), 320, y);
    doc.text(`Rs.${i.price}`, 400, y);
    doc.text(`Rs.${i.price * i.qty}`, 480, y);
    y += 16;
  });

  y += 8; doc.line(40, y, 555, y); y += 20;
  doc.setFont("helvetica", "bold"); doc.setFontSize(12);
  doc.text(`Grand Total: Rs.${order.subtotal}`, 380, y); y += 22;

  doc.setFontSize(10); doc.setFont("helvetica", "normal");
  doc.text(`Payment Method: ${order.paymentMethod.toUpperCase()}`, 40, y); y += 14;
  doc.text(`Payment Status: ${order.paymentStatus === "paid" ? "PAID / CONFIRMED" : "PENDING"}`, 40, y); y += 25;

  doc.setFontSize(9); doc.text("Thank you for dining with us at Lentini Social 50!", 40, y);
  doc.save(`Invoice-${order.id.slice(-5).toUpperCase()}.pdf`);
}


function imgSrc(url) {
  if (!url) return null;
  return url.startsWith("/") || url.startsWith("http") ? url : `/images/${url}`;
}

function downloadCSV(rows, filename) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function playNotificationSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const playTone = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = freq;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.3, ctx.currentTime + start);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + duration);
    };
    playTone(880, 0, 0.15);
    playTone(660, 0.18, 0.25);
  } catch (e) { console.error(e); }
}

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
    { id: "home", label: "Home" }, { id: "about", label: "About" }, { id: "menu", label: "Menu" },
    { id: "gallery", label: "Gallery" }, { id: "reservation", label: "Reservation" }, { id: "contact", label: "Contact" },
  ];

  return (
    <div style={{ background: PAPER }} className="min-h-screen">
      <div style={{ background: INK }} className="sticky top-0 z-30 px-3 py-2.5">
        <div className="max-w-5xl mx-auto flex items-center gap-1 overflow-x-auto">
          <div className="flex items-center gap-2 mr-3">
            <img src="/images/logo.png" alt={CAFE_NAME} className="h-8 w-8 rounded-full" style={{ border: `1px solid ${GOLD}` }} />
            <span style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-sm whitespace-nowrap">{CAFE_NAME}</span>
          </div>
          {navLinks.map((l) => (
            <a key={l.id} href={`#${l.id}`} style={{ fontFamily: "Inter", color: PAPER }} className="text-xs font-medium px-3 py-1.5 rounded-full whitespace-nowrap transition-colors hover:bg-[#3a2a1c]">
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
        <motion.img initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }} src="/images/logo.png" alt={CAFE_NAME} className="w-24 h-24 rounded-full mx-auto mb-4" style={{ border: `2px solid ${GOLD}` }} />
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
                <div>
                  <label style={{ fontFamily: "Inter", color: GOLD }} className="text-[11px] block mb-1 font-medium">Select Date</label>
                  <input 
                    required 
                    value={form.date} 
                    onChange={(e) => setForm({ ...form, date: e.target.value })} 
                    type="date"
                    style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} 
                    className="w-full rounded-lg px-3 py-2 text-sm" 
                  />
                </div>
                <div>
                  <label style={{ fontFamily: "Inter", color: GOLD }} className="text-[11px] block mb-1 font-medium">Select Time</label>
                  <input 
                    required 
                    value={form.time} 
                    onChange={(e) => setForm({ ...form, time: e.target.value })} 
                    type="time"
                    style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} 
                    className="w-full rounded-lg px-3 py-2 text-sm" 
                  />
                </div>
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
          <div className="flex items-center justify-center gap-2 mb-3"><MapPin size={16} color={COPPER} /><span style={{ fontFamily: "Inter", color: INK }} className="text-sm">{CAFE_ADDRESS}</span></div>
          <div className="flex items-center justify-center gap-2 mb-3"><Clock size={16} color={COPPER} /><span style={{ fontFamily: "Inter", color: INK }} className="text-sm">{CAFE_HOURS}</span></div>
          <a href={`tel:${CAFE_PHONE}`} className="flex items-center justify-center gap-2 mb-3"><Phone size={16} color={COPPER} /><span style={{ fontFamily: "Inter", color: INK }} className="text-sm">{CAFE_PHONE}</span></a>
          <a href={CAFE_INSTAGRAM} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 mt-4 transition-opacity hover:opacity-70"><Instagram size={16} color={COPPER} /><span style={{ fontFamily: "Inter", color: COPPER }} className="text-sm underline">Follow us</span></a>
        </div>
      </div>
            <div className="px-6 py-8 text-center border-t border-[#e2d8c3]">
        <p style={{ fontFamily: "Inter", color: INK }} className="text-xs font-semibold mb-1">
          {CAFE_NAME} is operated by <span className="underline">{LEGAL_BUSINESS_NAME}</span>
        </p>
        <p style={{ fontFamily: "Inter", color: FADE }} className="text-[11px] mb-2">
          FSSAI License No: {CAFE_GSTIN ? "Registered" : "Available on request"} | Legal Entity: {LEGAL_BUSINESS_NAME}
        </p>
        <p style={{ fontFamily: "Inter", color: FADE }} className="text-xs">
          Dining in? Scan the QR code on your table to order.
        </p>
      </div>

    </div>
  );
}

function StaffGate({ onUnlock }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  function submit(e) {
    e.preventDefault();
    let role = null;
    if (pin === OWNER_PIN) role = "owner";
    else if (pin === KITCHEN_PIN) role = "kitchen";
    if (role) { localStorage.setItem("staff_role", role); onUnlock(role); } else { setError(true); }
  }
  return (
    <div style={{ background: INK, minHeight: "100vh" }} className="flex items-center justify-center px-6">
      <form onSubmit={submit} className="w-full max-w-xs text-center">
        <img src="/images/logo.png" alt={CAFE_NAME} className="w-16 h-16 rounded-full mx-auto mb-3" style={{ border: `2px solid ${GOLD}` }} />
        <div style={{ background: COPPER }} className="w-9 h-9 rounded-full flex items-center justify-center mx-auto mb-4"><Lock color="#fff" size={16} /></div>
        <h1 style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-2xl mb-1">{CAFE_NAME}</h1>
        <p style={{ fontFamily: "Inter", color: GOLD }} className="text-xs mb-5">Staff access — enter PIN</p>
        <input type="password" inputMode="numeric" value={pin} onChange={(e) => { setPin(e.target.value); setError(false); }}
          style={{ fontFamily: "JetBrains Mono", border: `1px solid ${error ? CLAY : "#4a3a2c"}`, background: "#3a2a1c", color: PAPER }}
          className="w-full text-center text-lg tracking-[0.4em] rounded-lg px-3 py-3 mb-3" placeholder="••••" autoFocus />
        {error && <p style={{ fontFamily: "Inter", color: "#e07a6e" }} className="text-xs mb-3">Incorrect PIN, try again.</p>}
        <button type="submit" style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="w-full py-3 rounded-full text-sm font-semibold">Unlock</button>
      </form>
    </div>
  );
}

function Sidebar({ view, setView, onLogout, mobileOpen, setMobileOpen }) {
  const items = [
    { id: "overview", label: "Dashboard", icon: LayoutGrid },
    { id: "kitchen", label: "Kitchen", icon: ChefHat },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "customers", label: "Customers", icon: Users },
    { id: "tables", label: "Tables", icon: Table2 },
    { id: "menu", label: "Menu", icon: Utensils },
    { id: "reservations", label: "Reservations", icon: CalendarCheck },
    { id: "qr", label: "QR Codes", icon: QrCode },
    { id: "preview", label: "Preview Menu", icon: Coffee },
  ];
  return (
    <>
      {mobileOpen && <div onClick={() => setMobileOpen(false)} className="fixed inset-0 bg-black/50 z-40 md:hidden" />}
      <div style={{ background: SIDEBAR_BG, borderRight: "1px solid #e2d8c3" }}
        className={`fixed md:static top-0 left-0 h-full w-64 z-50 transform transition-transform ${mobileOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 flex flex-col`}>
        <div className="p-5 flex items-center justify-between" style={{ borderBottom: "1px solid #e2d8c3" }}>
          <div className="flex items-center gap-2">
            <img src="/images/logo.png" alt={CAFE_NAME} className="w-9 h-9 rounded-full" style={{ border: `1px solid ${GOLD}` }} />
            <div>
              <div style={{ fontFamily: "Fraunces", color: INK }} className="text-sm font-semibold leading-tight">{CAFE_NAME}</div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px]">Owner dashboard</div>
            </div>
          </div>
          <button onClick={() => setMobileOpen(false)} className="md:hidden"><X size={18} color={INK} /></button>
        </div>
        <div className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
          {items.map((it) => {
            const Icon = it.icon; const active = view === it.id;
            return (
              <button key={it.id} onClick={() => { setView(it.id); setMobileOpen(false); }}
                style={{ background: active ? INK : "transparent", color: active ? PAPER : INK, fontFamily: "Inter" }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors">
                <Icon size={16} /> {it.label}
              </button>
            );
          })}
        </div>
        <div className="p-3" style={{ borderTop: "1px solid #e2d8c3" }}>
          <button onClick={onLogout} style={{ color: CLAY, fontFamily: "Inter" }} className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium">
            <LogOut size={15} /> Log out
          </button>
        </div>
      </div>
    </>
  );
}

function MobileTopBar({ title, onMenuTap }) {
  return (
    <div style={{ background: INK }} className="md:hidden sticky top-0 z-30 px-4 py-3 flex items-center gap-3">
      <button onClick={onMenuTap}><MenuIcon size={20} color={PAPER} /></button>
      <span style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-lg">{title}</span>
    </div>
  );
}

function OverviewPage({ orders }) {
  const todayStr = new Date().toDateString();
  const todayOrders = orders.filter((o) => new Date(o.createdAt).toDateString() === todayStr);
  const todayRevenue = todayOrders.reduce((s, o) => s + o.subtotal, 0);
  const activeTables = new Set(orders.filter((o) => o.status !== "served").map((o) => o.table)).size;
  const avgOrder = todayOrders.length ? Math.round(todayRevenue / todayOrders.length) : 0;

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const label = d.toLocaleDateString([], { weekday: "short" });
    const dayStr = d.toDateString();
    const count = orders.filter((o) => new Date(o.createdAt).toDateString() === dayStr).length;
    days.push({ day: label, orders: count });
  }

  const cashTotal = orders.filter((o) => o.paymentMethod === "cash").reduce((s, o) => s + o.subtotal, 0);
  const upiTotal = orders.filter((o) => o.paymentMethod === "upi").reduce((s, o) => s + o.subtotal, 0);
  const cardTotal = orders.filter((o) => o.paymentMethod === "card").reduce((s, o) => s + o.subtotal, 0);
  const onlineTotal = orders.filter((o) => o.paymentMethod === "online").reduce((s, o) => s + o.subtotal, 0);
  const pieData = [{ name: "Cash", value: cashTotal || 0.0001 }, { name: "Online", value: onlineTotal || 0.0001 }, { name: "UPI", value: upiTotal || 0.0001 }, { name: "Card", value: cardTotal || 0.0001 }];
  const pieColors = [SAGE, "#7a8fb5", COPPER, GOLD];

  const recent = [...orders].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);

  const cards = [
    { label: "Today's Orders", value: todayOrders.length },
    { label: "Today's Revenue", value: `${CURRENCY}${todayRevenue}` },
    { label: "Active Tables", value: activeTables },
    { label: "Avg. Order Value", value: `${CURRENCY}${avgOrder}` },
  ];

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-1">Daily Overview</h1>
      <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm mb-5">Here's what's happening today.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {cards.map((c) => (
          <div key={c.label} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
            <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase tracking-wide mb-1">{c.label}</div>
            <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4 md:col-span-2">
          <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold mb-3">Order volume — last 7 days</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={days}>
              <XAxis dataKey="day" tick={{ fontSize: 11, fontFamily: "Inter" }} stroke={FADE} />
              <YAxis tick={{ fontSize: 11, fontFamily: "Inter" }} stroke={FADE} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="orders" stroke={COPPER} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold mb-3">Payment methods</div>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie data={pieData} dataKey="value" innerRadius={45} outerRadius={70} paddingAngle={3}>
                {pieData.map((entry, i) => (<Cell key={i} fill={pieColors[i]} />))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-3 mt-1 flex-wrap">
            <div style={{ fontFamily: "Inter", color: SAGE }} className="text-xs">● Cash {CURRENCY}{cashTotal}</div>
            <div style={{ fontFamily: "Inter", color: "#7a8fb5" }} className="text-xs">● Online {CURRENCY}{onlineTotal}</div>
            <div style={{ fontFamily: "Inter", color: COPPER }} className="text-xs">● UPI {CURRENCY}{upiTotal}</div>
            <div style={{ fontFamily: "Inter", color: GOLD }} className="text-xs">● Card {CURRENCY}{cardTotal}</div>
          </div>
        </div>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
        <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold mb-3">Recent orders</div>
        {recent.map((o) => (
          <div key={o.id} className="flex items-center justify-between py-2" style={{ borderBottom: "1px solid #f0e9d8" }}>
            <div>
              <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-medium">Table {o.table} · {o.items.map((i) => i.name).join(", ")}</div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">{new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</div>
            </div>
            <div className="text-right">
              <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm font-bold">{CURRENCY}{o.subtotal}</div>
              <div style={{ fontFamily: "Inter", color: o.paymentStatus === "paid" ? SAGE : CLAY }} className="text-[10px]">{o.paymentStatus === "paid" ? "PAID" : "DUE"}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TicketCard({ order, now, onAdvance, onMarkPaid, canManagePayments }) {
  const meta = STATUS_META[order.status];
  const next = { new: "preparing", preparing: "ready", ready: "served" }[order.status];
  const nextLabel = { new: "Prepare", preparing: "Mark Ready", ready: "Deliver" }[order.status];
  return (
    <div style={{ background: "#fff", borderLeft: `5px solid ${meta.color}`, borderTop: "1px dashed #e2d8c3" }} className="rounded-lg p-3.5 mb-3 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-2xl font-bold leading-none">T{order.table}</div>
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[11px] mt-1">#{order.id.slice(-5).toUpperCase()} · {minutesAgo(order.createdAt, now)}</div>
        </div>
        <span style={{ background: `${meta.color}1A`, color: meta.color, fontFamily: "Inter" }} className="text-[10px] font-semibold px-2 py-1 rounded-full uppercase tracking-wide">{meta.label}</span>
      </div>
      <div className="mt-2.5">{order.items.map((i) => (<div key={i.id} style={{ fontFamily: "Inter", color: INK }} className="text-sm flex justify-between py-0.5"><span>{i.qty}× {i.name}</span></div>))}</div>
      {order.customerName && <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-1.5">For {order.customerName}</div>}
      {canManagePayments && (
        <div className="flex items-center justify-between mt-3">
          <span style={{ fontFamily: "Inter", color: order.paymentStatus === "paid" ? SAGE : CLAY }} className="text-[11px] font-semibold">{paymentLabel(order)}</span>
          {order.paymentStatus === "due" && (
            <button onClick={() => onMarkPaid(order.id)} style={{ color: SAGE, fontFamily: "Inter" }} className="text-[11px] font-semibold underline">Mark {order.paymentMethod === "online" ? "online" : order.paymentMethod === "upi" ? "UPI" : order.paymentMethod === "card" ? "card" : "cash"} received</button>
          )}
        </div>
      )}
      {next && (<button onClick={() => onAdvance(order.id, next)} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="w-full mt-3 py-2 rounded-full text-xs font-semibold">{nextLabel}</button>)}
    </div>
  );
}

function KitchenView({ orders, now, refresh, canManagePayments }) {
  async function advance(id, status) { await updateOrderRow(id, { status }); refresh(); }
  async function markPaid(id) { await updateOrderRow(id, { paymentStatus: "paid" }); refresh(); }
  const cols = ["new", "preparing", "ready"];
  const active = orders.filter((o) => o.status !== "served").sort((a, b) => a.createdAt - b.createdAt);
  const servedToday = orders.filter((o) => o.status === "served").length;

  return (
    <div style={{ background: "#EDE3D0", minHeight: "100vh" }} className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl">Live Orders</h1>
          <p style={{ fontFamily: "Inter", color: FADE }} className="text-xs">{active.length} active · {servedToday} served</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5" style={{ fontFamily: "Inter", color: SAGE }}>
            <span style={{ background: SAGE }} className="w-2 h-2 rounded-full inline-block animate-pulse" /> System live
          </span>
          <button onClick={refresh} style={{ border: `1px solid ${GOLD}`, color: INK, fontFamily: "Inter" }} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full">
            <RefreshCcw size={13} /> Refresh
          </button>
        </div>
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
  );
}

function PaymentsView({ orders, onMarkPaid }) {
  const [search, setSearch] = useState("");
  const cashTotal = orders.filter((o) => o.paymentMethod === "cash").reduce((s, o) => s + o.subtotal, 0);
  const upiTotal = orders.filter((o) => o.paymentMethod === "upi").reduce((s, o) => s + o.subtotal, 0);
  const cardTotal = orders.filter((o) => o.paymentMethod === "card").reduce((s, o) => s + o.subtotal, 0);
  const onlineTotal = orders.filter((o) => o.paymentMethod === "online").reduce((s, o) => s + o.subtotal, 0);
  const total = cashTotal + upiTotal + cardTotal + onlineTotal;

  const filtered = orders.filter((o) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return String(o.table).includes(q) || o.id.toLowerCase().includes(q) || (o.customerName || "").toLowerCase().includes(q);
  }).sort((a, b) => {
    if (a.paymentStatus !== b.paymentStatus) return a.paymentStatus === "due" ? -1 : 1;
    return b.createdAt - a.createdAt;
  });

  function exportCSV() {
    const rows = [["Date", "Table", "Order ID", "Amount", "Method", "Status"]];
    filtered.forEach((o) => rows.push([new Date(o.createdAt).toLocaleString(), o.table, o.id.slice(-5).toUpperCase(), o.subtotal, o.paymentMethod, o.paymentStatus]));
    downloadCSV(rows, `transactions-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
        <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl">Payments & Transactions</h1>
        <button onClick={exportCSV} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="flex items-center gap-1.5 text-xs px-4 py-2 rounded-full font-semibold">
          <Download size={13} /> Export to Excel (CSV)
        </button>
      </div>
      <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm mb-5">Review all customer transactions.</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 mb-5">
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Total Revenue</div>
          <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xl font-bold">{CURRENCY}{total}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Cash Total</div>
          <div style={{ fontFamily: "JetBrains Mono", color: SAGE }} className="text-xl font-bold">{CURRENCY}{cashTotal}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Online Total</div>
          <div style={{ fontFamily: "JetBrains Mono", color: "#7a8fb5" }} className="text-xl font-bold">{CURRENCY}{onlineTotal}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">UPI Total</div>
          <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xl font-bold">{CURRENCY}{upiTotal}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Card Total</div>
          <div style={{ fontFamily: "JetBrains Mono", color: GOLD }} className="text-xl font-bold">{CURRENCY}{cardTotal}</div>
        </div>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by table, order ID, or name..."
          style={{ fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2 text-sm mb-3" />
        {filtered.map((o) => (
          <div key={o.id} className="flex items-center justify-between py-2.5" style={{ borderBottom: "1px solid #f0e9d8" }}>
            <div>
              <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">Table {o.table} · <span style={{ fontFamily: "JetBrains Mono", color: COPPER }}>#{o.id.slice(-5).toUpperCase()}</span></div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">{new Date(o.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · {o.paymentMethod.toUpperCase()}</div>
            </div>
            <div className="text-right">
              <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm font-bold">{CURRENCY}{o.subtotal}</div>
              <div style={{ fontFamily: "Inter", color: o.paymentStatus === "paid" ? SAGE : CLAY }} className="text-[10px] font-semibold">{paymentLabel(o)}</div>
              <div className="flex gap-2 justify-end mt-1">
                {o.paymentStatus === "due" && (<button onClick={() => onMarkPaid(o.id)} style={{ color: SAGE, fontFamily: "Inter" }} className="text-[10px] font-semibold underline">Mark received</button>)}
                <button onClick={() => generateBillPDF(o, CAFE_NAME)} style={{ color: COPPER, fontFamily: "Inter" }} className="text-[10px] font-semibold underline">PDF</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomersView({ orders }) {
  const groups = {};
  orders.forEach((o) => {
    const key = o.customerPhone ? o.customerPhone : `guest-${o.id}`;
    if (!groups[key]) groups[key] = { phone: o.customerPhone, name: o.customerName, orders: [], total: 0 };
    groups[key].orders.push(o);
    groups[key].total += o.subtotal;
    if (o.customerName) groups[key].name = o.customerName;
  });
  const customers = Object.values(groups).sort((a, b) => b.total - a.total);
  const totalCustomers = customers.filter((c) => c.phone).length;
  const avgLifetime = totalCustomers ? Math.round(customers.filter((c) => c.phone).reduce((s, c) => s + c.total, 0) / totalCustomers) : 0;
  const [expanded, setExpanded] = useState(null);

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-5">Customers</h1>
      <div className="grid grid-cols-2 gap-3 mb-5 max-w-md">
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Total Customers</div>
          <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xl font-bold">{totalCustomers}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Avg. Lifetime Value</div>
          <div style={{ fontFamily: "JetBrains Mono", color: SAGE }} className="text-xl font-bold">{CURRENCY}{avgLifetime}</div>
        </div>
      </div>
      {customers.map((c, i) => {
        const key = c.phone || c.orders[0].id;
        const isOpen = expanded === key;
        return (
          <div key={key} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4 mb-2.5">
            <button onClick={() => setExpanded(isOpen ? null : key)} className="w-full flex items-center justify-between text-left">
              <div>
                <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold flex items-center gap-2">
                  {c.name || "Guest"} {i < 3 && c.phone && <span style={{ background: `${SAGE}1A`, color: SAGE, fontFamily: "Inter" }} className="text-[9px] px-1.5 py-0.5 rounded-full font-bold">TOP</span>}
                </div>
                <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">{c.phone || "No phone (guest)"} · {c.orders.length} orders</div>
              </div>
              <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm font-bold">{CURRENCY}{c.total}</div>
            </button>
            {isOpen && (
              <div className="mt-3 pt-3" style={{ borderTop: "1px solid #f0e9d8" }}>
                {c.orders.sort((a, b) => b.createdAt - a.createdAt).map((o) => (
                  <div key={o.id} style={{ fontFamily: "Inter", color: INK }} className="text-xs flex justify-between py-1">
                    <span>{new Date(o.createdAt).toLocaleDateString()} · Table {o.table} · {o.items.map((it) => it.name).join(", ")}</span>
                    <span style={{ fontFamily: "JetBrains Mono" }}>{CURRENCY}{o.subtotal}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TablesView({ orders, tableCount }) {
  const stats = Array.from({ length: tableCount }, (_, i) => i + 1).map((n) => {
    const tableOrders = orders.filter((o) => o.table === n);
    const revenue = tableOrders.reduce((s, o) => s + o.subtotal, 0);
    const customers = new Set(tableOrders.map((o) => o.customerPhone).filter(Boolean)).size;
    const avg = tableOrders.length ? Math.round(revenue / tableOrders.length) : 0;
    return { table: n, label: `T${n}`, orders: tableOrders.length, revenue, customers, avg };
  }).sort((a, b) => b.revenue - a.revenue);

  const totalRevenue = stats.reduce((s, t) => s + t.revenue, 0);
  const totalOrders = stats.reduce((s, t) => s + t.orders, 0);
  const busiest = stats[0];
  const chartData = [...stats].sort((a, b) => a.table - b.table);

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-1">Table Performance</h1>
      <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm mb-5">Revenue, orders, and customers per table.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Total Revenue</div>
          <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xl font-bold">{CURRENCY}{totalRevenue}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Total Orders</div>
          <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xl font-bold">{totalOrders}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4 col-span-2 md:col-span-1">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Top Table</div>
          <div style={{ fontFamily: "JetBrains Mono", color: SAGE }} className="text-xl font-bold">{busiest ? `T${busiest.table}` : "-"}</div>
        </div>
        <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
          <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px] uppercase mb-1">Avg per Order</div>
          <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xl font-bold">{CURRENCY}{totalOrders ? Math.round(totalRevenue / totalOrders) : 0}</div>
        </div>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4 mb-6">
        <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold mb-3">Revenue by table</div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData}>
            <XAxis dataKey="label" tick={{ fontSize: 11, fontFamily: "Inter" }} stroke={FADE} />
            <YAxis tick={{ fontSize: 11, fontFamily: "Inter" }} stroke={FADE} />
            <Tooltip />
            <Bar dataKey="revenue" fill={COPPER} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4">
        <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold mb-3">All tables, ranked by revenue</div>
        {stats.map((t, i) => (
          <div key={t.table} className="flex items-center justify-between py-2.5" style={{ borderBottom: "1px solid #f0e9d8" }}>
            <div className="flex items-center gap-3">
              <span style={{ fontFamily: "JetBrains Mono", color: FADE }} className="text-xs w-5">{i + 1}</span>
              <div>
                <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">Table {t.table}</div>
                <div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">{t.orders} orders · {t.customers} customers</div>
              </div>
            </div>
            <div className="text-right">
              <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm font-bold">{CURRENCY}{t.revenue}</div>
              <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px]">avg {CURRENCY}{t.avg}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MenuManagementView({ menu, refreshMenu }) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", price: "", category: "", desc: "", imageUrl: "" });
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(false);
  const categories = [...new Set(menu.map((m) => m.category))];

  function openNew() { setEditing(null); setForm({ name: "", price: "", category: categories[0] || "Coffee", desc: "", imageUrl: "" }); setShowForm(true); }
  function openEdit(item) { setEditing(item.id); setForm({ name: item.name, price: item.price, category: item.category, desc: item.desc, imageUrl: item.imageUrl || "" }); setShowForm(true); }

  async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const path = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "")}`;
      const { error } = await supabase.storage.from("menu-images").upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from("menu-images").getPublicUrl(path);
      setForm((f) => ({ ...f, imageUrl: data.publicUrl }));
    } catch (err) {
      alert("Upload failed — check your internet connection and try again.");
      console.error(err);
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    const payload = { name: form.name, price: Number(form.price), category: form.category, desc: form.desc, imageUrl: form.imageUrl };
    if (editing) await updateMenuItem(editing, payload); else await insertMenuItem(payload);
    setShowForm(false);
    refreshMenu();
  }
  async function remove(id) {
    if (!confirm("Delete this item?")) return;
    await deleteMenuItem(id);
    refreshMenu();
  }

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
        <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl">Menu Management</h1>
        <button onClick={openNew} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="flex items-center gap-1.5 text-xs px-4 py-2 rounded-full font-semibold">
          <Plus size={13} /> Add New Item
        </button>
      </div>
      {categories.map((cat) => (
        <div key={cat} className="mb-5">
          <div style={{ fontFamily: "Fraunces", color: COPPER }} className="text-lg mb-2">{cat}</div>
          {menu.filter((m) => m.category === cat).map((item) => (
            <div key={item.id} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-3 mb-2 flex items-center gap-3">
              {imgSrc(item.imageUrl) ? (
                <img src={imgSrc(item.imageUrl)} alt={item.name} className="w-12 h-12 rounded-lg object-cover" />
              ) : (
                <div style={{ background: "#EDE3D0" }} className="w-12 h-12 rounded-lg flex items-center justify-center"><Coffee size={18} color={GOLD} /></div>
              )}
              <div className="flex-1">
                <div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">{item.name}</div>
                <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xs">{CURRENCY}{item.price}</div>
              </div>
              <button onClick={() => openEdit(item)} style={{ color: INK }} className="p-2"><Pencil size={15} /></button>
              <button onClick={() => remove(item.id)} style={{ color: CLAY }} className="p-2"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      ))}

      {showForm && (
        <div style={{ background: "rgba(42,27,18,0.6)" }} className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div style={{ background: "#fff" }} className="rounded-2xl p-5 w-full max-w-sm max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-xl">{editing ? "Edit item" : "Add new item"}</h2>
              <button onClick={() => setShowForm(false)}><X size={18} color={INK} /></button>
            </div>
            <label style={{ fontFamily: "Inter", color: FADE }} className="text-xs block mb-1">Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2 text-sm mb-3" />
            <label style={{ fontFamily: "Inter", color: FADE }} className="text-xs block mb-1">Price ({CURRENCY})</label>
            <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} style={{ border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2 text-sm mb-3" />
            <label style={{ fontFamily: "Inter", color: FADE }} className="text-xs block mb-1">Category</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} style={{ border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2 text-sm mb-3" />
            <label style={{ fontFamily: "Inter", color: FADE }} className="text-xs block mb-1">Description</label>
            <textarea value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} rows={2} style={{ border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2 text-sm mb-3 resize-none" />
            <label style={{ fontFamily: "Inter", color: FADE }} className="text-xs block mb-1">Photo</label>
            {form.imageUrl && (
              <img src={form.imageUrl} alt="" className="w-full h-32 object-cover rounded-lg mb-2" style={{ border: `1px solid ${GOLD}88` }} />
            )}
            <label style={{ border: `1.5px dashed ${GOLD}`, color: COPPER, fontFamily: "Inter" }} className="w-full flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-semibold mb-4 cursor-pointer">
              {uploading ? (<><Loader2 className="animate-spin" size={16} /> Uploading…</>) : (<><Upload size={16} /> {form.imageUrl ? "Change photo" : "Upload photo"}</>)}
              <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" disabled={uploading} />
            </label>
            <button onClick={save} style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="w-full py-3 rounded-full text-sm font-semibold">Save item</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReservationsView() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { setReservations(await fetchReservations()); setLoading(false); }, []);
  useEffect(() => { load(); }, [load]);
  async function setStatus(id, status) { await updateReservationStatus(id, status); load(); }
  const statusColor = { pending: CLAY, confirmed: SAGE, cancelled: FADE };
  function waLink(phone, r) {
    const digits = phone.replace(/\D/g, "");
    const withCountry = digits.length === 10 ? "91" + digits : digits;
    const msg = `Hi ${r.name}, your table for ${r.party_size} on ${r.reservation_date} at ${r.reservation_time} at ${CAFE_NAME} is confirmed! See you soon.`;
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(msg)}`;
  }

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-4">Reservations</h1>
      {loading && <Loader2 className="animate-spin" color={COPPER} size={24} />}
      {!loading && reservations.length === 0 && <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm">No reservation requests yet.</p>}
      {reservations.map((r) => (
        <div key={r.id} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl p-4 mb-3 max-w-lg">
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
          {r.status === "confirmed" && (
            <a href={waLink(r.phone, r)} target="_blank" rel="noreferrer" style={{ background: "#25D366", color: "#fff", fontFamily: "Inter" }} className="mt-3 flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-semibold">
              Send WhatsApp confirmation
            </a>
          )}
        </div>
      ))}
    </div>
  );
}

function QRAdminView({ tableCount, setTableCount, onPreview }) {
  const [draft, setDraft] = useState(tableCount);
  const origin = window.location.origin;
  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="p-4 md:p-6">
      <h1 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl mb-1">Table QR codes</h1>
      <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm mb-4 max-w-2xl">Each code links to <code style={{ fontFamily: "JetBrains Mono" }}>{origin}/order?table=N</code>.</p>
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
                <a href={qrSrc} download={`table-${n}-qr.png`} style={{ color: INK, fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="flex-1 flex items-center justify-center gap-1 text-[11px] py-1.5 rounded-full"><Download size={12} /> Download</a>
                <button onClick={() => onPreview(n)} style={{ color: INK, fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="flex-1 flex items-center justify-center gap-1 text-[11px] py-1.5 rounded-full"><Eye size={12} /> Preview</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomerView({ table, menu, orders, now, refresh }) {
  const [step, setStep] = useState("browse");
  const [cart, setCart] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [placing, setPlacing] = useState(false);
  const [payMethod, setPayMethod] = useState(null);
  const [confirmedId, setConfirmedId] = useState(null);
  const [showGame, setShowGame] = useState(false);

  const categories = [...new Set(menu.map((m) => m.category))];
  const cartQty = (id) => cart.find((c) => c.itemId === id)?.qty || 0;
  const addItem = (id) => setCart((prev) => { const ex = prev.find((c) => c.itemId === id); if (ex) return prev.map((c) => (c.itemId === id ? { ...c, qty: c.qty + 1 } : c)); return [...prev, { itemId: id, qty: 1 }]; });
  const decItem = (id) => setCart((prev) => prev.map((c) => (c.itemId === id ? { ...c, qty: c.qty - 1 } : c)).filter((c) => c.qty > 0));

  const detailed = cart.map((c) => ({ ...menu.find((m) => m.id === c.itemId), qty: c.qty })).filter((c) => c.id);
  const subtotal = detailed.reduce((s, i) => s + i.price * i.qty, 0);
  const totalCount = detailed.reduce((s, i) => s + i.qty, 0);
  const phoneValid = /^[0-9]{7,15}$/.test(phone.replace(/\D/g, ""));
  const nameValid = name.trim().length > 0;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get("order");
    if (!returnedOrderId) return;
    (async () => {
      try {
        const res = await fetch(`/api/verify-payment?orderId=${returnedOrderId}`);
        const data = await res.json();
        if (data.status === "PAID") {
          await updateOrderRow(returnedOrderId, { paymentStatus: "paid" });
        }
      } catch (e) {
        console.error(e);
      }
      await refresh();
      setConfirmedId(returnedOrderId);
      setStep("confirm");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

    async function placeOrder(method) {
    setPlacing(true);
    try {
      // 1. CASH AT COUNTER FLOW
      if (method === "cash") {
        const id = await insertOrder({
          table, items: detailed.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
          subtotal, paymentMethod: "cash", paymentStatus: "due", customerName: name || null, customerPhone: phone,
        });
        await refresh();
        setConfirmedId(id); setStep("confirm"); setCart([]);
        return;
      }
      // 2. PAY ONLINE FLOW
      if (method === "online") {
        const tempOrderId = "ORD_" + Date.now();
        const returnUrl = `${window.location.origin}/order?table=${table}`;
        
        const res = await fetch("/api/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: subtotal, customerName: name, customerPhone: phone, orderId: tempOrderId, returnUrl }),
        });
        const data = await res.json();
        
        if (!res.ok || !data.payment_session_id) {
          throw new Error(data.error || "Payment setup failed");
        }

        const cashfree = window.Cashfree({ mode: CASHFREE_MODE });
        const cfOrderId = data.cf_order_id;

        cashfree.checkout({ 
          paymentSessionId: data.payment_session_id, 
          redirectTarget: "_modal" 
        }).then(async (result) => {
          if (result.error) {
            console.log("Payment modal closed or canceled:", result.error);
            setPlacing(false);
            return;
          }

          // Helper function to poll payment status up to 5 times (10 seconds total)
          const verifyWithRetry = async (retriesLeft = 5) => {
            try {
              const verifyRes = await fetch(`/api/verify-payment?orderId=${cfOrderId}`);
              const verifyData = await verifyRes.json();

              if (verifyData.status === "PAID" || verifyData.status === "SUCCESS") {
                const id = await insertOrder({
                  table, items: detailed.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
                  subtotal, paymentMethod: "online", paymentStatus: "paid", customerName: name || null, customerPhone: phone,
                });
                await refresh();
                setConfirmedId(id); setStep("confirm"); setCart([]);
                setPlacing(false);
                return;
              }

              if (retriesLeft > 0) {
                // Wait 2 seconds and check status again
                setTimeout(() => verifyWithRetry(retriesLeft - 1), 2000);
              } else {
                alert("Payment status unconfirmed or failed. If money was debited, please contact staff.");
                setPlacing(false);
              }
            } catch (err) {
              console.error("Verification error:", err);
              setPlacing(false);
            }
          };

          // Start checking status
          verifyWithRetry();
        });
      }

    } catch (e) {
      alert("Couldn't place the order — check your connection and try again.");
      console.error(e);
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
          <div style={{ background: SAGE }} className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md">
            <CheckCircle2 color="#fff" size={32} />
          </div>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-2xl font-semibold">Payment Confirmed!</h2>
          <p style={{ fontFamily: "Inter", color: FADE }} className="text-xs mt-1">Table {table} · Order Sent to Kitchen</p>

          {/* ITEMISED TAX INVOICE CARD */}
          <div className="mt-5 bg-white rounded-2xl p-5 text-left shadow-sm" style={{ border: `1px solid ${GOLD}55` }}>
            <div className="flex items-center justify-between pb-3 mb-3" style={{ borderBottom: `1px dashed ${GOLD}88` }}>
              <div>
                <div style={{ fontFamily: "Fraunces", color: INK }} className="text-base font-bold">{CAFE_NAME}</div>
                <div style={{ fontFamily: "Inter", color: FADE }} className="text-[10px]">GSTIN/HST: {CAFE_GSTIN}</div>
              </div>
              <span style={{ background: live?.paymentStatus === "paid" ? `${SAGE}22` : `${CLAY}22`, color: live?.paymentStatus === "paid" ? SAGE : CLAY, fontFamily: "Inter" }} className="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider">
                {live?.paymentStatus === "paid" ? "PAID ONLINE" : "CASH DUE"}
              </span>
            </div>

            <div className="flex items-center justify-between mb-3" style={{ fontFamily: "Inter", color: FADE }}>
              <div className="text-xs">Order <span style={{ fontFamily: "JetBrains Mono", color: COPPER, fontWeight: "bold" }}>#{confirmedId.slice(-5).toUpperCase()}</span></div>
              <div className="text-[11px]">{live?.createdAt ? new Date(live.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ""}</div>
            </div>

            <div style={{ fontFamily: "Inter", color: INK }} className="text-xs font-medium mb-3">
              Customer: {live?.customerName || "Guest"} ({live?.customerPhone || "-"})
            </div>

            {/* ITEM BREAKDOWN TABLE */}
            <div className="space-y-2 py-2" style={{ borderTop: "1px solid #f2edd2", borderBottom: "1px solid #f2edd2" }}>
              {live?.items.map((i) => (
                <div key={i.id} style={{ fontFamily: "Inter", color: INK }} className="flex justify-between text-xs">
                  <span>{i.qty}× {i.name}</span>
                  <span style={{ fontFamily: "JetBrains Mono", color: INK }}>{CURRENCY}{i.price * i.qty}</span>
                </div>
              ))}
            </div>

            {/* TOTAL AMOUNT */}
            <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="flex justify-between text-base font-bold pt-3 mt-1">
              <span style={{ fontFamily: "Inter" }}>Total Amount</span>
              <span style={{ color: COPPER }}>{CURRENCY}{live?.subtotal}</span>
            </div>
          </div>

          {/* DOWNLOAD BILL BUTTON */}
          <button onClick={() => generateBillPDF(live, CAFE_NAME)} style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="mt-4 w-full py-3 rounded-full text-sm font-semibold flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity">
            <Download size={16} /> Download Bill (PDF)
          </button>

          {/* LIVE ORDER PROGRESS TRACKER */}
          <div className="mt-6 flex justify-between bg-white rounded-xl p-4 shadow-sm" style={{ border: "1px solid #e2d8c3" }}>
            {steps.map((s, i) => (
              <div key={s} className="flex-1 flex flex-col items-center">
                <div style={{ background: i <= idx ? SAGE : "#e2d8c3", color: i <= idx ? "#fff" : FADE }} className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold">
                  {i < idx ? <Check size={12} /> : i + 1}
                </div>
                <span style={{ fontFamily: "Inter", color: i <= idx ? INK : FADE }} className="text-[10px] mt-1 capitalize font-medium">
                  {STATUS_META[s].label}
                </span>
              </div>
            ))}
          </div>

          <button onClick={() => setShowGame(true)} style={{ background: SAGE, color: "#fff", fontFamily: "Inter" }} className="mt-4 w-full py-3 rounded-full text-sm font-medium shadow-sm">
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
          <button onClick={() => setStep("cart")} style={{ color: INK, fontFamily: "Inter" }} className="flex items-center gap-1 text-sm mb-4"><ArrowLeft size={16} /> Back to cart</button>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-xl font-semibold mb-4">Choose payment</h2>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name (required)" style={{ fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2.5 text-sm mb-3 bg-white" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number (required)" type="tel" style={{ fontFamily: "Inter", border: `1px solid ${GOLD}88` }} className="w-full rounded-lg px-3 py-2.5 text-sm mb-4 bg-white" />
          <button onClick={() => setPayMethod("online")} style={{ border: `2px solid ${payMethod === "online" ? COPPER : "#e2d8c3"}`, background: "#fff" }} className="w-full flex items-center gap-3 rounded-xl p-4 mb-3 text-left">
            <Smartphone color={COPPER} size={20} /><div><div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">Pay online</div><div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">UPI, card, or netbanking · confirmed automatically</div></div>
          </button>
          <button onClick={() => setPayMethod("cash")} style={{ border: `2px solid ${payMethod === "cash" ? COPPER : "#e2d8c3"}`, background: "#fff" }} className="w-full flex items-center gap-3 rounded-xl p-4 mb-6 text-left">
            <Banknote color={SAGE} size={20} /><div><div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-semibold">Cash at counter</div><div style={{ fontFamily: "Inter", color: FADE }} className="text-xs">Pay when your order arrives</div></div>
          </button>
          <button disabled={!payMethod || !nameValid || !phoneValid || placing} onClick={() => placeOrder(payMethod)} style={{ background: payMethod && nameValid && phoneValid ? INK : "#c9bfa8", color: PAPER, fontFamily: "Inter" }} className="w-full py-3.5 rounded-full text-sm font-medium flex items-center justify-center gap-2">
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
          <button onClick={() => setStep("browse")} style={{ color: INK, fontFamily: "Inter" }} className="flex items-center gap-1 text-sm mb-4"><ArrowLeft size={16} /> Back to menu</button>
          <h2 style={{ fontFamily: "Fraunces", color: INK }} className="text-xl font-semibold mb-4">Your order · Table {table}</h2>
          {detailed.length === 0 && <p style={{ fontFamily: "Inter", color: FADE }} className="text-sm">Your cart is empty.</p>}
          {detailed.map((item) => (
            <div key={item.id} className="flex items-center justify-between bg-white rounded-xl p-3 mb-2" style={{ border: "1px solid #e2d8c3" }}>
              <div><div style={{ fontFamily: "Inter", color: INK }} className="text-sm font-medium">{item.name}</div><div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xs">{CURRENCY}{item.price} each</div></div>
              <div className="flex items-center gap-3">
                <button onClick={() => decItem(item.id)} style={{ background: PAPER }} className="w-7 h-7 rounded-full flex items-center justify-center"><Minus size={14} color={INK} /></button>
                <span style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-sm w-4 text-center">{item.qty}</span>
                <button onClick={() => addItem(item.id)} style={{ background: COPPER }} className="w-7 h-7 rounded-full flex items-center justify-center"><Plus size={14} color="#fff" /></button>
              </div>
            </div>
          ))}
          {detailed.length > 0 && (
            <>
              <div style={{ fontFamily: "JetBrains Mono", color: INK, borderTop: `1px dashed ${GOLD}88` }} className="flex justify-between text-base font-semibold pt-3 mt-3"><span style={{ fontFamily: "Inter" }}>Subtotal</span><span>{CURRENCY}{subtotal}</span></div>
              <button onClick={() => setStep("pay")} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="w-full mt-5 py-3.5 rounded-full text-sm font-medium">Proceed to payment</button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: PAPER, minHeight: "100vh" }} className="pb-24">
      <div style={{ background: INK }} className="px-4 pt-6 pb-8 text-center">
        <img src="/images/logo.png" alt={CAFE_NAME} className="w-14 h-14 rounded-full mx-auto mb-2" style={{ border: `1.5px solid ${GOLD}` }} />
        <div style={{ color: GOLD, fontFamily: "Inter" }} className="text-[10px] uppercase tracking-[0.2em] mb-1">Table {table}</div>
        <h1 style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-3xl">{CAFE_NAME}</h1>
      </div>
      <div className="max-w-md mx-auto px-4 mt-4">
        {categories.map((cat) => (
          <div key={cat} className="mb-6">
            <div style={{ fontFamily: "Fraunces", color: COPPER }} className="text-lg mb-2.5 uppercase tracking-wide text-xs font-bold">{cat}</div>
            <div className="grid grid-cols-2 gap-3">
              {menu.filter((m) => m.category === cat).map((item) => {
                const qty = cartQty(item.id);
                return (
                  <div key={item.id} style={{ background: "#fff", border: "1px solid #e2d8c3" }} className="rounded-xl overflow-hidden">
                    {imgSrc(item.imageUrl) ? (
                      <img src={imgSrc(item.imageUrl)} alt={item.name} className="w-full h-24 object-cover" />
                    ) : (
                      <div style={{ background: "#EDE3D0" }} className="w-full h-24 flex items-center justify-center"><Coffee size={22} color={GOLD} /></div>
                    )}
                    <div className="p-2.5">
                      <div style={{ fontFamily: "Inter", color: INK }} className="text-xs font-semibold leading-tight">{item.name}</div>
                      <div style={{ fontFamily: "JetBrains Mono", color: COPPER }} className="text-xs mt-1">{CURRENCY}{item.price}</div>
                      {qty === 0 ? (
                        <button onClick={() => addItem(item.id)} style={{ border: `1.5px solid ${COPPER}`, color: COPPER, fontFamily: "Inter" }} className="w-full mt-2 py-1.5 rounded-full text-[11px] font-semibold">Add +</button>
                      ) : (
                        <div className="flex items-center justify-between mt-2">
                          <button onClick={() => decItem(item.id)} style={{ background: PAPER }} className="w-6 h-6 rounded-full flex items-center justify-center"><Minus size={12} color={INK} /></button>
                          <span style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-xs">{qty}</span>
                          <button onClick={() => addItem(item.id)} style={{ background: COPPER }} className="w-6 h-6 rounded-full flex items-center justify-center"><Plus size={12} color="#fff" /></button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {totalCount > 0 && (
        <button onClick={() => setStep("cart")} style={{ background: INK, color: PAPER, fontFamily: "Inter" }} className="fixed bottom-4 left-4 right-4 max-w-md mx-auto py-3.5 rounded-full text-sm font-medium flex items-center justify-center gap-2 shadow-lg z-20">
          <ShoppingCart size={16} /> View cart · {totalCount} item{totalCount > 1 ? "s" : ""} · {CURRENCY}{subtotal}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const path = window.location.pathname;
  const params = new URLSearchParams(window.location.search);
  const tableParam = params.get("table");
  const isOrderPath = path === "/order";
  const isStaffPath = path === STAFF_PATH;

  const [view, setView] = useState("overview");
  const [table, setTable] = useState(Number(tableParam) || 1);
  const [menu, setMenu] = useState([]);
  const [tableCount, setTableCountState] = useState(12);
  const [orders, setOrders] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [loaded, setLoaded] = useState(false);
  const [staffRole, setStaffRole] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => { const r = localStorage.getItem("staff_role"); if (r) setStaffRole(r); }, []);
  const prevNewCountRef = useRef(0);
  useEffect(() => {
    const newCount = orders.filter((o) => o.status === "new").length;
    if (staffRole && newCount > prevNewCountRef.current) playNotificationSound();
    prevNewCountRef.current = newCount;
  }, [orders, staffRole]);

  function logout() { localStorage.removeItem("staff_role"); setStaffRole(null); }

  const refresh = useCallback(async () => { setOrders(await fetchOrders()); }, []);
  const refreshMenu = useCallback(async () => { setMenu(await fetchMenu()); }, []);

  useEffect(() => {
    (async () => { await refreshMenu(); setTableCountState(await fetchTableCount()); await refresh(); setLoaded(true); })();
  }, [refresh, refreshMenu]);

  useEffect(() => {
    const channel = supabase.channel("orders-changes").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => refresh()).subscribe();
    const iv = setInterval(() => { setNow(Date.now()); refresh(); }, 10000);
    return () => { supabase.removeChannel(channel); clearInterval(iv); };
  }, [refresh]);

  async function setTableCount(n) { setTableCountState(n); await saveTableCount(n); }
  function previewTable(n) { setTable(n); setView("preview"); }

  if (!loaded) return (<div style={{ background: PAPER }} className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin" color={COPPER} size={28} /></div>);
  if (!isOrderPath && !isStaffPath) return <LandingPage menu={menu} />;
  if (isOrderPath) return <CustomerView table={table} menu={menu} orders={orders} now={now} refresh={refresh} />;
  if (!staffRole) return <StaffGate onUnlock={(role) => setStaffRole(role)} />;

  if (staffRole === "kitchen") {
    return (
      <div style={{ fontFamily: "Inter" }} className="min-h-screen">
        <div style={{ background: INK }} className="sticky top-0 z-30 px-4 py-3 flex items-center justify-between">
          <span style={{ fontFamily: "Fraunces", color: PAPER, fontStyle: "italic" }} className="text-lg">{CAFE_NAME} · Kitchen</span>
          <button onClick={logout} style={{ color: GOLD, fontFamily: "Inter" }} className="flex items-center gap-1 text-xs"><LogOut size={13} /> Log out</button>
        </div>
        <KitchenView orders={orders} now={now} refresh={refresh} canManagePayments={false} />
      </div>
    );
  }

  const titles = { overview: "Dashboard", kitchen: "Kitchen", payments: "Payments", customers: "Customers", tables: "Tables", menu: "Menu", reservations: "Reservations", qr: "QR Codes", preview: "Preview Menu" };

  return (
    <div style={{ fontFamily: "Inter" }} className="min-h-screen md:flex">
      <Sidebar view={view} setView={setView} onLogout={logout} mobileOpen={mobileNavOpen} setMobileOpen={setMobileNavOpen} />
      <div className="flex-1 min-w-0">
        <MobileTopBar title={titles[view]} onMenuTap={() => setMobileNavOpen(true)} />
        {view === "overview" && <OverviewPage orders={orders} />}
        {view === "kitchen" && <KitchenView orders={orders} now={now} refresh={refresh} canManagePayments={true} />}
        {view === "payments" && <PaymentsView orders={orders} onMarkPaid={async (id) => { await markOrderPaid(id); refresh(); }} />}
        {view === "customers" && <CustomersView orders={orders} />}
        {view === "tables" && <TablesView orders={orders} tableCount={tableCount} />}
        {view === "menu" && <MenuManagementView menu={menu} refreshMenu={refreshMenu} />}
        {view === "reservations" && <ReservationsView />}
        {view === "qr" && <QRAdminView tableCount={tableCount} setTableCount={setTableCount} onPreview={previewTable} />}
        {view === "preview" && <CustomerView table={table} menu={menu} orders={orders} now={now} refresh={refresh} />}
      </div>
    </div>
  );
  }
