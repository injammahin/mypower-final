<?php

use App\Http\Controllers\Api\AdminController as Admin;
use App\Http\Controllers\Api\AuthController as Auth;
use App\Http\Controllers\Api\SiteController as Site;
use App\Http\Controllers\Api\TeamController as Team;
use Illuminate\Support\Facades\Route;

Route::get('site', [Site::class, 'index']);
Route::get('sitemap', [Site::class, 'sitemap']);
Route::post('coupon', [Site::class, 'coupon'])->middleware('throttle:30,1');

Route::middleware('throttle:sign-in')->group(function () {
    Route::post('login', [Auth::class, 'login']);
    Route::post('register', [Auth::class, 'register']);
});
Route::middleware('auth:sanctum')->group(function () {
    Route::get('me', [Auth::class, 'me']);
    Route::patch('me', [Auth::class, 'update']);
    Route::post('me/password', [Auth::class, 'password'])->middleware('throttle:10,1');
    Route::post('logout', [Auth::class, 'logout']);
});

Route::middleware('throttle:shop')->group(function () {
    Route::post('orders', [Site::class, 'order']);
    Route::post('requests', [Site::class, 'request']);
    Route::post('reviews', [Site::class, 'review']);
    Route::post('photo', [Site::class, 'photo']);
    Route::post('track', [Site::class, 'track']);
    Route::post('orders/{no}/pay', [Site::class, 'pay']);
    Route::post('orders/{no}/practice', [Site::class, 'practice']);
    Route::post('orders/{no}/ask', [Site::class, 'ask']);
});
Route::get('orders/{no}', [Site::class, 'show'])->middleware('throttle:60,1');
Route::post('pay/{result}', [Site::class, 'paid'])->whereIn('result', ['success', 'fail', 'cancel', 'ipn']);

Route::prefix('admin')->middleware(['auth:sanctum', 'staff'])->group(function () {
    Route::get('state', [Admin::class, 'state']);
    Route::post('list/{list}', [Admin::class, 'save']);
    Route::delete('list/{list}/{id}', [Admin::class, 'remove']);
    Route::post('sort/{list}', [Admin::class, 'sort']);
    Route::post('products', [Admin::class, 'product']);
    Route::post('products/{id}/status', [Admin::class, 'productStatus']);
    Route::delete('products/{id}', [Admin::class, 'productDelete']);
    Route::post('stock/adjust', [Admin::class, 'adjust']);
    Route::post('stock/transfer', [Admin::class, 'transfer']);
    Route::post('orders/{no}/status', [Admin::class, 'orderStatus']);
    Route::post('orders/{no}/branch', [Admin::class, 'orderBranch']);
    Route::post('orders/{no}/payment', [Admin::class, 'payment']);
    Route::post('orders/{no}/refund', [Admin::class, 'refund']);
    Route::patch('orders/{no}', [Admin::class, 'orderPatch']);
    Route::patch('requests/{id}', [Admin::class, 'requestPatch']);
    Route::delete('requests/{id}', [Admin::class, 'requestDelete']);
    Route::post('reviews/{id}', [Admin::class, 'review']);
    Route::delete('reviews/{id}', [Admin::class, 'reviewDelete']);
    Route::post('setting/{key}', [Admin::class, 'setting']);
    Route::post('gateway', [Admin::class, 'gateway']);
    Route::post('media', [Admin::class, 'upload']);
    Route::delete('media/{id}', [Admin::class, 'mediaDelete']);

    Route::post('staff', [Team::class, 'saveStaff']);
    Route::delete('staff/{user}', [Team::class, 'deleteStaff']);
    Route::post('roles', [Team::class, 'saveRole']);
    Route::delete('roles/{role}', [Team::class, 'deleteRole']);
    Route::post('customers/{user}', [Team::class, 'customer']);
});
