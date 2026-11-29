<?php

namespace App\Modules\Engagement\Http\Controllers;

use App\Modules\Engagement\Actions\AddCustomerMessage;
use App\Modules\Engagement\Actions\CloseTicket;
use App\Modules\Engagement\Actions\CreateTicket;
use App\Modules\Engagement\Http\Requests\CreateTicketRequest;
use App\Modules\Engagement\Http\Requests\LookupTicketRequest;
use App\Modules\Engagement\Http\Requests\TicketMessageRequest;
use App\Modules\Engagement\Http\Resources\TicketResource;
use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Engagement\Queries\TicketQueries;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use App\Platform\Support\BdPhone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ENG-03 customer and guest endpoints. A signed-in customer only ever reaches their own tickets (404 otherwise). */
class TicketController
{
    public function store(CreateTicketRequest $request, CreateTicket $action): JsonResponse
    {
        $ticket = $action->handle($request->user('customer'), $request->validated());

        return ApiResponse::created(TicketResource::make(TicketQueries::ownerDetail($ticket)), __('Your request was sent. Your ticket number is :number', ['number' => $ticket->ticket_number]));
    }

    public function index(Request $request): JsonResponse
    {
        $page = SupportTicket::query()->where('customer_id', $request->user()->id)->orderByDesc('last_message_at')->orderByDesc('id')->paginate(Pagination::perPage($request));
        TicketQueries::attachOrders($page->getCollection());

        return ApiResponse::paginated($page, TicketResource::class);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return ApiResponse::success(TicketResource::make(TicketQueries::ownerDetail($this->own($request, $id))));
    }

    public function message(TicketMessageRequest $request, string $id, AddCustomerMessage $action): JsonResponse
    {
        $action->handle($request->user(), $this->own($request, $id), $request->validated());

        return ApiResponse::created(TicketResource::make(TicketQueries::ownerDetail($this->own($request, $id))), __('Message sent'));
    }

    public function close(Request $request, string $id, CloseTicket $action): JsonResponse
    {
        return ApiResponse::success(TicketResource::make(TicketQueries::ownerDetail($action->handle($this->own($request, $id)))), __('Request closed'));
    }

    /** A guest reads their ticket with the number they were given and the phone they used. */
    public function lookup(LookupTicketRequest $request): JsonResponse
    {
        $ticket = SupportTicket::query()->where('ticket_number', strtoupper(trim($request->validated('number'))))
            ->where('phone', BdPhone::normalize($request->validated('phone')))->firstOrFail();

        return ApiResponse::success(TicketResource::make(TicketQueries::ownerDetail($ticket)));
    }

    private function own(Request $request, string $id): SupportTicket
    {
        return SupportTicket::query()->where('customer_id', $request->user()->id)->where('public_id', $id)->firstOrFail();
    }
}
