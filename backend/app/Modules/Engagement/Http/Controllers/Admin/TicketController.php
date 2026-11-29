<?php

namespace App\Modules\Engagement\Http\Controllers\Admin;

use App\Modules\Engagement\Actions\StaffReplyToTicket;
use App\Modules\Engagement\Actions\UpdateTicket;
use App\Modules\Engagement\Http\Requests\Admin\ListTicketsRequest;
use App\Modules\Engagement\Http\Requests\Admin\StaffReplyRequest;
use App\Modules\Engagement\Http\Requests\Admin\UpdateTicketRequest;
use App\Modules\Engagement\Http\Resources\AdminTicketResource;
use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Engagement\Queries\TicketQueries;
use App\Modules\Engagement\Support\MetaResponse;
use App\Platform\Http\ApiResponse;
use App\Platform\Http\Pagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** ENG-03 staff endpoints. Reading needs `support.view`; everything that writes needs `support.reply`. */
class TicketController
{
    public function index(ListTicketsRequest $request): JsonResponse
    {
        $page = TicketQueries::adminList($request->validated(), Pagination::perPage($request));

        return MetaResponse::paginated($page, AdminTicketResource::class, ['counts' => TicketQueries::statusCounts()]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        return ApiResponse::success(AdminTicketResource::make(TicketQueries::adminDetail($this->find($id))));
    }

    public function reply(StaffReplyRequest $request, string $id, StaffReplyToTicket $action): JsonResponse
    {
        $action->handle($this->find($id), $request->user(), $request->validated('body'), internal: false);

        return ApiResponse::created(AdminTicketResource::make(TicketQueries::adminDetail($this->find($id))), __('Reply sent'));
    }

    public function note(StaffReplyRequest $request, string $id, StaffReplyToTicket $action): JsonResponse
    {
        $action->handle($this->find($id), $request->user(), $request->validated('body'), internal: true);

        return ApiResponse::created(AdminTicketResource::make(TicketQueries::adminDetail($this->find($id))), __('Note added'));
    }

    public function update(UpdateTicketRequest $request, string $id, UpdateTicket $action): JsonResponse
    {
        $ticket = $action->handle($this->find($id), $request->validated());

        return ApiResponse::success(AdminTicketResource::make(TicketQueries::adminDetail($ticket)), __('Ticket updated'));
    }

    private function find(string $id): SupportTicket
    {
        return SupportTicket::query()->where('public_id', $id)->firstOrFail();
    }
}
