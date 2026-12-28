<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Faq;
use App\Support\PublicCache;

class FaqController extends Controller
{
    public function index()
    {
        $payload = PublicCache::remember('faqs', 900, function () {
            $faqs = Faq::select('question', 'answer')
                ->where('is_published', true)
                ->orderBy('sort_order')
                ->get();

            return ['faqs' => $faqs];
        });

        return response()
            ->json($payload)
            ->header('Cache-Control', 'public, max-age=300, s-maxage=900, stale-while-revalidate=1800');
    }
}
