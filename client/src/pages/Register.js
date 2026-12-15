import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AuthShell from '../components/AuthShell';
import AuthField from '../components/AuthField';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

const validate = (form) => {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Enter your full name';
  if (!form.email.trim()) errors.email = 'Enter your email address';
  else if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address';
  if (!form.password) errors.password = 'Create a password';
  else if (form.password.length < 6) errors.password = 'Password must be at least 6 characters';
  if (!form.confirmPassword) errors.confirmPassword = 'Re-enter your password';
  else if (form.password !== form.confirmPassword) errors.confirmPassword = 'Passwords do not match';
  return errors;
};

// Purely visual guidance; the real rule (6+ characters) is enforced above and on the server.
const strengthOf = (password) => {
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;
  return score;
};

const STRENGTH = [
  { label: 'Too short', bar: 'bg-bad' },
  { label: 'Okay', bar: 'bg-warn' },
  { label: 'Good', bar: 'bg-aqua' },
  { label: 'Strong', bar: 'bg-brand' },
  { label: 'Very strong', bar: 'bg-ok' },
];

const StrengthMeter = ({ password }) => {
  if (!password) return null;
  const score = strengthOf(password);
  const { label, bar } = STRENGTH[score];
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1.5">
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-1 flex-1 rounded-full transition-colors duration-300 ${step <= score ? bar : 'bg-line/10'}`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-mute">Password strength: {label}</p>
    </div>
  );
};

const Register = () => {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const errors = validate(form);
  const showError = (field) => (touched[field] ? errors[field] : undefined);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };
  const handleBlur = (e) => setTouched((prev) => ({ ...prev, [e.target.name]: true }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setTouched({ name: true, email: true, password: true, confirmPassword: true });
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Start your journey with Xenova."
      subtitle="Budget, focus time and activities, all in one place."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-bad/25 bg-bad/10 px-3.5 py-3 text-sm text-bad"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <AuthField
          id="name"
          name="name"
          label="Full name"
          icon={User}
          autoComplete="name"
          placeholder="Alex Rivera"
          value={form.name}
          onChange={handleChange}
          onBlur={handleBlur}
          error={showError('name')}
          valid={touched.name && !errors.name}
        />

        <AuthField
          id="email"
          name="email"
          type="email"
          label="Email"
          icon={Mail}
          autoComplete="email"
          placeholder="you@university.edu"
          value={form.email}
          onChange={handleChange}
          onBlur={handleBlur}
          error={showError('email')}
          valid={touched.email && !errors.email}
        />

        <AuthField
          id="password"
          name="password"
          type="password"
          label="Password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="At least 6 characters"
          value={form.password}
          onChange={handleChange}
          onBlur={handleBlur}
          error={showError('password')}
          hint={<StrengthMeter password={form.password} />}
        />

        <AuthField
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          label="Confirm password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Re-enter your password"
          value={form.confirmPassword}
          onChange={handleChange}
          onBlur={handleBlur}
          error={showError('confirmPassword')}
        />

        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
};

export default Register;
