import { Product, Coupon } from "@/types";

export const MOCK_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    slug: "samsung-galaxy-s24-ultra-5g",
    nameEn: "Samsung Galaxy S24 Ultra 5G (Official)",
    nameBn: "স্যামসাং গ্যালাক্সি এস২৪ আল্ট্রা ৫জি (অফিসিয়াল)",
    categoryEn: "Smartphones & Tablets",
    categoryBn: "স্মার্টফোন ও ট্যাবলেট",
    brand: "Samsung",
    descriptionEn: "Galaxy S24 Ultra featuring Titanium Frame, 200MP Quad Telephoto Camera with AI Nightography, Snapdragon 8 Gen 3 for Galaxy, and integrated S-Pen. 1-Year Official Warranty in Bangladesh.",
    descriptionBn: "টাইটানিয়াম ফ্রেম, ২০০ মেগাপিক্সেল কোয়াড ক্যামেরা, এআই নাইটোগ্রাফি এবং স্ন্যাপড্রাগন ৮ জেন ৩ প্রসেসর সমৃদ্ধ স্যামসাং গ্যালাক্সি এস২৪ আল্ট্রা। বাংলাদেশে ১ বছরের অফিসিয়াল ওয়ারেন্টি সহ।",
    regularPrice: 185000,
    sellingPrice: 172999,
    discountPercent: 6,
    images: [
      "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80",
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 42,
    featured: true,
    flashSale: true,
    flashSaleClaimed: 78,
    variants: [
      { id: "var-1-1", sku: "SM-S928-TITAN-GRAY-256", color: "Titanium Gray", storage: "256GB / 12GB RAM", regularPrice: 185000, sellingPrice: 172999, stock: 8 },
      { id: "var-1-2", sku: "SM-S928-TITAN-BLACK-512", color: "Titanium Black", storage: "512GB / 12GB RAM", regularPrice: 205000, sellingPrice: 194999, stock: 4 },
      { id: "var-1-3", sku: "SM-S928-TITAN-VIOLET-256", color: "Titanium Violet", storage: "256GB / 12GB RAM", regularPrice: 185000, sellingPrice: 172999, stock: 3 },
    ],
    reviews: [
      { id: "rev-1", author: "Kazi Rafiqul", rating: 5, date: "2026-11-10", comment: "Outstanding phone! Received within 24 hours in Dhanmondi. 100% genuine sealed box with BTRC sticker.", verifiedPurchase: true },
      { id: "rev-2", author: "Tamanna Ahmed", rating: 5, date: "2026-11-05", comment: "Camera zoom quality is unreal for moon and concert shots. bKash payment cashback also received.", verifiedPurchase: true }
    ]
  },
  {
    id: "prod-2",
    slug: "sony-wh1000xm5-wireless-noise-cancelling-headphones",
    nameEn: "Sony WH-1000XM5 Wireless ANC Headphones",
    nameBn: "সোনি ডব্লিউএইচ-১০০০এক্সএম৫ ওয়্যারলেস নয়েজ ক্যানসেলিং হেডফোন",
    categoryEn: "Audio & Accessories",
    categoryBn: "অডিও ও হেডফোন",
    brand: "Sony",
    descriptionEn: "Industry-leading noise cancellation with two processors and 8 microphones. Up to 30-hour battery life with quick charging. Premium sound with Hi-Res Audio wireless.",
    descriptionBn: "৮টি মাইক্রোফোন এবং দুটি ডেডিকেটেড প্রসেসর যুক্ত শীর্ষস্থানীয় নয়েজ ক্যানসেলিং হেডফোন। ৩০ ঘণ্টার অসাধারণ ব্যাটারি ব্যাকআপ ও হাই-রেস অডিও সাপোর্ট।",
    regularPrice: 42000,
    sellingPrice: 36990,
    discountPercent: 12,
    images: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1484704849700-f032a568e944?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.8,
    reviewCount: 31,
    featured: true,
    flashSale: true,
    flashSaleClaimed: 85,
    variants: [
      { id: "var-2-1", sku: "SONY-XM5-BLK", color: "Midnight Black", regularPrice: 42000, sellingPrice: 36990, stock: 12 },
      { id: "var-2-2", sku: "SONY-XM5-SLV", color: "Silver White", regularPrice: 42000, sellingPrice: 36990, stock: 5 },
      { id: "var-2-3", sku: "SONY-XM5-BLU", color: "Smoky Blue", regularPrice: 44000, sellingPrice: 38500, stock: 2 }
    ],
    reviews: [
      { id: "rev-3", author: "Zubair Hossain", rating: 5, date: "2026-11-12", comment: "The noise cancellation in Dhaka traffic is a lifesaver. Comfortable for 6+ hours daily.", verifiedPurchase: true }
    ]
  },
  {
    id: "prod-3",
    slug: "mens-premium-semi-fitted-cotton-panjabi",
    nameEn: "Men's Premium Cotton Festive Panjabi",
    nameBn: "পুরুষদের প্রিমিয়াম সুতি ফেস্টিভ পাঞ্জাবি",
    categoryEn: "Fashion & Lifestyle",
    categoryBn: "ফ্যাশন ও লাইফস্টাইল",
    brand: "Heritage Craft",
    descriptionEn: "Crafted from 100% long-staple combed cotton with elegant collar and placket hand embroidery. Breathable, comfortable, and tailored for Bangladeshi climate and occasions.",
    descriptionBn: "১০০% প্রিমিয়াম সুতি কাপড়ে তৈরি আরামদায়ক সেমি-ফিটেড পাঞ্জাবি। কলার এবং প্লেকেটে দৃষ্টিনন্দন সুক্ষ্ম হাতের কাজ। প্রতিটি উৎসব ও অনুষ্ঠানের জন্য সেরা পছন্দ।",
    regularPrice: 3850,
    sellingPrice: 2890,
    discountPercent: 25,
    images: [
      "https://images.unsplash.com/photo-1597983073493-88cd35cf93b0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.7,
    reviewCount: 56,
    featured: true,
    variants: [
      { id: "var-3-1", sku: "PANJ-NAVY-M", color: "Navy Blue", size: "M (40)", regularPrice: 3850, sellingPrice: 2890, stock: 15 },
      { id: "var-3-2", sku: "PANJ-NAVY-L", color: "Navy Blue", size: "L (42)", regularPrice: 3850, sellingPrice: 2890, stock: 10 },
      { id: "var-3-3", sku: "PANJ-NAVY-XL", color: "Navy Blue", size: "XL (44)", regularPrice: 3850, sellingPrice: 2890, stock: 6 },
      { id: "var-3-4", sku: "PANJ-MAROON-M", color: "Deep Maroon", size: "M (40)", regularPrice: 3850, sellingPrice: 2890, stock: 8 },
      { id: "var-3-5", sku: "PANJ-MAROON-L", color: "Deep Maroon", size: "L (42)", regularPrice: 3850, sellingPrice: 2890, stock: 4 }
    ],
    reviews: [
      { id: "rev-4", author: "Mahmudul Hasan", rating: 5, date: "2026-11-15", comment: "Fitting is perfect according to size chart. Cloth quality feels luxurious.", verifiedPurchase: true }
    ]
  },
  {
    id: "prod-4",
    slug: "traditional-dhakai-handloom-jamdani-saree",
    nameEn: "Traditional Dhakai Handloom Jamdani Saree (84 Count)",
    nameBn: "ঐতিহ্যবাহী ঢাকাই তাঁতের জামদানি শাড়ি (৮৪ কাউন্ট)",
    categoryEn: "Women's Fashion",
    categoryBn: "মেয়েদের ফ্যাশন",
    brand: "Dhakai Weaves",
    descriptionEn: "Authentic 84-count pure cotton Jamdani saree, handwoven by master artisans in Narayanganj. Features traditional floral motifs and Zari border work. Matching blouse piece included.",
    descriptionBn: "নারায়ণগঞ্জের রূপগঞ্জের ঐতিহ্যবাহী তাঁতিদের হাতে বোনা খাঁটি সুতি জামদানি শাড়ি। চমৎকার ফুলের নকশা ও নিখুঁত জরির কাজ সমৃদ্ধ। ব্লাউজ পিস অন্তর্ভুক্ত।",
    regularPrice: 12500,
    sellingPrice: 9800,
    discountPercent: 21,
    images: [
      "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 38,
    featured: true,
    variants: [
      { id: "var-4-1", sku: "JAM-RED-GLD", color: "Crimson Red & Gold", regularPrice: 12500, sellingPrice: 9800, stock: 4 },
      { id: "var-4-2", sku: "JAM-ROYAL-BLU", color: "Royal Blue & Silver", regularPrice: 12500, sellingPrice: 9800, stock: 3 },
      { id: "var-4-3", sku: "JAM-EMERALD", color: "Emerald Green", regularPrice: 12500, sellingPrice: 9800, stock: 2 }
    ],
    reviews: [
      { id: "rev-5", author: "Nusrat Jahan", rating: 5, date: "2026-11-08", comment: "Breathtakingly gorgeous saree. Exactly like the photo. Shipped safely in a wooden box.", verifiedPurchase: true }
    ]
  },
  {
    id: "prod-5",
    slug: "anker-65w-gan-fast-charger-3port",
    nameEn: "Anker 65W GaN III Fast Charger (3-Port)",
    nameBn: "অ্যাঙ্কার ৬৫ ওয়াট গ্যান ফাস্ট চার্জার (৩-পোর্ট)",
    categoryEn: "Electronics & Gadgets",
    categoryBn: "ইলেকট্রনিক্স ও গ্যাজেটস",
    brand: "Anker",
    descriptionEn: "Ultra-compact 65W high-speed charger with 2 USB-C and 1 USB-A port. Powers MacBook Pro, iPhone, Samsung, and laptops simultaneously with dynamic power distribution and heat control.",
    descriptionBn: "অত্যাধুনিক গ্যালিয়াম নাইট্রাইড প্রযুক্তির ৬৫ ওয়াট ফাস্ট চার্জার। একসাথে ম্যাকবুক, ল্যাপটপ এবং মোবাইল ফোন সুপার ফাস্ট চার্জ করার সুবিধা। ওভারহিটিং প্রটেকশন সমৃদ্ধ।",
    regularPrice: 4800,
    sellingPrice: 3850,
    discountPercent: 20,
    images: [
      "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.8,
    reviewCount: 74,
    variants: [
      { id: "var-5-1", sku: "ANK-65W-BLK", color: "Matte Black", regularPrice: 4800, sellingPrice: 3850, stock: 25 },
      { id: "var-5-2", sku: "ANK-65W-WHT", color: "Glacier White", regularPrice: 4800, sellingPrice: 3850, stock: 18 }
    ],
    reviews: [
      { id: "rev-6", author: "Saiful Islam", rating: 5, date: "2026-11-14", comment: "Charges my Dell XPS and Samsung S23 at full speed. Compact and runs cool.", verifiedPurchase: true }
    ]
  },
  {
    id: "prod-6",
    slug: "keychron-k2-pro-wireless-mechanical-keyboard",
    nameEn: "Keychron K2 Pro QMK Wireless Mechanical Keyboard",
    nameBn: "কিক্রন কে২ প্রো ওয়্যারলেস মেকানিক্যাল কিবোর্ড",
    categoryEn: "Computers & Gaming",
    categoryBn: "কম্পিউটার ও গেমিং",
    brand: "Keychron",
    descriptionEn: "75% compact wireless mechanical keyboard with QMK/VIA programmable keys, hot-swappable switches, sound-absorbing foam, and RGB backlighting. Bluetooth 5.1 and Type-C wired.",
    descriptionBn: "প্রোগ্রামেবল কিযুক্ত ৭৫% কমপ্যাক্ট মেকানিক্যাল কিবোর্ড। হট-সোয়াপ্যাবল সুইচ এবং ব্লুটুথ ও টাইপ-সি ডুয়েল মোড সাপোর্ট। উইন্ডোজ ও ম্যাক উভয়েই ব্যবহারযোগ্য।",
    regularPrice: 12500,
    sellingPrice: 10499,
    discountPercent: 16,
    images: [
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 29,
    variants: [
      { id: "var-6-1", sku: "K2PRO-RED-RGB", color: "RGB Backlight", storage: "Red Switch (Linear/Silent)", regularPrice: 12500, sellingPrice: 10499, stock: 9 },
      { id: "var-6-2", sku: "K2PRO-BRN-RGB", color: "RGB Backlight", storage: "Brown Switch (Tactile)", regularPrice: 12500, sellingPrice: 10499, stock: 7 },
      { id: "var-6-3", sku: "K2PRO-BLU-RGB", color: "RGB Backlight", storage: "Blue Switch (Clicky)", regularPrice: 12500, sellingPrice: 10499, stock: 5 }
    ]
  },
  {
    id: "prod-7",
    slug: "philips-daily-collection-1-8l-electric-kettle",
    nameEn: "Philips 1.8L Stainless Steel Electric Kettle",
    nameBn: "ফিলিপস ১.৮ লিটার স্টেইনলেস স্টিল ইলেকট্রিক কেটলি",
    categoryEn: "Home & Kitchen",
    categoryBn: "হোম ও কিচেন",
    brand: "Philips",
    descriptionEn: "Durable food-grade stainless steel body with 1800W rapid boil element, auto shut-off, boil-dry safety protection, and 360-degree cordless pirouette base.",
    descriptionBn: "১৮০০ ওয়াট দ্রুত পানি ফুটানোর সুবিধাযুক্ত ফুড-গ্রেড স্টেইনলেস স্টিল ইলেকট্রিক কেটলি। পানি শুকিয়ে যাওয়া রোধে অটো-কাট সুরক্ষা ব্যবস্থা। ১ বছরের ওয়ারেন্টি।",
    regularPrice: 3200,
    sellingPrice: 2490,
    discountPercent: 22,
    images: [
      "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.6,
    reviewCount: 45,
    variants: [
      { id: "var-7-1", sku: "PH-KET-SILVER", color: "Brushed Steel", regularPrice: 3200, sellingPrice: 2490, stock: 20 },
      { id: "var-7-2", sku: "PH-KET-BLACK", color: "Matte Black Coating", regularPrice: 3400, sellingPrice: 2650, stock: 14 }
    ]
  },
  {
    id: "prod-8",
    slug: "hazaribagh-pure-cowhide-leather-formal-bifold-wallet",
    nameEn: "Pure Full-Grain Leather RFID Bifold Wallet",
    nameBn: "খাঁটি ফুল-গ্রেইন লেদার আরএফআইডি ওয়ালেট",
    categoryEn: "Leather Goods",
    categoryBn: "লেদার ও ফ্যাশন এক্সেসরিজ",
    brand: "Bengal Craft",
    descriptionEn: "Handcrafted from 100% genuine vegetable-tanned Bangladeshi cowhide leather. Includes RFID-blocking protection, 8 card slots, dual cash compartments, and gift box packaging.",
    descriptionBn: "১০০% খাঁটি বাংলাদেশি গরুর চামড়ায় হাতে তৈরি প্রিমিয়াম ওয়ালেট। আরএফআইডি প্রটেকশন সহ ৮টি কার্ড স্লট ও দুটি টাকা রাখার কম্পার্টমেন্ট।",
    regularPrice: 1800,
    sellingPrice: 1350,
    discountPercent: 25,
    images: [
      "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.7,
    reviewCount: 62,
    variants: [
      { id: "var-8-1", sku: "WAL-BRN", color: "Vintage Tan Brown", regularPrice: 1800, sellingPrice: 1350, stock: 30 },
      { id: "var-8-2", sku: "WAL-BLK", color: "Classic Pitch Black", regularPrice: 1800, sellingPrice: 1350, stock: 22 }
    ]
  }
];

export const MOCK_COUPONS: Coupon[] = [
  {
    code: "WELCOME200",
    type: "fixed",
    value: 200,
    minSpend: 1500,
    expiryDate: "2026-12-31",
    active: true,
    descriptionEn: "৳200 OFF on your first purchase above ৳1,500",
    descriptionBn: "১,৫০০ টাকার অধিক অর্ডারে ২০০ টাকা নিশ্চিত ছাড়"
  },
  {
    code: "EID10",
    type: "percentage",
    value: 10,
    minSpend: 3000,
    maxDiscount: 500,
    expiryDate: "2026-12-31",
    active: true,
    descriptionEn: "10% OFF up to ৳500 on orders above ৳3,000",
    descriptionBn: "৩,০০০ টাকার অধিক অর্ডারে ১০% ছাড় (সর্বোচ্চ ৫০০ টাকা)"
  },
  {
    code: "FREESHIP",
    type: "free_shipping",
    value: 0,
    minSpend: 2500,
    expiryDate: "2026-12-31",
    active: true,
    descriptionEn: "Free Nationwide Delivery on orders above ৳2,500",
    descriptionBn: "২,৫০০ টাকার অধিক অর্ডারে ফ্রি ডেলিভারি"
  }
];

export const CATEGORIES = [
  { id: "smartphones", nameEn: "Smartphones & Tablets", nameBn: "স্মার্টফোন ও ট্যাবলেট", icon: "Smartphone", count: 24 },
  { id: "audio", nameEn: "Audio & Gadgets", nameBn: "অডিও ও গ্যাজেটস", icon: "Headphones", count: 48 },
  { id: "mens-fashion", nameEn: "Men's Fashion", nameBn: "পুরুষদের ফ্যাশন", icon: "Shirt", count: 85 },
  { id: "womens-fashion", nameEn: "Women's Fashion", nameBn: "মেয়েদের ফ্যাশন", icon: "ShoppingBag", count: 92 },
  { id: "computers", nameEn: "Computers & Gaming", nameBn: "কম্পিউটার ও গেমিং", icon: "Laptop", count: 36 },
  { id: "home-kitchen", nameEn: "Home & Kitchen", nameBn: "হোম ও কিচেন", icon: "Coffee", count: 54 },
  { id: "leather", nameEn: "Leather Goods", nameBn: "লেদার এক্সেসরিজ", icon: "Briefcase", count: 30 },
];
