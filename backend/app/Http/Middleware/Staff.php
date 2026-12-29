<?php

namespace App\Http\Middleware;

use App\Support\Clean;
use Closure;
use Illuminate\Http\Request;

/** Lets only active people with a role into the admin API. Each action checks its own permission as well. */
class Staff
{
    public function handle(Request $request, Closure $next)
    {
        $u = $request->user();
        if (! $u?->active || ! $u->role) {
            Clean::fail('You do not have access to the admin panel', status: 403);
        }

        return $next($request);
    }
}
