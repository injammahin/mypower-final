<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Support\Rec;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ShopTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private function as(?User $u): static
    {
        $this->app['auth']->forgetGuards();

        return $u ? $this->withToken($u->createToken('t')->plainTextToken) : $this->withoutToken();
    }

    private function admin(): User
    {
        return User::where('email', 'admin@example.com')->first();
    }

    private function staff(array $permissions): User
    {
        $role = Role::create(['name' => 'Test '.uniqid(), 'color' => 'blue', 'permissions' => $permissions]);

        return User::create(['name' => 'Staff', 'email' => uniqid().'@example.com', 'password' => 'secret12', 'role_id' => $role->id, 'active' => true]);
    }

    /** A product that is not a battery, or is one, with plenty of stock. */
    private function product(bool $battery = false): array
    {
        foreach (Rec::all('products', fn ($q) => $q->where('status', 'published')) as $p) {
            if (! empty($p['pack']) === $battery && $p['variants'][0]['stock'] > 3) {
                return $p;
            }
        }
        $this->fail('No product to test with');
    }

    private function order(array $p, array $with = [], int $qty = 1): array
    {
        $body = $with + [
            'key' => uniqid('key-test-', true), 'cart' => [['pid' => $p['id'], 'vid' => $p['variants'][0]['id'], 'qty' => $qty]], 'payment' => 'cod', 'expected' => 0,
            'customer' => ['name' => 'Test Buyer', 'mobile' => '01711111111', 'email' => ''],
            'address' => ['division' => 'Dhaka', 'district' => 'Dhaka', 'area' => 'Mirpur', 'line' => 'House 1', 'recipient' => '', 'phone' => '', 'postcode' => ''],
        ];
        $first = $this->postJson('/api/orders', $body);
        if ($first->json('code') !== 'price') {
            return $first->json();
        }

        return $this->postJson('/api/orders', ['expected' => $first->json('total')] + $body)->json();
    }

    public function test_one_sign_in_for_everyone(): void
    {
        $this->postJson('/api/login', ['login' => 'admin@example.com', 'password' => 'test-admin-pass'])->assertOk()->assertJsonPath('me.role.name', 'Super Admin');
        $this->postJson('/api/login', ['login' => 'admin@example.com', 'password' => 'wrong'])->assertJsonPath('code', 'wrong');
        $r = $this->postJson('/api/register', ['name' => 'Buyer', 'mobile' => '01722222222', 'password' => 'secret12'])->assertOk();
        $this->assertNull($r->json('access'));
        $this->postJson('/api/login', ['login' => '01722222222', 'password' => 'secret12'])->assertOk();
        $this->withToken($r->json('token'))->getJson('/api/admin/state')->assertStatus(403);
        $this->as(null)->getJson('/api/admin/state')->assertStatus(401);
    }

    public function test_every_admin_action_needs_its_permission(): void
    {
        $nobody = $this->staff(['reports.view']);
        $p = $this->product();
        $o = $this->order($this->product())['order']['no'];
        Rec::put('requests', ['id' => 'EN-T1', 'kind' => 'enquiry', 'status' => 'new', 'createdAt' => Rec::now(), 'name' => 'Test', 'mobile' => '01711111111', 'message' => 'Hi']);
        Rec::put('reviews', ['id' => 'rev-t1', 'at' => Rec::now(), 'status' => 'pending', 'pid' => $p['id'], 'stars' => 5, 'name' => 'Test', 'text' => 'Good']);
        $calls = [
            ['post', 'list/faqs', ['item' => ['id' => 'new', 'q' => ['en' => 'a'], 'a' => ['en' => 'b']]]], ['delete', 'list/faqs/f1'], ['post', 'sort/faqs', ['ids' => []]],
            ['post', 'products', ['item' => $p]], ['post', "products/{$p['id']}/status", ['status' => 'draft']], ['delete', "products/{$p['id']}"],
            ['post', 'stock/adjust', []], ['post', 'stock/transfer', []], ['post', "orders/$o/status", ['status' => 'confirmed']], ['post', "orders/$o/status", ['status' => 'cancelled']],
            ['post', "orders/$o/branch"], ['post', "orders/$o/payment"], ['post', "orders/$o/refund"], ['patch', "orders/$o"], ['post', 'setting/settings', ['value' => []]], ['post', 'setting/home', ['value' => []]],
            ['post', 'gateway'], ['post', 'media'], ['post', 'staff', ['item' => ['name' => 'x', 'role' => 1]]], ['post', 'roles', ['item' => ['name' => 'x']]], ['delete', 'staff/1'], ['delete', 'roles/2'],
            ['patch', 'requests/'.'EN-T1', []], ['delete', 'requests/'.'EN-T1'], ['post', 'reviews/'.'rev-t1', []], ['delete', 'reviews/'.'rev-t1'],
        ];
        $this->as($nobody);
        foreach ($calls as $c) {
            $r = $this->json($c[0], "/api/admin/{$c[1]}", $c[2] ?? []);
            $this->assertSame(403, $r->status(), "{$c[0]} {$c[1]}: ".substr($r->getContent(), 0, 200));
        }
        $state = $this->getJson('/api/admin/state')->assertOk();
        $this->assertSame('', $state->json('upsert.orders.0.customer.mobile'), 'reports must not show who bought');
        $this->assertSame([], $state->json('upsert.audit'));
        $this->assertSame([], $state->json('set.customers'));
        $this->assertNull($state->json('set.gateway'));
    }

    public function test_admin_makes_a_role_and_a_person_who_can_do_only_that(): void
    {
        $this->as($this->admin());
        $r = $this->postJson('/api/admin/roles', ['item' => ['name' => 'Writer', 'color' => 'blue', 'permissions' => ['faqs.update', 'nonsense.view']]])->assertOk();
        $role = collect($r->json('set.roles'))->firstWhere('name', 'Writer');
        $this->assertEqualsCanonicalizing(['faqs.update', 'faqs.view'], $role['permissions']);
        $this->postJson('/api/admin/staff', ['item' => ['name' => 'Rima', 'email' => 'rima@example.com', 'password' => 'secret12', 'role' => $role['id'], 'branches' => [], 'active' => true]])->assertOk();
        $this->deleteJson("/api/admin/roles/{$role['id']}")->assertStatus(422); // still in use

        $in = $this->as(null)->postJson('/api/login', ['login' => 'rima@example.com', 'password' => 'secret12'])->assertOk();
        $faq = Rec::all('faqs')[0];
        $faq['a']['en'] = '<p onclick="x()">Hi <strong>you</strong></p><script>alert(1)</script><a href="javascript:x()">z</a>';
        $this->app['auth']->forgetGuards();
        $this->withToken($in->json('token'));
        $this->postJson('/api/admin/list/faqs', ['item' => $faq])->assertOk();
        $this->deleteJson("/api/admin/list/faqs/{$faq['id']}")->assertStatus(403);
        $this->postJson('/api/admin/setting/settings', ['value' => ['feeDhaka' => 1]])->assertStatus(403);
        $saved = Rec::find('faqs', $faq['id'])['a']['en'];
        $this->assertStringContainsString('<strong>you</strong>', $saved);
        foreach (['script', 'onclick', 'javascript'] as $bad) {
            $this->assertStringNotContainsString($bad, $saved);
        }
        $this->assertStringContainsString('you</strong>', $this->getJson('/api/site')->getContent() ? json_decode(json_encode(Rec::find('faqs', $faq['id'])))->a->en : '');

        // Switching the person off signs them out.
        $rima = User::where('email', 'rima@example.com')->first();
        $this->as($this->admin())->postJson('/api/admin/staff', ['item' => ['id' => $rima->id, 'name' => 'Rima', 'email' => $rima->email, 'role' => $role['id'], 'active' => false]])->assertOk();
        $this->postJson('/api/login', ['login' => 'rima@example.com', 'password' => 'secret12'])->assertJsonPath('code', 'off');
        $this->assertSame(0, $rima->tokens()->count());
    }

    public function test_nobody_can_give_more_than_they_have(): void
    {
        $u = $this->staff(['staff.view', 'staff.create', 'staff.update', 'staff.delete', 'roles.view', 'roles.create', 'roles.update']);
        $this->as($u);
        $super = Role::where('super', true)->first();
        $this->postJson('/api/admin/staff', ['item' => ['name' => 'x', 'email' => 'x@example.com', 'password' => 'secret12', 'role' => $super->id, 'active' => true]])->assertStatus(403);
        $this->postJson('/api/admin/staff', ['item' => ['id' => $this->admin()->id, 'name' => 'x', 'email' => 'x@example.com', 'password' => 'secret12', 'role' => $u->role_id, 'active' => true]])->assertStatus(403);
        $this->deleteJson('/api/admin/staff/'.$this->admin()->id)->assertStatus(403);
        $this->postJson('/api/admin/roles', ['item' => ['id' => $u->role_id, 'name' => 'Mine', 'permissions' => ['orders.view']]])->assertStatus(403);
        $this->as($this->admin())->deleteJson('/api/admin/staff/'.$this->admin()->id)->assertStatus(422);
        $this->postJson('/api/admin/staff', ['item' => ['id' => $this->admin()->id, 'name' => 'x', 'email' => 'x@example.com', 'role' => $u->role_id, 'active' => true]])->assertStatus(422);
        $this->assertTrue($this->admin()->role->super);
    }

    public function test_order_uses_server_prices_and_stock(): void
    {
        $p = $this->product();
        $stock = $p['variants'][0]['stock'];
        $o = $this->order($p, ['price' => 1], 2);
        $this->assertArrayHasKey('order', $o, json_encode($o));
        $this->assertEquals($p['variants'][0]['sale'] ?? $p['variants'][0]['price'], $o['order']['items'][0]['price']);
        $this->assertSame($stock - 2, Rec::find('products', $p['id'])['variants'][0]['stock']);
        $this->getJson("/api/orders/{$o['order']['no']}")->assertStatus(404); // needs the key
        $this->getJson("/api/orders/{$o['order']['no']}?token={$o['token']}")->assertOk();
        $this->assertSame('stock', $this->order($p, [], $stock + 5)['code'] ?? null);

        // Cancelling puts the units back.
        $this->postJson("/api/orders/{$o['order']['no']}/ask", ['token' => $o['token'], 'status' => 'cancelled', 'note' => 'Changed my mind'])->assertOk();
        $this->assertSame($stock, Rec::find('products', $p['id'])['variants'][0]['stock']);
    }

    public function test_same_order_sent_twice_is_one_order(): void
    {
        $p = $this->product();
        $key = 'key-'.uniqid('', true);
        $a = $this->order($p, ['key' => $key]);
        $b = $this->order($p, ['key' => $key]);
        $this->assertSame($a['order']['no'], $b['order']['no']);
    }

    public function test_batteries_need_online_payment_or_emi(): void
    {
        $p = $this->product(true);
        $this->assertSame('payment', $this->order($p)['code'] ?? null);
        $this->assertSame('payment', $this->order($p, ['payment' => 'emi', 'months' => 7])['code'] ?? null);
        $this->assertSame('payment', $this->order($this->product(), ['payment' => 'emi', 'months' => 6])['code'] ?? null);
        $o = $this->order($p, ['payment' => 'emi', 'months' => 6]);
        $this->assertSame(6, $o['order']['payment']['months'] ?? null, json_encode($o));
        $no = $o['order']['no'];
        $this->postJson("/api/orders/$no/practice", [])->assertStatus(404);
        $this->postJson("/api/orders/$no/practice", ['token' => $o['token']])->assertJsonPath('order.payment.status', 'paid');
        $this->postJson("/api/orders/$no/practice", ['token' => $o['token']])->assertStatus(422);
    }

    public function test_real_payment_is_checked_with_sslcommerz(): void
    {
        $this->as($this->admin())->postJson('/api/admin/gateway', ['mode' => 'live', 'storeId' => 'shop1', 'password' => 'pw'])->assertOk()->assertJsonPath('set.gateway.working', 'live');
        $this->assertStringNotContainsString('"pw"', $this->getJson('/api/admin/state')->getContent());
        $this->as(null);
        $o = $this->order($this->product(true), ['payment' => 'online']);
        $no = $o['order']['no'];
        $total = $o['order']['totals']['total'];
        $answer = ['status' => 'VALID', 'currency_type' => 'BDT', 'risk_level' => '0', 'tran_id' => "$no~abc", 'currency_amount' => $total - 50, 'card_type' => 'BKASH', 'bank_tran_id' => 'B1'];
        Http::fake([
            '*/gwprocess/*' => Http::response(['status' => 'SUCCESS', 'GatewayPageURL' => 'https://securepay.sslcommerz.com/x']),
            '*/validator/*' => Http::sequence()->push(['status' => 'INVALID_TRANSACTION'])->push($answer)->push(['currency_amount' => $total] + $answer)->push(['currency_amount' => $total] + $answer),
        ]);
        $this->postJson("/api/orders/$no/practice", ['token' => $o['token']])->assertStatus(403);
        $this->postJson("/api/orders/$no/pay", ['token' => $o['token']])->assertJsonPath('url', 'https://securepay.sslcommerz.com/x');
        foreach (['unpaid', 'unpaid', 'paid', 'paid'] as $after) { // invented, too little, right, repeated
            $this->post('/api/pay/ipn', ['val_id' => 'v', 'tran_id' => "$no~abc", 'status' => 'VALID'])->assertOk();
            $this->assertSame($after, Rec::find('orders', $no)['payment']['status']);
        }
        $this->assertCount(1, Rec::find('orders', $no)['payment']['log']);
        $this->post('/api/pay/cancel', ['tran_id' => "$no~abc"])->assertRedirectContains("/order/$no?payment=cancelled");
    }

    public function test_website_changes_show_at_once(): void
    {
        $this->as($this->admin());
        $this->postJson('/api/admin/setting/texts', ['value' => ['Add to cart' => ['en' => 'Buy it', 'bn' => 'কিনুন']]])->assertOk();
        $this->postJson('/api/admin/setting/settings', ['value' => ['feeDhaka' => 99]])->assertOk();
        $home = Rec::setting('home');
        $home['sections'][0]['on'] = false;
        $this->postJson('/api/admin/setting/home', ['value' => $home])->assertOk();
        $site = $this->as(null)->getJson('/api/site')->assertOk();
        $this->assertSame('Buy it', $site->json('texts')['Add to cart']['en']);
        $this->assertSame(99, $site->json('settings.feeDhaka'));
        $this->assertFalse($site->json('home.sections.0.on'));
        $this->assertNotEmpty($site->json('settings.phone'));
        $this->as($this->admin())->postJson('/api/admin/setting/texts', ['value' => ['Add to cart' => null]])->assertOk();
        $this->assertArrayNotHasKey('Add to cart', $this->getJson('/api/site')->json('texts'));
    }
}
