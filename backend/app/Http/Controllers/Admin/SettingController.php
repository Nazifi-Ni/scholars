<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Support\PublicCache;

class SettingController extends Controller
{
    /**
     * Get all site settings
     */
    public function index()
    {
        $settings = DB::table('site_settings')->pluck('value', 'key');
        return response()->json($settings);
    }

    /**
     * Save/Update site settings
     */
    public function store(Request $request)
    {
        $data = $request->all();
        $now = now();

        foreach ($data as $key => $value) {
            if (!is_string($key) || $key === '') {
                continue;
            }

            $storedValue = is_array($value) || is_object($value)
                ? json_encode($value)
                : ($value === null ? '' : (string) $value);

            $exists = DB::table('site_settings')->where('key', $key)->exists();
            if ($exists) {
                DB::table('site_settings')
                    ->where('key', $key)
                    ->update(['value' => $storedValue, 'updated_at' => $now]);
            } else {
                DB::table('site_settings')->insert([
                    'key' => $key,
                    'value' => $storedValue,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        PublicCache::bumpVersion();
        return response()->json(['message' => 'Settings saved successfully']);
    }
}
