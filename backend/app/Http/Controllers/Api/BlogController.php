<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BlogPost;
use App\Support\PublicCache;
use Illuminate\Http\Request;

class BlogController extends Controller
{
    private const LIST_COLUMNS = [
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
    ];

    public function index()
    {
        $payload = PublicCache::remember('blog_index', 300, function () {
            $posts = BlogPost::select(self::LIST_COLUMNS)
                ->where('status', 'published')
                ->orderBy('published_at', 'desc')
                ->get();

            return ['posts' => $posts];
        });

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    }

    public function show($slug)
    {
        $payload = PublicCache::remember('blog_show:' . $slug, 300, function () use ($slug) {
            $post = BlogPost::where('slug', $slug)
                ->where('status', 'published')
                ->with(['comments' => function ($query) {
                    $query->orderBy('created_at', 'desc');
                }])
                ->first();

            if (!$post) {
                return null;
            }

            $related = BlogPost::select('id', 'title', 'slug', 'excerpt', 'featured_image', 'category', 'reading_minutes', 'published_at')
                ->where('status', 'published')
                ->where('slug', '!=', $slug)
                ->orderBy('published_at', 'desc')
                ->take(3)
                ->get();

            return [
                'post' => $post,
                'related' => $related,
            ];
        });

        if ($payload === null) {
            return response()->json(['post' => null, 'related' => []], 404);
        }

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    }

    public function storeComment(Request $request, $slug)
    {
        $post = BlogPost::where('slug', $slug)->where('status', 'published')->firstOrFail();

        $data = $request->validate([
            'author_name' => 'required|string|max:100',
            'content' => 'required|string|max:1000',
        ]);

        $comment = $post->comments()->create($data);

        // Bust the cached post so the new comment appears immediately
        PublicCache::forgetRaw(PublicCache::key('blog_show:' . $slug));

        return response()->json(['comment' => $comment], 201);
    }
}
