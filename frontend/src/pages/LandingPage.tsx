import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { apiClient } from '../services/api';

const urlSchema = z.url('Please include a scheme, e.g. https://example.com');

export default function LandingPage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }

    const parsed = urlSchema.safeParse(url.trim());
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setLoading(true);

    try {
      const response = await apiClient.createSession(parsed.data);
      navigate(`/annotate/${response.session_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            Annotate Web Pages
          </h1>
          <p className="text-lg text-gray-600 leading-relaxed">
            Highlight, draw, and collaborate on any web page. Capture snapshots,
            add notes, and share your insights with others.
          </p>
        </div>

        <div className="bg-white border border-gray-100 rounded-lg shadow-sm p-8">
          <form onSubmit={handleSubmit}>
            <div className="mb-6">
              <label
                htmlFor="url"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Enter a URL
              </label>
              <input
                type="text"
                id="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-4 py-3 border border-gray-200 rounded-lg text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-400 focus:border-transparent outline-none transition"
                disabled={loading}
              />
              <p className="mt-2 text-xs text-gray-500">
                Must include https:// or http://
              </p>
            </div>

            {error && (
              <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm flex items-start gap-2">
                <span className="text-base leading-none">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-500 text-white py-3 px-6 rounded-lg font-medium hover:bg-blue-600 focus:ring-2 focus:ring-blue-400 focus:ring-offset-0 disabled:opacity-50 disabled:cursor-not-allowed transition active:bg-blue-700"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    className="animate-spin h-5 w-5 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Capturing snapshot...
                </span>
              ) : (
                'Start Annotating'
              )}
            </button>
          </form>

          <div className="mt-8 border-t border-gray-100 pt-8">
            <p className="text-sm font-medium text-gray-700 mb-3">Try these examples:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setUrl('https://example.com')}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-gray-700 text-sm transition"
              >
                example.com
              </button>
              <button
                onClick={() => setUrl('https://www.wikipedia.org')}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-gray-700 text-sm transition"
              >
                wikipedia.org
              </button>
              <button
                onClick={() => setUrl('https://www.github.com')}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-gray-700 text-sm transition"
              >
                github.com
              </button>
              <button
                onClick={() => setUrl('https://news.ycombinator.com')}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-md text-gray-700 text-sm transition"
              >
                Hacker News
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-xs text-gray-500">
            Powered by SingleFile • Creates self-contained, offline-readable HTML snapshots
          </p>
        </div>
      </div>
    </div>
  );
}
