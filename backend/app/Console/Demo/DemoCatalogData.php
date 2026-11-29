<?php

namespace App\Console\Demo;

/** The catalogue the demo store sells: categories, brands and products with bilingual text and BDT prices (taka). */
final class DemoCatalogData
{
    /** Top category slug => [name_en, name_bn, [sub slug => [name_en, name_bn]], blurb_en, blurb_bn]. */
    public const CATEGORIES = [
        'mobiles-tablets' => ['Mobiles & Tablets', 'মোবাইল ও ট্যাবলেট', [
            'smartphones' => ['Smartphones', 'স্মার্টফোন'], 'feature-phones' => ['Feature Phones', 'ফিচার ফোন'], 'tablets' => ['Tablets', 'ট্যাবলেট'],
        ], 'Official warranty, original accessories in the box and fast delivery across Bangladesh.', 'অফিশিয়াল ওয়ারেন্টি, বক্সে আসল অ্যাক্সেসরিজ এবং সারাদেশে দ্রুত ডেলিভারি।'],
        'laptops-computers' => ['Laptops & Computers', 'ল্যাপটপ ও কম্পিউটার', [
            'laptops' => ['Laptops', 'ল্যাপটপ'], 'monitors' => ['Monitors', 'মনিটর'], 'computer-accessories' => ['Computer Accessories', 'কম্পিউটার অ্যাক্সেসরিজ'],
        ], 'Genuine products with brand warranty. Ideal for study, office and everyday work.', 'ব্র্যান্ড ওয়ারেন্টিসহ আসল পণ্য। পড়াশোনা, অফিস ও দৈনন্দিন কাজের জন্য আদর্শ।'],
        'audio-wearables' => ['Audio & Wearables', 'অডিও ও ওয়্যারেবল', [
            'earbuds-headphones' => ['Earbuds & Headphones', 'ইয়ারবাড ও হেডফোন'], 'speakers' => ['Speakers', 'স্পিকার'], 'smartwatches' => ['Smartwatches', 'স্মার্টওয়াচ'],
        ], 'Clear sound, long battery life and a design that suits your day.', 'পরিষ্কার সাউন্ড, দীর্ঘস্থায়ী ব্যাটারি এবং আপনার দিনের সঙ্গে মানানসই ডিজাইন।'],
        'tv-home-appliances' => ['TV & Home Appliances', 'টিভি ও হোম অ্যাপ্লায়েন্স', [
            'televisions' => ['Televisions', 'টেলিভিশন'], 'kitchen-appliances' => ['Kitchen Appliances', 'কিচেন অ্যাপ্লায়েন্স'], 'fans-cooling' => ['Fans & Cooling', 'ফ্যান ও কুলিং'],
        ], 'Reliable appliances built for Bangladesh, with service support nearby.', 'বাংলাদেশের জন্য নির্ভরযোগ্য অ্যাপ্লায়েন্স, কাছাকাছি সার্ভিস সাপোর্টসহ।'],
        'mens-fashion' => ['Men\'s Fashion', 'পুরুষের ফ্যাশন', [
            'panjabi-shirts' => ['Panjabi & Shirts', 'পাঞ্জাবি ও শার্ট'], 'mens-footwear' => ['Footwear', 'জুতা'], 'mens-watches' => ['Watches', 'ঘড়ি'],
        ], 'Comfortable fabric, a clean fit and styles for every occasion.', 'আরামদায়ক কাপড়, সুন্দর ফিটিং এবং সব উপলক্ষের জন্য স্টাইল।'],
        'womens-fashion' => ['Women\'s Fashion', 'নারীর ফ্যাশন', [
            'sarees' => ['Sarees', 'শাড়ি'], 'three-piece' => ['Three-Piece', 'থ্রি-পিস'], 'bags' => ['Bags', 'ব্যাগ'],
        ], 'Traditional craft and modern cuts, chosen with care.', 'ঐতিহ্যবাহী কারুকাজ ও আধুনিক কাট, যত্ন করে বাছাই করা।'],
        'beauty-personal-care' => ['Beauty & Personal Care', 'বিউটি ও পার্সোনাল কেয়ার', [
            'skincare' => ['Skincare', 'স্কিনকেয়ার'], 'grooming' => ['Grooming', 'গ্রুমিং'], 'fragrance' => ['Fragrance', 'সুগন্ধি'],
        ], '100% authentic products, sealed and sourced from authorised distributors.', 'শতভাগ আসল পণ্য, সিল করা এবং অনুমোদিত ডিস্ট্রিবিউটর থেকে সংগৃহীত।'],
        'home-lifestyle' => ['Home & Lifestyle', 'হোম ও লাইফস্টাইল', [
            'bedding' => ['Bedding', 'বিছানাপত্র'], 'kitchenware' => ['Kitchenware', 'রান্নাঘরের সামগ্রী'], 'fitness' => ['Fitness', 'ফিটনেস'],
        ], 'Practical things that make a home easier and nicer to live in.', 'ঘরকে আরও সহজ ও সুন্দর করার প্রয়োজনীয় জিনিস।'],
    ];

    /** name => name_bn */
    public const BRANDS = [
        'Samsung' => 'স্যামসাং', 'Xiaomi' => 'শাওমি', 'Walton' => 'ওয়ালটন', 'Realme' => 'রিয়েলমি', 'Lenovo' => 'লেনোভো', 'HP' => 'এইচপি',
        'Sony' => 'সনি', 'JBL' => 'জেবিএল', 'Aarong' => 'আড়ং', 'Bata' => 'বাটা', 'Nivea' => 'নিভিয়া', 'Philips' => 'ফিলিপস',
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
            ['smartphones', 'Realme', 'Realme C55', 'রিয়েলমি সি৫৫', 18999, 10, ['color' => ['Gold', 'Black']], ''],
            ['smartphones', 'Realme', 'Realme 12 Pro', 'রিয়েলমি ১২ প্রো', 39999, 5, ['color' => ['Navy', 'Cream'], 'storage' => ['128GB' => 0, '256GB' => 5000]], 'l'],
            ['smartphones', 'Walton', 'Walton Primo NX9', 'ওয়ালটন প্রিমো এনএক্স৯', 13990, 0, ['color' => ['Black', 'Blue']], ''],
            ['feature-phones', 'Walton', 'Walton Olvio L23', 'ওয়ালটন অলভিও এল২৩', 1790, 0, ['color' => ['Black', 'Red']], ''],
            ['feature-phones', 'Samsung', 'Samsung Guru Music 2', 'স্যামসাং গুরু মিউজিক ২', 2290, 5, ['color' => ['Black', 'Blue']], 'o'],
            ['tablets', 'Samsung', 'Samsung Galaxy Tab A9+', 'স্যামসাং গ্যালাক্সি ট্যাব এ৯+', 32999, 8, ['color' => ['Grey', 'Silver'], 'storage' => ['64GB' => 0, '128GB' => 5000]], ''],
            ['tablets', 'Lenovo', 'Lenovo Tab M10 Plus', 'লেনোভো ট্যাব এম১০ প্লাস', 26500, 6, ['color' => ['Grey']], ''],
            ['tablets', 'Xiaomi', 'Xiaomi Redmi Pad SE', 'শাওমি রেডমি প্যাড এসই', 21999, 7, ['color' => ['Grey', 'Green']], 'f'],
            ['laptops', 'Lenovo', 'Lenovo IdeaPad Slim 3 Core i5', 'লেনোভো আইডিয়াপ্যাড স্লিম ৩ কোর আই৫', 62500, 6, ['storage' => ['8GB RAM / 512GB' => 0, '16GB RAM / 512GB' => 6500]], 'f'],
            ['laptops', 'Lenovo', 'Lenovo LOQ Gaming Ryzen 5', 'লেনোভো এলওকিউ গেমিং রাইজেন ৫', 98500, 4, ['storage' => ['16GB RAM / 512GB' => 0]], ''],
            ['laptops', 'HP', 'HP 15s Core i3', 'এইচপি ১৫এস কোর আই৩', 47900, 5, ['storage' => ['8GB RAM / 256GB' => 0, '8GB RAM / 512GB' => 3500]], ''],
            ['laptops', 'HP', 'HP Pavilion 14 Core i5', 'এইচপি প্যাভিলিয়ন ১৪ কোর আই৫', 76500, 7, ['color' => ['Silver', 'Gold']], 'l'],
            ['laptops', 'Walton', 'Walton Tamarind EX Core i5', 'ওয়ালটন ট্যামারিন্ড ইএক্স কোর আই৫', 55990, 8, ['storage' => ['8GB RAM / 512GB' => 0]], ''],
            ['monitors', 'Samsung', 'Samsung 24" Full HD IPS Monitor', 'স্যামসাং ২৪" ফুল এইচডি আইপিএস মনিটর', 15900, 10, [], ''],
            ['monitors', 'HP', 'HP M27 27" Monitor', 'এইচপি এম২৭ ২৭" মনিটর', 24500, 6, [], ''],
            ['monitors', 'Lenovo', 'Lenovo L22e 21.5" Monitor', 'লেনোভো এল২২ই ২১.৫" মনিটর', 11800, 5, [], ''],
            ['computer-accessories', 'HP', 'HP Wireless Mouse 220', 'এইচপি ওয়্যারলেস মাউস ২২০', 1450, 10, ['color' => ['Black', 'Silver']], ''],
            ['computer-accessories', 'Lenovo', 'Lenovo 300 USB Keyboard', 'লেনোভো ৩০০ ইউএসবি কিবোর্ড', 1250, 0, [], ''],
            ['computer-accessories', 'Xiaomi', 'Xiaomi Mi Backpack 15.6"', 'শাওমি মি ব্যাকপ্যাক ১৫.৬"', 3290, 12, ['color' => ['Black', 'Grey']], ''],
            ['earbuds-headphones', 'Sony', 'Sony WH-CH520 Wireless Headphones', 'সনি ডব্লিউএইচ-সিএইচ৫২০ ওয়্যারলেস হেডফোন', 6990, 14, ['color' => ['Black', 'Blue', 'White']], 'f'],
            ['earbuds-headphones', 'JBL', 'JBL Tune 235NC TWS', 'জেবিএল টিউন ২৩৫এনসি টিডব্লিউএস', 9990, 18, ['color' => ['Black', 'White']], 'f'],
            ['earbuds-headphones', 'Xiaomi', 'Redmi Buds 5', 'রেডমি বাডস ৫', 3490, 11, ['color' => ['Black', 'White']], ''],
            ['earbuds-headphones', 'Realme', 'Realme Buds T300', 'রিয়েলমি বাডস টি৩০০', 3990, 15, ['color' => ['Black', 'Blue']], ''],
            ['earbuds-headphones', 'Samsung', 'Samsung Galaxy Buds FE', 'স্যামসাং গ্যালাক্সি বাডস এফই', 8990, 10, ['color' => ['Grey', 'White']], 'l'],
            ['speakers', 'JBL', 'JBL Go 3 Portable Speaker', 'জেবিএল গো ৩ পোর্টেবল স্পিকার', 4290, 12, ['color' => ['Blue', 'Black', 'Red']], 'f'],
            ['speakers', 'JBL', 'JBL Flip 6', 'জেবিএল ফ্লিপ ৬', 14990, 8, ['color' => ['Black', 'Blue']], ''],
            ['speakers', 'Sony', 'Sony SRS-XB100', 'সনি এসআরএস-এক্সবি১০০', 6490, 10, ['color' => ['Black', 'Blue']], 'o'],
            ['smartwatches', 'Xiaomi', 'Xiaomi Redmi Watch 4', 'শাওমি রেডমি ওয়াচ ৪', 9990, 10, ['color' => ['Black', 'Silver']], ''],
            ['smartwatches', 'Realme', 'Realme Watch 3 Pro', 'রিয়েলমি ওয়াচ ৩ প্রো', 5990, 16, ['color' => ['Black']], ''],
            ['smartwatches', 'Samsung', 'Samsung Galaxy Watch6', 'স্যামসাং গ্যালাক্সি ওয়াচ৬', 32990, 6, ['color' => ['Black', 'Gold'], 'size' => ['40mm' => 0, '44mm' => 3000]], ''],
            ['televisions', 'Samsung', 'Samsung 43" Crystal 4K Smart TV', 'স্যামসাং ৪৩" ক্রিস্টাল ৪কে স্মার্ট টিভি', 52900, 7, [], 'f'],
            ['televisions', 'Sony', 'Sony Bravia 50" 4K Google TV', 'সনি ব্রাভিয়া ৫০" ৪কে গুগল টিভি', 89900, 5, [], ''],
            ['televisions', 'Walton', 'Walton 32" HD Smart LED TV', 'ওয়ালটন ৩২" এইচডি স্মার্ট এলইডি টিভি', 17990, 6, [], ''],
            ['televisions', 'Xiaomi', 'Xiaomi Mi TV A2 43"', 'শাওমি মি টিভি এ২ ৪৩"', 34990, 8, [], ''],
            ['kitchen-appliances', 'Philips', 'Philips Air Fryer HD9200', 'ফিলিপস এয়ার ফ্রায়ার এইচডি৯২০০', 12990, 10, [], 'f'],
            ['kitchen-appliances', 'Walton', 'Walton 3-in-1 Blender', 'ওয়ালটন ৩-ইন-১ ব্লেন্ডার', 3590, 10, [], ''],
            ['kitchen-appliances', 'Philips', 'Philips Rice Cooker HD3030', 'ফিলিপস রাইস কুকার এইচডি৩০৩০', 4990, 8, [], ''],
            ['kitchen-appliances', 'Walton', 'Walton Induction Cooker', 'ওয়ালটন ইনডাকশন কুকার', 3290, 12, [], 'l'],
            ['fans-cooling', 'Walton', 'Walton 56" Ceiling Fan', 'ওয়ালটন ৫৬" সিলিং ফ্যান', 3450, 5, ['color' => ['White', 'Cream']], ''],
            ['fans-cooling', 'Philips', 'Philips Rechargeable Table Fan', 'ফিলিপস রিচার্জেবল টেবিল ফ্যান', 3990, 12, [], ''],
            ['panjabi-shirts', 'Aarong', 'Aarong Cotton Panjabi', 'আড়ং কটন পাঞ্জাবি', 2450, 0, ['color' => ['White', 'Navy', 'Maroon'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 100]], 'f'],
            ['panjabi-shirts', 'Aarong', 'Aarong Embroidered Eid Panjabi', 'আড়ং এমব্রয়ডারি ঈদ পাঞ্জাবি', 4290, 10, ['color' => ['Cream', 'Olive'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 150]], 'f'],
            ['panjabi-shirts', 'Aarong', 'Aarong Formal Shirt', 'আড়ং ফরমাল শার্ট', 1890, 0, ['color' => ['White', 'Blue'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 0]], ''],
            ['mens-footwear', 'Bata', 'Bata Comfit Leather Sandal', 'বাটা কমফিট লেদার স্যান্ডেল', 2190, 5, ['color' => ['Black', 'Brown'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], ''],
            ['mens-footwear', 'Bata', 'Bata Sports Sneakers', 'বাটা স্পোর্টস স্নিকার্স', 2990, 10, ['color' => ['White', 'Grey'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], ''],
            ['mens-footwear', 'Bata', 'Bata Formal Oxford Shoe', 'বাটা ফরমাল অক্সফোর্ড জুতা', 3490, 8, ['color' => ['Black', 'Brown'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], 'l'],
            ['mens-watches', 'Samsung', 'Samsung Galaxy Fit3', 'স্যামসাং গ্যালাক্সি ফিট৩', 7990, 9, ['color' => ['Grey', 'Silver']], ''],
            ['mens-watches', 'Xiaomi', 'Xiaomi Mi Band 8', 'শাওমি মি ব্যান্ড ৮', 3990, 10, ['color' => ['Black']], ''],
            ['sarees', 'Aarong', 'Aarong Jamdani Saree', 'আড়ং জামদানি শাড়ি', 9500, 0, ['color' => ['Maroon', 'Navy', 'Green']], 'f'],
            ['sarees', 'Aarong', 'Aarong Cotton Tangail Saree', 'আড়ং কটন টাঙ্গাইল শাড়ি', 3250, 6, ['color' => ['Red', 'Blue', 'Green']], ''],
            ['sarees', 'Aarong', 'Aarong Silk Katan Saree', 'আড়ং সিল্ক কাতান শাড়ি', 12500, 5, ['color' => ['Maroon', 'Gold']], ''],
            ['three-piece', 'Aarong', 'Aarong Printed Cotton Three-Piece', 'আড়ং প্রিন্টেড কটন থ্রি-পিস', 3490, 10, ['color' => ['Pink', 'Blue'], 'size' => ['M' => 0, 'L' => 0, 'XL' => 0]], ''],
            ['three-piece', 'Aarong', 'Aarong Embroidered Georgette Three-Piece', 'আড়ং এমব্রয়ডারি জর্জেট থ্রি-পিস', 6990, 8, ['color' => ['Maroon', 'Olive'], 'size' => ['M' => 0, 'L' => 0]], ''],
            ['bags', 'Aarong', 'Aarong Leather Handbag', 'আড়ং লেদার হ্যান্ডব্যাগ', 4500, 7, ['color' => ['Brown', 'Black']], ''],
            ['bags', 'Bata', 'Bata Everyday Tote', 'বাটা এভরিডে টোট', 1990, 10, ['color' => ['Cream', 'Black']], 'o'],
            ['skincare', 'Nivea', 'Nivea Soft Moisturising Cream 300ml', 'নিভিয়া সফট ময়শ্চারাইজিং ক্রিম ৩০০মিলি', 790, 8, [], 'f'],
            ['skincare', 'Nivea', 'Nivea Men Oil Control Face Wash', 'নিভিয়া মেন অয়েল কন্ট্রোল ফেস ওয়াশ', 450, 5, [], ''],
            ['skincare', 'Nivea', 'Nivea Sun Protect SPF 50', 'নিভিয়া সান প্রটেক্ট এসপিএফ ৫০', 1150, 10, [], ''],
            ['skincare', 'Nivea', 'Nivea Lip Care Original', 'নিভিয়া লিপ কেয়ার ওরিজিনাল', 220, 0, [], ''],
            ['grooming', 'Philips', 'Philips Beard Trimmer BT1235', 'ফিলিপস বিয়ার্ড ট্রিমার বিটি১২৩৫', 2490, 12, [], ''],
            ['grooming', 'Philips', 'Philips Hair Dryer BHD006', 'ফিলিপস হেয়ার ড্রায়ার বিএইচডি০০৬', 2990, 10, [], ''],
            ['grooming', 'Nivea', 'Nivea Men Deep Impact Shaving Foam', 'নিভিয়া মেন ডিপ ইমপ্যাক্ট শেভিং ফোম', 480, 5, [], ''],
            ['fragrance', 'Nivea', 'Nivea Fresh Active Body Spray', 'নিভিয়া ফ্রেশ অ্যাক্টিভ বডি স্প্রে', 390, 0, [], ''],
            ['fragrance', 'Aarong', 'Aarong Attar Rose 12ml', 'আড়ং আতর রোজ ১২মিলি', 890, 0, [], 'l'],
            ['bedding', 'Aarong', 'Aarong Cotton Bedsheet Set', 'আড়ং কটন বেডশিট সেট', 2290, 10, ['color' => ['Blue', 'Cream', 'Pink'], 'size' => ['Double' => 0, 'King' => 500]], ''],
            ['bedding', 'Walton', 'Walton Memory Foam Pillow', 'ওয়ালটন মেমোরি ফোম বালিশ', 1290, 10, [], ''],
            ['kitchenware', 'Philips', 'Philips Electric Kettle HD9350', 'ফিলিপস ইলেকট্রিক কেটলি এইচডি৯৩৫০', 2490, 10, [], ''],
            ['kitchenware', 'Walton', 'Walton Non-Stick Cookware Set', 'ওয়ালটন নন-স্টিক কুকওয়্যার সেট', 3990, 12, [], ''],
            ['kitchenware', 'Aarong', 'Aarong Terracotta Dinner Set', 'আড়ং টেরাকোটা ডিনার সেট', 5200, 0, [], ''],
            ['fitness', 'Xiaomi', 'Xiaomi Smart Scale 2', 'শাওমি স্মার্ট স্কেল ২', 2690, 8, [], ''],
            ['fitness', 'Bata', 'Bata Power Running Shoe', 'বাটা পাওয়ার রানিং শু', 3290, 10, ['color' => ['Black', 'Blue'], 'size' => ['41' => 0, '42' => 0, '43' => 0]], ''],
            ['fitness', 'Xiaomi', 'Xiaomi Massage Gun Mini', 'শাওমি ম্যাসাজ গান মিনি', 4590, 10, [], ''],
            ['earbuds-headphones', 'Sony', 'Sony WF-C510 True Wireless', 'সনি ডব্লিউএফ-সি৫১০ ট্রু ওয়্যারলেস', 7990, 9, ['color' => ['Black', 'White']], ''],
        ];
    }
}
