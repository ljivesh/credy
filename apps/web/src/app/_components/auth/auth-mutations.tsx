'use client';

import { authClient } from '@/lib/auth-client';
import { lowerCase } from '@/lib/utils';
import type { LoginSchema, RegisterSchema } from '@/lib/validators/auth';
import { emailExists } from '@/server/utils';

// Function to login the user
export async function login(values: LoginSchema) {
  const userEmail = lowerCase(values.email);

  // Check if the email exists first
  const exists = await emailExists(userEmail);
  if (!exists) {
    throw new Error('Email is not registered.');
  }

  const { data, error } = await authClient.signIn.email({
    email: userEmail,
    password: values.password,
  });

  if (error) {
    throw error;
  }

  return data;
}

// Function to register the user. better-auth signs the new user in right away.
export async function register(values: RegisterSchema) {
  // Combine first name and last name
  const fullName = `${values.firstName} ${values.lastName}`;
  const userEmail = lowerCase(values.email);

  const exists = await emailExists(userEmail);
  if (exists) {
    throw new Error('Email already registered');
  }

  const { data, error } = await authClient.signUp.email({
    email: userEmail,
    password: values.password,
    name: fullName,
  });

  if (error) {
    throw error;
  }

  return data;
}
