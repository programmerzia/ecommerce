<?php

namespace App\Modules\Payments\Http\Controllers\Admin;

use App\Modules\Payments\Actions\ListRefunds;
use App\Modules\Payments\Contracts\PaymentRefunds;
use App\Modules\Payments\Contracts\RefundRequest;
use App\Modules\Payments\Http\Requests\ListRefundsRequest;
use App\Modules\Payments\Http\Requests\StoreRefundRequest;
use App\Modules\Payments\Http\Resources\RefundResource;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Money\Money;
use Illuminate\Http\JsonResponse;

/** PAY-08. The routes name payments.refund (write, idempotent) and payments.view (list). */
class RefundController
{
    public function index(ListRefundsRequest $request, ListRefunds $action): JsonResponse
    {
        $filters = $request->safe()->only(['status', 'method', 'q', 'date_from', 'date_to']);

        return ApiResponse::paginated($action->handle($filters, Pagination::perPage($request)), RefundResource::class);
    }

    public function store(string $id, StoreRefundRequest $request, PaymentRefunds $refunds): JsonResponse
    {
        $refund = $refunds->refund(new RefundRequest(
            amount: Money::fromPoisha((int) $request->input('amount')),
            method: $request->input('method'),
            staffId: $request->user()->id,
            paymentPublicId: $id,
            reference: $request->input('reference'),
            note: $request->input('note'),
        ));

        return ApiResponse::created(RefundResource::make($refund), __('Refund recorded'));
    }
}
