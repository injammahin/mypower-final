<?php

use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // An empty field means "switched off" in the settings, so it must not turn into null.
        $middleware->convertEmptyStringsToNull(except: [fn () => true]);
        $middleware->alias(['staff' => App\Http\Middleware\Staff::class]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(fn (Request $r) => $r->is('api/*'));
        $exceptions->render(fn (AuthenticationException $e) => response()->json(['error' => 'Please sign in again', 'code' => 'signin'], 401));
        $exceptions->render(fn (TooManyRequestsHttpException $e) => response()->json(['error' => 'Too many tries. Wait a minute and try again.', 'code' => 'slow'], 429));
    })->create();
