'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { AlertCircle, CheckCircle, Loader2, Code2, Sparkles, History, LogOut, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

// Dynamically import Monaco Editor to avoid SSR issues
const Editor = dynamic(() => import('@monaco-editor/react'), { ssr: false });

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

interface Issue {
  line: number;
  severity: string;
  type: string;
  message: string;
}

interface ReviewResult {
  summary: string;
  issues: Issue[];
  suggestions: string[];
  score: number;
}

const SAMPLE_CODE = {
  javascript: `function calculateTotal(items) {
  var total = 0;
  for (var i = 0; i <= items.length; i++) {
    total += items[i].price;
  }
  return total;
}`,
  python: `def find_user(users, id):
    for user in users:
        if user['id'] == id:
            return user
    return None

# No input validation
result = find_user([], 'abc')`,
  typescript: `interface User {
  name: string;
  age: number;
}

function greetUser(user: any) {
  console.log("Hello " + user.name);
  return user.age * 2;
}`,
};

export default function Home() {
  const { user, token, logout, loading: authLoading } = useAuth();
  const router = useRouter();
  const [code, setCode] = useState(SAMPLE_CODE.javascript);
  const [language, setLanguage] = useState('javascript');
  const [reviewType, setReviewType] = useState('all');
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !token) {
      router.push('/login');
    }
  }, [token, authLoading, router]);

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang);
    setCode(SAMPLE_CODE[newLang as keyof typeof SAMPLE_CODE] || '');
    setReview(null);
    setError(null);
  };

  const handleReview = async () => {
    if (!code.trim()) {
      setError('Please enter some code to review');
      return;
    }

    if (!token) {
      setError('Please login to review code');
      router.push('/login');
      return;
    }
    
    setLoading(true);
    setError(null);
    setReview(null);

    try {
      const response = await axios.post(`${API_URL}/api/review`, {
        code,
        language,
        review_type: reviewType
      }, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setReview(response.data);
    } catch (err: any) {
      console.error('Review failed:', err);
      const errorMsg = err.response?.data?.detail || err.message || 'Failed to review code';
      setError(errorMsg);
      
      // If unauthorized, redirect to login
      if (err.response?.status === 401) {
        logout();
        router.push('/login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical':
        return 'bg-red-100 border-red-500 text-red-900';
      case 'high':
        return 'bg-orange-100 border-orange-500 text-orange-900';
      case 'medium':
        return 'bg-yellow-100 border-yellow-500 text-yellow-900';
      case 'low':
        return 'bg-blue-100 border-blue-500 text-blue-900';
      default:
        return 'bg-gray-100 border-gray-500 text-gray-900';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'from-green-500 to-emerald-600';
    if (score >= 60) return 'from-yellow-500 to-orange-500';
    return 'from-red-500 to-rose-600';
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-2 rounded-lg">
                <Code2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-slate-900">
                  AI Code Review Assistant
                </h1>
                <p className="text-slate-600 text-sm mt-1">
                  Get instant AI-powered code reviews with bug detection, security analysis, and best practices
                </p>
              </div>
            </div>
            
            {/* User Menu */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-slate-700">
                <User className="w-5 h-5" />
                <span className="font-medium">{user.username}</span>
              </div>
              <button
                onClick={() => router.push('/history')}
                className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
              >
                <History className="w-4 h-4" />
                History
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Editor Panel */}
          <div className="bg-white rounded-xl shadow-lg overflow-hidden">
            <div className="bg-slate-800 px-6 py-4 flex flex-wrap gap-3 items-center">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="px-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="javascript">JavaScript</option>
                <option value="typescript">TypeScript</option>
                <option value="python">Python</option>
                <option value="java">Java</option>
                <option value="cpp">C++</option>
                <option value="go">Go</option>
                <option value="rust">Rust</option>
              </select>

              <select
                value={reviewType}
                onChange={(e) => setReviewType(e.target.value)}
                className="px-4 py-2 bg-slate-700 text-white rounded-lg border border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Issues</option>
                <option value="bugs">Bugs Only</option>
                <option value="security">Security</option>
                <option value="performance">Performance</option>
                <option value="best-practices">Best Practices</option>
              </select>

              <button
                onClick={handleReview}
                disabled={loading || !code.trim()}
                className="ml-auto px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg hover:from-blue-700 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed flex items-center gap-2 font-medium transition-all shadow-lg hover:shadow-xl"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Reviewing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Review Code
                  </>
                )}
              </button>
            </div>

            <Editor
              height="600px"
              language={language}
              value={code}
              onChange={(value) => setCode(value || '')}
              theme="vs-dark"
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 2,
              }}
            />
          </div>

          {/* Results Panel */}
          <div className="bg-white rounded-xl shadow-lg p-6 overflow-auto max-h-[700px]">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">Review Results</h2>
            
            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg mb-6">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-red-900">Error</h3>
                    <p className="text-red-700 text-sm mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {!review && !loading && !error && (
              <div className="text-center text-slate-500 py-20">
                <Code2 className="w-16 h-16 mx-auto mb-4 text-slate-300" />
                <p className="text-lg">Paste your code and click "Review Code" to get started</p>
                <p className="text-sm mt-2">Sample code is loaded for demonstration</p>
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center py-20">
                <Loader2 className="w-12 h-12 animate-spin text-blue-600 mb-4" />
                <p className="text-slate-600">Analyzing your code with AI...</p>
              </div>
            )}

            {review && (
              <div className="space-y-6">
                {/* Score Card */}
                <div className={`bg-gradient-to-r ${getScoreColor(review.score)} text-white p-6 rounded-xl shadow-lg`}>
                  <div className="text-5xl font-bold mb-1">{review.score}/100</div>
                  <div className="text-sm opacity-90 font-medium">Code Quality Score</div>
                </div>

                {/* Summary */}
                <div className="bg-slate-50 p-5 rounded-lg">
                  <h3 className="font-semibold text-lg text-slate-900 mb-2">Summary</h3>
                  <p className="text-slate-700 leading-relaxed">{review.summary}</p>
                </div>

                {/* Issues */}
                {review.issues.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-lg text-slate-900 mb-3">
                      Issues Found ({review.issues.length})
                    </h3>
                    <div className="space-y-3">
                      {review.issues.map((issue, idx) => (
                        <div
                          key={idx}
                          className={`p-4 rounded-lg border-l-4 ${getSeverityColor(issue.severity)}`}
                        >
                          <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold">Line {issue.line}</span>
                                <span className="px-2 py-0.5 bg-white bg-opacity-50 rounded text-xs font-medium uppercase">
                                  {issue.type}
                                </span>
                                <span className="px-2 py-0.5 bg-white bg-opacity-50 rounded text-xs font-medium uppercase">
                                  {issue.severity}
                                </span>
                              </div>
                              <p className="mt-2 text-sm leading-relaxed">{issue.message}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggestions */}
                {review.suggestions.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-lg text-slate-900 mb-3">
                      Suggestions ({review.suggestions.length})
                    </h3>
                    <div className="space-y-2">
                      {review.suggestions.map((suggestion, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-4 bg-green-50 rounded-lg border-l-4 border-green-500">
                          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                          <span className="text-slate-700 text-sm leading-relaxed">{suggestion}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
