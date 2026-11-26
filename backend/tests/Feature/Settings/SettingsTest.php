<?php

use App\Platform\Audit\AuditLog;
use App\Platform\Money\Money;
use App\Platform\Settings\Setting;
use App\Platform\Settings\SettingDefinitions;
use App\Platform\Settings\Settings;

it('lists settings with defaults', function () {
    actingAsStaff('admin');

    $this->getJson('/api/v1/admin/settings')
        ->assertOk()
        ->assertJsonFragment(['key' => 'return_window_days', 'value' => 7])
        ->assertJsonFragment(['key' => 'free_delivery_threshold', 'value' => ['amount' => 200000, 'currency' => 'BDT']]);
});

it('updates settings, casts, caches and audits', function () {
    actingAsStaff('super-admin');

    $this->putJson('/api/v1/admin/settings', ['settings' => ['return_window_days' => 10, 'cod_limit' => 2000000]])
        ->assertOk();

    expect(Settings::get('return_window_days'))->toBe(10)
        ->and(Settings::get('cod_limit'))->toEqual(Money::fromPoisha(2000000));
    $logs = AuditLog::where('action', 'setting.updated')->orderBy('id')->get();
    expect($logs)->toHaveCount(2);
    $log = $logs->first(fn ($l) => isset($l->new_values['return_window_days']));
    expect($log->old_values)->toBe(['return_window_days' => 7])->and($log->new_values)->toBe(['return_window_days' => 10]);
});

it('rejects unknown keys and unauthorised staff', function () {
    actingAsStaff('super-admin');
    $this->putJson('/api/v1/admin/settings', ['settings' => ['nope' => 1]])->assertStatus(422);
    expect(fn () => Settings::get('nope'))->toThrow(InvalidArgumentException::class);

    actingAsStaff('admin');
    $this->putJson('/api/v1/admin/settings', ['settings' => ['return_window_days' => 1]])->assertForbidden();
});

/*
| Platform: Settings:: (the typed store behind the endpoint).
*/

describe('Settings platform', function () {
    it('returns the registry default when no row exists, with the PHP type of each setting', function () {
        expect(Settings::get('return_window_days'))->toBeInt()->toBe(7)
            ->and(Settings::get('vat_rate_bp'))->toBeInt()->toBe(0)
            ->and(Settings::get('store_name'))->toBeString()->toBe('My Store')
            ->and(Settings::get('free_delivery_threshold'))->toBeInstanceOf(Money::class)
            ->and(Settings::get('free_delivery_threshold')->poisha)->toBe(200000)
            ->and(Settings::get('cod_limit'))->toBeInstanceOf(Money::class)
            ->and(Settings::get('cod_limit')->poisha)->toBe(1500000);

        expect(AuditLog::count())->toBe(0);
    });

    it('throws on unknown keys for get and set', function () {
        expect(fn () => Settings::get('nope'))->toThrow(InvalidArgumentException::class);
        expect(fn () => Settings::set('nope', 1))->toThrow(InvalidArgumentException::class);
        expect(AuditLog::count())->toBe(0);
    });

    it('rejects a float and a non-integer string for a money key', function (mixed $bad) {
        expect(fn () => Settings::set('cod_limit', $bad))->toThrow(InvalidArgumentException::class);
        expect(Settings::get('cod_limit')->poisha)->toBe(1500000);
        expect(AuditLog::count())->toBe(0);
    })->with([
        'float' => [15000.5],
        'whole float' => [15000.0],
        'decimal string' => ['15000.50'],
        'text' => ['abc'],
    ]);

    it('accepts a Money object and integer poisha for a money key', function () {
        Settings::set('cod_limit', Money::fromPoisha(2500000));
        expect(Settings::get('cod_limit'))->toEqual(Money::fromPoisha(2500000));

        Settings::set('cod_limit', 3000000);
        expect(Settings::get('cod_limit'))->toEqual(Money::fromPoisha(3000000));
    });

    it('persists a set value and returns it on the next get, invalidating the cache', function () {
        // Populate the cache first so the test proves it is forgotten on write.
        expect(Settings::get('return_window_days'))->toBe(7);

        Settings::set('return_window_days', 10);

        expect(Settings::get('return_window_days'))->toBe(10)
            ->and(Setting::where('key', 'return_window_days')->value('value'))->toBe('10');
    });

    it('writes no extra audit row when the same value is set again', function () {
        Settings::set('return_window_days', 10);
        Settings::set('return_window_days', 10);

        expect(AuditLog::where('action', 'setting.updated')->count())->toBe(1);
    });

    it('setMany writes one audit row per changed key with old and new values', function () {
        Settings::set('return_window_days', 10);
        AuditLog::query()->delete();

        Settings::setMany([
            'return_window_days' => 14,        // changed
            'store_name' => 'Renamed Store',   // changed
            'vat_rate_bp' => 0,                // unchanged: default already 0
        ]);

        $logs = AuditLog::where('action', 'setting.updated')->orderBy('id')->get();
        expect($logs)->toHaveCount(2)
            ->and($logs[0]->old_values)->toBe(['return_window_days' => 10])
            ->and($logs[0]->new_values)->toBe(['return_window_days' => 14])
            ->and($logs[1]->old_values)->toBe(['store_name' => 'My Store'])
            ->and($logs[1]->new_values)->toBe(['store_name' => 'Renamed Store']);

        expect(Settings::get('return_window_days'))->toBe(14)
            ->and(Settings::get('store_name'))->toBe('Renamed Store');
    });

    it('registers every setting with a type the store can cast', function () {
        foreach (SettingDefinitions::all() as $definition) {
            expect(in_array($definition->type, ['int', 'bool', 'string', 'money', 'json'], true))->toBeTrue($definition->key);
        }
    });
});

/*
| HTTP: GET and PUT /api/v1/admin/settings.
*/

describe('Settings HTTP', function () {
    it('returns 401 to an unauthenticated caller on GET and PUT', function () {
        $this->getJson('/api/v1/admin/settings')->assertStatus(401);
        $this->putJson('/api/v1/admin/settings', ['settings' => ['return_window_days' => 10]])->assertStatus(401);
    });

    it('returns 403 to a staff member without settings.view', function () {
        actingAsStaff(null);

        $this->getJson('/api/v1/admin/settings')->assertForbidden();
    });

    it('returns the super-admin list with money as {amount, currency}', function () {
        actingAsStaff('super-admin');

        $response = $this->getJson('/api/v1/admin/settings')->assertOk();

        $items = collect($response->json('data'));
        expect($items)->toHaveCount(count(SettingDefinitions::all()));

        $threshold = $items->firstWhere('key', 'free_delivery_threshold');
        expect($threshold)->toMatchArray([
            'key' => 'free_delivery_threshold',
            'group' => 'shipping',
            'type' => 'money',
            'value' => ['amount' => 200000, 'currency' => 'BDT'],
            'default' => ['amount' => 200000, 'currency' => 'BDT'],
        ]);
        expect($items->firstWhere('key', 'return_window_days'))->toMatchArray([
            'type' => 'int',
            'value' => 7,
            'default' => 7,
        ]);
        expect($items->firstWhere('key', 'store_name')['value'])->toBe('My Store');
    });

    it('returns 403 to the admin role, which has settings.view but not settings.update', function () {
        actingAsStaff('admin');

        $this->putJson('/api/v1/admin/settings', ['settings' => ['return_window_days' => 1]])
            ->assertForbidden();
        expect(Settings::get('return_window_days'))->toBe(7);
    });

    it('returns 422 for an unknown key', function () {
        actingAsStaff('super-admin');

        $this->putJson('/api/v1/admin/settings', ['settings' => ['nope' => 1]])
            ->assertStatus(422)
            ->assertJsonPath('code', 'VALIDATION_FAILED')
            ->assertJsonStructure(['errors' => ['settings.nope']]);
    });

    it('returns 422 for a string given to an int key', function () {
        actingAsStaff('super-admin');

        $this->putJson('/api/v1/admin/settings', ['settings' => ['return_window_days' => 'ten']])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['settings.return_window_days']]);
        expect(Settings::get('return_window_days'))->toBe(7);
    });

    it('returns 422 for a float given to a money key', function () {
        actingAsStaff('super-admin');

        $this->putJson('/api/v1/admin/settings', ['settings' => ['cod_limit' => 15000.5]])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['settings.cod_limit']]);
        expect(Settings::get('cod_limit')->poisha)->toBe(1500000);
    });

    it('updates several keys in one request', function () {
        actingAsStaff('super-admin');

        $this->putJson('/api/v1/admin/settings', ['settings' => [
            'return_window_days' => 14,
            'cod_limit' => 2000000,
            'store_name' => 'Shop',
            'store_email' => 'help@example.test',
        ]])
            ->assertOk()
            ->assertJsonFragment(['key' => 'return_window_days', 'value' => 14])
            ->assertJsonFragment(['key' => 'cod_limit', 'value' => ['amount' => 2000000, 'currency' => 'BDT']]);

        expect(Settings::get('return_window_days'))->toBe(14)
            ->and(Settings::get('cod_limit'))->toEqual(Money::fromPoisha(2000000))
            ->and(Settings::get('store_name'))->toBe('Shop')
            ->and(Settings::get('store_email'))->toBe('help@example.test');

        expect(AuditLog::where('action', 'setting.updated')->count())->toBe(4);
    });

    // Sent as a raw body because putJson() encodes 2000000.0 as the integer 2000000.
    it('returns 422 for a whole-number float given to a money key', function () {
        actingAsStaff('super-admin');

        $this->call('PUT', '/api/v1/admin/settings', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT' => 'application/json',
        ], '{"settings":{"cod_limit":2000000.0}}')
            ->assertStatus(422);
        expect(Settings::get('cod_limit')->poisha)->toBe(1500000);
    });
});
