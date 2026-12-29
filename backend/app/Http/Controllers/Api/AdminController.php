<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Support\Clean;
use App\Support\Gateway;
use App\Support\Rec;
use App\Support\Shop;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * The admin panel's actions. Each one checks its permission, saves inside a transaction, writes the activity log and
 * answers with the records that changed: { upsert: { list: [...] }, remove: { list: [ids] }, set: { key: value } }.
 */
class AdminController extends Controller
{
    private const SIMPLE = ['categories', 'brands', 'coupons', 'branches', 'banners', 'pages', 'faqs'];

    private const SETTINGS = ['settings' => 'settings', 'swatches' => 'settings', 'home' => 'home', 'seo' => 'seo', 'texts' => 'texts', 'menus' => 'menus', 'images' => 'media', 'about' => 'pages', 'credits' => 'pages'];

    private function need(string ...$any): User
    {
        $u = request()->user();
        foreach ($any as $p) {
            if ($u->allowed($p)) {
                return $u;
            }
        }
        Clean::fail('Your role does not allow this', status: 403);
    }

    public static function audit(User $u, string $action, string $target, string $detail = ''): array
    {
        return Rec::put('audits', ['id' => Rec::uid(), 'at' => Rec::now(), 'who' => $u->name, 'role' => (string) $u->role_id, 'action' => $action, 'target' => $target, 'detail' => $detail]);
    }

    private function done(User $u, array $upsert, ?array $log = null, array $more = []): array
    {
        if ($log) {
            $a = self::audit($u, ...$log);
            if ($u->allowed('audit.view')) {
                $upsert['audit'] = [$a];
            }
        }

        return ['upsert' => $upsert] + $more;
    }

    /** Everything this person may see. With `since`, only what changed after that moment. */
    public function state(Request $r)
    {
        $u = $r->user();
        $at = now()->subSeconds(2)->toISOString();
        $since = $r->query('since') ? Carbon::parse($r->query('since'))->utc()->format('Y-m-d H:i:s.v') : null;
        $get = fn (string $list, bool $ok, int $limit = 5000, ?callable $where = null) => $ok ? Rec::all($list, function ($q) use ($since, $where) {
            $since && $q->where('updated_at', '>=', $since);
            $where && $where($q);
        }, $limit) : [];
        $can = fn (string ...$p) => (bool) array_filter($p, fn ($x) => $u->allowed($x));

        $orders = $get('orders', $can('orders.view', 'customers.view', 'reports.view'), 3000);
        if (! $can('orders.view', 'customers.view')) { // reports need the sums, not the people
            $orders = array_map(fn ($o) => ['customer' => ['name' => '', 'mobile' => '', 'email' => ''], 'note' => '', 'staffNote' => '', 'address' => $o['address'] ? ['district' => $o['address']['district']] : null] + $o, $orders);
        }
        $orders = array_map(fn ($o) => array_diff_key($o, ['token' => 1]), $orders);
        $requests = array_merge(
            $get('requests', $can('requests.view', 'customers.view'), 3000, fn ($q) => $q->whereIn('kind', ['enquiry', 'emi'])),
            $get('requests', $can('warranty.view', 'customers.view'), 3000, fn ($q) => $q->whereIn('kind', ['warranty', 'claim'])),
        );
        usort($requests, fn ($a, $b) => strcmp($b['createdAt'], $a['createdAt']));
        $upsert = [
            'orders' => $orders, 'requests' => $requests,
            'reviews' => $get('reviews', $can('reviews.view')), 'movements' => $get('movements', $can('inventory.view', 'reports.view'), 3000),
            'audit' => $get('audits', $can('audit.view'), 500),
            'products' => $get('products', $can('products.view', 'inventory.view', 'reports.view', 'orders.view')),
            'coupons' => $get('coupons', $can('coupons.view')), 'media' => $get('media', true, 1000),
            ...collect(['categories', 'brands', 'branches', 'banners', 'pages', 'faqs'])->mapWithKeys(fn ($l) => [$l => $get($l, true)])->all(),
        ];
        $set = [
            'staff' => User::whereNotNull('role_id')->orderBy('id')->get()->map(fn ($x) => $x->forPanel($can('staff.view')))->all(),
            'roles' => Role::orderByDesc('super')->orderBy('id')->get()->map->forPanel()->all(),
            'customers' => $can('customers.view') ? User::whereNull('role_id')->latest('id')->limit(5000)->get()->map(fn ($c) => ['id' => (string) $c->id, 'mobile' => $c->mobile, 'name' => $c->name, 'email' => $c->email ?? '', 'consent' => (bool) ($c->profile['consent'] ?? false), 'active' => $c->active, 'joined' => $c->created_at?->toISOString()])->all() : [],
        ];
        if ($can('settings.view')) {
            $g = Rec::setting('gateway', ['mode' => 'practice', 'storeId' => '', 'password' => '']);
            $set['gateway'] = ['mode' => $g['mode'], 'storeId' => $g['storeId'], 'hasPassword' => (bool) $g['password'], 'working' => Gateway::config()['mode']];
        }

        return ['at' => $at, 'full' => ! $since, 'upsert' => $upsert, 'set' => $set];
    }

    // Simple lists -----------------------------------------------------------------

    private static function nameOf(array $x): string
    {
        return $x['name']['en'] ?? $x['title']['en'] ?? $x['q']['en'] ?? $x['code'] ?? (is_string($x['name'] ?? null) ? $x['name'] : null) ?? $x['id'];
    }

    public function save(Request $r, string $list)
    {
        in_array($list, self::SIMPLE, true) || Clean::fail('Unknown list', status: 404);
        $item = $r->input('item');
        $id = is_array($item) ? Clean::text($item['id'] ?? '', 80) : '';
        preg_match('/^[\w-]+$/', $id) || Clean::fail('Reload the page and try again');
        $old = Rec::find($list, $id);
        $u = $this->need($list.($old ? '.update' : '.create'));
        Clean::links($item);
        foreach (['slug', 'code'] as $k) {
            if (isset($item[$k]) && in_array($list, $k === 'slug' ? ['categories', 'brands'] : ['coupons'], true)) {
                $item[$k] = $k === 'slug' && $old ? $old['slug'] : Clean::text($item[$k], 80);
                $item[$k] !== '' && preg_match($k === 'slug' ? '/^[a-z0-9-]+$/' : '/^[\w-]+$/', $item[$k]) || Clean::fail('Use only English letters and numbers in the web address or code');
                Rec::query($list)->where($k, $item[$k])->where('id', '!=', $id)->exists() && Clean::fail('Another record already uses "'.$item[$k].'"');
            }
        }
        if ($list === 'coupons' && (! is_numeric($item['value'] ?? null) || $item['value'] <= 0 || ($item['type'] === 'percent' && $item['value'] > 100))) {
            Clean::fail('Enter a valid discount amount');
        }
        if ($list === 'faqs') {
            $item['a'] = Clean::words($item['a'] ?? []);
        }
        if ($list === 'banners') {
            $item['text'] = Clean::words($item['text'] ?? []);
        }
        if ($list === 'pages') {
            $item['body'] = array_values(array_map(fn ($s) => ['heading' => ['en' => Clean::text($s['heading']['en'] ?? ''), 'bn' => Clean::text($s['heading']['bn'] ?? '')], 'text' => Clean::words($s['text'] ?? [])], $item['body'] ?? []));
        }

        return DB::transaction(fn () => $this->done($u, [$list => [Rec::put($list, $item)]], ["$list.".($old ? 'update' : 'create'), self::nameOf($item)]));
    }

    public function remove(string $list, string $id)
    {
        in_array($list, self::SIMPLE, true) || Clean::fail('Unknown list', status: 404);
        $u = $this->need("$list.delete");
        $item = Rec::find($list, $id) ?? Clean::fail('It was already deleted', status: 404);
        $n = 0;
        if ($list === 'categories' || $list === 'brands') {
            foreach (Rec::all('products') as $p) {
                $n += (int) ($list === 'brands' ? $p['brand'] === $item['slug'] : ($p['category'] === $item['slug'] || in_array($item['slug'], $p['extra'] ?? [], true)));
            }
            $list === 'categories' && $n += count(array_filter(Rec::all('categories'), fn ($c) => ($c['parent'] ?? null) === $item['slug']));
        }
        if ($list === 'branches') {
            Rec::query('branches')->count() === 1 && Clean::fail('Keep at least one branch');
            foreach (Rec::all('products') as $p) {
                $n += count(array_filter($p['variants'], fn ($v) => ($v['at'][$id] ?? 0) > 0));
            }
            $n += Rec::query('orders')->where('data->branch', $id)->count();
        }
        $n && Clean::fail("In use by $n ".($n === 1 ? 'record' : 'records').'. Move them first, or switch it off.');

        return DB::transaction(function () use ($u, $list, $id, $item) {
            Rec::delete($list, $id);

            return $this->done($u, [], ["$list.delete", self::nameOf($item)], ['remove' => [$list => [$id]]]);
        });
    }

    /** Saves a new order of the items shown together. */
    public function sort(Request $r, string $list)
    {
        in_array($list, self::SIMPLE, true) || Clean::fail('Unknown list', status: 404);
        $u = $this->need("$list.update");

        return DB::transaction(function () use ($r, $u, $list) {
            $out = [];
            foreach (array_values((array) $r->input('ids')) as $i => $id) {
                if ($x = Rec::find($list, (string) $id, true)) {
                    $out[] = Rec::put($list, ['order' => $i + 1] + $x);
                }
            }

            return $this->done($u, [$list => $out]);
        });
    }

    // Products and stock -------------------------------------------------------------

    public function product(Request $r)
    {
        $p = (array) $r->input('product');
        $id = Clean::text($p['id'] ?? '', 80);
        $u = $this->need(Rec::find('products', $id) ? 'products.update' : 'products.create');
        Clean::links($p);
        preg_match('/^[\w-]+$/', $id) && preg_match('/^[a-z0-9-]+$/', $p['slug'] ?? '') || Clean::fail('Check the web address');
        Clean::text($p['name']['en'] ?? '') && ! empty($p['variants']) || Clean::fail('Add a name and at least one option');
        in_array($p['status'] ?? '', ['draft', 'published', 'hidden', 'archived'], true) || Clean::fail('Choose a status');
        Rec::query('categories')->where('slug', $p['category'] ?? '')->exists() && Rec::query('brands')->where('slug', $p['brand'] ?? '')->exists() || Clean::fail('Choose a category and a brand');
        $p['description'] = Clean::words($p['description'] ?? []);

        return DB::transaction(function () use ($p, $id, $u) {
            $old = Rec::find('products', $id, true);
            $others = Rec::all('products', fn ($q) => $q->where('id', '!=', $id));
            in_array($p['slug'], array_column($others, 'slug'), true) && Clean::fail('Another product uses this web address');
            $skus = collect($others)->flatMap(fn ($x) => array_column($x['variants'], 'sku'))->all();
            $before = array_column($old['variants'] ?? [], null, 'id');
            $main = Rec::all('branches')[0]['id'];
            $moves = $prices = [];
            foreach ($p['variants'] as $i => $v) {
                $v['sku'] = Clean::text($v['sku'] ?? '', 80);
                (! $v['sku'] || in_array($v['sku'], $skus, true)) && Clean::fail('SKU "'.$v['sku'].'" is empty or already used');
                $skus[] = $v['sku'];
                (! is_numeric($v['price'] ?? null) || $v['price'] <= 0 || (isset($v['sale']) && ($v['sale'] <= 0 || $v['sale'] >= $v['price']))) && Clean::fail('Check the prices of '.$v['sku']);
                if ($b = $before[$v['id']] ?? null) {
                    // Stock changes only on the Stock page, so every change is written down.
                    $v = ['stock' => $b['stock'], 'at' => $b['at']] + $v;
                    if ($b['price'] != $v['price'] || ($b['sale'] ?? null) != ($v['sale'] ?? null)) {
                        $prices[] = "{$v['sku']}: ".($b['sale'] ?? $b['price']).' → '.($v['sale'] ?? $v['price']);
                    }
                    unset($before[$v['id']]);
                } else {
                    $n = max(0, (int) ($v['stock'] ?? 0));
                    $v = ['stock' => $n, 'at' => [$main => $n]] + $v;
                    $n && $moves[] = Shop::move($v['sku'], $main, $n, 'Opening stock', $u->name);
                }
                $p['variants'][$i] = $v;
            }
            foreach ($before as $gone) {
                $gone['stock'] > 0 && Clean::fail("{$gone['sku']} still has stock. Move the stock out first.");
            }
            $p['oldSlugs'] = array_values(array_diff(array_unique([...($old['oldSlugs'] ?? []), ...($old ? [$old['slug']] : [])]), [$p['slug']]));
            $p['updatedAt'] = Rec::now();

            return $this->done($u, ['products' => [Rec::put('products', $p)], 'movements' => $moves], [$old ? 'products.update' : 'products.create', $p['name']['en'], implode('; ', $prices)]);
        });
    }

    public function productStatus(Request $r, string $id)
    {
        $u = $this->need('products.update');
        $status = $r->input('status');
        in_array($status, ['draft', 'published', 'hidden', 'archived'], true) || Clean::fail('Choose a status');

        return DB::transaction(function () use ($id, $status, $u) {
            $p = Rec::find('products', $id, true) ?? Clean::fail('Product not found', status: 404);

            return $this->done($u, ['products' => [Rec::put('products', ['status' => $status, 'updatedAt' => Rec::now()] + $p)]], ['products.status', $p['name']['en'], $status]);
        });
    }

    public function productDelete(string $id)
    {
        $u = $this->need('products.delete');

        return DB::transaction(function () use ($id, $u) {
            $p = Rec::find('products', $id, true) ?? Clean::fail('Product not found', status: 404);
            array_sum(array_column($p['variants'], 'stock')) > 0 && Clean::fail('This product still has stock. Archive it instead, or move the stock out first.');
            foreach (Rec::all('orders') as $o) {
                in_array($id, array_column($o['items'], 'pid'), true) && Shop::open($o) && Clean::fail("Order {$o['no']} still needs this product. Archive it instead.");
            }
            Rec::delete('products', $id);

            return $this->done($u, [], ['products.delete', $p['name']['en']], ['remove' => ['products' => [$id]]]);
        });
    }

    private function variant(string $vid): array
    {
        foreach (Rec::all('products') as $p) {
            foreach ($p['variants'] as $v) {
                if ($v['id'] === $vid) {
                    return [$p, $v];
                }
            }
        }
        Clean::fail('Product not found', status: 404);
    }

    public function adjust(Request $r)
    {
        $u = $this->need('inventory.update');
        $branch = (string) $r->input('branch');
        $delta = (int) $r->input('delta');
        $u->mayTouch($branch) || Clean::fail('This branch is not assigned to you', status: 403);
        $delta && Rec::find('branches', $branch) || Clean::fail('Choose a branch and enter a number');
        $reason = Clean::text($r->input('reason'), 100).(Clean::text($r->input('note'), 200) ? '. '.Clean::text($r->input('note'), 200) : '');

        return DB::transaction(function () use ($r, $u, $branch, $delta, $reason) {
            [$p, $v] = $this->variant((string) $r->input('vid'));

            return $this->done($u, [
                'products' => Shop::shift([['pid' => $p['id']]], [$v['id'] => [$branch => $delta]]),
                'movements' => [Shop::move($v['sku'], $branch, $delta, $reason, $u->name)],
            ], ['inventory.adjust', $v['sku'], ($delta > 0 ? '+' : '')."$delta. $reason"]);
        });
    }

    public function transfer(Request $r)
    {
        $u = $this->need('inventory.update');
        [$from, $to, $qty] = [(string) $r->input('from'), (string) $r->input('to'), (int) $r->input('qty')];
        $u->mayTouch($from) || Clean::fail('This branch is not assigned to you', status: 403);
        $from !== $to && $qty > 0 && Rec::find('branches', $from) && Rec::find('branches', $to) || Clean::fail('Choose two branches and a quantity');

        return DB::transaction(function () use ($r, $u, $from, $to, $qty) {
            [$p, $v] = $this->variant((string) $r->input('vid'));

            return $this->done($u, [
                'products' => Shop::shift([['pid' => $p['id']]], [$v['id'] => [$from => -$qty, $to => $qty]]),
                'movements' => [Shop::move($v['sku'], $from, -$qty, 'Transfer out', $u->name), Shop::move($v['sku'], $to, $qty, 'Transfer in', $u->name)],
            ], ['inventory.transfer', $v['sku'], "$qty from $from to $to"]);
        });
    }

    // Orders -------------------------------------------------------------------------

    /** Runs a change on one locked order. */
    private function onOrder(string $no, callable $fn): array
    {
        return DB::transaction(fn () => $fn(Rec::find('orders', $no, true) ?? Clean::fail('Order not found', status: 404)));
    }

    public function orderStatus(Request $r, string $no)
    {
        $status = (string) $r->input('status');
        $u = $this->need(in_array($status, Shop::REASON, true) ? 'orders.cancel' : 'orders.update');
        $note = Clean::text($r->input('note'), 500);

        return $this->onOrder($no, function ($o) use ($u, $status, $note) {
            in_array($status, Shop::next($o), true) || Clean::fail('This order cannot move to that status');
            in_array($status, Shop::REASON, true) && ! $note && Clean::fail('Write a reason first');

            return $this->done($u, Shop::moveOrder($o, $status, $note, $u->name), ['orders.status', $o['no'], "{$o['status']} → $status".($note ? ". $note" : '')]);
        });
    }

    /** Moves the order's stock to the chosen branch, if that branch has enough. */
    public function orderBranch(Request $r, string $no)
    {
        $u = $this->need('orders.update');
        $branch = (string) $r->input('branch');
        Rec::find('branches', $branch) || Clean::fail('Choose a branch');

        return $this->onOrder($no, function ($o) use ($u, $branch) {
            $changes = [];
            if (empty($o['demo']) && Shop::open($o)) {
                $delta = [];
                foreach ($o['items'] as $i => $item) {
                    foreach ($item['from'] as $b => $n) {
                        $delta[$item['vid']][$b] = ($delta[$item['vid']][$b] ?? 0) + $n;
                    }
                    $delta[$item['vid']][$branch] = ($delta[$item['vid']][$branch] ?? 0) - $item['qty'];
                    foreach ($delta[$item['vid']] as $b => $n) {
                        $n && $changes['movements'][] = Shop::move($item['sku'], $b, $n, $n > 0 ? "Moved to another branch, order {$o['no']}" : "Order {$o['no']}", $u->name);
                    }
                    $o['items'][$i]['from'] = [$branch => $item['qty']];
                }
                $changes['products'] = Shop::shift($o['items'], $delta);
            }
            $o['branch'] = $branch;

            return $this->done($u, ['orders' => [Rec::put('orders', $o)]] + $changes, ['orders.branch', $o['no'], $branch]);
        });
    }

    public function orderPatch(Request $r, string $no)
    {
        $u = $this->need('orders.update');
        $patch = [];
        if ($r->has('assignee')) {
            $patch['assignee'] = $r->input('assignee') ? Clean::text($r->input('assignee'), 20) : null;
        }
        if ($r->has('staffNote')) {
            $patch['staffNote'] = Clean::text($r->input('staffNote'), 3000);
        }
        if ($r->has('courier')) {
            $patch['courier'] = ['name' => Clean::text($r->input('courier.name'), 100), 'code' => Clean::text($r->input('courier.code'), 100)];
        }

        return $this->onOrder($no, fn ($o) => $this->done($u, ['orders' => [Rec::put('orders', $patch + $o)]], ['orders.update', $no, implode(', ', array_keys($patch))]));
    }

    public function payment(Request $r, string $no)
    {
        $u = $this->need('orders.update');

        return $this->onOrder($no, function ($o) use ($r, $u, $no) {
            $amount = (int) $r->input('amount');
            [$paid, $back] = Shop::paid($o);
            ($amount <= 0 || $paid - $back + $amount > $o['totals']['total']) && Clean::fail('Enter an amount up to what is still owed');
            $method = Clean::text($r->input('method'), 40);
            array_unshift($o['payment']['log'], ['at' => Rec::now(), 'type' => 'received', 'amount' => $amount, 'method' => $method, 'ref' => Clean::text($r->input('ref'), 100), 'who' => $u->name]);
            $o['payment']['status'] = $paid - $back + $amount >= $o['totals']['total'] ? 'paid' : 'partial';

            return $this->done($u, ['orders' => [Rec::put('orders', $o)]], ['orders.payment', $no, "৳$amount, $method"]);
        });
    }

    public function refund(Request $r, string $no)
    {
        $u = $this->need('orders.cancel');

        return $this->onOrder($no, function ($o) use ($r, $u, $no) {
            $amount = (int) $r->input('amount');
            $reason = Clean::text($r->input('reason'), 200) ?: Clean::fail('Write a reason first');
            [$paid, $back] = Shop::paid($o);
            ($amount <= 0 || $amount > $paid - $back) && Clean::fail('You can refund up to ৳'.($paid - $back));
            array_unshift($o['payment']['log'], ['at' => Rec::now(), 'type' => 'refund', 'amount' => $amount, 'method' => $reason, 'ref' => Clean::text($r->input('ref'), 100), 'who' => $u->name]);
            $o['payment']['status'] = $back + $amount >= $paid ? 'refunded' : 'partially_refunded';

            return $this->done($u, ['orders' => [Rec::put('orders', $o)]], ['orders.refund', $no, "৳$amount. $reason"]);
        });
    }

    // Requests and reviews -----------------------------------------------------------

    private function inbox(string $id, string $action): array
    {
        $x = Rec::find('requests', $id, true) ?? Clean::fail('Request not found', status: 404);

        return [$x, $this->need((in_array($x['kind'], ['warranty', 'claim'], true) ? 'warranty.' : 'requests.').$action)];
    }

    public function requestPatch(Request $r, string $id)
    {
        return DB::transaction(function () use ($r, $id) {
            [$x, $u] = $this->inbox($id, 'update');
            $patch = [];
            foreach (['status' => 40, 'assignee' => 20, 'priority' => 10, 'followUp' => 10, 'partner' => 200, 'outcome' => 60, 'decision' => 2000, 'staffNote' => 3000, 'reply' => 2000] as $k => $max) {
                $r->has($k) && $patch[$k] = Clean::text($r->input($k), $max);
            }
            $status = $patch['status'] ?? null;
            if ($status && $x['kind'] !== 'enquiry' && in_array($status, ['approved', 'rejected', 'declined', 'resolved'], true) && ! ($patch['decision'] ?? $x['decision'] ?? '')) {
                Clean::fail('Write the decision or reason first');
            }
            if ($status === 'resolved') {
                $patch['resolvedAt'] = Rec::now();
            }

            return $this->done($u, ['requests' => [Rec::put('requests', ['updatedAt' => Rec::now()] + $patch + $x)]], ["{$x['kind']}.update", $id, $status ? "{$x['status']} → $status" : implode(', ', array_keys($patch))]);
        });
    }

    public function requestDelete(string $id)
    {
        return DB::transaction(function () use ($id) {
            [$x, $u] = $this->inbox($id, 'delete');
            Rec::delete('requests', $id);

            return $this->done($u, [], ["{$x['kind']}.delete", $id, $x['name']], ['remove' => ['requests' => [$id]]]);
        });
    }

    public function review(Request $r, string $id)
    {
        $u = $this->need('reviews.update');
        in_array($r->input('status'), ['approved', 'rejected', 'pending'], true) || Clean::fail('Choose a status');
        $x = Rec::find('reviews', $id) ?? Clean::fail('Review not found', status: 404);

        return $this->done($u, ['reviews' => [Rec::put('reviews', ['status' => $r->input('status')] + $x)]], ['reviews.update', $x['name'], $r->input('status')]);
    }

    public function reviewDelete(string $id)
    {
        $u = $this->need('reviews.delete');
        $x = Rec::find('reviews', $id) ?? Clean::fail('Review not found', status: 404);
        Rec::delete('reviews', $id);

        return $this->done($u, [], ['reviews.delete', $x['name']], ['remove' => ['reviews' => [$id]]]);
    }

    // Settings, website words, menus and photos ----------------------------------------

    public function setting(Request $r, string $key)
    {
        $module = self::SETTINGS[$key] ?? Clean::fail('Unknown setting', status: 404);
        $u = $this->need($module === 'media' ? 'media.create' : "$module.update");
        $value = $r->input('value');
        is_array($value) || Clean::fail('Nothing to save');
        Clean::links($value);

        return DB::transaction(function () use ($key, $value, $u) {
            $old = Rec::setting($key);
            if ($key === 'settings') {
                $value += $old;
                $value['emiNotes'] = Clean::words($value['emiNotes'] ?? []);
                foreach (['feeDhaka', 'feeOutside', 'emiCharge', 'lowStock'] as $k) {
                    is_numeric($value[$k] ?? null) && $value[$k] >= 0 || Clean::fail("Check the number in \"$k\"");
                }
            }
            if ($key === 'about') {
                $value['left'] = Clean::words($value['left'] ?? []);
                $value['right'] = Clean::words($value['right'] ?? []);
            }
            if (in_array($key, ['texts', 'seo'], true)) {
                $value = array_filter($value + $old, fn ($v) => is_array($v)); // null takes one entry back to the original
            }
            Rec::setSetting($key, $value);
            $changed = array_keys(array_filter($value, fn ($v, $k) => ($old[$k] ?? null) !== $v, ARRAY_FILTER_USE_BOTH));

            return $this->done($u, [], ["$key.update", self::label($key), mb_substr(implode(', ', $changed), 0, 300)], ['set' => [$key => $value ?: (object) []]]);
        });
    }

    private static function label(string $key): string
    {
        return ['texts' => 'Website words', 'seo' => 'Google & SEO', 'home' => 'Home page', 'images' => 'Site photos', 'about' => 'About page', 'credits' => 'Photo credits', 'swatches' => 'Colours'][$key] ?? ucfirst($key);
    }

    /** The password is stored encrypted and never sent back to the browser. */
    public function gateway(Request $r)
    {
        $u = $this->need('settings.update');
        $old = Rec::setting('gateway', ['mode' => 'practice', 'storeId' => '', 'password' => '']);
        $mode = $r->input('mode');
        in_array($mode, ['practice', 'sandbox', 'live'], true) || Clean::fail('Choose a mode');
        $g = ['mode' => $mode, 'storeId' => Clean::text($r->input('storeId'), 100), 'password' => $r->filled('password') ? Crypt::encryptString($r->input('password')) : $old['password']];
        $mode !== 'practice' && (! $g['storeId'] || ! $g['password']) && Clean::fail('Enter the store ID and the store password from SSLCommerz');
        Rec::setSetting('gateway', $g);

        return $this->done($u, [], ['settings.gateway', 'SSLCommerz', $mode], ['set' => ['gateway' => ['mode' => $mode, 'storeId' => $g['storeId'], 'hasPassword' => (bool) $g['password'], 'working' => Gateway::config()['mode']], 'practicePayment' => $mode === 'practice']]);
    }

    /** People who edit products or pages need photos too, not only those who manage the library. */
    public function upload(Request $r)
    {
        $u = $this->need('media.create', 'products.create', 'products.update', 'categories.create', 'categories.update', 'brands.create', 'brands.update', 'banners.create', 'banners.update', 'pages.create', 'pages.update', 'faqs.create', 'faqs.update', 'settings.update');
        $src = SiteController::store($r);
        $m = Rec::put('media', ['id' => Rec::uid(), 'at' => Rec::now(), 'src' => $src, 'name' => Clean::text($r->file('file')->getClientOriginalName(), 200), 'who' => $u->name]);

        return $this->done($u, ['media' => [$m]], null, ['src' => $src]);
    }

    public function mediaDelete(string $id)
    {
        $u = $this->need('media.delete');
        $m = Rec::find('media', $id) ?? Clean::fail('Photo not found', status: 404);
        foreach (['products', 'categories', 'brands', 'banners', 'pages', 'faqs', 'settings'] as $t) {
            DB::table($t)->where($t === 'settings' ? 'value' : 'data', 'like', '%'.$m['src'].'%')->exists() && Clean::fail('This photo is still used on the website. Replace it there first.');
        }
        Rec::delete('media', $id);
        @unlink(public_path('uploads/'.basename($m['src'])));

        return $this->done($u, [], ['media.delete', $m['name']], ['remove' => ['media' => [$id]]]);
    }
}
