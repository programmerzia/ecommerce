<?php

namespace App\Modules\Promotions\Actions;

use App\Modules\Promotions\Models\Coupon;
use App\Platform\Audit\Audit;
use Illuminate\Support\Facades\DB;

/** Creates `count` coupons with the same terms and unique random codes `PREFIX-XXXXXXXX` (one audit row for the batch). */
class BulkGenerateCoupons
{
    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no 0/O/1/I: codes get read out over the phone

    /**
     * @param  array<string, mixed>  $data  validated by BulkGenerateCouponsRequest (the terms of a normal coupon + prefix and count)
     * @return list<Coupon>
     */
    public function handle(array $data): array
    {
        $prefix = $data['prefix'];
        $count = (int) $data['count'];
        $terms = array_diff_key($data, ['prefix' => 1, 'count' => 1]);

        return DB::transaction(function () use ($prefix, $count, $terms) {
            $codes = $this->codes($prefix, $count);
            $made = [];
            foreach ($codes as $code) {
                $coupon = new Coupon(CouponWriter::columns($terms + ['code' => $code]));
                CouponWriter::normalise($coupon);
                $coupon->save();
                CouponWriter::syncScopes($coupon, $terms);
                $made[] = $coupon;
            }

            Audit::record('coupon.bulk_generated', null, null, ['prefix' => $prefix, 'count' => $count, 'first' => $codes[0], 'last' => $codes[$count - 1]]);

            return $made;
        });
    }

    /** @return list<string> */
    private function codes(string $prefix, int $count): array
    {
        $codes = [];
        while (count($codes) < $count) {
            $batch = [];
            while (count($batch) < $count - count($codes)) {
                $suffix = '';
                for ($i = 0; $i < 8; $i++) {
                    $suffix .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
                }
                $batch[$prefix.'-'.$suffix] = true;
            }
            $taken = Coupon::query()->whereIn('code', array_keys($batch))->pluck('code')->all();
            $codes = array_values(array_unique([...$codes, ...array_diff(array_keys($batch), $taken)]));
        }

        return array_slice($codes, 0, $count);
    }
}
