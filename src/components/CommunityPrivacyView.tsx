import { Flag, Lock, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CommunityPost } from '../domain/types.ts';
import {
  createCommunityPostApi,
  deleteCommunityPostApi,
  fetchCommunityPosts,
  reportCommunityPostApi,
} from '../services/apiClient.ts';

interface CommunityPrivacyViewProps {
  onDeleteAllLocalData: () => void;
  geolocationGranted: boolean;
  onRevokeGeolocation: () => void;
}

export function CommunityPrivacyView({
  onDeleteAllLocalData,
  geolocationGranted,
  onRevokeGeolocation,
}: CommunityPrivacyViewProps) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CommunityPost['category']>('local_observation');
  const [areaLabel, setAreaLabel] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchCommunityPosts();
      setPosts(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load community posts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const created = await createCommunityPostApi({ title, category, areaLabel, body });
      setPosts((prev) => [created, ...prev]);
      setTitle('');
      setAreaLabel('');
      setBody('');
      setStatusMsg('Observation published as an unverified community submission.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReport = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await reportCommunityPostApi(id, 'spam');
      if (res.hidden) {
        setPosts((prev) => prev.filter((p) => p.id !== id));
        setStatusMsg('Post received multiple reports and was automatically hidden for moderation review.');
      } else {
        setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, reportCount: res.reportCount } : p)));
        setStatusMsg('Report recorded. Thank you for helping keep community updates accurate.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  const handleDeletePost = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteCommunityPostApi(id);
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setStatusMsg('Your community post was permanently deleted from the server.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete post.');
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-5 h-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
              <span>Community Clean-Air Board</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Share neighborhood initiatives or non-PII observations. Never enter street addresses, phone numbers, or GPS coordinates.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="post-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Headline
              </label>
              <input
                id="post-title"
                type="text"
                required
                minLength={4}
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Weekend neighborhood tree-watering & clean commute walk"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="post-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <select
                  id="post-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CommunityPost['category'])}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600"
                >
                  <option value="local_observation">Local Observation</option>
                  <option value="clean_air_initiative">Clean-Air Initiative</option>
                  <option value="community_campaign">Community Campaign</option>
                  <option value="educational_resource">Educational Resource</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="post-area" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  General City / District
                </label>
                <input
                  id="post-area"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={areaLabel}
                  onChange={(e) => setAreaLabel(e.target.value)}
                  placeholder="e.g., North District"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="post-body" className="font-medium text-slate-700 dark:text-slate-300">
                  Details
                </label>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {body.length}/600
                </span>
              </div>
              <textarea
                id="post-body"
                required
                minLength={10}
                maxLength={600}
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Describe the observation or clean-air initiative clearly without personal contact info."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus-visible:outline-2 focus-visible:outline-teal-600"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {errorMsg}
              </p>
            )}
            {statusMsg && (
              <p role="status" className="text-xs text-teal-800 dark:text-teal-300">
                {statusMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-4 py-2.5 min-h-[44px] text-sm font-medium rounded-lg bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-teal-600"
            >
              {submitting ? 'Publishing...' : 'Post Community Update'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Recent Initiatives &amp; Observations
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              User submissions are clearly marked unverified
            </span>
          </div>

          {loading ? (
            <p aria-live="polite" className="text-sm text-slate-500 dark:text-slate-400">
              Loading community board...
            </p>
          ) : posts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No active community posts.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {posts.map((post) => (
                <article key={post.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {post.category.replace(/_/g, ' ')} · {post.areaLabel} · {post.sourceLabel}
                    </span>
                    <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {post.title}
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {post.body}
                  </p>
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleReport(post.id)}
                      className="inline-flex items-center gap-1 py-1.5 px-2 min-h-[36px] text-xs text-slate-500 hover:text-amber-700 dark:hover:text-amber-400 rounded focus-visible:outline-2 focus-visible:outline-teal-600"
                    >
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Report ({post.reportCount})</span>
                    </button>
                    {post.isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        className="inline-flex items-center gap-1 py-1.5 px-2 min-h-[36px] text-xs text-red-700 dark:text-red-400 hover:underline rounded focus-visible:outline-2 focus-visible:outline-teal-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete My Post</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Lock className="w-4 h-4 text-teal-700 dark:text-teal-400" aria-hidden="true" />
          <span>Privacy, Retention &amp; Data Controls</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">Data Minimization Policy</h3>
            <p>
              Household routine preferences, alert thresholds, and personal sustainability logs are stored only in your browser&apos;s local storage—never in remote user profiling databases.
            </p>
            <p>
              When you ask the Gemini assistant a question, only your rounded city coordinates, deterministic AQI metrics, and optional routine tags are sent server-side.
            </p>
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">User Controls</h3>
            <div className="flex flex-wrap gap-2">
              {geolocationGranted && (
                <button
                  type="button"
                  onClick={onRevokeGeolocation}
                  className="px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600"
                >
                  Revoke Device Location
                </button>
              )}

              {!confirmResetStep ? (
                <button
                  type="button"
                  onClick={() => setConfirmResetStep(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 focus-visible:outline-2 focus-visible:outline-teal-600"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete All Local Data &amp; Reset</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAllLocalData();
                      setConfirmResetStep(false);
                      setStatusMsg(
                        'All locally stored preferences, sustainability logs, and session tokens have been cleared.'
                      );
                    }}
                    className="px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg bg-red-700 text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-teal-600"
                  >
                    Confirm Permanent Deletion
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetStep(false)}
                    className="px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-teal-600"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
