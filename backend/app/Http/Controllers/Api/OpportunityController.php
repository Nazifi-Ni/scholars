<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Country;
use App\Models\Opportunity;
use App\Support\PublicCache;
use Illuminate\Http\Request;

class OpportunityController extends Controller
{
    private const CARD_COLUMNS = [
        'id',
        'title',
        'slug',
        'summary',
        'opportunity_type',
        'funding_type',
        'degree_levels',
        'eligible_countries',
        'deadline',
        'featured_image',
        'is_verified',
        'is_featured',
        'is_sponsored',
        'is_expired',
        'views_count',
        'bookmarks_count',
        'application_difficulty',
        'provider',
        'category_id',
        'country_id',
        'university_id',
        'organization_id',
        'created_at',
    ];

    private const CARD_RELATIONS = [
        'category:id,name,slug',
        'country:id,name,slug,flag_emoji',
        'university:id,name,slug',
        'organization:id,name,slug',
    ];

    public function search(Request $request)
    {
        $pageSize = 12;
        $cacheParams = [
            'q' => trim((string) $request->input('q', '')),
            'type' => (string) $request->input('type', ''),
            'funding' => (string) $request->input('funding', ''),
            'degree' => (string) $request->input('degree', ''),
            'category' => (string) $request->input('category', ''),
            'country' => (string) $request->input('country', ''),
            'sort' => (string) $request->input('sort', 'latest'),
            'page' => max(1, (int) $request->input('page', 1)),
        ];
        $cacheKey = 'opp_search:' . md5(json_encode($cacheParams));

        $payload = PublicCache::remember($cacheKey, 120, function () use ($cacheParams, $pageSize) {
            $query = Opportunity::select(self::CARD_COLUMNS)
                ->with(self::CARD_RELATIONS)
                ->where('status', 'published');

            if ($cacheParams['q'] !== '') {
                $q = $cacheParams['q'];
                $query->where(function ($qb) use ($q) {
                    $qb->where('title', 'like', "%{$q}%")
                        ->orWhere('summary', 'like', "%{$q}%");
                });
            }

            if ($cacheParams['type'] !== '') {
                $query->where('opportunity_type', $cacheParams['type']);
            }

            if ($cacheParams['funding'] !== '') {
                $query->where('funding_type', $cacheParams['funding']);
            }

            if ($cacheParams['degree'] !== '') {
                $query->whereJsonContains('degree_levels', $cacheParams['degree']);
            }

            if ($cacheParams['category'] !== '') {
                $cat = Category::where('slug', $cacheParams['category'])->first(['id']);
                if ($cat) {
                    $query->where('category_id', $cat->id);
                } else {
                    $query->whereRaw('1 = 0');
                }
            }

            if ($cacheParams['country'] !== '') {
                $country = Country::where('slug', $cacheParams['country'])->first(['id']);
                if ($country) {
                    $query->where('country_id', $country->id);
                }
            }

            switch ($cacheParams['sort']) {
                case 'deadline':
                    $query->where('deadline', '>=', now())->orderBy('deadline', 'asc');
                    break;
                case 'popular':
                    $query->orderBy('views_count', 'desc');
                    break;
                case 'featured':
                    $query->orderBy('is_featured', 'desc')->orderBy('created_at', 'desc');
                    break;
                default:
                    $query->orderBy('created_at', 'desc');
            }

            $paginator = $query->paginate($pageSize, self::CARD_COLUMNS, 'page', $cacheParams['page']);

            return [
                'items' => $paginator->items(),
                'count' => $paginator->total(),
                'page' => $paginator->currentPage() - 1,
                'pageSize' => $pageSize,
            ];
        });

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=180, stale-while-revalidate=300');
    }

    public function show($slug)
    {
        $payload = PublicCache::remember('opp_show:' . $slug, 300, function () use ($slug) {
            $opportunity = Opportunity::with(['category:id,name,slug', 'country:id,name,slug,flag_emoji', 'university:id,name,slug,website', 'organization:id,name,slug,website', 'images'])
                ->where('slug', $slug)
                ->where('status', 'published')
                ->first();

            if (!$opportunity) {
                return null;
            }

            $related = Opportunity::select(self::CARD_COLUMNS)
                ->with(self::CARD_RELATIONS)
                ->where('status', 'published')
                ->where('opportunity_type', $opportunity->opportunity_type)
                ->where('id', '!=', $opportunity->id)
                ->orderBy('views_count', 'desc')
                ->take(3)
                ->get();

            return [
                'opportunity' => $opportunity,
                'related' => $related,
                'images' => $opportunity->images,
            ];
        });

        if ($payload === null) {
            return response()->json(['opportunity' => null, 'related' => [], 'images' => []], 404);
        }

        // Increment view count after the response is flushed so it never adds latency
        $oppId = $payload['opportunity']->id ?? null;
        if ($oppId) {
            app()->terminating(function () use ($oppId) {
                try {
                    Opportunity::where('id', $oppId)->increment('views_count');
                } catch (\Throwable $e) {
                    // ignore non-critical counter failure
                }
            });
        }

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    }
}
