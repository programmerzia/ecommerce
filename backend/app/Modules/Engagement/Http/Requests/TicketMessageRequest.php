<?php

namespace App\Modules\Engagement\Http\Requests;

use App\Modules\Engagement\Support\TicketAttachments;
use Illuminate\Foundation\Http\FormRequest;

class TicketMessageRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'message' => ['required', 'string', 'min:2', 'max:5000'],
            'attachments' => ['sometimes', 'array', 'max:'.TicketAttachments::MAX],
            'attachments.*' => ['string', 'size:26'],
        ];
    }
}
