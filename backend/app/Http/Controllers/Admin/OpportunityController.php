<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Opportunity;
use App\Support\PublicCache;
use Cloudinary\Cloudinary;

class OpportunityController extends Controller
{
    public function index()
    {
        $items = Opportunity::select([
            'id',
            'title',
            'slug',
            'provider',
            'opportunity_type',
            'funding_type',
            'category_id',
            'country_id',
            'university_id',
            'organization_id',
            'deadline',
            'status',
            'verification_status',
            'official_source_url',
            'last_verified_at',
            'is_verified',
            'is_featured',
            'is_sponsored',
            'is_expired',
            'views_count',
            'created_at',
            'updated_at',
        ])
            ->selectRaw("CASE WHEN editorial_verdict IS NOT NULL AND TRIM(editorial_verdict) <> '' THEN 1 ELSE 0 END AS has_editorial_verdict")
            ->selectRaw("CASE WHEN best_for IS NOT NULL AND TRIM(best_for) <> '' THEN 1 ELSE 0 END AS has_best_for")
            ->with(['category:id,name,slug', 'country:id,name,slug,flag_emoji', 'university:id,name', 'organization:id,name'])
            ->latest()
            ->get();

        return response()->json($items);
    }

    private function handleJsonInput($input)
    {
        if (is_string($input)) {
            $decoded = json_decode($input, true);
            return is_array($decoded) ? $decoded : [];
        }
        return is_array($input) ? $input : [];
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
                    'folder' => 'scholarsconnect/opportunities'
                ]);
                if (!empty($uploadResult['secure_url'])) {
                    return $uploadResult['secure_url'];
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Cloudinary upload failed for opportunity: ' . $e->getMessage());
            }
        }

        $path = $request->file('image')->store('opportunities', 'public');
        return '/storage/' . $path;
    }

    private function validationRules(?int $ignoreId = null): array
    {
        $slugRule = $ignoreId
            ? 'required|string|max:255|unique:opportunities,slug,' . $ignoreId
            : 'required|string|max:255|unique:opportunities,slug';

        return [
            'title' => 'required|string|max:255',
            'slug' => $slugRule,
            'summary' => 'nullable|string',
            'eligibility' => 'nullable|string',
            'benefits' => 'nullable|string',
            'category_id' => 'nullable|exists:categories,id',
            'country_id' => 'nullable|exists:countries,id',
            'opportunity_type' => 'required|string',
            'funding_type' => 'required|string',
            'degree_levels' => 'nullable',
            'eligible_countries' => 'nullable',
            'deadline' => 'nullable|date',
            'status' => 'required|in:draft,published,archived,closed',
            'is_featured' => 'nullable',
            'image' => 'nullable|image|max:5120', // 5MB Max
            'application_link' => 'nullable|url',
            'official_website' => 'nullable|url',
            'required_documents' => 'nullable|string',
            'application_procedure' => 'nullable|string',
            'meta_title' => 'nullable|string|max:255',
            'meta_description' => 'nullable|string',
            'meta_keywords' => 'nullable|string',
            'scholarsconnect_advice' => 'nullable|string',
            'provider' => 'nullable|string|max:255',
            'application_fee' => 'nullable|string|max:255',
            'application_open_date' => 'nullable|date',
            'verification_status' => 'nullable|string|in:verified,needs_review,unverified',
            'official_source_url' => 'nullable|url',
            'last_verified_at' => 'nullable|date',
            'verified_by' => 'nullable|string|max:255',
            'application_difficulty' => 'nullable|string|max:50',
            'best_for' => 'nullable|string',
            'not_suitable_for' => 'nullable|string',
            'common_mistakes' => 'nullable|string',
            'editorial_verdict' => 'nullable|string',
            'is_sponsored' => 'nullable',
            'is_expired' => 'nullable',
            'is_verified' => 'nullable',
            'focus_keyword' => 'nullable|string|max:255',
        ];
    }

    private function normalizePayload(Request $request, array $data): array
    {
        $data['degree_levels'] = isset($data['degree_levels']) ? $this->handleJsonInput($data['degree_levels']) : [];
        if (array_key_exists('eligible_countries', $data)) {
            $data['eligible_countries'] = $this->handleJsonInput($data['eligible_countries']);
        }
        $data['is_featured'] = filter_var($request->input('is_featured', false), FILTER_VALIDATE_BOOLEAN);
        $data['is_sponsored'] = filter_var($request->input('is_sponsored', false), FILTER_VALIDATE_BOOLEAN);
        $data['is_expired'] = filter_var($request->input('is_expired', false), FILTER_VALIDATE_BOOLEAN);

        if ($request->filled('verification_status')) {
            $data['is_verified'] = $request->input('verification_status') === 'verified';
        } else {
            $data['is_verified'] = filter_var($request->input('is_verified', false), FILTER_VALIDATE_BOOLEAN);
        }

        unset($data['image']);

        $uploadedUrl = $this->uploadImage($request);
        if ($uploadedUrl !== null) {
            $data['featured_image'] = $uploadedUrl;
        }

        return $data;
    }

    public function store(Request $request)
    {
        try {
            $data = $request->validate($this->validationRules());
            $data = $this->normalizePayload($request, $data);

            $opportunity = Opportunity::create($data);
            PublicCache::bumpVersion();
            $opportunity->load('category', 'country');
            return response()->json($opportunity, 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            $firstError = collect($e->errors())->flatten()->first();
            return response()->json([
                'message' => $firstError ?: 'Validation error. Please check your inputs.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Error creating opportunity: ' . $e->getMessage());
            return response()->json([
                'message' => config('app.debug')
                    ? 'Exception: ' . $e->getMessage() . ' at ' . basename($e->getFile()) . ':' . $e->getLine()
                    : 'Failed to save opportunity due to a server error.',
            ], 500);
        }
    }

    public function show($id)
    {
        return response()->json(Opportunity::with('category', 'country')->findOrFail($id));
    }

    public function update(Request $request, $id)
    {
        try {
            $opportunity = Opportunity::findOrFail($id);
            $data = $request->validate($this->validationRules((int) $opportunity->id));
            $data = $this->normalizePayload($request, $data);

            $opportunity->update($data);
            PublicCache::bumpVersion();
            $opportunity->load('category', 'country');
            return response()->json($opportunity);
        } catch (\Illuminate\Validation\ValidationException $e) {
            $firstError = collect($e->errors())->flatten()->first();
            return response()->json([
                'message' => $firstError ?: 'Validation error. Please check your inputs.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Illuminate\Database\Eloquent\ModelNotFoundException $e) {
            return response()->json(['message' => 'Opportunity not found.'], 404);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Error updating opportunity: ' . $e->getMessage());
            return response()->json([
                'message' => config('app.debug')
                    ? 'Exception: ' . $e->getMessage() . ' at ' . basename($e->getFile()) . ':' . $e->getLine()
                    : 'Failed to update opportunity due to a server error.',
            ], 500);
        }
    }

    public function destroy($id)
    {
        Opportunity::findOrFail($id)->delete();
        PublicCache::bumpVersion();
        return response()->json(null, 204);
    }
}
