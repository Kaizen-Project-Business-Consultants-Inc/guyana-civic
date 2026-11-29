import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Trash2 } from "lucide-react";

interface ModeratedTribute {
  id: string;
  name: string;
  relationship: string;
  message: string;
  photoUrl: string | null;
  createdAt: string;
  status: "approved" | "pending";
}

const TOKEN_KEY = "memorial-admin-token";
const QUERY_KEY = ["/api/memorial/admin/tributes"];

function readSavedToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

async function moderationRequest(token: string, path: string, method = "GET") {
  const res = await fetch(path, { method, headers: { "x-memorial-admin-token": token } });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error || "Request failed");
  }
  return res.status === 204 ? null : res.json();
}

export default function MemorialModeration() {
  const queryClient = useQueryClient();
  const [token, setToken] = useState(readSavedToken);
  const [tokenInput, setTokenInput] = useState("");

  const { data: tributes = [], isLoading, error } = useQuery<ModeratedTribute[]>({
    queryKey: QUERY_KEY,
    queryFn: () => moderationRequest(token, "/api/memorial/admin/tributes"),
    enabled: Boolean(token),
    retry: false,
  });

  const action = useMutation({
    mutationFn: ({ id, remove }: { id: string; remove: boolean }) =>
      remove
        ? moderationRequest(token, `/api/memorial/admin/tributes/${id}`, "DELETE")
        : moderationRequest(token, `/api/memorial/admin/tributes/${id}/approve`, "POST"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["/api/memorial/tributes"] });
    },
  });

  const signIn = (e: React.FormEvent) => {
    e.preventDefault();
    const value = tokenInput.trim();
    if (!value) return;
    try {
      sessionStorage.setItem(TOKEN_KEY, value);
    } catch {
      // The token still works for this page view
    }
    setToken(value);
    setTokenInput("");
  };

  const signOut = () => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // Nothing saved to clear
    }
    setToken("");
    queryClient.removeQueries({ queryKey: QUERY_KEY });
  };

  if (!token || error) {
    return (
      <div className="min-h-screen bg-emerald-50 flex items-center justify-center px-4">
        <form onSubmit={signIn} className="w-full max-w-sm bg-white border border-emerald-100 rounded-xl p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-gray-800 mb-4">Tribute moderation</h1>
          {error && <p className="text-red-500 text-sm mb-3">{error.message}</p>}
          <label className="block text-sm text-gray-500 mb-1" htmlFor="moderation-token">
            Moderation token
          </label>
          <input
            id="moderation-token"
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5 mb-4
                       text-gray-800 focus:outline-none focus:border-emerald-400"
          />
          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-2.5 rounded-lg"
          >
            Continue
          </button>
        </form>
      </div>
    );
  }

  const pending = tributes.filter((tribute) => tribute.status === "pending");
  const approved = tributes.filter((tribute) => tribute.status === "approved");

  const renderList = (items: ModeratedTribute[], emptyText: string) =>
    items.length === 0 ? (
      <p className="text-gray-400 mb-10">{emptyText}</p>
    ) : (
      <ul className="space-y-4 mb-10">
        {items.map((tribute) => (
          <li key={tribute.id} className="bg-white border border-emerald-100 rounded-xl p-4 flex flex-col sm:flex-row gap-4">
            {tribute.photoUrl && (
              <img src={tribute.photoUrl} alt="" className="w-full sm:w-40 h-40 object-contain bg-gray-50 rounded-lg" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-gray-700 whitespace-pre-wrap break-words mb-2">{tribute.message}</p>
              <p className="text-sm text-gray-500 break-words">
                {tribute.name}
                {tribute.relationship && ` — ${tribute.relationship}`}
              </p>
              <p className="text-sm text-gray-400">{new Date(tribute.createdAt).toLocaleString("en-GB")}</p>
            </div>
            <div className="flex sm:flex-col gap-2">
              {tribute.status === "pending" && (
                <button
                  onClick={() => action.mutate({ id: tribute.id, remove: false })}
                  disabled={action.isPending}
                  className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40
                             text-white font-medium px-4 py-2 rounded-lg"
                >
                  <Check className="h-4 w-4" /> Approve
                </button>
              )}
              <button
                onClick={() => {
                  if (window.confirm("Remove this tribute and its photo? This cannot be undone.")) {
                    action.mutate({ id: tribute.id, remove: true });
                  }
                }}
                disabled={action.isPending}
                className="flex items-center justify-center gap-2 border border-red-200 text-red-600 hover:bg-red-50
                           disabled:opacity-40 font-medium px-4 py-2 rounded-lg"
              >
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="min-h-screen bg-emerald-50 px-4 py-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-semibold text-gray-800">Tribute moderation</h1>
          <button onClick={signOut} className="text-sm text-gray-500 hover:text-gray-700 underline">
            Sign out
          </button>
        </div>
        {action.isError && <p className="text-red-500 text-sm mb-4">{action.error.message}</p>}
        {isLoading ? (
          <p className="text-gray-400">Loading tributes...</p>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-gray-700 mb-3">Waiting for review ({pending.length})</h2>
            {renderList(pending, "Nothing is waiting for review.")}
            <h2 className="text-lg font-semibold text-gray-700 mb-3">Published ({approved.length})</h2>
            {renderList(approved, "No tributes have been published yet.")}
          </>
        )}
      </div>
    </div>
  );
}
