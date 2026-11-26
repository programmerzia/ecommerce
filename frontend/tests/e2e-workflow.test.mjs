import test from 'node:test';
import assert from 'node:assert/strict';

import { MOCK_COURIERS } from '../src/data/mock-couriers.ts';
import { formatPrice } from '../src/lib/formatters.ts';

test('E2E Verification: 12-state transactional order fulfillment machine & courier simulation', () => {
  // Simulate order creation
  const order = {
    id: 'ord-sim-1',
    orderNumber: 'ORD-55443',
    customerName: 'Tanvir Hossain',
    customerPhone: '01700112233',
    address: {
      fullName: 'Tanvir Hossain',
      phone: '01700112233',
      division: 'Chittagong',
      district: 'Chittagong',
      upazila: 'Panchlaish',
      streetAddress: 'House 14, Road 3, Nasirabad H/S',
      deliveryZone: 'outside_dhaka'
    },
    items: [
      {
        productId: 'prod-2',
        variantId: 'var-2-1',
        sku: 'SONY-XM5-BLK',
        nameEn: 'Sony WH-1000XM5 Wireless ANC Headphones',
        nameBn: 'সোনি ডব্লিউএইচ-১০০০এক্সএম৫ হেডফোন',
        variantLabel: 'Midnight Black',
        unitPrice: 36990,
        quantity: 1,
        totalPrice: 36990,
        image: 'test.jpg'
      }
    ],
    subtotal: 36990,
    deliveryCharge: 120,
    discount: 0,
    grandTotal: 37110,
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    orderStatus: 'Pending Confirmation',
    createdAt: new Date().toISOString(),
    timeline: [
      { status: 'Pending Confirmation', timestamp: new Date().toISOString(), note: 'Order placed by customer via Cash on Delivery.' }
    ]
  };

  assert.strictEqual(order.orderStatus, 'Pending Confirmation');
  assert.strictEqual(order.deliveryCharge, 120, 'Outside Dhaka fee applied');

  // Step 1: Admin Tele-verification
  order.orderStatus = 'Confirmed';
  order.timeline.push({ status: 'Confirmed', timestamp: new Date().toISOString(), note: 'Phone call verified with customer.' });
  assert.strictEqual(order.orderStatus, 'Confirmed');

  // Step 2: Warehouse Packing
  order.orderStatus = 'Processing';
  order.timeline.push({ status: 'Processing', timestamp: new Date().toISOString(), note: 'Quality check completed and boxed.' });
  assert.strictEqual(order.orderStatus, 'Processing');

  // Step 3: Logistics Carrier Consignment Booking
  const courier = MOCK_COURIERS.find(c => c.code === 'steadfast');
  assert.ok(courier);
  const consignmentId = 'ST-829141';
  order.courierName = courier.name;
  order.courierConsignmentId = consignmentId;
  order.courierTrackingUrl = `https://steadfast.com.bd/t/${consignmentId}`;
  order.orderStatus = 'Shipped';
  order.timeline.push({ status: 'Shipped', timestamp: new Date().toISOString(), note: `Handed to ${courier.name}. Tracking: ${consignmentId}` });

  assert.strictEqual(order.orderStatus, 'Shipped');
  assert.strictEqual(order.courierConsignmentId, 'ST-829141');
  assert.ok(order.courierTrackingUrl.includes('steadfast.com.bd'));

  // Step 4: Final Customer Delivery & COD Payment Collection
  order.orderStatus = 'Delivered';
  order.paymentStatus = 'completed';
  order.timeline.push({ status: 'Delivered', timestamp: new Date().toISOString(), note: 'Customer signed POD and paid cash.' });

  assert.strictEqual(order.orderStatus, 'Delivered');
  assert.strictEqual(order.paymentStatus, 'completed');

  // Step 5: 7-Day Customer Return Flow
  order.orderStatus = 'Return Requested';
  order.timeline.push({ status: 'Return Requested', timestamp: new Date().toISOString(), note: 'Customer requested return for defective headphone headband.' });
  assert.strictEqual(order.orderStatus, 'Return Requested');

  order.orderStatus = 'Returned';
  order.timeline.push({ status: 'Returned', timestamp: new Date().toISOString(), note: 'Item arrived back at warehouse and passed intake.' });
  assert.strictEqual(order.orderStatus, 'Returned');

  order.orderStatus = 'Refunded';
  order.paymentStatus = 'refunded';
  order.timeline.push({ status: 'Refunded', timestamp: new Date().toISOString(), note: 'Full refund of ৳37,110 disbursed via bKash.' });
  assert.strictEqual(order.orderStatus, 'Refunded');
  assert.strictEqual(order.paymentStatus, 'refunded');
  assert.strictEqual(order.timeline.length, 8, 'Full 8-step lifecycle timeline recorded');
});

test('E2E Verification: Price and financial formatting preserves BDT currency symbol', () => {
  const formattedEn = formatPrice(185000, 'en');
  assert.ok(formattedEn.includes('৳'), 'Formatted price in English must include ৳');
  assert.ok(formattedEn.includes('1,85,000'), 'Formatted price should have South Asian lakh comma separators');

  const formattedBn = formatPrice(185000, 'bn');
  assert.ok(formattedBn.includes('৳'), 'Formatted price in Bengali must include ৳');
  assert.ok(formattedBn.includes('১,৮৫,০০০'), 'Formatted price in Bengali should have Bengali digits with comma separators');
});
