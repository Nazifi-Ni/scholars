import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Edit2,
  Trash2,
  PlusCircle,
  FileText,
  UploadCloud,
  Loader2,
  AlertCircle,
  Wand2,
  Eye,
  Search,
  X,
} from "lucide-react";
import { adminJson, slugifyText } from "@/lib/admin-api";
import { getImageUrl } from "@/lib/sc-shared";

export const Route = createFileRoute("/admin/blogs")({
  component: AdminBlogs,
});

const INITIAL_BLOG_FORM = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  category: "",
  tags: "",
  reading_minutes: 4,
  status: "published",
  meta_title: "",
  meta_description: "",
  meta_keywords: "",
};

function parseTagsString(tags: any): string {
  if (Array.isArray(tags)) return tags.join(", ");
  if (typeof tags === "string") {
    try {
      const parsed = JSON.parse(tags);
      if (Array.isArray(parsed)) return parsed.join(", ");
    } catch {
      return tags;
    }
  }
  return "";
}

function AdminBlogs() {
  const { token } = useAuth();
  const [blogs, setBlogs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [formData, setFormData] = useState<any>(INITIAL_BLOG_FORM);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);

  useEffect(() => {
    return () => {
      if (previewImage && previewImage.startsWith("blob:")) {
        URL.revokeObjectURL(previewImage);
      }
    };
  }, [previewImage]);

  const fetchBlogs = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await adminJson<any[]>("/admin/blogs", { token });
      setBlogs(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setLoadError(err.message || "Failed to load blogs");
      toast.error(err.message || "Failed to load blogs");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchBlogs();
  }, [token, fetchBlogs]);

  const handleDelete = async () => {
    if (!deleteId) return;

    const promise = adminJson(`/admin/blogs/${deleteId}`, {
      method: "DELETE",
      token,
    }).then(() => {
      setBlogs((prev) => prev.filter((b) => b.id !== deleteId));
      setDeleteId(null);
    });

    toast.promise(promise, {
      loading: "Deleting post...",
      success: "Blog post deleted successfully!",
      error: (err: any) => err.message || "Failed to delete post.",
    });
  };

  const populateBlogForm = (blog: any) => {
    setPreviewImage(blog.featured_image ? getImageUrl(blog.featured_image) : null);
    setFormData({
      title: blog.title || "",
      slug: blog.slug || "",
      excerpt: blog.excerpt || "",
      content: blog.content || "",
      category: blog.category || "",
      tags: parseTagsString(blog.tags),
      reading_minutes: blog.reading_minutes ?? 4,
      status: blog.status || "published",
      meta_title: blog.meta_title || "",
      meta_description: blog.meta_description || "",
      meta_keywords: blog.meta_keywords || "",
    });
  };

  const handleEdit = async (blog: any) => {
    setEditingId(blog.id);
    setSelectedImageFile(null);
    populateBlogForm(blog);
    setIsModalOpen(true);

    // Fetch full post (list endpoint omits longText content for speed)
    setIsLoadingDetail(true);
    try {
      const fullPost = await adminJson(`/admin/blogs/${blog.id}`, { token });
      populateBlogForm(fullPost);
    } catch (err: any) {
      toast.error(err.message || "Failed to load full blog post.");
      setIsModalOpen(false);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCreate = () => {
    setEditingId(null);
    setSelectedImageFile(null);
    setPreviewImage(null);
    setFormData(INITIAL_BLOG_FORM);
    setIsModalOpen(true);
  };

  const handleFieldChange = (field: string, value: any) => {
    setFormData((prev: any) => {
      const updated = { ...prev, [field]: value };
      if (field === "title" && !editingId && (!prev.slug || prev.slug === slugifyText(prev.title))) {
        updated.slug = slugifyText(value);
      }
      return updated;
    });
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5MB or smaller.");
      e.target.value = "";
      return;
    }
    setSelectedImageFile(file);
    setPreviewImage(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim() || !formData.slug?.trim()) {
      toast.error("Title and slug are required.");
      return;
    }

    setIsSubmitting(true);
    const formPayload = new FormData();
    Object.keys(formData).forEach((key) => {
      if (key !== "tags") {
        formPayload.append(key, formData[key] ?? "");
      }
    });

    const tagsArray = formData.tags
      ? String(formData.tags)
          .split(",")
          .map((t: string) => t.trim())
          .filter(Boolean)
      : [];
    tagsArray.forEach((tag: string) => formPayload.append("tags[]", tag));

    if (selectedImageFile) {
      formPayload.append("image", selectedImageFile);
    }

    if (editingId) formPayload.append("_method", "PUT");
    const endpoint = editingId ? `/admin/blogs/${editingId}` : `/admin/blogs`;

    try {
      await adminJson(endpoint, {
        method: "POST",
        token,
        body: formPayload,
      });
      toast.success(editingId ? "Blog post updated successfully!" : "Blog post created successfully!");
      setIsModalOpen(false);
      setSelectedImageFile(null);
      fetchBlogs();
    } catch (err: any) {
      toast.error(err.message || "Failed to save blog post.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredBlogs = blogs.filter((blog) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      blog.title?.toLowerCase().includes(q) ||
      blog.slug?.toLowerCase().includes(q) ||
      blog.category?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Blog Posts</h1>
          <p className="text-sm text-gray-500 mt-1">Manage articles, news, and insights.</p>
        </div>
        <Button
          onClick={handleCreate}
          className="bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-200"
        >
          <PlusCircle className="w-4 h-4 mr-2" /> Create Post
        </Button>
      </div>

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchBlogs} className="bg-white">
            Retry
          </Button>
        </div>
      )}

      {blogs.length > 0 && (
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, slug, category..."
            className="bg-white border-gray-200 text-xs rounded-full pl-9 pr-8 h-9"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50/50 text-gray-500 font-medium border-b border-gray-100">
              <tr>
                <th className="px-6 py-4">Title</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                      <p>Loading blog posts...</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBlogs.map((blog) => (
                  <tr key={blog.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900 line-clamp-1">{blog.title}</div>
                      <div className="text-xs text-gray-400 mt-1">
                        {new Date(blog.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{blog.category || "Uncategorized"}</td>
                    <td className="px-6 py-4">
                      <Badge
                        variant={blog.status === "published" ? "default" : "secondary"}
                        className={
                          blog.status === "published"
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-0"
                            : "bg-amber-100 text-amber-800 hover:bg-amber-100 border-0"
                        }
                      >
                        {blog.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-1.5">
                        {blog.slug && (
                          <a
                            href={`/blog/${blog.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 rounded-lg text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                            title="View Live Post"
                          >
                            <Eye className="h-4 w-4" />
                          </a>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          onClick={() => handleEdit(blog)}
                          title="Edit Post"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => setDeleteId(blog.id)}
                          title="Delete Post"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
              {!isLoading && filteredBlogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center">
                      <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                        <FileText className="h-6 w-6 text-gray-400" />
                      </div>
                      <p>
                        {blogs.length === 0
                          ? "No blog posts found."
                          : "No blog posts match your search."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the post.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create/Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-0 gap-0 bg-gray-50">
          <DialogHeader className="px-6 py-4 pr-14 bg-white border-b border-gray-100 shrink-0">
            <DialogTitle className="text-xl">{editingId ? "Edit Post" : "Create Post"}</DialogTitle>
          </DialogHeader>

          {isLoadingDetail ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 text-gray-500 gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              <p className="text-sm font-medium">Loading full blog post...</p>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => handleFieldChange("title", e.target.value)}
                  required
                  className="bg-white"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Slug</Label>
                  <button
                    type="button"
                    onClick={() => handleFieldChange("slug", slugifyText(formData.title))}
                    className="text-[11px] text-indigo-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Wand2 className="h-3 w-3" /> Generate
                  </button>
                </div>
                <Input
                  value={formData.slug}
                  onChange={(e) => handleFieldChange("slug", e.target.value)}
                  required
                  className="bg-white font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Excerpt</Label>
              <Textarea
                value={formData.excerpt}
                onChange={(e) => handleFieldChange("excerpt", e.target.value)}
                className="bg-white h-20"
              />
            </div>

            <div className="space-y-2">
              <Label>Content (Markdown/HTML)</Label>
              <Textarea
                value={formData.content}
                onChange={(e) => handleFieldChange("content", e.target.value)}
                className="bg-white h-48 font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Category</Label>
                <Input
                  value={formData.category}
                  onChange={(e) => handleFieldChange("category", e.target.value)}
                  className="bg-white"
                />
              </div>
              <div className="space-y-2">
                <Label>Tags (comma separated)</Label>
                <Input
                  value={formData.tags}
                  onChange={(e) => handleFieldChange("tags", e.target.value)}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(v) => handleFieldChange("status", v)}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="published">Published</SelectItem>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Reading Minutes</Label>
                  <Input
                    value={formData.reading_minutes}
                    onChange={(e) => handleFieldChange("reading_minutes", e.target.value)}
                    type="number"
                    min={1}
                    className="bg-white"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <Label>Cover Image (max 5MB)</Label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {previewImage ? (
                    <div className="w-28 h-20 rounded-xl overflow-hidden border border-gray-200 shrink-0 bg-gray-100">
                      <img
                        src={previewImage}
                        alt="Cover Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-28 h-20 rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 shrink-0 bg-gray-50 text-xs">
                      <UploadCloud size={18} className="mb-1" />
                      <span>No Image</span>
                    </div>
                  )}
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="bg-white cursor-pointer text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-4">
              <h3 className="font-semibold text-gray-900">SEO & Meta</h3>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Meta Title</Label>
                  <Input
                    value={formData.meta_title}
                    onChange={(e) => handleFieldChange("meta_title", e.target.value)}
                    placeholder="SEO title (optional, max 60 chars recommended)"
                    className="bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Meta Description</Label>
                  <Textarea
                    value={formData.meta_description}
                    onChange={(e) => handleFieldChange("meta_description", e.target.value)}
                    placeholder="Brief description for search engines (max 160 chars)"
                    className="bg-white h-20"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Meta Keywords</Label>
                  <Input
                    value={formData.meta_keywords}
                    onChange={(e) => handleFieldChange("meta_keywords", e.target.value)}
                    placeholder="scholarships, undergraduate, funding..."
                    className="bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-end gap-3 sticky bottom-0 bg-gray-50 pb-2">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-indigo-600 hover:bg-indigo-700 shadow-md"
              >
                {isSubmitting ? "Saving..." : editingId ? "Save Changes" : "Create Post"}
              </Button>
            </div>
          </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
