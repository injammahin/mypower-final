<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/** Prices, coupons, stock and the order rules. The website shows the same numbers, but only these count. */
class Shop
{
    public const FLOWS = [
        'delivery' => ['pending', 'confirmed', 'processing', 'ready', 'shipped', 'delivered'],
        'pickup' => ['pending', 'confirmed', 'processing', 'pickup', 'completed'],
    ];

    public const REASON = ['cancelled', 'return_requested', 'returned'];

    public static function open(array $o): bool
    {
        return in_array($o['status'], ['pending', 'confirmed', 'processing', 'ready', 'pickup'], true);
    }

    /** The only moves an order may make. */
    public static function next(array $o): array
    {
        $flow = self::FLOWS[$o['fulfilment'] ?? 'delivery'];
        $end = end($flow);
        if ($o['status'] === 'return_requested') {
            return ['returned', $end];
        }
        if ($o['status'] === $end) {
            return ['return_requested'];
        }
        $i = array_search($o['status'], $flow, true);
        if ($i === false) {
            return [];
        }

        return $o['status'] === 'shipped' ? [$flow[$i + 1]] : [$flow[$i + 1], 'cancelled'];
    }

    public static function inside(array $categories, array $p, string $slug): bool
    {
        $parents = array_column($categories, 'parent', 'slug');
        foreach ([$p['category'], ...($p['extra'] ?? [])] as $x) {
            if ($x === $slug || ($parents[$x] ?? null) === $slug) {
                return true;
            }
        }

        return false;
    }

    /** Joins [{ vid, qty }] with the live products. With $lock the product rows stay locked until the order is saved. */
    public static function lines(array $cart, bool $lock = false): array
    {
        $lines = [];
        $wanted = [];
        foreach (array_slice($cart, 0, 60) as $l) {
            $qty = (int) ($l['qty'] ?? 0);
            if ($qty > 0 && $qty <= 999 && is_string($l['pid'] ?? null) && is_string($l['vid'] ?? null)) {
                $wanted[$l['vid']] = ['pid' => $l['pid'], 'qty' => ($wanted[$l['vid']]['qty'] ?? 0) + $qty];
            }
        }
        $q = Rec::query('products')->whereIn('id', array_column($wanted, 'pid'))->where('status', 'published')->orderBy('seq');
        $products = ($lock ? $q->lockForUpdate() : $q)->get()->map(Rec::decode(...))->keyBy('id');
        foreach ($wanted as $vid => $w) {
            $p = $products[$w['pid']] ?? null;
            foreach ($p['variants'] ?? [] as $v) {
                if ($v['id'] === (string) $vid) {
                    $lines[] = ['product' => $p, 'variant' => $v, 'qty' => $w['qty'], 'price' => $v['sale'] ?? $v['price']];
                }
            }
        }

        return $lines;
    }

    public static function coupon(?string $code): ?array
    {
        $row = $code ? Rec::query('coupons')->where('code', strtoupper(trim($code)))->first() : null;

        return $row ? Rec::decode($row) : null;
    }

    private static function couponBase(array $c, array $lines, array $categories): float
    {
        $n = 0;
        foreach ($lines as $l) {
            $ok = empty($c['categories']);
            foreach ($c['categories'] ?? [] as $slug) {
                $ok = $ok || self::inside($categories, $l['product'], $slug);
            }
            $n += $ok ? $l['price'] * $l['qty'] : 0;
        }

        return $n;
    }

    public static function couponUses(string $code): int
    {
        return Rec::query('orders')->where('status', '!=', 'cancelled')->where('data->totals->coupon', $code)->count();
    }

    /** Why a coupon cannot be used now, or null when it can. */
    public static function couponProblem(?array $c, array $lines, array $categories): ?string
    {
        $today = Carbon::now('Asia/Dhaka')->toDateString();
        if (! $c || empty($c['active']) || (! empty($c['end']) && $c['end'] < $today)) {
            return 'inactive';
        }
        if (! empty($c['start']) && $c['start'] > $today) {
            return 'early';
        }
        if (! empty($c['limit']) && self::couponUses($c['code']) >= $c['limit']) {
            return 'used';
        }
        $base = self::couponBase($c, $lines, $categories);

        return ! $base ? 'category' : ($base < ($c['minOrder'] ?? 0) ? 'min' : null);
    }

    public static function totals(array $lines, ?array $coupon, ?string $district, bool $pickup): array
    {
        $s = Rec::setting('settings');
        $categories = Rec::all('categories');
        $subtotal = array_sum(array_map(fn ($l) => $l['price'] * $l['qty'], $lines));
        $discount = 0;
        if ($coupon && ! self::couponProblem($coupon, $lines, $categories)) {
            $base = self::couponBase($coupon, $lines, $categories);
            $discount = $coupon['type'] === 'percent' ? round($base * $coupon['value'] / 100) : $coupon['value'];
            $discount = min($discount, ($coupon['maxDiscount'] ?? null) ?: $discount, $base);
        }
        $battery = array_map(fn ($l) => self::inside($categories, $l['product'], 'lithium-batteries'), $lines);
        $hasBattery = in_array(true, $battery, true);
        $hasParcel = in_array(false, $battery, true);
        $fee = $s['feeBattery'] ?? '';
        $byPhone = ! $pickup && $hasBattery && ($fee === '' || $fee === null);
        $delivery = $pickup ? 0 : ($hasParcel ? (float) ($district === 'Dhaka' ? $s['feeDhaka'] : $s['feeOutside']) : 0) + ($hasBattery && ! $byPhone ? (float) $fee : 0);
        $vatRate = (float) ($s['vat'] ?? 0);
        $vat = round(($subtotal - $discount) * $vatRate / 100);
        $total = $subtotal - $discount + $vat + $delivery;
        $advance = (float) ($s['batteryAdvance'] ?? 0);

        return [
            'subtotal' => $subtotal, 'discount' => $discount, 'coupon' => $discount ? $coupon['code'] : null, 'vat' => $vat, 'vatRate' => $vatRate,
            'delivery' => $delivery, 'pickup' => $pickup, 'batteryByPhone' => $byPhone, 'advance' => $hasBattery && $advance > 0 ? min($advance, $total) : 0,
            'total' => $total, 'hasBattery' => $hasBattery, 'onlyBattery' => $hasBattery && ! $hasParcel,
        ];
    }

    /** The same rules as the checkout page. */
    public static function ways(array $t): array
    {
        $s = Rec::setting('settings');
        $ways = array_keys(array_filter([
            'cod' => ! empty($s['payCod']) && ! $t['hasBattery'],
            'online' => ! empty($s['payOnline']),
            'emi' => ! empty($s['payEmi']) && $t['onlyBattery'],
            'request' => $t['onlyBattery'],
        ]));

        return $ways ?: ['cod'];
    }

    // Stock: `at` holds the units free to sell in each branch and `stock` is their total.

    public static function withStock(array $v, array $at): array
    {
        return [...$v, 'at' => $at, 'stock' => (int) array_sum($at)];
    }

    /** Takes units from the preferred branch first, then from the others. */
    public static function take(array $v, int $qty, ?string $prefer): array
    {
        $at = $v['at'] ?? [];
        $from = [];
        foreach (array_unique(array_filter([$prefer, ...array_map('strval', array_keys($at))])) as $b) {
            $n = min($at[$b] ?? 0, $qty);
            if ($n > 0) {
                $at[$b] -= $n;
                $from[$b] = $n;
                $qty -= $n;
            }
        }

        return [self::withStock($v, $at), $from];
    }

    /** Changes the stock of the given variants ([vid => [branch => delta]]) and returns the changed products. */
    public static function shift(array $items, array $deltas): array
    {
        $changed = [];
        foreach (array_unique(array_column($items, 'pid')) as $pid) {
            $p = Rec::find('products', $pid, true);
            if (! $p) {
                continue; // deleted since
            }
            foreach ($p['variants'] as &$v) {
                $at = $v['at'] ?? [];
                foreach ($deltas[$v['id']] ?? [] as $b => $n) {
                    $at[$b] = ($at[$b] ?? 0) + $n;
                    if ($at[$b] < 0) {
                        Clean::fail("That branch does not have enough {$v['sku']}");
                    }
                }
                $v = self::withStock($v, $at);
            }
            unset($v);
            $changed[] = Rec::put('products', $p);
        }

        return $changed;
    }

    public static function move(string $sku, string $branch, int $delta, string $reason, string $who): array
    {
        return Rec::put('movements', ['id' => Rec::uid(), 'at' => Rec::now(), 'sku' => $sku, 'branch' => $branch, 'delta' => $delta, 'reason' => $reason, 'who' => $who]);
    }

    /** Moves an order to a new status and brings its stock back when it is cancelled or returned. */
    public static function moveOrder(array $o, string $status, string $note, string $who): array
    {
        $o['status'] = $status;
        $o['history'][] = array_filter(['status' => $status, 'at' => Rec::now(), 'note' => $note, 'who' => $who]);
        $changes = ['orders' => [Rec::put('orders', $o)]];
        if (in_array($status, ['cancelled', 'returned'], true) && empty($o['demo'])) {
            $changes['products'] = self::shift($o['items'], collect($o['items'])->mapWithKeys(fn ($i) => [$i['vid'] => $i['from']])->all());
            foreach ($o['items'] as $i) {
                foreach ($i['from'] as $b => $n) {
                    $changes['movements'][] = self::move($i['sku'], $b, $n, ($status === 'returned' ? 'Returned ' : 'Cancelled ').$o['no'], $who);
                }
            }
        }

        return $changes;
    }

    public static function paid(array $o): array
    {
        $sum = fn ($type) => array_sum(array_map(fn ($x) => $x['type'] === $type ? $x['amount'] : 0, $o['payment']['log'] ?? []));

        return [$sum('received'), $sum('refund')];
    }
}
