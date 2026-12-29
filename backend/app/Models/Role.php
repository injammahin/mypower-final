<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Role extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['permissions' => 'array', 'super' => 'boolean'];
    }

    public function users()
    {
        return $this->hasMany(User::class);
    }

    public function forPanel(): array
    {
        return ['id' => (string) $this->id, 'name' => $this->name, 'about' => $this->about, 'color' => $this->color, 'super' => $this->super, 'permissions' => $this->permissions, 'people' => $this->users()->count()];
    }
}
