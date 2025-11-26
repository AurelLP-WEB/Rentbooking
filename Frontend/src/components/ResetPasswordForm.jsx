import React, { useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';
import { useNavigate, Link } from 'react-router-dom';
import { Loader, Mail, ArrowRight } from 'lucide-react';

export default function ResetPasswordForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setMessage(null);

      await sendPasswordResetEmail(auth, email.trim());
      setMessage('Password reset link sent! Please check your email.');

      // Redirecționare absolută la login după 4 secunde
      setTimeout(() => navigate('/login', { replace: true }), 4000);

    } catch (err) {
      console.error(err);
      setError('Failed to send reset email. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-3">
          Email Address
        </label>
        <div className="relative">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-4 border-2 rounded-xl pl-12 border-gray-200 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            placeholder="your@email.com"
            autoComplete="email"
          />
          <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-green-600">{message}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white py-4 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center"
      >
        {loading ? (
          <>
            <Loader className="w-5 h-5 mr-3 animate-spin" />
            Sending...
          </>
        ) : (
          <>
            Send Reset Link
            <ArrowRight className="w-5 h-5 ml-3" />
          </>
        )}
      </button>

      <div className="text-center mt-4">
        <Link
          to="/login"
          className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors hover:underline"
        >
          Back to Login
        </Link>
      </div>
    </form>
  );
}
