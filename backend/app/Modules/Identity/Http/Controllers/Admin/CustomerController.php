<?php

namespace App\Modules\Identity\Http\Controllers\Admin;

use App\Modules\Identity\Actions\SetCustomerBlocked;
use App\Modules\Identity\Http\Requests\BlockCustomerRequest;
use App\Modules\Identity\Http\Requests\ListCustomersRequest;
use App\Modules\Identity\Http\Resources\AdminCustomerResource;
use App\Modules\Identity\Http\Resources\CustomerOrderRowResource;
use App\Modules\Identity\Models\Customer;
use App\Modules\Orders\Contracts\CustomerOrders;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Support\BdPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** FND-12. Customers are addressed by their public id (ULID). */
class CustomerController
{
    public function index(ListCustomersRequest $request): JsonResponse
    {
        $filters = $request->validated();

        $customers = Customer::query()
            ->when($filters['status'] ?? null, fn ($q, $v) => $q->where('status', $v))
            ->when($filters['q'] ?? null, fn ($q, $v) => $this->search($q, $v))
            ->orderByDesc('created_at')->orderByDesc('id')
            ->paginate(Pagination::perPage($request));

        return ApiResponse::paginated($customers, AdminCustomerResource::class);
    }

    /** The customer with their order totals and the newest orders (the full history is `orders()`). */
    public function show(Customer $customer, CustomerOrders $orders): JsonResponse
    {
        $summary = $orders->summary($customer->id);

        return ApiResponse::success(AdminCustomerResource::make($customer)->resolve() + [
            'stats' => [
                'orders' => $summary['orders'],
                'cancelled_orders' => $summary['cancelled'],
                'total_spent' => $summary['spent'],
                'last_order_at' => $summary['last_order_at']?->toIso8601String(),
            ],
            'recent_orders' => CustomerOrderRowResource::collection($orders->page($customer->id, 10)->getCollection())->resolve(),
        ]);
    }

    public function orders(Request $request, Customer $customer, CustomerOrders $orders): JsonResponse
    {
        return ApiResponse::paginated($orders->page($customer->id, Pagination::perPage($request)), CustomerOrderRowResource::class);
    }

    public function block(BlockCustomerRequest $request, Customer $customer, SetCustomerBlocked $action): JsonResponse
    {
        return ApiResponse::success(AdminCustomerResource::make($action->handle($customer, true, $request->validated('reason'))), __('Customer blocked'));
    }

    public function unblock(BlockCustomerRequest $request, Customer $customer, SetCustomerBlocked $action): JsonResponse
    {
        return ApiResponse::success(AdminCustomerResource::make($action->handle($customer, false, $request->validated('reason'))), __('Customer unblocked'));
    }

    private function search($query, string $term)
    {
        $like = addcslashes(trim($term), '%_\\');
        $digits = preg_replace('/\D+/', '', $term);
        $phone = BdPhone::normalize($term);

        return $query->where(function ($q) use ($like, $digits, $phone) {
            $q->where('name', 'like', '%'.$like.'%')->orWhere('email', 'like', '%'.$like.'%');
            if ($phone !== null) {
                $q->orWhere('phone', $phone);
            } elseif (strlen($digits) >= 4) {
                $q->orWhere('phone', 'like', '%'.ltrim($digits, '0').'%');
            }
        });
    }
}
