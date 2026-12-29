<?php

namespace App\Support;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Reads and writes the records of the shop. Each list has its own table: a few columns to search on, and the whole
 * record in `data` in the exact shape the website uses.
 */
class Rec
{
    private const COLUMNS = [
        'categories' => ['slug'], 'brands' => ['slug'], 'products' => ['slug', 'status'], 'coupons' => ['code'],
        'orders' => ['status'], 'requests' => ['kind', 'status', 'mobile'], 'reviews' => ['pid', 'status'], 'movements' => ['sku'], 'audits' => ['action'],
    ];

    public static function query(string $list)
    {
        return DB::table($list);
    }

    public static function decode(object $row): array
    {
        return json_decode($row->data, true);
    }

    /** Newest first for logs and orders, oldest first for the rest. */
    public static function all(string $list, ?callable $where = null, int $limit = 5000): array
    {
        $q = self::query($list);
        if ($where) {
            $where($q);
        }
        $new = in_array($list, ['orders', 'requests', 'reviews', 'movements', 'audits', 'media'], true);
        if ($new) {
            $q->orderByDesc('created_at');
        }

        return $q->orderBy('seq', $new ? 'desc' : 'asc')->limit($limit)->get(['data'])->map(self::decode(...))->all();
    }

    public static function find(string $list, string $id, bool $lock = false): ?array
    {
        $q = self::query($list)->where('id', $id);
        $row = ($lock ? $q->lockForUpdate() : $q)->first();

        return $row ? self::decode($row) : null;
    }

    public static function put(string $list, array $item, array $extra = []): array
    {
        $id = (string) ($list === 'orders' ? $item['no'] : $item['id']);
        $cols = ['data' => json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), 'updated_at' => now()->format('Y-m-d H:i:s.v'), ...$extra];
        foreach (self::COLUMNS[$list] ?? [] as $c) {
            $cols[$c] = $item[$c] ?? null;
        }
        if ($list === 'orders') {
            $cols['mobile'] = $item['customer']['mobile'] ?? null;
        }
        if (self::query($list)->where('id', $id)->exists()) {
            self::query($list)->where('id', $id)->update($cols);
        } else {
            $at = $item['createdAt'] ?? $item['at'] ?? null;
            self::query($list)->insert([...$cols, 'id' => $id, 'demo' => (bool) ($item['demo'] ?? false), 'created_at' => is_string($at) ? Carbon::parse($at)->utc() : now()]);
        }

        return $item;
    }

    public static function delete(string $list, string $id): void
    {
        self::query($list)->where('id', $id)->delete();
    }

    public static function setting(string $key, mixed $default = []): mixed
    {
        $v = DB::table('settings')->where('key', $key)->value('value');

        return $v === null ? $default : json_decode($v, true);
    }

    public static function setSetting(string $key, mixed $value): void
    {
        $row = ['value' => json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), 'updated_at' => now()];
        DB::table('settings')->updateOrInsert(['key' => $key], $row);
    }

    /** The next number of a series, such as orders. Call it inside a transaction, so two orders cannot get the same one. */
    public static function next(string $series): int
    {
        DB::table('settings')->insertOrIgnore(['key' => "next_$series", 'value' => '0']);
        $n = (int) DB::table('settings')->where('key', "next_$series")->lockForUpdate()->value('value') + 1;
        DB::table('settings')->where('key', "next_$series")->update(['value' => (string) $n]);

        return $n;
    }

    public static function uid(): string
    {
        return strtolower(\Illuminate\Support\Str::random(10));
    }

    public static function now(): string
    {
        return now()->toISOString();
    }
}
