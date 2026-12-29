<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

/** One table for everybody. A person with a role can open the admin panel; a person without one is a customer. */
class User extends Authenticatable
{
    use HasApiTokens;

    protected $guarded = [];

    protected $hidden = ['password', 'remember_token'];

    protected $attributes = ['active' => true];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'branches' => 'array', 'profile' => 'array', 'active' => 'boolean', 'last_login_at' => 'datetime'];
    }

    public function role()
    {
        return $this->belongsTo(Role::class);
    }

    public function allowed(string $permission): bool
    {
        return $this->active && $this->role && ($this->role->super || in_array($permission, $this->role->permissions, true));
    }

    /** No branches chosen means every branch. */
    public function mayTouch(?string $branch): bool
    {
        return $this->role?->super || ! $this->branches || in_array($branch, $this->branches, true);
    }

    /** What the signed-in person gets about themselves. */
    public function forSelf(): array
    {
        return [
            'id' => (string) $this->id, 'name' => $this->name, 'email' => $this->email ?? '', 'mobile' => $this->mobile ?? '',
            'addresses' => $this->profile['addresses'] ?? [], 'consent' => (bool) ($this->profile['consent'] ?? false), 'photo' => $this->profile['photo'] ?? null,
            'branches' => $this->branches ?? [],
            'role' => $this->role ? ['id' => (string) $this->role->id, 'name' => $this->role->name, 'about' => $this->role->about, 'super' => $this->role->super, 'permissions' => $this->role->permissions] : null,
        ];
    }

    public function forPanel(bool $full): array
    {
        $x = ['id' => (string) $this->id, 'name' => $this->name, 'role' => (string) $this->role_id, 'active' => $this->active];

        return $full ? $x + ['email' => $this->email ?? '', 'mobile' => $this->mobile ?? '', 'branches' => $this->branches ?? [], 'lastLogin' => $this->last_login_at?->toISOString()] : $x;
    }
}
