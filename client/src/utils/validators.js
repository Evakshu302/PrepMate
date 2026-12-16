export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  const clean = typeof email === 'string' ? email.trim() : '';
  if (!clean) return 'Email is required';
  if (!EMAIL_REGEX.test(clean)) return 'Please enter a valid email address';
  return '';
}

export function validateName(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  if (!clean) return 'Name is required';
  if (clean.length > 80) return 'Name must be at most 80 characters';
  return '';
}

export function validatePassword(value) {
  if (!value) return 'Password is required';
  if (value.length < 8) return 'Password must be at least 8 characters long';
  if (value.length > 128) return 'Password must be at most 128 characters long';
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) {
    return 'Password must include uppercase, lowercase, and a number';
  }
  return '';
}

export function validateConfirmPassword(password, confirmPassword, emptyMessage = 'Please confirm your password') {
  if (!confirmPassword) return emptyMessage;
  if (confirmPassword !== password) return 'Passwords do not match';
  return '';
}
