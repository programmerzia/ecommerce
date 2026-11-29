<?php

namespace App\Modules\Engagement\Queries;

use App\Modules\Engagement\Enums\TicketStatus;
use App\Modules\Engagement\Models\SupportTicket;
use App\Modules\Identity\Contracts\StaffDirectory;
use App\Modules\Orders\Contracts\OrderDirectory;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

final class TicketQueries
{
    /** @param  array<string, mixed>  $filters  validated by ListTicketsRequest */
    public static function adminList(array $filters, int $perPage): LengthAwarePaginator
    {
        $page = SupportTicket::query()
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['category'] ?? null, fn ($q, $category) => $q->where('category', $category))
            ->when($filters['assignee'] ?? null, fn ($q, $a) => $a === 'none' ? $q->whereNull('assigned_to') : $q->where('assigned_to', (int) $a))
            ->when($filters['q'] ?? null, function ($q, $term) {
                $like = '%'.addcslashes($term, '\\%_').'%';
                $q->where(fn ($w) => $w->where('ticket_number', 'like', $like)->orWhere('subject', 'like', $like)
                    ->orWhere('name', 'like', $like)->orWhere('phone', 'like', $like));
            })
            ->orderByDesc('last_message_at')->orderByDesc('id')
            ->paginate($perPage);

        self::attachOrders($page->getCollection());

        return $page;
    }

    /** @return array<string, int> ticket count per status, every status present */
    public static function statusCounts(): array
    {
        $rows = SupportTicket::query()->toBase()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status');

        return collect(TicketStatus::cases())->mapWithKeys(fn ($s) => [$s->value => (int) ($rows[$s->value] ?? 0)])->all();
    }

    /** Hangs the order's number and public id on each ticket as the plain attribute `order`. */
    public static function attachOrders(Collection $tickets): void
    {
        $ids = $tickets->pluck('order_id')->filter()->unique()->values()->all();
        $refs = $ids === [] ? [] : app(OrderDirectory::class)->references($ids);

        foreach ($tickets as $ticket) {
            $ref = $refs[$ticket->order_id] ?? null;
            $ticket->setAttribute('order', $ref === null ? null : ['id' => $ref->publicId, 'order_number' => $ref->orderNumber]);
        }
    }

    /** One ticket for the admin detail: messages in order, staff names for assignee and authors, the order label. */
    public static function adminDetail(SupportTicket $ticket): SupportTicket
    {
        $ticket->load('messages');
        self::attachOrders(new Collection([$ticket]));

        $staffIds = $ticket->messages->where('author_type', 'staff')->pluck('author_id')->push($ticket->assigned_to)->filter()->unique()->values()->all();
        $names = $staffIds === [] ? [] : app(StaffDirectory::class)->names($staffIds);

        $ticket->setAttribute('assignee_name', $names[$ticket->assigned_to] ?? null);
        foreach ($ticket->messages as $message) {
            $message->setAttribute('author_name', $message->author_type === 'staff' ? ($names[$message->author_id] ?? null) : $ticket->name);
        }

        return $ticket;
    }

    /** One ticket for its owner: public messages and the order label. */
    public static function ownerDetail(SupportTicket $ticket): SupportTicket
    {
        $ticket->load('messages');
        self::attachOrders(new Collection([$ticket]));

        return $ticket;
    }
}
