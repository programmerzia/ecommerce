"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { Order, OrderStatus, PaymentMethod, PaymentStatus, Address, OrderItem } from "@/types";

interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  address: Address;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  couponCode?: string;
  grandTotal: number;
  paymentMethod: PaymentMethod;
}

interface OrderContextType {
  orders: Order[];
  placeOrder: (input: PlaceOrderInput) => Order;
  updateOrderStatus: (
    orderId: string,
    newStatus: OrderStatus,
    note?: string,
    courierInfo?: { name: string; consignmentId: string; trackingUrl: string }
  ) => void;
  getOrderById: (id: string) => Order | undefined;
  getOrderByNumber: (orderNumber: string) => Order | undefined;
  searchOrders: (query: string) => Order[];
}

const INITIAL_MOCK_ORDERS: Order[] = [
  {
    id: "ord-1001",
    orderNumber: "ORD-94821",
    customerName: "Farhana Yasmin",
    customerPhone: "01711223344",
    customerEmail: "farhana@example.com",
    address: {
      fullName: "Farhana Yasmin",
      phone: "01711223344",
      division: "Dhaka",
      district: "Dhaka (City)",
      upazila: "Dhanmondi",
      streetAddress: "House 42, Road 7/A, Dhanmondi R/A",
      deliveryZone: "inside_dhaka",
    },
    items: [
      {
        productId: "prod-2",
        variantId: "var-2-1",
        sku: "SONY-XM5-BLK",
        nameEn: "Sony WH-1000XM5 Wireless ANC Headphones",
        nameBn: "সোনি ডব্লিউএইচ-১০০০এক্সএম৫ হেডফোন",
        variantLabel: "Midnight Black",
        unitPrice: 36990,
        quantity: 1,
        totalPrice: 36990,
        image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=400&q=80",
      },
    ],
    subtotal: 36990,
    deliveryCharge: 60,
    discount: 500,
    couponCode: "EID10",
    grandTotal: 36550,
    paymentMethod: "bkash",
    paymentStatus: "completed",
    orderStatus: "Shipped",
    courierName: "Steadfast Courier",
    courierConsignmentId: "ST-8892019",
    courierTrackingUrl: "https://steadfast.com.bd/t/ST-8892019",
    createdAt: "2026-11-23T10:15:00Z",
    timeline: [
      { status: "Confirmed", timestamp: "2026-11-23T10:15:00Z", note: "bKash transaction Trx981248 verified" },
      { status: "Processing", timestamp: "2026-11-23T12:30:00Z", note: "Packed at Central Tejgaon Hub" },
      { status: "Ready to Ship", timestamp: "2026-11-23T16:00:00Z", note: "Handed over to Steadfast rider" },
      { status: "Shipped", timestamp: "2026-11-23T17:20:00Z", note: "In transit to Dhanmondi Branch" },
    ],
  },
  {
    id: "ord-1002",
    orderNumber: "ORD-94822",
    customerName: "Tanvir Ahmed",
    customerPhone: "01822334455",
    address: {
      fullName: "Tanvir Ahmed",
      phone: "01822334455",
      division: "Rajshahi",
      district: "Bogura",
      upazila: "Bogura Sadar",
      streetAddress: "Joleshwari Tala, Holding 12",
      deliveryZone: "outside_dhaka",
    },
    items: [
      {
        productId: "prod-3",
        variantId: "var-3-1",
        sku: "PANJ-NAVY-M",
        nameEn: "Men's Premium Cotton Festive Panjabi",
        nameBn: "পুরুষদের প্রিমিয়াম সুতি ফেস্টিভ পাঞ্জাবি",
        variantLabel: "Navy Blue - M (40)",
        unitPrice: 2890,
        quantity: 2,
        totalPrice: 5780,
        image: "https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=400&q=80",
      },
    ],
    subtotal: 5780,
    deliveryCharge: 120,
    discount: 200,
    couponCode: "WELCOME200",
    grandTotal: 5700,
    paymentMethod: "cod",
    paymentStatus: "pending",
    orderStatus: "Pending Confirmation",
    createdAt: "2026-11-24T08:30:00Z",
    timeline: [
      { status: "Pending Confirmation", timestamp: "2026-11-24T08:30:00Z", note: "COD order placed. Awaiting phone confirmation." },
    ],
  },
  {
    id: "ord-1003",
    orderNumber: "ORD-94823",
    customerName: "Sharmin Sultana",
    customerPhone: "01933445566",
    address: {
      fullName: "Sharmin Sultana",
      phone: "01933445566",
      division: "Chattogram",
      district: "Chattogram",
      upazila: "Agrabad",
      streetAddress: "Commercial Area, Block C",
      deliveryZone: "outside_dhaka",
    },
    items: [
      {
        productId: "prod-4",
        variantId: "var-4-1",
        sku: "JAM-RED-GLD",
        nameEn: "Traditional Dhakai Handloom Jamdani Saree",
        nameBn: "ঐতিহ্যবাহী ঢাকাই তাঁতের জামদানি শাড়ি",
        variantLabel: "Crimson Red & Gold",
        unitPrice: 9800,
        quantity: 1,
        totalPrice: 9800,
        image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=400&q=80",
      },
    ],
    subtotal: 9800,
    deliveryCharge: 120,
    discount: 0,
    grandTotal: 9920,
    paymentMethod: "nagad",
    paymentStatus: "completed",
    orderStatus: "Delivered",
    courierName: "Pathao Courier",
    courierConsignmentId: "PATHAO-778192",
    courierTrackingUrl: "https://pathao.com/tracking/PATHAO-778192",
    createdAt: "2026-11-20T11:00:00Z",
    timeline: [
      { status: "Confirmed", timestamp: "2026-11-20T11:00:00Z" },
      { status: "Processing", timestamp: "2026-11-20T14:00:00Z" },
      { status: "Shipped", timestamp: "2026-11-21T09:00:00Z" },
      { status: "Delivered", timestamp: "2026-11-22T15:30:00Z", note: "Signed and received by customer" },
    ],
  },
];

const OrderContext = createContext<OrderContextType | undefined>(undefined);

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<Order[]>(INITIAL_MOCK_ORDERS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("bd_ecom_orders");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setOrders(parsed);
        }
      }
    } catch {
      // fallback
    }
  }, []);

  const saveOrders = (updated: Order[]) => {
    setOrders(updated);
    try {
      localStorage.setItem("bd_ecom_orders", JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const placeOrder = (input: PlaceOrderInput): Order => {
    const isOnline = input.paymentMethod !== "cod";
    const initialStatus: OrderStatus = isOnline ? "Confirmed" : "Pending Confirmation";
    const initialPaymentStatus: PaymentStatus = isOnline ? "completed" : "pending";
    const nowIso = new Date().toISOString();
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `ORD-${Date.now().toString().slice(-4)}${randomSuffix}`;

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail,
      address: input.address,
      items: input.items,
      subtotal: input.subtotal,
      deliveryCharge: input.deliveryCharge,
      discount: input.discount,
      couponCode: input.couponCode,
      grandTotal: input.grandTotal,
      paymentMethod: input.paymentMethod,
      paymentStatus: initialPaymentStatus,
      orderStatus: initialStatus,
      createdAt: nowIso,
      timeline: [
        {
          status: initialStatus,
          timestamp: nowIso,
          note: isOnline
            ? `Online payment via ${input.paymentMethod.toUpperCase()} confirmed.`
            : "Cash on Delivery order recorded. Pending phone verification.",
        },
      ],
    };

    const updated = [newOrder, ...orders];
    saveOrders(updated);
    return newOrder;
  };

  const updateOrderStatus = (
    orderId: string,
    newStatus: OrderStatus,
    note?: string,
    courierInfo?: { name: string; consignmentId: string; trackingUrl: string }
  ) => {
    const updated = orders.map((order) => {
      if (order.id === orderId || order.orderNumber === orderId) {
        const newTimeline = [
          ...order.timeline,
          {
            status: newStatus,
            timestamp: new Date().toISOString(),
            note: note || `Status updated to ${newStatus}`,
          },
        ];

        return {
          ...order,
          orderStatus: newStatus,
          courierName: courierInfo?.name || order.courierName,
          courierConsignmentId: courierInfo?.consignmentId || order.courierConsignmentId,
          courierTrackingUrl: courierInfo?.trackingUrl || order.courierTrackingUrl,
          timeline: newTimeline,
        };
      }
      return order;
    });

    saveOrders(updated);
  };

  const getOrderById = (id: string): Order | undefined => {
    return orders.find((o) => o.id === id || o.orderNumber === id);
  };

  const getOrderByNumber = (orderNumber: string): Order | undefined => {
    return orders.find((o) => o.orderNumber.toLowerCase() === orderNumber.toLowerCase().trim());
  };

  const searchOrders = (query: string): Order[] => {
    const q = query.toLowerCase().trim();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerPhone.includes(q) ||
        o.customerName.toLowerCase().includes(q)
    );
  };

  return (
    <OrderContext.Provider
      value={{
        orders,
        placeOrder,
        updateOrderStatus,
        getOrderById,
        getOrderByNumber,
        searchOrders,
      }}
    >
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) {
    throw new Error("useOrders must be used within an OrderProvider");
  }
  return context;
}
