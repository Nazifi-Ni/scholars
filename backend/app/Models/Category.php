<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'icon',
        'description',
        'sort_order',
        'is_featured_on_home',
    ];

    protected $casts = [
        'is_featured_on_home' => 'boolean',
        'sort_order' => 'integer',
    ];
}
