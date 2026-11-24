"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  User,
  Package,
  Heart,
  MapPin,
  Clock,
  ShieldCheck,
  Award,
  ChevronRight,
  Edit2,
  Check,
  ExternalLink,
  ShieldAlert,
  ArrowRight
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useAuth } from "@/context/AuthContext";
import { useOrders } from "@/context/OrderContext";
import { useLocale } from "@/context/LocaleContext";
import { formatPrice, formatDate } from "@/lib/formatters";

export default function AccountOverviewPage() {
  const { user, login, isAdmin, toggleAdminMode } = useAuth();
  const { orders } = useOrders();
  const { language } = useLocale();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || "Ziaur Rahman");
  const [phone, setPhone] = useState(user?.phone || "01712345678");
  const [email, setEmail] = useState(user?.email || "ziaur.rahman@example.com");
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Address state
  const [addresses] = useState([
    {
      id: "addr-1",
      title: "Home",
      isDefault: true,
      division: "Dhaka",
      district: "Dhaka (City)",
      upazila: "Dhanmondi",
      street: "House 42, Road 7/A, Dhanmondi R/A",
      phone: "01712345678",
    },
    {
      id: "addr-2",
      title: "Office",
      isDefault: false,
      division: "Dhaka",
      district: "Dhaka (City)",
      upazila: "Gulshan-1",
      street: "Level 8, Concord Tower, Gulshan Avenue",
      phone: "01819876543",
    },
  ]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    login(phone, name);
    setIsEditing(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const activeOrdersCount = orders.filter(
    (o) => !["Delivered", "Cancelled", "Returned", "Refunded"].includes(o.orderStatus)
  ).length;

  const deliveredOrdersCount = orders.filter((o) => o.orderStatus === "Delivered").length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 w-full py-8 flex-1 space-y-6">
        {/* Navigation Tabs Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-6">
            <Link
              href="/account"
              className="text-sm font-extrabold text-emerald-600 border-b-2 border-emerald-600 pb-3 -mb-3.5"
            >
              {language === "bn" ? "প্রোফাইল সারাংশ" : "Account Overview"}
            </Link>
            <Link
              href="/account/orders"
              className="text-sm font-bold text-slate-500 hover:text-slate-900 pb-3 -mb-3.5 transition"
            >
              {language === "bn" ? "অর্ডার হিস্ট্রি" : "Order History"}
            </Link>
            <Link
              href="/account/wishlist"
              className="text-sm font-bold text-slate-500 hover:text-slate-900 pb-3 -mb-3.5 transition"
            >
              {language === "bn" ? "উইশলিস্ট" : "Saved Wishlist"}
            </Link>
          </div>

          {/* Quick link to Admin Operations */}
          <Link
            href="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-sm transition"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>{language === "bn" ? "অ্যাডমিন ড্যাশবোর্ড" : "Admin Console"}</span>
          </Link>
        </div>

        {/* Top KPI Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Total Orders</p>
              <p className="text-xl font-black text-slate-900 font-mono">{orders.length}</p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">In Transit</p>
              <p className="text-xl font-black text-blue-600 font-mono">{activeOrdersCount}</p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Club Points</p>
              <p className="text-xl font-black text-amber-600 font-mono">1,450</p>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-subtle flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400">Delivered</p>
              <p className="text-xl font-black text-slate-900 font-mono">{deliveredOrdersCount}</p>
            </div>
          </div>
        </div>

        {/* Profile Card & Addresses Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Profile Details */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm">
                  {name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">{name}</h3>
                  <span className="text-[10px] font-bold text-emerald-600 uppercase">Verified Buyer</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(!isEditing)}
                className="text-xs text-slate-500 hover:text-emerald-600 font-bold inline-flex items-center gap-1"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>{isEditing ? "Cancel" : "Edit"}</span>
              </button>
            </div>

            {savedSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-2.5 rounded-xl text-xs flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Profile details updated successfully.</span>
              </div>
            )}

            {isEditing ? (
              <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl transition shadow-sm active:scale-95"
                >
                  Save Changes
                </button>
              </form>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block">Mobile Phone</span>
                  <p className="font-mono font-bold text-slate-800">{phone}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block">Email Address</span>
                  <p className="text-slate-800 font-medium">{email}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block">Security Verification</span>
                  <p className="text-emerald-700 font-semibold">Two-Factor SMS Verified (Active)</p>
                </div>
              </div>
            )}
          </div>

          {/* Saved Delivery Addresses */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-sm text-slate-900">
                {language === "bn" ? "সংরক্ষিত ডেলিভারি ঠিকানা" : "Saved Delivery Addresses"}
              </h3>
              <span className="text-xs text-slate-500 font-medium">64-District Coverage</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`p-4 rounded-xl border relative text-xs space-y-1.5 ${
                    addr.isDefault
                      ? "border-emerald-500 bg-emerald-50/20"
                      : "border-slate-200 bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{addr.title}</span>
                    {addr.isDefault && (
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                        Default
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700 font-medium">{addr.street}</p>
                  <p className="text-slate-500 text-[11px]">
                    {addr.upazila}, {addr.district}, {addr.division}
                  </p>
                  <p className="font-mono text-slate-600 text-[11px] pt-1">
                    Phone: {addr.phone}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Orders Preview */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">
                {language === "bn" ? "সাম্প্রতিক অর্ডারসমূহ" : "Recent Orders"}
              </h3>
              <p className="text-[11px] text-slate-500">Live order status and parcel consignment tracking</p>
            </div>
            <Link
              href="/account/orders"
              className="text-xs font-bold text-emerald-600 hover:text-emerald-500 inline-flex items-center gap-1"
            >
              <span>{language === "bn" ? "সকল অর্ডার দেখুন" : "View All"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {orders.slice(0, 3).map((order) => (
              <div key={order.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">#{order.orderNumber}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        order.orderStatus === "Delivered"
                          ? "bg-emerald-100 text-emerald-800"
                          : order.orderStatus === "Shipped" || order.orderStatus === "Out for Delivery"
                          ? "bg-blue-100 text-blue-800"
                          : order.orderStatus === "Cancelled"
                          ? "bg-red-100 text-red-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {order.orderStatus}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px]">
                    {order.items.length} item(s) • Total: <strong className="text-slate-800 font-mono">{formatPrice(order.grandTotal, language)}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/track-order?order=${order.orderNumber}&phone=${order.customerPhone}`}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-1.5 rounded-lg transition"
                  >
                    Track
                  </Link>
                  <Link
                    href={`/order-success/${order.id}`}
                    className="text-emerald-600 hover:text-emerald-500 font-bold px-2 py-1.5 transition"
                  >
                    Invoice
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
