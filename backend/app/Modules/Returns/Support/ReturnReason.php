<?php

namespace App\Modules\Returns\Support;

/** Why an item comes back (RET-01, PRD Module 13). Fixed list; labels in both languages through `GET /returns/reasons`. */
enum ReturnReason: string
{
    case Damaged = 'damaged';
    case Defective = 'defective';
    case WrongItem = 'wrong_item';
    case WrongSize = 'wrong_size';
    case NotAsDescribed = 'not_as_described';

    public function labelEn(): string
    {
        return match ($this) {
            self::Damaged => 'Damaged on arrival',
            self::Defective => 'Defective or not working',
            self::WrongItem => 'Wrong item sent',
            self::WrongSize => 'Wrong size',
            self::NotAsDescribed => 'Not as described',
        };
    }

    public function labelBn(): string
    {
        return match ($this) {
            self::Damaged => 'পৌঁছানোর সময় ক্ষতিগ্রস্ত',
            self::Defective => 'ত্রুটিপূর্ণ বা কাজ করে না',
            self::WrongItem => 'ভুল পণ্য পাঠানো হয়েছে',
            self::WrongSize => 'ভুল সাইজ',
            self::NotAsDescribed => 'বর্ণনার সাথে মেলে না',
        };
    }

    /** The store's fault: with every unit of the order returned for one of these, the delivery charge may be refunded. */
    public function isStoreFault(): bool
    {
        return in_array($this, [self::Damaged, self::WrongItem], true);
    }
}
