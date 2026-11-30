<?php

namespace App\Console\Demo;

/** The catalogue the demo store sells: categories, brands and products with bilingual text and BDT prices (taka). */
final class DemoCatalogData
{
    /** Top category slug => [name_en, name_bn, [sub slug => [name_en, name_bn]], blurb_en, blurb_bn]. */
    public const CATEGORIES = [
        'mobiles-tablets' => ['Mobiles & Tablets', 'মোবাইল ও ট্যাবলেট', [
            'smartphones' => ['Smartphones', 'স্মার্টফোন'], 'tablets' => ['Tablets', 'ট্যাবলেট'],
        ], 'Official warranty, original accessories in the box and fast delivery across Bangladesh.', 'অফিশিয়াল ওয়ারেন্টি, বক্সে আসল অ্যাক্সেসরিজ এবং সারাদেশে দ্রুত ডেলিভারি।'],
        'laptops-computers' => ['Laptops & Computers', 'ল্যাপটপ ও কম্পিউটার', [
            'laptops' => ['Laptops', 'ল্যাপটপ'], 'monitors' => ['Monitors', 'মনিটর'], 'computer-accessories' => ['Computer Accessories', 'কম্পিউটার অ্যাক্সেসরিজ'],
        ], 'Genuine products with brand warranty. Ideal for study, office and everyday work.', 'ব্র্যান্ড ওয়ারেন্টিসহ আসল পণ্য। পড়াশোনা, অফিস ও দৈনন্দিন কাজের জন্য আদর্শ।'],
        'audio-wearables' => ['Audio & Wearables', 'অডিও ও ওয়্যারেবল', [
            'earbuds-headphones' => ['Earbuds & Headphones', 'ইয়ারবাড ও হেডফোন'], 'speakers' => ['Speakers', 'স্পিকার'], 'smartwatches' => ['Smartwatches', 'স্মার্টওয়াচ'],
        ], 'Clear sound, long battery life and a design that suits your day.', 'পরিষ্কার সাউন্ড, দীর্ঘস্থায়ী ব্যাটারি এবং আপনার দিনের সঙ্গে মানানসই ডিজাইন।'],
        'tv-home-appliances' => ['Home Appliances', 'হোম অ্যাপ্লায়েন্স', [
            'kitchen-appliances' => ['Kitchen Appliances', 'কিচেন অ্যাপ্লায়েন্স'],
        ], 'Reliable appliances built for Bangladesh, with service support nearby.', 'বাংলাদেশের জন্য নির্ভরযোগ্য অ্যাপ্লায়েন্স, কাছাকাছি সার্ভিস সাপোর্টসহ।'],
        'mens-fashion' => ['Men\'s Fashion', 'পুরুষের ফ্যাশন', [
            'panjabi-shirts' => ['Shirts', 'শার্ট'], 'mens-footwear' => ['Footwear', 'জুতা'], 'mens-watches' => ['Watches', 'ঘড়ি'],
        ], 'Comfortable fabric, a clean fit and styles for every occasion.', 'আরামদায়ক কাপড়, সুন্দর ফিটিং এবং সব উপলক্ষের জন্য স্টাইল।'],
        'womens-fashion' => ['Women\'s Fashion', 'নারীর ফ্যাশন', [
            'dresses' => ['Dresses', 'ড্রেস'], 'tops' => ['Tops & Frocks', 'টপস ও ফ্রক'], 'bags' => ['Bags', 'ব্যাগ'],
        ], 'Traditional craft and modern cuts, chosen with care.', 'ঐতিহ্যবাহী কারুকাজ ও আধুনিক কাট, যত্ন করে বাছাই করা।'],
        'beauty-personal-care' => ['Beauty & Personal Care', 'বিউটি ও পার্সোনাল কেয়ার', [
            'skincare' => ['Skincare', 'স্কিনকেয়ার'], 'makeup' => ['Makeup', 'মেকআপ'], 'fragrance' => ['Fragrance', 'সুগন্ধি'],
        ], '100% authentic products, sealed and sourced from authorised distributors.', 'শতভাগ আসল পণ্য, সিল করা এবং অনুমোদিত ডিস্ট্রিবিউটর থেকে সংগৃহীত।'],
        'home-lifestyle' => ['Home & Lifestyle', 'হোম ও লাইফস্টাইল', [
            'furniture' => ['Furniture', 'আসবাবপত্র'], 'kitchenware' => ['Kitchenware', 'রান্নাঘরের সামগ্রী'], 'sports' => ['Sports', 'খেলাধুলা'],
        ], 'Practical things that make a home easier and nicer to live in.', 'ঘরকে আরও সহজ ও সুন্দর করার প্রয়োজনীয় জিনিস।'],
    ];

    /** name => name_bn */
    public const BRANDS = [
        'Samsung' => 'স্যামসাং', 'Xiaomi' => 'শাওমি', 'Walton' => 'ওয়ালটন', 'Realme' => 'রিয়েলমি', 'Lenovo' => 'লেনোভো', 'HP' => 'এইচপি',
        'Sony' => 'সনি', 'JBL' => 'জেবিএল', 'Aarong' => 'আড়ং', 'Bata' => 'বাটা', 'Nivea' => 'নিভিয়া', 'Philips' => 'ফিলিপস', 'Vivacom' => 'ভিভাকম',
    ];

    public const COLOURS = [
        'Black' => 'কালো', 'White' => 'সাদা', 'Blue' => 'নীল', 'Silver' => 'রূপালি', 'Green' => 'সবুজ', 'Red' => 'লাল', 'Grey' => 'ধূসর',
        'Navy' => 'নেভি', 'Maroon' => 'মেরুন', 'Pink' => 'গোলাপি', 'Gold' => 'সোনালি', 'Brown' => 'বাদামি', 'Cream' => 'ক্রিম', 'Olive' => 'জলপাই',
    ];

    /**
     * [sub slug, brand, name_en, name_bn, regular price (taka), discount %, options, flags]
     * options: attribute code => list of values, or value => price step (taka) added to the regular price.
     * flags: f featured, o out of stock, l low stock.
     *
     * @return list<array<int, mixed>>
     */
    public static function products(): array
    {
        return [
            ['smartphones', 'Samsung', 'Samsung Galaxy A15 4G', 'স্যামসাং গ্যালাক্সি এ১৫ ৪জি', 24999, 8, ['color' => ['Black', 'Blue'], 'storage' => ['128GB' => 0, '256GB' => 5000]], 'f'],
            ['smartphones', 'Samsung', 'Samsung Galaxy A55 5G', 'স্যামসাং গ্যালাক্সি এ৫৫ ৫জি', 54999, 6, ['color' => ['Navy', 'Silver'], 'storage' => ['128GB' => 0, '256GB' => 6000]], 'f'],
            ['smartphones', 'Samsung', 'Samsung Galaxy S24 FE', 'স্যামসাং গ্যালাক্সি এস২৪ এফই', 84999, 5, ['color' => ['Grey', 'Blue'], 'storage' => ['128GB' => 0, '256GB' => 8000]], ''],
            ['smartphones', 'Xiaomi', 'Xiaomi Redmi Note 13', 'শাওমি রেডমি নোট ১৩', 27999, 7, ['color' => ['Black', 'Green'], 'storage' => ['128GB' => 0, '256GB' => 4500]], 'f'],
            ['smartphones', 'Xiaomi', 'Xiaomi Redmi 13C', 'শাওমি রেডমি ১৩সি', 15999, 6, ['color' => ['Black', 'Blue']], ''],
            ['smartphones', 'Xiaomi', 'Xiaomi Poco X6 Pro', 'শাওমি পোকো এক্স৬ প্রো', 44999, 9, ['color' => ['Grey', 'Black'], 'storage' => ['256GB' => 0, '512GB' => 7000]], ''],
            ['smartphones', 'Realme', 'Realme C55', 'রিয়েলমি সি৫৫', 18999, 10, ['color' => ['Gold', 'Black']], 'o'],
            ['smartphones', 'Realme', 'Realme 12 Pro', 'রিয়েলমি ১২ প্রো', 39999, 5, ['color' => ['Navy', 'Cream'], 'storage' => ['128GB' => 0, '256GB' => 5000]], 'l'],
            ['smartphones', 'Walton', 'Walton Primo NX9', 'ওয়ালটন প্রিমো এনএক্স৯', 13990, 0, ['color' => ['Black', 'Blue']], ''],
            ['tablets', 'Samsung', 'Samsung Galaxy Tab A9+', 'স্যামসাং গ্যালাক্সি ট্যাব এ৯+', 32999, 8, ['color' => ['Grey', 'Silver'], 'storage' => ['64GB' => 0, '128GB' => 5000]], ''],
            ['tablets', 'Lenovo', 'Lenovo Tab M10 Plus', 'লেনোভো ট্যাব এম১০ প্লাস', 26500, 6, ['color' => ['Grey']], ''],
            ['tablets', 'Xiaomi', 'Xiaomi Redmi Pad SE', 'শাওমি রেডমি প্যাড এসই', 21999, 7, ['color' => ['Grey', 'Green']], 'f'],
            ['laptops', 'Lenovo', 'Lenovo IdeaPad Slim 3 Core i5', 'লেনোভো আইডিয়াপ্যাড স্লিম ৩ কোর আই৫', 62500, 6, ['storage' => ['8GB RAM / 512GB' => 0, '16GB RAM / 512GB' => 6500]], 'f'],
            ['laptops', 'Lenovo', 'Lenovo LOQ Gaming Ryzen 5', 'লেনোভো এলওকিউ গেমিং রাইজেন ৫', 98500, 4, ['storage' => ['16GB RAM / 512GB' => 0]], ''],
            ['laptops', 'HP', 'HP 15s Core i3', 'এইচপি ১৫এস কোর আই৩', 47900, 5, ['storage' => ['8GB RAM / 256GB' => 0, '8GB RAM / 512GB' => 3500]], ''],
            ['laptops', 'HP', 'HP Pavilion 14 Core i5', 'এইচপি প্যাভিলিয়ন ১৪ কোর আই৫', 76500, 7, ['color' => ['Silver', 'Gold']], 'l'],
            ['laptops', 'Walton', 'Walton Tamarind EX Core i5', 'ওয়ালটন ট্যামারিন্ড ইএক্স কোর আই৫', 55990, 8, ['storage' => ['8GB RAM / 512GB' => 0]], ''],
            ['monitors', 'Samsung', 'Samsung 49" Curved Gaming Monitor', 'স্যামসাং ৪৯" কার্ভড গেমিং মনিটর', 94900, 10, [], ''],
            ['monitors', 'HP', 'HP 22" Full HD IPS Monitor', 'এইচপি ২২" ফুল এইচডি আইপিএস মনিটর', 14500, 6, [], ''],
            ['computer-accessories', 'Vivacom', 'Vivacom 2TB Portable Hard Drive', 'ভিভাকম ২টিবি পোর্টেবল হার্ড ড্রাইভ', 7450, 10, [], ''],
            ['computer-accessories', 'Vivacom', 'Vivacom 1TB Internal SSD', 'ভিভাকম ১টিবি ইন্টারনাল এসএসডি', 8250, 0, [], ''],
            ['computer-accessories', 'Xiaomi', 'Xiaomi Mi Backpack 15.6"', 'শাওমি মি ব্যাকপ্যাক ১৫.৬"', 3290, 15, ['color' => ['Black', 'Grey']], ''],
            ['earbuds-headphones', 'Sony', 'Sony WH-CH520 Wireless Headphones', 'সনি ডব্লিউএইচ-সিএইচ৫২০ ওয়্যারলেস হেডফোন', 6990, 20, ['color' => ['Black', 'Blue', 'White']], 'f'],
            ['earbuds-headphones', 'JBL', 'JBL Tune 235NC TWS', 'জেবিএল টিউন ২৩৫এনসি টিডব্লিউএস', 9990, 18, ['color' => ['Black', 'White']], 'f'],
            ['earbuds-headphones', 'Xiaomi', 'Xiaomi Neckband Wireless Earphones', 'শাওমি নেকব্যান্ড ওয়্যারলেস ইয়ারফোন', 3490, 11, ['color' => ['Black', 'White']], ''],
            ['speakers', 'JBL', 'JBL Compact Smart Speaker', 'জেবিএল কমপ্যাক্ট স্মার্ট স্পিকার', 4290, 15, ['color' => ['Grey', 'Black']], 'f'],
            ['speakers', 'Sony', 'Sony Home Smart Speaker', 'সনি হোম স্মার্ট স্পিকার', 14990, 8, ['color' => ['Black', 'Silver']], ''],
            ['smartwatches', 'Samsung', 'Samsung Galaxy Watch6', 'স্যামসাং গ্যালাক্সি ওয়াচ৬', 32990, 6, ['color' => ['Black', 'Gold'], 'size' => ['40mm' => 0, '44mm' => 3000]], ''],
            ['kitchen-appliances', 'Philips', 'Philips Hand Blender', 'ফিলিপস হ্যান্ড ব্লেন্ডার', 3990, 10, [], 'f'],
            ['kitchen-appliances', 'Walton', 'Walton 3-in-1 Blender', 'ওয়ালটন ৩-ইন-১ ব্লেন্ডার', 3590, 17, [], ''],
            ['kitchen-appliances', 'Walton', 'Walton Microwave Oven 25L', 'ওয়ালটন মাইক্রোওয়েভ ওভেন ২৫ লিটার', 14990, 8, [], ''],
            ['kitchen-appliances', 'Walton', 'Walton Electric Stove', 'ওয়ালটন ইলেকট্রিক স্টোভ', 3290, 18, [], 'l'],
            ['panjabi-shirts', 'Aarong', 'Aarong Check Shirt', 'আড়ং চেক শার্ট', 2450, 0, ['color' => ['Blue', 'Black'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 100]], 'f'],
            ['panjabi-shirts', 'Aarong', 'Aarong Plaid Casual Shirt', 'আড়ং প্লেইড ক্যাজুয়াল শার্ট', 2290, 22, ['color' => ['Red', 'Navy'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 150]], 'f'],
            ['panjabi-shirts', 'Aarong', 'Aarong Short Sleeve Shirt', 'আড়ং শর্ট স্লিভ শার্ট', 1890, 0, ['color' => ['White', 'Blue'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 0]], ''],
            ['mens-footwear', 'Bata', 'Bata Sports Sneakers', 'বাটা স্পোর্টস স্নিকার্স', 2990, 10, ['color' => ['White', 'Red'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], ''],
            ['mens-footwear', 'Bata', 'Bata Retro Trainers', 'বাটা রেট্রো ট্রেইনার্স', 3490, 8, ['color' => ['Black', 'Grey'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], 'l'],
            ['mens-watches', 'Vivacom', 'Vivacom Classic Leather Strap Watch', 'ভিভাকম ক্লাসিক লেদার স্ট্র্যাপ ঘড়ি', 4990, 9, ['color' => ['Brown']], ''],
            ['mens-watches', 'Vivacom', 'Vivacom Chronograph Steel Watch', 'ভিভাকম ক্রনোগ্রাফ স্টিল ঘড়ি', 8990, 10, ['color' => ['Silver']], ''],
            ['dresses', 'Aarong', 'Aarong Evening Gown', 'আড়ং ইভনিং গাউন', 9500, 0, ['color' => ['Black'], 'size' => ['M' => 0, 'L' => 0]], 'f'],
            ['dresses', 'Aarong', 'Aarong Summer Dress', 'আড়ং সামার ড্রেস', 3250, 6, ['color' => ['Green'], 'size' => ['M' => 0, 'L' => 0]], ''],
            ['dresses', 'Aarong', 'Aarong Red and Black Suit', 'আড়ং লাল-কালো স্যুট', 12500, 5, ['color' => ['Red'], 'size' => ['M' => 0, 'L' => 0]], ''],
            ['tops', 'Aarong', 'Aarong Blue Frock', 'আড়ং নীল ফ্রক', 3490, 10, ['color' => ['Blue'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 0]], ''],
            ['tops', 'Aarong', 'Aarong Tartan Dress', 'আড়ং টার্টান ড্রেস', 4990, 8, ['color' => ['Red'], 'size' => ['M' => 0, 'L' => 0]], ''],
            ['bags', 'Aarong', 'Aarong Leather Handbag', 'আড়ং লেদার হ্যান্ডব্যাগ', 4500, 7, ['color' => ['Brown', 'Black']], ''],
            ['bags', 'Bata', 'Bata Everyday Handbag', 'বাটা এভরিডে হ্যান্ডব্যাগ', 1990, 10, ['color' => ['Black']], 'o'],
            ['skincare', 'Nivea', 'Nivea Men Body and Face Lotion', 'নিভিয়া মেন বডি অ্যান্ড ফেস লোশন', 790, 8, [], 'f'],
            ['skincare', 'Nivea', 'Nivea Shea Butter Body Wash', 'নিভিয়া শিয়া বাটার বডি ওয়াশ', 650, 5, [], ''],
            ['skincare', 'Nivea', 'Nivea Gentle Hand Soap', 'নিভিয়া জেন্টল হ্যান্ড সোপ', 450, 10, [], ''],
            ['makeup', 'Nivea', 'Nivea Matte Red Lipstick', 'নিভিয়া ম্যাট রেড লিপস্টিক', 520, 0, [], ''],
            ['makeup', 'Nivea', 'Nivea Eyeshadow Palette with Mirror', 'নিভিয়া আইশ্যাডো প্যালেট (আয়নাসহ)', 1490, 16, [], ''],
            ['makeup', 'Nivea', 'Nivea Lash Mascara', 'নিভিয়া ল্যাশ মাসকারা', 690, 10, [], ''],
            ['makeup', 'Nivea', 'Nivea Red Nail Polish', 'নিভিয়া রেড নেইল পলিশ', 320, 5, [], ''],
            ['fragrance', 'Nivea', 'Nivea Fresh Active Eau de Toilette', 'নিভিয়া ফ্রেশ অ্যাক্টিভ ও দ্য টয়লেট', 3900, 0, [], ''],
            ['fragrance', 'Aarong', 'Aarong Rose Bloom Perfume 50ml', 'আড়ং রোজ ব্লুম পারফিউম ৫০মিলি', 4890, 0, [], 'l'],
            ['fragrance', 'Aarong', 'Aarong Noir Eau de Parfum', 'আড়ং নোয়ার ও দ্য পারফিউম', 6500, 8, [], ''],
            ['furniture', 'Aarong', 'Aarong Wooden Double Bed', 'আড়ং কাঠের ডাবল বেড', 45900, 10, [], ''],
            ['furniture', 'Aarong', 'Aarong Three-Seat Sofa', 'আড়ং থ্রি-সিট সোফা', 38500, 6, [], ''],
            ['furniture', 'Walton', 'Walton Bedside Table', 'ওয়ালটন বেডসাইড টেবিল', 6900, 10, [], ''],
            ['kitchenware', 'Philips', 'Philips Steel Pot with Glass Lid', 'ফিলিপস স্টিল পট (কাচের ঢাকনাসহ)', 2490, 10, [], ''],
            ['kitchenware', 'Walton', 'Walton Non-Stick Frying Pan', 'ওয়ালটন নন-স্টিক ফ্রাইং প্যান', 1990, 20, [], ''],
            ['kitchenware', 'Aarong', 'Aarong Ceramic Dinner Plate', 'আড়ং সিরামিক ডিনার প্লেট', 520, 0, [], ''],
            ['sports', 'Vivacom', 'Vivacom Cricket Bat', 'ভিভাকম ক্রিকেট ব্যাট', 3200, 8, [], ''],
            ['sports', 'Bata', 'Bata Power Running Shoe', 'বাটা পাওয়ার রানিং শু', 3290, 10, ['color' => ['White', 'Red'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], ''],
            ['sports', 'Vivacom', 'Vivacom Football Size 5', 'ভিভাকম ফুটবল সাইজ ৫', 1450, 10, [], ''],
            ['sports', 'Vivacom', 'Vivacom Cricket Helmet', 'ভিভাকম ক্রিকেট হেলমেট', 2800, 9, [], ''],
        ];
    }
}
