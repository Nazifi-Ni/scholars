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
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Edit2, Trash2, PlusCircle, Tags, Loader2, AlertCircle, Wand2 } from "lucide-react";
import { adminJson, slugifyText } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/categories")({
  component: AdminCategories,
});

const INITIAL_CATEGORY_FORM = {
  name: "",
  slug: "",
  description: "",
  icon: "",
  sort_order: 0,
};

function AdminCategories() {
  const { token } = useAuth();
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<any>(INITIAL_CATEGORY_FORM);

  const fetchCategories = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await adminJson<any[]>("/admin/categories", { token });
      setCategories(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setLoadError(err.message || "Failed to load categories");
      toast.error(err.message || "Failed to load categories");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchCategories();
  }, [token, fetchCategories]);

  const handleDelete = async () => {
    if (!deleteId) return;

    const promise = adminJson(`/admin/categories/${deleteId}`, {
      method: "DELETE",
      token,
    }).then(() => {
      setCategories((prev) => prev.filter((c) => c.id !== deleteId));
      setDeleteId(null);
    });

    toast.promise(promise, {
      loading: "Deleting category...",
      success: "Category deleted successfully!",
      error: (err: any) => err.message || "Failed to delete category.",
    });
  };

  const handleEdit = (cat: any) => {
    setEditingId(cat.id);
    setFormData({
      name: cat.name || "",
      slug: cat.slug || "",
      description: cat.description || "",
      icon: cat.icon || "",
      sort_order: cat.sort_order ?? 0,
    });
    setIsModalOpen(true);
  };

  const handleCreate = () => {
    setEditingId(null);
    setFormData(INITIAL_CATEGORY_FORM);
    setIsModalOpen(true);
  };

  const handleFieldChange = (field: string, value: any) => {
    setFormData((prev: any) => {
      const updated = { ...prev, [field]: value };
      if (field === "name" && !editingId && (!prev.slug || prev.slug === slugifyText(prev.name))) {
        updated.slug = slugifyText(value);
      }
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim() || !formData.slug?.trim()) {
      toast.error("Name and slug are required.");
      return;
    }

    setIsSubmitting(true);
    const formPayload = new FormData();
    Object.keys(formData).forEach((key) => {
      formPayload.append(key, formData[key] ?? "");
    });

    if (editingId) formPayload.append("_method", "PUT");
    const endpoint = editingId ? `/admin/categories/${editingId}` : `/admin/categories`;

    try {
      await adminJson(endpoint, {
        method: "POST",
        token,
        body: formPayload,
      });
      toast.success(editingId ? "Category updated successfully!" : "Category created successfully!");
      setIsModalOpen(false);
      fetchCategories();
    } catch (err: any) {
      toast.error(err.message || "Failed to save category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleFeatured = async (id: number) => {
    const promise = adminJson(`/admin/categories/${id}/toggle-featured`, {
      method: "POST",
      token,
    }).then((updated: any) => {
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, is_featured_on_home: updated.is_featured_on_home } : c)),
      );
    });

    toast.promise(promise, {
      loading: "Updating status...",
      success: "Category updated!",
      error: (err: any) => err.message || "Update failed.",
    });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Categories</h1>
          <p className="text-sm text-gray-500 mt-1">Organize opportunities and blog posts.</p>
        </div>
        <Button
          onClick={handleCreate}
          className="bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-200"
        >
          <PlusCircle className="w-4 h-4 mr-2" /> Create Category
        </Button>
      </div>

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchCategories} className="bg-white">
            Retry
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50/50 text-gray-500 font-medium border-b border-gray-100">
              <tr>
                <th className="px-6 py-4">Icon</th>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4 text-center">Featured on Home</th>
                <th className="px-6 py-4 text-center">Order</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                      <p>Loading categories...</p>
                    </div>
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-6 py-4 text-2xl">{cat.icon || "📁"}</td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900">{cat.name}</div>
                      <div className="text-xs text-gray-400 font-mono">{cat.slug}</div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Switch
                        checked={!!cat.is_featured_on_home}
                        onCheckedChange={() => handleToggleFeatured(cat.id)}
                        className="data-[state=checked]:bg-indigo-600"
                      />
                    </td>
                    <td className="px-6 py-4 text-center text-gray-500 font-mono">
                      {cat.sort_order ?? 0}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                          onClick={() => handleEdit(cat)}
                          title="Edit Category"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => setDeleteId(cat.id)}
                          title="Delete Category"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
              {!isLoading && categories.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center">
                      <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                        <Tags className="h-6 w-6 text-gray-400" />
                      </div>
                      <p>No categories found.</p>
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
              This action cannot be undone. This will permanently delete the category.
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
        <DialogContent className="max-w-xl p-0 gap-0 bg-gray-50 overflow-hidden">
          <DialogHeader className="px-6 py-4 pr-14 bg-white border-b border-gray-100">
            <DialogTitle className="text-xl">
              {editingId ? "Edit Category" : "Create Category"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => handleFieldChange("name", e.target.value)}
                  required
                  className="bg-white"
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Slug</Label>
                  <button
                    type="button"
                    onClick={() => handleFieldChange("slug", slugifyText(formData.name))}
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
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => handleFieldChange("description", e.target.value)}
                className="bg-white h-24"
              />
            </div>

            <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Icon (Emoji or URL)</Label>
                  <Input
                    value={formData.icon}
                    onChange={(e) => handleFieldChange("icon", e.target.value)}
                    placeholder="e.g. 🎓"
                    className="bg-white text-lg"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sort Order</Label>
                  <Input
                    value={formData.sort_order}
                    onChange={(e) => handleFieldChange("sort_order", e.target.value)}
                    type="number"
                    className="bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-indigo-600 hover:bg-indigo-700 shadow-md"
              >
                {isSubmitting ? "Saving..." : editingId ? "Save Changes" : "Create Category"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
