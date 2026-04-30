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
    <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-4">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-[#4A4A4A] mb-4">
            Sketch your ideas on the web
          </h1>
          <p className="text-lg text-[#6B6B6B] leading-relaxed">
            Annotate web pages with highlights and hand-drawn shapes. Capture snapshots, 
            share your insights, and collaborate in real time.
          </p>
        </div>

        <div className="bg-white rounded-xl p-10" style={{ boxShadow: 'var(--shadow-floating)' }}>
          <form onSubmit={handleSubmit}>
            <div className="mb-6">
              <label
                htmlFor="url"
                className="block text-sm font-medium text-[#4A4A4A] mb-2"
              >
                Enter a URL
              </label>
              <input
                type="text"
                id="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-4 py-3 border border-[#D9D5D0] rounded-lg text-[#4A4A4A] placeholder-[#AEA9A2] focus:ring-2 focus:ring-[#D9A574] focus:ring-offset-2 focus:ring-offset-[#FAFAFA] focus:border-transparent outline-none transition"
                disabled={loading}
              />
              <p className="mt-2 text-xs text-[#7A7A7A]">
                Include https:// or http://
              </p>
            </div>

            {error && (
              <div className="mb-6 p-3 bg-[#FFEAEA] border border-[#E8A5A5] rounded-lg text-[#A84A4A] text-sm flex items-start gap-2">
                <span className="text-base leading-none">❌</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#E8D7C3] text-[#4A4A4A] py-3 px-6 rounded-lg font-medium hover:shadow-sm hover:bg-[#E0CCB5] focus:ring-2 focus:ring-[#D9A574] focus:ring-offset-2 focus:ring-offset-[#FAFAFA] disabled:opacity-60 disabled:cursor-not-allowed transition active:bg-[#D8C5B0]"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg
                    className="animate-spin h-5 w-5 text-[#4A4A4A]"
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
                  Capturing your snapshot...
                </span>
              ) : (
                'Start Annotating'
              )}
            </button>
          </form>

          <div className="mt-8 pt-8" style={{ borderTop: '1px solid var(--color-border-subtle)' }}>
            <p className="text-sm font-medium text-[#6B6B6B] mb-3">Try these examples:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setUrl('https://example.com')}
                className="px-4 py-2 bg-[#F5F3F0] hover:bg-[#EAE5DD] rounded-md text-[#5A5A5A] text-sm transition"
              >
                example.com
              </button>
              <button
                onClick={() => setUrl('https://www.wikipedia.org')}
                className="px-4 py-2 bg-[#F5F3F0] hover:bg-[#EAE5DD] rounded-md text-[#5A5A5A] text-sm transition"
              >
                wikipedia.org
              </button>
              <button
                onClick={() => setUrl('https://www.github.com')}
                className="px-4 py-2 bg-[#F5F3F0] hover:bg-[#EAE5DD] rounded-md text-[#5A5A5A] text-sm transition"
              >
                github.com
              </button>
              <button
                onClick={() => setUrl('https://news.ycombinator.com')}
                className="px-4 py-2 bg-[#F5F3F0] hover:bg-[#EAE5DD] rounded-md text-[#5A5A5A] text-sm transition"
              >
                Hacker News
              </button>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-xs text-[#A89F97]">
            Powered by SingleFile • Creates self-contained, offline-readable HTML snapshots
          </p>
        </div>
      </div>
    </div>
  );
}
