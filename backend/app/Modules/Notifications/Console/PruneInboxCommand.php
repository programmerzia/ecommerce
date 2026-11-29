<?php

namespace App\Modules\Notifications\Console;

use App\Modules\Notifications\Models\CustomerNotification;
use Illuminate\Console\Command;

class PruneInboxCommand extends Command
{
    protected $signature = 'notifications:prune-inbox {--days=90}';

    protected $description = 'Delete customer inbox messages older than the given number of days (default 90)';

    public function handle(): int
    {
        $count = CustomerNotification::query()->where('created_at', '<', now()->subDays((int) $this->option('days')))->delete();
        $this->info("Deleted {$count} inbox messages.");

        return self::SUCCESS;
    }
}
