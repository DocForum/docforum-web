import { describe, expect, it } from 'vitest';
import { mapServerErrors } from './form';

describe('mapServerErrors', () => {
  it('maps a { details } body to field messages', () => {
    const body = {
      details: [
        { field: 'email', message: 'Enter a valid email address.' },
        { field: 'password', message: 'Use at least 12 characters.' },
      ],
    };

    expect(mapServerErrors(body)).toEqual({
      email: 'Enter a valid email address.',
      password: 'Use at least 12 characters.',
    });
  });

  it('maps an { errors } body to field messages', () => {
    const body = {
      errors: [
        { field: 'dateOfBirth', message: 'Date of birth cannot be in the future.' },
        { field: 'phone', message: 'Enter a phone number.' },
      ],
    };

    expect(mapServerErrors(body)).toEqual({
      dateOfBirth: 'Date of birth cannot be in the future.',
      phone: 'Enter a phone number.',
    });
  });

  it('maps a bare array of field errors', () => {
    expect(
      mapServerErrors([
        { field: 'firstName', message: 'First name is required.' },
        { field: 'lastName', message: 'Last name is required.' },
      ]),
    ).toEqual({
      firstName: 'First name is required.',
      lastName: 'Last name is required.',
    });
  });

  it('skips entries missing a field or a message', () => {
    const body = {
      details: [
        { field: 'email', message: 'Enter a valid email address.' },
        { field: 'phone' },
        { message: 'Something went wrong.' },
        { field: '', message: 'Field is blank.' },
        { field: 'name', message: '' },
        null,
      ],
    };

    expect(mapServerErrors(body)).toEqual({
      email: 'Enter a valid email address.',
    });
  });

  it('returns an empty record for unknown bodies', () => {
    expect(mapServerErrors(null)).toEqual({});
    expect(mapServerErrors('validation failed')).toEqual({});
    expect(mapServerErrors({ status: 'VALIDATION_FAILED' })).toEqual({});
    expect(mapServerErrors({ details: 'not an array', errors: null })).toEqual({});
    expect(mapServerErrors(undefined)).toEqual({});
  });
});
