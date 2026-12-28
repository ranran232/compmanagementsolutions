// Validation helpers for Vercel serverless functions
export function validateContact(data) {
  const errors = [];

  if (!data.firstName?.trim()) {
    errors.push({ path: 'firstName', msg: 'First name is required', location: 'body' });
  } else if (data.firstName.length > 50) {
    errors.push({ path: 'firstName', msg: 'First name must be less than 50 characters', location: 'body' });
  }

  if (!data.lastName?.trim()) {
    errors.push({ path: 'lastName', msg: 'Last name is required', location: 'body' });
  } else if (data.lastName.length > 50) {
    errors.push({ path: 'lastName', msg: 'Last name must be less than 50 characters', location: 'body' });
  }

  if (!data.email?.trim()) {
    errors.push({ path: 'email', msg: 'Email is required', location: 'body' });
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push({ path: 'email', msg: 'Please provide a valid email address', location: 'body' });
  }

  if (data.phone && data.phone.length > 20) {
    errors.push({ path: 'phone', msg: 'Phone must be less than 20 characters', location: 'body' });
  }

  if (!data.message?.trim()) {
    errors.push({ path: 'message', msg: 'Message is required', location: 'body' });
  } else if (data.message.length > 2000) {
    errors.push({ path: 'message', msg: 'Message must be less than 2000 characters', location: 'body' });
  }

  return {
    isEmpty: () => errors.length === 0,
    array: () => errors
  };
}

export function validateAdminLead(data) {
  const errors = [];

  if (!data.name?.trim()) {
    errors.push({ path: 'name', msg: 'Name is required', location: 'body' });
  } else if (data.name.length > 100) {
    errors.push({ path: 'name', msg: 'Name must be less than 100 characters', location: 'body' });
  }

  if (!data.email?.trim()) {
    errors.push({ path: 'email', msg: 'Email is required', location: 'body' });
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.push({ path: 'email', msg: 'Please provide a valid email address', location: 'body' });
  }

  if (data.phone && data.phone.length > 20) {
    errors.push({ path: 'phone', msg: 'Phone must be less than 20 characters', location: 'body' });
  }

  if (data.company && data.company.length > 100) {
    errors.push({ path: 'company', msg: 'Company must be less than 100 characters', location: 'body' });
  }

  if (data.value !== undefined && (isNaN(data.value) || data.value < 0)) {
    errors.push({ path: 'value', msg: 'Value must be a positive number', location: 'body' });
  }

  if (data.source && data.source.length > 50) {
    errors.push({ path: 'source', msg: 'Source must be less than 50 characters', location: 'body' });
  }

  if (data.tags) {
    const tags = typeof data.tags === 'string' ? data.tags.split(',').map(t => t.trim()).filter(Boolean) : data.tags;
    if (Array.isArray(tags) && tags.some(t => t.length > 50)) {
      errors.push({ path: 'tags', msg: 'Each tag must be less than 50 characters', location: 'body' });
    }
  }

  if (data.notes && data.notes.length > 3000) {
    errors.push({ path: 'notes', msg: 'Notes must be less than 3000 characters', location: 'body' });
  }

  return {
    isEmpty: () => errors.length === 0,
    array: () => errors
  };
}
