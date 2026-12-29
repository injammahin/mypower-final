<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use App\Support\Rec;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Fills an empty shop. Running it again does not touch lists that already have records. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $all = config('access.groups');
            $crud = fn (string ...$modules) => collect($all)->flatMap(fn ($g) => collect($g)->only($modules)->flatMap(fn ($m, $k) => array_map(fn ($a) => "$k.$a", array_keys($m[2]))))->values()->all();
            if (! Role::exists()) {
                Role::create(['name' => 'Super Admin', 'about' => 'Full control of everything', 'color' => 'gold', 'super' => true, 'permissions' => []]);
                foreach ([
                    ['Catalogue Manager', 'Products, categories, brands, photos and prices', 'blue', [...$crud('products', 'categories', 'brands', 'media'), 'inventory.view']],
                    ['Branch Manager', 'Stock of the assigned branches and the orders they supply', 'green', [...$crud('inventory'), 'products.view', 'orders.view']],
                    ['Order Manager', 'Orders, payments, delivery and customers', 'teal', [...$crud('orders', 'customers'), 'inventory.view', 'products.view']],
                    ['Customer Support', 'Messages, EMI requests, warranty and reviews', 'purple', [...$crud('requests', 'warranty', 'reviews'), 'customers.view', 'orders.view']],
                    ['Content Manager', 'The website: home page, banners, pages, words and offers', 'pink', $crud('home', 'banners', 'pages', 'faqs', 'texts', 'menus', 'media', 'seo', 'coupons', 'reviews')],
                    ['Analyst', 'Reports only, no changes', 'grey', ['reports.view', 'products.view']],
                ] as [$name, $about, $color, $permissions]) {
                    Role::create(compact('name', 'about', 'color', 'permissions'));
                }
            }
            $email = mb_strtolower((string) env('ADMIN_EMAIL'));
            if ($email && env('ADMIN_PASSWORD') && ! User::where('email', $email)->exists()) {
                User::create(['name' => 'MyPower Admin', 'email' => $email, 'password' => env('ADMIN_PASSWORD'), 'role_id' => Role::where('super', true)->value('id')]);
            }

            $data = json_decode(file_get_contents(database_path('seed/site.json')), true, flags: JSON_THROW_ON_ERROR);
            foreach ($data['settings'] as $key => $value) {
                DB::table('settings')->where('key', $key)->exists() || Rec::setSetting($key, $value);
            }
            // The sample orders keep their distance from today.
            $days = (int) Carbon::parse($data['madeAt'])->diffInDays(now());
            foreach ($data['lists'] as $list => $items) {
                if (DB::table($list)->exists()) {
                    continue;
                }
                // Newest first in the file, and the newest must get the highest number.
                foreach (in_array($list, ['orders', 'requests', 'reviews', 'movements', 'audits'], true) ? array_reverse($items) : $items as $item) {
                    array_walk_recursive($item, function (&$v) use ($days) {
                        if (is_string($v) && preg_match('/^\d{4}-\d\d-\d\dT[\d:.]+Z$/', $v)) {
                            $v = Carbon::parse($v)->addDays($days)->toISOString();
                        }
                    });
                    Rec::put($list, $item);
                }
            }
        });
    }
}
