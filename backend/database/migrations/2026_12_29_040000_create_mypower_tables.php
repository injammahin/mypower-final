<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Columns that are searched on. The full record is in `data`. */
    private array $lists = [
        'categories' => ['slug'], 'brands' => ['slug'], 'products' => ['slug', 'status'], 'coupons' => ['code'],
        'faqs' => [], 'branches' => [], 'banners' => [], 'pages' => [], 'media' => [],
        'orders' => ['mobile', 'status', 'user_id'], 'requests' => ['kind', 'status', 'mobile', 'user_id'],
        'reviews' => ['pid', 'status'], 'movements' => ['sku'], 'audits' => ['action'],
    ];

    public function up(): void
    {
        Schema::create('roles', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
            $t->string('about')->default('');
            $t->string('color', 20)->default('teal');
            $t->boolean('super')->default(false);
            $t->json('permissions');
            $t->timestamps();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->string('email')->nullable()->change();
            $t->string('mobile', 20)->nullable()->unique();
            $t->foreignId('role_id')->nullable()->constrained()->restrictOnDelete();
            $t->json('branches')->nullable();
            $t->json('profile')->nullable();
            $t->boolean('active')->default(true);
            $t->timestamp('last_login_at')->nullable();
        });
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key', 40)->primary();
            $t->longText('value');
            $t->timestamps();
        });
        foreach ($this->lists as $name => $columns) {
            Schema::create($name, function (Blueprint $t) use ($name, $columns) {
                $t->id('seq');
                $t->string('id', 80)->unique();
                foreach ($columns as $c) {
                    $t->string($c, 191)->nullable()->index();
                }
                if ($name === 'orders') {
                    $t->string('order_key', 80)->nullable()->unique(); // stops a double click from making two orders
                }
                $t->longText('data');
                $t->boolean('demo')->default(false);
                $t->timestamp('created_at')->nullable()->index();
                $t->timestamp('updated_at', 3)->nullable()->index();
            });
        }
    }

    public function down(): void
    {
        foreach (array_keys($this->lists) as $name) {
            Schema::dropIfExists($name);
        }
        Schema::dropIfExists('settings');
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('role_id');
            $t->dropColumn(['mobile', 'branches', 'profile', 'active', 'last_login_at']);
        });
        Schema::dropIfExists('roles');
    }
};
