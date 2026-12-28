import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Copy, Mail, Users, AlertCircle, Search, X, Download } from "lucide-react";
import { adminJson } from "@/lib/admin-api";

export const Route = createFileRoute("/admin/subscribers")({
  component: AdminSubscribers,
});

function AdminSubscribers() {
  const { token } = useAuth();
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchSubscribers = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await adminJson<any[]>("/admin/subscribers", { token });
      setSubscribers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setLoadError(err.message || "Failed to load subscribers");
      toast.error(err.message || "Failed to load subscribers");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) fetchSubscribers();
  }, [token, fetchSubscribers]);

  const filtered = subscribers.filter((s) =>
    searchQuery.trim() ? s.email?.toLowerCase().includes(searchQuery.toLowerCase()) : true,
  );

  const copyEmails = async () => {
    try {
      const emails = filtered.map((s) => s.email).join(", ");
      await navigator.clipboard.writeText(emails);
      toast.success("Emails copied to clipboard!", {
        description: `Successfully copied ${filtered.length} email addresses.`,
      });
    } catch {
      toast.error("Unable to copy to clipboard.");
    }
  };

  const exportCsv = () => {
    const header = "email,subscribed_at\n";
    const rows = filtered
      .map((s) => `"${String(s.email || "").replace(/"/g, '""')}","${s.created_at || ""}"`)
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `scholarsconnect-subscribers-${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Newsletter Subscribers
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your mailing list ({subscribers.length} total).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={exportCsv}
            disabled={filtered.length === 0 || isLoading}
          >
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Button
            onClick={copyEmails}
            className="bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-200"
            disabled={filtered.length === 0 || isLoading}
          >
            <Copy className="mr-2 h-4 w-4" /> Copy Emails
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchSubscribers} className="bg-white">
            Retry
          </Button>
        </div>
      )}

      {subscribers.length > 0 && (
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by email..."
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
                <th className="px-6 py-4">User</th>
                <th className="px-6 py-4">Email Address</th>
                <th className="px-6 py-4 text-right">Subscribed Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center space-y-3">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                      <p className="animate-pulse">Loading subscribers...</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((sub: any) => (
                  <tr key={sub.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5 text-indigo-400" />
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900">{sub.email}</td>
                    <td className="px-6 py-4 text-gray-500 whitespace-nowrap text-right">
                      {new Date(sub.created_at).toLocaleDateString(undefined, {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                  </tr>
                ))
              )}
              {!isLoading && filtered.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-16 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center">
                      <div className="h-16 w-16 rounded-full bg-gray-50 flex items-center justify-center mb-4">
                        <Mail className="h-8 w-8 text-gray-300" />
                      </div>
                      <p className="text-lg font-medium text-gray-900">
                        {subscribers.length === 0
                          ? "No subscribers found yet."
                          : "No subscribers match your search."}
                      </p>
                      <p className="text-sm mt-1">
                        {subscribers.length === 0
                          ? "Users who subscribe to your newsletter will appear here."
                          : "Try clearing the filter above."}
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
