'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { ArrowLeft, Calendar, Code, TrendingUp, AlertCircle } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

interface Review {
  id: number;
  code_snippet: string;
  language: string;
  review_type: string;
  summary: string;
  score: number;
  created_at: string;
  issues: Array<{
    line: number;
    severity: string;
    type: string;
    message: string;
  }>;
  suggestions: Array<{
    suggestion: string;
  }>;
}

interface Stats {
  total_reviews: number;
  average_score: number;
  total_issues: number;
}

export default function HistoryPage() {
  const { token, user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !token) {
      router.push('/login');
    }
  }, [token, authLoading, router]);

  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    try {
      const [reviewsRes, statsRes] = await Promise.all([
        axios.get(`${API_URL}/api/history`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}/api/stats`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      setReviews(reviewsRes.data);
      setStats(statsRes.data);
    } catch (err: any) {
      setError('Failed to load review history');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900">
        <div className="text-white text-xl">Loading...</div>
      </div>
    );
  }

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical': return 'text-red-400 bg-red-900/30';
      case 'high': return 'text-orange-400 bg-orange-900/30';
      case 'medium': return 'text-yellow-400 bg-yellow-900/30';
      case 'low': return 'text-blue-400 bg-blue-900/30';
      default: return 'text-gray-400 bg-gray-900/30';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-gray-900 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <Link href="/" className="inline-flex items-center text-blue-400 hover:text-blue-300 mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Code Review
          </Link>
          <h1 className="text-4xl font-bold text-white mb-2">Review History</h1>
          <p className="text-gray-400">Welcome back, {user?.username}!</p>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-gray-800 p-6 rounded-lg border border-blue-500/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Total Reviews</p>
                  <p className="text-3xl font-bold text-white">{stats.total_reviews}</p>
                </div>
                <Code className="w-10 h-10 text-blue-400" />
              </div>
            </div>

            <div className="bg-gray-800 p-6 rounded-lg border border-blue-500/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Average Score</p>
                  <p className={`text-3xl font-bold ${getScoreColor(stats.average_score)}`}>
                    {stats.average_score.toFixed(1)}
                  </p>
                </div>
                <TrendingUp className="w-10 h-10 text-green-400" />
              </div>
            </div>

            <div className="bg-gray-800 p-6 rounded-lg border border-blue-500/20">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-400 text-sm mb-1">Total Issues</p>
                  <p className="text-3xl font-bold text-orange-400">{stats.total_issues}</p>
                </div>
                <AlertCircle className="w-10 h-10 text-orange-400" />
              </div>
            </div>
          </div>
        )}

        {/* Reviews List */}
        {error && (
          <div className="bg-red-900/30 border border-red-500 text-red-300 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {reviews.length === 0 ? (
          <div className="bg-gray-800 p-12 rounded-lg border border-gray-700 text-center">
            <Code className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">No reviews yet</h2>
            <p className="text-gray-400 mb-6">Start by reviewing some code to see your history here</p>
            <Link href="/" className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-6 rounded-lg">
              Review Code Now
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {reviews.map((review) => (
              <div key={review.id} className="bg-gray-800 p-6 rounded-lg border border-gray-700 hover:border-blue-500/50 transition-colors">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="inline-block px-3 py-1 bg-blue-900/30 text-blue-400 rounded-full text-sm font-medium">
                        {review.language}
                      </span>
                      <span className="inline-block px-3 py-1 bg-purple-900/30 text-purple-400 rounded-full text-sm font-medium">
                        {review.review_type}
                      </span>
                      <div className="flex items-center text-gray-400 text-sm">
                        <Calendar className="w-4 h-4 mr-1" />
                        {new Date(review.created_at).toLocaleDateString()} {new Date(review.created_at).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-400 mb-1">Score</div>
                    <div className={`text-3xl font-bold ${getScoreColor(review.score)}`}>
                      {review.score}
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <h3 className="text-white font-semibold mb-2">Summary</h3>
                  <p className="text-gray-300">{review.summary}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Issues */}
                  <div>
                    <h4 className="text-white font-semibold mb-2 flex items-center">
                      <AlertCircle className="w-4 h-4 mr-2 text-orange-400" />
                      Issues ({review.issues.length})
                    </h4>
                    <div className="space-y-2">
                      {review.issues.slice(0, 3).map((issue, idx) => (
                        <div key={idx} className="bg-gray-900/50 p-3 rounded">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${getSeverityColor(issue.severity)}`}>
                              {issue.severity}
                            </span>
                            <span className="text-xs text-gray-500">Line {issue.line}</span>
                          </div>
                          <p className="text-sm text-gray-300">{issue.message}</p>
                        </div>
                      ))}
                      {review.issues.length > 3 && (
                        <p className="text-sm text-gray-400">+ {review.issues.length - 3} more issues</p>
                      )}
                    </div>
                  </div>

                  {/* Suggestions */}
                  <div>
                    <h4 className="text-white font-semibold mb-2 flex items-center">
                      <TrendingUp className="w-4 h-4 mr-2 text-green-400" />
                      Suggestions ({review.suggestions.length})
                    </h4>
                    <div className="space-y-2">
                      {review.suggestions.slice(0, 2).map((suggestion, idx) => (
                        <div key={idx} className="bg-gray-900/50 p-3 rounded">
                          <p className="text-sm text-gray-300">{suggestion.suggestion}</p>
                        </div>
                      ))}
                      {review.suggestions.length > 2 && (
                        <p className="text-sm text-gray-400">+ {review.suggestions.length - 2} more suggestions</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Code Preview */}
                <details className="mt-4">
                  <summary className="cursor-pointer text-blue-400 hover:text-blue-300 font-medium">
                    View Code
                  </summary>
                  <pre className="mt-2 bg-gray-900 p-4 rounded overflow-x-auto">
                    <code className="text-sm text-gray-300">{review.code_snippet}</code>
                  </pre>
                </details>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
