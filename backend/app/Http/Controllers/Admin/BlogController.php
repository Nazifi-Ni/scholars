<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\BlogPost;
use App\Support\PublicCache;
use Cloudinary\Cloudinary;

class BlogController extends Controller
{
    public function index()
    {
        return response()->json(
            BlogPost::select([
                'id',
                'title',
                'slug',
                'excerpt',
                'featured_image',
                'category',
                'tags',
                'reading_minutes',
                'status',
                'published_at',
                'created_at',
                'updated_at',
            ])
                ->orderBy('created_at', 'desc')
                ->get()
        );
    }

    private function uploadImage(Request $request): ?string
    {
        if (!$request->hasFile('image')) {
            return null;
        }

        $cloudinaryUrl = config('services.cloudinary.url');
        if ($cloudinaryUrl) {
            try {
                $cloudinary = new Cloudinary($cloudinaryUrl);
                $uploadResult = $cloudinary->uploadApi()->upload($request->file('image')->getRealPath(), [
                    'folder' => 'scholarsconnect/blogs'
                ]);
                if (!empty($uploadResult['secure_url'])) {
                    return $uploadResult['secure_url'];
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Cloudinary upload failed for blog: ' . $e->getMessage());
            }
        }

        $path = $request->file('image')->store('blogs', 'public');
        return '/storage/' . $path;
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'slug' => 'required|string|max:255|unique:blog_posts',
            'excerpt' => 'nullable|string',
            'content' => 'nullable|string',
            'category' => 'nullable|string',
            'tags' => 'nullable|array',
            'reading_minutes' => 'nullable|integer|min:1',
            'status' => 'required|in:draft,published,archived,closed',
            'image' => 'nullable|image|max:5120',
            'meta_title' => 'nullable|string|max:255',
            'meta_description' => 'nullable|string',
            'meta_keywords' => 'nullable|string',
        ]);

        unset($validated['image']);

        $uploadedUrl = $this->uploadImage($request);
        if ($uploadedUrl !== null) {
            $validated['featured_image'] = $uploadedUrl;
        }

        $validated['tags'] = $validated['tags'] ?? [];
        $validated['reading_minutes'] = (int) ($validated['reading_minutes'] ?? 4);

        $post = BlogPost::create($validated);
        PublicCache::bumpVersion();
        return response()->json($post, 201);
    }

    public function show($id)
    {
        $post = BlogPost::findOrFail($id);
        return response()->json($post);
    }

    public function update(Request $request, $id)
    {
        $post = BlogPost::findOrFail($id);

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'slug' => 'required|string|max:255|unique:blog_posts,slug,' . $post->id,
            'excerpt' => 'nullable|string',
            'content' => 'nullable|string',
            'category' => 'nullable|string',
            'tags' => 'nullable|array',
            'reading_minutes' => 'nullable|integer|min:1',
            'status' => 'required|in:draft,published,archived,closed',
            'image' => 'nullable|image|max:5120',
            'meta_title' => 'nullable|string|max:255',
            'meta_description' => 'nullable|string',
            'meta_keywords' => 'nullable|string',
        ]);

        unset($validated['image']);

        $uploadedUrl = $this->uploadImage($request);
        if ($uploadedUrl !== null) {
            $validated['featured_image'] = $uploadedUrl;
        }

        $validated['tags'] = $validated['tags'] ?? [];
        $validated['reading_minutes'] = (int) ($validated['reading_minutes'] ?? 4);

        $post->update($validated);
        PublicCache::bumpVersion();
        return response()->json($post);
    }

    public function destroy($id)
    {
        $post = BlogPost::findOrFail($id);
        $post->delete();
        PublicCache::bumpVersion();
        return response()->json(null, 204);
    }
}
