<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Category;
use App\Support\PublicCache;

class CategoryController extends Controller
{
    public function index()
    {
        return response()->json(Category::orderBy('sort_order')->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'required|string|max:255|unique:categories',
            'icon' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'sort_order' => 'nullable|integer'
        ]);

        $validated['sort_order'] = (int) ($validated['sort_order'] ?? 0);

        $category = Category::create($validated);
        PublicCache::bumpVersion();
        return response()->json($category, 201);
    }

    public function show(Category $category)
    {
        return response()->json($category);
    }

    public function update(Request $request, Category $category)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'required|string|max:255|unique:categories,slug,' . $category->id,
            'icon' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'sort_order' => 'nullable|integer'
        ]);

        $validated['sort_order'] = (int) ($validated['sort_order'] ?? 0);

        $category->update($validated);
        PublicCache::bumpVersion();
        return response()->json($category);
    }

    public function destroy(Category $category)
    {
        $category->delete();
        PublicCache::bumpVersion();
        return response()->json(null, 204);
    }

    public function toggleFeatured(Category $category)
    {
        $category->is_featured_on_home = !$category->is_featured_on_home;
        $category->save();
        PublicCache::bumpVersion();
        return response()->json($category);
    }
}
