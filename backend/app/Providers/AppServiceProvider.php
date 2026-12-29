<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        // Slows down anyone who guesses passwords, per account and per address.
        RateLimiter::for('sign-in', fn (Request $r) => [
            Limit::perMinute(6)->by('who:'.mb_strtolower((string) $r->input('login', $r->input('mobile')))),
            Limit::perMinute(20)->by('ip:'.$r->ip()),
        ]);
        RateLimiter::for('shop', fn (Request $r) => Limit::perMinute(20)->by($r->ip()));
    }
}
