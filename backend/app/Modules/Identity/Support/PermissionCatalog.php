<?php

namespace App\Modules\Identity\Support;

/**
 * Permissions grouped by area with English and Bangla labels, for the role editor. The names come from
 * Permissions::ALL; a permission added there without a label here still shows (grouped by its prefix, labelled
 * by its name), so a new permission never disappears from the editor.
 */
final class PermissionCatalog
{
    /** @var array<string, array{0: string, 1: string}> group => [en, bn] */
    private const GROUPS = [
        'access' => ['Staff and access', 'স্টাফ ও অ্যাক্সেস'],
        'catalog' => ['Catalog', 'ক্যাটালগ'],
        'inventory' => ['Inventory', 'ইনভেন্টরি'],
        'orders' => ['Orders', 'অর্ডার'],
        'payments' => ['Payments', 'পেমেন্ট'],
        'shipping' => ['Shipping and delivery', 'শিপিং ও ডেলিভারি'],
        'customers' => ['Customers', 'কাস্টমার'],
        'marketing' => ['Marketing and content', 'মার্কেটিং ও কনটেন্ট'],
        'returns' => ['Returns', 'রিটার্ন'],
        'engagement' => ['Reviews and support', 'রিভিউ ও সাপোর্ট'],
        'reports' => ['Reports', 'রিপোর্ট'],
        'settings' => ['Settings', 'সেটিংস'],
        'notifications' => ['Notifications', 'নোটিফিকেশন'],
        'media' => ['Media', 'মিডিয়া'],
    ];

    /** @var array<string, array{0: string, 1: string, 2: string}> permission => [group, en, bn] */
    private const LABELS = [
        'staff.view' => ['access', 'View staff', 'স্টাফ দেখা'],
        'staff.manage' => ['access', 'Manage staff', 'স্টাফ পরিচালনা'],
        'roles.manage' => ['access', 'Manage roles and permissions', 'রোল ও পারমিশন পরিচালনা'],
        'audit-logs.view' => ['access', 'View the audit log', 'অডিট লগ দেখা'],
        'catalog.view' => ['catalog', 'View products and categories', 'পণ্য ও ক্যাটাগরি দেখা'],
        'catalog.manage' => ['catalog', 'Manage products and categories', 'পণ্য ও ক্যাটাগরি পরিচালনা'],
        'inventory.view' => ['inventory', 'View stock', 'স্টক দেখা'],
        'inventory.adjust' => ['inventory', 'Receive and adjust stock', 'স্টক গ্রহণ ও সমন্বয়'],
        'orders.view' => ['orders', 'View orders', 'অর্ডার দেখা'],
        'orders.manage' => ['orders', 'Confirm and process orders', 'অর্ডার নিশ্চিত ও প্রসেস করা'],
        'orders.cancel' => ['orders', 'Cancel orders', 'অর্ডার বাতিল করা'],
        'payments.view' => ['payments', 'View payments', 'পেমেন্ট দেখা'],
        'payments.refund' => ['payments', 'Refund payments', 'পেমেন্ট রিফান্ড'],
        'cod-settlements.view' => ['payments', 'View COD settlements', 'COD সেটেলমেন্ট দেখা'],
        'cod-settlements.manage' => ['payments', 'Manage COD settlements', 'COD সেটেলমেন্ট পরিচালনা'],
        'shipments.view' => ['shipping', 'View shipments', 'শিপমেন্ট দেখা'],
        'shipments.manage' => ['shipping', 'Manage shipments', 'শিপমেন্ট পরিচালনা'],
        'delivery-zones.view' => ['shipping', 'View delivery zones', 'ডেলিভারি জোন দেখা'],
        'delivery-zones.manage' => ['shipping', 'Manage delivery zones', 'ডেলিভারি জোন পরিচালনা'],
        'customers.view' => ['customers', 'View customers', 'কাস্টমার দেখা'],
        'customers.manage' => ['customers', 'Block and unblock customers', 'কাস্টমার ব্লক ও আনব্লক'],
        'coupons.view' => ['marketing', 'View coupons', 'কুপন দেখা'],
        'coupons.manage' => ['marketing', 'Manage coupons', 'কুপন পরিচালনা'],
        'cms.manage' => ['marketing', 'Manage banners, home sections and pages', 'ব্যানার, হোম সেকশন ও পেজ পরিচালনা'],
        'returns.view' => ['returns', 'View returns', 'রিটার্ন দেখা'],
        'returns.manage' => ['returns', 'Manage returns', 'রিটার্ন পরিচালনা'],
        'reviews.moderate' => ['engagement', 'Moderate reviews', 'রিভিউ মডারেশন'],
        'support.view' => ['engagement', 'View support tickets', 'সাপোর্ট টিকেট দেখা'],
        'support.reply' => ['engagement', 'Reply to support tickets', 'সাপোর্ট টিকেটে উত্তর দেওয়া'],
        'reports.view' => ['reports', 'View reports', 'রিপোর্ট দেখা'],
        'settings.view' => ['settings', 'View settings', 'সেটিংস দেখা'],
        'settings.update' => ['settings', 'Change settings', 'সেটিংস পরিবর্তন'],
        'notifications.view' => ['notifications', 'View notification logs', 'নোটিফিকেশন লগ দেখা'],
        'notifications.manage' => ['notifications', 'Manage notification templates', 'নোটিফিকেশন টেমপ্লেট পরিচালনা'],
        'media.upload' => ['media', 'Upload media', 'মিডিয়া আপলোড'],
    ];

    /**
     * @return list<array{module: string, label_en: string, label_bn: string, permissions: list<array{name: string, label_en: string, label_bn: string}>}>
     */
    public static function grouped(): array
    {
        $groups = [];
        foreach (Permissions::ALL as $name) {
            [$group, $en, $bn] = self::LABELS[$name] ?? [explode('.', $name)[0], ucfirst(str_replace(['.', '-'], ' ', $name)), ucfirst(str_replace(['.', '-'], ' ', $name))];
            $groups[$group][] = ['name' => $name, 'label_en' => $en, 'label_bn' => $bn];
        }

        $out = [];
        foreach ($groups as $group => $permissions) {
            [$en, $bn] = self::GROUPS[$group] ?? [ucfirst($group), ucfirst($group)];
            $out[] = ['module' => $group, 'label_en' => $en, 'label_bn' => $bn, 'permissions' => $permissions];
        }
        usort($out, fn ($a, $b) => (array_search($a['module'], array_keys(self::GROUPS), true) ?: 99) <=> (array_search($b['module'], array_keys(self::GROUPS), true) ?: 99));

        return $out;
    }
}
