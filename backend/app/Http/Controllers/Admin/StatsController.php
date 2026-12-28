<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BlogPost;
use App\Models\Category;
use App\Models\DailyMetric;
use App\Models\NewsletterSubscriber;
use App\Models\Opportunity;
use App\Models\User;
use App\Support\PublicCache;
use Carbon\Carbon;
use Illuminate\Http\Request;

class StatsController extends Controller
{
    public function index(Request $request)
    {
        if ($request->boolean('refresh')) {
            PublicCache::forgetRaw(PublicCache::key('admin:stats'));
        }

        $payload = PublicCache::remember('admin:stats', 60, function () {
            $startDate = Carbon::today()->subDays(6)->toDateString();
            $endDate = Carbon::today()->toDateString();

            // Single query instead of 7 sequential queries
            $metrics = DailyMetric::whereBetween('date', [$startDate, $endDate])
                ->get()
                ->keyBy(fn ($m) => Carbon::parse($m->date)->toDateString());

            $chartData = collect(range(6, 0))->map(function ($daysAgo) use ($metrics) {
                $date = Carbon::today()->subDays($daysAgo);
                $metric = $metrics->get($date->toDateString());
                return [
                    'name' => $date->format('D'),
                    'views' => $metric ? (int) $metric->views_count : 0,
                    'visitors' => $metric ? (int) $metric->visitors_count : 0,
                ];
            })->values();

            return [
                'opportunities_count' => Opportunity::count(),
                'users_count' => User::count(),
                'subscribers_count' => NewsletterSubscriber::count(),
                'categories_count' => Category::count(),
                'blogs_count' => BlogPost::count(),
                'total_views' => (int) DailyMetric::sum('views_count'),
                'popular_opportunities' => Opportunity::orderBy('views_count', 'desc')
                    ->take(5)
                    ->get(['id', 'title', 'views_count', 'status']),
                'chart_data' => $chartData,
            ];
        });

        return response()->json($payload);
    }
}
