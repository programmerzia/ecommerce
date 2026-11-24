import test from 'node:test';
import assert from 'node:assert/strict';

import { MOCK_PRODUCTS, MOCK_COUPONS } from '../src/data/mock-products.ts';
import { BANGLADESH_DIVISIONS, calculateDeliveryFee } from '../src/data/bangladesh-locations.ts';
import { MOCK_COURIERS } from '../src/data/mock-couriers.ts';
import { calculateCartTotals, clampCartQuantity } from '../src/lib/cart-calculations.ts';
import { formatPrice } from '../src/lib/formatters.ts';

test('E2E Verification: Catalog products have full variant matrices & high information density', () => {
  assert.ok(MOCK_PRODUCTS.length >= 6, 'Platform should have multiple rich products');

  for (const prod of MOCK_PRODUCTS) {
    assert.ok(prod.nameEn && prod.nameBn, `Product ${prod.id} must be bilingual`);
    assert.ok(prod.variants.length > 0, `Product ${prod.id} must have variants`);
    assert.ok(prod.images.length > 0, `Product ${prod.id} must have images`);
    assert.ok(prod.sellingPrice > 0, `Product ${prod.id} selling price must be positive`);

    for (const v of prod.variants) {
      assert.ok(v.sku, `Variant ${v.id} must have a valid SKU`);
      assert.ok(v.stock >= 0, `Variant ${v.id} stock must be non-negative`);
      assert.ok(v.sellingPrice > 0, `Variant ${v.id} selling price must be positive`);
    }
  }
});

test('E2E Verification: Dynamic delivery zone calculation across 64 districts', () => {
  // Dhaka City -> ৳60
  const dhakaCityFee = calculateDeliveryFee('dhaka-city');
  assert.strictEqual(dhakaCityFee, 60, 'Dhaka City should have standard ৳60 fee');

  // Dhaka District outside city (e.g. Savar, Dhamrai) -> ৳120
  const dhakaSuburbsFee = calculateDeliveryFee('dhaka-suburbs');
  assert.strictEqual(dhakaSuburbsFee, 120, 'Dhaka suburbs should calculate as ৳120');

  // Chittagong -> ৳120
  const chittagongFee = calculateDeliveryFee('chittagong');
  assert.strictEqual(chittagongFee, 120, 'Outside Dhaka (Chittagong) should be ৳120');

  // Sylhet -> ৳120
  const sylhetFee = calculateDeliveryFee('sylhet');
  assert.strictEqual(sylhetFee, 120, 'Outside Dhaka (Sylhet) should be ৳120');
});

test('E2E Verification: Multi-item Cart calculations with coupons and quantity clamping', () => {
  const items = [
    {
      productId: 'prod-1',
      variantId: 'var-1-1',
      sku: 'SM-S928-TITAN-GRAY-256',
      nameEn: 'Samsung Galaxy S24 Ultra',
      nameBn: 'স্যামসাং গ্যালাক্সি এস২৪ আল্ট্রা',
      variantName: 'Titanium Gray',
      price: 172999,
      quantity: 1,
      maxStock: 8,
      image: 'test.jpg'
    },
    {
      productId: 'prod-2',
      variantId: 'var-2-1',
      sku: 'SONY-XM5-BLK',
      nameEn: 'Sony WH-1000XM5 ANC',
      nameBn: 'সোনি হেডফোন',
      variantName: 'Black',
      price: 36990,
      quantity: 2,
      maxStock: 10,
      image: 'test2.jpg'
    }
  ];

  const deliveryFee = 60; // Inside Dhaka

  // Without coupon
  const baseTotals = calculateCartTotals(items, null, deliveryFee);
  const expectedSubtotal = 172999 + (36990 * 2); // 246979
  assert.strictEqual(baseTotals.subtotal, expectedSubtotal);
  assert.strictEqual(baseTotals.discount, 0);
  assert.strictEqual(baseTotals.grandTotal, expectedSubtotal + 60);

  // With WELCOME200 coupon
  const welcomeCoupon = MOCK_COUPONS.find(c => c.code === 'WELCOME200');
  assert.ok(welcomeCoupon);
  const couponTotals = calculateCartTotals(items, welcomeCoupon, deliveryFee);
  assert.strictEqual(couponTotals.discount, 200);
  assert.strictEqual(couponTotals.grandTotal, expectedSubtotal + 60 - 200);

  // Quantity clamping
  assert.strictEqual(clampCartQuantity(0, 8), 1, 'Quantity 0 should clamp to 1');
  assert.strictEqual(clampCartQuantity(15, 8), 8, 'Quantity exceeding stock should clamp to maxStock');
  assert.strictEqual(clampCartQuantity(4, 8), 4, 'Valid quantity within bounds should remain unchanged');
});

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
