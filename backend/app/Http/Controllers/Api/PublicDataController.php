<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Country;
use App\Models\Opportunity;
use App\Models\SiteSetting;
use App\Support\PublicCache;

class PublicDataController extends Controller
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
        'country:id,name,slug,flag_emoji',
        'university:id,name,slug',
        'organization:id,name,slug',
    ];

    public function home()
    {
        $payload = PublicCache::remember('home', 300, function () {
            $baseQuery = fn () => Opportunity::select(self::CARD_COLUMNS)
                ->with(self::CARD_RELATIONS)
                ->where('status', 'published');

            $featured = $baseQuery()
                ->where('is_featured', true)
                ->orderBy('created_at', 'desc')
                ->take(6)
                ->get();

            $latest = $baseQuery()
                ->orderBy('created_at', 'desc')
                ->take(6)
                ->get();

            $trending = $baseQuery()
                ->orderBy('views_count', 'desc')
                ->take(6)
                ->get();

            $closingSoon = $baseQuery()
                ->where('deadline', '>=', now())
                ->orderBy('deadline', 'asc')
                ->take(4)
                ->get();

            $categories = Category::select('id', 'name', 'slug', 'icon', 'sort_order', 'is_featured_on_home')
                ->orderBy('sort_order')
                ->get();

            $featured_countries = Country::select('id', 'name', 'slug', 'code', 'flag_emoji', 'is_featured')
                ->where('is_featured', true)
                ->orderBy('name')
                ->get();

            $settings = SiteSetting::pluck('value', 'key')->toArray();

            // Reuse already-fetched categories instead of querying categories a second time
            $featured_category_sections = [];
            foreach ($categories->where('is_featured_on_home', true) as $cat) {
                $catOps = $baseQuery()
                    ->where('category_id', $cat->id)
                    ->orderBy('created_at', 'desc')
                    ->take(6)
                    ->get();
                if ($catOps->count() > 0) {
                    $featured_category_sections[] = [
                        'category' => $cat,
                        'opportunities' => $catOps,
                    ];
                }
            }

            $totalPublished = Opportunity::where('status', 'published')->count();

            return [
                'featured' => $featured,
                'latest' => $latest,
                'trending' => $trending,
                'closingSoon' => $closingSoon,
                'categories' => $categories,
                'countries' => $featured_countries,
                'featured_countries' => $featured_countries,
                'universities' => [],
                'testimonials' => [],
                'faqs' => [],
                'settings' => $settings,
                'featured_category_sections' => $featured_category_sections,
                'stats' => [
                    'total_opportunities' => $totalPublished,
                ],
            ];
        });

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    }

    public function filters()
    {
        $payload = PublicCache::remember('filters', 900, function () {
            return [
                'categories' => Category::select('id', 'name', 'slug', 'icon', 'sort_order')
                    ->orderBy('sort_order')
                    ->get(),
                'countries' => Country::select('id', 'name', 'slug', 'code', 'flag_emoji')
                    ->orderBy('name')
                    ->get(),
            ];
        });

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
    }
}
