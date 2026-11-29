<?php

namespace App\Console\Demo;

/** Store settings and page text for the demo store. */
final class DemoContent
{
    /** @return array<string, mixed> setting key => value (money in poisha) */
    public static function settings(): array
    {
        return [
            'store_name' => 'Vivacom Shop',
            'store_name_bn' => 'ভিভাকম শপ',
            'store_phone' => '09613-123456',
            'store_email' => 'hello@vivacomshop.example',
            'store_address' => 'House 24, Road 11, Banani, Dhaka 1213, Bangladesh',
            'store_address_bn' => 'বাড়ি ২৪, রোড ১১, বনানী, ঢাকা ১২১৩, বাংলাদেশ',
            'whatsapp_number' => '8801700000000',
            'facebook_url' => 'https://www.facebook.com/vivacomshop',
            'instagram_url' => 'https://www.instagram.com/vivacomshop',
            'youtube_url' => 'https://www.youtube.com/@vivacomshop',
            'tiktok_url' => 'https://www.tiktok.com/@vivacomshop',
            'topbar_message_en' => 'Free delivery on orders over ৳5,000 | Cash on delivery all over Bangladesh',
            'topbar_message_bn' => '৫,০০০ টাকার উপরে অর্ডারে ফ্রি ডেলিভারি | সারাদেশে ক্যাশ অন ডেলিভারি',
            'free_delivery_threshold' => 500000,
            'cod_limit' => 8000000,
            'cod_min_order' => 0,
            'cod_review_threshold' => 1000000,
            'return_window_days' => 7,
            'vat_rate_bp' => 500,
            'vat_inclusive' => true,
            'vat_bin' => '000123456-0101',
            'low_stock_default_threshold' => 5,
        ];
    }

    /** @return array<string, array{0: string, 1: string}> slug => [body_en, body_bn] (HTML) */
    public static function pages(): array
    {
        return [
            'about' => [
                '<h2>About Vivacom Shop</h2><p>Vivacom Shop is a Dhaka-based online store for electronics and lifestyle products. We started with one idea: buying a phone, a laptop or a Panjabi online in Bangladesh should feel safe, simple and fast.</p><p>Every product we sell is sourced from brand-authorised distributors and comes with the official warranty. Our team confirms each order by phone, packs it carefully and hands it to a trusted courier.</p><ul><li>100% authentic products</li><li>Cash on delivery all over Bangladesh</li><li>7-day return on eligible items</li><li>Support in Bangla and English</li></ul>',
                '<h2>ভিভাকম শপ সম্পর্কে</h2><p>ভিভাকম শপ ঢাকা-ভিত্তিক একটি অনলাইন স্টোর, যেখানে ইলেকট্রনিক্স ও লাইফস্টাইল পণ্য পাওয়া যায়। আমাদের লক্ষ্য একটাই: বাংলাদেশে অনলাইনে ফোন, ল্যাপটপ বা পাঞ্জাবি কেনা হবে নিরাপদ, সহজ ও দ্রুত।</p><p>আমাদের প্রতিটি পণ্য ব্র্যান্ড-অনুমোদিত ডিস্ট্রিবিউটর থেকে সংগৃহীত এবং অফিশিয়াল ওয়ারেন্টিসহ বিক্রি হয়। প্রতিটি অর্ডার আমাদের টিম ফোনে নিশ্চিত করে, যত্ন করে প্যাক করে বিশ্বস্ত কুরিয়ারের হাতে তুলে দেয়।</p><ul><li>১০০% আসল পণ্য</li><li>সারাদেশে ক্যাশ অন ডেলিভারি</li><li>যোগ্য পণ্যে ৭ দিনের রিটার্ন</li><li>বাংলা ও ইংরেজিতে সাপোর্ট</li></ul>',
            ],
            'contact' => [
                '<h2>Contact us</h2><p>We are happy to help with orders, delivery and returns.</p><ul><li>Phone: 09613-123456 (10 am to 8 pm, every day)</li><li>WhatsApp: 01700-000000</li><li>Email: hello@vivacomshop.example</li><li>Address: House 24, Road 11, Banani, Dhaka 1213</li></ul><p>You can also open a support ticket from your account and we will reply within one working day.</p>',
                '<h2>যোগাযোগ</h2><p>অর্ডার, ডেলিভারি ও রিটার্ন নিয়ে যেকোনো প্রয়োজনে আমরা পাশে আছি।</p><ul><li>ফোন: ০৯৬১৩-১২৩৪৫৬ (প্রতিদিন সকাল ১০টা থেকে রাত ৮টা)</li><li>হোয়াটসঅ্যাপ: ০১৭০০-০০০০০০</li><li>ইমেইল: hello@vivacomshop.example</li><li>ঠিকানা: বাড়ি ২৪, রোড ১১, বনানী, ঢাকা ১২১৩</li></ul><p>আপনার অ্যাকাউন্ট থেকে সাপোর্ট টিকিটও খুলতে পারেন; আমরা এক কর্মদিবসের মধ্যে উত্তর দেব।</p>',
            ],
            'privacy' => [
                '<h2>Privacy policy</h2><p>We collect only what we need to deliver your order: your name, phone number, delivery address and, optionally, your email.</p><h3>How we use it</h3><ul><li>To confirm and deliver your order and to send order updates by SMS.</li><li>To handle returns, refunds and support requests.</li><li>To prevent fraud, for example repeated fake orders.</li></ul><h3>What we never do</h3><p>We do not sell your data. We share your name, phone and address only with the courier delivering your parcel. You can ask us to delete your account by contacting support.</p>',
                '<h2>গোপনীয়তা নীতি</h2><p>আপনার অর্ডার পৌঁছে দিতে যতটুকু তথ্য দরকার, শুধু ততটুকুই আমরা সংগ্রহ করি: নাম, ফোন নম্বর, ডেলিভারি ঠিকানা এবং ইচ্ছা হলে ইমেইল।</p><h3>কীভাবে ব্যবহার করি</h3><ul><li>অর্ডার নিশ্চিত ও ডেলিভারি করতে এবং এসএমএসে আপডেট জানাতে।</li><li>রিটার্ন, রিফান্ড ও সাপোর্ট অনুরোধ সামলাতে।</li><li>ভুয়া অর্ডারের মতো প্রতারণা ঠেকাতে।</li></ul><h3>যা আমরা কখনো করি না</h3><p>আমরা আপনার তথ্য বিক্রি করি না। শুধু পার্সেল পৌঁছে দেওয়া কুরিয়ারের সঙ্গে নাম, ফোন ও ঠিকানা শেয়ার করি। অ্যাকাউন্ট মুছে ফেলতে চাইলে সাপোর্টে জানান।</p>',
            ],
            'terms' => [
                '<h2>Terms and conditions</h2><ol><li><strong>Orders.</strong> An order is accepted when our team confirms it. We may cancel an order if the product is unavailable or the details cannot be verified.</li><li><strong>Prices.</strong> Prices are in Bangladeshi Taka and include VAT. The delivery charge is shown before you place the order.</li><li><strong>Payment.</strong> Cash on delivery is available all over Bangladesh up to the limit shown at checkout.</li><li><strong>Warranty.</strong> Electronics carry the brand or distributor warranty stated on the product page.</li><li><strong>Changes.</strong> We may update these terms; the version on this page applies to new orders.</li></ol>',
                '<h2>শর্তাবলী</h2><ol><li><strong>অর্ডার।</strong> আমাদের টিম নিশ্চিত করলে অর্ডার গৃহীত হয়। পণ্য না থাকলে বা তথ্য যাচাই করা না গেলে আমরা অর্ডার বাতিল করতে পারি।</li><li><strong>মূল্য।</strong> দাম বাংলাদেশি টাকায় এবং ভ্যাটসহ। অর্ডার করার আগেই ডেলিভারি চার্জ দেখানো হয়।</li><li><strong>পেমেন্ট।</strong> চেকআউটে দেখানো সীমা পর্যন্ত সারাদেশে ক্যাশ অন ডেলিভারি পাওয়া যায়।</li><li><strong>ওয়ারেন্টি।</strong> ইলেকট্রনিক্স পণ্যে পণ্যের পাতায় উল্লিখিত ব্র্যান্ড বা ডিস্ট্রিবিউটর ওয়ারেন্টি প্রযোজ্য।</li><li><strong>পরিবর্তন।</strong> আমরা শর্ত হালনাগাদ করতে পারি; নতুন অর্ডারে এই পাতার সংস্করণ প্রযোজ্য।</li></ol>',
            ],
            'return-policy' => [
                '<h2>Return policy</h2><p>You can request a return within <strong>7 days of delivery</strong> if the item is damaged, defective, not as described, or the wrong item or size was sent.</p><h3>How it works</h3><ol><li>Open the order in your account and choose Return.</li><li>Pick the items and the reason, and add a photo if you can.</li><li>We review the request, usually within one working day.</li><li>After we receive the item and check it, we refund you by bKash, Nagad or bank transfer.</li></ol><p>Items must be unused and in the original packaging. Opened personal-care products cannot be returned.</p>',
                '<h2>রিটার্ন নীতি</h2><p>পণ্য ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা বর্ণনার সঙ্গে অমিল হলে, অথবা ভুল পণ্য বা সাইজ এলে <strong>ডেলিভারির ৭ দিনের মধ্যে</strong> রিটার্নের অনুরোধ করতে পারবেন।</p><h3>কীভাবে কাজ করে</h3><ol><li>অ্যাকাউন্টে অর্ডারটি খুলে রিটার্ন নির্বাচন করুন।</li><li>পণ্য ও কারণ বেছে নিন, সম্ভব হলে ছবি যোগ করুন।</li><li>আমরা সাধারণত এক কর্মদিবসের মধ্যে অনুরোধ পর্যালোচনা করি।</li><li>পণ্য হাতে পেয়ে যাচাইয়ের পর বিকাশ, নগদ বা ব্যাংক ট্রান্সফারে টাকা ফেরত দিই।</li></ol><p>পণ্য অব্যবহৃত ও আসল প্যাকেটে থাকতে হবে। খোলা পার্সোনাল কেয়ার পণ্য ফেরত নেওয়া হয় না।</p>',
            ],
            'delivery-policy' => [
                '<h2>Shipping and delivery</h2><table><thead><tr><th>Area</th><th>Charge</th><th>Time</th></tr></thead><tbody><tr><td>Inside Dhaka city</td><td>৳60</td><td>1 to 2 days</td></tr><tr><td>Dhaka suburbs (Savar, Gazipur, Narayanganj...)</td><td>৳100</td><td>2 to 3 days</td></tr><tr><td>Outside Dhaka</td><td>৳120</td><td>3 to 5 days</td></tr></tbody></table><p>Orders over <strong>৳5,000</strong> ship free. We hand parcels to Steadfast, Pathao and RedX. You will receive an SMS when your parcel is picked up and again when it is out for delivery.</p><p>Please keep your phone on: the courier calls before arriving. Cash on delivery means you pay the courier when you receive and check the parcel.</p>',
                '<h2>শিপিং ও ডেলিভারি</h2><table><thead><tr><th>এলাকা</th><th>চার্জ</th><th>সময়</th></tr></thead><tbody><tr><td>ঢাকা সিটির ভেতরে</td><td>৳৬০</td><td>১ থেকে ২ দিন</td></tr><tr><td>ঢাকার আশেপাশে (সাভার, গাজীপুর, নারায়ণগঞ্জ...)</td><td>৳১০০</td><td>২ থেকে ৩ দিন</td></tr><tr><td>ঢাকার বাইরে</td><td>৳১২০</td><td>৩ থেকে ৫ দিন</td></tr></tbody></table><p><strong>৫,০০০ টাকার</strong> উপরের অর্ডারে ডেলিভারি ফ্রি। আমরা স্টেডফাস্ট, পাঠাও ও রেডএক্সের হাতে পার্সেল দিই। পার্সেল পিকআপ হলে এবং ডেলিভারির জন্য বের হলে এসএমএস পাবেন।</p><p>ফোন চালু রাখুন: কুরিয়ার আসার আগে কল করবে। ক্যাশ অন ডেলিভারিতে পার্সেল বুঝে নিয়ে কুরিয়ারকে টাকা দিতে হয়।</p>',
            ],
            'faq' => [
                '<h2>Frequently asked questions</h2><h3>Are your products original?</h3><p>Yes. We buy only from brand-authorised distributors and every electronics item carries the official warranty.</p><h3>Can I pay cash on delivery?</h3><p>Yes, anywhere in Bangladesh, up to the limit shown at checkout.</p><h3>Do I need an account?</h3><p>No. You can check out as a guest. An account (phone number and OTP) lets you track orders, save addresses and write reviews.</p><h3>How do I track my order?</h3><p>Use Track order with your order number and phone, or open the order from your account.</p><h3>How do returns work?</h3><p>See the Return policy page. You have 7 days from delivery.</p>',
                '<h2>সাধারণ জিজ্ঞাসা</h2><h3>আপনাদের পণ্য কি আসল?</h3><p>হ্যাঁ। আমরা শুধু ব্র্যান্ড-অনুমোদিত ডিস্ট্রিবিউটর থেকে কিনি এবং প্রতিটি ইলেকট্রনিক্স পণ্যে অফিশিয়াল ওয়ারেন্টি থাকে।</p><h3>ক্যাশ অন ডেলিভারিতে কেনা যাবে?</h3><p>হ্যাঁ, সারাদেশে, চেকআউটে দেখানো সীমা পর্যন্ত।</p><h3>অ্যাকাউন্ট লাগবে কি?</h3><p>না, গেস্ট হিসেবেও অর্ডার করা যায়। অ্যাকাউন্ট (ফোন নম্বর ও ওটিপি) থাকলে অর্ডার ট্র্যাক, ঠিকানা সংরক্ষণ ও রিভিউ লেখা যায়।</p><h3>অর্ডার কীভাবে ট্র্যাক করব?</h3><p>অর্ডার নম্বর ও ফোন দিয়ে অর্ডার ট্র্যাক করুন, অথবা অ্যাকাউন্ট থেকে অর্ডার খুলুন।</p><h3>রিটার্ন কীভাবে কাজ করে?</h3><p>রিটার্ন নীতি পাতা দেখুন। ডেলিভারির পর ৭ দিন সময় পাবেন।</p>',
            ],
        ];
    }
}
