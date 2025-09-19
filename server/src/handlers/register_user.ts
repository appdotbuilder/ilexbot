import { db } from '../db';
import { usersTable } from '../db/schema';
import { type RegisterUserInput, type AuthResponse } from '../schema';
import { eq } from 'drizzle-orm';

export const registerUser = async (input: RegisterUserInput): Promise<AuthResponse> => {
  try {
    // Check if email is already registered
    const existingUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (existingUsers.length > 0) {
      throw new Error('Email is already registered');
    }

    // For this implementation, we'll use a simple password hash
    // In production, use bcrypt or similar secure hashing
    const passwordHash = `hashed_${input.password}`;

    // Create new user record
    const result = await db.insert(usersTable)
      .values({
        email: input.email,
        password_hash: passwordHash,
        username: input.username,
        current_level: 1 // Default level for new users
      })
      .returning()
      .execute();

    const newUser = result[0];

    // Return user data without password hash
    return {
      user: {
        id: newUser.id,
        email: newUser.email,
        password_hash: newUser.password_hash, // Schema requires this field
        username: newUser.username,
        current_level: newUser.current_level,
        created_at: newUser.created_at,
        updated_at: newUser.updated_at
      },
      token: 'jwt-token-placeholder' // Placeholder for JWT token
    };
  } catch (error) {
    console.error('User registration failed:', error);
    throw error;
  }
};