<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class TrackDailyViews
{
    /**
     * Skip DB view tracking on health/monitor/admin endpoints and uptime bots so they never
     * trigger slow remote database writes or inflate analytics.
     */
    private function shouldTrack(Request $request): bool
    {
        if (!$request->isMethod('GET')) {
            return false;
        }

        if (
            $request->is('api/admin/*') ||
            $request->is('api/filters') ||
            $request->is('api/auth/*') ||
            $request->is('up')
        ) {
            return false;
        }

        $ua = strtolower((string) $request->userAgent());
        if ($ua !== '') {
            foreach (['uptimerobot', 'pingdom', 'statuscake', 'betterstack', 'healthcheck', 'kube-probe', 'bot', 'spider', 'crawl'] as $bot) {
                if (str_contains($ua, $bot)) {
                    return false;
                }
            }
        }

        return true;
    }

    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    /**
     * Runs AFTER the HTTP response is sent to the client so analytics never add latency.
     */
    public function terminate(Request $request, Response $response): void
    {
        if ($response->getStatusCode() >= 400 || !$this->shouldTrack($request)) {
            return;
        }

        try {
            $today = \Carbon\Carbon::today()->toDateString();
            $metric = \App\Models\DailyMetric::firstOrCreate(
                ['date' => $today],
                ['views_count' => 0, 'visitors_count' => 0]
            );
            $metric->increment('views_count');
        } catch (\Throwable $e) {
            Log::warning('TrackDailyViews failed: ' . $e->getMessage());
        }
    }
}
