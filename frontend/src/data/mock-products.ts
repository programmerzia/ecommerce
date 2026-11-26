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
  },
  {
    id: "prod-9",
    slug: "apple-iphone-15-pro-max-official-bd",
    nameEn: "Apple iPhone 15 Pro Max (256GB Natural Titanium)",
    nameBn: "অ্যাপল আইফোন ১৫ প্রো ম্যাক্স (২৫৬জিবি)",
    categoryEn: "Smartphones & Tablets",
    categoryBn: "স্মার্টফোন ও গ্যাজেট",
    brand: "Apple",
    descriptionEn: "Aerospace-grade titanium design, A17 Pro chip, 5x Telephoto camera, USB-C 10Gbps transfer, and 1-Year Official Apple Care Bangladesh Warranty.",
    descriptionBn: "টাইটানিয়াম বডি, এ১৭ প্রো চিপ, ৫এক্স টেলিফটো ক্যামেরা ও অফিসিয়াল ওয়ারেন্টি সহ।",
    regularPrice: 189999,
    sellingPrice: 169500,
    discountPercent: 11,
    images: [
      "https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 214,
    featured: true,
    flashSale: true,
    flashSaleClaimed: 82,
    variants: [
      { id: "var-9-1", sku: "IP15PM-256-TI", color: "Natural Titanium", storage: "256GB", regularPrice: 189999, sellingPrice: 169500, stock: 12 },
      { id: "var-9-2", sku: "IP15PM-512-BLK", color: "Black Titanium", storage: "512GB", regularPrice: 219999, sellingPrice: 196000, stock: 7 }
    ]
  },
  {
    id: "prod-10",
    slug: "xiaomi-redmi-note-13-pro-5g-official",
    nameEn: "Xiaomi Redmi Note 13 Pro 5G (8GB/256GB)",
    nameBn: "শাওমি রেডমি নোট ১৩ প্রো ৫জি",
    categoryEn: "Smartphones & Tablets",
    categoryBn: "স্মার্টফোন ও গ্যাজেট",
    brand: "Xiaomi",
    descriptionEn: "200MP OIS camera, 1.5K 120Hz AMOLED curved display, Snapdragon 7s Gen 2 processor, and 67W turbo charging in the box.",
    descriptionBn: "২০০ মেগাপিক্সেল ওআইএস ক্যামেরা, ১২০হার্জ অ্যামোলেড ডিসপ্লে ও ৬৭ ওয়াট টার্বো চার্জার।",
    regularPrice: 39999,
    sellingPrice: 34490,
    discountPercent: 14,
    images: [
      "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.7,
    reviewCount: 168,
    featured: true,
    variants: [
      { id: "var-10-1", sku: "RN13P-256-PUR", color: "Aurora Purple", storage: "256GB", regularPrice: 39999, sellingPrice: 34490, stock: 28 },
      { id: "var-10-2", sku: "RN13P-256-BLK", color: "Midnight Black", storage: "256GB", regularPrice: 39999, sellingPrice: 34490, stock: 19 }
    ]
  },
  {
    id: "prod-11",
    slug: "anker-soundcore-liberty-4-nc-earbuds",
    nameEn: "Anker Soundcore Liberty 4 NC Wireless Earbuds",
    nameBn: "অ্যাংকার সাউন্ডকোর লিবার্টি ৪ এনসি ইয়ারবাডস",
    categoryEn: "Audio & Accessories",
    categoryBn: "অডিও ও হেডফোন",
    brand: "Anker",
    descriptionEn: "98.5% noise reduction Adaptive ANC 2.0, Hi-Res LDAC audio, 50-hour total battery life with wireless charging, and IPX4 water resistance.",
    descriptionBn: "৯৮.৫% নয়েজ ক্যান্সেলেশন, হাই-রেজ অডিও ও ৫০ ঘণ্টা ব্যাটারি ব্যাকআপ।",
    regularPrice: 11500,
    sellingPrice: 8950,
    discountPercent: 22,
    images: [
      "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.8,
    reviewCount: 310,
    featured: true,
    flashSale: true,
    flashSaleClaimed: 76,
    variants: [
      { id: "var-11-1", sku: "ANK-L4NC-BLK", color: "Velvet Black", regularPrice: 11500, sellingPrice: 8950, stock: 34 },
      { id: "var-11-2", sku: "ANK-L4NC-NAV", color: "Deep Navy", regularPrice: 11500, sellingPrice: 8950, stock: 16 }
    ]
  },
  {
    id: "prod-12",
    slug: "jbl-flip-6-waterproof-bluetooth-speaker",
    nameEn: "JBL Flip 6 Portable Waterproof Bluetooth Speaker",
    nameBn: "জেবিএল ফ্লিপ ৬ ওয়াটারপ্রুফ ব্লুটুথ স্পিকার",
    categoryEn: "Audio & Accessories",
    categoryBn: "অডিও ও হেডফোন",
    brand: "JBL",
    descriptionEn: "Bold JBL Original Pro Sound with 2-way speaker system, IP67 waterproof and dustproof rating, PartyBoost support, and 12 hours of playtime.",
    descriptionBn: "পাওয়ারফুল বেজ, আইপি৬৭ ওয়াটারপ্রুফ রেটিং ও ১২ ঘণ্টা মিউজিক প্লেটাইম।",
    regularPrice: 15500,
    sellingPrice: 12400,
    discountPercent: 20,
    images: [
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.8,
    reviewCount: 95,
    featured: true,
    variants: [
      { id: "var-12-1", sku: "JBL-F6-TEAL", color: "Ocean Teal", regularPrice: 15500, sellingPrice: 12400, stock: 18 },
      { id: "var-12-2", sku: "JBL-F6-BLK", color: "Squad Black", regularPrice: 15500, sellingPrice: 12400, stock: 25 }
    ]
  },
  {
    id: "prod-13",
    slug: "logitech-mx-master-3s-wireless-mouse",
    nameEn: "Logitech MX Master 3S Performance Wireless Mouse",
    nameBn: "লজিটেক এমএক্স মাস্টার ৩এস ওয়্যারলেস মাউস",
    categoryEn: "Computers & Gaming",
    categoryBn: "কম্পিউটার ও গেমিং",
    brand: "Logitech",
    descriptionEn: "8K DPI Any-Surface tracking (works on glass), MagSpeed electromagnetic scroll wheel, quiet clicks, and multi-device Flow connectivity.",
    descriptionBn: "৮০০০ ডিপিআই সেন্সর, ম্যাগস্পিড স্ক্রল হুইল ও সাইলেন্ট ক্লিক প্রযুক্তি।",
    regularPrice: 13500,
    sellingPrice: 11200,
    discountPercent: 17,
    images: [
      "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 142,
    featured: true,
    flashSale: true,
    flashSaleClaimed: 68,
    variants: [
      { id: "var-13-1", sku: "LOGI-MX3S-GRP", color: "Graphite", regularPrice: 13500, sellingPrice: 11200, stock: 22 },
      { id: "var-13-2", sku: "LOGI-MX3S-GRY", color: "Pale Gray", regularPrice: 13500, sellingPrice: 11200, stock: 10 }
    ]
  },
  {
    id: "prod-14",
    slug: "apple-macbook-air-m3-13-inch-256gb",
    nameEn: "Apple MacBook Air 13.6\" M3 Chip (8GB/256GB)",
    nameBn: "অ্যাপল ম্যাকবুক এয়ার এম৩ (২৫৬জিবি)",
    categoryEn: "Computers & Gaming",
    categoryBn: "কম্পিউটার ও গেমিং",
    brand: "Apple",
    descriptionEn: "Supercharged by the M3 chip, Liquid Retina display, up to 18 hours battery life, MagSafe 3 charging, and fanless silent aluminum chassis.",
    descriptionBn: "অ্যাপল এম৩ চিপ, লিকুইড রেটিনা ডিসপ্লে ও ১৮ ঘণ্টা ব্যাটারি লাইফ।",
    regularPrice: 148000,
    sellingPrice: 132500,
    discountPercent: 10,
    images: [
      "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 74,
    featured: true,
    variants: [
      { id: "var-14-1", sku: "MBA-M3-MID", color: "Midnight", storage: "256GB", regularPrice: 148000, sellingPrice: 132500, stock: 9 },
      { id: "var-14-2", sku: "MBA-M3-STR", color: "Starlight", storage: "256GB", regularPrice: 148000, sellingPrice: 132500, stock: 6 }
    ]
  },
  {
    id: "prod-15",
    slug: "aarong-slim-fit-handloom-cotton-shirt",
    nameEn: "Aarong Taaga Man Slim-Fit Handloom Cotton Shirt",
    nameBn: "আড়ং তাগা ম্যান স্লিম-ফিট কটন শার্ট",
    categoryEn: "Fashion & Lifestyle",
    categoryBn: "পুরুষদের ফ্যাশন",
    brand: "Aarong",
    descriptionEn: "Breathable 100% Bangladeshi woven cotton casual shirt tailored for humid weather. Features mother-of-pearl buttons and subtle textured weave.",
    descriptionBn: "গরমের জন্য উপযোগী ১০০% সুতি কাপড়ে তৈরি আধুনিক স্লিম-ফিট ক্যাজুয়াল শার্ট।",
    regularPrice: 2450,
    sellingPrice: 1990,
    discountPercent: 19,
    images: [
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.6,
    reviewCount: 83,
    featured: true,
    variants: [
      { id: "var-15-1", sku: "ARG-SHRT-M", size: "M", color: "Olive Sage", regularPrice: 2450, sellingPrice: 1990, stock: 25 },
      { id: "var-15-2", sku: "ARG-SHRT-L", size: "L", color: "Olive Sage", regularPrice: 2450, sellingPrice: 1990, stock: 20 }
    ]
  },
  {
    id: "prod-16",
    slug: "tangail-pure-katan-festive-silk-saree",
    nameEn: "Tangail Pure Katan Zari Border Festive Saree",
    nameBn: "টাঙ্গাইল পিওর কাতান জরি পাড় উৎসব শাড়ি",
    categoryEn: "Women's Fashion",
    categoryBn: "নারীদের ফ্যাশন",
    brand: "Tangail Tant",
    descriptionEn: "Handwoven Tangail Katan silk saree with intricate antique gold zari border and rich pallu. Comes with 1-meter matching running blouse piece.",
    descriptionBn: "হাতে বোনা টাঙ্গাইল কাতান সিল্ক শাড়ি ও ম্যাচিং ব্লাউজ পিস। বিয়ে ও উৎসবের জন্য সেরা।",
    regularPrice: 12500,
    sellingPrice: 9450,
    discountPercent: 24,
    images: [
      "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.8,
    reviewCount: 112,
    featured: true,
    flashSale: true,
    flashSaleClaimed: 71,
    variants: [
      { id: "var-16-1", sku: "TNG-KAT-MAR", color: "Royal Maroon", regularPrice: 12500, sellingPrice: 9450, stock: 15 },
      { id: "var-16-2", sku: "TNG-KAT-EMR", color: "Emerald Green", regularPrice: 12500, sellingPrice: 9450, stock: 12 }
    ]
  },
  {
    id: "prod-17",
    slug: "xiaomi-smart-air-purifier-4-compact",
    nameEn: "Xiaomi Smart Air Purifier 4 Compact (HEPA 13)",
    nameBn: "শাওমি স্মার্ট এয়ার পিউরিফায়ার ৪ কমপ্যাক্ট",
    categoryEn: "Home & Kitchen",
    categoryBn: "হোম ও কিচেন",
    brand: "Xiaomi",
    descriptionEn: "3-in-1 True HEPA filtration captures 99.97% of Dhaka dust, PM2.5 particles, and allergens. Whisper-quiet 20dB sleep mode with Mi Home Wi-Fi control.",
    descriptionBn: "ধুলোবালি ও অ্যালার্জি ৯৯.৯৭% দূর করে। স্মার্টফোন অ্যাপ দিয়ে নিয়ন্ত্রণযোগ্য।",
    regularPrice: 14500,
    sellingPrice: 11800,
    discountPercent: 19,
    images: [
      "https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.7,
    reviewCount: 64,
    featured: true,
    variants: [
      { id: "var-17-1", sku: "MI-AP4C-WHT", color: "Matte White", regularPrice: 14500, sellingPrice: 11800, stock: 18 }
    ]
  },
  {
    id: "prod-18",
    slug: "apple-watch-series-9-gps-45mm",
    nameEn: "Apple Watch Series 9 GPS 45mm (Midnight Aluminum)",
    nameBn: "অ্যাপল ওয়াচ সিরিজ ৯ (৪৫ মিমি)",
    categoryEn: "Smartphones & Tablets",
    categoryBn: "স্মার্টফোন ও গ্যাজেট",
    brand: "Apple",
    descriptionEn: "S9 SiP dual-core processor, Double Tap gesture, 2000-nit Always-On Retina display, Blood Oxygen & ECG health tracking, and crash detection.",
    descriptionBn: "ডাবল ট্যাপ ফিচার, ২০০০ নিট ডিসপ্লে ও ইসিজি হেলথ মনিটরিং।",
    regularPrice: 54000,
    sellingPrice: 46500,
    discountPercent: 14,
    images: [
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.9,
    reviewCount: 130,
    featured: true,
    variants: [
      { id: "var-18-1", sku: "AWS9-45-MID", color: "Midnight", regularPrice: 54000, sellingPrice: 46500, stock: 14 },
      { id: "var-18-2", sku: "AWS9-45-STR", color: "Starlight", regularPrice: 54000, sellingPrice: 46500, stock: 11 }
    ]
  },
  {
    id: "prod-19",
    slug: "bengal-craft-executive-leather-laptop-briefcase",
    nameEn: "Executive Full-Grain Leather 15.6\" Laptop Briefcase",
    nameBn: "অফিসিয়াল লেদার ল্যাপটপ ব্রিফকেস",
    categoryEn: "Leather Goods",
    categoryBn: "লেদার ও এক্সেসরিজ",
    brand: "Bengal Craft",
    descriptionEn: "Spacious padded laptop compartment up to 15.6 inches, YKK brass zippers, detachable leather shoulder strap, and water-resistant lining.",
    descriptionBn: "১৫.৬ ইঞ্চি ল্যাপটপ কম্পার্টমেন্ট, ওয়াইকেকে জিপার ও ১০০% আসল চামড়ার ব্যাগ।",
    regularPrice: 6800,
    sellingPrice: 5250,
    discountPercent: 23,
    images: [
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.8,
    reviewCount: 49,
    featured: true,
    variants: [
      { id: "var-19-1", sku: "BAG-BRN-15", color: "Chestnut Brown", regularPrice: 6800, sellingPrice: 5250, stock: 16 },
      { id: "var-19-2", sku: "BAG-BLK-15", color: "Espresso Black", regularPrice: 6800, sellingPrice: 5250, stock: 12 }
    ]
  },
  {
    id: "prod-20",
    slug: "philips-problend-750w-mixer-grinder",
    nameEn: "Philips ProBlend 750W Heavy-Duty Mixer Grinder (3 Jars)",
    nameBn: "ফিলিপস ৭৫০ ওয়াট মিক্সার গ্রাইন্ডার",
    categoryEn: "Home & Kitchen",
    categoryBn: "হোম ও কিচেন",
    brand: "Philips",
    descriptionEn: "Turbo 750W copper motor built for tough Bangladeshi spice grinding, 3 stainless steel leak-proof jars, and 2-Year Philips Official Warranty.",
    descriptionBn: "৭৫০ ওয়াট কপার মোটর ও ৩টি স্টেইনলেস স্টিল জার সহ অফিসিয়াল ওয়ারেন্টি।",
    regularPrice: 7900,
    sellingPrice: 6490,
    discountPercent: 18,
    images: [
      "https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=800&q=80"
    ],
    inStock: true,
    rating: 4.7,
    reviewCount: 158,
    featured: true,
    variants: [
      { id: "var-20-1", sku: "PH-MG-750", color: "Black & Steel", regularPrice: 7900, sellingPrice: 6490, stock: 26 }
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
