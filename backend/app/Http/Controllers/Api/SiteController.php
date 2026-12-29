<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Clean;
use App\Support\Gateway;
use App\Support\Rec;
use App\Support\Shop;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Everything the public website needs. */
class SiteController extends Controller
{
    /** The settings that visitors may see. */
    public const PUBLIC = ['settings', 'home', 'seo', 'texts', 'menus', 'images', 'about', 'credits', 'swatches'];

    private function user(Request $r): ?User
    {
        $u = $r->user('sanctum');

        return $u?->active ? $u : null;
    }

    public function index()
    {
        $out = [
            'categories' => Rec::all('categories'), 'brands' => Rec::all('brands'), 'faqs' => Rec::all('faqs'), 'banners' => Rec::all('banners'),
            'branches' => Rec::all('branches'),
            'products' => Rec::all('products', fn ($q) => $q->where('status', 'published')),
            'pages' => array_values(array_filter(Rec::all('pages'), fn ($p) => $p['status'] !== 'hidden')),
            'reviews' => Rec::all('reviews', fn ($q) => $q->where('status', 'approved'), 500),
            'practicePayment' => Gateway::config()['mode'] === 'practice',
        ];
        foreach (self::PUBLIC as $k) {
            $out[$k] = Rec::setting($k);
        }

        return $out;
    }

    public function sitemap()
    {
        $base = rtrim(config('app.frontend'), '/');
        $urls = ['/', '/shop', '/offers', '/brands', '/emi', '/support', '/branches', '/about', '/contact', '/faq'];
        foreach (['categories' => 'category', 'brands' => 'brand'] as $list => $path) {
            foreach (Rec::all($list) as $x) {
                $x['active'] && $urls[] = "/$path/{$x['slug']}";
            }
        }
        foreach (Rec::all('products', fn ($q) => $q->where('status', 'published')) as $p) {
            empty($p['sample']) && $urls[] = "/product/{$p['slug']}";
        }
        foreach (Rec::all('pages') as $p) {
            $p['status'] !== 'hidden' && $urls[] = "/policy/{$p['id']}";
        }
        $xml = implode('', array_map(fn ($u) => '<url><loc>'.e($base.$u).'</loc></url>', $urls));

        return response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'.$xml.'</urlset>', 200, ['Content-Type' => 'application/xml']);
    }

    public function coupon(Request $r)
    {
        $c = Shop::coupon(Clean::text($r->input('code'), 40));
        $problem = Shop::couponProblem($c, Shop::lines((array) $r->input('cart')), Rec::all('categories'));

        return $problem ? response()->json(['error' => $problem, 'minOrder' => $c['minOrder'] ?? 0], 422) : ['coupon' => $c];
    }

    /** Prices, coupon and stock are checked again here. `key` belongs to one visit of the checkout. */
    public function order(Request $r)
    {
        $u = $this->user($r);
        $key = Clean::text($r->input('key'), 80) ?: Clean::fail('Reload the page and try again');
        $old = fn () => ($row = Rec::query('orders')->where('order_key', $key)->first()) ? Rec::decode($row) : null;
        if ($o = $old()) {
            return $this->placed($o);
        }
        $pickup = $r->boolean('pickup') && ! empty(Rec::setting('settings')['pickup']);
        $name = Clean::text($r->input('customer.name'), 100);
        $mobile = Clean::mobile($r->input('customer.mobile'));
        $email = Clean::text($r->input('customer.email'), 190);
        if (! $name || ! $mobile || ($email && ! filter_var($email, FILTER_VALIDATE_EMAIL))) {
            Clean::fail('Check your name, mobile and email', ['code' => 'contact']);
        }
        $keys = ['division', 'district', 'area', 'line', 'postcode', 'recipient', 'phone'];
        $address = $pickup ? null : array_map(fn ($k) => Clean::text($r->input("address.$k"), 250), array_combine($keys, $keys));
        if ($address && in_array('', [$address['division'], $address['district'], $address['area'], $address['line']], true)) {
            Clean::fail('Complete the delivery address', ['code' => 'address']);
        }
        $branch = $pickup ? Clean::text($r->input('branch'), 80) : null;
        if ($pickup && empty(Rec::find('branches', $branch)['active'])) {
            Clean::fail('Choose a branch', ['code' => 'address']);
        }

        try {
            $order = DB::transaction(function () use ($r, $u, $key, $pickup, $name, $mobile, $email, $address, $branch) {
                $lines = Shop::lines((array) $r->input('cart'), true);
                if (! $lines || count($lines) !== count(array_unique(array_column((array) $r->input('cart'), 'vid')))) {
                    Clean::fail('A product in your cart is no longer sold', ['code' => 'empty']);
                }
                $t = Shop::totals($lines, Shop::coupon(Clean::text($r->input('coupon'), 40)), $address['district'] ?? null, $pickup);
                if (abs($t['total'] - (float) $r->input('expected')) > 0.5) {
                    Clean::fail('The total has changed', ['code' => 'price', 'total' => $t['total']]);
                }
                $payment = $r->input('payment');
                if (! in_array($payment, array_diff(Shop::ways($t), ['request']), true)) {
                    Clean::fail('Choose another way to pay', ['code' => 'payment']);
                }
                $months = (int) $r->input('months');
                if ($payment === 'emi' && ! in_array($months, array_map('intval', preg_split('/\D+/', Rec::setting('settings')['emiMonths'], -1, PREG_SPLIT_NO_EMPTY)), true)) {
                    Clean::fail('Choose the EMI months', ['code' => 'payment']);
                }
                unset($t['hasBattery'], $t['onlyBattery']);
                $no = sprintf('%s-%s-%06d', Rec::setting('settings')['orderPrefix'] ?: 'MP', now('Asia/Dhaka')->year, Rec::next('order'));
                $items = [];
                foreach ($lines as $l) {
                    if ($l['variant']['stock'] < $l['qty']) {
                        Clean::fail('Not enough stock', ['code' => 'stock', 'name' => $l['product']['name']]);
                    }
                    // Two options of one product share a row, so read it again after each change.
                    $p = Rec::find('products', $l['product']['id'], true);
                    foreach ($p['variants'] as &$v) {
                        if ($v['id'] === $l['variant']['id']) {
                            [$v, $from] = Shop::take($v, $l['qty'], $branch);
                        }
                    }
                    unset($v);
                    Rec::put('products', $p);
                    foreach ($from as $b => $n) {
                        Shop::move($l['variant']['sku'], $b, -$n, "Order $no", 'Customer');
                    }
                    $items[] = ['pid' => $p['id'], 'vid' => $l['variant']['id'], 'sku' => $l['variant']['sku'], 'name' => $p['name'], 'options' => $l['variant']['options'] ?: (object) [],
                        'art' => $p['art'], 'category' => $p['category'], 'brand' => $p['brand'], 'price' => $l['price'], 'qty' => $l['qty'], 'from' => $from];
                }

                return Rec::put('orders', [
                    'no' => $no, 'token' => \Illuminate\Support\Str::random(40), 'createdAt' => Rec::now(),
                    'customer' => ['name' => $name, 'mobile' => $mobile, 'email' => $email],
                    'address' => $address, 'fulfilment' => $pickup ? 'pickup' : 'delivery', 'note' => Clean::text($r->input('note'), 1000), 'status' => 'pending',
                    'payment' => ['method' => $payment, 'status' => 'unpaid', 'log' => []] + ($payment === 'emi' ? ['months' => $months] : []),
                    'branch' => $branch, 'source' => self::source($r), 'totals' => $t, 'items' => $items, 'history' => [['status' => 'pending', 'at' => Rec::now()]],
                ], ['order_key' => $key, 'user_id' => $u?->id]);
            }, 3);
        } catch (\Illuminate\Database\UniqueConstraintViolationException $e) {
            $order = $old() ?? throw $e; // a double click: the first one won
        }

        return $this->placed($order);
    }

    private function placed(array $o): array
    {
        return ['order' => self::forCustomer($o), 'token' => $o['token'] ?? ''];
    }

    private static function source(Request $r): ?array
    {
        $s = $r->input('source');
        $touch = fn ($x) => is_array($x) ? array_map(fn ($v) => Clean::text($v, 80), array_intersect_key($x, array_flip(['source', 'medium', 'campaign', 'term', 'content']))) : null;

        return is_array($s) ? ['first' => $touch($s['first'] ?? null), 'last' => $touch($s['last'] ?? null)] : null;
    }

    /** Leaves out what only staff should see. */
    public static function forCustomer(array $o): array
    {
        unset($o['staffNote'], $o['assignee'], $o['source'], $o['token']);
        $o['history'] = array_map(fn ($h) => array_diff_key($h, ['who' => 1]), $o['history']);
        $o['payment']['log'] = array_map(fn ($h) => array_diff_key($h, ['who' => 1]), $o['payment']['log'] ?? []);

        return $o;
    }

    /** The order, if this person may see it: it is theirs, they hold its key, or they work here. */
    private function own(Request $r, string $no, bool $staffToo = false): array
    {
        $row = Rec::query('orders')->where('id', $no)->first();
        $o = $row ? Rec::decode($row) : null;
        $u = $this->user($r);
        $token = (string) $r->input('token');
        $mine = $o && (($u && (int) $row->user_id === $u->id) || ($token && ! empty($o['token']) && hash_equals($o['token'], $token)) || ($staffToo && $u?->allowed('orders.view')));

        return $mine ? $o : Clean::fail('Order not found', ['code' => 'missing'], 404);
    }

    public function show(Request $r, string $no)
    {
        return ['order' => self::forCustomer($this->own($r, $no, true))];
    }

    public function track(Request $r)
    {
        $o = Rec::find('orders', strtoupper(Clean::text($r->input('no'), 40)));
        if (! $o || ! empty($o['demo']) || $o['customer']['mobile'] !== Clean::mobile($r->input('mobile'))) {
            Clean::fail('No order matches', ['code' => 'missing'], 404);
        }

        return $this->placed($o);
    }

    /** Cancel before we confirm, or ask to return after delivery. */
    public function ask(Request $r, string $no)
    {
        $this->own($r, $no);
        $status = $r->input('status');
        $note = Clean::text($r->input('note'), 500);

        return DB::transaction(function () use ($no, $status, $note) {
            $o = Rec::find('orders', $no, true);
            $ok = ($status === 'cancelled' && $o['status'] === 'pending') || ($status === 'return_requested' && in_array($o['status'], ['delivered', 'completed'], true));
            if (! $ok || ! $note) {
                Clean::fail('Write a short reason', ['code' => 'reason']);
            }

            return ['order' => self::forCustomer(Shop::moveOrder($o, $status, $note, 'Customer')['orders'][0])];
        });
    }

    // Payment --------------------------------------------------------------------

    private function payable(Request $r, string $no): array
    {
        $o = $this->own($r, $no);
        if (! in_array($o['payment']['method'], ['online', 'emi'], true) || $o['payment']['status'] !== 'unpaid' || ! Shop::open($o)) {
            Clean::fail('This order does not need a payment', ['code' => 'payment']);
        }

        return $o;
    }

    public function pay(Request $r, string $no)
    {
        $o = $this->payable($r, $no);

        return Gateway::config()['mode'] === 'practice' ? ['practice' => true] : ['url' => Gateway::start($o)];
    }

    /** The practice window. It stops working as soon as a real SSLCommerz store is connected. */
    public function practice(Request $r, string $no)
    {
        $o = $this->payable($r, $no);
        if (Gateway::config()['mode'] !== 'practice') {
            Clean::fail('Practice payments are off', status: 403);
        }

        return ['order' => self::forCustomer(Gateway::markPaid($no, $o['totals']['total'], 'Practice payment (no real money)', "PRACTICE-$no"))];
    }

    /** SSLCommerz sends the customer back here, and calls `ipn` from its own server. */
    public function paid(Request $r, string $result)
    {
        $o = in_array($result, ['success', 'ipn'], true) ? Gateway::confirm((string) $r->input('val_id')) : null;
        if ($result === 'ipn') {
            return ['ok' => (bool) $o];
        }
        $no = $o['no'] ?? explode('~', (string) $r->input('tran_id'))[0];

        return redirect()->away(rtrim(config('app.frontend'), '/').'/order/'.rawurlencode($no).'?payment='.($o ? 'ok' : ($result === 'cancel' ? 'cancelled' : 'failed')), 303);
    }

    // Forms ----------------------------------------------------------------------

    public function request(Request $r)
    {
        $u = $this->user($r);
        $prefix = ['enquiry' => 'EN', 'emi' => 'EMI', 'warranty' => 'WR', 'claim' => 'CL'][$r->input('kind')] ?? Clean::fail('Unknown form');
        $x = ['name' => Clean::text($r->input('name'), 100), 'mobile' => Clean::mobile($r->input('mobile'))];
        if (! $x['name'] || ! $x['mobile']) {
            Clean::fail('Check your name and mobile number');
        }
        foreach (['product' => 400, 'pid' => 80, 'message' => 3000, 'notes' => 2000, 'branch' => 80, 'serial' => 100, 'invoice' => 100, 'date' => 10, 'ref' => 100, 'issue' => 100, 'text' => 3000] as $k => $max) {
            if ($r->filled($k)) {
                $x[$k] = Clean::text($r->input($k), $max);
            }
        }
        foreach (['tenure', 'down', 'price'] as $k) {
            if (is_numeric($r->input($k))) {
                $x[$k] = 0 + $r->input($k);
            }
        }
        if ($r->input('kind') === 'claim' && ($reg = Rec::find('requests', strtoupper($x['ref'] ?? ''))) && $reg['kind'] === 'warranty') {
            $x['product'] = $reg['product'] ?? '';
            $x['registration'] = $reg['id'];
        }
        $src = $r->input('file.src');
        if (is_string($src) && preg_match('~^/uploads/[\w-]+\.(webp|jpg|png)$~', $src)) {
            $x['file'] = ['name' => Clean::text($r->input('file.name'), 200), 'src' => $src];
        }
        // Staff write down messages that came by phone or in person.
        $staff = $u?->allowed('requests.update') && $r->filled('channel');
        $x['channel'] = $staff ? Clean::text($r->input('channel'), 30) : 'Website';
        $x['source'] = $staff ? null : self::source($r);
        $saved = DB::transaction(function () use ($x, $r, $prefix, $u, $staff) {
            return Rec::put('requests', ['id' => $prefix.'-'.(1000 + Rec::next('request')), 'kind' => $r->input('kind'), 'status' => $r->input('kind') === 'enquiry' ? 'new' : 'submitted', 'createdAt' => Rec::now()] + $x, ['user_id' => $staff ? null : $u?->id]);
        });

        return ['id' => $saved['id']] + ($staff ? ['upsert' => ['requests' => [$saved]]] : []);
    }

    public function review(Request $r)
    {
        $name = Clean::text($r->input('name'), 80);
        $text = Clean::text($r->input('text'), 2000);
        $stars = (int) $r->input('stars');
        if (! $name || ! $text || $stars < 1 || $stars > 5 || ! Rec::find('products', Clean::text($r->input('pid'), 80))) {
            Clean::fail('Write your name and review');
        }
        Rec::put('reviews', ['id' => Rec::uid(), 'at' => Rec::now(), 'status' => 'pending', 'pid' => $r->input('pid'), 'stars' => $stars, 'name' => $name, 'text' => $text]);

        return ['ok' => true];
    }

    public function photo(Request $r)
    {
        return ['src' => self::store($r)];
    }

    /** Saves an uploaded picture under a random name. The type is read from the file itself, not from its name. */
    public static function store(Request $r): string
    {
        $f = $r->file('file');
        $ext = ['image/webp' => 'webp', 'image/jpeg' => 'jpg', 'image/png' => 'png'][$f?->isValid() ? $f->getMimeType() : ''] ?? null;
        if (! $ext || $f->getSize() > 6 * 1024 * 1024) {
            Clean::fail('Choose a JPG, PNG or WebP photo under 6 MB');
        }
        $name = strtolower(\Illuminate\Support\Str::random(24)).".$ext";
        $f->move(public_path('uploads'), $name);

        return "/uploads/$name";
    }
}
