<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use App\Support\Clean;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Staff accounts and roles. Nobody can hand out more than they have: only a Super Admin can change a Super Admin, and
 * other people can give only permissions they hold themselves.
 */
class TeamController extends Controller
{
    private function need(string $p): User
    {
        $u = request()->user();
        $u->allowed($p) || Clean::fail('Your role does not allow this', status: 403);

        return $u;
    }

    private function within(User $u, Role $role): void
    {
        if (! $u->role->super && ($role->super || array_diff($role->permissions, $u->role->permissions))) {
            Clean::fail('This role can do more than yours. Ask a Super Admin.', status: 403);
        }
    }

    private function answer(User $u, array $log): array
    {
        $a = AdminController::audit($u, ...$log);
        $u->refresh();

        return [
            'upsert' => $u->allowed('audit.view') ? ['audit' => [$a]] : [],
            'set' => [
                'staff' => User::whereNotNull('role_id')->orderBy('id')->get()->map(fn ($x) => $x->forPanel($u->allowed('staff.view')))->all(),
                'roles' => Role::orderByDesc('super')->orderBy('id')->get()->map->forPanel()->all(),
                'me' => $u->forSelf(),
            ],
        ];
    }

    private function keepOneSuper(): void
    {
        User::where('active', true)->whereHas('role', fn ($q) => $q->where('super', true))->exists() || Clean::fail('Keep at least one active Super Admin');
    }

    public function saveStaff(Request $r)
    {
        $x = (array) $r->input('item');
        $id = $x['id'] ?? null;
        $user = is_numeric($id) ? User::whereNotNull('role_id')->find($id) : null;
        $u = $this->need($user ? 'staff.update' : 'staff.create');
        $role = Role::find($x['role'] ?? 0) ?? Clean::fail('Choose a role');
        $this->within($u, $role);
        $user && $this->within($u, $user->role);
        $name = Clean::text($x['name'] ?? '', 100) ?: Clean::fail('Add a name');
        $email = mb_strtolower(Clean::text($x['email'] ?? '', 190));
        $mobile = Clean::text($x['mobile'] ?? '', 30);
        $mobile = $mobile ? (Clean::mobile($mobile) ?? Clean::fail('Enter an 11-digit mobile number')) : null;
        filter_var($email, FILTER_VALIDATE_EMAIL) || Clean::fail('Add an email. This person signs in with it.');
        $taken = fn ($col, $v) => $v && User::where($col, $v)->when($user, fn ($q) => $q->whereKeyNot($user->id))->exists();
        $taken('email', $email) && Clean::fail('Another account uses this email');
        $taken('mobile', $mobile) && Clean::fail('Another account uses this mobile number');
        $data = ['name' => $name, 'email' => $email, 'mobile' => $mobile, 'role_id' => $role->id, 'branches' => array_values(array_filter((array) ($x['branches'] ?? []), 'is_string')), 'active' => ! empty($x['active'])];
        if (! $user || ! empty($x['password'])) {
            AuthController::strong($x['password'] ?? null);
            $data['password'] = $x['password'];
        }

        return DB::transaction(function () use ($u, $user, $data, $name) {
            $old = $user;
            $user ? $user->update($data) : $user = User::create($data);
            $this->keepOneSuper();
            if ($old && (! $user->active || isset($data['password'])) && $user->id !== $u->id) {
                $user->tokens()->delete(); // signs them out everywhere
            }

            return $this->answer($u, [$old ? 'staff.update' : 'staff.create', $name, isset($data['password']) && $old ? 'New password' : '']);
        });
    }

    public function deleteStaff(User $user)
    {
        $u = $this->need('staff.delete');
        $user->role || Clean::fail('Person not found', status: 404);
        $user->id === $u->id && Clean::fail('You cannot delete the account you are using');
        $this->within($u, $user->role);

        return DB::transaction(function () use ($u, $user) {
            $user->tokens()->delete();
            $user->delete();
            $this->keepOneSuper();

            return $this->answer($u, ['staff.delete', $user->name]);
        });
    }

    public function saveRole(Request $r)
    {
        $x = (array) $r->input('item');
        $role = is_numeric($x['id'] ?? null) ? Role::find($x['id']) : null;
        $u = $this->need($role ? 'roles.update' : 'roles.create');
        $role?->super && Clean::fail('The Super Admin role always has full access');
        $role && $this->within($u, $role);
        $name = Clean::text($x['name'] ?? '', 60) ?: Clean::fail('Give the role a name');
        Role::where('name', $name)->when($role, fn ($q) => $q->whereKeyNot($role->id))->exists() && Clean::fail('Another role has this name');
        $known = collect(config('access.groups'))->flatMap(fn ($g) => collect($g)->flatMap(fn ($m, $k) => array_map(fn ($a) => "$k.$a", array_keys($m[2]))))->all();
        $wanted = array_values(array_intersect($known, (array) ($x['permissions'] ?? [])));
        // Being able to change something without seeing it makes no sense.
        $wanted = array_values(array_unique([...$wanted, ...array_map(fn ($p) => explode('.', $p)[0].'.view', $wanted)]));
        $wanted || Clean::fail('Switch on at least one menu for this role');
        $data = ['name' => $name, 'about' => Clean::text($x['about'] ?? '', 200), 'color' => Clean::text($x['color'] ?? 'teal', 20), 'permissions' => $wanted];
        $this->within($u, new Role($data + ['super' => false]));
        $made = ! $role;
        $role ? $role->update($data) : Role::create($data);

        return $this->answer($u, [$made ? 'roles.create' : 'roles.update', $name, count($wanted).' permissions']);
    }

    public function deleteRole(Role $role)
    {
        $u = $this->need('roles.delete');
        $role->super && Clean::fail('The Super Admin role cannot be deleted');
        $this->within($u, $role);
        $n = $role->users()->count();
        $n && Clean::fail("$n ".($n === 1 ? 'person has' : 'people have').' this role. Give them another role first.');
        $role->delete();

        return $this->answer($u, ['roles.delete', $role->name]);
    }

    /** Switches a customer account on or off, or sets a new password for someone who forgot theirs. */
    public function customer(Request $r, User $user)
    {
        $u = $this->need('customers.update');
        $user->role_id && Clean::fail('Change staff accounts on the Team page', status: 403);
        if ($r->filled('password')) {
            AuthController::strong($r->input('password'));
            $user->password = $r->input('password');
        }
        if ($r->has('active')) {
            $user->active = $r->boolean('active');
        }
        $user->save();
        $user->tokens()->delete();
        AdminController::audit($u, 'customers.update', $user->name, $r->filled('password') ? 'New password' : ($user->active ? 'Switched on' : 'Switched off'));

        return ['ok' => true];
    }
}
