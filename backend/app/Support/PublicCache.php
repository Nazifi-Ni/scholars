<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class PublicCache
{
    private const VERSION_KEY = 'sc_public_cache_version';

    /**
     * Use the local file cache store so public reads do NOT hit Supabase over the network.
     */
    private static function store()
    {
        return Cache::store('file');
    }

    public static function version(): int
    {
        try {
            return (int) self::store()->get(self::VERSION_KEY, 1);
        } catch (\Throwable $e) {
            return 1;
        }
    }

    public static function key(string $name): string
    {
        return sprintf('sc:v%d:%s', self::version(), $name);
    }

    public static function remember(string $name, int $ttlSeconds, Closure $callback)
    {
        try {
            return self::store()->remember(self::key($name), $ttlSeconds, $callback);
        } catch (\Throwable $e) {
            Log::warning('PublicCache fallback for ' . $name . ': ' . $e->getMessage());
            return $callback();
        }
    }

    /**
     * Bump the cache version so all public endpoints refresh immediately after an admin change.
     */
    public static function bumpVersion(): void
    {
        try {
            $next = self::version() + 1;
            self::store()->forever(self::VERSION_KEY, $next);
            self::store()->forget('sc:admin:stats');
        } catch (\Throwable $e) {
            Log::warning('PublicCache bumpVersion failed: ' . $e->getMessage());
        }
    }

    public static function forgetRaw(string $key): void
    {
        try {
            self::store()->forget($key);
        } catch (\Throwable $e) {
            // ignore cache forget errors
        }
    }
}
