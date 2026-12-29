<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Clean;
use App\Support\Rec;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/** One sign-in for customers and staff. The role decides what opens next. */
class AuthController extends Controller
{
    public function login(Request $r)
    {
        $login = Clean::text($r->input('login'), 190);
        $mobile = Clean::mobile($login);
        $u = User::where(fn ($q) => $mobile ? $q->where('mobile', $mobile) : $q->where('email', mb_strtolower($login)))->first();
        // The check runs for unknown names too, so the answer takes equally long.
        $ok = Hash::check((string) $r->input('password'), $u?->password ?? '$2y$12$C6UzMDM.H6dfI/f/IKcEeO7ZQkD1XgJ7o6zZ5bYl5p0c1u1n1n1n2');
        if (! $u || ! $ok) {
            Clean::fail('The email, mobile or password is wrong', ['code' => 'wrong']);
        }
        if (! $u->active) {
            Clean::fail('This account is switched off. Please contact us.', ['code' => 'off'], 403);
        }
        $u->update(['last_login_at' => now()]);
        if ($u->role) {
            AdminController::audit($u, 'admin.sign_in', $u->name);
        }

        return $this->session($u);
    }

    public function register(Request $r)
    {
        $mobile = Clean::mobile($r->input('mobile')) ?? Clean::fail('Enter an 11-digit mobile number', ['code' => 'mobile']);
        $name = Clean::text($r->input('name'), 100) ?: Clean::fail('Enter your name', ['code' => 'name']);
        $email = mb_strtolower(Clean::text($r->input('email'), 190));
        if ($email && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Clean::fail('Check the email address', ['code' => 'email']);
        }
        $this->strong($r->input('password'));
        if (User::where('mobile', $mobile)->when($email, fn ($q) => $q->orWhere('email', $email))->exists()) {
            Clean::fail('An account with this mobile or email already exists. Sign in instead.', ['code' => 'taken']);
        }

        return $this->session(User::create(['name' => $name, 'mobile' => $mobile, 'email' => $email ?: null, 'password' => $r->input('password'), 'last_login_at' => now()]));
    }

    private function session(User $u)
    {
        return ['token' => $u->createToken('web', expiresAt: now()->addDays(30))->plainTextToken] + $this->mine($u);
    }

    private function mine(User $u): array
    {
        $own = fn ($q) => $q->where('user_id', $u->id);

        return [
            'me' => $u->forSelf(),
            'myOrders' => array_map(SiteController::forCustomer(...), Rec::all('orders', $own, 200)),
            'myRequests' => array_map(fn ($x) => collect($x)->only(['id', 'kind', 'status', 'createdAt', 'product', 'serial', 'registration', 'reply'])->all(), Rec::all('requests', $own, 200)),
            'access' => $u->role ? config('access.groups') : null,
        ];
    }

    public function me(Request $r)
    {
        if (! $r->user()->active) {
            Clean::fail('Please sign in again', ['code' => 'signin'], 401);
        }

        return $this->mine($r->user());
    }

    public function update(Request $r)
    {
        $u = $r->user();
        $profile = $u->profile ?? [];
        if ($r->has('name')) {
            $u->name = Clean::text($r->input('name'), 100) ?: Clean::fail('Enter your name');
        }
        if ($r->has('email')) {
            $email = mb_strtolower(Clean::text($r->input('email'), 190));
            if ($email && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                Clean::fail('Check the email address');
            }
            if ($email && User::where('email', $email)->whereKeyNot($u->id)->exists()) {
                Clean::fail('Another account uses this email');
            }
            if (! $email && ! $u->mobile) {
                Clean::fail('Keep an email, because you sign in with it');
            }
            $u->email = $email ?: null;
        }
        if ($r->has('consent')) {
            $profile['consent'] = $r->boolean('consent');
        }
        if (is_array($r->input('addresses'))) {
            $keys = ['id', 'label', 'division', 'district', 'area', 'line', 'postcode', 'recipient', 'phone'];
            $profile['addresses'] = array_map(fn ($a) => [...array_map(fn ($k) => Clean::text($a[$k] ?? '', 200), array_combine($keys, $keys)), 'isDefault' => ! empty($a['isDefault'])], array_slice($r->input('addresses'), 0, 20));
        }
        $u->profile = $profile;
        $u->save();

        return ['me' => $u->forSelf()];
    }

    public function password(Request $r)
    {
        $u = $r->user();
        if (! Hash::check((string) $r->input('old'), $u->password)) {
            Clean::fail('Your current password is wrong');
        }
        $this->strong($r->input('password'));
        $u->update(['password' => $r->input('password')]);
        $u->tokens()->whereKeyNot($u->currentAccessToken()->id)->delete(); // other devices sign in again

        return ['ok' => true];
    }

    public function logout(Request $r)
    {
        $r->user()->currentAccessToken()->delete();

        return ['ok' => true];
    }

    public static function strong(mixed $p): void
    {
        if (! is_string($p) || mb_strlen($p) < 6 || strlen($p) > 72) {
            Clean::fail('Use a password of 6 to 72 characters', ['code' => 'password']);
        }
    }
}
